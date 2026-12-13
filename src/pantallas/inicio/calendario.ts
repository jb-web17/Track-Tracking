// El calendario del Inicio, sin interfaz: una fila por semana del mes (de lunes
// a domingo) con su semana de carga, si está definida.
import { limitesDelMes, lunesDe, sumarDias } from '../../dominio/fechas';
import type { Fecha, SemanaCarga } from '../../dominio/tipos';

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
