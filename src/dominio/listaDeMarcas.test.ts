// La lista de Marcas (decisión 20), sobre demo_corta.json. Lo que no trae se
// cambia dentro de cada prueba.
import { datosDeDemo } from './ayuda-pruebas';
import { cambioDeRM, lineasDeMarcas, type LineaDeClaves } from './listaDeMarcas';
import { mapearSeries, seriesDeSesion } from './series';
import { camposDeTest, testDeUnaSerie } from './referencias';
import type { Datos, MetodoRM, Referencia, SeccionId, SerieCarrera } from './tipos';

const linea = (d: Datos, id: string) => lineasDeMarcas(d).find((x) => x.id === id) as LineaDeClaves;
const marca = (d: Datos, seccion: SeccionId, clave: string, valor: number, fecha: string | null): Referencia => ({
  ...d.referencias.find((r) => r.metodo === 'manual')!, id: `ref_${clave}_${valor}`, seccion, clave, valor, fecha,
});
const claves = (x: LineaDeClaves) => x.tarjetas.map((c) => c.clave);

describe('qué junta cada línea', () => {
  it('demo: una por ejercicio o distancia', () => {
    const ids = lineasDeMarcas(datosDeDemo()).map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.sort()).toEqual(['carrera#150', 'carrera#60', 'gym#pre:press-banca', 'gym#pre:sentadilla', 'horiz#pre:salto-longitud', 'lanz#pre:lanz-peso', 'vert#pre:salto-altura']);
  });

  it('en carrera, el calzado más reciente delante; las vallas, en otra línea', () => {
    const d = datosDeDemo();
    d.referencias.push(marca(d, 'carrera', '60|0', 770, '2026-12-11'), marca(d, 'carrera', '60|1|5|914|850', 860, '2026-12-01'));
    expect(claves(linea(d, 'carrera#60'))).toEqual(['60|0', '60|1']);
    expect(linea(d, 'carrera#60')).toMatchObject({ valor: 770, fecha: '2026-12-11', cambio: null });
    expect(claves(linea(d, 'carrera#60|vallas'))).toEqual(['60|1|5|914|850']);
    d.referencias.at(-2)!.fecha = '2026-01-01';
    expect(claves(linea(d, 'carrera#60'))).toEqual(['60|1', '60|0']);
  });

  it('en saltos, los apoyos y el calzado usados más recientemente, aunque otros den más', () => {
    const d = datosDeDemo();
    d.referencias.push(marca(d, 'horiz', 'pre:salto-longitud|4|0', 500, '2026-12-12'));
    expect(linea(d, 'horiz#pre:salto-longitud')).toMatchObject({ valor: 500, tarjetas: [{ clave: 'pre:salto-longitud|4|0' }, {}] });
  });
});

describe('la marca y su cambio', () => {
  it('en carrera, la mejor de las guardadas y los entrenos, frente a la mejor de antes', () => {
    // 7,48 a mano en febrero; en los entrenos, 7,42 el 7 dic.
    expect(linea(datosDeDemo(), 'carrera#60')).toMatchObject({ valor: 742, fecha: '2026-12-07', cambio: -6 });
  });

  it('una marca peor después no cambia nada; una mejor de antes sin fecha, sí cuenta', () => {
    const d = datosDeDemo();
    d.referencias.push(marca(d, 'carrera', '60|1', 760, '2026-12-12'));
    expect(linea(d, 'carrera#60')).toMatchObject({ valor: 742, cambio: -6 });
    d.referencias.push(marca(d, 'carrera', '60|1', 745, null));
    expect(linea(d, 'carrera#60')).toMatchObject({ valor: 742, cambio: -3 });
    d.referencias.push(marca(d, 'carrera', '60|1', 730, null));
    expect(linea(d, 'carrera#60')).toMatchObject({ valor: 730, fecha: null, cambio: null });
  });

  it('dos marcas del mismo entreno no se comparan entre sí', () => {
    const d = datosDeDemo();
    expect(linea(d, 'lanz#pre:lanz-peso').cambio).toBeGreaterThan(0); // dos entrenos
    const ultimo = d.sesiones.filter((s) => seriesDeSesion(s).filter((c) => c.seccion === 'lanz').length > 1).at(-1)!;
    expect(linea({ ...d, sesiones: [ultimo] }, 'lanz#pre:lanz-peso').cambio).toBeNull();
  });

  it('en gimnasio, el RM vigente frente al test anterior; con uno solo, nada', () => {
    const d = datosDeDemo();
    expect(linea(d, 'gym#pre:sentadilla')).toMatchObject({ valor: 125, fecha: '2026-12-09', cambio: 5 });
    expect(linea(d, 'gym#pre:press-banca')).toMatchObject({ valor: 80, cambio: null });
  });

  it('el mismo tipo de RM en los dos: con RIR solo si los dos lo tienen', () => {
    const base = datosDeDemo().referencias.find((r) => r.test_gym !== null)!;
    const test = (kg: number, reps: number, rir: number | null, metodo: MetodoRM): Referencia => ({ ...base, ...camposDeTest(testDeUnaSerie({ kg, reps, rir }), [{ metodo, desde_ms: null }]) });
    expect(cambioDeRM(test(110, 3, 0, 'epley_rir'), test(102.5, 3, 1, 'real'))).toBe(4.75); // 121 y 116,25, como en el boceto
    expect(cambioDeRM(test(110, 3, 1, 'epley_rir'), test(105, 3, null, 'epley'))).toBe(5.5); // sin RIR: 121 y 115,5
    expect(cambioDeRM(test(110, 3, 1, 'real'), test(115, 1, null, 'real'))).toBe(-5);
    expect(cambioDeRM({ ...base, metodo: 'manual', test_gym: null, valor: 125 }, test(110, 3, 0, 'epley_rir'))).toBe(4);
  });
});

describe('Rodajes', () => {
  /** El 150 más antiguo pasa a ser un rodaje de esa distancia. */
  const conRodaje = (distancia_m: number, tiempo_cs: number | null): Datos => {
    const d = datosDeDemo();
    const id = d.sesiones.flatMap((s) => seriesDeSesion(s).map((c) => c)).find((c) => c.seccion === 'carrera' && (c.serie as SerieCarrera).distancia_m === 150)!.serie.id;
    return { ...d, sesiones: d.sesiones.map((s) => mapearSeries(s, (x) => (x.id === id ? { ...x, distancia_m, tiempo_cs, estado: 'hecha' } as SerieCarrera : x))) };
  };

  it('una distancia larga suelta no tiene línea: sale en la de Rodajes', () => {
    const d = conRodaje(7450, 210_000);
    const x = lineasDeMarcas(d).find((l) => l.tipo === 'rodajes')!;
    expect(x).toMatchObject({ id: 'carrera#rodajes', rodaje: { distancia_m: 7450, tiempo_cs: 210_000 }, tarjetas: [{}] });
    expect(linea(d, 'carrera#7450')).toBeUndefined();
  });

  it('con una marca guardada tiene la suya, y la de Rodajes desaparece', () => {
    const d = conRodaje(7450, 210_000);
    d.referencias.push(marca(d, 'carrera', '7450|1', 220_000, '2026-01-01'));
    expect(lineasDeMarcas(d).some((l) => l.tipo === 'rodajes')).toBe(false);
    expect(linea(d, 'carrera#7450').valor).toBe(210_000);
  });

  it('un rodaje sin su tiempo también sale, sin ninguna marca', () => {
    expect(lineasDeMarcas(conRodaje(9100, null)).find((l) => l.tipo === 'rodajes')).toMatchObject({ rodaje: { distancia_m: 9100, tiempo_cs: null }, tarjetas: [] });
  });
});
