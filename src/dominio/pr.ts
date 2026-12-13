// Cálculo de PR (sección 7). Es una función pura: recibe todas las sesiones y
// referencias y devuelve qué series son PR. Se recalcula entero al guardar,
// editar, borrar o importar.
import { esReferenciaAnterior, iniciosPorSerie } from './referencias';
import { esMejor, mapearSeries, marcaDeSerie, seriesDeSesion, type Marca } from './series';
import type { Referencia, SerieGym, Sesion } from './tipos';

/** Orden de «anterior» (regla 2): por fecha y, dentro del mismo día, por `inicio_ms`. */
export function ordenarSesiones(sesiones: readonly Sesion[]): Sesion[] {
  return [...sesiones].sort((a, b) =>
    a.fecha !== b.fecha ? (a.fecha < b.fecha ? -1 : 1) : a.inicio_ms - b.inicio_ms || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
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
    const idsDeEstaSesion = new Set(series.map((c) => c.serie.id));
    // Referencias anteriores a esta sesión, sin las creadas desde sus propias series.
    const refsAnteriores = referencias.filter(
      (r) => !(r.serie_id !== null && idsDeEstaSesion.has(r.serie_id)) && esReferenciaAnterior(r, sesion, inicios),
    );

    // --- Carrera, saltos y lanzamientos: la mejor serie de cada clave en esta sesión (regla 3).
    const mejoresDeLaSesion = new Map<string, Marca>();
    for (const ctx of series) {
      const m = marcaDeSerie(ctx);
      if (!m) continue;
      const k = `${m.seccion}#${m.clave}`;
      const actual = mejoresDeLaSesion.get(k);
      if (!actual || esMejor(m.valor, actual.valor, m.mejorEs)) mejoresDeLaSesion.set(k, m);
    }
    for (const [k, m] of mejoresDeLaSesion) {
      let anterior = historial.get(k);
      for (const r of refsAnteriores) {
        if (r.seccion === m.seccion && r.clave === m.clave && (anterior === undefined || esMejor(r.valor, anterior, m.mejorEs))) {
          anterior = r.valor;
        }
      }
      // La primera marca de una clave no es PR (regla 2); con vallas, nunca en entreno (regla 6).
      if (anterior !== undefined && !m.conVallas && esMejor(m.valor, anterior, m.mejorEs)) prs.add(m.serieId);
      const previa = historial.get(k);
      if (previa === undefined || esMejor(m.valor, previa, m.mejorEs)) historial.set(k, m.valor);
    }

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
