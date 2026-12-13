// Semanas de carga y ciclos (4.3) para el Inicio: qué tipo sugerir cuando
// empieza una semana nueva y a qué ciclo pertenece. Las semanas las define el
// usuario: la app solo sugiere, nunca decide sola.
import { lunesDe } from './fechas';
import type { Ciclo, Fecha, Instante, SemanaCarga } from './tipos';

/** El ciclo que abarca una fecha (`fecha_fin: null` = sigue abierto). Si hay varios, el que empezó más tarde. */
export function cicloDeFecha(ciclos: readonly Ciclo[], fecha: Fecha): Ciclo | null {
  const abarcan = ciclos.filter((c) => c.fecha_inicio <= fecha && (c.fecha_fin === null || fecha <= c.fecha_fin));
  return abarcan.sort((a, b) => (a.fecha_inicio < b.fecha_inicio ? 1 : -1))[0] ?? null;
}

/**
 * Tipo sugerido para la semana que empieza en `lunes`: el siguiente al de la
 * última semana definida antes, en el orden de `ajustes.tipos_semana` (tras el
 * último vuelve al primero). Sin semana anterior, o si su tipo ya no está en la
 * lista, el primero.
 */
export function sugerirTipoSemana(tipos: readonly string[], semanas: readonly SemanaCarga[], lunes: Fecha): string {
  const anterior = semanas.filter((s) => s.fecha_inicio < lunes).sort((a, b) => (a.fecha_inicio < b.fecha_inicio ? 1 : -1))[0];
  const i = anterior ? tipos.indexOf(anterior.tipo) : -1;
  return tipos[i < 0 ? 0 : (i + 1) % tipos.length] ?? '';
}

/**
 * La semana que empieza en `lunes` con el tipo elegido. Si ya existe, se cambia
 * su tipo (la `fecha_inicio` es única, 4.3); si no, se crea en el ciclo que
 * abarca ese lunes.
 */
export function semanaConTipo(
  semanas: readonly SemanaCarga[],
  ciclos: readonly Ciclo[],
  lunes: Fecha,
  tipo: string,
  ahora: Instante,
  nuevoId: () => string = () => crypto.randomUUID(),
): SemanaCarga {
  const existente = semanas.find((s) => s.fecha_inicio === lunes);
  if (existente) return { ...existente, tipo, actualizado_en: ahora };
  return {
    id: nuevoId(),
    creado_en: ahora,
    actualizado_en: ahora,
    ciclo_id: cicloDeFecha(ciclos, lunes)?.id ?? null,
    fecha_inicio: lunes,
    tipo,
    nota: null,
  };
}

/**
 * La semana que hay que crear al guardar un entreno añadido a posteriori o
 * editado (4.3): la de su fecha con el tipo sugerido, o `null` si ya existe.
 */
export function semanaQueFalta(
  datos: { semanas: readonly SemanaCarga[]; ciclos: readonly Ciclo[]; ajustes: { tipos_semana: readonly string[] } },
  fecha: Fecha,
  ahora: Instante,
  nuevoId: () => string = () => crypto.randomUUID(),
): SemanaCarga | null {
  const lunes = lunesDe(fecha);
  if (datos.semanas.some((s) => s.fecha_inicio === lunes)) return null;
  return semanaConTipo(datos.semanas, datos.ciclos, lunes, sugerirTipoSemana(datos.ajustes.tipos_semana, datos.semanas, lunes), ahora, nuevoId);
}
