import { datosDeDemo, datosDelEjemplo } from '../../dominio/ayuda-pruebas';
import { lineasDeMarcas, type LineaMarcas } from '../../dominio/listaDeMarcas';
import { camposDeTest, testDeUnaSerie } from '../../dominio/referencias';
import type { Datos, Ejercicio, MetodoRM, Referencia, SeccionId } from '../../dominio/tipos';
import {
  claveEnFrase,
  detalleDeMarca,
  escribirLinea,
  filaDeMarca,
  gruposDeMarcas,
  nombreDeLinea,
  opcionesDeDetalle,
  opcionesRM,
  textoAviso,
  textoEnEntreno,
  textoPrincipal,
  textoUsan,
  textoValor,
  tituloDeClave,
} from './logica';

const HOY = '2026-12-13';

describe('cómo se llama una marca', () => {
  const { ejercicios } = datosDelEjemplo();
  const casos: [SeccionId, string, string, string][] = [
    ['gym', 'pre:sentadilla', 'Sentadilla a 90°', 'sentadilla a 90°'],
    ['carrera', '60|1', '60 m · con clavos', '60 m con clavos'],
    ['carrera', '60|0|5|914|850', '60 m vallas · 5 × 91,4 cm, a 8,50 m · sin clavos', '60 m vallas (5 × 91,4 cm, a 8,50 m) sin clavos'],
    ['horiz', 'pre:salto-longitud|12|1', 'Salto de longitud · 12 apoyos · con clavos', 'salto de longitud (12 apoyos · con clavos)'],
    ['vert', 'pre:salto-altura|9|1', 'Salto de altura · 9 apoyos · con clavos', 'salto de altura (9 apoyos · con clavos)'],
    ['lanz', 'pre:lanz-peso|7260|p', 'Lanzamiento de peso · 7,26 kg · parado', 'lanzamiento de peso (7,26 kg · parado)'],
  ];
  it.each(casos)('%s %s', (seccion, clave, titulo, frase) => {
    expect(tituloDeClave(seccion, clave, ejercicios)).toBe(titulo);
    expect(claveEnFrase(seccion, clave, ejercicios)).toBe(frase);
  });

  it('su valor, con la unidad de la sección', () => {
    expect([textoValor('gym', 'x', 110.75), textoValor('carrera', '800|1', 10823), textoValor('carrera', '10000|0', 281_000), textoValor('horiz', 'x|1|1', 652)]).toEqual(['110,75 kg', '1:48,23', '46:50', '6,52 m']);
  });
});

/** Los espacios de no separación que pone Intl, como espacios normales. */
const liso = (x: string) => x.replace(/\s/g, ' ');

describe('la lista de Marcas', () => {
  const marca = (seccion: SeccionId, clave: string, cambios: Partial<Referencia> = {}): Referencia => ({ ...datosDeDemo().referencias.find((r) => r.metodo === 'manual')!, id: clave, seccion, clave, ...cambios });
  const conRefs = (referencias: Referencia[]): Datos => ({ ...datosDelEjemplo(), sesiones: [], referencias });
  const grupos = (d: Datos, filtro: Parameters<typeof gruposDeMarcas>[2] = 'todos') => gruposDeMarcas(lineasDeMarcas(d), d.ejercicios, filtro);
  const escrita = (d: Datos, x: LineaMarcas) => {
    const l = escribirLinea(x, d.ejercicios, HOY);
    return [l.nombre, l.datos, l.valor, l.cambio, l.mejora].map((v) => (typeof v === 'string' ? liso(v) : v));
  };
  const lineas = (d: Datos, filtro: Parameters<typeof gruposDeMarcas>[2] = 'todos') => grupos(d, filtro).flatMap((g) => g.lineas.map((x) => escrita(d, x)));

  it('demo: una línea por ejercicio o distancia, en el orden de la lista de ejercicios', () => {
    expect(lineas(datosDeDemo())).toEqual([
      ['Sentadilla a 90°', 'Real', '125 kg', '+5 kg', true],
      ['Press banca', 'Real', '80 kg', 'Primer test', false],
      ['60 m', 'Con clavos · 7 dic', '7,42 s', '-0,06 s', true],
      ['150 m', 'Con clavos · 7 dic', '18,10 s', '-0,22 s', true],
      ['Salto de longitud', '12 apoyos · con clavos', '6,40 m', '+0,09 m', true],
      ['Salto de altura', '9 apoyos · con clavos', '1,70 m', '+0,05 m', true],
      ['Lanzamiento de peso', '6 kg · completo', '14,02 m', '+0,32 m', true],
    ]);
  });

  it('un solo filtro para los saltos, con sus dos grupos', () => {
    expect(grupos(datosDeDemo(), 'saltos').map((g) => g.seccion)).toEqual(['horiz', 'vert']);
    expect(grupos(datosDeDemo(), 'carrera').map((g) => g.seccion)).toEqual(['carrera']);
    expect(grupos({ ...datosDeDemo(), sesiones: [] }, 'lanz')).toEqual([]);
  });

  it('gimnasio: de qué RM salen los %, y el otro', () => {
    const con = (kg: number, reps: number, rir: number | null, metodo: MetodoRM) => {
      const d = datosDeDemo();
      const ref = d.referencias.find((r) => r.clave === 'pre:sentadilla' && r.fecha === '2026-12-09')!;
      Object.assign(ref, camposDeTest(testDeUnaSerie({ kg, reps, rir }), [{ metodo, desde_ms: null }]));
      return lineas(d, 'gym')[0]!.slice(1, 4);
    };
    expect(con(110, 3, 1, 'epley_rir')).toEqual(['Estimado con RIR · real 110 kg', '124,75 kg', '+1 kg']); // sin RIR, como el de antes: 121 y 120
    expect(con(110, 3, 1, 'epley')).toEqual(['Estimado sin RIR · real 110 kg', '121 kg', '+1 kg']);
    expect(con(110, 3, 0, 'epley_rir')).toEqual(['Estimado · real 110 kg', '121 kg', '+1 kg']);
    expect(con(110, 3, null, 'real')).toEqual(['Real · estimado 121 kg', '110 kg', '-10 kg']);
    expect(lineas(conRefs([marca('gym', 'pre:sentadilla', { valor: 120, metodo: 'manual' })]))).toEqual([['Sentadilla a 90°', 'Escrito a mano', '120 kg', 'Primera marca', false]]);
  });

  it('desde 1000 m, el ritmo al lado del calzado, y a la derecha lo que mejora', () => {
    const d = conRefs([marca('carrera', '10000|0', { valor: 281_000, fecha: '2026-10-18' }), marca('carrera', '10000|0', { id: 'antes', valor: 289_000, fecha: '2026-03-01' })]);
    expect(lineas(d)).toEqual([['10 km', 'Sin clavos · 18 oct · 4:41 /km', '46:50', '-1:20', true]]);
  });

  it('carrera, por distancia: sin vallas antes que con vallas', () => {
    const d = conRefs(['150|1', '60|1|5|914|850', '60|0', '1000|0', '60|1'].map((c) => marca('carrera', c)));
    expect(grupos(d)[0]!.lineas.map((x) => nombreDeLinea(x, d.ejercicios))).toEqual(['60 m', '60 m vallas', '150 m', '1000 m']);
    expect(lineas(d)[1]![1]).toBe('5 × 91,4 cm, a 8,50 m · con clavos · 14 feb');
  });

  it('dentro, arriba va la mejor de las guardadas y de los entrenos', () => {
    const d = datosDeDemo();
    const de60 = lineasDeMarcas(d).find((x) => x.id === 'carrera#60')!;
    expect(textoPrincipal(de60.tarjetas[0]!)).toBe('7,42 s');
  });

  it('el detalle de cada marca', () => {
    const ref = datosDeDemo().referencias.find((r) => r.serie_id !== null)!;
    expect(detalleDeMarca(ref, HOY)).toBe('9 dic · test · de un entreno');
    expect(detalleDeMarca({ ...ref, serie_id: null, metodo: 'epley', nota: 'con cinturón' }, HOY)).toBe('9 dic · test · estimada · con cinturón');
    expect(detalleDeMarca({ ...ref, serie_id: null, metodo: 'epley_rir' }, HOY)).toBe('9 dic · test · estimada con RIR');
    expect(detalleDeMarca({ ...ref, serie_id: null, metodo: 'manual', origen: 'competicion', fecha: '2024-02-14' }, HOY)).toBe('14 feb 2024 · competición');
    expect(detalleDeMarca({ ...ref, serie_id: null, fecha: null }, HOY)).toBe('sin fecha · test');
    expect(textoEnEntreno({ valor: 742, fecha: '2026-12-07', serie_id: 'x' }, HOY)).toBe('7 dic · mejor en un entreno');
  });

  it('a quién da los %: hasta tres nombres, o dos y cuántos más', () => {
    const e = (nombre: string) => ({ nombre }) as Ejercicio;
    expect(textoUsan([])).toBeNull();
    expect(textoUsan(['A', 'B', 'C'].map(e))).toBe('Da los % de: A, B y C.');
    expect(textoUsan(['A', 'B', 'C', 'D', 'E'].map(e))).toBe('Da los % de: A, B y 3 más.');
  });
});

describe('el detalle de gimnasio', () => {
  const ref = (serie: Parameters<typeof testDeUnaSerie>[0], cambios: Partial<Referencia> = {}): Referencia => ({
    ...datosDeDemo().referencias.find((r) => r.serie_id !== null)!,
    ...camposDeTest(testDeUnaSerie(serie), [{ metodo: 'real', desde_ms: null }]),
    ...cambios,
  });
  const fila = (r: Referencia, calistenia = false) => {
    const f = filaDeMarca(r, calistenia, HOY);
    return [f.hecho, f.detalle, ...f.valores.map((v) => `${v.nombre} ${v.valor}`)].map(liso);
  };

  it('con RIR 0 se elige entre dos, y se dice; con otro, entre tres', () => {
    const nombres = (rir: number | null) => opcionesDeDetalle(testDeUnaSerie({ kg: 110, reps: 3, rir })).map((o) => o.nombre);
    expect([nombres(0), nombres(null), nombres(1)]).toEqual([['Real', 'Estimado · RIR 0'], ['Real', 'Estimado'], ['Real', 'Estimado sin RIR', 'Estimado con RIR']]);
  });

  it('cada test: la serie, el RIR y sus dos estimados', () => {
    expect(fila(ref({ kg: 110, reps: 3, rir: 0 }))).toEqual(['3 × 110 kg · RIR 0', '9 dic', 'Con RIR 121 kg', 'Sin RIR 121 kg']);
    expect(fila(ref({ kg: 102.5, reps: 3, rir: 1 }, { nota: 'con cinturón' }))).toEqual(['3 × 102,5 kg · RIR 1', '9 dic · con cinturón', 'Con RIR 116,25 kg', 'Sin RIR 112,75 kg']);
    expect(fila(ref({ kg: 110, reps: 3, rir: null }))).toEqual(['3 × 110 kg', '9 dic', 'Estimado 121 kg']);
    expect(fila(ref({ kg: 125, reps: 1, rir: null }))).toEqual(['1 × 125 kg', '9 dic', 'Real 125 kg']);
  });

  it('si el RM real sale de otra serie, se dice cuál es', () => {
    const test_gym = { real: { kg: 115, reps: 1 }, estimado: { kg: 105, reps: 5, rir: 1 } };
    expect(fila(ref({ kg: 1, reps: 1, rir: null }, { test_gym }))).toEqual(['5 × 105 kg · RIR 1', '9 dic · real 115 kg', 'Con RIR 126 kg', 'Sin RIR 122,5 kg']);
  });

  it('a mano, de un test sin su serie y en calistenia', () => {
    const suelta = { test_gym: null, elecciones: [], serie_id: null };
    expect(fila(ref({ kg: 1, reps: 1, rir: null }, { ...suelta, metodo: 'manual', valor: 120, origen: 'competicion' }))).toEqual(['Escrito a mano', '9 dic · competición', 'RM 120 kg']);
    expect(fila(ref({ kg: 1, reps: 1, rir: null }, { ...suelta, metodo: 'epley', valor: 116.75, reps_test: 5 }))).toEqual(['5 reps', '9 dic', 'Estimado sin RIR 116,75 kg']);
    expect(fila(ref({ kg: 20, reps: 5, rir: null }), true)).toEqual(['5 × 20 kg', '9 dic', 'Lastre 20 kg']);
  });
});

it('entre qué RM se elige en un test: con RIR 0 o sin él, un solo «Estimado»', () => {
  const de = (kg: number, reps: number, rir: number | null) => opcionesRM(testDeUnaSerie({ kg, reps, rir })).map((o) => `${o.nombre} ${o.valor.replace(/\s/g, ' ')}`);
  expect(de(110, 3, 1)).toEqual(['Real 110 kg', 'Estimado sin RIR 121 kg', 'Estimado con RIR 124,75 kg']);
  expect(de(110, 3, 0)).toEqual(['Real 110 kg', 'Estimado 121 kg']);
  expect(de(110, 3, null)).toEqual(['Real 110 kg', 'Estimado 121 kg']);
  expect(de(120, 1, null)).toEqual(['Real 120 kg']);
});

describe('lo que se dice antes de guardar un RM', () => {
  it('en el entreno en curso', () => {
    const t = (pendientes: number, hechas: number, kg: number | null) => textoAviso({ tipo: 'en_curso', pendientes, hechas, kg }, HOY);
    expect(t(1, 2, 95)).toBe('En el entreno en curso: 1 serie pendiente pasa a 95 kg. Las 2 hechas conservan sus kg y se comparan con el peso nuevo.');
    expect(t(3, 1, null)).toBe('En el entreno en curso: 3 series pendientes cambian de peso. La hecha conserva sus kg y se compara con el peso nuevo.');
    expect(t(2, 0, 100)).toBe('En el entreno en curso: 2 series pendientes pasan a 100 kg.');
  });

  it('no cuenta, o manda otra más reciente', () => {
    expect(textoAviso({ tipo: 'no_cuenta', fecha: '2026-12-02' }, HOY)).toBe('No cuenta en el entreno en curso, que es del 2 dic.');
    const rm = datosDeDemo().referencias.find((r) => r.valor === 125)!;
    expect(textoAviso({ tipo: 'sigue_otro', rm }, HOY)).toBe('Tu RM seguirá siendo 125 kg, del 9 dic: es más reciente.');
  });
});
