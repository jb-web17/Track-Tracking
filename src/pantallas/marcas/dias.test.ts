// Lo que dice con palabras el detalle de carrera, saltos y lanzamientos.
import { datosDelEjemplo } from '../../dominio/ayuda-pruebas';
import { ciclosHasta } from '../../dominio/ciclos';
import { detalleDe, periodoDeTemporada, type Cuenta, type FilaDetalle, type Periodo, type Vista } from '../../dominio/detalle';
import { diaADia, mirarPeriodo, type DiaDeMarca } from '../../dominio/diaADia';
import { lineasDeMarcas } from '../../dominio/listaDeMarcas';
import type { TarjetaMarcas } from '../../dominio/marcas';
import type { SeccionId } from '../../dominio/tipos';
import { escribirDia, escribirFilas, escribirMasLargo, escribirMejor, escribirPeriodo, opcionesDeClave } from './dias';

const HOY = '2026-12-27';
const M60: Vista = { seccion: 'carrera', clave: '60|1' };
const DIEZ_KM: Vista = { seccion: 'carrera', clave: '10000|0' };
const LONGITUD: Vista = { seccion: 'horiz', clave: 'pre:salto-longitud|12|1' };
const ALTURA: Vista = { seccion: 'vert', clave: 'pre:salto-altura|9|1' };

const cuenta = (c: Partial<Cuenta>): Cuenta => ({ conMarca: 0, sinMarca: 0, mejor: null, media: null, carrera: null, ...c });
const carrera = (tiempo_cs: number | null, intensidades: number[]) => ({ distancia_m: 0, tiempo_cs, ritmo_s: null, intensidades });
const fila = (f: Partial<FilaDetalle>): FilaDetalle => ({
  tramo: { desde: '2026-11-30', hasta: '2026-12-06', tipo: 'Carga 1', anterior: null },
  cuenta: cuenta({}),
  cifra: { valor: null, anterior: null, diferencia: null, juicio: null },
  test: null,
  tests: 0,
  ...f,
});
/** Intl separa las cifras de su unidad con espacios que no se parten. */
const conEspacios = <T extends object>(x: T): T => JSON.parse(JSON.stringify(x).replace(/[\u00a0\u2009\u202f]/g, ' ')) as T;
const escribir = (f: FilaDetalle, vista: Vista, periodo: Periodo = { tipo: 'ciclo', tramos: [f.tramo] }) => conEspacios(escribirFilas([f], vista, periodo)[0]!);
const test = (clave: string, valor: number) => ({ seccion: 'carrera' as const, clave, valor, mejorEs: 'menor' as const, serieId: 's', conVallas: false });

describe('la tabla', () => {
  it('cada sección, con su cifra y su segunda línea', () => {
    expect(escribir(fila({ cuenta: cuenta({ conMarca: 6, carrera: carrera(12_246, [85]) }), cifra: { valor: 2041, anterior: 2074, diferencia: -33, juicio: 'mejor' } }), M60)).toEqual({
      nombre: 'Carga 1',
      detalle: '6 series · 85 %',
      valor: 'Media 20,41 s',
      deTest: false,
      diferencia: '-0,33 s',
      juicio: 'mejor',
    });
    expect(escribir(fila({ cuenta: cuenta({ conMarca: 1, carrera: carrera(291_000, [85]) }), cifra: { valor: 291, anterior: 296, diferencia: -5, juicio: 'mejor' } }), DIEZ_KM)).toMatchObject({
      detalle: '1 vez · 48:30 · 85 %',
      valor: '4:51 /km',
      diferencia: '-5 s/km',
    });
    expect(escribir(fila({ cuenta: cuenta({ conMarca: 5, sinMarca: 1 }), cifra: { valor: 621, anterior: 612, diferencia: 9, juicio: 'mejor' } }), LONGITUD)).toMatchObject({
      detalle: '5 válidos · 1 nulo',
      valor: 'Media 6,21 m',
      diferencia: '+0,09 m',
    });
    expect(escribir(fila({ cuenta: cuenta({ conMarca: 5, sinMarca: 4 }), cifra: { valor: 185, anterior: 185, diferencia: 0, juicio: 'igual' } }), ALTURA)).toMatchObject({
      detalle: '5 de 9 saltos válidos',
      valor: 'Mejor 1,85 m',
      diferencia: 'Igual',
    });
  });

  it('sin con qué comparar o sin ninguna marca, el hueco vacío', () => {
    expect(escribir(fila({ cuenta: cuenta({ sinMarca: 3 }) }), LONGITUD)).toMatchObject({ detalle: '0 válidos · 3 nulos', valor: '', diferencia: '' });
    expect(escribir(fila({ cuenta: cuenta({ conMarca: 1, sinMarca: 1, carrera: carrera(728, [90, 95]) }), cifra: { valor: 728, anterior: null, diferencia: null, juicio: null } }), M60)).toMatchObject({
      detalle: '2 series · 1 sin tiempo · 90 % y 95 %',
      diferencia: '',
    });
  });

  it('solo con tests, el mejor y cuántos; en Rodajes, el más largo', () => {
    expect(escribir(fila({ test: test('60|1', 722), tests: 2 }), M60)).toMatchObject({ detalle: '2 tests', valor: 'Test · 7,22 s', deTest: true, diferencia: '' });
    expect(escribir(fila({ test: test('10000|0', 281_000), tests: 1 }), 'rodajes')).toMatchObject({ detalle: '1 test · 46:50', valor: 'Test · 10 km' });
  });

  it('un mes por su nombre; dos semanas iguales, con sus días; una sin tipo, por ellos', () => {
    const f = fila({ cuenta: cuenta({ conMarca: 1 }) });
    expect(escribir(f, LONGITUD, { tipo: 'temporada', tramos: [f.tramo] }).nombre).toBe('Noviembre');
    const otra = { ...f.tramo, desde: '2026-12-07', hasta: '2026-12-13' };
    expect(escribir(f, LONGITUD, { tipo: 'ciclo', tramos: [f.tramo, otra] })).toMatchObject({ nombre: 'Carga 1', detalle: '30 nov – 6 dic · 1 válido' });
    expect(escribir(fila({ tramo: { ...f.tramo, tipo: null } }), LONGITUD, { tipo: 'ultimo_mes', tramos: [{ ...f.tramo, tipo: null }] }).nombre).toBe('30 nov – 6 dic');
  });
});

describe('el título de la tabla', () => {
  const d = datosDelEjemplo();
  const con = { ciclos: ciclosHasta(HOY, { ...d, ciclos: [], semanas: ['Carga 1', 'Carga 2', 'Carga 1', 'Carga 2'].map((tipo, i) => ({ ...d.semanas[0]!, id: `s${i}`, ciclo_id: null, tipo, fecha_inicio: ['2026-11-02', '2026-11-09', '2026-11-30', '2026-12-07'][i]! })) }), hoy: HOY, mesInicio: 9 };
  const comparada = [fila({ cifra: { valor: 1, anterior: 2, diferencia: -1, juicio: null } })];
  const ciclo: Periodo = { tipo: 'ciclo', tramos: [fila({}).tramo] };

  it('dice con qué se compara, solo si algo se compara', () => {
    expect(escribirPeriodo({ periodo: ciclo, ciclo: 1 }, comparada, con)).toEqual({ titulo: 'Cada carga, frente a noviembre', vacio: 'Sin datos en diciembre' });
    expect(escribirPeriodo({ periodo: ciclo, ciclo: 1 }, [fila({})], con).titulo).toBe('Cada carga');
    expect(escribirPeriodo({ periodo: periodoDeTemporada(HOY, 9), ciclo: null }, comparada, con)).toEqual({ titulo: 'Cada mes, frente al anterior', vacio: 'Sin datos esta temporada' });
    expect(escribirPeriodo({ periodo: periodoDeTemporada('2025-12-01', 9), ciclo: null }, [], con)).toEqual({ titulo: 'Cada mes', vacio: 'Sin datos en la temporada 2025-26' });
    expect(escribirPeriodo({ periodo: { ...ciclo, tipo: 'ultimo_mes' }, ciclo: null }, [], con)).toEqual({ titulo: 'Cada semana', vacio: 'Sin datos en las últimas cuatro semanas' });
  });
});

describe('el día elegido', () => {
  const SIN = { pertiga: null, agarre: null };
  const dia = (d: Partial<DiaDeMarca>): DiaDeMarca => ({ id: 'x', fecha: '2026-12-16', sesiones: ['s'], semana: 'Carga 3', valor: 729, test: null, cuenta: cuenta({}), series: [], alturas: [], ...d });
  const serie = (valor: number | null, distancia_m: number | null = null) => ({ id: String(valor), valor, distancia_m, enGrafico: valor });
  const texto = (d: DiaDeMarca, vista: Vista) => {
    const { fecha, detalle, series } = conEspacios(escribirDia(d, vista, HOY, 'puños'));
    return [fecha, detalle, series];
  };

  it('60 m: la carga, la intensidad, la media y todos sus tiempos', () => {
    expect(texto(dia({ cuenta: cuenta({ conMarca: 4, carrera: carrera(2916, [95]) }), series: [726, 727, 733, 730].map((v) => serie(v)) }), M60)).toEqual([
      'Miércoles, 16 dic',
      'Carga 3 · 95 % · Media 7,29 s',
      '7,26 · 7,27 · 7,33 · 7,30',
    ]);
  });

  it('con una sola serie no se repite', () => {
    expect(texto(dia({ cuenta: cuenta({ conMarca: 1, carrera: carrera(729, [95]) }), series: [serie(729)] }), M60).slice(1)).toEqual(['Carga 3 · 95 % · 7,29 s', '']);
    expect(texto(dia({ valor: 1070, test: test('100|1', 1070), semana: null, cuenta: cuenta({ conMarca: 1, carrera: carrera(1070, [100]) }), series: [serie(1070)] }), { seccion: 'carrera', clave: '100|1' }).slice(1)).toEqual(['100 % · Test 10,70 s', '']);
  });

  it('largas: el ritmo arriba y el tiempo debajo; en un test, al revés; en Rodajes, con su distancia', () => {
    const c = cuenta({ conMarca: 1, carrera: carrera(291_000, [75]) });
    expect(texto(dia({ valor: 291, cuenta: c, series: [serie(291_000, 10_000)] }), DIEZ_KM).slice(1)).toEqual(['Carga 3 · 75 % · 4:51 /km', '48:30']);
    expect(texto(dia({ valor: 281, test: test('10000|0', 281_000), cuenta: c, series: [serie(281_000, 10_000)] }), DIEZ_KM).slice(1)).toEqual(['Carga 3 · 75 % · Test 46:50', '4:41 /km']);
    expect(texto(dia({ valor: 294, cuenta: c, series: [serie(150_000, 5000), serie(null, 8000)] }), 'rodajes').slice(1)).toEqual(['Carga 3 · 75 % · 4:54 /km', '5 km en 25:00 · 8 km']);
  });

  it('pértiga: los saltos, con cada pértiga y su agarre en puños', () => {
    const d = dia({
      valor: 380,
      cuenta: cuenta({ conMarca: 2, sinMarca: 2 }),
      series: [serie(360), serie(null), serie(380), serie(null)],
      alturas: [
        { altura_cm: 360, pertiga: '4,30 m · 130 lb', agarre: 14, salvados: [true] },
        { altura_cm: 380, pertiga: '4,40 m · 140 lb', agarre: 14.5, salvados: [false, true] },
        { altura_cm: 390, pertiga: '4,40 m · 140 lb', agarre: 14.5, salvados: [false] },
      ],
    });
    expect(conEspacios(escribirDia(d, { seccion: 'vert', clave: 'pre:salto-pertiga|14|1' }, HOY, 'puños'))).toMatchObject({
      series: '',
      porPertiga: [
        { con: '4,30 m · 130 lb · agarre 14 puños', saltos: '3,60 O' },
        { con: '4,40 m · 140 lb · agarre 14,5 puños', saltos: '3,80 XO · 3,90 X' },
      ],
    });
  });

  it('saltos: los nulos se cuentan; en altura, cada intento con su O o su X', () => {
    expect(texto(dia({ valor: 640, cuenta: cuenta({ conMarca: 2, sinMarca: 1 }), series: [serie(638), serie(null), serie(642)] }), LONGITUD).slice(1)).toEqual(['Carga 3 · Media 6,40 m', '6,38 · 6,42 · 1 nulo']);
    expect(texto(dia({ valor: 180, cuenta: cuenta({ conMarca: 1, sinMarca: 2 }), series: [serie(null), serie(180), serie(null)], alturas: [{ altura_cm: 180, ...SIN, salvados: [false, true] }, { altura_cm: 185, ...SIN, salvados: [false] }] }), ALTURA).slice(1)).toEqual([
      'Carga 3 · Mejor 1,80 m',
      '1,80 XO · 1,85 X',
    ]);
  });
});

describe('entre qué claves se cambia y la mejor marca', () => {
  const d = datosDelEjemplo();
  const tarjeta = (seccion: SeccionId, clave: string): TarjetaMarcas => ({ seccion, clave, principal: null, marcas: [], mejorId: null, enEntreno: { valor: 640, fecha: '2026-12-01', serie_id: 's' }, usan: [] });

  it('los apoyos en botones y el calzado al lado del nombre, sin perder los apoyos', () => {
    const claves = ['12|1', '8|0', '8|1', '16|1'].map((c) => tarjeta('horiz', `pre:salto-longitud|${c}`));
    const o = opcionesDeClave(claves, 'pre:salto-longitud|12|1', d.ejercicios);
    expect(o.variantes.map((v) => [v.nombre, v.clave.split('|').slice(1).join('|'), v.elegida])).toEqual([['8 apoyos', '8|1', false], ['12 apoyos', '12|1', true], ['16 apoyos', '16|1', false]]);
    expect([o.forma, o.otra]).toEqual(['Con clavos', null]);
    expect(opcionesDeClave(claves, 'pre:salto-longitud|8|1', d.ejercicios).otra).toEqual({ clave: 'pre:salto-longitud|8|0', nombre: 'Sin clavos' });
  });

  it('con una sola distancia no hay botones; los pesos van de menos a más', () => {
    expect(opcionesDeClave([tarjeta('carrera', '60|1'), tarjeta('carrera', '60|0')], '60|1', [])).toEqual({ variantes: [], forma: 'Con clavos', otra: { clave: '60|0', nombre: 'Sin clavos' } });
    expect(opcionesDeClave(['7260|c', '800|c', '6000|p'].map((c) => tarjeta('lanz', `pre:lanz-peso|${c}`)), 'pre:lanz-peso|7260|c', d.ejercicios).variantes.map((v) => v.nombre)).toEqual(['800 g', '6 kg', '7,26 kg']);
  });

  it('la mejor, de los entrenos o de un test, y el rodaje más largo', () => {
    expect(escribirMejor(tarjeta('horiz', 'pre:salto-longitud|12|1'), HOY)).toEqual({ titulo: 'Mejor marca', detalle: '1 dic', valor: '6,40 m' });
    const ref = { ...d.referencias[0]!, seccion: 'carrera' as const, clave: '10000|0', valor: 281_000, fecha: '2026-10-18', origen: 'test' as const };
    expect(escribirMejor({ ...tarjeta('carrera', '10000|0'), principal: ref, enEntreno: null }, HOY)).toMatchObject({ detalle: '18 oct · test · 4:41 /km', valor: '46:50' });
    expect(escribirMasLargo({ distancia_m: 12_000, tiempo_cs: 360_000, fecha: '2026-10-18', serie_id: 's' }, HOY)).toEqual({ titulo: 'El más largo', detalle: '18 oct · 1:00:00 · 5:00 /km', valor: '12 km' });
  });
});

it('con ejemplo_v1.json, cada marca se escribe entera en los dos periodos', () => {
  const d = datosDelEjemplo();
  for (const linea of lineasDeMarcas(d).filter((l) => l.seccion !== 'gym')) {
    for (const { seccion, clave } of linea.tarjetas) {
      const vista = { seccion, clave } as Vista;
      for (const tipo of ['cargas', 'temporada'] as const) {
        const { periodo } = mirarPeriodo(d, vista, '2026-12-03', tipo, 0);
        const textos = [...escribirFilas(detalleDe(d.sesiones, vista, periodo).filas, vista, periodo), ...diaADia(d, vista, periodo).dias.map((x) => escribirDia(x, vista, HOY, 'puños'))];
        expect(textos.length, clave).toBeGreaterThan(0);
        expect(JSON.stringify(textos)).not.toMatch(/NaN|undefined|null \w/);
      }
    }
  }
});
