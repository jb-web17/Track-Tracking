// Referencias: cuál está vigente para una sesión (4.6), Epley y peso planeado (5.1).
import { seriesDeSesion } from './series';
import type { Datos, EjercicioGym, Fecha, Instante, MetodoRM, Referencia, SeccionId, SerieGym, SeriesDeTest, Sesion } from './tipos';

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
 * Escrita a mano por el usuario. Una marca de test que pierde su serie («suelta»)
 * no lo es: conserva su método, y así no cuenta en el entreno del que salió (4.6).
 */
export const esAMano = (ref: Pick<Referencia, 'metodo'>): boolean => ref.metodo === 'manual';

/**
 * El momento de una referencia que no está escrita a mano, para compararla con
 * las sesiones de su mismo día (4.6): el inicio de la sesión de su serie o, si
 * la ha perdido, su `creado_en`.
 * Ejemplo: un test del 2-dic a las 10:00 añadido hoy tiene `creado_en` de hoy,
 * pero su momento es el 2-dic a las 10:00.
 */
export function momentoReferencia(ref: Referencia, inicios: InicioPorSerie): Instante {
  return (ref.serie_id !== null ? inicios.get(ref.serie_id) : undefined) ?? ref.creado_en;
}

/**
 * Si una referencia cuenta para una sesión (4.6): las de fecha anterior, las que
 * no tienen fecha y, de su mismo día, las escritas a mano (a cualquier hora) y
 * las de los tests de entrenos que empezaron antes. Así, un test no afecta a su
 * propio entreno, y un RM escrito a mitad del entreno sí.
 */
export function esReferenciaAnterior(ref: Referencia, sesion: MomentoSesion, inicios: InicioPorSerie): boolean {
  if (ref.fecha === null) return true;
  if (ref.fecha !== sesion.fecha) return ref.fecha < sesion.fecha;
  return esAMano(ref) || momentoReferencia(ref, inicios) < sesion.inicio_ms;
}

/** Con qué RM contaba una marca en un momento: el de la última elección de entonces (4.6). Sin elecciones, `null`. */
const metodoEn = (ref: Referencia, momento: Instante): MetodoRM | null =>
  ref.elecciones.filter((e) => e.desde_ms === null || e.desde_ms <= momento).at(-1)?.metodo ?? null;

/** Lo que vale una marca en un momento. Así, cambiar de RM no toca los entrenos que empezaron antes. */
export function valorEn(ref: Referencia, momento: Instante): number {
  const metodo = metodoEn(ref, momento);
  return (ref.test_gym && metodo ? valorDeTest(ref.test_gym, metodo) : null) ?? ref.valor;
}

/** La última de una lista según `comparar`, o `null` si está vacía. */
function ultima(refs: readonly Referencia[], comparar: (a: Referencia, b: Referencia) => number): Referencia | null {
  return refs.reduce<Referencia | null>((u, r) => (u === null || comparar(r, u) > 0 ? r : u), null);
}

/**
 * La más reciente de varias referencias de una misma clave (4.6): la de fecha
 * posterior (sin fecha, la primera de todas). De la misma fecha:
 * - entre las de test, la de momento posterior; dos del mismo entreno tienen el
 *   mismo momento, y cuenta la mejor en `momento` (si no se da, ahora);
 * - entre las escritas a mano, la última que se escribió;
 * - si queda una de cada, la que se escribió después.
 */
export function masReciente(refs: readonly Referencia[], inicios: InicioPorSerie, momento: Instante = Infinity): Referencia | null {
  const fecha = refs.reduce((f, r) => ((r.fecha ?? '') > f ? (r.fecha ?? '') : f), '');
  const delDia = refs.filter((r) => (r.fecha ?? '') === fecha);
  const porEscrito = (a: Referencia, b: Referencia) => a.creado_en - b.creado_en;
  /** Positivo si `a` es mejor marca que `b`: menos tiempo en carrera; en lo demás, más. */
  const mejorMarca = (a: Referencia, b: Referencia) => (a.seccion === 'carrera' ? b.valor - a.valor : valorEn(a, momento) - valorEn(b, momento));
  const aMano = ultima(delDia.filter(esAMano), porEscrito);
  const deTest = ultima(
    delDia.filter((r) => !esAMano(r)),
    (a, b) => momentoReferencia(a, inicios) - momentoReferencia(b, inicios) || mejorMarca(a, b) || porEscrito(a, b),
  );
  if (!aMano || !deTest) return aMano ?? deTest;
  return aMano.creado_en > deTest.creado_en ? aMano : deTest;
}

/**
 * La referencia vigente para una sesión: la más reciente de las que cuentan para
 * ella con esa clave (4.6). `inicios` sale de `iniciosPorSerie` con todas las sesiones.
 */
export function referenciaVigente(
  referencias: readonly Referencia[],
  seccion: SeccionId,
  clave: string,
  sesion: MomentoSesion,
  inicios: InicioPorSerie,
): Referencia | null {
  return masReciente(
    referencias.filter((r) => r.seccion === seccion && r.clave === clave && esReferenciaAnterior(r, sesion, inicios)),
    inicios,
    sesion.inicio_ms,
  );
}

/** Si alguna serie de la sesión calcula con el RM de ese ejercicio, que puede no ser el suyo (4.5). */
export const usaRM = (sesion: Sesion, ejercicioId: string): boolean =>
  seriesDeSesion(sesion).some((c) => c.seccion === 'gym' && (c.ejercicio as EjercicioGym).rm_de_id === ejercicioId);

/**
 * Las elecciones de una marca si un entreno pasa de empezar en `de` a empezar en
 * `a` y se lleva el RM que tenía. `inicios`: cuándo empiezan los demás, que
 * también conservan el suyo.
 * Ejemplo: se cambió a real a las 18:00, a mitad de un entreno, y su inicio pasa
 * a las 17:50 → real desde las 17:50.
 */
function eleccionesAlMover(ref: Referencia, de: Instante, a: Instante, inicios: readonly Instante[]): Referencia['elecciones'] {
  const [suya, despues] = [metodoEn(ref, de)!, metodoEn(ref, a + 1)!];
  const [primera, ...otras] = ref.elecciones.filter((e) => e.desde_ms !== a && e.desde_ms !== a + 1);
  const puestas = [...otras, { metodo: suya, desde_ms: a }, { metodo: despues, desde_ms: a + 1 }].sort((x, y) => x.desde_ms! - y.desde_ms!);
  // Entre las dos horas solo se quedan las que usa algún entreno; la última es la que vale ahora.
  const [desde, hasta] = [Math.min(de, a), Math.max(de, a) + 1];
  const usadas = puestas.filter(({ desde_ms }, i) => {
    const siguiente = puestas[i + 1]?.desde_ms;
    if (siguiente == null || desde_ms! < desde || desde_ms! > hasta) return true;
    return [a, ...inicios].some((t) => desde_ms! <= t && t < siguiente);
  });
  return [primera!, ...usadas].filter((e, i, todas) => i === 0 || e.metodo !== todas[i - 1]!.metodo);
}

/**
 * Las marcas con las que un entreno guardado conserva su RM al corregir cuándo
 * empezó (4.6), sea antes o después de un cambio de RM. `sesion` es la versión
 * nueva; la guardada está en los datos. Las que no cambian son el mismo objeto.
 * Solo toca las elecciones: si al cambiar de día el entreno queda antes del test,
 * esa marca no cuenta para él y no hay nada que conservar.
 */
export function referenciasAlMover({ sesiones, referencias }: Pick<Datos, 'sesiones' | 'referencias'>, sesion: Sesion): Referencia[] {
  const original = sesiones.find((s) => s.id === sesion.id);
  if (!original || original.inicio_ms === sesion.inicio_ms) return referencias;
  const otras = sesiones.filter((s) => s !== original);
  const [antes, despues] = [iniciosPorSerie(sesiones), iniciosPorSerie([...otras, sesion])];
  return referencias.map((ref) => {
    const [de, a] = [original.inicio_ms, sesion.inicio_ms];
    if (ref.seccion !== 'gym' || metodoEn(ref, de) === metodoEn(ref, a) || !usaRM(sesion, ref.clave)) return ref;
    if (!esReferenciaAnterior(ref, original, antes) || !esReferenciaAnterior(ref, sesion, despues)) return ref;
    return { ...ref, elecciones: eleccionesAlMover(ref, de, a, otras.map((s) => s.inicio_ms)) };
  });
}

/** El RM de un ejercicio para una sesión: el de su referencia vigente, con la elección que valía al empezar (4.6). */
export function rmVigente(referencias: readonly Referencia[], ejercicioId: string, sesion: MomentoSesion, inicios: InicioPorSerie): number | null {
  const ref = referenciaVigente(referencias, 'gym', ejercicioId, sesion, inicios);
  return ref && valorEn(ref, sesion.inicio_ms);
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

/** El RM de un test con ese método (4.6). `null` si le falta el dato: el estimado, o el RIR. */
export function valorDeTest({ real, estimado }: SeriesDeTest, metodo: MetodoRM): number | null {
  if (metodo === 'real') return real.kg;
  if (estimado === null) return null;
  if (metodo === 'epley') return valorDesdeTest(estimado.kg, estimado.reps, 'epley');
  return estimado.rir === null ? null : valorDesdeTest(estimado.kg, estimado.reps + estimado.rir, 'epley');
}

/** El test que da una sola serie: la más pesada y la del estimado son la misma. */
export function testDeUnaSerie({ kg, reps, rir }: { kg: number; reps: number; rir: number | null }): SeriesDeTest {
  return { real: { kg, reps }, estimado: { kg, reps, rir } };
}

/**
 * Los RM entre los que se puede elegir en un test (4.6): los tres si hay RIR.
 * Con RIR 0 los dos estimados coinciden y sale uno, «con RIR»; sin apuntarlo,
 * solo hay «sin RIR». Si el estimado da los mismos kg (1 repetición), no hay
 * nada que elegir.
 */
export function metodosElegibles(test: SeriesDeTest): MetodoRM[] {
  const { real, estimado } = test;
  if (estimado?.rir) return ['real', 'epley', 'epley_rir'];
  if (estimado === null || valorDeTest(test, 'epley') === real.kg) return ['real'];
  return ['real', estimado.rir === null ? 'epley' : 'epley_rir'];
}

/** El método más parecido que se puede calcular con ese test: sin RIR apuntado, el estimado sin RIR; sin estimado, el real. */
function metodoPosible(test: SeriesDeTest, metodo: MetodoRM): MetodoRM {
  if (valorDeTest(test, metodo) !== null) return metodo;
  return metodo === 'epley_rir' && valorDeTest(test, 'epley') !== null ? 'epley' : 'real';
}

/**
 * Los campos de una marca cuando cambia lo hecho en su test (se corrigen los
 * kg, las reps o el RIR): las mismas elecciones, con los datos nuevos.
 */
export function camposDeTest(test: SeriesDeTest, elecciones: Referencia['elecciones']): Pick<Referencia, 'test_gym' | 'elecciones' | 'metodo' | 'valor'> {
  const nuevas = elecciones.map((e) => ({ ...e, metodo: metodoPosible(test, e.metodo) }));
  const { metodo } = nuevas.at(-1)!;
  return { test_gym: test, elecciones: nuevas, metodo, valor: valorDeTest(test, metodo)! };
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
