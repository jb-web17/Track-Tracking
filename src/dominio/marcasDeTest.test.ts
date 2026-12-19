// Los tests que crean su marca al guardar (4.6). ejemplo_v1.json no trae día de
// test: se marcan como test la primera sentadilla del 1 dic (5 × 95) y el primer
// 60 m del 30 nov (7,42 s).
import { datosDeDemo, datosDelEjemplo } from './ayuda-pruebas';
import { alternarTest, ejerciciosGym } from './gimnasio';
import { alternarTestCarrera, cambiarCalzado, seriesCarrera } from './carrera';
import { aplicarEdicion } from './edicion';
import { eleccionesDePartida, marcasDeTests, seEstima, testsSinMarca } from './marcasDeTest';
import type { Sesion } from './tipos';

const S1 = 'ser_c2216b02-fc24-1d0b-c9d4-88b1cfbf3360';
const AHORA = new Date(2026, 11, 1, 20, 0).getTime();
const REFS = () => datosDelEjemplo().referencias;

const conTest = (): Sesion => alternarTest(structuredClone(datosDelEjemplo().sesiones.find((s) => s.fecha === '2026-12-01')!), S1);

describe('tests sin marca', () => {
  it('la serie de test hecha que aún no tiene su marca', () => {
    expect(testsSinMarca(conTest(), REFS())).toEqual([{ seccion: 'gym', serie_id: S1, ejercicio_id: 'pre:sentadilla', nombre: 'Sentadilla', reps: 5, kg: 95 }]);
  });

  it('si ya la tiene, no se vuelve a proponer (demo: el test de 125 kg del 9 dic)', () => {
    const d = datosDeDemo();
    expect(testsSinMarca(d.sesiones.find((s) => s.fecha === '2026-12-09')!, d.referencias)).toEqual([]);
  });

  it('un test que se quedó pendiente no cuenta', () => {
    const s = conTest();
    Object.assign(ejerciciosGym(s)[0]!.series[0]!, { estado: 'pendiente', reps: null, kg: null });
    expect(testsSinMarca(s, REFS())).toEqual([]);
  });
});

describe('la marca que crea cada test', () => {
  it('con la estimada marcada de partida: Epley de 5 × 95 = 110,75 kg', () => {
    const elecciones = eleccionesDePartida(testsSinMarca(conTest(), REFS()));
    expect(elecciones).toEqual({ [S1]: 'epley' });
    expect(marcasDeTests(conTest(), REFS(), elecciones, AHORA, () => 'ref_nueva')).toEqual([
      {
        id: 'ref_nueva',
        creado_en: AHORA,
        actualizado_en: AHORA,
        seccion: 'gym',
        clave: 'pre:sentadilla',
        valor: 110.75,
        metodo: 'epley',
        reps_test: 5,
        serie_id: S1,
        origen: 'test',
        fecha: '2026-12-01',
        nota: null,
      },
    ]);
  });

  it('con la real, los kg levantados; con «No guardar», ninguna', () => {
    expect(marcasDeTests(conTest(), REFS(), { [S1]: 'real' }, AHORA)[0]).toMatchObject({ valor: 95, metodo: 'real', reps_test: 5 });
    expect(marcasDeTests(conTest(), REFS(), { [S1]: null }, AHORA)).toEqual([]);
    expect(marcasDeTests(conTest(), REFS(), {}, AHORA)).toEqual([]);
  });

  it('con 1 repetición no se estima: la marca son los kg', () => {
    const s = conTest();
    Object.assign(ejerciciosGym(s)[0]!.series[0]!, { reps: 1, kg: 122.5 });
    const tests = testsSinMarca(s, REFS());
    expect(tests.map(seEstima)).toEqual([false]);
    expect(eleccionesDePartida(tests)).toEqual({ [S1]: 'real' });
    expect(marcasDeTests(s, REFS(), { [S1]: 'epley' }, AHORA)[0]).toMatchObject({ valor: 122.5, metodo: 'real', reps_test: 1 });
  });

  it('la marca es del ejercicio, aunque sus % salgan del RM de otro (7, regla 7)', () => {
    const s = conTest();
    ejerciciosGym(s)[0]!.rm_de_id = 'pre:peso-muerto';
    expect(marcasDeTests(s, REFS(), { [S1]: 'real' }, AHORA)[0]!.clave).toBe('pre:sentadilla');
  });
});

describe('los tests de carrera', () => {
  /** El entreno del 30 nov con su primer 60 m (7,42 s) marcado como test. */
  const entreno = () => {
    const datos = datosDelEjemplo();
    const sesion = datos.sesiones.find((s) => s.fecha === '2026-11-30')!;
    const id = seriesCarrera(sesion)[0]!.id;
    return { datos, id, sesion: alternarTestCarrera(sesion, id) };
  };

  it('propone el tiempo, sin nada que estimar', () => {
    const { datos, id, sesion } = entreno();
    const tests = testsSinMarca(sesion, datos.referencias);
    expect(tests).toEqual([{ seccion: 'carrera', serie_id: id, clave: '60|1', distancia_m: 60, clavos: true, tiempo_cs: 742 }]);
    expect(eleccionesDePartida(tests)).toEqual({ [id]: 'real' });
  });

  it('al guardar crea la marca 60|1 de 7,42 s, y si luego pasa a zapatillas la marca la sigue', () => {
    const { datos, id, sesion } = entreno();
    const r = aplicarEdicion(datos, sesion, AHORA, { [id]: 'real' }, () => 'ref_nueva');
    if (!r.ok) throw new Error(r.error);
    const marca = (d: typeof datos) => d.referencias.find((x) => x.id === 'ref_nueva');
    expect(marca(r.datos)).toMatchObject({ seccion: 'carrera', clave: '60|1', valor: 742, metodo: 'real', reps_test: null, serie_id: id, origen: 'test', fecha: '2026-11-30' });

    const otra = aplicarEdicion(r.datos, cambiarCalzado(r.sesion!, id, false), AHORA);
    if (!otra.ok) throw new Error(otra.error);
    expect(marca(otra.datos)).toMatchObject({ clave: '60|0', valor: 742, serie_id: id });
  });
});
