// Escrituras que no son un simple «guardar»: el borrador del entreno, terminar
// el entreno, editar o borrar uno guardado (4.4.1) y las referencias, que
// obligan a recalcular los PR (sección 7).
import { es } from '../textos/es';
import { aplicarEdicion, aplicarTerminar, borrarSesion, type ResultadoEdicion } from '../dominio/edicion';
import type { EleccionesTest } from '../dominio/marcasDeTest';
import { aplicarMarca, type CambioDeMarca, type ResultadoMarca } from '../dominio/marcas';
import { seriesDeSesion } from '../dominio/series';
import type { Datos, Instante, SemanaCarga, Sesion } from '../dominio/tipos';
import type { ErrorValidacion } from '../dominio/validacion';
import type { Almacen } from './bd';
import { pedirPersistencia } from './persistencia';

/**
 * Guarda el entreno en curso tal cual está (lo usa el autoguardado).
 * Si esa sesión ya está guardada en la base (por ejemplo, un autoguardado que
 * llega tarde, después de «Terminar entreno»), no la pisa y devuelve `false`.
 */
export async function guardarBorrador(almacen: Almacen, sesion: Sesion, ahora: Instante): Promise<boolean> {
  if (sesion.estado !== 'borrador') throw new Error('El autoguardado solo escribe el entreno en curso.');
  return almacen.guardarBorradorSiSigueEnCurso({ ...sesion, actualizado_en: ahora }, ahora);
}

export type ResultadoEscritura =
  | { ok: true; datos: Datos }
  | { ok: false; error: string; errores?: ErrorValidacion[] };

export type ResultadoTerminarEntreno =
  | { ok: true; datos: Datos; sesion: Sesion; prsDeLaSesion: string[]; semanaNueva: SemanaCarga | null }
  | { ok: false; error: string; errores?: ErrorValidacion[] };

/**
 * Terminar el entreno: la sesión cerrada, las marcas de los tests elegidos
 * (4.6), los PR de todas las sesiones y, si hace falta, la semana nueva, en una
 * sola transacción. Con el primer entreno guardado se pide la persistencia del
 * almacenamiento.
 */
export async function terminarEntreno(almacen: Almacen, borrador: Sesion, ahora: Instante, elecciones: EleccionesTest = {}): Promise<ResultadoTerminarEntreno> {
  const datos = await almacen.cargarDatos();
  if (!datos) return { ok: false, error: es.guardar.sinDatos };
  const r = aplicarTerminar(datos, borrador, ahora, elecciones);
  if (!r.ok) return r;
  await almacen.aplicarCambios(r.cambios, ahora);

  const primeraGuardada = !datos.sesiones.some((s) => s.estado === 'guardada');
  if (primeraGuardada) void pedirPersistencia(globalThis.navigator ?? {}); // sin esperar: el entreno ya está guardado

  const sesion = r.sesion!;
  const prsDeLaSesion = seriesDeSesion(sesion).filter((c) => c.serie.pr).map((c) => c.serie.id);
  return { ok: true, datos: r.datos, sesion, prsDeLaSesion, semanaNueva: r.repercusion.semanaNueva };
}

/**
 * «Guardar cambios» de un entreno guardado (4.4.1): la sesión, las marcas que
 * vienen de sus series, las de sus tests nuevos, los PR de todas las sesiones y
 * la semana nueva, si hace falta, en una sola transacción. La pantalla ya ha
 * enseñado lo que cambia fuera del entreno (con `aplicarEdicion` sobre sus
 * datos) y el usuario ha dicho que sí.
 */
export async function guardarEdicion(almacen: Almacen, editada: Sesion, ahora: Instante, elecciones: EleccionesTest = {}): Promise<ResultadoEdicion> {
  const datos = await almacen.cargarDatos();
  if (!datos) return { ok: false, error: es.guardar.sinDatos };
  const r = aplicarEdicion(datos, editada, ahora, elecciones);
  if (r.ok) await almacen.aplicarCambios(r.cambios, ahora);
  return r;
}

/** «Borrar entreno» (4.4.1): la sesión fuera, sus marcas a mano y los PR recalculados, en una transacción. */
export async function borrarEntreno(almacen: Almacen, id: string, ahora: Instante): Promise<ResultadoEdicion> {
  const datos = await almacen.cargarDatos();
  if (!datos) return { ok: false, error: es.guardar.sinDatos };
  const r = borrarSesion(datos, id, ahora);
  if (r.ok) await almacen.aplicarCambios(r.cambios, ahora);
  return r;
}

/**
 * Guarda una marca, nueva o cambiada, o la borra (4.6). Se recalculan los PR,
 * porque cambia qué cuenta como «mejor anterior», y todo va en una transacción.
 */
export async function cambiarMarca(almacen: Almacen, cambio: CambioDeMarca, ahora: Instante): Promise<ResultadoMarca> {
  const datos = await almacen.cargarDatos();
  if (!datos) return { ok: false, error: es.guardar.sinDatos };
  const r = aplicarMarca(datos, cambio, ahora);
  if (!r.ok) return r;
  const guardada = 'guardar' in cambio ? r.datos.referencias.filter((x) => x.id === cambio.guardar.id) : [];
  await almacen.aplicarCambios({ guardar: { referencias: guardada, sesiones: r.sesiones }, borrar: { referencias: 'borrar' in cambio ? [cambio.borrar] : [] } }, ahora);
  return r;
}
