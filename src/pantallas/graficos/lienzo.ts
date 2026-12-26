// Lo que comparten los gráficos de carrera, saltos y lanzamientos, sin interfaz:
// la escala, el sitio de las cifras y las líneas.

/** El ancho del dibujo (`viewBox`). El de verdad lo pone la pantalla. */
export const ANCHO = 330;

/**
 * De un valor a su altura en el dibujo: lo mejor, arriba. En carrera es el tiempo
 * más bajo. Si todos son iguales, a media altura.
 */
export function escala(valores: readonly number[], { arriba, abajo }: { arriba: number; abajo: number }, mejorEs: 'menor' | 'mayor'): (valor: number) => number {
  const [min, max] = [Math.min(...valores), Math.max(...valores)];
  if (min === max) return () => (arriba + abajo) / 2;
  const [mejor, peor] = mejorEs === 'menor' ? [min, max] : [max, min];
  return (valor) => arriba + ((valor - mejor) / (peor - mejor)) * (abajo - arriba);
}

/** Lo que ocupa una cifra en negrita, contando con la letra más grande de los móviles estrechos. */
export const anchoDe = (texto: string): number => [...texto].reduce((ancho, c) => ancho + (/\d/.test(c) ? 8.6 : 4.5), 0);

/** El centro de una cifra, metido hacia dentro si se saldría por un lado. */
export const dentro = (x: number, ancho: number): number => Math.min(ANCHO - ancho / 2, Math.max(ancho / 2, x));

/** Los puntos de una línea, para `polyline`. */
export const trazo = (puntos: readonly { x: number; y: number }[]): string => puntos.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
