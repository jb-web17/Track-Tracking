// Base de datos IndexedDB (sección 10): un almacén por entidad. La sesión se
// guarda entera, como un documento. Además hay dos almacenes auxiliares:
// `meta` (última copia, primer cambio sin copiar y aviso pospuesto) y
// `copias_automaticas` (las que se guardan antes de migrar o de importar, sección 10).
import { openDB, type DBSchema, type IDBPDatabase, type StoreNames } from 'idb';
import type { Ajustes, Ciclo, Competicion, Datos, Ejercicio, Instante, Referencia, SemanaCarga, Sesion } from '../dominio/tipos';

export const NOMBRE_BD = 'entreno-atletismo';
/** Versión de la estructura de IndexedDB (almacenes e índices). No es `version_esquema` de los datos. */
const VERSION_BD = 1;

/**
 * Cuántas copias automáticas se guardan como mucho (sección 10). Cinco, para que
 * importar dos o tres veces seguidas no expulse la de antes de migrar.
 */
export const MAX_COPIAS_AUTOMATICAS = 5;

export interface CopiaAutomatica {
  id: string;
  creado_en: Instante;
  /** Por qué se hizo, por ejemplo «antes de migrar del esquema 1 al 2» o «antes de fusionar una copia importada». */
  motivo: string;
  /** La copia de seguridad entera, como texto JSON. */
  texto: string;
}

export interface Meta {
  /** Cuándo salió de la app la última copia de seguridad (sección 10). `null` si nunca. */
  ultima_copia_ms: Instante | null;
  /** Primer cambio de datos posterior a la última copia. `null` si no hay datos nuevos. */
  cambios_sin_copia_desde_ms: Instante | null;
  /** Hasta cuándo está oculto el aviso de copia tras pulsar «Ahora no». `null` si no lo está. */
  aviso_copia_pospuesto_hasta_ms: Instante | null;
}

interface EsquemaBD extends DBSchema {
  ajustes: { key: string; value: Ajustes };
  ejercicios: { key: string; value: Ejercicio };
  ciclos: { key: string; value: Ciclo };
  semanas: { key: string; value: SemanaCarga; indexes: { fecha_inicio: string } };
  sesiones: { key: string; value: Sesion; indexes: { estado: string; fecha: string } };
  referencias: { key: string; value: Referencia };
  competiciones: { key: string; value: Competicion };
  meta: { key: string; value: { clave: keyof Meta; valor: Instante | null } };
  copias_automaticas: { key: string; value: CopiaAutomatica };
}

export type Entidad = 'ejercicios' | 'ciclos' | 'semanas' | 'sesiones' | 'referencias' | 'competiciones';
export const ENTIDADES: readonly Entidad[] = ['ejercicios', 'ciclos', 'semanas', 'sesiones', 'referencias', 'competiciones'];
type RegistroDe<E extends Entidad> = Datos[E][number];

/** Lo que se escribe de una vez con `aplicarCambios`. */
export interface Cambios {
  guardar?: { [E in Entidad]?: readonly RegistroDe<E>[] };
  borrar?: { [E in Entidad]?: readonly string[] };
  ajustes?: Ajustes;
}

const ALMACENES_DATOS = ['ajustes', ...ENTIDADES] as const;

export class Almacen {
  private constructor(private readonly bd: IDBPDatabase<EsquemaBD>) {}

  static async abrir(nombre: string = NOMBRE_BD): Promise<Almacen> {
    const bd = await openDB<EsquemaBD>(nombre, VERSION_BD, {
      upgrade(bd) {
        bd.createObjectStore('ajustes', { keyPath: 'id' });
        bd.createObjectStore('ejercicios', { keyPath: 'id' });
        bd.createObjectStore('ciclos', { keyPath: 'id' });
        bd.createObjectStore('semanas', { keyPath: 'id' }).createIndex('fecha_inicio', 'fecha_inicio');
        const sesiones = bd.createObjectStore('sesiones', { keyPath: 'id' });
        sesiones.createIndex('estado', 'estado');
        sesiones.createIndex('fecha', 'fecha');
        bd.createObjectStore('referencias', { keyPath: 'id' });
        bd.createObjectStore('competiciones', { keyPath: 'id' });
        bd.createObjectStore('meta', { keyPath: 'clave' });
        bd.createObjectStore('copias_automaticas', { keyPath: 'id' });
      },
    });
    return new Almacen(bd);
  }

  cerrar(): void {
    this.bd.close();
  }

  /** Todos los datos, o `null` si el dispositivo está vacío (nunca se ha abierto la app). */
  async cargarDatos(): Promise<Datos | null> {
    const tx = this.bd.transaction(ALMACENES_DATOS, 'readonly');
    const [ajustes] = await tx.objectStore('ajustes').getAll();
    if (!ajustes) return null;
    const datos: Datos = {
      ajustes,
      ejercicios: await tx.objectStore('ejercicios').getAll(),
      ciclos: await tx.objectStore('ciclos').getAll(),
      semanas: await tx.objectStore('semanas').getAll(),
      sesiones: await tx.objectStore('sesiones').getAll(),
      referencias: await tx.objectStore('referencias').getAll(),
      competiciones: await tx.objectStore('competiciones').getAll(),
    };
    await tx.done;
    return datos;
  }

  /**
   * Sustituye todos los datos de una vez (importar, migrar, primera apertura).
   * Es una sola transacción: si algo falla, no se escribe nada.
   * `cuentaComoCambio: false` para lo que no son datos nuevos del usuario (la
   * instalación inicial, una migración): no dispara el aviso de copia.
   */
  async reemplazarDatos(datos: Datos, ahora: Instante, cuentaComoCambio = true): Promise<void> {
    const tx = this.bd.transaction([...ALMACENES_DATOS, 'meta' as const], 'readwrite');
    await Promise.all(ALMACENES_DATOS.map((n) => tx.objectStore(n).clear()));
    await tx.objectStore('ajustes').put(datos.ajustes);
    for (const entidad of ENTIDADES) {
      const almacen = tx.objectStore(entidad);
      for (const r of datos[entidad] as RegistroDe<typeof entidad>[]) await almacen.put(r as never);
    }
    if (cuentaComoCambio) await marcarCambio(tx, ahora);
    await tx.done;
  }

  /** Guarda y borra registros de varias entidades en una sola transacción: o todo, o nada. */
  async aplicarCambios(cambios: Cambios, ahora: Instante, cuentaComoCambio = true): Promise<void> {
    const entidades = ENTIDADES.filter((e) => (cambios.guardar?.[e]?.length ?? 0) + (cambios.borrar?.[e]?.length ?? 0) > 0);
    const conAjustes = cambios.ajustes !== undefined;
    if (entidades.length === 0 && !conAjustes) return;
    const almacenes: StoreNames<EsquemaBD>[] = [...entidades, ...(conAjustes ? (['ajustes'] as const) : []), 'meta'];
    const tx = this.bd.transaction(almacenes, 'readwrite');
    for (const e of entidades) {
      const almacen = tx.objectStore(e);
      for (const r of cambios.guardar?.[e] ?? []) await almacen.put(r as never);
      for (const id of cambios.borrar?.[e] ?? []) await almacen.delete(id);
    }
    if (cambios.ajustes) await tx.objectStore('ajustes').put(cambios.ajustes);
    if (cuentaComoCambio) await marcarCambio(tx, ahora);
    await tx.done;
  }

  /** Guarda (crea o sustituye) registros de una entidad. */
  async guardar<E extends Entidad>(entidad: E, registros: readonly RegistroDe<E>[], ahora: Instante, cuentaComoCambio = true): Promise<void> {
    await this.aplicarCambios({ guardar: { [entidad]: registros } }, ahora, cuentaComoCambio);
  }

  /**
   * Escribe el entreno en curso solo si en la base sigue en curso (o aún no
   * está). Si ya se guardó, no lo pisa y devuelve `false`. La comprobación y la
   * escritura van en la misma transacción, así que no hay hueco entre las dos.
   */
  async guardarBorradorSiSigueEnCurso(sesion: Sesion, ahora: Instante): Promise<boolean> {
    const tx = this.bd.transaction(['sesiones', 'meta'], 'readwrite');
    const guardada = await tx.objectStore('sesiones').get(sesion.id);
    if (guardada && guardada.estado !== 'borrador') {
      await tx.done;
      return false;
    }
    await tx.objectStore('sesiones').put(sesion);
    await marcarCambio(tx, ahora);
    await tx.done;
    return true;
  }

  /**
   * Borra el entreno en curso («Descartar este entreno»). Solo borra si en la
   * base sigue siendo un borrador: una sesión guardada no se borra por aquí.
   * Devuelve `false` si no había nada que borrar.
   */
  async borrarBorrador(id: string): Promise<boolean> {
    const tx = this.bd.transaction('sesiones', 'readwrite');
    const actual = await tx.store.get(id);
    if (!actual || actual.estado !== 'borrador') {
      await tx.done;
      return false;
    }
    await tx.store.delete(id);
    await tx.done;
    return true;
  }

  /** El entreno en curso, si lo hay (solo puede haber uno). */
  async borradorActual(): Promise<Sesion | null> {
    const [borrador] = await this.bd.getAllFromIndex('sesiones', 'estado', 'borrador');
    return borrador ?? null;
  }

  async leerMeta(): Promise<Meta> {
    const filas = await this.bd.getAll('meta');
    const meta: Meta = { ultima_copia_ms: null, cambios_sin_copia_desde_ms: null, aviso_copia_pospuesto_hasta_ms: null };
    for (const f of filas) meta[f.clave] = f.valor;
    return meta;
  }

  /**
   * Apunta que una copia acaba de salir de la app (descargada o compartida): ya no
   * hay datos sin copiar. Si se canceló el menú de compartir, no se llama (sección 10).
   */
  async marcarCopiaHecha(ahora: Instante): Promise<void> {
    const tx = this.bd.transaction('meta', 'readwrite');
    await tx.store.put({ clave: 'ultima_copia_ms', valor: ahora });
    await tx.store.put({ clave: 'cambios_sin_copia_desde_ms', valor: null });
    await tx.done;
  }

  /** Oculta el aviso de copia hasta `hasta` («Ahora no»: hasta mañana, sección 10). */
  async posponerAvisoCopia(hasta: Instante): Promise<void> {
    await this.bd.put('meta', { clave: 'aviso_copia_pospuesto_hasta_ms', valor: hasta });
  }

  /** Guarda una copia automática y borra las más antiguas: solo se quedan las cinco últimas (sección 10). */
  async guardarCopiaAutomatica(copia: CopiaAutomatica): Promise<void> {
    const tx = this.bd.transaction('copias_automaticas', 'readwrite');
    await tx.store.put(copia);
    const todas = (await tx.store.getAll()).sort((a, b) => a.creado_en - b.creado_en);
    for (const vieja of todas.slice(0, -MAX_COPIAS_AUTOMATICAS)) await tx.store.delete(vieja.id);
    await tx.done;
  }

  async copiasAutomaticas(): Promise<CopiaAutomatica[]> {
    return (await this.bd.getAll('copias_automaticas')).sort((a, b) => a.creado_en - b.creado_en);
  }
}

/** Lo que `marcarCambio` necesita del almacén `meta` de una transacción. */
interface AlmacenMeta {
  get(clave: keyof Meta): Promise<{ clave: keyof Meta; valor: Instante | null } | undefined>;
  put(fila: { clave: keyof Meta; valor: Instante | null }): Promise<unknown>;
}

/** Si no había datos sin copiar, apunta que desde `ahora` sí los hay (para el aviso de copia, sección 10). */
async function marcarCambio(tx: { objectStore(nombre: 'meta'): AlmacenMeta }, ahora: Instante) {
  const meta = tx.objectStore('meta');
  const actual = await meta.get('cambios_sin_copia_desde_ms');
  if (!actual || actual.valor === null) await meta.put({ clave: 'cambios_sin_copia_desde_ms', valor: ahora });
}
