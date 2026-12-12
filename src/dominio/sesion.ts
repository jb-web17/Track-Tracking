// Terminar un entreno (4.4 y 6): lo pendiente pasa a no realizado y la
// sesión queda guardada con su hora de fin y su duración.
import { mapearSeries, seriesDeSesion } from './series';
import type { Instante, Sesion } from './tipos';

/** Cuántas series siguen pendientes. La pantalla avisa antes de guardar si hay alguna. */
export function contarPendientes(sesion: Sesion): number {
  return seriesDeSesion(sesion).filter((c) => c.serie.estado === 'pendiente').length;
}

export type ResultadoTerminar = { ok: true; sesion: Sesion } | { ok: false; error: string };

/**
 * Cierra un borrador: `pendiente` → `no_realizada`, estado `guardada`, `fin_ms`,
 * `duracion_s` (= fin − inicio) y se quitan las secciones que se quedaron sin ejercicios.
 * Calcular los PR no es cosa de esta función: se hace después, sobre todas las sesiones.
 */
export function terminarSesion(sesion: Sesion, ahora: Instante): ResultadoTerminar {
  if (sesion.estado !== 'borrador') return { ok: false, error: 'Esta sesión ya estaba guardada.' };
  if (sesion.titulo.trim() === '') return { ok: false, error: 'Pon un título a la sesión antes de guardarla.' };
  const sinPendientes = mapearSeries(sesion, (serie) => (serie.estado === 'pendiente' ? { ...serie, estado: 'no_realizada' } : serie));
  return {
    ok: true,
    sesion: {
      ...sinPendientes,
      secciones: sinPendientes.secciones.filter((s) => s.ejercicios.length > 0),
      titulo: sesion.titulo.trim(),
      estado: 'guardada',
      fin_ms: ahora,
      duracion_s: Math.max(0, Math.round((ahora - sesion.inicio_ms) / 1000)),
      actualizado_en: ahora,
    },
  };
}
