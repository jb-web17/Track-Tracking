// Copia de seguridad: exportar, leer, reemplazar y fusionar (sección 11).
// Todo es puro: recibe datos y devuelve datos. Guardar en IndexedDB es cosa del almacén.
import { es } from '../textos/es';
import { completarPredefinidos, normalizarNombre } from './catalogo';
import { migrarCopia, MIGRACIONES, type CopiaSinTipo, type Migracion } from './migraciones';
import { recalcularPR } from './pr';
import { cambiarEjercicioDeClave, ejercicioDeClave, seriesDeSesion } from './series';
import {
  FORMATO_COPIA,
  VERSION_ESQUEMA,
  type CopiaSeguridad,
  type Datos,
  type Ejercicio,
  type Fecha,
  type Instante,
  type Registro,
  type Sesion,
} from './tipos';
import { validarCopia, validarDatos, type ErrorValidacion } from './validacion';

// ---------- Exportar ----------

/** La copia lleva la versión de esquema de sus datos (la de `ajustes`), que en uso normal es la de la app. */
export function crearCopia(datos: Datos, ahora: Instante): CopiaSeguridad {
  return { formato: FORMATO_COPIA, version_esquema: datos.ajustes.version_esquema, exportado_en: ahora, ...structuredClone(datos) };
}

export function nombreArchivoCopia(hoy: Fecha): string {
  return `entreno-copia-${hoy}.json`;
}

// ---------- Leer ----------

export type ResultadoLectura =
  | {
      ok: true;
      datos: Datos;
      versionOriginal: number;
      /** Cuándo se generó la copia (`exportado_en`), para enseñarlo antes de importar. */
      exportadoEn: Instante;
    }
  | { ok: false; errores: ErrorValidacion[] };

const fallo = (mensaje: string, ruta = 'archivo'): { ok: false; errores: ErrorValidacion[] } => ({ ok: false, errores: [{ ruta, mensaje }] });

/**
 * Lee el texto de un archivo de copia (11.2, puntos 1 y 2): comprueba formato y
 * versión, migra si es más vieja y valida. Todo o nada: si hay errores, no devuelve datos.
 */
export function leerCopia(texto: string, migraciones: Readonly<Record<number, Migracion>> = MIGRACIONES): ResultadoLectura {
  let bruto: unknown;
  try {
    bruto = JSON.parse(texto);
  } catch {
    return fallo(es.importar.noEsJson);
  }
  if (typeof bruto !== 'object' || bruto === null || Array.isArray(bruto) || (bruto as CopiaSinTipo).formato !== FORMATO_COPIA) {
    return fallo(es.importar.noEsCopia);
  }
  const migrada = migrarCopia(bruto as CopiaSinTipo, VERSION_ESQUEMA, migraciones);
  if (!migrada.ok) return fallo(migrada.error, 'version_esquema');

  const errores = validarCopia(migrada.copia);
  if (errores.length > 0) return { ok: false, errores };

  // Se quitan los campos de cabecera; cualquier otro campo desconocido se conserva (principio 8).
  const { formato: _f, version_esquema: _v, exportado_en: _e, ...datos } = migrada.copia;
  return { ok: true, datos: datos as unknown as Datos, versionOriginal: migrada.desde, exportadoEn: migrada.copia.exportado_en as Instante };
}

// ---------- Reemplazar todo ----------

export type ResultadoImportacion = { ok: true; datos: Datos; informe: InformeFusion } | { ok: false; errores: ErrorValidacion[] };

/** Reemplazar todo (11.2, punto 3): lo entrante sustituye a lo local; se completan predefinidos y se recalculan los PR. */
export function importarReemplazando(entrante: Datos, ahora: Instante): ResultadoImportacion {
  const copia = structuredClone(entrante);
  const datos = recalcularPR({ ...copia, ejercicios: completarPredefinidos(copia.ejercicios, ahora) });
  return comprobado(datos, informeVacio());
}

// ---------- Fusionar ----------

type Entidad = 'ejercicios' | 'ciclos' | 'semanas' | 'sesiones' | 'referencias' | 'competiciones';
const ENTIDADES: Entidad[] = ['ejercicios', 'ciclos', 'semanas', 'sesiones', 'referencias', 'competiciones'];

export interface Choque {
  entidad: 'semanas' | 'ejercicios' | 'sesiones';
  /** El registro que se queda. */
  ganador: string;
  /** El registro descartado. */
  descartado: string;
}

export interface InformeFusion {
  nuevos: Record<Entidad, number>;
  actualizados: Record<Entidad, number>;
  choques: Choque[];
}

function informeVacio(): InformeFusion {
  const cero = () => Object.fromEntries(ENTIDADES.map((e) => [e, 0])) as Record<Entidad, number>;
  return { nuevos: cero(), actualizados: cero(), choques: [] };
}

function comprobado(datos: Datos, informe: InformeFusion): ResultadoImportacion {
  const errores = validarDatos(datos);
  return errores.length > 0 ? { ok: false, errores } : { ok: true, datos, informe };
}

/** Une dos listas por `id`: gana el `actualizado_en` más reciente; si empatan, el local. */
function unirPorId<T extends Registro>(local: readonly T[], entrante: readonly T[], entidad: Entidad, informe: InformeFusion): T[] {
  const mapa = new Map(local.map((r) => [r.id, r]));
  for (const e of entrante) {
    const l = mapa.get(e.id);
    if (!l) {
      mapa.set(e.id, e);
      informe.nuevos[entidad]++;
    } else if (e.actualizado_en > l.actualizado_en) {
      mapa.set(e.id, e);
      informe.actualizados[entidad]++;
    }
  }
  return [...mapa.values()];
}

/**
 * De un grupo de registros que chocan, el que se queda: el de `actualizado_en` más
 * reciente y, con empate, el que ya estaba en el dispositivo.
 */
function ganadorDe<T extends Registro>(grupo: T[], idsLocales: ReadonlySet<string>, preferir?: (r: T) => boolean): T {
  return grupo.reduce((g, r) => {
    if (preferir && preferir(r) !== preferir(g)) return preferir(r) ? r : g;
    if (r.actualizado_en !== g.actualizado_en) return r.actualizado_en > g.actualizado_en ? r : g;
    return !idsLocales.has(g.id) && idsLocales.has(r.id) ? r : g;
  });
}

/** Agrupa por una clave y devuelve solo los grupos con más de un registro. */
function grupos<T>(lista: readonly T[], clave: (r: T) => string): T[][] {
  const mapa = new Map<string, T[]>();
  for (const r of lista) {
    const k = clave(r);
    mapa.set(k, [...(mapa.get(k) ?? []), r]);
  }
  return [...mapa.values()].filter((g) => g.length > 1);
}

/** Cambia, en todo el conjunto, los ejercicios descartados por el que se queda (11.2, choques). */
function reasignarEjercicios(datos: Datos, cambio: ReadonlyMap<string, string>, ahora: Instante): Datos {
  if (cambio.size === 0) return datos;
  const ejercicios = datos.ejercicios.map((e): Ejercicio => {
    if (e.base_id === null || !cambio.has(e.base_id)) return e;
    const nuevo = cambio.get(e.base_id)!;
    return { ...e, base_id: nuevo === e.id ? null : nuevo, actualizado_en: ahora };
  });
  const sesiones = datos.sesiones.map((s): Sesion => {
    if (!s.secciones.some((sec) => sec.ejercicios.some((ej) => cambio.has(ej.ejercicio_id)))) return s;
    const secciones = s.secciones.map((sec) => ({
      ...sec,
      ejercicios: sec.ejercicios.map((ej) => (cambio.has(ej.ejercicio_id) ? { ...ej, ejercicio_id: cambio.get(ej.ejercicio_id)! } : ej)),
    })) as Sesion['secciones'];
    return { ...s, secciones, actualizado_en: ahora };
  });
  const referencias = datos.referencias.map((r) => {
    const id = ejercicioDeClave(r.seccion, r.clave);
    if (id === null || !cambio.has(id)) return r;
    return { ...r, clave: cambiarEjercicioDeClave(r.seccion, r.clave, cambio.get(id)!), actualizado_en: ahora };
  });
  return { ...datos, ejercicios, sesiones, referencias };
}

/**
 * Fusionar (11.2, punto 3): une por `id` y resuelve los choques de unicidad
 * (semanas con el mismo lunes, ejercicios con el mismo nombre, dos borradores).
 * Después completa los predefinidos, recalcula los PR y valida el resultado.
 */
export function importarFusionando(local: Datos, entrante: Datos, ahora: Instante): ResultadoImportacion {
  const informe = informeVacio();
  const idsLocales = new Set(ENTIDADES.flatMap((e) => (local[e] as Registro[]).map((r) => r.id)));

  let datos: Datos = structuredClone({
    ajustes: entrante.ajustes.actualizado_en > local.ajustes.actualizado_en ? entrante.ajustes : local.ajustes,
    ejercicios: unirPorId(local.ejercicios, entrante.ejercicios, 'ejercicios', informe),
    ciclos: unirPorId(local.ciclos, entrante.ciclos, 'ciclos', informe),
    semanas: unirPorId(local.semanas, entrante.semanas, 'semanas', informe),
    sesiones: unirPorId(local.sesiones, entrante.sesiones, 'sesiones', informe),
    referencias: unirPorId(local.referencias, entrante.referencias, 'referencias', informe),
    competiciones: unirPorId(local.competiciones, entrante.competiciones, 'competiciones', informe),
  });
  // Primero los predefinidos, para que un ejercicio con su nombre choque con ellos y gane el predefinido.
  datos.ejercicios = completarPredefinidos(datos.ejercicios, ahora);

  // Ejercicios con el mismo nombre normalizado: gana el predefinido o el más reciente.
  const cambio = new Map<string, string>();
  for (const grupo of grupos(datos.ejercicios, (e) => normalizarNombre(e.nombre))) {
    const ganador = ganadorDe(grupo, idsLocales, (e) => e.predefinido);
    for (const e of grupo) {
      if (e === ganador) continue;
      cambio.set(e.id, ganador.id);
      informe.choques.push({ entidad: 'ejercicios', ganador: ganador.id, descartado: e.id });
    }
  }
  datos.ejercicios = datos.ejercicios.filter((e) => !cambio.has(e.id));
  datos = reasignarEjercicios(datos, cambio, ahora);

  // Semanas con el mismo lunes: se queda una (las sesiones no cambian: su semana se deduce de la fecha).
  const semanasFuera = new Set<string>();
  for (const grupo of grupos(datos.semanas, (s) => s.fecha_inicio)) {
    const ganador = ganadorDe(grupo, idsLocales);
    for (const s of grupo) {
      if (s === ganador) continue;
      semanasFuera.add(s.id);
      informe.choques.push({ entidad: 'semanas', ganador: ganador.id, descartado: s.id });
    }
  }
  datos.semanas = datos.semanas.filter((s) => !semanasFuera.has(s.id));

  // Dos borradores: se queda el más reciente. Las referencias que venían de sus series quedan sin serie.
  const borradores = datos.sesiones.filter((s) => s.estado === 'borrador');
  if (borradores.length > 1) {
    const ganador = ganadorDe(borradores, idsLocales);
    const fuera = borradores.filter((s) => s !== ganador);
    for (const s of fuera) informe.choques.push({ entidad: 'sesiones', ganador: ganador.id, descartado: s.id });
    const idsFuera = new Set(fuera.map((s) => s.id));
    const seriesFuera = new Set(fuera.flatMap((s) => seriesDeSesion(s).map((c) => c.serie.id)));
    datos.sesiones = datos.sesiones.filter((s) => !idsFuera.has(s.id));
    datos.referencias = datos.referencias.map((r) =>
      r.serie_id !== null && seriesFuera.has(r.serie_id) ? { ...r, serie_id: null, actualizado_en: ahora } : r,
    );
  }

  return comprobado(recalcularPR(datos), informe);
}
