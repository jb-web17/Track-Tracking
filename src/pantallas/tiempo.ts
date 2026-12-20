// Escribir un tiempo solo con cifras, como en el boceto de Carrera: entran por la
// derecha. «742» es 7,42 s y «14823», 1:48,23. El teclado numérico del móvil no
// tiene «:», y así tampoco hace falta la coma. Lo usan Marcas y Carrera, que
// tiene su propio teclado (carrera/TecladoTiempo.tsx).
import { separadorDecimal } from '../dominio/formato';

/** Hasta 99:59,99. */
const MAX_CIFRAS = 6;

/** Las cifras de lo que hay en el campo, sin ceros delante: «0,74» → «74». */
export function cifrasDe(texto: string): string {
  return texto.replace(/\D/g, '').replace(/^0+/, '').slice(0, MAX_CIFRAS);
}

/** Lo que se ve en el campo mientras se escribe: «7» → «0,07», «742» → «7,42», «14823» → «1:48,23». Vacío sin cifras. */
export function textoTiempo(cifras: string): string {
  if (cifras === '') return '';
  const c = cifras.padStart(3, '0');
  const centesimas = c.slice(-2);
  const segundos = c.slice(-4, -2);
  const minutos = c.slice(0, -4);
  return `${minutos ? `${minutos}:` : ''}${segundos}${separadorDecimal()}${centesimas}`;
}

/** Las cifras en centésimas: «742» → 742 y «14823» → 10823. `null` si no hay, si es 0 o si los segundos pasan de 59 con minutos delante. */
export function centesimasDe(cifras: string): number | null {
  if (!/^\d+$/.test(cifras)) return null;
  const segundos = Number(cifras.slice(-4)); // en centésimas, con las cifras de los segundos
  const minutos = Number(cifras.slice(0, -4) || '0');
  if (minutos > 0 && segundos >= 6000) return null;
  return minutos * 6000 + segundos || null;
}

/** Al revés, para corregir un tiempo ya guardado: 10823 → «14823» y 742 → «742». */
export function cifrasDeTiempo(cs: number): string {
  const minutos = Math.floor(cs / 6000);
  const segundos = String(cs % 6000);
  return minutos > 0 ? `${minutos}${segundos.padStart(4, '0')}` : segundos;
}

// ---------- El teclado de cifras (TecladoCifras.tsx) ----------

/** Las cifras escritas sin confirmar de cada serie, por su `id`. */
export type Cifras = Readonly<Record<string, string>>;

export type TeclaCifra = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | 'borrar';

export interface Casilla {
  cifras: string;
  /** Se acaba de entrar en la casilla: la primera cifra sustituye lo que hay. */
  estreno: boolean;
}

/** Pulsar una tecla. Con `max` cifras ya escritas, no hace nada. */
export function pulsarCifras({ cifras, estreno }: Casilla, tecla: TeclaCifra, max: number): Casilla {
  if (tecla === 'borrar') return { cifras: cifras.slice(0, -1), estreno: false };
  return { cifras: cifrasDe((estreno ? '' : cifras) + tecla).slice(0, max), estreno: false };
}

export const pulsarTiempo = (casilla: Casilla, tecla: TeclaCifra): Casilla => pulsarCifras(casilla, tecla, MAX_CIFRAS);
