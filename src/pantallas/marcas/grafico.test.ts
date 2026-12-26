import type { PuntoEvolucion } from '../../dominio/detalleGimnasio';
import { trazo } from '../graficos/lienzo';
import { dibujarEvolucion, LIENZO } from './grafico';

const punto = (id: string, estimado: number | null, real: number | null): PuntoEvolucion => ({ id, fecha: '2026-12-09', estimado, conRir: true, real });

it('los tests a la misma distancia, y más arriba cuantos más kg', () => {
  const d = dibujarEvolucion([punto('a', 113.25, 100), punto('b', 116.25, 102.5), punto('c', 121, 110)]);
  expect(d.x).toEqual([55, 165, 275]);
  const alturas = [...d.estimado, ...d.real].sort((a, b) => a.valor - b.valor).map((p) => p.y);
  expect(alturas).toEqual([...alturas].sort((a, b) => b - a));
  // Queda sitio para las cifras: encima de la más alta y entre la más baja y el eje.
  expect(Math.min(...alturas)).toBeGreaterThanOrEqual(24);
  expect(LIENZO.eje - Math.max(...alturas)).toBeGreaterThanOrEqual(24);
});

it('en cada fecha, la cifra más alta va encima de su punto y la otra debajo', () => {
  const d = dibujarEvolucion([punto('a', 121, 110), punto('b', 120, 125), punto('c', 125, 125)]);
  expect([d.estimado.map((p) => p.debajo), d.real.map((p) => p.debajo)]).toEqual([[false, true, false], [true, false, true]]);
  expect(dibujarEvolucion([punto('a', null, 120), punto('b', null, 125)]).real.some((p) => p.debajo)).toBe(false);
});

it('sin estimados, una sola línea; un hueco no corta la línea, y todo igual va al medio', () => {
  expect(dibujarEvolucion([punto('a', null, 120), punto('b', null, 125)]).estimado).toEqual([]);
  expect(dibujarEvolucion([punto('a', 120, 110), punto('b', null, 115), punto('c', 125, 120)]).estimado.map((p) => p.id)).toEqual(['a', 'c']);
  expect(trazo(dibujarEvolucion([punto('a', null, 120), punto('b', null, 120)]).real)).toBe('82.5,73.0 247.5,73.0');
});
