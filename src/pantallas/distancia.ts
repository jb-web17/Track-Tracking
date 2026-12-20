// Escribir una distancia o una altura solo con cifras, como un tiempo
// (tiempo.ts): entran por la derecha. «645» es 6,45 m y «1480», 14,80 m. Sin
// coma y sin + ni −.
import { formatearDecimal } from '../dominio/formato';
import { pulsarCifras, type Casilla, type TeclaCifra } from './tiempo';

/** Hasta 99,99 m. */
export const MAX_CIFRAS_DISTANCIA = 4;
/** Hasta 9,99 m. */
export const MAX_CIFRAS_ALTURA = 3;

/** Las cifras en centímetros: «645» → 645. `null` si no hay o si es 0. */
export const centimetrosDe = (cifras: string): number | null => Number(cifras) || null;

/** Lo que se ve mientras se escribe, sin la unidad: «6» → «0,06», «645» → «6,45». Vacío sin cifras. */
export const textoDistancia = (cifras: string): string => (cifras === '' ? '' : formatearDecimal(Number(cifras) / 100, 2));

export const pulsarDistancia = (casilla: Casilla, tecla: TeclaCifra, max = MAX_CIFRAS_DISTANCIA): Casilla => pulsarCifras(casilla, tecla, max);
