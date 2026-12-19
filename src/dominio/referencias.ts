// Referencias: cuál está vigente para una sesión (4.6), Epley, peso planeado
// (5.1) y objetivo de carrera (5.2).
import { seriesDeSesion } from './series';
import type { Ajustes, Fecha, Instante, Referencia, SeccionId, SerieCarrera, SerieGym, Sesion } from './tipos';

/** Lo que hace falta de una sesión para saber qué referencias son anteriores a ella. */
export interface MomentoSesion {
  fecha: Fecha;
  inicio_ms: Instante;
}

/** Para cada serie, el `inicio_ms` de su sesión. Se calcula una vez con `iniciosPorSerie`. */
export type InicioPorSerie = ReadonlyMap<string, Instante>;

export function iniciosPorSerie(sesiones: readonly Sesion[]): Map<string, Instante> {
  const inicios = new Map<string, Instante>();
  for (const s of sesiones) for (const c of seriesDeSesion(s)) inicios.set(c.serie.id, s.inicio_ms);
  return inicios;
}

/**
 * El momento de una referencia, para compararla con las sesiones de su mismo día
 * (4.6): si viene de una serie, el inicio de la sesión de esa serie; si se
 * escribió a mano (o su serie ya no está), su `creado_en`.
 * Ejemplo: un test del 2-dic a las 10:00 añadido hoy tiene `creado_en` de hoy,
 * pero su momento es el 2-dic a las 10:00.
 */
export function momentoReferencia(ref: Referencia, inicios: InicioPorSerie): Instante {
  return (ref.serie_id !== null ? inicios.get(ref.serie_id) : undefined) ?? ref.creado_en;
}

/**
 * Una referencia es anterior a una sesión si su fecha es anterior o, siendo del
 * mismo día, su momento es anterior al inicio de la sesión. Sin fecha, es
 * anterior a todo (4.6). Así, un test no afecta a su propio entreno, sí a los
 * que empezaron después ese día.
 */
export function esReferenciaAnterior(ref: Referencia, sesion: MomentoSesion, inicios: InicioPorSerie): boolean {
  if (ref.fecha === null) return true;
  if (ref.fecha !== sesion.fecha) return ref.fecha < sesion.fecha;
  return momentoReferencia(ref, inicios) < sesion.inicio_ms;
}

/** Positivo si `a` es mejor marca que `b`: menos tiempo en carrera; en lo demás, más. */
const mejorMarca = (a: Referencia, b: Referencia) => (a.seccion === 'carrera' ? b.valor - a.valor : a.valor - b.valor);

/**
 * Orden cronológico de las referencias: sin fecha primero; luego por fecha y por
 * su momento. Dos tests del mismo ejercicio en un mismo entreno tienen el mismo
 * momento: cuenta como última la mejor (4.6), aunque se guardara antes.
 */
export function compararReferencias(a: Referencia, b: Referencia, inicios: InicioPorSerie): number {
  if (a.fecha !== b.fecha) {
    if (a.fecha === null) return -1;
    if (b.fecha === null) return 1;
    return a.fecha < b.fecha ? -1 : 1;
  }
  return momentoReferencia(a, inicios) - momentoReferencia(b, inicios) || mejorMarca(a, b) || a.creado_en - b.creado_en;
}

/**
 * La referencia vigente para una sesión: la más reciente de las anteriores con
 * esa clave (4.6). `inicios` sale de `iniciosPorSerie` con todas las sesiones.
 */
export function referenciaVigente(
  referencias: readonly Referencia[],
  seccion: SeccionId,
  clave: string,
  sesion: MomentoSesion,
  inicios: InicioPorSerie,
): Referencia | null {
  let vigente: Referencia | null = null;
  for (const ref of referencias) {
    if (ref.seccion !== seccion || ref.clave !== clave || !esReferenciaAnterior(ref, sesion, inicios)) continue;
    if (vigente === null || compararReferencias(ref, vigente, inicios) > 0) vigente = ref;
  }
  return vigente;
}

/** 1RM estimado con Epley: `kg × (1 + reps / 30)`. Con 1 repetición, los kg (4.6). Sin redondear. */
export function epley(kg: number, reps: number): number {
  return reps <= 1 ? kg : kg * (1 + reps / 30);
}

/** Redondea al múltiplo de `paso` más cercano: `redondearA(96, 2.5)` → 95. */
export function redondearA(valor: number, paso: number): number {
  return Math.round(valor / paso) * paso;
}

/** Valor de la referencia que crea un test de gimnasio: kg reales, o Epley redondeado a 0,25 (4.6). */
export function valorDesdeTest(kg: number, reps: number, metodo: 'real' | 'epley'): number {
  if (metodo === 'real' || reps <= 1) return kg;
  return redondearA(epley(kg, reps), 0.25);
}

/**
 * Peso planeado de una serie de gimnasio (5.1), sin guardar.
 * - Modo kg: el `valor_plan`.
 * - Modo % con RM vigente: `RM × % / 100`, redondeado a 2,5 kg.
 * - Modo % sin RM vigente: `null` (no hay peso que proponer).
 */
export function pesoPlaneado(serie: Pick<SerieGym, 'modo_plan' | 'valor_plan'>, rmVigente: number | null): number | null {
  if (serie.modo_plan === 'kg') return serie.valor_plan;
  if (rmVigente === null) return null;
  return redondearA((rmVigente * serie.valor_plan) / 100, 2.5);
}

/**
 * Objetivo de una serie de carrera en centésimas (5.2), sin guardar.
 * Manual si el usuario lo fijó; si no, `test / (intensidad / 100)`, con el test
 * de la referencia vigente de esa distancia y calzado o, si no hay, el de ajustes.
 * Las series con vallas no tienen objetivo.
 */
export function objetivoCarrera(
  serie: Pick<SerieCarrera, 'objetivo_cs' | 'distancia_m' | 'vallas'>,
  intensidadPct: number,
  referenciaVigenteCarrera: Referencia | null,
  ajustes: Pick<Ajustes, 'objetivos_distancia_cs'>,
): number | null {
  if (serie.vallas !== null) return null;
  if (serie.objetivo_cs !== null) return serie.objetivo_cs;
  if (serie.distancia_m === null) return null;
  const test = referenciaVigenteCarrera?.valor ?? ajustes.objetivos_distancia_cs[String(serie.distancia_m)] ?? null;
  if (test === null) return null;
  return Math.round((test * 100) / intensidadPct);
}
