// El calendario del Inicio, sin interfaz: una fila por semana del mes (de lunes
// a domingo) con su semana de carga, si está definida, y los entrenos de cada día.
// Una semana de carga no es un tipo de sesión: puede tener 7 entrenos o más,
// incluso dos el mismo día.
import { limitesDelMes, lunesDe, sumarDias } from '../../dominio/fechas';
import type { Fecha, SemanaCarga, Sesion } from '../../dominio/tipos';

export interface DiaCalendario {
  fecha: Fecha;
  /** `false` para los días del mes anterior o siguiente que completan la fila. */
  delMes: boolean;
}

export interface FilaCalendario {
  lunes: Fecha;
  semana: SemanaCarga | null;
  dias: DiaCalendario[];
}

/** Las semanas que tocan el mes de `hoy`, de la primera a la última. */
export function filasDelMes(hoy: Fecha, semanas: readonly SemanaCarga[]): FilaCalendario[] {
  const { primero, ultimo } = limitesDelMes(hoy);
  const mes = primero.slice(0, 7);
  const filas: FilaCalendario[] = [];
  for (let lunes = lunesDe(primero); lunes <= ultimo; lunes = sumarDias(lunes, 7)) {
    const dias = Array.from({ length: 7 }, (_, i) => {
      const fecha = sumarDias(lunes, i);
      return { fecha, delMes: fecha.slice(0, 7) === mes };
    });
    filas.push({ lunes, semana: semanas.find((s) => s.fecha_inicio === lunes) ?? null, dias });
  }
  return filas;
}

/** Colores del boceto para los tipos de semana, en el orden de `ajustes.tipos_semana`. */
const COLORES_TIPO = [
  { fondo: '#E1F5EE', texto: '#085041' },
  { fondo: '#9FE1CB', texto: '#04342C' },
  { fondo: '#5DCAA5', texto: '#04342C' },
  { fondo: '#FAC775', texto: '#412402' },
  { fondo: '#CECBF6', texto: '#26215C' },
  { fondo: '#B5D4F4', texto: '#042C53' },
] as const;
const SIN_TIPO = { fondo: '#F1EFE8', texto: '#6B6F6C' } as const;

/**
 * Color de un tipo de semana según su posición en la lista de ajustes: con la
 * lista por defecto, «Carga 1» verde claro… «Descarga» ámbar, como en el boceto.
 */
export function colorTipoSemana(tipos: readonly string[], tipo: string | null): { fondo: string; texto: string } {
  const i = tipo === null ? -1 : tipos.indexOf(tipo);
  return i < 0 ? SIN_TIPO : COLORES_TIPO[i % COLORES_TIPO.length]!;
}

// ---------- Entrenos de cada día ----------

/** Entrenos de un día, por hora de inicio: los guardados y el que está en curso, si es de ese día. */
export function sesionesDelDia(sesiones: readonly Sesion[], fecha: Fecha): Sesion[] {
  return sesiones.filter((s) => s.fecha === fecha).sort((a, b) => a.inicio_ms - b.inicio_ms);
}

/** Cuántos entrenos guardados hay cada día (el que está en curso no cuenta). */
export function guardadasPorDia(sesiones: readonly Sesion[]): Map<Fecha, number> {
  const cuenta = new Map<Fecha, number>();
  for (const s of sesiones) if (s.estado === 'guardada') cuenta.set(s.fecha, (cuenta.get(s.fecha) ?? 0) + 1);
  return cuenta;
}

/** Cuántos puntos caben debajo del número del día. */
export const MAX_PUNTOS = 3;

/** Un punto por entreno guardado, como mucho `MAX_PUNTOS`; si hay más, un «+» detrás. */
export function puntosDelDia(entrenos: number): { puntos: number; mas: boolean } {
  return { puntos: Math.min(entrenos, MAX_PUNTOS), mas: entrenos > MAX_PUNTOS };
}

/** Entrenos guardados en la semana que empieza el lunes `lunes` (de lunes a domingo). */
export function entrenosDeLaSemana(sesiones: readonly Sesion[], lunes: Fecha): number {
  const domingo = sumarDias(lunes, 6);
  return sesiones.filter((s) => s.estado === 'guardada' && s.fecha >= lunes && s.fecha <= domingo).length;
}
