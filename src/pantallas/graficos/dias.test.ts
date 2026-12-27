// Dónde va cada cosa en el gráfico día a día de una marca.
import type { DiaDeMarca } from '../../dominio/diaADia';
import { sumarDias } from '../../dominio/fechas';
import { formatearDiaMes, formatearMesCorto } from '../../dominio/formato';
import type { Fecha } from '../../dominio/tipos';
import { diaTocado, dibujarDias, EJE, type Partida } from './dias';
import { ANCHO, anchoDe } from './lienzo';

const dia = (fecha: Fecha, valor: number, series: number[] = [valor], test = false): DiaDeMarca => ({
  id: test ? `${fecha}#test` : fecha,
  fecha,
  sesiones: [fecha],
  semana: null,
  valor,
  test: test ? { seccion: 'carrera', clave: '60|1', valor, mejorEs: 'menor', serieId: 's', conVallas: false } : null,
  cuenta: { conMarca: series.length, sinMarca: 0, mejor: valor, media: valor, carrera: null },
  series: series.map((v, i) => ({ id: `${fecha}_${i}`, valor: v, distancia_m: 60, enGrafico: v })),
  alturas: [],
});

const DICIEMBRE = [dia('2026-12-02', 728, [728, 727, 729]), dia('2026-12-09', 737, [735, 738]), dia('2026-12-16', 729, [726, 733]), dia('2026-12-23', 724, [728, 722])];

const dibujar = (dias: DiaDeMarca[], cambios: Partial<Partida> = {}) =>
  dibujarDias({
    dias,
    soloTests: false,
    desde: '2026-11-30',
    hasta: '2026-12-27',
    elegido: dias.at(-1)?.id ?? null,
    mejorEs: 'menor',
    conSeries: true,
    conMejores: true,
    porMeses: false,
    escribir: (d) => String(d.valor),
    escribirDia: formatearDiaMes,
    escribirMes: formatearMesCorto,
    ...cambios,
  });

describe('los puntos', () => {
  it('van por fecha: una semana ocupa siempre lo mismo', () => {
    const [a, b, c, d] = dibujar(DICIEMBRE).medias.map((p) => p.x);
    expect(b! - a!).toBeCloseTo(c! - b!);
    expect(d! - c!).toBeCloseTo(b! - a!);
  });

  it('más arriba, más rápido; en saltos, más arriba, más lejos', () => {
    const alturas = (mejorEs: 'menor' | 'mayor') => dibujar([dia('2026-12-02', 600), dia('2026-12-09', 650)], { mejorEs }).medias.map((p) => p.y);
    const [lento, rapido] = [alturas('menor')[1]!, alturas('menor')[0]!];
    expect(rapido).toBeLessThan(lento);
    expect(alturas('mayor')[1]).toBeLessThan(alturas('mayor')[0]!);
  });

  it('las series salen en los días que tienen más de una, y nunca en un test ni en verticales', () => {
    const dias = [dia('2026-12-02', 728, [728, 727, 729]), dia('2026-12-09', 737), dia('2026-12-16', 720, [720, 730], true)];
    expect(dibujar(dias).series).toHaveLength(3);
    expect(dibujar(dias, { conSeries: false }).series).toEqual([]);
    expect(dibujar(dias)).toMatchObject({ medias: [{ id: '2026-12-02' }, { id: '2026-12-09' }], tests: [{ id: '2026-12-16#test' }], unirTests: false, cifras: [] });
  });
});

describe('la línea de lo mejor de cada día', () => {
  it('pasa por la mejor serie de cada uno, y nunca por debajo de la media', () => {
    const d = dibujar(DICIEMBRE);
    expect(d.mejores.map((p) => p.x)).toEqual(d.medias.map((p) => p.x));
    d.mejores.forEach((p, i) => {
      const suyas = d.series.filter((s) => s.id.startsWith(`${p.id}_`)).map((s) => s.y);
      expect(p.y).toBe(Math.min(...suyas));
      expect(p.y).toBeLessThanOrEqual(d.medias[i]!.y);
    });
  });

  it('no sale si sería igual que la otra ni donde no toca, y un test no entra', () => {
    expect(dibujar([dia('2026-12-02', 728), dia('2026-12-09', 737)]).mejores).toEqual([]);
    expect(dibujar(DICIEMBRE, { conMejores: false }).mejores).toEqual([]);
    expect(dibujar([...DICIEMBRE, dia('2026-12-26', 700, [700, 710], true)]).mejores).toHaveLength(4);
  });
});

describe('las fechas de abajo', () => {
  const sinPisarse = (rotulos: readonly { x: number; texto: string }[]) =>
    rotulos.every((a, i) => a.x - anchoDe(a.texto) / 2 >= 0 && a.x + anchoDe(a.texto) / 2 <= ANCHO && rotulos.slice(i + 1).every((b) => Math.abs(a.x - b.x) >= (anchoDe(a.texto) + anchoDe(b.texto)) / 2));

  it('con entrenos todos los días caben sin pisarse, y la del elegido está', () => {
    const dias = Array.from({ length: 28 }, (_, i) => dia(sumarDias('2026-11-30', i), 700 + i));
    const { fechas, banda } = dibujar(dias, { elegido: '2026-12-10' });
    expect(fechas.map((f) => f.id)).toContain('2026-12-10');
    expect(fechas.length).toBeGreaterThan(4);
    expect(sinPisarse(fechas)).toBe(true);
    expect(banda!.ancho).toBe(14);
  });

  it('una temporada entera enseña los meses que caben', () => {
    const dias = Array.from({ length: 90 }, (_, i) => dia(sumarDias('2026-09-02', 4 * i), 700 + i));
    const { fechas } = dibujar(dias, { porMeses: true, desde: '2026-09-01', hasta: '2027-08-31' });
    expect(fechas[0]!.texto).toBe('sept');
    expect(fechas.length).toBeGreaterThanOrEqual(6);
    expect(sinPisarse(fechas)).toBe(true);
    expect(dibujar(DICIEMBRE, { porMeses: true, desde: '2026-12-01', hasta: '2026-12-31' }).fechas.map((f) => f.texto)).toEqual(['dic']);
  });
});

it('solo con tests, una línea los une y se rotulan el primero, el mejor, el último y el elegido', () => {
  const tests = [1100, 1093, 1097, 1085, 1080, 1077, 1070].map((v, i) => dia(sumarDias('2026-09-20', 13 * i), v, [v], true));
  const p = { soloTests: true, porMeses: true, desde: '2026-09-01', hasta: '2026-12-31' } as const;
  expect(dibujar(tests, p)).toMatchObject({ unirTests: true, medias: [] });
  expect(dibujar(tests, p).cifras.map((c) => c.texto).sort()).toEqual(['1070', '1100']);
  const { cifras } = dibujar(tests, { ...p, elegido: tests[3]!.id });
  expect(cifras.map((c) => c.texto).sort()).toEqual(['1070', '1085', '1100']);
  expect(cifras.every((c) => c.y > 12 && c.y < EJE)).toBe(true);
});

describe('tocar', () => {
  it('elige el día más cercano', () => {
    const d = dibujar(DICIEMBRE);
    expect(diaTocado(d, 0, null)).toBe('2026-12-02');
    expect(diaTocado(d, d.medias[2]!.x + 8, null)).toBe('2026-12-16');
    expect(diaTocado({ medias: [], tests: [] }, 10, null)).toBeNull();
  });

  it('con un entreno y un test el mismo día, el segundo toque va al otro', () => {
    const d = dibujar([dia('2026-12-02', 728), dia('2026-12-02', 720, [720], true)]);
    expect(diaTocado(d, 30, null)).toBe('2026-12-02');
    expect(diaTocado(d, 30, '2026-12-02')).toBe('2026-12-02#test');
    expect(diaTocado(d, 30, '2026-12-02#test')).toBe('2026-12-02');
  });
});
