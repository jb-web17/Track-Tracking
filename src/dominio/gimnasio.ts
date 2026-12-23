// Lo que la pantalla Gimnasio hace con el entreno, sin interfaz: planear series,
// confirmarlas o deshacerlas (5.1 y 6), y los cálculos que enseña (8). Las
// funciones que cambian el entreno devuelven uno nuevo o, si no hay nada que
// cambiar, el mismo.
import { iniciosPorSerie, pesoPlaneado, redondearA, referenciasAlMover, rmVigente } from './referencias';
import { seriesDeSesion } from './series';
import type { Datos, EjercicioGym, Seccion, SerieGym, Sesion } from './tipos';

/** El plan de una serie (5.1). */
export type Plan = Pick<SerieGym, 'reps_plan' | 'modo_plan' | 'valor_plan'>;

export const LIMITE_SERIES = { min: 1, max: 10 } as const;
const LIMITE_REPS = { min: 1, max: 50 } as const;
const LIMITE_PCT = { min: 30, max: 100 } as const;
/** Los discos van de 2,5 en 2,5 kg: el paso de + y −, y el redondeo del peso planeado (5.1). */
export const PASO_KG = 2.5;
/** Se puede apuntar cualquier múltiplo de 0,25 kg (2). */
export const MULTIPLO_KG = 0.25;
/** Los descansos por los que pasa el botón de la tarjeta. */
export const DESCANSOS_S = [60, 90, 120, 150, 180, 240, 300] as const;

const entre = (n: number, { min, max }: { min: number; max: number }) => Math.min(max, Math.max(min, n));

// ---------- Leer y cambiar la sección ----------

export function ejerciciosGym(sesion: Sesion): EjercicioGym[] {
  return sesion.secciones.find((s) => s.tipo === 'gym')?.ejercicios ?? [];
}

/** Cambia los ejercicios de gimnasio. Sin ninguno, la sección desaparece (4.4). */
function cambiarGym(sesion: Sesion, cambio: (ejercicios: EjercicioGym[]) => EjercicioGym[]): Sesion {
  const antes = ejerciciosGym(sesion);
  const ejercicios = cambio(antes);
  if (ejercicios === antes) return sesion;
  return {
    ...sesion,
    secciones: sesion.secciones.flatMap((s): Seccion[] => {
      if (s.tipo !== 'gym') return [s];
      return ejercicios.length > 0 ? [{ ...s, ejercicios }] : [];
    }),
  };
}

function cambiarEjercicio(sesion: Sesion, indice: number, cambio: (e: EjercicioGym) => EjercicioGym): Sesion {
  return cambiarGym(sesion, (ejs) => (ejs[indice] ? ejs.map((e, i) => (i === indice ? cambio(e) : e)) : ejs));
}

/** Cambia las series del ejercicio que tiene esa serie. `cambio` recibe todas y la posición de ella. */
function cambiarSeries(sesion: Sesion, serieId: string, cambio: (series: SerieGym[], i: number) => SerieGym[]): Sesion {
  const indice = ejerciciosGym(sesion).findIndex((e) => e.series.some((s) => s.id === serieId));
  if (indice < 0) return sesion;
  return cambiarEjercicio(sesion, indice, (e) => ({ ...e, series: cambio(e.series, e.series.findIndex((s) => s.id === serieId)) }));
}

const cambiarSerie = (sesion: Sesion, serieId: string, cambio: (s: SerieGym) => SerieGym): Sesion =>
  cambiarSeries(sesion, serieId, (series, i) => series.map((s, j) => (j === i ? cambio(s) : s)));

/** Dónde está una serie: su ejercicio, la posición de los dos y ella misma. `null` si ya no está. */
export function buscarSerie(sesion: Sesion, serieId: string): { ejercicio: EjercicioGym; indice: number; serie: SerieGym; posicion: number } | null {
  for (const [indice, ejercicio] of ejerciciosGym(sesion).entries()) {
    const posicion = ejercicio.series.findIndex((s) => s.id === serieId);
    if (posicion >= 0) return { ejercicio, indice, serie: ejercicio.series[posicion]!, posicion };
  }
  return null;
}

// ---------- Ejercicios ----------

export function quitarEjercicio(sesion: Sesion, indice: number): Sesion {
  return cambiarGym(sesion, (ejs) => (ejs[indice] ? ejs.filter((_, i) => i !== indice) : ejs));
}

/** El descanso siguiente de la lista; después del más largo, el primero. Solo cambia este entreno, no el catálogo. */
export function cambiarDescanso(sesion: Sesion, indice: number): Sesion {
  return cambiarEjercicio(sesion, indice, (e) => ({ ...e, descanso_s: DESCANSOS_S.find((d) => d > e.descanso_s) ?? DESCANSOS_S[0] }));
}

/** El primer ejercicio sin series a partir de una posición, o `null`: a los recién añadidos hay que ponérselas. */
export function siguienteSinSeries(sesion: Sesion, desde = 0): number | null {
  const i = ejerciciosGym(sesion).findIndex((e, j) => j >= desde && e.series.length === 0);
  return i < 0 ? null : i;
}

// ---------- Planear ----------

/** Inserta una serie pendiente por cada `id`, todas con el mismo plan, a partir de la posición `en`. */
export function insertarSeries(sesion: Sesion, indice: number, en: number, plan: Plan, ids: readonly string[]): Sesion {
  const nuevas = ids.map(
    (id): SerieGym => ({
      id,
      estado: 'pendiente',
      es_test: false, // al terminar, la que da el estimado (4.5)
      nota: null,
      pr: false,
      reps_plan: plan.reps_plan,
      modo_plan: plan.modo_plan,
      valor_plan: plan.valor_plan,
      reps: null,
      kg: null,
      rpe: null,
      rir: null,
    }),
  );
  return cambiarEjercicio(sesion, indice, (e) => ({ ...e, series: [...e.series.slice(0, en), ...nuevas, ...e.series.slice(en)] }));
}

export function eliminarSerie(sesion: Sesion, serieId: string): Sesion {
  return cambiarSeries(sesion, serieId, (series, i) => series.filter((_, j) => j !== i));
}

/** Cambia el plan de una serie y, con `siguientes`, pone el mismo a las pendientes que vienen detrás en su ejercicio. */
export function planearSerie(sesion: Sesion, serieId: string, cambio: (plan: Plan) => Plan, siguientes: boolean): Sesion {
  return cambiarSeries(sesion, serieId, (series, i) => {
    const { reps_plan, modo_plan, valor_plan } = cambio(series[i]!);
    return series.map((s, j) => (j === i || (siguientes && j > i && s.estado === 'pendiente') ? { ...s, reps_plan, modo_plan, valor_plan } : s));
  });
}

/** Sin RM ni serie anterior de la que partir: unos kg cualesquiera por los que empezar. */
const KG_DE_PARTIDA = 20;

/**
 * Con qué se abre la hoja «+ Series»: una más como la última o, en un ejercicio
 * vacío, 3 × 5 al 80 % si hay RM, 3 × 8 con 20 kg si no, y 3 × 5 sin peso en
 * transición. Un plan en % sin RM vigente no tiene peso que proponer (5.1): pasa a kg.
 */
export function planDePartida(ejercicio: EjercicioGym, transicion: boolean, rm: number | null): { series: number; plan: Plan } {
  const ultima = ejercicio.series.at(-1);
  if (ultima) {
    const { reps_plan, modo_plan, valor_plan } = ultima;
    if (modo_plan === 'pct' && rm === null) return { series: 1, plan: { reps_plan, modo_plan: 'kg', valor_plan: ultima.kg ?? KG_DE_PARTIDA } };
    return { series: 1, plan: { reps_plan, modo_plan, valor_plan } };
  }
  if (transicion) return { series: 3, plan: { reps_plan: 5, modo_plan: 'kg', valor_plan: 0 } };
  if (rm !== null) return { series: 3, plan: { reps_plan: 5, modo_plan: 'pct', valor_plan: 80 } };
  return { series: 3, plan: { reps_plan: 8, modo_plan: 'kg', valor_plan: KG_DE_PARTIDA } };
}

/** − y + en «Repeticiones»: de una en una, de 1 a 50. */
export function moverReps(plan: Plan, pasos: number): Plan {
  return { ...plan, reps_plan: entre(plan.reps_plan + pasos, LIMITE_REPS) };
}

/** − y + en el valor: de 1 en 1 %, del 30 al 100, o de 2,5 en 2,5 kg, desde 0. */
export function moverValor(plan: Plan, pasos: number): Plan {
  if (plan.modo_plan === 'pct') return { ...plan, valor_plan: entre(plan.valor_plan + pasos, LIMITE_PCT) };
  return { ...plan, valor_plan: Math.max(0, plan.valor_plan + pasos * PASO_KG) };
}

/**
 * El % de ese RM que da esos kg. Como el peso planeado se redondea a 2,5 kg,
 * puede haber varios (el 79 y el 80 % de 120 son 95 kg): gana el múltiplo de 5,
 * que es como se planea. Así, pasar de 80 % a kg y volver no lo cambia.
 */
function porcentajeDe(kg: number, rm: number): number {
  const exacto = (kg / rm) * 100;
  const redondo = redondearA(exacto, 5);
  const daLosMismos = pesoPlaneado({ modo_plan: 'pct', valor_plan: redondo }, rm) === redondearA(kg, PASO_KG);
  return entre(daLosMismos ? redondo : Math.round(exacto), LIMITE_PCT);
}

/** «% del RM» ↔ «Peso en kg»: el mismo peso dicho de la otra manera. A % no se puede pasar sin RM. */
export function cambiarModo(plan: Plan, modo: Plan['modo_plan'], rm: number | null): Plan {
  if (plan.modo_plan === modo) return plan;
  if (modo === 'pct') return rm === null ? plan : { ...plan, modo_plan: 'pct', valor_plan: porcentajeDe(plan.valor_plan, rm) };
  return { ...plan, modo_plan: 'kg', valor_plan: pesoPlaneado(plan, rm) ?? KG_DE_PARTIDA };
}

// ---------- Hacer las series ----------

interface Hecho {
  reps: number;
  /** `null` en transición. */
  kg: number | null;
  /** Los que tenía, si se había deshecho para corregirla. */
  rpe?: number | null;
  rir?: number | null;
}

/**
 * Confirma una serie pendiente: pasa a `hecha` con esas reps y esos kg. Si ya no está pendiente (un doble toque) o son 0 reps, no hace nada.
 */
export function confirmarSerie(sesion: Sesion, serieId: string, hecho: Hecho): Sesion {
  if (hecho.reps < 1 || buscarSerie(sesion, serieId)?.serie.estado !== 'pendiente') return sesion;
  return cambiarSerie(sesion, serieId, (s) => ({ ...s, estado: 'hecha', reps: hecho.reps, kg: hecho.kg, rpe: hecho.rpe ?? null, rir: hecho.rir ?? null }));
}

/**
 * Devuelve una serie hecha a `pendiente` para corregirla. Sigue siendo un test
 * si lo era: al confirmarla otra vez, su marca la sigue (4.6).
 */
export function deshacerSerie(sesion: Sesion, serieId: string): Sesion {
  if (buscarSerie(sesion, serieId)?.serie.estado !== 'hecha') return sesion;
  return cambiarSerie(sesion, serieId, (s) => ({ ...s, estado: 'pendiente', reps: null, kg: null, rpe: null, rir: null }));
}

/** «No realizada» y «Dejar pendiente»: la serie se queda sin datos y deja de ser test. */
export function dejarSerie(sesion: Sesion, serieId: string, estado: 'pendiente' | 'no_realizada'): Sesion {
  return cambiarSerie(sesion, serieId, (s) => ({ ...s, estado, reps: null, kg: null, rpe: null, rir: null, es_test: false }));
}

/** El RPE de una serie hecha; el mismo otra vez lo quita. */
export function elegirRpe(sesion: Sesion, serieId: string, rpe: number): Sesion {
  return cambiarSerie(sesion, serieId, (s) => (s.estado === 'hecha' ? { ...s, rpe: s.rpe === rpe ? null : rpe } : s));
}

/** Un test necesita kg: la marca es un peso (4.6), y sin lastre es 0. */
export function puedeSerTest(serie: SerieGym): boolean {
  return serie.estado === 'hecha' && serie.kg !== null && serie.kg > 0;
}

/** Si ese ejercicio es un test en este entreno. Si sale dos veces, es un solo test (4.5). */
export const esTestGym = (sesion: Sesion, ejercicioId: string): boolean => ejerciciosGym(sesion).some((e) => e.ejercicio_id === ejercicioId && e.es_test);

/** «Test de este ejercicio». Al apagarlo, los RIR apuntados se quedan y vuelven al encenderlo (4.5). */
export function alternarTest(sesion: Sesion, ejercicioId: string): Sesion {
  const es_test = !esTestGym(sesion, ejercicioId);
  return cambiarGym(sesion, (ejs) =>
    ejs.map((e) => (e.ejercicio_id !== ejercicioId ? e : { ...e, es_test, series: es_test ? e.series : e.series.map((s) => (s.es_test ? { ...s, es_test: false } : s)) })),
  );
}

/** Cuántas repeticiones más podrías haber hecho (5.1). */
export const RIR = [0, 1, 2, 3, 4] as const;

/** El RIR de una serie hecha con kg; el mismo otra vez lo quita. */
export function elegirRir(sesion: Sesion, serieId: string, rir: number): Sesion {
  return cambiarSerie(sesion, serieId, (s) => (puedeSerTest(s) ? { ...s, rir: s.rir === rir ? null : rir } : s));
}

/** La primera serie pendiente o, si se da una, la primera que viene detrás, aunque sea de otro ejercicio. `null` si no hay más. */
export function siguientePendiente(sesion: Sesion, despuesDe: string | null = null): string | null {
  const series = ejerciciosGym(sesion).flatMap((e) => e.series);
  const desde = despuesDe === null ? 0 : series.findIndex((s) => s.id === despuesDe) + 1;
  return series.slice(desde).find((s) => s.estado === 'pendiente')?.id ?? null;
}

// ---------- Cálculos ----------

/**
 * El RM vigente en la fecha del entreno (4.6) de cada ejercicio, por su `id`.
 * Las marcas que salieron de este mismo entreno no cuentan: una referencia nueva
 * no cambia su sesión, tampoco si al editarla se mueve de día. Y si se corrige
 * su hora, propone ya los pesos con los que se quedará al guardar.
 */
export function rmVigentes(datos: Pick<Datos, 'sesiones' | 'referencias'>, sesion: Sesion): (ejercicioId: string) => number | null {
  const suyas = new Set(seriesDeSesion(sesion).map((c) => c.serie.id));
  const referencias = referenciasAlMover(datos, sesion).filter((r) => r.serie_id === null || !suyas.has(r.serie_id));
  const inicios = iniciosPorSerie(datos.sesiones);
  return (id) => rmVigente(referencias, id, sesion, inicios);
}

/** Volumen en kg: reps × kg de las series hechas (8). Las de transición no llevan kg: no suman. */
export function volumenDe(ejercicio: EjercicioGym): number {
  return ejercicio.series.reduce((v, s) => (s.estado === 'hecha' ? v + (s.reps ?? 0) * (s.kg ?? 0) : v), 0);
}

/** Intensidad media (8): la media de kg / RM de las series hechas, de 0 a 1. `null` sin RM o sin series hechas. */
export function intensidadMedia(ejercicio: EjercicioGym, rm: number | null): number | null {
  const kgs = ejercicio.series.flatMap((s) => (s.estado === 'hecha' && s.kg !== null ? [s.kg] : []));
  if (rm === null || kgs.length === 0) return null;
  return kgs.reduce((suma, kg) => suma + kg / rm, 0) / kgs.length;
}

/**
 * Si una serie hecha cumple su plan: llega al volumen planeado (reps × kg).
 * Cuando no hay kg que contar (transición, o calistenia sin lastre), si llega a
 * las reps. `null` si no hay con qué comparar: un plan en % sin RM vigente.
 */
export function cumplePlan(serie: SerieGym, kgPlan: number | null): boolean | null {
  if (serie.estado !== 'hecha' || serie.reps === null) return null;
  if (serie.kg === null) return serie.reps >= serie.reps_plan;
  if (kgPlan === null) return null;
  const planeado = serie.reps_plan * kgPlan;
  const real = serie.reps * serie.kg;
  return planeado === 0 && real === 0 ? serie.reps >= serie.reps_plan : real >= planeado;
}
