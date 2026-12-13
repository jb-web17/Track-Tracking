// Copia de seguridad desde y hacia el dispositivo (sección 11) y aviso de
// copia (sección 10). Compartir, descargar y elegir el archivo son de la pantalla.
import { es } from '../textos/es';
import { datosIniciales } from '../dominio/ajustes';
import { crearCopia, importarFusionando, importarReemplazando, leerCopia, nombreArchivoCopia, type ResultadoImportacion } from '../dominio/copia';
import { fechaLocal } from '../dominio/fechas';
import type { Datos, Fecha, Instante, Sesion } from '../dominio/tipos';
import type { Almacen, Meta } from './bd';

const DIA_MS = 24 * 60 * 60 * 1000;
export const DIAS_AVISO_COPIA = 14;

/**
 * Genera el archivo de copia con todo lo del dispositivo. **No** la da por hecha:
 * cuenta cuando el archivo sale de la app (sección 10), así que quien lo entrega
 * llama a `almacen.marcarCopiaHecha` después de compartirlo o descargarlo, y no
 * si se canceló el menú de compartir.
 */
export async function generarCopia(almacen: Almacen, ahora: Instante, hoy: Fecha): Promise<{ nombre: string; texto: string }> {
  const datos = await almacen.cargarDatos();
  if (!datos) throw new Error(es.guardar.sinDatos);
  return { nombre: nombreArchivoCopia(hoy), texto: JSON.stringify(crearCopia(datos, ahora), null, 1) };
}

/** `entreno-copia-automatica-2026-12-13-1930.json`, con la fecha y la hora del dispositivo. */
export function nombreArchivoCopiaAutomatica(creado_en: Instante): string {
  const d = new Date(creado_en);
  const dos = (n: number) => String(n).padStart(2, '0');
  return `entreno-copia-automatica-${fechaLocal(creado_en)}-${dos(d.getHours())}${dos(d.getMinutes())}.json`;
}

/** Guarda una copia automática de lo que hay ahora (sección 10). */
async function copiaAutomatica(almacen: Almacen, datos: Datos, ahora: Instante, motivo: string): Promise<void> {
  await almacen.guardarCopiaAutomatica({ id: crypto.randomUUID(), creado_en: ahora, motivo, texto: JSON.stringify(crearCopia(datos, ahora)) });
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
 * Justo antes de escribir, en los dos modos, guarda una copia automática de lo
 * que había (sección 10): si algo sale mal, se puede volver atrás.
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
  const actuales = await almacen.cargarDatos();
  const r = modo === 'reemplazar' ? importarReemplazando(leida.datos, ahora) : importarFusionando(actuales ?? datosIniciales(ahora), leida.datos, ahora);
  if (!r.ok) return r;
  if (actuales) await copiaAutomatica(almacen, actuales, ahora, modo === 'reemplazar' ? es.importar.motivoCopiaReemplazar : es.importar.motivoCopiaFusionar);
  await almacen.reemplazarDatos(r.datos, ahora);
  return r;
}

/**
 * `true` si hay que recordar exportar: hay datos nuevos sin copiar y han pasado
 * más de 14 días desde la última copia (o, si nunca se hizo, desde el primer cambio).
 * Tras «Ahora no», calla hasta mañana.
 */
export function necesitaAvisoCopia(meta: Meta, ahora: Instante, dias: number = DIAS_AVISO_COPIA): boolean {
  if (meta.cambios_sin_copia_desde_ms === null) return false;
  if (meta.aviso_copia_pospuesto_hasta_ms !== null && ahora < meta.aviso_copia_pospuesto_hasta_ms) return false;
  const desde = meta.ultima_copia_ms ?? meta.cambios_sin_copia_desde_ms;
  return ahora - desde > dias * DIA_MS;
}
