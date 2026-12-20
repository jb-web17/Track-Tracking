// Lo que Carrera dice con palabras y los objetivos tal como se escriben, sin interfaz.
import { es } from '../../textos/es';
import {
  formatearAlturaValla,
  formatearDiaMesAnio,
  formatearDiferenciaTiempo,
  formatearEntero,
  formatearMetros,
  formatearPorcentaje,
  formatearTiempo,
} from '../../dominio/formato';
import { objetivosDeBloque, type LineaResumen, type Objetivos, type ObjetivoUsado, type Tramo } from '../../dominio/carrera';
import type { BloqueCarrera, SerieCarrera, Vallas } from '../../dominio/tipos';
import { centesimasDe } from '../tiempo';

const t = es.carrera;

/** «150 m» o «60 m vallas». */
export function nombreDe({ distancia_m, vallas }: Pick<SerieCarrera, 'distancia_m' | 'vallas'>): string {
  const distancia = formatearMetros(distancia_m ?? 0);
  return vallas ? es.marcas.conVallas(distancia) : distancia;
}

/** «vallas 5 × 91,4 cm». */
export const textoVallas = (v: Vallas): string => t.vallas(v.n, formatearAlturaValla(v.altura_mm));

/** «3 × 60 m · clavos · vallas 5 × 91,4 cm». */
export function textoTramo({ series, distancia_m, clavos, vallas }: Tramo): string {
  return t.partes([t.porMetros(series, formatearMetros(distancia_m)), ...(clavos ? [t.clavos] : []), ...(vallas ? [textoVallas(vallas)] : [])]);
}

/** Lo que pone la línea «Objetivo» de un bloque: «150 m 17,80 s · 60 m vallas varios», o `null` si no tiene ninguno. */
export function textoObjetivos(bloque: BloqueCarrera): string | null {
  const con = objetivosDeBloque(bloque).filter((g) => g.objetivo_cs !== null);
  if (con.length === 0) return null;
  return t.partes(con.map((g) => t.objetivoDe(nombreDe(g), g.objetivo_cs === 'varios' ? t.varios : formatearTiempo(g.objetivo_cs!))));
}

/** «+0,20 s» sobre el objetivo de una serie hecha, o `null` si no tiene. */
export function diferenciaConObjetivo({ estado, tiempo_cs, objetivo_cs }: SerieCarrera): string | null {
  return estado === 'hecha' && tiempo_cs !== null && objetivo_cs !== null ? formatearDiferenciaTiempo(tiempo_cs - objetivo_cs) : null;
}

/** «+0,10 s de tu mejor marca», o `null` si la serie no está hecha o no hay marca anterior. */
export function diferenciaConMarca({ tiempo_cs }: SerieCarrera, marca: number | null): string | null {
  if (tiempo_cs === null || marca === null) return null;
  return tiempo_cs === marca ? t.igualMarca : t.conMarca(formatearDiferenciaTiempo(tiempo_cs - marca));
}

/** «Último: 7,85 s · 23 nov». */
export const textoUltimo = (u: ObjetivoUsado, hoy: string): string => t.ultimo(formatearTiempo(u.objetivo_cs), formatearDiaMesAnio(u.fecha, hoy));

/** Una línea del resumen: «150 m · clavos» y «3 series · media 18,35 s · en objetivo 1 de 3». */
export function textoResumen(l: LineaResumen): { nombre: string; detalle: string } {
  return {
    nombre: t.partes([formatearMetros(l.distancia_m ?? 0), ...(l.vallas ? [textoVallas(l.vallas)] : []), l.clavos ? t.clavos : t.zapatillas]),
    detalle: t.partes([es.carrera.series(l.series), ...(l.sinTiempo > 0 ? [t.variasSinTiempo(l.sinTiempo)] : []), ...(l.media_cs !== null ? [t.media(formatearTiempo(l.media_cs))] : []), ...(l.conObjetivo > 0 ? [t.enObjetivo(l.enObjetivo, l.conObjetivo)] : [])]),
  };
}

export const textoIntensidad = (pct: number): string => formatearPorcentaje(pct / 100);

/** «Bloque 1 · Serie 3 de 4». */
export const tituloDeSerie = (indiceBloque: number, posicion: number, total: number): string =>
  t.partes([t.bloque(indiceBloque + 1), t.serieDe(formatearEntero(posicion + 1), formatearEntero(total))]);

// ---------- Objetivos escritos ----------

/** Las cifras escritas en cada grupo que se ha tocado. Vacío: se quita el objetivo. */
export type ObjetivosEscritos = Readonly<Record<string, string>>;

/** Hay cifras, pero no son un tiempo: 1 min y 75 s. */
export const noEsTiempo = (cifras: string): boolean => cifras !== '' && centesimasDe(cifras) === null;

/** Los objetivos escritos, en centésimas. `null` si alguno no es un tiempo: no se puede guardar. */
export function leerObjetivos(escritos: ObjetivosEscritos): Objetivos | null {
  const entradas = Object.entries(escritos);
  return entradas.some(([, cifras]) => noEsTiempo(cifras)) ? null : Object.fromEntries(entradas.map(([grupo, cifras]) => [grupo, centesimasDe(cifras)]));
}
