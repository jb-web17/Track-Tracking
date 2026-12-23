// Cálculo de PR (sección 7). Es una función pura: recibe todas las sesiones y
// referencias y devuelve qué series son PR. Se recalcula entero al guardar,
// editar, borrar o importar.
import { esReferenciaAnterior, iniciosPorSerie, valorDeTest, type InicioPorSerie } from './referencias';
import { esMejor, mapearSeries, marcaDeSerie, seriesDeSesion, type Marca, type SerieEnContexto } from './series';
import type { Referencia, SeccionId, Sesion } from './tipos';

/** Orden de «anterior» (regla 2): por fecha y, dentro del mismo día, por `inicio_ms`. */
export function ordenarSesiones(sesiones: readonly Sesion[]): Sesion[] {
  return [...sesiones].sort((a, b) =>
    a.fecha !== b.fecha ? (a.fecha < b.fecha ? -1 : 1) : a.inicio_ms - b.inicio_ms || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
}

/** Los entrenos guardados anteriores a uno, el más reciente primero. Sirve también para uno en curso. */
export function anterioresA(sesiones: readonly Sesion[], sesion: Sesion): Sesion[] {
  const orden = ordenarSesiones([...sesiones.filter((s) => s.estado === 'guardada' && s.id !== sesion.id), sesion]);
  return orden.slice(0, orden.indexOf(sesion)).reverse();
}

const claveCompleta = (seccion: SeccionId, clave: string) => `${seccion}#${clave}`;

/** La mejor serie de cada clave en una sesión (regla 3). */
function mejoresDe(series: readonly SerieEnContexto[]): Map<string, Marca> {
  const mejores = new Map<string, Marca>();
  for (const ctx of series) {
    const m = marcaDeSerie(ctx);
    if (!m) continue;
    const k = claveCompleta(m.seccion, m.clave);
    const actual = mejores.get(k);
    if (!actual || esMejor(m.valor, actual.valor, m.mejorEs)) mejores.set(k, m);
  }
  return mejores;
}

/** Suma las marcas de una sesión a las mejores de las anteriores. */
function anotar(historial: Map<string, number>, mejores: ReadonlyMap<string, Marca>): void {
  for (const [k, m] of mejores) {
    const previa = historial.get(k);
    if (previa === undefined || esMejor(m.valor, previa, m.mejorEs)) historial.set(k, m.valor);
  }
}

/** Las referencias anteriores a una sesión (4.6), sin las creadas desde sus propias series. */
function referenciasAnteriores(referencias: readonly Referencia[], sesion: Sesion, series: readonly SerieEnContexto[], inicios: InicioPorSerie): Referencia[] {
  const suyas = new Set(series.map((c) => c.serie.id));
  return referencias.filter((r) => !(r.serie_id !== null && suyas.has(r.serie_id)) && esReferenciaAnterior(r, sesion, inicios));
}

type Comparable = Pick<Marca, 'seccion' | 'clave' | 'mejorEs'>;

/** La mejor marca anterior de la clave de `m` (regla 2): de otras sesiones o de las referencias. */
function mejorAnterior(m: Comparable, historial: ReadonlyMap<string, number>, refs: readonly Referencia[]): number | null {
  let mejor = historial.get(claveCompleta(m.seccion, m.clave)) ?? null;
  for (const r of refs) {
    if (r.seccion === m.seccion && r.clave === m.clave && (mejor === null || esMejor(r.valor, mejor, m.mejorEs))) mejor = r.valor;
  }
  return mejor;
}

/**
 * La mejor marca de cualquier clave anterior a una sesión: la misma con la que
 * se compara el PR (8). Sirve también para un entreno en curso.
 */
export function mejoresAnteriores(sesiones: readonly Sesion[], referencias: readonly Referencia[], sesion: Sesion): (m: Comparable) => number | null {
  const historial = new Map<string, number>();
  for (const s of anterioresA(sesiones, sesion)) anotar(historial, mejoresDe(seriesDeSesion(s)));
  const refs = referenciasAnteriores(referencias, sesion, seriesDeSesion(sesion), iniciosPorSerie(sesiones));
  return (m) => mejorAnterior(m, historial, refs);
}

/** Lo mismo para una serie hecha de esa sesión; `null` también si la serie no da ninguna marca. */
export function marcasAnteriores(sesiones: readonly Sesion[], referencias: readonly Referencia[], sesion: Sesion): (ctx: SerieEnContexto) => number | null {
  const mejor = mejoresAnteriores(sesiones, referencias, sesion);
  return (ctx) => {
    const m = marcaDeSerie(ctx);
    return m && mejor(m);
  };
}

// ---------- Gimnasio (regla 7) ----------

/** En gimnasio se compara real con real y estimado con estimado, y de los dos sale una sola insignia. */
export type TipoPR = 'real' | 'estimado';

export interface PRDeGimnasio {
  tipo: TipoPR;
  /** El RM con el que lo es, en kg. */
  valor: number;
}

/** Los RM con los que se compara una marca. `null`: no lo tiene. */
interface Comparables {
  real: number | null;
  sinRir: number | null;
  conRir: number | null;
}

const deTest = (r: Referencia): Comparables | null =>
  r.test_gym && { real: r.test_gym.real.kg, sinRir: valorDeTest(r.test_gym, 'epley'), conRir: valorDeTest(r.test_gym, 'epley_rir') };

/** Una marca anterior escrita a mano, o que no se sabe de qué serie salió, cuenta con su valor en las dos comparaciones. */
const comoAnterior = (r: Referencia): Comparables => deTest(r) ?? { real: r.valor, sinRir: r.valor, conRir: null };

/** La de un test nuevo. Sin saber de qué serie salió, su valor es lo que diga su método. */
const comoNueva = (r: Referencia): Comparables => deTest(r) ?? { real: r.metodo === 'epley' ? null : r.valor, sinRir: r.metodo === 'epley' ? r.valor : null, conRir: null };

/**
 * Qué PR es un test: supera a todos los anteriores uno a uno, en real o, si no,
 * en estimado. Con cada uno se compara con RIR solo si los dos lo tienen: si no,
 * empezar a apuntarlo daría un PR falso.
 */
function prDe(nueva: Referencia, anteriores: readonly Referencia[]): PRDeGimnasio | null {
  const { real, sinRir, conRir } = comoNueva(nueva);
  const otras = anteriores.map(comoAnterior);
  const supera = (mia: number | null, suya: number | null) => mia !== null && suya !== null && mia > suya;
  if (real !== null && otras.length > 0 && otras.every((o) => supera(real, o.real))) return { tipo: 'real', valor: real };
  const estimadas = otras.filter((o) => o.sinRir !== null);
  if (sinRir === null || estimadas.length === 0) return null;
  const mejora = estimadas.every((o) => (conRir !== null && o.conRir !== null ? supera(conRir, o.conRir) : supera(sinRir, o.sinRir)));
  return mejora ? { tipo: 'estimado', valor: conRir ?? sinRir } : null;
}

/** Los PR de gimnasio de una sesión, por el `id` de su serie: solo series de test que crearon su referencia (reglas 1 y 7). */
function deGimnasio(series: readonly SerieEnContexto[], referencias: readonly Referencia[], anteriores: readonly Referencia[]): Map<string, PRDeGimnasio> {
  const mejores = new Map<string, { serieId: string; pr: PRDeGimnasio }>();
  for (const { seccion, serie, ejercicio } of series) {
    if (seccion !== 'gym' || !serie.es_test || serie.estado !== 'hecha') continue;
    const clave = ejercicio.ejercicio_id;
    const delEjercicio = (r: Referencia) => r.seccion === 'gym' && r.clave === clave;
    for (const ref of referencias) {
      const pr = ref.serie_id === serie.id && delEjercicio(ref) ? prDe(ref, anteriores.filter(delEjercicio)) : null;
      // Con varios tests del ejercicio en el entreno, una sola insignia (regla 3): antes el real, y luego el mayor.
      const actual = mejores.get(clave)?.pr;
      if (pr && (!actual || (pr.tipo === actual.tipo ? pr.valor > actual.valor : pr.tipo === 'real'))) mejores.set(clave, { serieId: serie.id, pr });
    }
  }
  return new Map([...mejores.values()].map((m) => [m.serieId, m.pr]));
}

/** Qué PR de gimnasio es cada serie. Se calcula al enseñarlo: en los datos solo va `pr` (regla 7). */
export function prsDeGimnasio(sesiones: readonly Sesion[], referencias: readonly Referencia[]): Map<string, PRDeGimnasio> {
  const inicios = iniciosPorSerie(sesiones);
  const guardadas = sesiones.filter((s) => s.estado === 'guardada');
  return new Map(
    guardadas.flatMap((s) => {
      const series = seriesDeSesion(s);
      return [...deGimnasio(series, referencias, referenciasAnteriores(referencias, s, series, inicios))];
    }),
  );
}

/** Devuelve los `id` de las series que son PR. */
export function calcularPR(sesiones: readonly Sesion[], referencias: readonly Referencia[]): Set<string> {
  const prs = new Set<string>(prsDeGimnasio(sesiones, referencias).keys());
  /** Mejor marca de cada clave en las sesiones ya recorridas. */
  const historial = new Map<string, number>();
  /** El momento de las referencias que vienen de una serie: el inicio de su sesión (4.6). */
  const inicios = iniciosPorSerie(sesiones);

  // Carrera, saltos y lanzamientos: la mejor serie de cada clave en cada sesión (regla 3).
  for (const sesion of ordenarSesiones(sesiones.filter((s) => s.estado === 'guardada'))) {
    const series = seriesDeSesion(sesion);
    const refsAnteriores = referenciasAnteriores(referencias, sesion, series, inicios);
    const mejores = mejoresDe(series);
    for (const m of mejores.values()) {
      const anterior = mejorAnterior(m, historial, refsAnteriores);
      // La primera marca de una clave no es PR (regla 2); con vallas, nunca en entreno (regla 6).
      if (anterior !== null && !m.conVallas && esMejor(m.valor, anterior, m.mejorEs)) prs.add(m.serieId);
    }
    anotar(historial, mejores);
  }
  return prs;
}

/** Pone `pr` en cada serie según el conjunto. Las sesiones que no cambian se devuelven tal cual. */
export function aplicarPR(sesiones: readonly Sesion[], prs: ReadonlySet<string>): Sesion[] {
  return sesiones.map((ses) =>
    mapearSeries(ses, (serie) => {
      const pr = prs.has(serie.id);
      return serie.pr === pr ? serie : { ...serie, pr };
    }),
  );
}

/** Recalcula los `pr` de todas las sesiones (reglas 5 y 11.2, punto 4). */
export function recalcularPR<T extends { sesiones: Sesion[]; referencias: Referencia[] }>(datos: T): T {
  return { ...datos, sesiones: aplicarPR(datos.sesiones, calcularPR(datos.sesiones, datos.referencias)) };
}
