// Formatos de pantalla (sección 2). Se guarda en enteros y unidades base; la
// coma decimal, la separación de miles y los símbolos de unidad salen de Intl
// con el idioma de la app, nunca escritos a mano.
import { IDIOMA } from '../textos/es';

const formateadores = new Map<string, Intl.NumberFormat>();

/** Un `Intl.NumberFormat` del idioma de la app, reutilizado (crearlos cuesta). */
function nf(opciones: Intl.NumberFormatOptions): Intl.NumberFormat {
  const clave = JSON.stringify(opciones);
  let f = formateadores.get(clave);
  if (!f) formateadores.set(clave, (f = new Intl.NumberFormat(IDIOMA, opciones)));
  return f;
}

const decimales = (min: number, max = min): Intl.NumberFormatOptions => ({ minimumFractionDigits: min, maximumFractionDigits: max });
const unidad = (u: string, min: number, max = min): Intl.NumberFormatOptions => ({ style: 'unit', unit: u, unitDisplay: 'short', ...decimales(min, max) });

/** Un símbolo del idioma: separador decimal, signo menos… */
function simbolo(tipo: Intl.NumberFormatPartTypes): string {
  return nf({}).formatToParts(-1.5).find((p) => p.type === tipo)?.value ?? '';
}

/** Centésimas → «7,42 s» o, desde 60 s, «1:48,23». */
export function formatearTiempo(cs: number): string {
  const v = Math.abs(cs);
  if (v < 6000) return nf(unidad('second', 2)).format(cs / 100);
  const signo = cs < 0 ? simbolo('minusSign') : '';
  const min = Math.floor(v / 6000);
  const seg = (v % 6000) / 100;
  return `${signo}${nf({}).format(min)}:${nf({ minimumIntegerDigits: 2, ...decimales(2) }).format(seg)}`;
}

/** Centímetros → «6,52 m». También sirve para alturas de listón y separación de vallas. */
export function formatearMarca(cm: number): string {
  return nf(unidad('meter', 2)).format(cm / 100);
}

/** Gramos → «7,26 kg», «4 kg» o, por debajo de 1 kg, «800 g». */
export function formatearPesoArtefacto(g: number): string {
  return g < 1000 ? nf(unidad('gram', 0)).format(g) : nf(unidad('kilogram', 0, 3)).format(g / 1000);
}

/** Kilos de gimnasio (múltiplos de 0,25) → «97,5 kg». */
export function formatearKg(kg: number): string {
  return nf(unidad('kilogram', 0, 2)).format(kg);
}

/** Segundos → «2:30». */
export function formatearDuracion(s: number): string {
  return `${nf({}).format(Math.floor(s / 60))}:${nf({ minimumIntegerDigits: 2 }).format(s % 60)}`;
}

/** Milímetros de valla → «91,4 cm», «84 cm». */
export function formatearAlturaValla(mm: number): string {
  return nf(unidad('centimeter', 0, 1)).format(mm / 10);
}

/** Décimas de m/s → «+1,8 m/s», «-0,5 m/s». */
export function formatearViento(dms: number): string {
  return nf({ ...unidad('meter-per-second', 1), signDisplay: 'exceptZero' }).format(dms / 10);
}

/** Número con decimales fijos: 110.8333 con 1 decimal → «110,8». */
export function formatearDecimal(n: number, numDecimales: number): string {
  return nf(decimales(numDecimales)).format(n);
}

// ---------- Lectura de lo que escribe el usuario ----------

/**
 * Lee un número escrito con el separador decimal del idioma (o con punto, que es
 * lo que sacan muchos teclados numéricos) y como mucho `numDecimales` cifras
 * decimales, y lo devuelve multiplicado por 10^numDecimales, ya entero:
 * «7,4» con 2 → 740. Devuelve `null` si el texto no es válido.
 */
function leerEnteroEscalado(texto: string, numDecimales: number): number | null {
  const t = texto.trim().replace(simbolo('decimal'), '.');
  const m = /^(\d+)(?:\.(\d*))?$/.exec(t);
  if (!m) return null;
  const entero = m[1] ?? '';
  const frac = m[2] ?? '';
  if (frac.length > numDecimales) return null;
  return Number(entero) * 10 ** numDecimales + Number(frac.padEnd(numDecimales, '0') || '0');
}

/** «7,42» → 742 · «58» → 5800 · «1:48,23» → 10823. `null` si no es válido. */
export function leerTiempo(texto: string): number | null {
  const partes = texto.trim().split(':');
  if (partes.length > 2) return null;
  if (partes.length === 1) return leerEnteroEscalado(partes[0] ?? '', 2);
  const min = /^\d+$/.test(partes[0] ?? '') ? Number(partes[0]) : NaN;
  const seg = leerEnteroEscalado(partes[1] ?? '', 2);
  if (Number.isNaN(min) || seg === null || seg >= 6000) return null;
  return min * 6000 + seg;
}

/** «6,52» → 652 · «6,5» → 650 (en metros, con hasta 2 decimales). `null` si no es válido. */
export function leerMarca(texto: string): number | null {
  return leerEnteroEscalado(texto, 2);
}
