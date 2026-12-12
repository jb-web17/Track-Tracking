// Escrituras que no son un simple «guardar»: el borrador del entreno, terminar
// el entreno y las referencias, que obligan a recalcular los PR (sección 7).
import { recalcularPR } from '../dominio/pr';
import { seriesDeSesion } from '../dominio/series';
import { terminarSesion } from '../dominio/sesion';
import type { Datos, Instante, Referencia, Sesion } from '../dominio/tipos';
import { validarDatos, type ErrorValidacion } from '../dominio/validacion';
import type { Almacen } from './bd';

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

/** Las sesiones que `recalculado` cambia respecto a `antes` (aplicarPR conserva las que no cambian). */
function sesionesCambiadas(antes: readonly Sesion[], despues: readonly Sesion[]): Sesion[] {
  const previas = new Map(antes.map((s) => [s.id, s]));
  return despues.filter((s) => previas.get(s.id) !== s);
}

/**
 * Pide al navegador que no borre los datos locales (sección 10).
 * Devuelve `false` si el navegador no lo permite o no sabe hacerlo.
 */
export async function pedirPersistencia(): Promise<boolean> {
  const storage = globalThis.navigator?.storage;
  if (!storage?.persist) return false;
  try {
    return (await storage.persisted?.()) || (await storage.persist());
  } catch {
    return false;
  }
}

export type ResultadoTerminarEntreno =
  | { ok: true; datos: Datos; sesion: Sesion; prsDeLaSesion: string[] }
  | { ok: false; error: string; errores?: ErrorValidacion[] };

/**
 * Terminar el entreno: lo pendiente pasa a no realizado, se recalculan los PR
 * de todas las sesiones y se escribe todo lo que cambió en una sola transacción.
 * Con el primer entreno guardado se pide la persistencia del almacenamiento.
 */
export async function terminarEntreno(almacen: Almacen, borrador: Sesion, ahora: Instante): Promise<ResultadoTerminarEntreno> {
  const datos = await almacen.cargarDatos();
  if (!datos) return { ok: false, error: 'No hay datos en este dispositivo.' };
  // Un segundo toque en «Terminar» no vuelve a guardarla con otra hora de fin.
  if (datos.sesiones.some((s) => s.id === borrador.id && s.estado !== 'borrador')) {
    return { ok: false, error: 'Esta sesión ya estaba guardada.' };
  }
  const t = terminarSesion(borrador, ahora);
  if (!t.ok) return t;

  const conLaNueva = { ...datos, sesiones: [...datos.sesiones.filter((s) => s.id !== borrador.id), t.sesion] };
  const recalculado = recalcularPR(conLaNueva);
  const errores = validarDatos(recalculado);
  if (errores.length > 0) return { ok: false, error: 'La sesión tiene datos no válidos.', errores };

  const primeraGuardada = !datos.sesiones.some((s) => s.estado === 'guardada');
  await almacen.aplicarCambios({ guardar: { sesiones: sesionesCambiadas(datos.sesiones, recalculado.sesiones) } }, ahora);
  if (primeraGuardada) await pedirPersistencia();

  const sesion = recalculado.sesiones.find((s) => s.id === borrador.id)!;
  const prsDeLaSesion = seriesDeSesion(sesion).filter((c) => c.serie.pr).map((c) => c.serie.id);
  return { ok: true, datos: recalculado, sesion, prsDeLaSesion };
}

/** Escribe un cambio en las referencias y los `pr` que ese cambio altere, todo junto. */
async function cambiarReferencias(
  almacen: Almacen,
  ahora: Instante,
  cambiar: (refs: Referencia[]) => Referencia[],
  cambios: { guardar?: Referencia[]; borrar?: string[] },
): Promise<ResultadoEscritura> {
  const datos = await almacen.cargarDatos();
  if (!datos) return { ok: false, error: 'No hay datos en este dispositivo.' };
  const recalculado = recalcularPR({ ...datos, referencias: cambiar(datos.referencias) });
  const errores = validarDatos(recalculado);
  if (errores.length > 0) return { ok: false, error: 'La marca tiene datos no válidos.', errores };
  await almacen.aplicarCambios(
    {
      guardar: { referencias: cambios.guardar ?? [], sesiones: sesionesCambiadas(datos.sesiones, recalculado.sesiones) },
      borrar: { referencias: cambios.borrar ?? [] },
    },
    ahora,
  );
  return { ok: true, datos: recalculado };
}

/**
 * Crea o edita una referencia (un test o una marca previa escrita a mano) y
 * recalcula los PR: una marca previa cambia qué cuenta como «mejor anterior».
 */
export function guardarReferencia(almacen: Almacen, referencia: Referencia, ahora: Instante): Promise<ResultadoEscritura> {
  const r = { ...referencia, actualizado_en: ahora };
  return cambiarReferencias(almacen, ahora, (refs) => [...refs.filter((x) => x.id !== r.id), r], { guardar: [r] });
}

export function borrarReferencia(almacen: Almacen, id: string, ahora: Instante): Promise<ResultadoEscritura> {
  return cambiarReferencias(almacen, ahora, (refs) => refs.filter((x) => x.id !== id), { borrar: [id] });
}
