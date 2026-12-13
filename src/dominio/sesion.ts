// Terminar un entreno (4.4 y 6): lo pendiente pasa a no realizado y la
// sesión queda guardada con su hora de fin y su duración.
import { es } from '../textos/es';
import { normalizarNombre } from './catalogo';
import { calcularPR, ordenarSesiones } from './pr';
import { mapearSeries, seriesDeSesion } from './series';
import type { Fecha, Instante, Referencia, Seccion, Sesion } from './tipos';

/** Un entreno nuevo, vacío: las secciones se crean al añadir ejercicios (4.4). */
export function crearBorrador(id: string, ahora: Instante, fecha: Fecha): Sesion {
  return {
    id,
    creado_en: ahora,
    actualizado_en: ahora,
    fecha,
    titulo: '',
    estado: 'borrador',
    inicio_ms: ahora,
    fin_ms: null,
    duracion_s: null,
    es_dia_test: false,
    comentario: '',
    rpe: null,
    secciones: [],
  };
}

export interface Progreso {
  /** Series ya resueltas: hechas, nulos, salvados, fallos o pasados. */
  hechas: number;
  /** Series que cuentan: todas menos las `no_realizada`. */
  total: number;
}

/** Progreso de una sección. Una serie que el usuario marca como no realizada sale de la cuenta. */
export function progresoSeccion(seccion: Seccion): Progreso {
  const vacia: Sesion = crearBorrador('', 0, '');
  let hechas = 0;
  let total = 0;
  for (const { serie } of seriesDeSesion({ ...vacia, secciones: [seccion] })) {
    if (serie.estado === 'no_realizada') continue;
    total++;
    if (serie.estado !== 'pendiente') hechas++;
  }
  return { hechas, total };
}

/** Progreso de toda la sesión. */
export function progresoSesion(sesion: Sesion): Progreso {
  return sesion.secciones.map(progresoSeccion).reduce((a, p) => ({ hechas: a.hechas + p.hechas, total: a.total + p.total }), { hechas: 0, total: 0 });
}

export interface TituloUsado {
  titulo: string;
  /** Fecha de la última sesión guardada con ese título. */
  fecha: Fecha;
}

/**
 * Títulos de las sesiones guardadas, el más reciente primero, sin repetir:
 * dos títulos que solo se distinguen por mayúsculas, acentos o signos son el
 * mismo (decisión 11) y se enseña el de la sesión más reciente.
 */
export function titulosUsados(sesiones: readonly Sesion[]): TituloUsado[] {
  const vistos = new Set<string>();
  const lista: TituloUsado[] = [];
  for (const s of ordenarSesiones(sesiones.filter((x) => x.estado === 'guardada')).reverse()) {
    const clave = normalizarNombre(s.titulo);
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    lista.push({ titulo: s.titulo, fecha: s.fecha });
  }
  return lista;
}

/** Si `texto` es casi igual que un título ya usado, ese título; si no, `null`. */
export function tituloParecido(titulos: readonly TituloUsado[], texto: string): string | null {
  const clave = normalizarNombre(texto);
  if (clave === '') return null;
  return titulos.find((t) => normalizarNombre(t.titulo) === clave)?.titulo ?? null;
}

/**
 * Las series del entreno en curso que serían PR si se guardara ahora. El PR de
 * verdad se calcula al guardar (sección 7); esto solo alimenta el contador.
 */
export function prsProvisionales(sesiones: readonly Sesion[], referencias: readonly Referencia[], borrador: Sesion): string[] {
  const otras = sesiones.filter((s) => s.id !== borrador.id);
  const prs = calcularPR([...otras, { ...borrador, estado: 'guardada' }], referencias);
  return seriesDeSesion(borrador)
    .map((c) => c.serie.id)
    .filter((id) => prs.has(id));
}

/** Cuántas series siguen pendientes. La pantalla avisa antes de guardar si hay alguna. */
export function contarPendientes(sesion: Sesion): number {
  return seriesDeSesion(sesion).filter((c) => c.serie.estado === 'pendiente').length;
}

export type ResultadoTerminar = { ok: true; sesion: Sesion } | { ok: false; error: string };

/**
 * Cierra un borrador: `pendiente` → `no_realizada`, estado `guardada`, `fin_ms`,
 * `duracion_s` (= fin − inicio) y se quitan las secciones que se quedaron sin ejercicios.
 * Calcular los PR no es cosa de esta función: se hace después, sobre todas las sesiones.
 */
export function terminarSesion(sesion: Sesion, ahora: Instante): ResultadoTerminar {
  if (sesion.estado !== 'borrador') return { ok: false, error: es.guardar.yaGuardada };
  if (sesion.titulo.trim() === '') return { ok: false, error: es.guardar.sinTitulo };
  const sinPendientes = mapearSeries(sesion, (serie) => (serie.estado === 'pendiente' ? { ...serie, estado: 'no_realizada' } : serie));
  return {
    ok: true,
    sesion: {
      ...sinPendientes,
      secciones: sinPendientes.secciones.filter((s) => s.ejercicios.length > 0),
      titulo: sesion.titulo.trim(),
      estado: 'guardada',
      fin_ms: ahora,
      duracion_s: Math.max(0, Math.round((ahora - sesion.inicio_ms) / 1000)),
      actualizado_en: ahora,
    },
  };
}
