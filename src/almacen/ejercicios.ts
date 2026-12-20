// Escribir en el catálogo de ejercicios (4.2).
import { es } from '../textos/es';
import { seHaUsado } from '../dominio/ejercicios';
import type { Ejercicio, Instante, Sesion } from '../dominio/tipos';
import { validarDatos } from '../dominio/validacion';
import type { Almacen } from './bd';
import type { ResultadoEscritura } from './entreno';

/**
 * Guarda un ejercicio creado por el usuario. Se queda en el catálogo aunque
 * luego descarte el entreno para el que lo creó. Se comprueba contra lo que hay
 * en la base, no contra lo que enseña la pantalla: otra pestaña pudo crear uno
 * con el mismo nombre.
 */
export async function guardarEjercicioNuevo(almacen: Almacen, ejercicio: Ejercicio, ahora: Instante): Promise<ResultadoEscritura> {
  const datos = await almacen.cargarDatos();
  if (!datos) return { ok: false, error: es.guardar.sinDatos };
  const nuevos = { ...datos, ejercicios: [...datos.ejercicios, ejercicio] };
  const errores = validarDatos(nuevos);
  if (errores.length > 0) return { ok: false, error: es.guardar.ejercicioNoValido, errores };
  await almacen.guardar('ejercicios', [ejercicio], ahora);
  return { ok: true, datos: nuevos };
}

/**
 * Borra uno creado por el usuario que nunca se ha usado. `abiertos`: los entrenos
 * que hay en pantalla. Cuenta también el que está en curso en la base: si otra
 * pestaña lo ha usado mientras tanto, no lo toca y lo dice.
 */
export async function borrarEjercicio(almacen: Almacen, id: string, abiertos: readonly Sesion[], ahora: Instante): Promise<ResultadoEscritura> {
  const [datos, enCurso] = await Promise.all([almacen.cargarDatos(), almacen.borradorActual()]);
  if (!datos) return { ok: false, error: es.guardar.sinDatos };
  if (datos.ejercicios.find((e) => e.id === id)?.predefinido || seHaUsado(id, datos, enCurso ? [...abiertos, enCurso] : abiertos)) return { ok: false, error: es.guardar.ejercicioUsado };
  await almacen.aplicarCambios({ borrar: { ejercicios: [id] } }, ahora);
  return { ok: true, datos: { ...datos, ejercicios: datos.ejercicios.filter((e) => e.id !== id) } };
}
