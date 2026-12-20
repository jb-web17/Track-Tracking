// Cálculo de PR (sección 7). Es una función pura: recibe todas las sesiones y
// referencias y devuelve qué series son PR. Se recalcula entero al guardar,
// editar, borrar o importar.
import { esReferenciaAnterior, iniciosPorSerie, type InicioPorSerie } from './referencias';
import { esMejor, mapearSeries, marcaDeSerie, seriesDeSesion, type Marca, type SerieEnContexto } from './series';
import type { Referencia, SeccionId, SerieGym, Sesion } from './tipos';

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

/** Devuelve los `id` de las series que son PR. */
export function calcularPR(sesiones: readonly Sesion[], referencias: readonly Referencia[]): Set<string> {
  const prs = new Set<string>();
  /** Mejor marca de cada clave en las sesiones ya recorridas. */
  const historial = new Map<string, number>();
  /** El momento de las referencias que vienen de una serie: el inicio de su sesión (4.6). */
  const inicios = iniciosPorSerie(sesiones);

  for (const sesion of ordenarSesiones(sesiones.filter((s) => s.estado === 'guardada'))) {
    const series = seriesDeSesion(sesion);
    const refsAnteriores = referenciasAnteriores(referencias, sesion, series, inicios);

    // --- Carrera, saltos y lanzamientos: la mejor serie de cada clave en esta sesión (regla 3).
    const mejores = mejoresDe(series);
    for (const m of mejores.values()) {
      const anterior = mejorAnterior(m, historial, refsAnteriores);
      // La primera marca de una clave no es PR (regla 2); con vallas, nunca en entreno (regla 6).
      if (anterior !== null && !m.conVallas && esMejor(m.valor, anterior, m.mejorEs)) prs.add(m.serieId);
    }
    anotar(historial, mejores);

    // --- Gimnasio: solo series de test que crearon su referencia (reglas 1 y 7).
    const candidatas = new Map<string, { serieId: string; valor: number }>();
    for (const ctx of series) {
      if (ctx.seccion !== 'gym') continue;
      const s = ctx.serie as SerieGym;
      if (!s.es_test || s.estado !== 'hecha') continue;
      const clave = ctx.ejercicio.ejercicio_id;
      const suyas = referencias.filter((r) => r.seccion === 'gym' && r.serie_id === s.id && r.clave === clave);
      if (suyas.length === 0) continue; // sin referencia, la serie no cuenta para el PR
      const valor = Math.max(...suyas.map((r) => r.valor));
      const actual = candidatas.get(clave);
      if (!actual || valor > actual.valor) candidatas.set(clave, { serieId: s.id, valor });
    }
    for (const [clave, c] of candidatas) {
      const anteriores = refsAnteriores.filter((r) => r.seccion === 'gym' && r.clave === clave).map((r) => r.valor);
      if (anteriores.length > 0 && c.valor > Math.max(...anteriores)) prs.add(c.serieId);
    }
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
