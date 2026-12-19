// Escribir en el catálogo de ejercicios (4.2).
import { es } from '../textos/es';
import type { Ejercicio, Instante } from '../dominio/tipos';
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
