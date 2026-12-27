// Formatos de pantalla (sección 2). Se guarda en enteros y unidades base; la
// coma decimal, la separación de miles y los símbolos de unidad salen de Intl
// con el idioma de la app, nunca escritos a mano.
import { IDIOMA } from '../textos/es';
import { diasEntre, sumarDias } from './fechas';
import type { Ajustes } from './tipos';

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

/**
 * El tiempo de una carrera desde 1000 m: sin decimales si son «,00» y con horas
 * desde 60 minutos: «46:50», «2:45,32», «1:12:30».
 */
export function formatearTiempoLargo(cs: number): string {
  const v = Math.abs(cs);
  if (v < 6000) return formatearTiempo(cs);
  const dosCifras = nf({ minimumIntegerDigits: 2 });
  const seg = nf({ minimumIntegerDigits: 2, ...decimales(v % 100 === 0 ? 0 : 2) }).format((v % 6000) / 100);
  const [h, min] = [Math.floor(v / 360_000), Math.floor(v / 6000) % 60];
  return `${cs < 0 ? simbolo('minusSign') : ''}${h > 0 ? `${nf({}).format(h)}:${dosCifras.format(min)}` : nf({}).format(min)}:${seg}`;
}

/** Un tiempo sin su unidad, para donde ya se sabe cuál es: «8,05», «1:48,23». */
export function formatearCifraTiempo(cs: number): string {
  return Math.abs(cs) < 6000 ? nf(decimales(2)).format(cs / 100) : formatearTiempo(cs);
}

/** Una marca en metros sin su unidad: «6,40». */
export function formatearCifraMarca(cm: number): string {
  return nf(decimales(2)).format(cm / 100);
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

/** Los kilos de una casilla, sin la unidad (la pone la cabecera): «92,5». */
export function formatearCifraKg(kg: number): string {
  return nf(decimales(0, 2)).format(kg);
}

/** El agarre de pértiga, en la unidad de los ajustes: «14,5 puños», «400 cm». */
export function formatearAgarre(agarre: number, unidad: Ajustes['unidad_agarre']): string {
  return `${nf(decimales(0, 2)).format(agarre)} ${unidad}`;
}

/** Kilos de más o de menos: «+2,5 kg», «-2,5 kg». */
export function formatearDiferenciaKg(kg: number): string {
  return nf({ ...unidad('kilogram', 0, 2), signDisplay: 'exceptZero' }).format(kg);
}

/** Un número con su signo: «+1», «-2»; con decimales, «+1,2». */
export function formatearDiferencia(n: number, maxDecimales = 0): string {
  return nf({ maximumFractionDigits: maxDecimales, signDisplay: 'exceptZero' }).format(n);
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

/** Número entero: 12500 → «12.500». */
export function formatearEntero(n: number): string {
  return nf({ maximumFractionDigits: 0 }).format(n);
}

/** Centímetros, tal cual: lo que sube el listón, «5 cm». */
export function formatearCentimetros(cm: number): string {
  return nf(unidad('centimeter', 0)).format(cm);
}

/** Metros de carrera → «60 m». */
export function formatearMetros(m: number): string {
  return nf(unidad('meter', 0)).format(m);
}

/** Metros de un entreno entero → «760 m» o, desde 1.000, «1,11 km». */
export function formatearDistancia(m: number): string {
  return m < 1000 ? formatearMetros(m) : nf(unidad('kilometer', 0, 2)).format(m / 1000);
}

/** Centésimas de más o de menos, siempre en segundos: «+0,20 s», «-0,06 s». */
export function formatearDiferenciaTiempo(cs: number): string {
  return nf({ ...unidad('second', 2), signDisplay: 'exceptZero' }).format(cs / 100);
}

/** Centímetros de más o de menos: «+7 cm», «-12 cm». */
export function formatearDiferenciaMarca(cm: number): string {
  return nf({ ...unidad('centimeter', 0), signDisplay: 'exceptZero' }).format(cm);
}

/** Lo que cambia un tiempo de 1000 m o más: «-35,00 s» o, desde un minuto, «-1:20». */
export function formatearDiferenciaTiempoLargo(cs: number): string {
  return Math.abs(cs) < 6000 ? formatearDiferenciaTiempo(cs) : `${cs > 0 ? '+' : ''}${formatearTiempoLargo(cs)}`;
}

/** Centímetros de más o de menos, en metros: «+0,08 m». */
export function formatearDiferenciaMetros(cm: number): string {
  return nf({ ...unidad('meter', 2), signDisplay: 'exceptZero' }).format(cm / 100);
}

/** Segundos por km de más o de menos: «-5 s», «+12 s». */
export function formatearDiferenciaSegundos(s: number): string {
  return nf({ ...unidad('second', 0), signDisplay: 'exceptZero' }).format(s);
}

/** Fracción de 0 a 1 → «63 %». */
export function formatearPorcentaje(fraccion: number): string {
  return nf({ style: 'percent', maximumFractionDigits: 0 }).format(fraccion);
}

/** Una fracción con su signo: -0,22 → «-22 %». */
export function formatearDiferenciaPorcentaje(fraccion: number): string {
  return nf({ style: 'percent', maximumFractionDigits: 0, signDisplay: 'exceptZero' }).format(fraccion);
}

/** Minutos de entreno → «45 min», «1 h» o «1 h 12 min». */
export function formatearMinutos(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const resto = minutos % 60;
  const min = nf(unidad('minute', 0)).format(resto);
  if (h === 0) return min;
  const horas = nf(unidad('hour', 0)).format(h);
  return resto === 0 ? horas : `${horas} ${min}`;
}

/** Lo mismo, más corto: «45 min», «1 h», «1 h 55». */
export function formatearMinutosCorto(minutos: number): string {
  const [h, resto] = [Math.floor(minutos / 60), minutos % 60];
  return h === 0 || resto === 0 ? formatearMinutos(minutos) : `${formatearMinutos(h * 60)} ${nf({}).format(resto)}`;
}

// ---------- Fechas ----------

const formateadoresFecha = new Map<string, Intl.DateTimeFormat>();

function formateadorFecha(opciones: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const clave = JSON.stringify(opciones);
  let f = formateadoresFecha.get(clave);
  if (!f) formateadoresFecha.set(clave, (f = new Intl.DateTimeFormat(IDIOMA, { ...opciones, timeZone: 'UTC' })));
  return f;
}

/** `AAAA-MM-DD` se lee y se formatea en UTC para que la zona horaria no cambie el día. */
const enUTC = (fecha: string): Date => new Date(`${fecha}T00:00:00Z`);

/** Formatea una fecha `AAAA-MM-DD` en el idioma de la app. */
const fechaCon = (fecha: string, opciones: Intl.DateTimeFormatOptions): string => formateadorFecha(opciones).format(enUTC(fecha));

/** Primera letra en mayúscula, para un texto que abre una línea: «miércoles» → «Miércoles». */
export function mayusculaInicial(texto: string): string {
  return texto.charAt(0).toLocaleUpperCase(IDIOMA) + texto.slice(1);
}

/** «miércoles, 2 de diciembre». */
export function formatearFechaLarga(fecha: string): string {
  return fechaCon(fecha, { weekday: 'long', day: 'numeric', month: 'long' });
}

/** «miércoles, 2 dic». */
export function formatearFechaMedia(fecha: string): string {
  return fechaCon(fecha, { weekday: 'long', day: 'numeric', month: 'short' });
}

/** «miércoles, 2 dic» o, si no es de este año, «miércoles, 2 dic 2025». */
export function formatearFechaMediaAnio(fecha: string, hoy: string): string {
  return fecha.slice(0, 4) === hoy.slice(0, 4) ? formatearFechaMedia(fecha) : fechaCon(fecha, { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });
}

/** «mié, 2 dic». */
export function formatearFechaCorta(fecha: string): string {
  return fechaCon(fecha, { weekday: 'short', day: 'numeric', month: 'short' });
}

/** «30 jun». */
export function formatearDiaMes(fecha: string): string {
  return fechaCon(fecha, { day: 'numeric', month: 'short' });
}

/** «23–29 nov», «30 nov – 6 dic»; entre dos años, con el año. */
export function formatearRangoDias(desde: string, hasta: string): string {
  return formateadorFecha({ day: 'numeric', month: 'short' }).formatRange(enUTC(desde), enUTC(hasta));
}

/** «30 jun» o, si no es de este año, «30 jun 2024». */
export function formatearDiaMesAnio(fecha: string, hoy: string): string {
  return fecha.slice(0, 4) === hoy.slice(0, 4) ? formatearDiaMes(fecha) : fechaCon(fecha, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** «diciembre de 2026». */
export function formatearMesAnio(fecha: string): string {
  return fechaCon(fecha, { month: 'long', year: 'numeric' });
}

/** «diciembre». */
export function formatearMes(fecha: string): string {
  return fechaCon(fecha, { month: 'long' });
}

/** «dic». */
export function formatearMesCorto(fecha: string): string {
  return fechaCon(fecha, { month: 'short' });
}

/** «2026». */
export function formatearAnio(fecha: string): string {
  return fechaCon(fecha, { year: 'numeric' });
}

/** Día del mes: «2». */
export function formatearDia(fecha: string): string {
  return fechaCon(fecha, { day: 'numeric' });
}

/** Iniciales de los días de la semana, de lunes a domingo: «lun», «mar», «mié»… */
export function diasDeLaSemana(): string[] {
  // 2026-11-30 es lunes.
  return Array.from({ length: 7 }, (_, i) => fechaCon(sumarDias('2026-11-30', i), { weekday: 'short' }));
}

/** Hora local de un instante: «18:05». */
export function formatearHora(instante: number): string {
  return new Intl.DateTimeFormat(IDIOMA, { hour: '2-digit', minute: '2-digit' }).format(new Date(instante));
}

/**
 * Cuánto hace de una fecha, en palabras: «hoy», «ayer», «hace 5 días»,
 * «la semana pasada», «hace 3 semanas», «hace 2 meses».
 */
export function formatearHace(fecha: string, hoy: string): string {
  const dias = diasEntre(fecha, hoy);
  const rtf = new Intl.RelativeTimeFormat(IDIOMA, { numeric: 'auto' });
  if (dias < 7) return rtf.format(-dias, 'day');
  if (dias < 30) return rtf.format(-Math.floor(dias / 7), 'week');
  if (dias < 365) return rtf.format(-Math.floor(dias / 30), 'month');
  return rtf.format(-Math.floor(dias / 365), 'year');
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

/** El separador decimal del idioma, para la tecla del teclado propio: «,». */
export const separadorDecimal = (): string => simbolo('decimal');

/** Kilos escritos, con hasta 2 decimales: «97,5» → 97.5 · «97,» → 97. `null` si no es válido. */
export function leerKg(texto: string): number | null {
  const centesimas = leerEnteroEscalado(texto, 2);
  return centesimas === null ? null : centesimas / 100;
}

/** Altura de una valla escrita en cm, en milímetros: «91,4» → 914. `null` si no es válida. */
export function leerAlturaValla(texto: string): number | null {
  return leerEnteroEscalado(texto, 1);
}

/** Un número para corregirlo en un campo: sin unidad ni separador de miles, como se escribiría. 91.4 → «91,4». */
export function cifraParaCampo(n: number, maxDecimales: number): string {
  return nf({ ...decimales(0, maxDecimales), useGrouping: false }).format(n);
}

/**
 * Peso de un artefacto, en gramos. Se escribe en kg: «7,26» → 7260 · «0,8» → 800.
 * Un entero de 100 o más son gramos («800» → 800): ningún artefacto pesa 100 kg.
 * `null` si no es válido.
 */
export function leerPesoArtefacto(texto: string): number | null {
  const gramos = /^\d{3,}$/.test(texto.trim()) ? Number(texto) : 0;
  return gramos >= 100 ? gramos : leerEnteroEscalado(texto, 3);
}
