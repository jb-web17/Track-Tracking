// Dónde va cada cosa en el gráfico de evolución de un RM, sin interfaz.
import type { PuntoEvolucion } from '../../dominio/detalleGimnasio';

/** Las medidas del dibujo (`viewBox`). El ancho lo pone la pantalla. */
export const LIENZO = { ancho: 330, alto: 168, eje: 144, fechas: 162 } as const;
/** Entre estas alturas van los puntos. Dejan sitio encima y debajo para las cifras. */
const [ARRIBA, ABAJO] = [30, 116];

export interface PuntoDibujado {
  id: string;
  x: number;
  y: number;
  valor: number;
  /** Dónde va su cifra: en cada fecha, la del RM más alto encima y la del otro debajo, para que no se pisen. */
  debajo: boolean;
}

export interface Dibujo {
  /** El centro de cada fecha. */
  x: number[];
  /** Vacía si no hay ningún estimado distinto del real. */
  estimado: PuntoDibujado[];
  real: PuntoDibujado[];
}

/** Los tests a la misma distancia, sea cual sea el tiempo entre ellos. Más arriba, más kg. */
export function dibujarEvolucion(puntos: readonly PuntoEvolucion[]): Dibujo {
  const hueco = LIENZO.ancho / puntos.length;
  const x = puntos.map((_, i) => hueco * (i + 0.5));
  const valores = puntos.flatMap((p) => [p.estimado, p.real]).filter((v): v is number => v !== null);
  const [min, max] = [Math.min(...valores), Math.max(...valores)];
  const y = (v: number) => (max === min ? (ARRIBA + ABAJO) / 2 : ABAJO - ((v - min) / (max - min)) * (ABAJO - ARRIBA));
  const dos = puntos.some((p) => p.estimado !== null);
  const linea = (cual: 'estimado' | 'real') =>
    puntos.flatMap((p, i): PuntoDibujado[] => {
      const valor = p[cual];
      if (valor === null) return [];
      const realArriba = p.estimado !== null && p.real !== null && p.real > p.estimado;
      return [{ id: p.id, x: x[i]!, y: y(valor), valor, debajo: cual === 'real' ? dos && !realArriba : realArriba }];
    });
  return { x, estimado: linea('estimado'), real: linea('real') };
}

/** Los puntos de una línea, para `polyline`. */
export const trazo = (puntos: readonly PuntoDibujado[]): string => puntos.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
