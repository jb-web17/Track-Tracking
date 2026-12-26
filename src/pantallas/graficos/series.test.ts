import { formatearCifraTiempo } from '../../dominio/formato';
import type { Intento } from '../../dominio/verEntreno';
import { ANCHO, anchoDe } from './lienzo';
import { dibujarSeries } from './series';

const intentos = (...valores: (number | null)[]): Intento[] => valores.map((valor, i) => ({ id: `i${i}`, valor }));
const dibujar = (ahora: (number | null)[], antes: (number | null)[], mejor: number, mejorEs: 'menor' | 'mayor' = 'menor') =>
  dibujarSeries({ intentos: intentos(...ahora), anteriores: intentos(...antes), mejorId: `i${mejor}`, mejorEs, escribir: formatearCifraTiempo });

/** Ninguna cifra pisa a otra de su misma altura ni se sale por los lados. */
function sinPisarse({ cifras }: ReturnType<typeof dibujar>) {
  cifras.forEach((a, i) => {
    const ancho = anchoDe(a.texto);
    expect(a.x - ancho / 2).toBeGreaterThanOrEqual(0);
    expect(a.x + ancho / 2).toBeLessThanOrEqual(ANCHO);
    for (const b of cifras.slice(i + 1)) if (Math.abs(a.y - b.y) < 14) expect(Math.abs(a.x - b.x)).toBeGreaterThan((ancho + anchoDe(b.texto)) / 2);
  });
}

it('en carrera, el más rápido arriba; en saltos, el más largo', () => {
  const [a, b] = dibujar([805, 827], [831, 847], 0).puntos;
  expect(a!.y).toBeLessThan(b!.y);
  const [c, d] = dibujar([638, 640], [], 1, 'mayor').puntos;
  expect(d!.y).toBeLessThan(c!.y);
});

it('hasta seis, todas con su cifra; el nulo ocupa su sitio', () => {
  const d = dibujar([638, 633, null, 640], [], 3, 'mayor');
  expect(d.todas).toBe(true);
  expect(d.cifras.map((c) => c.texto)).toEqual(['6,38', '6,33', '6,40']);
  expect(d.nulos.map((x) => x.x)).toEqual([ANCHO * (2.5 / 4)]);
});

it('con más de seis, la primera, la mejor y la última', () => {
  const d = dibujar([639, 652, 630, 635, 638, 648, 642, 623], [], 1, 'mayor');
  expect(d.todas).toBe(false);
  expect(d.cifras.map((c) => c.texto)).toEqual(['6,39', '6,52', '6,23']);
});

it('con 16 series, las cifras no se pisan, esté donde esté la mejor', () => {
  for (let mejor = 0; mejor < 16; mejor++) sinPisarse(dibujar(Array.from({ length: 16 }, (_, i) => (i === mejor ? 10_700 : 10_900 + i)), [], mejor));
});

it('si las cifras son largas y no caben, tampoco se rotulan todas', () => {
  const d = dibujar([60_532, 60_612, 60_580, 60_700, 60_655, 60_690], [], 0);
  expect(d.todas).toBe(false);
  sinPisarse(d);
});

it('cada línea llega hasta donde llegó, y con todo igual va a media altura', () => {
  const d = dibujar([800, 800], [800, 800, 800, 800], 0);
  expect(d.puntos).toHaveLength(2);
  expect(d.anteriores).toHaveLength(4);
  expect(d.puntos[1]!.x).toBe(d.anteriores[1]!.x);
  expect(new Set(d.puntos.map((p) => p.y)).size).toBe(1);
});

it('si la línea pasaría por encima de una cifra, la cifra baja', () => {
  const lanzar = dibujar([1379, 1401, null, 1389], [], 1, 'mayor');
  expect(lanzar.cifras.map((c, i) => c.y > lanzar.puntos[i]!.y)).toEqual([true, false, false]);
  // La última de 16, metida hacia dentro, taparía la penúltima.
  const largo = dibujar([831, 829, 827, 830, 826, 828, 833, 819, 822, 835, 838, 830, 829, 832, 836, 840], [831, 839, 844, 847], 7);
  expect(largo.cifras[2]!.y).toBeGreaterThan(largo.puntos[15]!.y);
  expect(largo.cifras[2]!.y).toBeLessThan(largo.alto);
});
