// Fechas locales `AAAA-MM-DD` sin zona horaria (principio 4). Para calcular
// días de la semana se interpretan como fechas UTC: así el resultado no depende
// de la zona horaria del móvil ni del cambio de hora.
import type { Fecha } from './tipos';

const PATRON_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;

function aUTC(fecha: Fecha): Date {
  const m = PATRON_FECHA.exec(fecha);
  if (!m) throw new Error(`Fecha no válida: ${fecha}`);
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

function deUTC(d: Date): Fecha {
  return d.toISOString().slice(0, 10);
}

/** `true` si es texto `AAAA-MM-DD` y el día existe («2026-02-30» no existe). */
export function esFechaValida(valor: unknown): valor is Fecha {
  if (typeof valor !== 'string' || !PATRON_FECHA.test(valor)) return false;
  return deUTC(aUTC(valor)) === valor;
}

/** Día de la semana empezando en lunes: 0 = lunes … 6 = domingo. */
export function diaSemana(fecha: Fecha): number {
  return (aUTC(fecha).getUTCDay() + 6) % 7;
}

export function esLunes(fecha: Fecha): boolean {
  return diaSemana(fecha) === 0;
}

export function sumarDias(fecha: Fecha, dias: number): Fecha {
  const d = aUTC(fecha);
  d.setUTCDate(d.getUTCDate() + dias);
  return deUTC(d);
}

/** Lunes de la semana de una fecha: «2026-12-02» (miércoles) → «2026-11-30». */
export function lunesDe(fecha: Fecha): Fecha {
  return sumarDias(fecha, -diaSemana(fecha));
}

/**
 * Número de serie de una fecha en una hoja de cálculo: días desde el 30-12-1899
 * («1970-01-01» → 25569). Con un formato de fecha, Excel lo enseña como fecha.
 */
export function serieHojaDeCalculo(fecha: Fecha): number {
  return aUTC(fecha).getTime() / 86_400_000 + 25_569;
}

/**
 * Temporada de una fecha, nombrada por sus dos años (4.1).
 * Con inicio en septiembre: «2026-12-02» → «2026-27» y «2027-03-10» → «2026-27».
 */
export function temporadaDe(fecha: Fecha, mesInicio: number): string {
  const d = aUTC(fecha);
  const anio = d.getUTCFullYear();
  const inicio = d.getUTCMonth() + 1 >= mesInicio ? anio : anio - 1;
  if (mesInicio === 1) return String(inicio);
  return `${inicio}-${String(inicio + 1).slice(-2)}`;
}
