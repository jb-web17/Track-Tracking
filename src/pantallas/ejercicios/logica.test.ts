import { datosDelEjemplo } from '../../dominio/ayuda-pruebas';
import { completarPredefinidos } from '../../dominio/catalogo';
import type { Ejercicio } from '../../dominio/tipos';
import { datosDeEjercicio, gruposDeLista, seAnade, type Vista } from './logica';

/** El catálogo del ejemplo con los predefinidos que le faltan, como al importarlo. */
const catalogo = (): Ejercicio[] => completarPredefinidos(datosDelEjemplo().ejercicios, 0);
const de = (lista: readonly Ejercicio[], id: string): Ejercicio => lista.find((e) => e.id === id)!;

/**
 * El ejemplo no trae familias: aquí el peso muerto rumano y el remo cuelgan del
 * peso muerto, y el rumano saca sus % del RM de ese (contrato 4.2).
 */
function conFamilia(): Ejercicio[] {
  const lista = catalogo();
  Object.assign(de(lista, 'pre:peso-muerto-rumano'), { base_id: 'pre:peso-muerto', rm_de_id: 'pre:peso-muerto' });
  de(lista, 'pre:remo-sentado').base_id = 'pre:peso-muerto';
  return lista;
}

const VISTA: Vista = { filtro: 'todos', busqueda: '', abiertas: new Set(), marcados: [] };
const ver = (ejercicios: readonly Ejercicio[], vista: Partial<Vista> = {}) =>
  gruposDeLista(ejercicios, { ...VISTA, ...vista }).map((g) => [g.seccion, g.total, g.filas.map((f) => (f.esVariante ? `  ${f.ejercicio.nombre}` : f.ejercicio.nombre))]);

describe('lista de ejercicios: grupos y orden', () => {
  it('las cinco secciones, en orden y con su número; gimnasio por rol y lo demás por tipo, a igualdad por nombre', () => {
    expect(ver(catalogo())).toEqual([
      ['gym', 7, ['Peso muerto', 'Press banca', 'Sentadilla a 90°', 'Dominadas', 'Peso muerto rumano', 'Remo sentado', 'Saltos al cajón']],
      ['carrera', 1, ['Series y rodajes']],
      ['horiz', 4, ['Salto de longitud', 'Triple salto', 'Pies juntos', 'Multisaltos']],
      ['vert', 4, ['Altura con carrera corta', 'Salto de altura', 'Pértiga', 'Pértiga con carrera corta']],
      ['lanz', 5, ['Balón medicinal (atrás)', 'Disco', 'Jabalina', 'Lanzamiento de peso', 'Martillo']],
    ]);
  });

  it('no depende del orden en que los devuelve la base de datos', () => {
    expect(ver([...catalogo()].reverse())).toEqual(ver(catalogo()));
  });

  it('el filtro deja una sola sección', () => {
    expect(ver(catalogo(), { filtro: 'carrera' })).toEqual([['carrera', 1, ['Series y rodajes']]]);
    expect(ver(catalogo(), { filtro: 'gym' }).map(([seccion]) => seccion)).toEqual(['gym']);
  });

  it('los archivados no salen ni cuentan', () => {
    const lista = catalogo();
    de(lista, 'pre:press-banca').archivado = true;
    expect(ver(lista, { filtro: 'gym' })[0]!.slice(0, 2)).toEqual(['gym', 6]);
    expect(ver(lista, { busqueda: 'press' })).toEqual([]);
  });
});

describe('lista de ejercicios: familias de gimnasio', () => {
  it('cerrada enseña el principal y cuántas variantes tiene; el grupo las cuenta a todas', () => {
    const [gym] = gruposDeLista(conFamilia(), { ...VISTA, filtro: 'gym' });
    expect(gym!.total).toBe(7);
    expect(gym!.filas.map((f) => f.ejercicio.nombre)).toEqual(['Peso muerto', 'Press banca', 'Sentadilla a 90°', 'Dominadas', 'Saltos al cajón']);
    expect(gym!.filas[0]!.familia).toEqual({ variantes: 2, marcadas: 0, abierta: false });
    expect(gym!.filas[1]!.familia).toBeNull(); // sin variantes no hay nada que desplegar
  });

  it('cerrada, dice si alguna variante está marcada', () => {
    const [gym] = gruposDeLista(conFamilia(), { ...VISTA, filtro: 'gym', marcados: ['pre:remo-sentado', 'pre:press-banca'] });
    expect(gym!.filas[0]!.familia).toEqual({ variantes: 2, marcadas: 1, abierta: false });
  });

  it('abierta, las variantes salen debajo de su principal', () => {
    expect(ver(conFamilia(), { filtro: 'gym', abiertas: new Set(['pre:peso-muerto']) })).toEqual([
      ['gym', 7, ['Peso muerto', '  Peso muerto rumano', '  Remo sentado', 'Press banca', 'Sentadilla a 90°', 'Dominadas', 'Saltos al cajón']],
    ]);
  });

  it('fuera de gimnasio no se pliegan: la variante se ve siempre', () => {
    const lista = catalogo();
    de(lista, 'pre:pertiga-carrera-corta').base_id = 'pre:pertiga';
    const [vert] = gruposDeLista(lista, { ...VISTA, filtro: 'vert' });
    expect(vert!.filas.map((f) => [f.ejercicio.nombre, f.esVariante, f.familia])).toContainEqual(['Pértiga con carrera corta', true, null]);
  });

  it('si el principal está archivado, sus variantes salen sueltas', () => {
    const lista = conFamilia();
    de(lista, 'pre:peso-muerto').archivado = true;
    expect(ver(lista, { filtro: 'gym' })).toEqual([['gym', 6, ['Press banca', 'Sentadilla a 90°', 'Dominadas', 'Peso muerto rumano', 'Remo sentado', 'Saltos al cajón']]]);
  });
});

describe('lista de ejercicios: buscar', () => {
  it('encuentra una variante aunque su familia esté cerrada', () => {
    expect(ver(conFamilia(), { busqueda: 'rumano' })).toEqual([['gym', 1, ['Peso muerto rumano']]]);
  });

  it('si el principal también coincide, la variante sale debajo y no hay nada que desplegar', () => {
    const [gym] = gruposDeLista(conFamilia(), { ...VISTA, busqueda: 'peso muerto' });
    expect(gym!.filas.map((f) => [f.ejercicio.nombre, f.esVariante, f.familia])).toEqual([
      ['Peso muerto', false, null],
      ['Peso muerto rumano', true, null],
    ]);
  });

  it('sin mayúsculas ni acentos, por partes de palabra y en cualquier orden', () => {
    expect(ver(catalogo(), { busqueda: 'PERTIGA' })).toEqual([['vert', 2, ['Pértiga', 'Pértiga con carrera corta']]]);
    expect(ver(catalogo(), { busqueda: 'banca pre' })).toEqual([['gym', 1, ['Press banca']]]);
  });

  it('busca dentro del filtro; sin letras no busca', () => {
    expect(ver(catalogo(), { busqueda: 'salto', filtro: 'gym' })).toEqual([['gym', 1, ['Saltos al cajón']]]);
    expect(ver(catalogo(), { busqueda: 'zancadas' })).toEqual([]);
    expect(ver(catalogo(), { busqueda: ' ¿? ' })).toEqual(ver(catalogo()));
  });
});

describe('línea de datos de cada ejercicio', () => {
  // Intl separa número y unidad con un espacio especial: aquí se compara como espacio normal.
  const linea = (lista: readonly Ejercicio[], id: string) => datosDeEjercicio(de(lista, id), (x) => de(lista, x)?.nombre).replace(/\s/g, ' ');

  it('gimnasio: rol y modalidad, y de qué ejercicio sale el % si no es del suyo', () => {
    const lista = conFamilia();
    expect(linea(lista, 'pre:sentadilla')).toBe('Principal · peso libre');
    expect(linea(lista, 'pre:saltos-cajon')).toBe('Transición · calistenia');
    expect(linea(lista, 'pre:peso-muerto-rumano')).toBe('Complementario · peso libre · % de Peso muerto');
  });

  it('carrera, saltos y lanzamientos', () => {
    const lista = catalogo();
    expect(linea(lista, 'pre:series-rodajes')).toBe('Bloques por distancia, tiempos y recuperaciones');
    expect(linea(lista, 'pre:salto-longitud')).toBe('Salto con carrera · 12 apoyos');
    expect(linea(lista, 'pre:pies-juntos')).toBe('Salto sin carrera');
    expect(linea(lista, 'pre:multisaltos')).toBe('Multisalto · 5 saltos');
    expect(linea(lista, 'pre:pertiga')).toBe('Pértiga · 14 apoyos');
    expect(linea(lista, 'pre:lanz-peso')).toBe('Pesos: 4 kg · 5 kg · 6 kg · 7,26 kg');
    expect(linea(lista, 'pre:jabalina')).toBe('Pesos: 600 g · 700 g · 800 g');
  });

  it('de momento solo se añaden los de gimnasio', () => {
    expect(catalogo().filter(seAnade)).toHaveLength(7);
    expect(seAnade(de(catalogo(), 'pre:salto-longitud'))).toBe(false);
  });
});
