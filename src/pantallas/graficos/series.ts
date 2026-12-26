// Dónde va cada cosa en el gráfico de las series de un entreno, en orden, sin interfaz.
import type { Intento } from '../../dominio/verEntreno';
import { ANCHO, anchoDe, dentro, escala } from './lienzo';

/** Con más series, solo se rotulan la primera, la mejor y la última. */
export const CABEN = 6;
/** Entre estas alturas van los puntos. Encima queda sitio para las cifras. */
const FRANJA = { arriba: 28, abajo: 78 } as const;
/** Bajo la franja: nada, una cifra o la fila de los nulos. */
const ALTO = { solo: 86, conCifra: 100, conNulos: 112 } as const;
/** La altura a la que va la fila de los nulos. */
export const FILA_NULOS = 104;
const SEPARACION = 4;
/** Lo que ocupa un punto desde su centro, con un poco de aire. */
const RADIO = 5;

export interface PuntoSerie {
  id: string;
  x: number;
  y: number;
}

export interface CifraSerie {
  id: string;
  x: number;
  y: number;
  texto: string;
}

export interface DibujoSeries {
  alto: number;
  puntos: PuntoSerie[];
  cifras: CifraSerie[];
  /** El sitio de cada nulo. */
  nulos: { id: string; x: number }[];
  /** La línea gris. */
  anteriores: PuntoSerie[];
  /** Hay una cifra en cada serie. Si no, los valores van también escritos debajo. */
  todas: boolean;
}

interface Partida {
  intentos: readonly Intento[];
  anteriores: readonly Intento[];
  mejorId: string;
  mejorEs: 'menor' | 'mayor';
  escribir: (valor: number) => string;
}

/** Si la línea pasa por dentro de un recuadro. */
function cruza(puntos: readonly { x: number; y: number }[], izquierda: number, derecha: number, arriba: number, abajo: number): boolean {
  return puntos.slice(1).some((b, i) => {
    const a = puntos[i]!;
    const [desde, hasta] = [Math.max(a.x, izquierda), Math.min(b.x, derecha)];
    if (desde > hasta) return false;
    const en = (x: number) => a.y + ((x - a.x) / (b.x - a.x)) * (b.y - a.y);
    return Math.min(en(desde), en(hasta)) < abajo && Math.max(en(desde), en(hasta)) > arriba;
  });
}

/** Cada serie en su puesto. Si aquel día hubo más o menos, cada línea llega hasta donde llegó. */
export function dibujarSeries({ intentos, anteriores, mejorId, mejorEs, escribir }: Partida): DibujoSeries {
  const hueco = ANCHO / Math.max(intentos.length, anteriores.length);
  const y = escala([...intentos, ...anteriores].flatMap((i) => i.valor ?? []), FRANJA, mejorEs);
  const colocar = (de: readonly Intento[]) => de.flatMap(({ id, valor }, i) => (valor === null ? [] : [{ id, valor, x: hueco * (i + 0.5), y: y(valor) }]));
  const puntos = colocar(intentos);

  const conCifra = puntos.map((p) => ({ ...p, texto: escribir(p.valor), ancho: anchoDe(escribir(p.valor)) }));
  type Rotulo = (typeof conCifra)[number];
  const todas = intentos.length <= CABEN && conCifra.every((p) => p.ancho + SEPARACION <= hueco);
  const mejor = conCifra.find((p) => p.id === mejorId);
  const rotulados = todas ? conCifra : conCifra.filter((p, i) => i === 0 || i === conCifra.length - 1 || p === mejor);
  const xDe = (p: Rotulo) => dentro(p.x, p.ancho);
  // La mejor es la más alta: si otra se le echa encima, baja al otro lado de su punto.
  const pisaLaMejor = (p: Rotulo) => !todas && mejor !== undefined && p !== mejor && Math.abs(xDe(p) - xDe(mejor)) < (p.ancho + mejor.ancho) / 2 + SEPARACION;
  // También baja si la línea, o el punto de otra serie, le pasaría por encima y por debajo hay sitio.
  const tapada = (p: Rotulo, arriba: number, abajo: number) => {
    const [izquierda, derecha] = [xDe(p) - p.ancho / 2, xDe(p) + p.ancho / 2];
    const enPunto = puntos.some((q) => q.id !== p.id && q.x > izquierda - RADIO && q.x < derecha + RADIO && q.y + RADIO > p.y + arriba && q.y - RADIO < p.y + abajo);
    return enPunto || cruza(puntos, izquierda, derecha, p.y + arriba, p.y + abajo);
  };
  const abajo = new Set(rotulados.filter((p) => p !== mejor && (pisaLaMejor(p) || (tapada(p, -19, -10) && !tapada(p, 9, 18)))));
  const cifras = rotulados.map((p) => ({ id: p.id, x: xDe(p), y: abajo.has(p) ? p.y + 18 : p.y - 10, texto: p.texto }));

  const nulos = intentos.flatMap(({ id, valor }, i) => (valor === null ? [{ id, x: hueco * (i + 0.5) }] : []));
  const soloSitio = ({ id, x, y }: PuntoSerie): PuntoSerie => ({ id, x, y });
  return {
    alto: nulos.length > 0 ? ALTO.conNulos : abajo.size > 0 ? ALTO.conCifra : ALTO.solo,
    puntos: puntos.map(soloSitio),
    cifras,
    nulos,
    anteriores: colocar(anteriores).map(soloSitio),
    todas,
  };
}
