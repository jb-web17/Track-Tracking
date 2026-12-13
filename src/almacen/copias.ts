// Copia de seguridad desde y hacia el dispositivo (sección 11) y aviso de
// copia (sección 10). La descarga y la elección de archivo son de la pantalla.
import { es } from '../textos/es';
import { datosIniciales } from '../dominio/ajustes';
import { crearCopia, importarFusionando, importarReemplazando, leerCopia, nombreArchivoCopia, type ResultadoImportacion } from '../dominio/copia';
import type { Fecha, Instante, Sesion } from '../dominio/tipos';
import type { Almacen, Meta } from './bd';

const DIA_MS = 24 * 60 * 60 * 1000;
export const DIAS_AVISO_COPIA = 14;

/**
 * Genera el archivo de copia y apunta que ya no hay datos sin copiar.
 * Se apunta al generarlo: la app no puede saber si la descarga terminó.
 */
export async function exportarCopia(almacen: Almacen, ahora: Instante, hoy: Fecha): Promise<{ nombre: string; texto: string }> {
  const datos = await almacen.cargarDatos();
  if (!datos) throw new Error(es.guardar.sinDatos);
  const texto = JSON.stringify(crearCopia(datos, ahora), null, 1);
  await almacen.marcarCopiaHecha(ahora);
  return { nombre: nombreArchivoCopia(hoy), texto };
}

export type ResultadoImportarCopia =
  | ResultadoImportacion
  /** No se ha escrito nada: hay que avisar de que se perderá este entreno y volver a llamar con la confirmación. */
  | { ok: false; pideConfirmacion: { entrenoEnCurso: Sesion } };

export interface OpcionesImportar {
  /** El usuario ha confirmado que reemplazar borra el entreno en curso (11.2). */
  confirmaPerderEntreno?: boolean;
}

/**
 * Importa el texto de un archivo de copia (11.2). Todo o nada: si el archivo o
 * el resultado no son válidos, no se escribe nada y se devuelven los errores.
 * «Reemplazar» con un entreno en curso no escribe nada sin `confirmaPerderEntreno`:
 * devuelve `pideConfirmacion` para que la pantalla avise y pregunte.
 */
export async function importarCopia(
  almacen: Almacen,
  texto: string,
  modo: 'reemplazar' | 'fusionar',
  ahora: Instante,
  opciones: OpcionesImportar = {},
): Promise<ResultadoImportarCopia> {
  const leida = leerCopia(texto);
  if (!leida.ok) return leida; // un archivo con errores no llega a pedir confirmación
  if (modo === 'reemplazar' && !opciones.confirmaPerderEntreno) {
    const entrenoEnCurso = await almacen.borradorActual();
    if (entrenoEnCurso) return { ok: false, pideConfirmacion: { entrenoEnCurso } };
  }
  const r =
    modo === 'reemplazar'
      ? importarReemplazando(leida.datos, ahora)
      : importarFusionando((await almacen.cargarDatos()) ?? datosIniciales(ahora), leida.datos, ahora);
  if (r.ok) await almacen.reemplazarDatos(r.datos, ahora);
  return r;
}

/**
 * `true` si hay que recordar exportar: hay datos nuevos sin copiar y han pasado
 * más de 14 días desde la última copia (o, si nunca se hizo, desde el primer cambio).
 */
export function necesitaAvisoCopia(meta: Meta, ahora: Instante, dias: number = DIAS_AVISO_COPIA): boolean {
  if (meta.cambios_sin_copia_desde_ms === null) return false;
  const desde = meta.ultima_copia_ms ?? meta.cambios_sin_copia_desde_ms;
  return ahora - desde > dias * DIA_MS;
}
