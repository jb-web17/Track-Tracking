import { datosDelEjemplo } from '../../dominio/ayuda-pruebas';
import { completarPredefinidos } from '../../dominio/catalogo';
import { BLOQUE_DE_GYM } from '../../dominio/catalogoGimnasio';
import type { Ejercicio } from '../../dominio/tipos';
import { datosDeEjercicio, gruposDeLista, seAnade, seMarca, type Vista } from './logica';

/** El catálogo del ejemplo con los predefinidos que le faltan, como al importarlo. */
const catalogo = (): Ejercicio[] => completarPredefinidos(datosDelEjemplo().ejercicios, 0);
const de = (lista: readonly Ejercicio[], id: string): Ejercicio => lista.find((e) => e.id === id)!;

const VISTA: Vista = { filtro: 'todos', busqueda: '', abiertas: new Set(), marcados: [] };
const ver = (ejercicios: readonly Ejercicio[], vista: Partial<Vista> = {}) =>
  gruposDeLista(ejercicios, { ...VISTA, ...vista }).map((g) => [g.seccion, g.total, g.filas.map((f) => (f.esVariante ? `  ${f.ejercicio.nombre}` : f.ejercicio.nombre))]);

/** Los nombres que se ven en gimnasio. */
const deGym = (lista: readonly Ejercicio[], vista: Partial<Vista> = {}) => ver(lista, { filtro: 'gym', ...vista })[0]![2] as string[];

describe('lista de ejercicios: grupos y orden', () => {
  it('gimnasio: las 49 bases, en el orden del anexo A', () => {
    const [gym] = gruposDeLista(catalogo(), { ...VISTA, filtro: 'gym' });
    expect([gym!.total, gym!.filas.length]).toEqual([107, 49]);
    const nombres = gym!.filas.map((f) => f.ejercicio.nombre);
    expect(nombres.slice(0, 4)).toEqual(['Sentadilla a 90°', 'Peso muerto', 'Hip thrust', 'Curl femoral tumbado']);
    expect(nombres.at(-1)).toBe('Lanzamiento en banco hacia arriba, de pecho');
  });

  it('gimnasio: los propios, detrás de los predefinidos y por nombre; en su familia, detrás de las variantes', () => {
    const lista = catalogo();
    const mio = (id: string, nombre: string, base_id: string | null = null) => lista.push({ ...de(lista, 'pre:sentadilla'), id, nombre, base_id, predefinido: false });
    mio('usr:z', 'Yugo');
    mio('usr:a', 'Arrastre');
    mio('usr:s', 'Abierta', 'pre:hip-thrust');
    const filas = deGym(lista, { abiertas: new Set(['pre:hip-thrust']) });
    expect(filas.slice(-2)).toEqual(['Arrastre', 'Yugo']);
    expect(filas.slice(2, 6)).toEqual(['Hip thrust', '  Hip thrust a una pierna', '  Puente de glúteo', '  Abierta']);
  });

  it('las demás secciones, en orden y con su número; por tipo y, a igualdad, por nombre', () => {
    expect(ver(catalogo()).slice(1)).toEqual([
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
    expect(ver(lista, { filtro: 'gym' })[0]![1]).toBe(106);
    expect(ver(lista, { busqueda: 'press banca' })).toEqual([['gym', 1, ['Press banca agarre estrecho']]]);
  });
});

describe('lista de ejercicios: «Saltos», desde Inicio', () => {
  it('salen los horizontales y los verticales, y nada más', () => {
    expect(gruposDeLista(catalogo(), { ...VISTA, filtro: 'saltos' }).map((g) => g.seccion)).toEqual(['horiz', 'vert']);
  });
});

describe('lista de ejercicios: rótulos de gimnasio', () => {
  const rotulos = (lista: readonly Ejercicio[], vista: Partial<Vista> = {}) =>
    gruposDeLista(lista, { ...VISTA, ...vista }).flatMap((g) => g.filas.flatMap((f) => (f.rotulo ? [[f.rotulo, f.ejercicio.nombre]] : [])));
  const SIETE = [
    ['inferior', 'Sentadilla a 90°'],
    ['olimpicos', 'Cargada (de fuerza, sin bajar a sentadilla)'],
    ['superior', 'Press militar'],
    ['mancuernas', 'Zancada'],
    ['core', 'Flexiones'],
    ['pliometria', 'Saltos al cajón'],
    ['multilanzamientos', 'Pase de pecho a la pared, dos brazos'],
  ];

  it('cada bloque, sobre su primer ejercicio; las demás secciones no llevan', () => {
    expect(rotulos(catalogo())).toEqual(SIETE);
    expect(rotulos(catalogo(), { abiertas: 'todas' })).toEqual(SIETE);
  });

  it('los bloques tienen los ejercicios que dice el anexo A', () => {
    const cuantos = new Map<string, number>();
    for (const bloque of BLOQUE_DE_GYM.values()) cuantos.set(bloque, (cuantos.get(bloque) ?? 0) + 1);
    expect([...cuantos.values()]).toEqual([30, 9, 14, 18, 17, 8, 11]);
  });

  it('«Tuyos», solo si hay alguno suelto: una variante tuya va con su base', () => {
    const lista = catalogo();
    const mio = (id: string, nombre: string, base_id: string | null) => lista.push({ ...de(lista, 'pre:sentadilla'), id, nombre, base_id, predefinido: false });
    mio('usr:v', 'Abierta', 'pre:hip-thrust');
    expect(rotulos(lista)).toEqual(SIETE);
    mio('usr:z', 'Yugo', null);
    mio('usr:a', 'Arrastre', null);
    expect(rotulos(lista)).toEqual([...SIETE, ['tuyos', 'Arrastre']]);
  });

  it('si falta el primero de un bloque, el rótulo pasa al siguiente', () => {
    const lista = catalogo();
    de(lista, 'pre:press-militar').archivado = true;
    expect(rotulos(lista)[2]).toEqual(['superior', 'Push press']);
  });

  it('al buscar no hay rótulos', () => {
    expect(rotulos(catalogo(), { busqueda: 'press' })).toEqual([]);
  });
});

describe('lista de ejercicios: familias de gimnasio', () => {
  const fila = (id: string, vista: Partial<Vista> = {}) =>
    gruposDeLista(catalogo(), { ...VISTA, filtro: 'gym', ...vista })[0]!.filas.find((f) => f.ejercicio.id === id);

  it('cerrada enseña la base y cuántas variantes tiene', () => {
    expect(fila('pre:peso-muerto')!.familia).toEqual({ variantes: 4, marcadas: 0, abierta: false });
    expect(fila('pre:peso-muerto-rumano')).toBeUndefined();
    expect(fila('pre:remo-sentado')!.familia).toBeNull(); // sin variantes no hay nada que desplegar
  });

  it('cerrada, dice si alguna variante está marcada', () => {
    expect(fila('pre:peso-muerto', { marcados: ['pre:buenos-dias', 'pre:press-banca'] })!.familia).toEqual({ variantes: 4, marcadas: 1, abierta: false });
  });

  it('abierta, las variantes salen debajo de su base, en el orden del anexo', () => {
    expect(deGym(catalogo(), { abiertas: new Set(['pre:peso-muerto']) }).slice(1, 7)).toEqual([
      'Peso muerto', '  Peso muerto rumano', '  Peso muerto sumo', '  Peso muerto con barra hexagonal', '  Buenos días', 'Hip thrust',
    ]);
  });

  it('fuera de gimnasio no se pliegan: la variante se ve siempre', () => {
    const lista = catalogo();
    de(lista, 'pre:pertiga-carrera-corta').base_id = 'pre:pertiga';
    const [vert] = gruposDeLista(lista, { ...VISTA, filtro: 'vert' });
    expect(vert!.filas.map((f) => [f.ejercicio.nombre, f.esVariante, f.familia])).toContainEqual(['Pértiga con carrera corta', true, null]);
  });

  it('si la base está archivada, sus variantes salen sueltas, en el mismo sitio', () => {
    const lista = catalogo();
    de(lista, 'pre:press-banca').archivado = true;
    const filas = deGym(lista);
    expect(filas.slice(filas.indexOf('Press militar'), filas.indexOf('Remo sentado') + 1)).toEqual(['Press militar', 'Press inclinado', 'Press banca agarre estrecho', 'Remo sentado']);
  });
});

describe('lista de ejercicios: buscar', () => {
  it('encuentra una variante aunque su familia esté cerrada', () => {
    expect(ver(catalogo(), { busqueda: 'rumano' })).toEqual([['gym', 2, ['Peso muerto rumano', 'Peso muerto rumano a una pierna']]]); // el segundo es de otra familia
  });

  it('si la base también coincide, la variante sale debajo y no hay nada que desplegar', () => {
    const [gym] = gruposDeLista(catalogo(), { ...VISTA, busqueda: 'hip thrust' });
    expect(gym!.filas.map((f) => [f.ejercicio.nombre, f.esVariante, f.familia])).toEqual([
      ['Hip thrust', false, null],
      ['Hip thrust a una pierna', true, null],
    ]);
  });

  it('sin mayúsculas ni acentos, por partes de palabra y en cualquier orden', () => {
    expect(ver(catalogo(), { busqueda: 'PERTIGA' })).toEqual([['vert', 2, ['Pértiga', 'Pértiga con carrera corta']]]);
    expect(ver(catalogo(), { busqueda: 'banca pre' })).toEqual([['gym', 2, ['Press banca', '  Press banca agarre estrecho']]]);
  });

  it('busca dentro del filtro; sin letras no busca', () => {
    expect(ver(catalogo(), { busqueda: 'longitud', filtro: 'gym' })).toEqual([]);
    expect(ver(catalogo(), { busqueda: 'saltos al cajon', filtro: 'gym' })).toEqual([['gym', 2, ['Saltos al cajón', '  Saltos al cajón a una pierna']]]);
    expect(ver(catalogo(), { busqueda: 'comba' })).toEqual([]);
    expect(ver(catalogo(), { busqueda: ' ¿? ' })).toEqual(ver(catalogo()));
  });
});

describe('línea de datos de cada ejercicio', () => {
  // Intl separa número y unidad con un espacio especial: aquí se compara como espacio normal.
  const linea = (lista: readonly Ejercicio[], id: string) => datosDeEjercicio(de(lista, id), lista).replace(/\s/g, ' ');

  it('gimnasio: tipo y modalidad, y de qué ejercicio sale el % si no es del suyo', () => {
    const lista = catalogo();
    expect(linea(lista, 'pre:sentadilla')).toBe('Con carga · peso libre');
    expect(linea(lista, 'pre:saltos-cajon')).toBe('Transición · calistenia');
    expect(linea(lista, 'pre:peso-muerto-rumano')).toBe('Con carga · peso libre · % de Peso muerto');
    expect(linea(lista, 'pre:sentadilla-multipower')).toBe('Con carga · máquina'); // cuelga de la sentadilla, pero va sobre sí misma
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

  it('de momento se añaden todos menos los de lanzamientos', () => {
    expect(catalogo().filter(seAnade)).toHaveLength(116);
    expect(['pre:multisaltos', 'pre:salto-altura', 'pre:disco'].map((id) => seAnade(de(catalogo(), id)))).toEqual([true, true, false]);
  });

  it('los de gimnasio se pueden repetir en el entreno; el de carrera, no', () => {
    expect([false, true].map((enSesion) => seMarca(de(catalogo(), 'pre:sentadilla'), enSesion))).toEqual([true, true]);
    expect([false, true].map((enSesion) => seMarca(de(catalogo(), 'pre:series-rodajes'), enSesion))).toEqual([true, false]);
  });
});
