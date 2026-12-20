// Al abrir la app: crear los datos iniciales, migrar si hace falta (con copia
// automática antes, sección 13) y ofrecer continuar el entreno (sección 10).
import { es } from '../textos/es';
import { datosIniciales } from '../dominio/ajustes';
import { completarCatalogo, crearCopia } from '../dominio/copia';
import { esBorradorDeV2, migrarCopia, MIGRACIONES, type Migracion } from '../dominio/migraciones';
import { recalcularPR } from '../dominio/pr';
import { VERSION_ESQUEMA, type Datos, type Instante, type Sesion } from '../dominio/tipos';
import { validarCopia } from '../dominio/validacion';
import type { Almacen } from './bd';

export type ResultadoArranque =
  | {
      ok: true;
      datos: Datos;
      /** El entreno en curso, para ofrecer «continuar el entreno». */
      borrador: Sesion | null;
      /** Si los datos se acaban de migrar, desde qué versión. */
      migradaDesde: number | null;
      /** `true` la primera vez que se abre la app en este dispositivo. */
      nueva: boolean;
    }
  | { ok: false; error: string };

export interface OpcionesArranque {
  version?: number;
  migraciones?: Readonly<Record<number, Migracion>>;
}

export async function arrancar(almacen: Almacen, ahora: Instante, opciones: OpcionesArranque = {}): Promise<ResultadoArranque> {
  const version = opciones.version ?? VERSION_ESQUEMA;
  let datos = await almacen.cargarDatos();

  if (!datos) {
    const iniciales = datosIniciales(ahora);
    await almacen.reemplazarDatos(iniciales, ahora, false);
    return { ok: true, datos: iniciales, borrador: null, migradaDesde: null, nueva: true };
  }

  /** Lo que había antes de una operación arriesgada, por si hay que volver atrás (sección 10). */
  const guardarCopiaAutomatica = async (actuales: Datos, motivo: string) => {
    const copia = crearCopia(actuales, ahora);
    await almacen.guardarCopiaAutomatica({ id: crypto.randomUUID(), creado_en: ahora, motivo, texto: JSON.stringify(copia) });
    return copia;
  };

  const v = datos.ajustes.version_esquema;
  let migradaDesde: number | null = null;
  if (v > version) {
    return { ok: false, error: es.importar.datosMasNuevos(v) };
  }
  if (v < version || (v === 2 && esBorradorDeV2(datos))) {
    // Antes de migrar, una copia automática de lo que había (sección 13).
    const copia = await guardarCopiaAutomatica(datos, es.importar.motivoCopiaMigracion(v, version));
    const migrada = migrarCopia(copia as unknown as Record<string, unknown>, version, opciones.migraciones ?? MIGRACIONES);
    if (!migrada.ok) return { ok: false, error: migrada.error };
    const errores = validarCopia(migrada.copia);
    if (errores.length > 0) {
      return { ok: false, error: es.importar.migracionNoValida(errores[0]!.ruta, errores[0]!.mensaje) };
    }
    const { formato: _f, version_esquema: _v, exportado_en: _e, ...resto } = migrada.copia;
    datos = recalcularPR(resto as unknown as Datos); // puede cambiar qué marcas se comparan (la 4, en verticales)
    await almacen.reemplazarDatos(datos, ahora, false);
    migradaDesde = v;
  }

  // Si falta algún predefinido (la app trae ejercicios nuevos, por ejemplo), se crea.
  const catalogo = completarCatalogo(datos, ahora);
  const antes = new Set(datos.ejercicios);
  const cambiados = catalogo.datos.ejercicios.filter((e) => !antes.has(e)); // los que no cambian son el mismo objeto
  if (catalogo.choques.length > 0 || catalogo.renombrados.length > 0) {
    // El usuario ya tenía uno con ese nombre: se juntan (11.2) y cambian sus entrenos y sus marcas.
    await guardarCopiaAutomatica(datos, es.importar.motivoCopiaCatalogo);
    datos = recalcularPR(catalogo.datos);
    await almacen.reemplazarDatos(datos, ahora, false);
  } else if (cambiados.length > 0) {
    await almacen.guardar('ejercicios', cambiados, ahora, false);
    datos = catalogo.datos;
  }

  const borrador = datos.sesiones.find((s) => s.estado === 'borrador') ?? null;
  return { ok: true, datos, borrador, migradaDesde, nueva: false };
}
