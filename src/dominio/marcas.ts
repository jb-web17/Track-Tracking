// Marcas (4.6), sin interfaz: las tarjetas de la lista, los campos que forman
// una clave, guardar o borrar una marca y lo que eso cambia en los entrenos, y
// qué pasa con el entreno en curso al escribir un RM.
import { es } from '../textos/es';
import { rmDe } from './catalogo';
import { cambiosDePR, entrenosAfectados, type CambioPR, type EntrenosAfectados } from './edicion';
import { ejerciciosGym, rmVigentes } from './gimnasio';
import { recalcularPR } from './pr';
import { camposDeTest, iniciosPorSerie, masReciente, pesoPlaneado } from './referencias';
import { claveCarrera, claveHoriz, claveLanz, claveVert, ejercicioDeClave, esMejor, marcaDeSerie, seriesDeSesion, type SerieEnContexto } from './series';
import { esAPosteriori } from './sesion';
import type { Datos, Ejercicio, Fecha, Gesto, Instante, MetodoRM, Referencia, SeccionId, Sesion, Vallas } from './tipos';
import { validarDatos, type ErrorValidacion } from './validacion';

// ---------- La clave y sus campos (sección 7) ----------

/** Lo que identifica una marca. Cada sección usa los suyos; los demás se quedan con su valor de partida. */
export interface CamposClave {
  ejercicio_id: string | null;
  distancia_m: number | null;
  clavos: boolean;
  vallas: Vallas | null;
  apoyos: number;
  peso_g: number | null;
  gesto: Gesto;
}

export function leerClave(seccion: SeccionId, clave: string): CamposClave {
  const p = clave.split('|');
  const n = (i: number) => Number(p[i]);
  const c: CamposClave = { ejercicio_id: ejercicioDeClave(seccion, clave), distancia_m: null, clavos: true, vallas: null, apoyos: 0, peso_g: null, gesto: 'completo' };
  switch (seccion) {
    case 'gym':
      return c;
    case 'carrera':
      return { ...c, distancia_m: n(0), clavos: p[1] === '1', vallas: p.length === 5 ? { n: n(2), altura_mm: n(3), separacion_cm: n(4) } : null };
    case 'horiz':
    case 'vert':
      return { ...c, apoyos: n(1), clavos: p[2] === '1' };
    case 'lanz':
      return { ...c, peso_g: n(1), gesto: p[2] === 'p' ? 'parado' : 'completo' };
  }
}

/** La clave de esos campos, o `null` si falta alguno. */
export function claveDe(seccion: SeccionId, c: CamposClave): string | null {
  if (seccion === 'carrera') return claveCarrera(c);
  if (c.ejercicio_id === null) return null;
  switch (seccion) {
    case 'gym':
      return c.ejercicio_id;
    case 'horiz':
      return claveHoriz(c.ejercicio_id, c);
    case 'vert':
      return claveVert(c.ejercicio_id, c);
    case 'lanz':
      return claveLanz(c.ejercicio_id, c);
  }
}

// ---------- Las tarjetas ----------

/** La mejor marca de una clave hecha en un entreno guardado, y el primer día que se hizo. */
export interface MejorEnEntreno {
  valor: number;
  fecha: Fecha;
  /** De qué serie sale, para ir a corregirla. */
  serie_id: string;
}

/** Las marcas de una misma clave: solo se comparan entre sí (sección 7). */
export interface TarjetaMarcas {
  seccion: SeccionId;
  clave: string;
  /** La que se enseña arriba: en gimnasio, el RM vigente; en lo demás, la mejor. `null`: aún no hay ninguna guardada, solo `enEntreno`. */
  principal: Referencia | null;
  /** Todas, la más reciente primero y las que no tienen fecha al final. */
  marcas: Referencia[];
  /** Solo en gimnasio: el `id` del mejor RM, si no es el vigente. Con ese se comparan los PR. */
  mejorId: string | null;
  /** `null` en gimnasio, si no hay ninguna o si ya es una de las marcas. */
  enEntreno: MejorEnEntreno | null;
  /** Los otros ejercicios cuyos % salen de este RM. */
  usan: Ejercicio[];
}

const mejorEs = (seccion: SeccionId) => (seccion === 'carrera' ? 'menor' : 'mayor');

/** La mejor de unas marcas de la misma clave; si empatan, la primera. */
const mejorDe = (marcas: readonly Referencia[]): Referencia => marcas.reduce((m, r) => (esMejor(r.valor, m.valor, mejorEs(r.seccion)) ? r : m));

/** La mejor de cada clave en los entrenos guardados, por `sección#clave`. */
function mejoresEnEntrenos(sesiones: readonly Sesion[]): Map<string, MejorEnEntreno> {
  const mejores = new Map<string, MejorEnEntreno>();
  const enOrden = sesiones.filter((s) => s.estado === 'guardada').sort((a, b) => a.inicio_ms - b.inicio_ms);
  for (const sesion of enOrden) {
    for (const ctx of seriesDeSesion(sesion)) {
      const m = marcaDeSerie(ctx);
      if (!m) continue;
      const k = `${m.seccion}#${m.clave}`;
      const previa = mejores.get(k);
      if (!previa || esMejor(m.valor, previa.valor, m.mejorEs)) mejores.set(k, { valor: m.valor, fecha: sesion.fecha, serie_id: m.serieId });
    }
  }
  return mejores;
}

/**
 * Una tarjeta por clave, sin ordenar: el orden lo pone la pantalla. También de
 * las claves que solo se han hecho en un entreno, sin ninguna marca guardada (4.6).
 */
export function tarjetasDeMarcas(datos: Pick<Datos, 'referencias' | 'sesiones' | 'ejercicios'>): TarjetaMarcas[] {
  const inicios = iniciosPorSerie(datos.sesiones);
  const enEntrenos = mejoresEnEntrenos(datos.sesiones);
  const porClave = new Map<string, Referencia[]>();
  for (const r of datos.referencias) {
    const k = `${r.seccion}#${r.clave}`;
    porClave.set(k, [...(porClave.get(k) ?? []), r]);
  }
  const soloEnEntreno = [...enEntrenos].flatMap(([k, enEntreno]): TarjetaMarcas[] => {
    if (porClave.has(k)) return [];
    const [seccion, clave] = [k.slice(0, k.indexOf('#')) as SeccionId, k.slice(k.indexOf('#') + 1)];
    return [{ seccion, clave, principal: null, marcas: [], mejorId: null, enEntreno, usan: [] }];
  });
  const conMarca = [...porClave].map(([k, refs]): TarjetaMarcas => {
    const { seccion, clave } = refs[0]!;
    const deGym = seccion === 'gym';
    const mejor = mejorDe(refs);
    const principal = deGym ? masReciente(refs, inicios)! : mejor;
    const enEntreno = enEntrenos.get(k) ?? null;
    return {
      seccion,
      clave,
      principal,
      marcas: porFecha(refs, principal),
      mejorId: deGym && esMejor(mejor.valor, principal.valor, 'mayor') ? mejor.id : null,
      enEntreno: enEntreno && refs.some((r) => r.serie_id === enEntreno.serie_id) ? null : enEntreno,
      usan: deGym ? datos.ejercicios.filter((e) => e.tipo_gym === 'carga' && !e.archivado && e.id !== clave && rmDe(e, datos.ejercicios) === clave) : [],
    };
  });
  return [...conMarca, ...soloEnEntreno];
}

/** La más reciente primero; del mismo día, la principal y luego la última que se escribió. Sin fecha, al final. */
function porFecha(refs: readonly Referencia[], principal: Referencia): Referencia[] {
  return [...refs].sort((a, b) => {
    if (a.fecha !== b.fecha) return (a.fecha ?? '') < (b.fecha ?? '') ? 1 : -1;
    return Number(b === principal) - Number(a === principal) || b.creado_en - a.creado_en;
  });
}

// ---------- La marca de un test ----------

/** El entreno y la serie de los que viene una marca, o `null` si se escribió a mano o está suelta. */
export function serieDeMarca(ref: Pick<Referencia, 'serie_id'>, sesiones: readonly Sesion[]): { sesion: Sesion; ctx: SerieEnContexto } | null {
  if (ref.serie_id === null) return null;
  for (const sesion of sesiones) {
    const ctx = seriesDeSesion(sesion).find((c) => c.serie.id === ref.serie_id);
    if (ctx) return { sesion, ctx };
  }
  return null;
}

/**
 * Desde cuándo cuenta un cambio de RM (4.6): desde el inicio del entreno en
 * curso, para que cambie también en él, o, si no hay, desde ahora. En uno
 * añadido a posteriori, desde ahora: contar desde su inicio cambiaría entrenos
 * que ya están guardados.
 */
export const momentoDeEleccion = (enCurso: Sesion | null, ahora: Instante): Instante => (enCurso && !esAPosteriori(enCurso) ? enCurso.inicio_ms : ahora);

/**
 * Cambia con qué RM se calculan los % desde un momento (4.6). Los entrenos que
 * empezaron antes siguen con el que tenían. Si en ese momento ya se había
 * elegido otro (dos cambios en el mismo entreno), lo sustituye.
 */
export function elegirRM(ref: Referencia, metodo: MetodoRM, desde_ms: Instante): Referencia {
  if (ref.test_gym === null || ref.metodo === metodo) return ref;
  const previas = ref.elecciones.filter((e) => e.desde_ms === null || e.desde_ms < desde_ms);
  return { ...ref, ...camposDeTest(ref.test_gym, previas.at(-1)?.metodo === metodo ? previas : [...previas, { metodo, desde_ms }]) };
}

/**
 * Lo mismo, desde el momento que toca (`momentoDeEleccion`). Si se cambia varias
 * veces sin entrenar entre medias, solo queda la última: las demás no las usó
 * ningún entreno.
 */
export function elegirRMDesdeAhora(ref: Referencia, metodo: MetodoRM, sesiones: readonly Sesion[], enCurso: Sesion | null, ahora: Instante): Referencia {
  const ultima = ref.elecciones.at(-1)?.desde_ms ?? null;
  const usada = ultima === null || [...sesiones, ...(enCurso ? [enCurso] : [])].some((s) => s.inicio_ms >= ultima);
  return elegirRM(usada ? ref : { ...ref, elecciones: ref.elecciones.slice(0, -1) }, metodo, momentoDeEleccion(enCurso, ahora));
}

// ---------- Guardar y borrar, y lo que cambia fuera ----------

/** Lo que cambia en los entrenos guardados al tocar una marca (sección 7, regla 5). */
export interface RepercusionMarca {
  prs: CambioPR[];
  afectados: EntrenosAfectados[];
}

export type ResultadoMarca =
  | { ok: true; datos: Datos; sesiones: Sesion[]; repercusion: RepercusionMarca }
  | { ok: false; error: string; errores?: ErrorValidacion[] };

export type CambioDeMarca = { guardar: Referencia } | { borrar: string };

/**
 * Guarda una marca (nueva o cambiada) o la borra, y recalcula los PR. Devuelve
 * los datos nuevos, las sesiones que hay que volver a escribir y lo que cambia
 * en los entrenos guardados, para decirlo antes de guardar.
 */
export function aplicarMarca(datos: Datos, cambio: CambioDeMarca, ahora: Instante): ResultadoMarca {
  const id = 'guardar' in cambio ? cambio.guardar.id : cambio.borrar;
  const antes = datos.referencias.find((r) => r.id === id);
  const nueva = 'guardar' in cambio ? { ...cambio.guardar, actualizado_en: ahora } : null;
  const referencias = datos.referencias.filter((r) => r.id !== id);
  if (nueva) referencias.push(nueva);

  const despues = recalcularPR({ ...datos, referencias });
  const errores = validarDatos(despues);
  if (errores.length > 0) return { ok: false, error: es.guardar.marcaNoValida, errores };

  const ejercicioIds = [antes, nueva].flatMap((r) => (r?.seccion === 'gym' ? [r.clave] : []));
  return {
    ok: true,
    datos: despues,
    sesiones: despues.sesiones.filter((s, i) => s !== datos.sesiones[i]),
    repercusion: { prs: cambiosDePR(datos, despues), afectados: entrenosAfectados(datos, despues, ejercicioIds) },
  };
}

// ---------- Lo que se dice antes de guardar un RM ----------

export type AvisoRM =
  /** Cambia los pesos del entreno en curso. `kg`: el plan nuevo de las pendientes, si es el mismo en todas. */
  | { tipo: 'en_curso'; pendientes: number; hechas: number; kg: number | null }
  /** El entreno en curso es de un día anterior a la marca o al cambio de RM: no cuenta en él. */
  | { tipo: 'no_cuenta'; fecha: Fecha }
  /** Hay otra marca más reciente: el RM vigente sigue siendo ese. */
  | { tipo: 'sigue_otro'; rm: Referencia };

export function avisosRM(datos: Datos, enCurso: Sesion | null, marca: Referencia): AvisoRM[] {
  if (marca.seccion !== 'gym') return [];
  const avisos: AvisoRM[] = [];
  const despues = { ...datos, referencias: [...datos.referencias.filter((r) => r.id !== marca.id), marca] };

  // Solo cuentan las series que van en %: son las que calculan con el RM.
  const series = enCurso ? ejerciciosGym(enCurso).filter((e) => e.rm_de_id === marca.clave).flatMap((e) => e.series) : [];
  const enPct = series.filter((s) => s.modo_plan === 'pct');
  if (enCurso && enPct.length > 0) {
    const rm = rmVigentes(despues, enCurso)(marca.clave);
    if (rm !== rmVigentes(datos, enCurso)(marca.clave)) {
      const pendientes = enPct.filter((s) => s.estado === 'pendiente');
      const pesos = new Set(pendientes.map((s) => pesoPlaneado(s, rm)));
      const hechas = enPct.filter((s) => s.estado === 'hecha').length;
      if (pendientes.length + hechas > 0) avisos.push({ tipo: 'en_curso', pendientes: pendientes.length, hechas, kg: pesos.size === 1 ? [...pesos][0]! : null });
    } else if ((marca.fecha !== null && marca.fecha > enCurso.fecha) || (marca.elecciones.at(-1)?.desde_ms ?? 0) > enCurso.inicio_ms) avisos.push({ tipo: 'no_cuenta', fecha: enCurso.fecha });
  }

  const vigente = masReciente(despues.referencias.filter((r) => r.seccion === 'gym' && r.clave === marca.clave), iniciosPorSerie(datos.sesiones))!;
  if (vigente.id !== marca.id) avisos.push({ tipo: 'sigue_otro', rm: vigente });
  return avisos;
}
