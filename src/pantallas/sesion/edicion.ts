// Lo que las pantallas de editar, añadir a posteriori y borrar entrenos (4.4.1)
// dicen con palabras y leen de los campos, sin interfaz. Se prueba aparte.
import { es } from '../../textos/es';
import type { CambioPR, EntrenosAfectados, Repercusion } from '../../dominio/edicion';
import { formatearDiaMes, formatearKg } from '../../dominio/formato';
import { horaLocal } from '../../dominio/fechas';
import type { RepercusionMarca } from '../../dominio/marcas';
import type { Datos, Referencia, SemanaCarga } from '../../dominio/tipos';
import { claveEnFrase, textoValor } from '../marcas/logica';
import { describirPR } from './logica';

/** «sentadilla a 90°» para «Tu marca de sentadilla a 90°». */
export const nombreMarca = (ref: Referencia, datos: Pick<Datos, 'ejercicios'>): string => claveEnFrase(ref.seccion, ref.clave, datos.ejercicios);

/** El valor de una marca con su unidad: «125 kg», «7,45 s», «6,52 m». */
export const valorMarca = (ref: Referencia): string => textoValor(ref.seccion, ref.valor);

function lineaPR(p: CambioPR, datos: Pick<Datos, 'ejercicios'>): string {
  const { ejercicio, detalle } = describirPR(p.serie, datos.ejercicios);
  const fecha = formatearDiaMes(p.sesion.fecha);
  return p.esPR ? es.edicion.prGana(ejercicio, fecha, detalle) : es.edicion.prPierde(ejercicio, fecha, detalle);
}

/** Los entrenos que cambian de RM, una frase por cada RM nuevo. */
const lineasRM = (afectados: readonly EntrenosAfectados[]): string[] =>
  afectados.map(({ rm, entrenos }) => (rm === null ? es.edicion.sinRM(entrenos) : es.edicion.otroRM(entrenos, formatearKg(rm))));

/**
 * Lo que un cambio altera fuera del entreno, frase a frase, para la hoja que
 * pide confirmación antes de guardar o borrar (sección 7, regla 5).
 */
export function lineasRepercusion(r: Repercusion, datos: Pick<Datos, 'ejercicios'>): string[] {
  const lineas: string[] = [];
  for (const m of r.marcas) {
    const nombre = nombreMarca(m.antes, datos);
    if (m.desenlazada) {
      lineas.push(es.edicion.marcaSuelta(nombre, valorMarca(m.antes)));
    } else if (m.antes.clave !== m.despues.clave) {
      lineas.push(es.edicion.marcaCambiaClave(nombre, valorMarca(m.antes), nombreMarca(m.despues, datos), valorMarca(m.despues)));
    } else if (m.antes.valor !== m.despues.valor) {
      lineas.push(es.edicion.marcaCambia(nombre, valorMarca(m.antes), valorMarca(m.despues)));
    } else if (m.antes.fecha !== m.despues.fecha && m.despues.fecha) {
      lineas.push(es.edicion.marcaSeMueve(nombre, valorMarca(m.despues), formatearDiaMes(m.despues.fecha)));
    }
    lineas.push(...lineasRM(m.afectados));
  }
  // Las marcas de tests nuevos solo se avisan si cambian otros entrenos.
  for (const { marca, afectados } of r.nuevas) {
    if (afectados.length === 0) continue;
    lineas.push(es.edicion.marcaNueva(nombreMarca(marca, datos), valorMarca(marca), formatearDiaMes(marca.fecha!)), ...lineasRM(afectados));
  }
  for (const p of r.prs) lineas.push(lineaPR(p, datos));
  return lineas;
}

/** Lo mismo al guardar o borrar una marca en Marcas. */
export const lineasDeMarca = (r: RepercusionMarca, datos: Pick<Datos, 'ejercicios'>): string[] => [...lineasRM(r.afectados), ...r.prs.map((p) => lineaPR(p, datos))];

/** La línea de la pantalla final si se creó la semana sola (4.3). */
export function lineaSemanaNueva(semana: SemanaCarga | null): string | null {
  return semana ? es.edicion.semanaCreada(formatearDiaMes(semana.fecha_inicio), semana.tipo) : null;
}

// ---------- Campos de hora y duración ----------

const dos = (n: number) => String(n).padStart(2, '0');

/** El valor de un `<input type="time">` (siempre «HH:MM», sea cual sea el idioma): las 18:05 → «18:05». */
export function valorHora(instante: number): string {
  const { horas, minutos } = horaLocal(instante);
  return `${dos(horas)}:${dos(minutos)}`;
}

/** Lee el valor de un `<input type="time">`: «18:05» → { horas: 18, minutos: 5 }; vacío o raro → `null`. */
export function leerHora(texto: string): { horas: number; minutos: number } | null {
  const m = /^(\d{2}):(\d{2})/.exec(texto);
  if (!m) return null;
  const horas = Number(m[1]);
  const minutos = Number(m[2]);
  return horas < 24 && minutos < 60 ? { horas, minutos } : null;
}

/** Los minutos de una duración para el campo, o vacío si no se sabe: 4500 s → «75». */
export function valorMinutos(duracion_s: number | null): string {
  return duracion_s === null ? '' : String(Math.round(duracion_s / 60));
}

/** Lee el campo de duración en minutos: vacío → `null` (no se sabe); «75» → 4500 s; negativo o con letras → `undefined` (no vale). */
export function leerMinutos(texto: string): number | null | undefined {
  const t = texto.trim();
  if (t === '') return null;
  if (!/^\d{1,4}$/.test(t)) return undefined;
  return Number(t) * 60;
}
