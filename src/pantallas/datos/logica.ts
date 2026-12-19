// Lo que la pantalla «Tus datos» dice con palabras: estado de la copia,
// errores del archivo, aviso de «Reemplazar todo» e informe de la fusión.
// Funciones puras, con pruebas.
import { es } from '../../textos/es';
import type { Meta } from '../../almacen/bd';
import type { ResultadoImportarCopia } from '../../almacen/copias';
import { leerCopia, type InformeFusion } from '../../dominio/copia';
import { fechaLocal } from '../../dominio/fechas';
import { formatearFechaMedia, formatearHora, mayusculaInicial } from '../../dominio/formato';
import type { Datos, Instante, Sesion } from '../../dominio/tipos';
import type { ErrorValidacion } from '../../dominio/validacion';
import type { Entrega } from './entregar';

/** Un mensaje bajo el botón: verde si salió bien, rojo si falló, gris si no pasó nada (por ejemplo, se canceló). */
export type Mensaje = { texto: string; tono: 'ok' | 'error' | 'neutro' };

/** Qué pasó al guardar la copia, en «Tus datos» y en el aviso de Inicio. */
export function mensajeCopia(r: Entrega | 'error'): Mensaje {
  if (r === 'error') return { texto: es.datos.copia.error, tono: 'error' };
  if (r === 'cancelado') return { texto: es.datos.copia.cancelada, tono: 'neutro' };
  return { texto: es.datos.copia.guardada, tono: 'ok' };
}

export type ModoImportar = 'reemplazar' | 'fusionar';

/** Lo que enseña la tarjeta «Importar una copia», paso a paso. */
export type Importacion =
  | { fase: 'nada' }
  | { fase: 'leyendo' }
  | { fase: 'errores'; errores: ErrorValidacion[] }
  /** Algo falló al leer o al importar: se dice y se deja elegir otro archivo. */
  | { fase: 'fallo'; texto: string }
  | { fase: 'lista'; texto: string; copia: Datos; exportadoEn: Instante; confirmar: boolean }
  | { fase: 'importando' }
  | { fase: 'hecho'; lineas: string[] };

/**
 * Lee el archivo elegido y dice qué enseñar. Si el móvil no puede leerlo (un
 * archivo de Drive que no baja, un permiso…), lo dice en vez de quedarse en
 * «Leyendo el archivo…».
 */
export async function leerArchivo(archivo: { text(): Promise<string> }): Promise<Importacion> {
  try {
    const texto = await archivo.text();
    const leida = leerCopia(texto);
    return leida.ok ? { fase: 'lista', texto, copia: leida.datos, exportadoEn: leida.exportadoEn, confirmar: false } : { fase: 'errores', errores: leida.errores };
  } catch {
    return { fase: 'fallo', texto: es.datos.importar.falloLeer };
  }
}

/**
 * Importa y dice qué enseñar. Si la importación falla a medias, no se queda en
 * «Importando…»: los datos se escriben en una sola transacción, así que no han cambiado.
 */
export async function importarArchivo(
  importar: (texto: string, modo: ModoImportar) => Promise<ResultadoImportarCopia>,
  texto: string,
  modo: ModoImportar,
): Promise<Importacion> {
  let r: ResultadoImportarCopia;
  try {
    r = await importar(texto, modo);
  } catch {
    return { fase: 'fallo', texto: es.datos.importar.falloImportar };
  }
  if (r.ok) {
    const lineas = modo === 'reemplazar' ? [es.datos.importar.reemplazado, ...lineasRenombrados(r.informe)] : [es.datos.importar.fusionado, ...lineasInforme(r.informe)];
    return { fase: 'hecho', lineas };
  }
  if ('errores' in r) return { fase: 'errores', errores: r.errores };
  return { fase: 'nada' }; // no ocurre: App siempre confirma, porque la hoja roja ya avisó
}

/** Cuántos errores del archivo se enseñan; del resto solo se dice cuántos son. */
export const MAX_ERRORES_VISIBLES = 5;

export function erroresVisibles(errores: readonly ErrorValidacion[], max = MAX_ERRORES_VISIBLES): { visibles: ErrorValidacion[]; resto: number } {
  return { visibles: errores.slice(0, max), resto: Math.max(0, errores.length - max) };
}

export function entrenosGuardados(datos: Datos | null): number {
  return datos ? datos.sesiones.filter((s) => s.estado === 'guardada').length : 0;
}

const fecha = (ms: Instante) => formatearFechaMedia(fechaLocal(ms));

/** Las dos líneas del estado de la copia: cuándo fue la última y si hay cambios sin copiar. */
export function estadoCopia(meta: Meta): string[] {
  const ultima = meta.ultima_copia_ms === null ? es.datos.copia.nunca : es.datos.copia.ultima(fecha(meta.ultima_copia_ms), formatearHora(meta.ultima_copia_ms));
  if (meta.cambios_sin_copia_desde_ms !== null) return [ultima, es.datos.copia.cambiosDesde(fecha(meta.cambios_sin_copia_desde_ms))];
  return meta.ultima_copia_ms === null ? [ultima] : [ultima, es.datos.copia.sinCambios];
}

/** El resumen del archivo elegido, antes de importarlo. */
export function resumenArchivo(datos: Datos, exportadoEn: Instante): string {
  return es.datos.importar.resumen(fecha(exportadoEn), entrenosGuardados(datos), datos.referencias.length);
}

/** Lo que dice la hoja roja de «Reemplazar todo» (11.2), párrafo a párrafo. */
export function avisoReemplazar(locales: Datos | null, copia: Datos, enCurso: Sesion | null): string[] {
  const lineas = [es.datos.importar.hoja.texto(entrenosGuardados(locales), entrenosGuardados(copia))];
  if (enCurso) lineas.push(es.datos.importar.hoja.enCurso(enCurso.titulo.trim() || es.inicio.sinTitulo, formatearHora(enCurso.inicio_ms)));
  lineas.push(es.datos.importar.hoja.copiaAntes);
  return lineas;
}

/** Una línea por cada ejercicio que cambió de nombre, para que no desaparezca de la lista sin explicación. */
function lineasRenombrados(informe: InformeFusion): string[] {
  return informe.renombrados.map((r) => es.datos.informe.renombrado(r.antes, r.despues));
}

const ORDEN_INFORME = ['sesiones', 'semanas', 'referencias', 'ejercicios', 'ciclos', 'competiciones'] as const;

/** El informe de una fusión, una línea por tipo de dato que cambió. */
export function lineasInforme(informe: InformeFusion): string[] {
  const lineas: string[] = [];
  for (const e of ORDEN_INFORME) {
    const partes: string[] = [];
    if (informe.nuevos[e] > 0) partes.push(es.datos.informe.nuevos[e](informe.nuevos[e]));
    if (informe.actualizados[e] > 0) partes.push(es.datos.informe.actualizados[e](informe.actualizados[e]));
    if (partes.length > 0) lineas.push(mayusculaInicial(partes.join(es.datos.informe.y)));
  }
  if (informe.choques.length > 0) lineas.push(mayusculaInicial(es.datos.informe.choques(informe.choques.length)));
  lineas.push(...lineasRenombrados(informe));
  return lineas.length > 0 ? lineas : [es.datos.informe.nada];
}

/** Cuándo se guardó una copia automática: «domingo, 13 dic, 19:30». */
export function cuandoCopiaAutomatica(creado_en: Instante): string {
  return es.datos.automaticas.cuando(fecha(creado_en), formatearHora(creado_en));
}
