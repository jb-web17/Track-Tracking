// Temporizador de descanso de la sesión (4.4), sin interfaz. Guarda la hora a la
// que acaba, en vez de ir restando segundos: si el móvil se bloquea un minuto, al
// volver marca bien. Es estado de ejecución: no se guarda en los datos.
import type { Instante } from './tipos';

export interface Descanso {
  /** Lo que dura en total, contando lo que se haya añadido con +15. */
  total_s: number;
  fin_ms: Instante;
}

/** Un descanso nuevo, o `null` si el ejercicio no tiene (0 s). */
export function arrancarDescanso(segundos: number, ahora: Instante): Descanso | null {
  return segundos > 0 ? { total_s: segundos, fin_ms: ahora + segundos * 1000 } : null;
}

/** Segundos que faltan, redondeados hacia arriba: marca 0:01 hasta que acaba. Nunca baja de 0. */
export function segundosQueFaltan(d: Descanso, ahora: Instante): number {
  return Math.max(0, Math.ceil((d.fin_ms - ahora) / 1000));
}

/** Cuánto ha pasado, de 0 a 1, para la barra de progreso. */
export function progresoDescanso(d: Descanso, ahora: Instante): number {
  return Math.min(1, Math.max(0, 1 - (d.fin_ms - ahora) / (d.total_s * 1000)));
}

/** «−15» y «+15». Restar no pasa de acabar ya; sumar a uno acabado lo vuelve a poner en marcha. */
export function moverDescansoEnMarcha(d: Descanso, segundos: number, ahora: Instante): Descanso {
  if (segundos < 0) return { ...d, fin_ms: Math.max(ahora, d.fin_ms + segundos * 1000) };
  return { total_s: d.total_s + segundos, fin_ms: Math.max(ahora, d.fin_ms) + segundos * 1000 };
}
