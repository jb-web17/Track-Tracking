// El gráfico día a día de una marca (8). Los cuatro días de 60 m son los que dio
// el usuario para comprobarlo; los tests, los nulos y los saltos se ponen aquí.
import { cargarEjemplo, datosDelEjemplo } from './ayuda-pruebas';
import { ciclosHasta, nombreDeCiclo } from './ciclos';
import { detalleDe, periodoDeTemporada, type Vista } from './detalle';
import { diaADia, mirarPeriodo } from './diaADia';
import { sumarDias } from './fechas';
import { seriesDeSesion } from './series';
import type { Datos, Fecha, SerieCarrera, SerieHoriz, SerieVert, Sesion } from './tipos';

const HOY = '2026-12-27';
const M60: Vista = { seccion: 'carrera', clave: '60|1' };
const CARGAS = ['Carga 1', 'Carga 2', 'Carga 3', 'Descarga'];

/** Un entreno de carrera con esos tiempos, sobre el molde del ejemplo. */
function correr(fecha: Fecha, tiempos: (number | null)[], cambios: Partial<SerieCarrera> = {}, id = fecha): Sesion {
  const molde = structuredClone(cargarEjemplo().sesiones.find((s) => s.fecha === '2026-11-30')!);
  const seccion = molde.secciones.find((s) => s.tipo === 'carrera')!;
  const ejercicio = seccion.ejercicios[0]! as unknown as { bloques: { intensidad_pct: number; series: SerieCarrera[] }[] };
  const bloque = ejercicio.bloques[0]!;
  const serie = bloque.series[0]!;
  bloque.intensidad_pct = 95;
  bloque.series = tiempos.map((tiempo_cs, i) => ({ ...serie, id: `${id}_${i}`, distancia_m: 60, clavos: true, vallas: null, es_test: false, estado: 'hecha', tiempo_cs, ...cambios }));
  ejercicio.bloques = [bloque];
  seccion.ejercicios = [seccion.ejercicios[0]!];
  return { ...molde, id, fecha, inicio_ms: Date.parse(`${fecha}T17:00:00Z`), secciones: [seccion] };
}

const conSemanas = (sesiones: Sesion[], desde: Fecha = '2026-11-02', cuantas = 8): Datos => {
  const d = datosDelEjemplo();
  const semanas = Array.from({ length: cuantas }, (_, i) => ({ ...d.semanas[0]!, id: `sem_${i}`, ciclo_id: null, fecha_inicio: sumarDias(desde, 7 * i), tipo: CARGAS[i % 4]! }));
  return { ...d, ciclos: [], semanas, sesiones };
};

const DICIEMBRE = () => [
  correr('2026-12-02', [728, 727, 729]),
  correr('2026-12-09', [735, 737, 738, 738]),
  correr('2026-12-16', [726, 727, 733, 730]),
  correr('2026-12-23', [728, 723, 722]),
];

const enElCiclo = (d: Datos, vista: Vista = M60, atras = 0) => diaADia(d, vista, mirarPeriodo(d, vista, HOY, 'cargas', atras).periodo);

describe('un punto por día', () => {
  it('60 m con clavos en diciembre: 7,28 · 7,37 · 7,29 · 7,24', () => {
    const { dias, soloTests, desde, hasta } = enElCiclo(conSemanas(DICIEMBRE()));
    expect(dias.map((d) => [d.fecha, Math.round(d.valor), d.semana])).toEqual([
      ['2026-12-02', 728, 'Carga 1'],
      ['2026-12-09', 737, 'Carga 2'],
      ['2026-12-16', 729, 'Carga 3'],
      ['2026-12-23', 724, 'Descarga'],
    ]);
    expect(dias[2]!.series.map((s) => s.valor)).toEqual([726, 727, 733, 730]);
    expect(dias[2]).toMatchObject({ sesiones: ['2026-12-16'], test: null, cuenta: { carrera: { intensidades: [95] } } });
    expect([soloTests, desde, hasta]).toEqual([false, '2026-11-30', '2026-12-27']);
  });

  it('dos entrenos el mismo día son un punto, con los dos entrenos', () => {
    const { dias } = enElCiclo(conSemanas([correr('2026-12-02', [720]), correr('2026-12-02', [730], {}, 'otro')]));
    expect(dias).toHaveLength(1);
    expect(dias[0]).toMatchObject({ valor: 725, sesiones: ['2026-12-02', 'otro'] });
  });

  it('un test es otro punto, con su marca, y no entra en la media', () => {
    const conTest = correr('2026-12-09', [719, 740]);
    (seriesDeSesion(conTest)[0]!.serie as SerieCarrera).es_test = true;
    const d = conSemanas([correr('2026-12-02', [728]), conTest, correr('2026-12-09', [736], {}, 'tarde')]);
    const { dias, soloTests } = enElCiclo(d);
    expect(dias.map((x) => [x.id, x.valor, x.test?.valor ?? null])).toEqual([
      ['2026-12-02', 728, null],
      ['2026-12-09#test', 719, 719],
      ['2026-12-09', 736, null],
    ]);
    // Al tocarlo salen todas las de ese entreno.
    expect(dias[1]!.series.map((s) => s.valor)).toEqual([719, 740]);
    expect(soloTests).toBe(false);
  });

  it('una distancia que solo tiene tests, y cuántos hubo en cada fila', () => {
    const cien: Vista = { seccion: 'carrera', clave: '100|1' };
    const test = (fecha: Fecha, t: number) => correr(fecha, [t], { distancia_m: 100, es_test: true });
    const d = conSemanas([test('2026-10-04', 1093), test('2026-10-18', 1097), test('2026-12-06', 1070)]);
    const periodo = periodoDeTemporada(HOY, 9);
    expect(diaADia(d, cien, periodo)).toMatchObject({ soloTests: true, desde: '2026-10-01', hasta: '2026-12-31' });
    expect(detalleDe(d.sesiones, cien, periodo).filas.map((f) => [f.test!.valor, f.tests, f.cifra.diferencia])).toEqual([[1093, 2, null], [1070, 1, null]]);
  });

  it('un día sin ningún tiempo no sale; con alguno, sí, y dice cuáles faltan', () => {
    const { dias } = enElCiclo(conSemanas([correr('2026-12-02', [null, null]), correr('2026-12-09', [null, 730])]));
    expect(dias.map((x) => [x.fecha, x.valor, x.cuenta.sinMarca])).toEqual([['2026-12-09', 730, 1]]);
  });

  it('desde 1000 m y en Rodajes, el ritmo: el tiempo total entre los metros', () => {
    const largo = correr('2026-12-05', [150_000, 291_000], { clavos: false });
    seriesDeSesion(largo).forEach((c, i) => Object.assign(c.serie, { distancia_m: i === 0 ? 5000 : 10_000 }));
    const [dia] = enElCiclo(conSemanas([largo]), 'rodajes').dias;
    expect(dia!.valor).toBeCloseTo(294);
    expect(dia!.series.map((s) => [s.distancia_m, s.enGrafico])).toEqual([[5000, 300], [10_000, 291]]);
  });

  it('un test largo también va en ritmo', () => {
    const d = conSemanas([correr('2026-12-05', [281_000], { distancia_m: 10_000, clavos: false, es_test: true })]);
    expect(enElCiclo(d, { seccion: 'carrera', clave: '10000|0' }).dias[0]).toMatchObject({ valor: 281, test: { valor: 281_000 } });
  });

  it('en altura, la mejor del día y cada salto en su orden; en longitud, un día solo de nulos no sale', () => {
    const d = datosDelEjemplo();
    const periodo = periodoDeTemporada(HOY, 9);
    const altura = diaADia(d, { seccion: 'vert', clave: 'pre:salto-altura|9|1' }, periodo).dias.at(-1)!;
    expect(altura.valor).toBe(185);
    expect(altura.alturas.find((a) => a.altura_cm === 190)).toEqual({ altura_cm: 190, pertiga: null, agarre: null, salvados: [false, false, false] });
    expect(altura.alturas.flatMap((a) => a.salvados)).toHaveLength(altura.series.length);

    const longitud: Vista = { seccion: 'horiz', clave: 'pre:salto-longitud|12|1' };
    expect(diaADia(d, longitud, periodo).dias.map((x) => [x.fecha, Math.round(x.valor)])).toEqual([['2026-11-24', 630], ['2026-12-01', 638]]);
    d.sesiones.filter((s) => s.fecha === '2026-12-01').flatMap(seriesDeSesion).forEach((c) => c.seccion === 'horiz' && Object.assign(c.serie as SerieHoriz, { estado: 'nulo', distancia_cm: null }));
    expect(diaADia(d, longitud, periodo).dias).toHaveLength(1);
    d.sesiones.flatMap(seriesDeSesion).forEach((c) => c.seccion === 'vert' && c.serie.estado === 'salvado' && Object.assign(c.serie as SerieVert, { estado: 'fallo' }));
    expect(diaADia(d, { seccion: 'vert', clave: 'pre:salto-altura|9|1' }, periodo).dias).toEqual([]);
  });
});

describe('qué periodo se mira', () => {
  it('el ciclo de ahora y, hacia atrás, hasta el primero que tiene algo', () => {
    const d = conSemanas([correr('2026-11-18', [741]), ...DICIEMBRE()], '2026-10-05', 12);
    const mirar = (atras: number) => mirarPeriodo(d, M60, HOY, 'cargas', atras);
    expect([mirar(0), mirar(1)].map((x) => [x.periodo.tramos[0]!.desde, x.hayAntes, x.hayDespues])).toEqual([
      ['2026-11-30', true, false],
      ['2026-11-02', false, true],
    ]);
  });

  it('sin ningún ciclo, el último mes', () => {
    const d = { ...conSemanas(DICIEMBRE()), semanas: [] };
    expect(mirarPeriodo(d, M60, HOY, 'cargas', 0)).toMatchObject({ periodo: { tipo: 'ultimo_mes' }, ciclo: null, hayAntes: false, hayDespues: false });
    expect(enElCiclo(d).dias.map((x) => x.semana)).toEqual([null, null, null, null]);
  });

  it('la temporada, con la anterior si tiene algo', () => {
    const d = conSemanas([correr('2025-11-18', [760]), ...DICIEMBRE()]);
    expect(mirarPeriodo(d, M60, HOY, 'temporada', 0)).toMatchObject({ hayAntes: true, hayDespues: false });
    const antes = mirarPeriodo(d, M60, HOY, 'temporada', 1);
    expect([antes.periodo.tramos[0]!.desde, antes.hayAntes, antes.hayDespues]).toEqual(['2025-09-01', false, true]);
    expect(diaADia(d, M60, antes.periodo)).toMatchObject({ dias: [{ valor: 760 }], desde: '2025-11-01', hasta: '2025-11-30' });
  });
});

describe('cómo se llama un ciclo', () => {
  const nombres = (d: Datos, hoy: Fecha | null = null) => {
    const ciclos = ciclosHasta(HOY, d);
    return ciclos.map((_, i) => nombreDeCiclo(ciclos, i, hoy));
  };

  it('como su mes; si se repite, con un 2; y con el año si es de hace un año', () => {
    expect(nombres(conSemanas([], '2026-11-02'))).toEqual(['Noviembre', 'Diciembre']);
    const cortos = conSemanas([], '2026-11-30', 4);
    cortos.semanas.forEach((s, i) => (s.tipo = i % 2 === 0 ? 'Carga 1' : 'Carga 2'));
    expect(nombres(cortos)).toEqual(['Diciembre', 'Diciembre 2']);
    expect(nombres(conSemanas([], '2025-12-01', 4), HOY)).toEqual(['Diciembre de 2025']);
  });

  it('uno guardado, con el suyo', () => {
    expect(nombres(datosDelEjemplo())).toEqual(['Mesociclo invierno']);
  });
});
