// Terminar un entreno (4.4 y 6): lo pendiente pasa a no realizado y la
// sesión queda guardada con su hora de fin y su duración.
import { es } from '../textos/es';
import { normalizarNombre, rmDe, seccionDeTipo } from './catalogo';
import { fechaLocal, horaLocal, instanteLocal } from './fechas';
import { calcularPR, ordenarSesiones } from './pr';
import { mapearSeries, seriesDeSesion } from './series';
import type { Ejercicio, EjercicioCarrera, EjercicioGym, EjercicioHoriz, Fecha, Instante, Referencia, Seccion, Sesion } from './tipos';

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

/** Hora de inicio que se propone al añadir un entreno a posteriori (4.4.1). */
export const HORA_POR_DEFECTO = 18;

/**
 * La hora que se propone al añadir un entreno a un día: las 18:00 o, si el
 * día es hoy y aún no son las 18:00, la hora actual redondeada al cuarto de
 * hora anterior (a las 11:52 → 11:45).
 */
export function horaPorDefecto(fecha: Fecha, ahora: Instante): Instante {
  const a_las_18 = instanteLocal(fecha, HORA_POR_DEFECTO, 0);
  if (fechaLocal(ahora) !== fecha || ahora >= a_las_18) return a_las_18;
  const { horas, minutos } = horaLocal(ahora);
  return instanteLocal(fecha, horas, minutos - (minutos % 15));
}

/**
 * Si una fecha y una hora de inicio no valen para un entreno: nunca un día
 * futuro ni una hora posterior a ahora (4.4.1). `null` si valen.
 */
export function errorDeMomento(fecha: Fecha, inicio_ms: Instante, ahora: Instante): string | null {
  if (fecha > fechaLocal(ahora)) return es.guardar.diaFuturo;
  if (inicio_ms > ahora) return es.guardar.horaFutura;
  return null;
}

/**
 * Un entreno añadido a posteriori (4.4.1): un borrador con la fecha y la hora
 * elegidas y `creado_en` = ahora. No lleva cronómetro: la duración la escribe el usuario.
 */
export function crearBorradorAPosteriori(id: string, fecha: Fecha, inicio_ms: Instante, ahora: Instante): Sesion {
  return { ...crearBorrador(id, ahora, fecha), inicio_ms };
}

/** Un borrador es a posteriori si empezó antes de crearse (en uno en directo son iguales). */
export function esAPosteriori(sesion: Sesion): boolean {
  return sesion.estado === 'borrador' && sesion.inicio_ms < sesion.creado_en;
}

/**
 * Cambia la fecha y la hora de inicio de un entreno guardado: `fin_ms` se
 * mueve lo mismo, así que la duración no cambia (4.4.1).
 */
export function moverInicio(sesion: Sesion, fecha: Fecha, inicio_ms: Instante): Sesion {
  const fin_ms = sesion.fin_ms === null ? null : sesion.fin_ms + (inicio_ms - sesion.inicio_ms);
  return { ...sesion, fecha, inicio_ms, fin_ms };
}

/**
 * Cambia la duración (en segundos, o `null` si no se sabe). En un entreno
 * guardado mueve `fin_ms`; en un borrador a posteriori solo la apunta.
 */
export function cambiarDuracion(sesion: Sesion, duracion_s: number | null): Sesion {
  if (sesion.fin_ms === null) return { ...sesion, duracion_s };
  return { ...sesion, duracion_s, fin_ms: sesion.inicio_ms + (duracion_s ?? 0) * 1000 };
}

/** Un ejercicio de gimnasio recién añadido (4.5): sin series, con el descanso que tiene hoy en el catálogo y de qué RM salen hoy sus %. */
function ejercicioGym(e: Ejercicio, catalogo: readonly Ejercicio[]): EjercicioGym {
  return { ejercicio_id: e.id, nombre: e.nombre, descanso_s: e.descanso_s, rm_de_id: rmDe(e, catalogo), series: [] };
}

/** «Series y rodajes» recién añadido: sin bloques y en pista (5.2). */
function ejercicioCarrera(e: Ejercicio): EjercicioCarrera {
  return { ejercicio_id: e.id, nombre: e.nombre, descanso_s: e.descanso_s, superficie: 'pista', bloques: [] };
}

/** Un ejercicio de saltos horizontales recién añadido (5.3): sin intentos ni objetivo. */
function ejercicioHoriz(e: Ejercicio): EjercicioHoriz {
  return { ejercicio_id: e.id, nombre: e.nombre, descanso_s: e.descanso_s, objetivo_cm: null, series: [] };
}

/**
 * Añade ejercicios del catálogo al entreno, en ese orden y al final de su
 * sección; si la sección no existe, se crea al final (4.4). El mismo ejercicio
 * puede salir dos veces (4.5), menos el de carrera: solo hay uno, y dentro van
 * todos sus bloques. De momento, solo los de gimnasio, carrera y saltos
 * horizontales: los demás se añadirán cuando exista la pantalla de su sección. `catalogo`: todos los
 * ejercicios, para saber de qué RM salen los %.
 */
export function anadirEjercicios(sesion: Sesion, ejercicios: readonly Ejercicio[], catalogo: readonly Ejercicio[]): Sesion {
  return ejercicios.reduce((s, e): Sesion => {
    if (e.tipo === 'gym') {
      const nuevo = ejercicioGym(e, catalogo);
      if (!s.secciones.some((x) => x.tipo === 'gym')) return { ...s, secciones: [...s.secciones, { tipo: 'gym', ejercicios: [nuevo] }] };
      return { ...s, secciones: s.secciones.map((x) => (x.tipo === 'gym' ? { ...x, ejercicios: [...x.ejercicios, nuevo] } : x)) };
    }
    if (seccionDeTipo(e.tipo) === 'horiz') {
      const nuevo = ejercicioHoriz(e);
      if (!s.secciones.some((x) => x.tipo === 'horiz')) return { ...s, secciones: [...s.secciones, { tipo: 'horiz', ejercicios: [nuevo] }] };
      return { ...s, secciones: s.secciones.map((x) => (x.tipo === 'horiz' ? { ...x, ejercicios: [...x.ejercicios, nuevo] } : x)) };
    }
    if (e.tipo === 'carrera' && !s.secciones.some((x) => x.tipo === 'carrera')) {
      return { ...s, secciones: [...s.secciones, { tipo: 'carrera', ejercicios: [ejercicioCarrera(e)] }] };
    }
    return s;
  }, sesion);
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
 * Las reglas de cerrar un entreno, al terminarlo o al guardar una edición
 * (4.4.1): título obligatorio, `pendiente` → `no_realizada` y fuera las
 * secciones que se quedaron sin ejercicios.
 */
export function cerrarSesion(sesion: Sesion, ahora: Instante): ResultadoTerminar {
  if (sesion.titulo.trim() === '') return { ok: false, error: es.guardar.sinTitulo };
  const sinPendientes = mapearSeries(sesion, (serie) => (serie.estado === 'pendiente' ? { ...serie, estado: 'no_realizada' } : serie));
  return {
    ok: true,
    sesion: {
      ...sinPendientes,
      secciones: sinPendientes.secciones.filter((s) => s.ejercicios.length > 0),
      titulo: sesion.titulo.trim(),
      actualizado_en: ahora,
    },
  };
}

/**
 * Cierra un borrador: además de `cerrarSesion`, estado `guardada`, `fin_ms` y
 * `duracion_s` (= fin − inicio). En uno añadido a posteriori, la duración es la
 * que escribió el usuario (o `null`) y `fin_ms = inicio_ms + duración` (4.4.1).
 * Calcular los PR no es cosa de esta función: se hace después, sobre todas las sesiones.
 */
export function terminarSesion(sesion: Sesion, ahora: Instante): ResultadoTerminar {
  if (sesion.estado !== 'borrador') return { ok: false, error: es.guardar.yaGuardada };
  const c = cerrarSesion(sesion, ahora);
  if (!c.ok) return c;
  if (esAPosteriori(sesion)) {
    return { ok: true, sesion: { ...c.sesion, estado: 'guardada', fin_ms: sesion.inicio_ms + (sesion.duracion_s ?? 0) * 1000 } };
  }
  return {
    ok: true,
    sesion: { ...c.sesion, estado: 'guardada', fin_ms: ahora, duracion_s: Math.max(0, Math.round((ahora - sesion.inicio_ms) / 1000)) },
  };
}
