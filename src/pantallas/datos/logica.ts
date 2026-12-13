// Lo que la pantalla «Tus datos» dice con palabras: estado de la copia,
// errores del archivo, aviso de «Reemplazar todo» e informe de la fusión.
// Funciones puras, con pruebas.
import { es } from '../../textos/es';
import type { Meta } from '../../almacen/bd';
import type { InformeFusion } from '../../dominio/copia';
import { fechaLocal } from '../../dominio/fechas';
import { formatearFechaMedia, formatearHora, mayusculaInicial } from '../../dominio/formato';
import type { Datos, Instante, Sesion } from '../../dominio/tipos';
import type { ErrorValidacion } from '../../dominio/validacion';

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
  return lineas.length > 0 ? lineas : [es.datos.informe.nada];
}

/** Cuándo se guardó una copia automática: «domingo, 13 dic, 19:30». */
export function cuandoCopiaAutomatica(creado_en: Instante): string {
  return es.datos.automaticas.cuando(fecha(creado_en), formatearHora(creado_en));
}
