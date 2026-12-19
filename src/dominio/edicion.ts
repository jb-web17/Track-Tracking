// Editar y borrar entrenos guardados (4.4.1), sin interfaz. Lo que cambia la
// sesión, las referencias que vienen de sus series (4.6), los PR de todas las
// sesiones (sección 7, regla 5) y la semana que falte (4.3) se calcula aquí y
// se devuelve como una lista de cambios para escribirla en una sola transacción.
import { es } from '../textos/es';
import { recalcularPR } from './pr';
import { iniciosPorSerie, referenciaVigente, valorDesdeTest } from './referencias';
import { claveCarrera, marcaDeSerie, seriesDeSesion, type SerieEnContexto } from './series';
import { cerrarSesion, errorDeMomento } from './sesion';
import { semanaQueFalta } from './semanas';
import type { Datos, EjercicioGym, Instante, Referencia, SemanaCarga, SerieCarrera, SerieGym, Sesion } from './tipos';
import { validarDatos, type ErrorValidacion } from './validacion';

/** Una referencia que viene de una serie del entreno y cambia al guardar. */
export interface CambioMarca {
  antes: Referencia;
  despues: Referencia;
  /** Su serie ya no existe o ya no es un test: queda como marca a mano. */
  desenlazada: boolean;
  /** Entrenos guardados (sin contar el editado) cuya referencia vigente cambia de valor: pesos u objetivos distintos. */
  posteriores: number;
}

/** Una serie de otro entreno que gana o pierde el PR. */
export interface CambioPR {
  sesion: Sesion;
  serie: SerieEnContexto;
  esPR: boolean;
}

/** Lo que un cambio altera fuera del entreno editado, para enseñarlo antes de guardar (7, regla 5). */
export interface Repercusion {
  marcas: CambioMarca[];
  prs: CambioPR[];
  /** La semana que se crea sola con el tipo sugerido (4.3), si hace falta. */
  semanaNueva: SemanaCarga | null;
}

/** Si hay que pedir confirmación: cambian PR de otros entrenos o marcas que vienen de sus series. */
export function hayCambiosFuera(r: Repercusion): boolean {
  return r.marcas.length > 0 || r.prs.length > 0;
}

/** Lo que hay que escribir, todo en una transacción. */
export interface CambiosEdicion {
  guardar: { sesiones: Sesion[]; referencias: Referencia[]; semanas: SemanaCarga[] };
  borrar: { sesiones: string[] };
}

export type ResultadoEdicion =
  | { ok: true; datos: Datos; sesion: Sesion | null; cambios: CambiosEdicion; repercusion: Repercusion }
  | { ok: false; error: string; errores?: ErrorValidacion[] };

/** `true` si la copia de trabajo es distinta del entreno guardado (para pedir confirmación al salir). */
export function hayCambios(original: Sesion, copia: Sesion): boolean {
  return JSON.stringify(original) !== JSON.stringify(copia);
}

/**
 * «Guardar cambios» de un entreno guardado (4.4.1): reglas de terminar, la
 * fecha y la hora nunca futuras, las referencias de sus series las siguen, PR
 * recalculados y semana nueva si hace falta.
 */
export function aplicarEdicion(datos: Datos, editada: Sesion, ahora: Instante, nuevoId?: () => string): ResultadoEdicion {
  const original = datos.sesiones.find((s) => s.id === editada.id && s.estado === 'guardada');
  if (!original) return { ok: false, error: es.guardar.noExiste };
  const momento = errorDeMomento(editada.fecha, editada.inicio_ms, ahora);
  if (momento) return { ok: false, error: momento };
  const c = cerrarSesion({ ...editada, estado: 'guardada' }, ahora);
  if (!c.ok) return c;
  return aplicar(datos, original, c.sesion, ahora, nuevoId);
}

/** «Borrar entreno» (4.4.1): sus referencias quedan como marcas a mano y se recalculan los PR. */
export function borrarSesion(datos: Datos, id: string, ahora: Instante): ResultadoEdicion {
  const original = datos.sesiones.find((s) => s.id === id && s.estado === 'guardada');
  if (!original) return { ok: false, error: es.guardar.noExiste };
  return aplicar(datos, original, null, ahora);
}

function aplicar(datos: Datos, original: Sesion, nueva: Sesion | null, ahora: Instante, nuevoId?: () => string): ResultadoEdicion {
  const sesiones = nueva ? datos.sesiones.map((s) => (s.id === original.id ? nueva : s)) : datos.sesiones.filter((s) => s.id !== original.id);
  const seriesOriginal = new Set(seriesDeSesion(original).map((c) => c.serie.id));
  const referencias = seguirSeries(datos.referencias, seriesOriginal, sesiones, ahora);
  const semanaNueva = nueva ? semanaQueFalta(datos, nueva.fecha, ahora, nuevoId) : null;
  const semanas = semanaNueva ? [...datos.semanas, semanaNueva] : datos.semanas;

  const despues = recalcularPR({ ...datos, sesiones, referencias, semanas });
  const errores = validarDatos(despues);
  if (errores.length > 0) return { ok: false, error: es.guardar.sesionNoValida, errores };

  const previas = new Map(datos.sesiones.map((s) => [s.id, s]));
  const refsCambiadas = despues.referencias.filter((r, i) => r !== datos.referencias[i]);
  const marcas = refsCambiadas.map((r) => {
    const antes = datos.referencias.find((x) => x.id === r.id)!;
    return { antes, despues: r, desenlazada: antes.serie_id !== null && r.serie_id === null, posteriores: posterioresAfectados(datos, despues, antes, r, original.id) };
  });
  return {
    ok: true,
    datos: despues,
    sesion: nueva ? despues.sesiones.find((s) => s.id === original.id)! : null,
    cambios: {
      guardar: { sesiones: despues.sesiones.filter((s) => previas.get(s.id) !== s), referencias: refsCambiadas, semanas: semanaNueva ? [semanaNueva] : [] },
      borrar: { sesiones: nueva ? [] : [original.id] },
    },
    repercusion: { marcas, prs: cambiosDePR(datos.sesiones, despues.sesiones, original.id), semanaNueva },
  };
}

// ---------- Referencias que siguen a su serie (4.6) ----------

/** Clave, valor y repeticiones que da una serie de test válida, o `null` si ya no lo es. */
function datosDeTest(ctx: SerieEnContexto, ref: Referencia): { clave: string; valor: number; reps_test: number | null } | null {
  if (!ctx.serie.es_test || ctx.seccion !== ref.seccion) return null;
  if (ctx.seccion === 'gym') {
    const s = ctx.serie as SerieGym;
    if (s.estado !== 'hecha' || s.kg === null || s.kg <= 0 || s.reps === null || s.reps < 1) return null;
    return { clave: ctx.ejercicio.ejercicio_id, valor: valorDesdeTest(s.kg, s.reps, ref.metodo === 'epley' ? 'epley' : 'real'), reps_test: s.reps };
  }
  const m = marcaDeSerie(ctx);
  return m ? { clave: m.clave, valor: m.valor, reps_test: ref.reps_test } : null;
}

/**
 * Las referencias que venían de series del entreno cambiado siguen a su serie:
 * mismo método, clave y fecha de la sesión. Si la serie ya no está o ya no es
 * un test válido, pierden el enlace y quedan como marca a mano. Las demás no se
 * tocan (mismo objeto).
 */
function seguirSeries(referencias: readonly Referencia[], seriesAfectadas: ReadonlySet<string>, sesiones: readonly Sesion[], ahora: Instante): Referencia[] {
  const donde = new Map<string, { ctx: SerieEnContexto; sesion: Sesion }>();
  for (const sesion of sesiones) for (const ctx of seriesDeSesion(sesion)) if (seriesAfectadas.has(ctx.serie.id)) donde.set(ctx.serie.id, { ctx, sesion });

  return referencias.map((ref) => {
    if (ref.serie_id === null || !seriesAfectadas.has(ref.serie_id)) return ref;
    const d = donde.get(ref.serie_id);
    const test = d ? datosDeTest(d.ctx, ref) : null;
    if (!d || !test) return { ...ref, serie_id: null, actualizado_en: ahora };
    const igual = ref.clave === test.clave && ref.valor === test.valor && ref.reps_test === test.reps_test && ref.fecha === d.sesion.fecha;
    return igual ? ref : { ...ref, ...test, fecha: d.sesion.fecha, actualizado_en: ahora };
  });
}

// ---------- Lo que cambia fuera del entreno ----------

/** Si una sesión usa una clave para calcular (pesos por % en gimnasio, objetivos en carrera). */
function usaClave(sesion: Sesion, seccion: Referencia['seccion'], clave: string): boolean {
  return seriesDeSesion(sesion).some((c) => {
    if (c.seccion !== seccion) return false;
    if (seccion === 'gym') return (c.ejercicio as EjercicioGym).rm_de_id === clave; // puede ser el RM de otro ejercicio (4.5)
    if (seccion === 'carrera') return claveCarrera(c.serie as SerieCarrera) === clave;
    return false;
  });
}

/**
 * Cuántos entrenos guardados, sin contar el editado, calcularán con otra
 * referencia vigente (otro valor) por este cambio de marca. Solo gimnasio y
 * carrera usan la referencia vigente para calcular (5.1 y 5.2).
 */
function posterioresAfectados(antes: Datos, despues: Datos, refAntes: Referencia, refDespues: Referencia, idEditada: string): number {
  if (refAntes.seccion !== 'gym' && refAntes.seccion !== 'carrera') return 0;
  const iniciosAntes = iniciosPorSerie(antes.sesiones);
  const iniciosDespues = iniciosPorSerie(despues.sesiones);
  const claves = new Set([refAntes.clave, refDespues.clave]);
  let n = 0;
  for (const sesion of despues.sesiones) {
    if (sesion.estado !== 'guardada' || sesion.id === idEditada) continue;
    const cambia = [...claves].some((clave) => {
      if (!usaClave(sesion, refAntes.seccion, clave)) return false;
      const v1 = referenciaVigente(antes.referencias, refAntes.seccion, clave, sesion, iniciosAntes)?.valor ?? null;
      const v2 = referenciaVigente(despues.referencias, refAntes.seccion, clave, sesion, iniciosDespues)?.valor ?? null;
      return v1 !== v2;
    });
    if (cambia) n++;
  }
  return n;
}

/** Las series de otros entrenos guardados que ganan o pierden el PR. */
function cambiosDePR(antes: readonly Sesion[], despues: readonly Sesion[], idEditada: string): CambioPR[] {
  const prAntes = new Map<string, boolean>();
  for (const s of antes) for (const c of seriesDeSesion(s)) prAntes.set(c.serie.id, c.serie.pr);
  const cambios: CambioPR[] = [];
  for (const sesion of despues) {
    if (sesion.id === idEditada || sesion.estado !== 'guardada') continue;
    for (const c of seriesDeSesion(sesion)) {
      if ((prAntes.get(c.serie.id) ?? false) !== c.serie.pr) cambios.push({ sesion, serie: c, esPR: c.serie.pr });
    }
  }
  return cambios;
}
