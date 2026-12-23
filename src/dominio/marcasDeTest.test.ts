// Los tests que crean su marca al guardar (4.6). ejemplo_v1.json no trae día de
// test: se marcan como test la sentadilla del 1 dic (5 × 95, 95, 92,5, 92,5 y 90)
// y el primer 60 m del 30 nov (7,42 s).
import { datosDeDemo, datosDelEjemplo, ponerTest } from './ayuda-pruebas';
import { ejerciciosGym } from './gimnasio';
import { alternarTestCarrera, cambiarCalzado, seriesCarrera } from './carrera';
import { aplicarEdicion } from './edicion';
import { eleccionesDePartida, marcarSeriesDeTest, marcasDeTests, testsSinMarca, type TestGym } from './marcasDeTest';
import { alternarTestSalto, cambiarComoSeSalta, dejarIntento, ejerciciosHoriz } from './horizontales';
import { camposDeTest, testDeUnaSerie } from './referencias';
import type { Datos, MetodoRM, Referencia, SerieGym, Sesion } from './tipos';

const AHORA = new Date(2026, 11, 1, 20, 0).getTime();
const SENTADILLA = 'pre:sentadilla';

/** El entreno del 1 dic, con la sentadilla en test y la serie `elegida` marcada para el estimado (`null`: ninguna). */
function entreno(elegida: number | null = 0, cambios: Partial<SerieGym>[] = []) {
  const datos = datosDelEjemplo();
  const sesion = datos.sesiones.find((s) => s.fecha === '2026-12-01')!;
  const ej = ejerciciosGym(sesion)[0]!;
  const ids = ej.series.map((s) => s.id);
  ponerTest(sesion, ids[elegida ?? 0]!).es_test = elegida !== null;
  cambios.forEach((c, i) => Object.assign(ej.series[i]!, c));
  return { datos, sesion, ej, ids };
}

/** El test de sentadilla que sale de ese entreno. */
const testDe = ({ sesion, datos }: { sesion: Sesion; datos: Datos }) => testsSinMarca(sesion, datos)[0] as TestGym;

describe('tests de gimnasio sin marca: uno por ejercicio', () => {
  it('trae todas sus series hechas y lo que se guarda si no se toca nada', () => {
    const e = entreno();
    const test = testDe(e);
    expect(testsSinMarca(e.sesion, e.datos)).toHaveLength(1);
    expect(test).toMatchObject({ seccion: 'gym', id: SENTADILLA, nombre: 'Sentadilla', soloReal: false, partida: { metodo: 'epley', serie_id: e.ids[0] } });
    expect(test.series.map((s) => [s.reps, s.kg, s.rir, s.es_test])).toEqual([[5, 95, null, true], [5, 95, null, false], [5, 92.5, null, false], [5, 92.5, null, false], [5, 90, null, false]]);
  });

  it('sin ninguna elegida, el estimado sale de la más pesada; si empatan, de la de más repeticiones, la que tiene RIR o la última', () => {
    const partida = (...cambios: Partial<SerieGym>[]) => {
      const e = entreno(null, cambios);
      return e.ids.indexOf(testDe(e).partida.serie_id);
    };
    expect(partida()).toBe(1); // 5 × 95 las dos primeras: la última de ellas
    expect(partida({ rir: 2 })).toBe(0);
    expect(partida({ reps: 6 }, { rir: 2 })).toBe(0);
    expect(partida({}, {}, { kg: 97.5, reps: 1 })).toBe(2);
  });

  it('no es un test si el ejercicio o el día no lo son, aunque haya RIR apuntados', () => {
    const e = entreno(0, [{ rir: 1 }]);
    e.sesion.es_dia_test = false;
    expect(testsSinMarca(e.sesion, e.datos)).toEqual([]);
    e.sesion.es_dia_test = true;
    e.ej.es_test = false;
    e.ej.series[0]!.es_test = false;
    expect(testsSinMarca(e.sesion, e.datos)).toEqual([]);
  });

  it('si ya tiene su marca, no se vuelve a proponer, tampoco al quitar su serie (demo: el test de 125 kg del 9 dic)', () => {
    const d = datosDeDemo();
    const del9 = structuredClone(d.sesiones.find((s) => s.fecha === '2026-12-09')!);
    expect(testsSinMarca(del9, d)).toEqual([]);
    ejerciciosGym(del9)[0]!.series.shift();
    expect(testsSinMarca(del9, d)).toEqual([]);
  });

  it('una serie sin hacer no cuenta; sin ninguna hecha con kg, no hay test', () => {
    const sinHacer = { estado: 'pendiente', reps: null, kg: null } as const;
    const e = entreno(0, [sinHacer]);
    expect(testDe(e).series).toHaveLength(4);
    expect(testDe(e).partida.serie_id).toBe(e.ids[1]);
    const nada = entreno(0, [sinHacer, sinHacer, sinHacer, { kg: 0 }, { kg: 0 }]);
    expect(testsSinMarca(nada.sesion, nada.datos)).toEqual([]);
  });

  it('el mismo ejercicio dos veces es un solo test', () => {
    const e = entreno();
    const gym = e.sesion.secciones.find((s) => s.tipo === 'gym')!;
    if (gym.tipo !== 'gym') throw new Error('se esperaba gimnasio');
    const otra = structuredClone(gym.ejercicios[0]!);
    Object.assign(otra, { es_test: false, series: [{ ...otra.series[0]!, id: 'ser_otra', reps: 1, kg: 110, es_test: false }] });
    gym.ejercicios.push(otra);
    expect(testsSinMarca(e.sesion, e.datos)).toHaveLength(1);
    const [marca] = marcasDeTests(e.sesion, e.datos, eleccionesDePartida(testsSinMarca(e.sesion, e.datos)), AHORA);
    expect(marca).toMatchObject({ valor: 110.75, serie_id: e.ids[0], test_gym: { real: { kg: 110, reps: 1 }, estimado: { kg: 95, reps: 5 } } });
    // Al guardar, el interruptor queda encendido en los dos y solo una serie lleva el test.
    const guardada = ejerciciosGym(marcarSeriesDeTest(e.sesion, new Set([marca!.serie_id]))).filter((x) => x.ejercicio_id === SENTADILLA);
    expect(guardada.map((x) => [x.es_test, x.series.filter((s) => s.es_test).map((s) => s.id)])).toEqual([[true, [e.ids[0]]], [true, []]]);
  });

  it('en calistenia, solo el RM real: +20 kg × 5 no se estima', () => {
    const e = entreno(0, [{ kg: 20, rir: 1 }, { kg: 15 }, { kg: 15 }, { kg: 15 }, { kg: 15 }]);
    Object.assign(e.ej, { ejercicio_id: 'pre:dominadas', rm_de_id: 'pre:dominadas', nombre: 'Dominadas' });
    expect(testDe(e)).toMatchObject({ soloReal: true, partida: { metodo: 'real' } });
    for (const metodo of ['real', 'epley', 'epley_rir'] as const) {
      const [marca] = marcasDeTests(e.sesion, e.datos, { 'pre:dominadas': { metodo, serie_id: e.ids[0]! } }, AHORA);
      expect(marca).toMatchObject({ valor: 20, metodo: 'real', test_gym: { real: { kg: 20, reps: 5 }, estimado: null } });
    }
  });
});

describe('la marca que crea cada test', () => {
  const marcaCon = (e: ReturnType<typeof entreno>, metodo: MetodoRM, serie = 0) => marcasDeTests(e.sesion, e.datos, { [SENTADILLA]: { metodo, serie_id: e.ids[serie]! } }, AHORA, () => 'ref_nueva');

  it('de partida, el estimado: Epley de 5 × 95 = 110,75 kg', () => {
    const { sesion, datos, ids } = entreno();
    const elecciones = eleccionesDePartida(testsSinMarca(sesion, datos));
    expect(elecciones).toEqual({ [SENTADILLA]: { metodo: 'epley', serie_id: ids[0] } });
    expect(marcasDeTests(sesion, datos, elecciones, AHORA, () => 'ref_nueva')).toEqual([
      {
        id: 'ref_nueva',
        creado_en: AHORA,
        actualizado_en: AHORA,
        seccion: 'gym',
        clave: 'pre:sentadilla',
        valor: 110.75,
        metodo: 'epley',
        reps_test: 5,
        serie_id: ids[0],
        origen: 'test',
        fecha: '2026-12-01',
        nota: null,
        test_gym: { real: { kg: 95, reps: 5 }, estimado: { kg: 95, reps: 5, rir: null } },
        elecciones: [{ metodo: 'epley', desde_ms: null }],
      },
    ]);
  });

  it('3 × 110 kg con RIR 1: 110, 121 y 124,75 kg', () => {
    const e = entreno(0, [{ reps: 3, kg: 110, rir: 1 }]);
    expect(testDe(e).partida.metodo).toBe('epley_rir');
    expect((['real', 'epley', 'epley_rir'] as const).map((m) => marcaCon(e, m)[0]!.valor)).toEqual([110, 121, 124.75]);
  });

  it('el RM real es el de la serie más pesada, aunque el estimado salga de otra', () => {
    const [marca] = marcaCon(entreno(), 'real', 4); // la última, 5 × 90
    expect(marca).toMatchObject({ valor: 95, metodo: 'real', reps_test: 5, test_gym: { real: { kg: 95, reps: 5 }, estimado: { kg: 90, reps: 5, rir: null } } });
  });

  it('con «No guardar», ninguna', () => {
    const { sesion, datos } = entreno();
    expect(marcasDeTests(sesion, datos, { [SENTADILLA]: null }, AHORA)).toEqual([]);
    expect(marcasDeTests(sesion, datos, {}, AHORA)).toEqual([]);
  });

  it('con 1 repetición no se estima: la marca son los kg. Con RIR 2, sí', () => {
    const e = entreno(0, [{ reps: 1, kg: 122.5 }]);
    expect(testDe(e).partida.metodo).toBe('real');
    expect(marcaCon(e, 'epley')[0]).toMatchObject({ valor: 122.5, metodo: 'real', reps_test: 1 });
    expect(marcaCon(entreno(0, [{ reps: 1, kg: 100, rir: 2 }]), 'epley_rir')[0]!.valor).toBe(110);
  });

  it('la marca es del ejercicio, aunque sus % salgan del RM de otro (7, regla 7)', () => {
    const e = entreno();
    e.ej.rm_de_id = 'pre:peso-muerto';
    expect(marcaCon(e, 'real')[0]!.clave).toBe('pre:sentadilla');
  });
});

describe('qué RM sale elegido: lo último que se eligió en ese ejercicio', () => {
  type Previa = [test: [kg: number, reps: number, rir: number | null], ...elecciones: [MetodoRM, number | null][]];

  /** Con qué RM sale un test de 3 × 110 con ese RIR, si antes hubo esas marcas (una por mes, en orden). */
  function deParte(rir: number | null, ...previas: Previa[]): MetodoRM {
    const e = entreno(0, [{ reps: 3, kg: 110, rir }]);
    const base = e.datos.referencias.find((r) => r.clave === SENTADILLA)!; // 1 × 120, real
    const marcas = previas.map(([[kg, reps, r], ...elecciones], i): Referencia => ({
      ...base, id: `ref_${i}`, fecha: `2026-0${i + 1}-15`, creado_en: i * 1000,
      ...camposDeTest(testDeUnaSerie({ kg, reps, rir: r }), elecciones.map(([metodo, desde_ms]) => ({ metodo, desde_ms }))),
    }));
    e.datos.referencias.push(...marcas);
    return testDe(e).partida.metodo;
  }

  it('la primera vez, el estimado: con RIR si lo hay. Un test de 1 × 120 sin RIR no cuenta, porque no había qué elegir', () => {
    expect([deParte(1), deParte(0), deParte(null)]).toEqual(['epley_rir', 'epley_rir', 'epley']);
  });

  it('si fue el real, el real; si luego se volvió al estimado, el estimado', () => {
    expect(deParte(1, [[105, 5, null], ['real', null]])).toBe('real');
    expect(deParte(1, [[105, 5, null], ['real', null]], [[107.5, 5, null], ['epley', null]])).toBe('epley_rir');
    // Un 1 × 120 posterior no cambia lo que se eligió antes.
    expect(deParte(1, [[105, 5, null], ['real', null]], [[120, 1, null], ['real', null]])).toBe('real');
  });

  it('cuenta cuándo se eligió, no de qué fecha es el test', () => {
    expect(deParte(1, [[105, 5, null], ['epley', null], ['real', 9000]], [[107.5, 5, null], ['epley', null]])).toBe('real');
  });

  it('«sin RIR» solo se recuerda si también se podía elegir «con RIR»', () => {
    expect(deParte(1, [[105, 5, null], ['epley', null]])).toBe('epley_rir');
    expect(deParte(1, [[105, 5, 2], ['epley', null]])).toBe('epley');
    expect(deParte(null, [[105, 5, 2], ['epley_rir', null]])).toBe('epley');
    expect(deParte(1, [[105, 5, 2], ['epley', null]], [[107.5, 5, null], ['epley', null]])).toBe('epley');
  });
});

describe('al guardar, el test lo lleva solo la serie de la marca (4.5)', () => {
  const marcadas = (s: Sesion) => ejerciciosGym(s).flatMap((e) => e.series.flatMap((x) => (x.es_test ? [x.id] : [])));

  it('con dos marcadas, se queda la de la marca; sin marca, la que la daría', () => {
    const { sesion, ids } = entreno();
    ponerTest(sesion, ids[4]!);
    expect(marcadas(marcarSeriesDeTest(sesion, new Set([ids[4]!])))).toEqual([ids[4]]);
    expect(marcadas(marcarSeriesDeTest(sesion, new Set()))).toEqual([ids[0]]);
  });

  it('si el día deja de ser de test, el interruptor y el RIR se quedan, pero ninguna serie es un test', () => {
    const { sesion, ids } = entreno(0, [{ rir: 1 }]);
    const s = marcarSeriesDeTest({ ...sesion, es_dia_test: false }, new Set([ids[0]!]));
    expect(marcadas(s)).toEqual([]);
    expect(ejerciciosGym(s).map((e) => e.es_test)).toEqual([true, false]);
    expect(ejerciciosGym(s)[0]!.series[0]!.rir).toBe(1);
  });
});

describe('los tests de carrera', () => {
  /** El entreno del 30 nov con su primer 60 m (7,42 s) marcado como test. */
  const conTest = () => {
    const datos = datosDelEjemplo();
    const sesion = datos.sesiones.find((s) => s.fecha === '2026-11-30')!;
    const id = seriesCarrera(sesion)[0]!.id;
    return { datos, id, sesion: alternarTestCarrera(sesion, id) };
  };

  it('propone el tiempo, sin nada que estimar', () => {
    const { datos, id, sesion } = conTest();
    const tests = testsSinMarca(sesion, datos);
    expect(tests).toEqual([{ seccion: 'carrera', id, clave: '60|1', valor: 742 }]);
    expect(eleccionesDePartida(tests)).toEqual({ [id]: { metodo: 'real', serie_id: id } });
  });

  it('al guardar crea la marca 60|1 de 7,42 s, y si luego pasa a zapatillas la marca la sigue', () => {
    const { datos, id, sesion } = conTest();
    const r = aplicarEdicion(datos, sesion, AHORA, eleccionesDePartida(testsSinMarca(sesion, datos)), () => 'ref_nueva');
    if (!r.ok) throw new Error(r.error);
    const marca = (d: typeof datos) => d.referencias.find((x) => x.id === 'ref_nueva');
    expect(marca(r.datos)).toMatchObject({ seccion: 'carrera', clave: '60|1', valor: 742, metodo: 'real', reps_test: null, serie_id: id, origen: 'test', fecha: '2026-11-30' });

    const otra = aplicarEdicion(r.datos, cambiarCalzado(r.sesion!, id, false), AHORA);
    if (!otra.ok) throw new Error(otra.error);
    expect(marca(otra.datos)).toMatchObject({ clave: '60|0', valor: 742, serie_id: id });
  });

  it('con vallas no se propone', () => {
    const { datos, id, sesion } = conTest();
    Object.assign(seriesCarrera(sesion).find((s) => s.id === id)!, { vallas: { n: 5, altura_mm: 914, separacion_cm: 914 } });
    expect(testsSinMarca(sesion, datos)).toEqual([]);
  });
});

describe('tests de saltos horizontales: el 6,52 m del 1 dic', () => {
  const conTest = () => {
    const datos = datosDelEjemplo();
    const sesion = datos.sesiones.find((s) => s.fecha === '2026-12-01')!;
    const id = ejerciciosHoriz(sesion)[0]!.series[0]!.id;
    return { datos, id, sesion: alternarTestSalto(sesion, id) };
  };

  it('propone la distancia, sin nada que estimar', () => {
    const { datos, id, sesion } = conTest();
    const tests = testsSinMarca(sesion, datos);
    expect(tests).toEqual([{ seccion: 'horiz', id, clave: 'pre:salto-longitud|12|1', valor: 652 }]);
    expect(eleccionesDePartida(tests)).toEqual({ [id]: { metodo: 'real', serie_id: id } });
  });

  it('la marca sigue a su intento: cambia de clave con los apoyos y, si pasa a nulo, se queda suelta', () => {
    const { datos, id, sesion } = conTest();
    const bien = (r: ReturnType<typeof aplicarEdicion>) => {
      if (!r.ok) throw new Error(r.error);
      return { sesion: r.sesion!, datos: r.datos, marca: r.datos.referencias.find((x) => x.id === 'ref_nueva') };
    };
    const a = bien(aplicarEdicion(datos, sesion, AHORA, eleccionesDePartida(testsSinMarca(sesion, datos)), () => 'ref_nueva'));
    expect(a.marca).toMatchObject({ seccion: 'horiz', clave: 'pre:salto-longitud|12|1', valor: 652, metodo: 'real', reps_test: null, serie_id: id, origen: 'test', fecha: '2026-12-01' });
    const b = bien(aplicarEdicion(a.datos, cambiarComoSeSalta(a.sesion, id, { apoyos: 14 }), AHORA));
    expect(b.marca).toMatchObject({ clave: 'pre:salto-longitud|14|1', serie_id: id });
    const c = bien(aplicarEdicion(b.datos, dejarIntento(b.sesion, id, 'nulo'), AHORA));
    expect(c.marca).toMatchObject({ clave: 'pre:salto-longitud|14|1', valor: 652, serie_id: null });
  });
});
