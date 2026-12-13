// Tarjeta «Tu objetivo» del Inicio (4.1): «Ahora» es la mejor marca de la
// distancia del objetivo, y el progreso va de la marca de inicio a la meta.
import { claveCarrera, marcaDeSerie, seriesDeSesion } from './series';
import type { Datos, Objetivo } from './tipos';

/**
 * Mejor tiempo (centésimas) en `distancia_m`, con o sin clavos, en sesiones
 * guardadas y en referencias. Las series con vallas no cuentan: son otra prueba.
 */
export function mejorTiempoDistancia(datos: Pick<Datos, 'sesiones' | 'referencias'>, distancia_m: number): number | null {
  const claves = new Set([true, false].map((clavos) => claveCarrera({ distancia_m, clavos, vallas: null })));
  let mejor: number | null = null;
  const anotar = (cs: number) => {
    if (mejor === null || cs < mejor) mejor = cs;
  };
  for (const sesion of datos.sesiones) {
    if (sesion.estado !== 'guardada') continue;
    for (const ctx of seriesDeSesion(sesion)) {
      const m = marcaDeSerie(ctx);
      if (m && m.seccion === 'carrera' && claves.has(m.clave)) anotar(m.valor);
    }
  }
  for (const r of datos.referencias) {
    if (r.seccion === 'carrera' && claves.has(r.clave)) anotar(r.valor);
  }
  return mejor;
}

export interface ProgresoObjetivo {
  /** Mejor marca actual, o `null` si aún no hay ninguna. */
  ahora_cs: number | null;
  /** Camino recorrido de inicio a meta, de 0 a 1. */
  fraccion: number;
  /** Lo que falta hasta la meta; `null` sin marca actual, 0 si ya se alcanzó. */
  falta_cs: number | null;
}

export function progresoObjetivo(objetivo: Objetivo, datos: Pick<Datos, 'sesiones' | 'referencias'>): ProgresoObjetivo {
  const ahora = mejorTiempoDistancia(datos, objetivo.distancia_m);
  if (ahora === null) return { ahora_cs: null, fraccion: 0, falta_cs: null };
  const recorrido = objetivo.inicio_cs - objetivo.meta_cs;
  const fraccion = recorrido > 0 ? (objetivo.inicio_cs - ahora) / recorrido : ahora <= objetivo.meta_cs ? 1 : 0;
  return { ahora_cs: ahora, fraccion: Math.min(1, Math.max(0, fraccion)), falta_cs: Math.max(0, ahora - objetivo.meta_cs) };
}
