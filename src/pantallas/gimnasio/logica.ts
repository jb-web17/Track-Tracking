// Lo que Gimnasio dice con palabras y lo que haría ✓ en cada serie, sin interfaz.
import { es } from '../../textos/es';
import { formatearCifraKg, formatearDiferencia, formatearDiferenciaKg, formatearEntero, formatearKg, formatearPorcentaje } from '../../dominio/formato';
import { intensidadMedia, volumenDe, type Plan } from '../../dominio/gimnasio';
import { testDeUnaSerie, valorDeTest } from '../../dominio/referencias';
import type { EjercicioGym, SerieGym } from '../../dominio/tipos';
import { valorDe, type Campo } from './teclado';

const t = es.gimnasio;

/** Lo escrito en una serie antes de confirmarla. Es estado de pantalla: no se guarda (5.1). */
export interface Escrito {
  reps: string | null;
  kg: string | null;
  /** El RPE que tenía, si se ha deshecho para corregirla. */
  rpe: number | null;
  /** El RIR que tenía: igual. */
  rir: number | null;
}
export const NADA_ESCRITO: Escrito = { reps: null, kg: null, rpe: null, rir: null };

/** El número que se ve en una casilla de una serie pendiente: lo escrito o lo del plan. `null`: «—» (o no lleva kg). */
export function visible(serie: Plan, escrito: Escrito, kgPlan: number | null, campo: Campo): number | null {
  const texto = escrito[campo];
  if (texto !== null) return valorDe(texto, campo);
  return campo === 'reps' ? serie.reps_plan : kgPlan;
}

/** Lo que guarda ✓, o la casilla que falta por rellenar: los kg de un % sin RM, o unas reps de 0 (6). */
export function alConfirmar(serie: Plan, escrito: Escrito, kgPlan: number | null, transicion: boolean): { reps: number; kg: number | null } | { falta: Campo } {
  const reps = visible(serie, escrito, kgPlan, 'reps');
  const kg = transicion ? null : visible(serie, escrito, kgPlan, 'kg');
  if (!transicion && kg === null) return { falta: 'kg' };
  if (reps === null || reps < 1) return { falta: 'reps' };
  return { reps, kg };
}

const pct = (plan: Plan) => formatearPorcentaje(plan.valor_plan / 100);

/** Debajo de una serie pendiente: «plan 5 × 95 kg · 80 %». */
export function textoPlan(plan: Plan, kgPlan: number | null, transicion: boolean): string {
  if (transicion) return t.plan(t.reps(plan.reps_plan));
  if (kgPlan === null) return t.plan(t.partes([t.reps(plan.reps_plan), pct(plan), t.sinRM]));
  const peso = t.porKg(plan.reps_plan, formatearKg(kgPlan));
  return t.plan(plan.modo_plan === 'pct' ? t.partes([peso, pct(plan)]) : peso);
}

/** Debajo de una serie hecha: «-1 rep · RPE 9», «según plan». */
export function textoHecha(serie: SerieGym, kgPlan: number | null, transicion: boolean): string {
  const partes: string[] = [];
  const masReps = (serie.reps ?? 0) - serie.reps_plan;
  if (masReps !== 0) partes.push(t.difReps(formatearDiferencia(masReps), Math.abs(masReps)));
  if (!transicion && kgPlan !== null && serie.kg !== null && serie.kg !== kgPlan) partes.push(formatearDiferenciaKg(serie.kg - kgPlan));
  if (!transicion && kgPlan === null) partes.push(textoPlan(serie, null, false)); // no hay kg con los que comparar
  else if (partes.length === 0) partes.push(t.segunPlan);
  if (serie.rpe !== null) partes.push(t.rpe(serie.rpe));
  return t.partes(partes);
}

/** Lo que se hizo la semana anterior en la misma serie: «5 × 90», «5 rep» o «–». */
export function textoAnterior(serie: SerieGym | undefined, conUnidad = false): string {
  if (!serie || serie.estado !== 'hecha' || serie.reps === null) return t.nada;
  return serie.kg === null ? t.reps(serie.reps) : t.porKg(serie.reps, conUnidad ? formatearKg(serie.kg) : formatearCifraKg(serie.kg));
}

/** «RM 120 kg» o, si sale de otro ejercicio, «RM de Sentadilla a 90° · 120 kg». */
export function textoRM(ejercicio: EjercicioGym, rm: number | null, nombreDe: (id: string) => string): string {
  const propio = ejercicio.rm_de_id === ejercicio.ejercicio_id;
  if (rm === null) return propio ? t.sinRM : t.sinRMDe(nombreDe(ejercicio.rm_de_id));
  return propio ? t.rm(formatearKg(rm)) : t.rmDe(nombreDe(ejercicio.rm_de_id), formatearKg(rm));
}

/** El pie de la tarjeta: «Vol. 2325 kg · 78 % medio del RM». */
export function textoPie(ejercicio: EjercicioGym, rm: number | null): string {
  const volumen = volumenDe(ejercicio);
  const media = intensidadMedia(ejercicio, rm);
  return t.partes([...(volumen > 0 ? [t.volumenCorto(formatearKg(volumen))] : []), ...(media !== null ? [t.mediaRM(formatearPorcentaje(media))] : [])]);
}

/** La vista previa de «+ Series»: «3 × 5 rep al 80 % de 120 kg → 95 kg». */
export function textoVistaPrevia(series: number, plan: Plan, rm: number | null, kgPlan: number | null, transicion: boolean): string {
  const cuantas = t.seriesPorReps(series, plan.reps_plan);
  if (transicion || kgPlan === null) return cuantas;
  return plan.modo_plan === 'pct' && rm !== null ? t.vistaPct(cuantas, pct(plan), formatearKg(rm), formatearKg(kgPlan)) : t.vistaKg(cuantas, formatearKg(kgPlan));
}

/** El botón de «+ Series»: «Añadir 3 × 5 · 80 %». */
export function textoAnadir(series: number, plan: Plan, transicion: boolean): string {
  if (transicion) return t.anadir(t.seriesPorReps(series, plan.reps_plan));
  const valor = plan.modo_plan === 'pct' ? pct(plan) : formatearKg(plan.valor_plan);
  return t.anadir(t.partes([t.porKg(series, formatearEntero(plan.reps_plan)), valor]));
}

/** De dónde sale el peso planeado de una serie. `rmDe`: el nombre del otro ejercicio, si el RM es de otro. */
export function textoOrigen(plan: Plan, rm: number | null, kgPlan: number | null, rmDe: string | null): string {
  if (rm === null) return plan.modo_plan === 'pct' ? t.origen.pctSinRM : t.origen.kgSinRM;
  if (plan.modo_plan === 'kg') return t.origen.kg(formatearKg(rm));
  return t.origen.pct(pct(plan), rmDe, formatearKg(rm), formatearKg(kgPlan ?? 0));
}

/** Los dos RM estimados de una serie con RIR: 3 × 110 kg con RIR 1 → 121 y 124,75 kg. Sin RIR, `null`: así el calentamiento queda limpio (4.6). */
export function estimadosDe({ estado, reps, kg, rir }: SerieGym): { sinRir: string; conRir: string } | null {
  if (estado !== 'hecha' || reps === null || !kg || rir === null) return null;
  const test = testDeUnaSerie({ kg, reps, rir });
  return { sinRir: formatearKg(valorDeTest(test, 'epley')!), conRir: formatearKg(valorDeTest(test, 'epley_rir')!) };
}
