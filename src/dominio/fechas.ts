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

/**
 * La fecha de un instante en la hora local del dispositivo: el «hoy» del
 * atleta. A las 23:30 del 13 de diciembre en Madrid es «2026-12-13», aunque en
 * UTC ya sea otro día.
 */
export function fechaLocal(instante: number): Fecha {
  const d = new Date(instante);
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

/**
 * El instante de una fecha y una hora en la hora del dispositivo:
 * («2026-12-02», 18, 0) → las 18:00 del 2 de diciembre en el móvil.
 */
export function instanteLocal(fecha: Fecha, horas: number, minutos: number): number {
  const d = aUTC(fecha);
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), horas, minutos).getTime();
}

/** Hora y minutos de un instante en la hora del dispositivo: las 18:05 → { horas: 18, minutos: 5 }. */
export function horaLocal(instante: number): { horas: number; minutos: number } {
  const d = new Date(instante);
  return { horas: d.getHours(), minutos: d.getMinutes() };
}

/** Las 0:00 del día siguiente, en hora del dispositivo (para «Ahora no»: hasta mañana). */
export function inicioDelDiaSiguiente(instante: number): number {
  const d = new Date(instante);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
}

/** Primer y último día del mes de una fecha: «2026-12-13» → «2026-12-01» y «2026-12-31». */
export function limitesDelMes(fecha: Fecha): { primero: Fecha; ultimo: Fecha } {
  const d = aUTC(fecha);
  const primero = deUTC(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)));
  const ultimo = deUTC(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)));
  return { primero, ultimo };
}

/**
 * Primer día del mes que está `meses` meses antes (negativo) o después de la
 * fecha: «2026-12-13» y -1 → «2026-11-01»; «2026-12-31» y +2 → «2027-02-01».
 */
export function primeroDelMes(fecha: Fecha, meses = 0): Fecha {
  const d = aUTC(fecha);
  return deUTC(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + meses, 1)));
}

/** Días de `desde` a `hasta` («2026-12-01» a «2026-12-08» → 7). */
export function diasEntre(desde: Fecha, hasta: Fecha): number {
  return Math.round((aUTC(hasta).getTime() - aUTC(desde).getTime()) / 86_400_000);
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

/** El día en que empieza la temporada de una fecha. Con inicio en septiembre, «2027-03-10» → «2026-09-01». */
export function inicioDeTemporada(fecha: Fecha, mesInicio: number): Fecha {
  const mes = aUTC(fecha).getUTCMonth() + 1;
  return primeroDelMes(fecha, -((mes - mesInicio + 12) % 12));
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
