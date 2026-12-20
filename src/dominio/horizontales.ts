// Lo que la pantalla de Saltos horizontales hace con el entreno, sin interfaz:
// añadir intentos, apuntarlos (5.3 y 6), y los cálculos que enseña (8). Las
// funciones que cambian el entreno devuelven uno nuevo o, si no hay nada que
// cambiar, el mismo.
import { MAX_APOYOS } from './ejercicios';
import { DESCANSOS_S } from './gimnasio';
import { anterioresA } from './pr';
import { claveHoriz } from './series';
import type { EjercicioHoriz, Fecha, Seccion, SerieHoriz, Sesion, TipoEjercicio } from './tipos';

/** Cuántos intentos se añaden de una vez. */
export const LIMITE_INTENTOS = { min: 1, max: 12 } as const;
/** Los que propone un ejercicio recién añadido. */
export const INTENTOS_DE_PARTIDA = 3;
/** Hasta cuánto por debajo del objetivo es ámbar, en % (5.3). */
const MARGEN_AMBAR = 3;

/** Lo que distingue las marcas de un mismo ejercicio (7). */
export type ComoSeSalta = Pick<SerieHoriz, 'apoyos' | 'clavos'>;

const entre = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** − y + en los apoyos: de 1 a 60; en multisaltos son saltos, y hacen falta 2. */
export const moverApoyos = (apoyos: number, pasos: number, tipo: TipoEjercicio): number => entre(apoyos + pasos, tipo === 'multisaltos' ? 2 : 1, MAX_APOYOS);
export const moverIntentos = (n: number, pasos: number): number => entre(n + pasos, LIMITE_INTENTOS.min, LIMITE_INTENTOS.max);

// ---------- Leer y cambiar la sección ----------

export function ejerciciosHoriz(sesion: Sesion): EjercicioHoriz[] {
  return sesion.secciones.find((s) => s.tipo === 'horiz')?.ejercicios ?? [];
}

/** Cambia los ejercicios de la sección. Sin ninguno, desaparece (4.4). */
function cambiarEjercicios(sesion: Sesion, cambio: (ejercicios: EjercicioHoriz[]) => EjercicioHoriz[]): Sesion {
  return {
    ...sesion,
    secciones: sesion.secciones.flatMap((s): Seccion[] => {
      if (s.tipo !== 'horiz') return [s];
      const ejercicios = cambio(s.ejercicios);
      return ejercicios.length > 0 ? [{ ...s, ejercicios }] : [];
    }),
  };
}

function cambiarEjercicio(sesion: Sesion, indice: number, cambio: (e: EjercicioHoriz) => EjercicioHoriz): Sesion {
  if (!ejerciciosHoriz(sesion)[indice]) return sesion;
  return cambiarEjercicios(sesion, (ejs) => ejs.map((e, i) => (i === indice ? cambio(e) : e)));
}

/** Dónde está un intento: su ejercicio, la posición de los dos y él mismo. `null` si ya no está. */
export function buscarIntento(sesion: Sesion, serieId: string): { ejercicio: EjercicioHoriz; indice: number; serie: SerieHoriz; posicion: number } | null {
  for (const [indice, ejercicio] of ejerciciosHoriz(sesion).entries()) {
    const posicion = ejercicio.series.findIndex((s) => s.id === serieId);
    if (posicion >= 0) return { ejercicio, indice, serie: ejercicio.series[posicion]!, posicion };
  }
  return null;
}

/** Cambia los intentos del ejercicio que tiene ese. `cambio` recibe todos y la posición de él. */
function cambiarSeries(sesion: Sesion, serieId: string, cambio: (series: SerieHoriz[], i: number) => SerieHoriz[]): Sesion {
  const donde = buscarIntento(sesion, serieId);
  return donde ? cambiarEjercicio(sesion, donde.indice, (e) => ({ ...e, series: cambio(e.series, donde.posicion) })) : sesion;
}

const cambiarSerie = (sesion: Sesion, serieId: string, cambio: (s: SerieHoriz) => SerieHoriz): Sesion =>
  cambiarSeries(sesion, serieId, (series, i) => series.map((s, j) => (j === i ? cambio(s) : s)));

// ---------- Ejercicios ----------

export function quitarSalto(sesion: Sesion, indice: number): Sesion {
  return ejerciciosHoriz(sesion)[indice] ? cambiarEjercicios(sesion, (ejs) => ejs.filter((_, i) => i !== indice)) : sesion;
}

/** El descanso siguiente de la lista; después del más largo, el primero. Solo cambia este entreno, no el catálogo. */
export function cambiarDescansoSalto(sesion: Sesion, indice: number): Sesion {
  return cambiarEjercicio(sesion, indice, (e) => ({ ...e, descanso_s: DESCANSOS_S.find((d) => d > e.descanso_s) ?? DESCANSOS_S[0] }));
}

/** Pone el objetivo del ejercicio, o lo quita con `null`. */
export const ponerObjetivoSalto = (sesion: Sesion, indice: number, objetivo_cm: number | null): Sesion => cambiarEjercicio(sesion, indice, (e) => ({ ...e, objetivo_cm }));

/** El primer ejercicio sin intentos a partir de una posición, o `null`: a los recién añadidos hay que ponérselos. */
export function siguienteSinIntentos(sesion: Sesion, desde = 0): number | null {
  const i = ejerciciosHoriz(sesion).findIndex((e, j) => j >= desde && e.series.length === 0);
  return i < 0 ? null : i;
}

// ---------- Añadir intentos ----------

/** Inserta un intento pendiente por cada `id`, a partir de la posición `en`. */
export function insertarIntentos(sesion: Sesion, indice: number, en: number, { apoyos, clavos }: ComoSeSalta, ids: readonly string[]): Sesion {
  const nuevos = ids.map((id): SerieHoriz => ({ id, estado: 'pendiente', es_test: false, nota: null, pr: false, apoyos, distancia_cm: null, clavos }));
  return cambiarEjercicio(sesion, indice, (e) => ({ ...e, series: [...e.series.slice(0, en), ...nuevos, ...e.series.slice(en)] }));
}

/**
 * Con qué se abre «Añadir intentos»: uno más como el último o, en un ejercicio
 * vacío, tres con los apoyos del catálogo y el calzado de la última vez que se
 * hizo. Si nunca se ha hecho, sin clavos.
 */
export function partidaDeIntentos(sesiones: readonly Sesion[], sesion: Sesion, indice: number, apoyos_defecto: number): ComoSeSalta & { intentos: number } {
  const ejercicio = ejerciciosHoriz(sesion)[indice];
  const ultimo = ejercicio?.series.at(-1);
  if (ultimo) return { intentos: LIMITE_INTENTOS.min, apoyos: ultimo.apoyos, clavos: ultimo.clavos };
  const suyos = (s: Sesion) => ejerciciosHoriz(s).flatMap((e) => (e.ejercicio_id === ejercicio?.ejercicio_id ? e.series : []));
  const anterior = [sesion, ...anterioresA(sesiones, sesion)].map((s) => suyos(s).at(-1)).find((x) => x !== undefined);
  return { intentos: INTENTOS_DE_PARTIDA, apoyos: apoyos_defecto, clavos: anterior?.clavos ?? false };
}

export interface ObjetivoDeSalto {
  objetivo_cm: number;
  fecha: Fecha;
}

/** «Último»: el objetivo que se le puso a ese ejercicio la última vez, en un entreno anterior. */
export function ultimoObjetivoSalto(sesiones: readonly Sesion[], sesion: Sesion, ejercicioId: string): ObjetivoDeSalto | null {
  for (const s of anterioresA(sesiones, sesion)) {
    const objetivos = ejerciciosHoriz(s).flatMap((e) => (e.ejercicio_id === ejercicioId && e.objetivo_cm !== null ? [e.objetivo_cm] : []));
    if (objetivos.length > 0) return { objetivo_cm: objetivos.at(-1)!, fecha: s.fecha };
  }
  return null;
}

// ---------- Los intentos ----------

/** Apunta o corrige la distancia: el intento pasa a `hecha`, también si era nulo. Una de 0 no hace nada. */
export function apuntarDistancia(sesion: Sesion, serieId: string, distancia_cm: number): Sesion {
  if (distancia_cm <= 0) return sesion;
  return cambiarSerie(sesion, serieId, (s) => ({ ...s, estado: 'hecha', distancia_cm }));
}

/** Los demás estados: el intento se queda sin distancia y deja de ser test. Los apoyos, el calzado y el comentario se quedan. */
export const dejarIntento = (sesion: Sesion, serieId: string, estado: Exclude<SerieHoriz['estado'], 'hecha'>): Sesion =>
  cambiarSerie(sesion, serieId, (s) => ({ ...s, estado, distancia_cm: null, es_test: false }));

export const cambiarComoSeSalta = (sesion: Sesion, serieId: string, cambio: Partial<ComoSeSalta>): Sesion => cambiarSerie(sesion, serieId, (s) => ({ ...s, ...cambio }));

/** El comentario de un intento; vacío, no hay. */
export const comentarIntento = (sesion: Sesion, serieId: string, texto: string): Sesion => cambiarSerie(sesion, serieId, (s) => ({ ...s, nota: texto === '' ? null : texto }));

/** Los pendientes que vienen detrás en su mismo ejercicio. */
export function pendientesDetrasDeIntento(sesion: Sesion, serieId: string): SerieHoriz[] {
  const donde = buscarIntento(sesion, serieId);
  return donde ? donde.ejercicio.series.slice(donde.posicion + 1).filter((s) => s.estado === 'pendiente') : [];
}

/** «También en los pendientes de detrás»: sus apoyos o su calzado. Los hechos no se tocan: cambiaría la clave de sus marcas. */
export function aplicarADetras(sesion: Sesion, serieId: string, que: keyof ComoSeSalta): Sesion {
  return cambiarSeries(sesion, serieId, (series, i) => series.map((s, j) => (j > i && s.estado === 'pendiente' ? { ...s, [que]: series[i]![que] } : s)));
}

export const eliminarIntento = (sesion: Sesion, serieId: string): Sesion => cambiarSeries(sesion, serieId, (series, i) => series.filter((_, j) => j !== i));

/** Un test es un intento válido: un nulo no tiene marca que guardar (4.4). */
export const puedeSerTestSalto = (s: SerieHoriz): boolean => s.estado === 'hecha' && (s.distancia_cm ?? 0) > 0;

export const alternarTestSalto = (sesion: Sesion, serieId: string): Sesion =>
  cambiarSerie(sesion, serieId, (s) => (s.es_test || puedeSerTestSalto(s) ? { ...s, es_test: !s.es_test } : s));

export const siguienteIntento = (sesion: Sesion): string | null =>
  ejerciciosHoriz(sesion)
    .flatMap((e) => e.series)
    .find((s) => s.estado === 'pendiente')?.id ?? null;

// ---------- Cálculos (5.3 y 8) ----------

/**
 * El color de un intento frente al objetivo: verde si llega o se pasa, ámbar
 * hasta un 3 % por debajo y rojo más abajo. `null` sin objetivo, sin distancia
 * o si es un test.
 */
export function colorDeSalto({ estado, distancia_cm, es_test }: SerieHoriz, objetivo_cm: number | null): 'verde' | 'ambar' | 'rojo' | null {
  if (estado !== 'hecha' || distancia_cm === null || objetivo_cm === null || es_test) return null;
  const falta = objetivo_cm - distancia_cm;
  if (falta <= 0) return 'verde';
  return falta * 100 <= MARGEN_AMBAR * objetivo_cm ? 'ambar' : 'rojo';
}

export interface ResumenSaltos extends ComoSeSalta {
  clave: string;
  /** `null` si todos son nulos. */
  mejor_cm: number | null;
  media_cm: number | null;
  validos: number;
  nulos: number;
}

/** Una línea por cada combinación de apoyos y calzado, en el orden en que se saltó: solo se comparan entre sí (7). */
export function resumenSaltos(ejercicio: EjercicioHoriz): ResumenSaltos[] {
  const grupos = new Map<string, SerieHoriz[]>();
  for (const s of ejercicio.series) {
    if (s.estado !== 'hecha' && s.estado !== 'nulo') continue;
    const clave = claveHoriz(ejercicio.ejercicio_id, s);
    grupos.set(clave, [...(grupos.get(clave) ?? []), s]);
  }
  return [...grupos].map(([clave, series]) => {
    const { apoyos, clavos } = series[0]!;
    const marcas = series.flatMap((s) => (s.estado === 'hecha' && s.distancia_cm !== null ? [s.distancia_cm] : []));
    const hay = marcas.length > 0;
    return {
      clave,
      apoyos,
      clavos,
      mejor_cm: hay ? Math.max(...marcas) : null,
      media_cm: hay ? Math.round(marcas.reduce((a, b) => a + b, 0) / marcas.length) : null,
      validos: marcas.length,
      nulos: series.length - marcas.length,
    };
  });
}
