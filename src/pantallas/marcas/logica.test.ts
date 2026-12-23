import { datosDeDemo, datosDelEjemplo } from '../../dominio/ayuda-pruebas';
import { tarjetasDeMarcas } from '../../dominio/marcas';
import { testDeUnaSerie } from '../../dominio/referencias';
import type { Ejercicio, Referencia, SeccionId } from '../../dominio/tipos';
import { claveEnFrase, detalleDeMarca, gruposDeMarcas, opcionesRM, textoAviso, textoEnEntreno, textoPrincipal, textoUsan, textoValor, tituloDeClave } from './logica';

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
    expect([textoValor('gym', 110.75), textoValor('carrera', 10823), textoValor('horiz', 652)]).toEqual(['110,75 kg', '1:48,23', '6,52 m']);
  });
});

describe('la lista de Marcas', () => {
  const marca = (seccion: SeccionId, clave: string): Referencia => ({ ...datosDeDemo().referencias[0]!, id: clave, seccion, clave, serie_id: null });
  const claves = (refs: Referencia[], filtro: Parameters<typeof gruposDeMarcas>[2] = 'todos') => {
    const d = datosDelEjemplo();
    return gruposDeMarcas(tarjetasDeMarcas({ ...d, sesiones: [], referencias: refs }), d.ejercicios, filtro).map((g) => [g.seccion, g.tarjetas.map((x) => x.clave)]);
  };

  it('demo: sentadilla y press en el orden de la lista, 60 m con su marca a mano, y lo que solo sale de entrenos', () => {
    const d = datosDeDemo();
    const grupos = gruposDeMarcas(tarjetasDeMarcas(d), d.ejercicios, 'todos');
    expect(grupos.map((g) => [g.seccion, g.tarjetas.map((x) => textoPrincipal(x))])).toEqual([
      ['gym', ['RM 125 kg', 'RM 80 kg']],
      ['carrera', ['7,48 s', '18,10 s']],
      ['horiz', ['6,40 m']],
      ['vert', ['1,70 m']],
      ['lanz', ['14,02 m']],
    ]);
    expect(gruposDeMarcas(tarjetasDeMarcas(d), d.ejercicios, 'carrera').map((g) => g.seccion)).toEqual(['carrera']);
    expect(gruposDeMarcas(tarjetasDeMarcas({ ...d, sesiones: [] }), d.ejercicios, 'lanz')).toEqual([]);
  });

  it('carrera, por distancia: sin vallas antes que con vallas, y con clavos antes que sin ellos', () => {
    const refs = ['150|1', '60|1|5|914|850', '60|0', '1000|0', '60|1'].map((c) => marca('carrera', c));
    expect(claves(refs)).toEqual([['carrera', ['60|1', '60|0', '60|1|5|914|850', '150|1', '1000|0']]]);
  });

  it('un mismo salto, por apoyos', () => {
    expect(claves([marca('horiz', 'pre:salto-longitud|12|1'), marca('horiz', 'pre:salto-longitud|8|1')])).toEqual([['horiz', ['pre:salto-longitud|8|1', 'pre:salto-longitud|12|1']]]);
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
