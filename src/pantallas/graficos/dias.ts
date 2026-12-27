// Dónde va cada cosa en el gráfico día a día de una marca, sin interfaz.
import type { DiaADia, DiaDeMarca } from '../../dominio/diaADia';
import { diasEntre, primeroDelMes } from '../../dominio/fechas';
import type { Fecha } from '../../dominio/tipos';
import { ANCHO, anchoDe as anchoDeCifra, dentro, escala } from './lienzo';

export const ALTO = 200;
/** La línea de abajo, con las fechas debajo. */
export const EJE = 176;
export const Y_FECHAS = 194;
const MARGEN = 14;
/** Entre estas alturas van los puntos; con cifras, dejan sitio encima y debajo. */
const FRANJA = { sola: { arriba: 16, abajo: 160 }, conCifras: { arriba: 32, abajo: 142 } } as const;
/** El ancho de la banda del día elegido: entre dos días seguidos no pisa al de al lado. */
const BANDA = { min: 14, max: 44 } as const;
const SEPARACION = 6;

export interface Punto {
  id: string;
  x: number;
  y: number;
}

export interface Rotulo {
  id: string;
  x: number;
  y: number;
  texto: string;
}

export interface DibujoDias {
  /** Los días de entreno, unidos por una línea. */
  medias: Punto[];
  /** Lo mejor de cada día de entreno, unido por otra línea. Vacío si ningún día tiene más de una serie. */
  mejores: Punto[];
  /** Cada serie de los días que tienen más de una. */
  series: Punto[];
  tests: Punto[];
  /** Solo si nunca se ha hecho fuera de un test. */
  unirTests: boolean;
  /** Los días o los meses, bajo el eje. */
  fechas: Rotulo[];
  /** Solo si no hay más que tests: el elegido, el mejor, el último y el primero, si caben. */
  cifras: Rotulo[];
  banda: { x: number; ancho: number } | null;
}

export interface Partida extends DiaADia {
  elegido: string | null;
  mejorEs: 'menor' | 'mayor';
  /** Con las series en puntos claros. En saltos verticales, no. */
  conSeries: boolean;
  /** Con la línea de lo mejor de cada día, además de la media. */
  conMejores: boolean;
  /** Bajo el eje van los meses, y no los días. */
  porMeses: boolean;
  escribir: (dia: DiaDeMarca) => string;
  escribirDia: (fecha: Fecha) => string;
  escribirMes: (fecha: Fecha) => string;
}

/** Las fechas llevan letras, más anchas que una coma. */
const anchoDe = (texto: string): number => Math.max(anchoDeCifra(texto), 8 * texto.length);

/** Los que caben sin pisarse, por orden de preferencia. */
function queCaben(candidatos: readonly Rotulo[]): Rotulo[] {
  const puestos: Rotulo[] = [];
  for (const c of candidatos) {
    const ancho = anchoDe(c.texto);
    const x = dentro(c.x, ancho);
    if (puestos.every((p) => Math.abs(p.x - x) >= (anchoDe(p.texto) + ancho) / 2 + SEPARACION || Math.abs(p.y - c.y) > 16)) puestos.push({ ...c, x });
  }
  return puestos;
}

/** El primer día de cada mes que abarca el gráfico. */
function mesesDe(desde: Fecha, hasta: Fecha): Fecha[] {
  const meses: Fecha[] = [];
  for (let mes = primeroDelMes(desde); mes <= hasta; mes = primeroDelMes(mes, 1)) meses.push(mes);
  return meses;
}

export function dibujarDias(p: Partida): DibujoDias {
  const { dias, desde, hasta, soloTests } = p;
  const total = Math.max(1, diasEntre(desde, hasta));
  const xDe = (fecha: Fecha) => MARGEN + ((ANCHO - 2 * MARGEN) * diasEntre(desde, fecha)) / total;
  const conSeries = (d: DiaDeMarca) => (p.conSeries && d.test === null && d.series.filter((s) => s.enGrafico !== null).length > 1 ? d.series : []);
  const valores = dias.flatMap((d) => [d.valor, ...conSeries(d).flatMap((s) => s.enGrafico ?? [])]);
  const y = escala(valores, soloTests ? FRANJA.conCifras : FRANJA.sola, p.mejorEs);
  const punto = (d: DiaDeMarca): Punto => ({ id: d.id, x: xDe(d.fecha), y: y(d.valor) });
  const medias = dias.filter((d) => d.test === null).map(punto);
  const tests = dias.filter((d) => d.test !== null).map(punto);

  const mejorDe = (d: DiaDeMarca) => {
    const suyos = d.series.flatMap((s) => s.enGrafico ?? []);
    return p.mejorEs === 'menor' ? Math.min(...suyos) : Math.max(...suyos);
  };
  const hayVarias = dias.some((d) => conSeries(d).length > 0);

  const elegido = dias.find((d) => d.id === p.elegido) ?? null;
  const distancias = elegido ? dias.filter((d) => d.fecha !== elegido.fecha).map((d) => Math.abs(xDe(d.fecha) - xDe(elegido.fecha))) : [];
  const ancho = Math.min(BANDA.max, Math.max(BANDA.min, Math.min(...distancias)));

  return {
    medias,
    mejores: p.conMejores && hayVarias ? dias.filter((d) => d.test === null).map((d) => ({ ...punto(d), y: y(mejorDe(d)) })) : [],
    series: dias.flatMap((d) => conSeries(d).flatMap((s) => (s.enGrafico === null ? [] : [{ id: s.id, x: xDe(d.fecha), y: y(s.enGrafico) }]))),
    tests,
    unirTests: soloTests,
    fechas: p.porMeses ? rotulosDeMeses(p, xDe) : rotulosDeDias(p, elegido, xDe),
    cifras: soloTests ? cifrasDeTests(p, tests) : [],
    banda: elegido ? { x: xDe(elegido.fecha) - ancho / 2, ancho } : null,
  };
}

/** Si no caben todos, uno de cada dos, de cada tres… */
function rotulosDeMeses({ desde, hasta, escribirMes }: Partida, xDe: (f: Fecha) => number): Rotulo[] {
  const meses = mesesDe(desde, hasta).map((mes): Rotulo => {
    const fin = primeroDelMes(mes, 1);
    return { id: mes, x: (xDe(mes) + Math.min(ANCHO - MARGEN, xDe(fin))) / 2, y: Y_FECHAS, texto: escribirMes(mes) };
  });
  for (let cada = 1; ; cada++) {
    const algunos = meses.filter((_, i) => i % cada === 0);
    if (algunos.length === 1 || queCaben(algunos).length === algunos.length) return queCaben(algunos);
  }
}

/** Primero el día elegido; de los demás, los que quepan. */
function rotulosDeDias({ dias, escribirDia }: Partida, elegido: DiaDeMarca | null, xDe: (f: Fecha) => number): Rotulo[] {
  const fechas = [...new Set([...(elegido ? [elegido.fecha] : []), ...dias.map((d) => d.fecha)])];
  return queCaben(fechas.map((f) => ({ id: f, x: xDe(f), y: Y_FECHAS, texto: escribirDia(f) })));
}

/** Cada cifra va al lado contrario de la línea: encima de su punto o, si un vecino está más arriba, debajo. */
function cifrasDeTests({ dias, elegido, mejorEs, escribir }: Partida, puntos: readonly Punto[]): Rotulo[] {
  const deTest = dias.filter((d) => d.test !== null);
  const mejor = deTest.reduce((m, d, i) => ((mejorEs === 'menor' ? d.valor < deTest[m]!.valor : d.valor > deTest[m]!.valor) ? i : m), 0);
  return queCaben(
    [...new Set([deTest.findIndex((d) => d.id === elegido), mejor, deTest.length - 1, 0])].flatMap((i) => {
      const [d, p] = [deTest[i], puntos[i]];
      if (!d || !p) return [];
      const debajo = [puntos[i - 1], puntos[i + 1]].some((v) => v !== undefined && v.y < p.y);
      return [{ id: d.id, x: p.x, y: debajo ? p.y + 21 : p.y - 12, texto: escribir(d) }];
    }),
  );
}

/** El día más cercano a donde se ha tocado. Si ese ya está elegido y el mismo día hay otro punto, el otro. */
export function diaTocado(dibujo: Pick<DibujoDias, 'medias' | 'tests'>, x: number, elegido: string | null): string | null {
  const puntos = [...dibujo.medias, ...dibujo.tests];
  if (puntos.length === 0) return null;
  const cerca = Math.min(...puntos.map((p) => Math.abs(p.x - x)));
  const ahi = puntos.filter((p) => Math.abs(p.x - x) === cerca);
  const suX = ahi[0]!.x;
  const mismos = ahi.filter((p) => p.x === suX);
  return mismos[(mismos.findIndex((p) => p.id === elegido) + 1) % mismos.length]!.id;
}
