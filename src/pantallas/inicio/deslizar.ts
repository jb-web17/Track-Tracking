// Deslizar sobre el calendario para cambiar de mes, sin interfaz: si un
// movimiento del dedo cuenta como gesto de lado y hacia dónde va.

export interface Punto {
  x: number;
  y: number;
}

/** Menos que esto es un toque con el dedo algo torcido. */
const MINIMO_PX = 48;

/**
 * Cuántos meses avanza el gesto: 1 hacia la izquierda (el siguiente), −1 hacia
 * la derecha (el anterior) y 0 si es corto o va más bien hacia arriba o abajo.
 */
export function mesesDelGesto(desde: Punto, hasta: Punto): -1 | 0 | 1 {
  const dx = hasta.x - desde.x;
  const dy = hasta.y - desde.y;
  if (Math.abs(dx) < MINIMO_PX || Math.abs(dx) < 2 * Math.abs(dy)) return 0;
  return dx < 0 ? 1 : -1;
}
