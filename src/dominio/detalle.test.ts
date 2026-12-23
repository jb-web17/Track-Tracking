// El detalle de una marca (8), con ejemplo_v1.json. Solo trae dos semanas, del 23
// y del 30 nov, así que `dosCiclos` lleva los entrenos de la primera al 2 nov:
// las dos quedan como la Carga 1 de dos ciclos seguidos, noviembre y diciembre.
// Los rodajes, los tests y la pértiga, que no trae, se ponen en la propia prueba.
import { datosDelEjemplo } from './ayuda-pruebas';
import { ciclosHasta } from './ciclos';
import { detalleDe, distanciasConLinea, medidaDe, periodoDeCiclo, periodoDeTemporada, rodajeMasLargo, ultimoMes, type Vista } from './detalle';
import { sumarDias } from './fechas';
import { seriesDeSesion } from './series';
import type { Datos, Fecha, SerieCarrera, SerieVert, Sesion } from './tipos';

const HOY = '2026-12-23';

/** Lleva a otro día los entrenos de la semana del 23 nov. */
function moverPrimeraSemana(d: Datos, dias: number): Datos {
  const sesiones = d.sesiones.map((s): Sesion => (s.fecha < '2026-11-30' ? { ...s, fecha: sumarDias(s.fecha, dias), inicio_ms: s.inicio_ms + dias * 86_400_000 } : s));
  return { ...d, sesiones };
}

const conSemanas = (d: Datos, desde: Fecha, tipos: string[]): Datos => ({
  ...d,
  ciclos: [],
  semanas: tipos.map((tipo, i) => ({ ...d.semanas[0]!, id: `sem_${i}`, ciclo_id: null, fecha_inicio: sumarDias(desde, 7 * i), tipo })),
});

const dosCiclos = (): Datos => conSemanas(moverPrimeraSemana(datosDelEjemplo(), -21), '2026-11-02', ['Carga 1', 'Carga 2', 'Carga 3', 'Descarga', 'Carga 1']);

/** El detalle del último ciclo frente al anterior, como al abrir la pantalla. */
function enElCiclo(d: Datos, vista: Vista) {
  const ciclos = ciclosHasta(HOY, d);
  return detalleDe(d.sesiones, vista, periodoDeCiclo(ciclos.at(-1)!, ciclos.at(-2) ?? null));
}

const vista = (seccion: 'carrera' | 'horiz' | 'vert' | 'lanz', clave: string): Vista => ({ seccion, clave });
const [M60, M150, M300, LONGITUD, ALTURA, PESO] = [
  vista('carrera', '60|1'),
  vista('carrera', '150|1'),
  vista('carrera', '300|1'),
  vista('horiz', 'pre:salto-longitud|12|1'),
  vista('vert', 'pre:salto-altura|9|1'),
  vista('lanz', 'pre:lanz-peso|6000|c'),
];

/** Las series de un día que cumplen algo, para cambiarlas sobre los mismos datos. */
const series = <S>(d: Datos, fecha: Fecha, cuales: (s: S) => boolean): S[] =>
  d.sesiones.filter((s) => s.fecha === fecha).flatMap((s) => seriesDeSesion(s).map((c) => c.serie as S).filter(cuales));

const bloqueDe = (d: Datos, fecha: Fecha, distancia_m: number) =>
  d.sesiones.filter((s) => s.fecha === fecha).flatMap(seriesDeSesion).find((c) => (c.serie as SerieCarrera).distancia_m === distancia_m)!.bloque!;

/** Convierte en rodajes las series de una distancia de un día, en orden. Las que sobran, no realizadas. */
function correr(d: Datos, fecha: Fecha, distancia_m: number, rodajes: Partial<SerieCarrera>[]): void {
  series<SerieCarrera>(d, fecha, (s) => s.distancia_m === distancia_m).forEach((s, i) => Object.assign(s, rodajes[i] ? { clavos: false, ...rodajes[i] } : { estado: 'no_realizada', tiempo_cs: null }));
}

describe('periodos: con qué se compara cada fila', () => {
  const tramos = (tipos: string[]) => {
    const ciclos = ciclosHasta('2027-06-01', conSemanas(datosDelEjemplo(), '2026-11-02', tipos));
    return periodoDeCiclo(ciclos.at(-1)!, ciclos.at(-2) ?? null).tramos.map((t) => [t.tipo, t.desde, t.anterior?.desde ?? null]);
  };

  it('en el ciclo, con la misma carga del anterior; sin pareja, con ninguna', () => {
    expect(tramos(['Carga 1', 'Carga 3', 'Carga 1', 'Carga 2', 'Carga 3'])).toEqual([
      ['Carga 1', '2026-11-16', '2026-11-02'],
      ['Carga 2', '2026-11-23', null],
      ['Carga 3', '2026-11-30', '2026-11-09'],
    ]);
    expect(tramos(['Carga 1', 'Carga 2'])).toEqual([['Carga 1', '2026-11-02', null], ['Carga 2', '2026-11-09', null]]);
  });

  it('dos semanas del mismo tipo se emparejan por orden', () => {
    expect(tramos(['Carga 1', 'Carga 2', 'Carga 2', 'Carga 1', 'Carga 2', 'Carga 2', 'Carga 2']).slice(1)).toEqual([
      ['Carga 2', '2026-11-30', '2026-11-09'],
      ['Carga 2', '2026-12-07', '2026-11-16'],
      ['Carga 2', '2026-12-14', null],
    ]);
  });

  it('el último mes: cuatro semanas contando la de hoy, con su tipo si lo tienen', () => {
    const { tramos: semanas } = ultimoMes(datosDelEjemplo().semanas, '2026-12-03');
    expect(semanas.map((t) => [t.desde, t.hasta, t.tipo, t.anterior])).toEqual([
      ['2026-11-09', '2026-11-15', null, null],
      ['2026-11-16', '2026-11-22', null, null],
      ['2026-11-23', '2026-11-29', 'Carga 1', null],
      ['2026-11-30', '2026-12-06', 'Carga 2', null],
    ]);
  });

  it('la temporada: de septiembre a agosto, cada mes con el anterior y septiembre con ninguno', () => {
    const { tramos: meses } = periodoDeTemporada(HOY, 9);
    expect(meses.map((t) => t.desde.slice(0, 7)).join(' ')).toBe('2026-09 2026-10 2026-11 2026-12 2027-01 2027-02 2027-03 2027-04 2027-05 2027-06 2027-07 2027-08');
    expect(meses[0]!.anterior).toBeNull();
    expect(meses[3]).toEqual({ desde: '2026-12-01', hasta: '2026-12-31', tipo: null, anterior: { desde: '2026-11-01', hasta: '2026-11-30' } });
    expect(periodoDeTemporada('2027-08-31', 9)).toEqual(periodoDeTemporada(HOY, 9));
    expect(periodoDeTemporada('2025-12-23', 9).tramos[0]!.desde).toBe('2025-09-01');
  });
});

describe('las filas: qué cifra enseña cada una y con qué color', () => {
  it('60 m, Carga 1 de diciembre frente a la de noviembre: media 7,53 s, 0,03 menos', () => {
    const { filas, total } = enElCiclo(dosCiclos(), M60);
    expect(filas).toHaveLength(1);
    expect(filas[0]!.tramo).toMatchObject({ tipo: 'Carga 1', desde: '2026-11-30' });
    expect(filas[0]!.cuenta).toMatchObject({ conMarca: 6, sinMarca: 0, mejor: 742, media: 753, carrera: { distancia_m: 360, intensidades: [85] } });
    expect(filas[0]!.cifra).toEqual({ valor: 753, anterior: 756, diferencia: -3, juicio: 'mejor' });
    expect(total).toEqual(filas[0]!.cuenta);
  });

  it('150 m: 13 centésimas más, en gris, porque un día fue al 85 % y el otro al 90 %', () => {
    const d = dosCiclos();
    expect(enElCiclo(d, M150).filas[0]!.cifra).toEqual({ valor: 1835, anterior: 1822, diferencia: 13, juicio: null });
    bloqueDe(d, '2026-11-30', 150).intensidad_pct = 85;
    expect(enElCiclo(d, M150).filas[0]!.cifra.juicio).toBe('peor');
  });

  it('con dos intensidades en la misma semana, también en gris', () => {
    const d = dosCiclos();
    // La serie de 300 m, de otro bloque al 95 %, pasa a ser de 60 m.
    Object.assign(series<SerieCarrera>(d, '2026-11-30', (s) => s.distancia_m === 300)[0]!, { distancia_m: 60, tiempo_cs: 753 });
    const [fila] = enElCiclo(d, M60).filas;
    expect(fila!.cuenta).toMatchObject({ conMarca: 7, carrera: { intensidades: [85, 95] } });
    expect(fila!.cifra).toMatchObject({ diferencia: -3, juicio: null });
  });

  it('sin nada con qué comparar no hay diferencia; sin series de esa marca no hay fila', () => {
    const d = dosCiclos();
    expect(enElCiclo(d, M300).filas[0]!.cifra).toEqual({ valor: 3810, anterior: null, diferencia: null, juicio: null });
    expect(enElCiclo(d, vista('carrera', '200|1'))).toMatchObject({ filas: [], total: { conMarca: 0, sinMarca: 0, mejor: null, media: null }, vertical: null });
  });

  it('saltos y lanzamientos: la media de los válidos, con los nulos aparte', () => {
    const [salto] = enElCiclo(dosCiclos(), LONGITUD).filas;
    expect(salto!.cuenta).toEqual({ conMarca: 6, sinMarca: 1, mejor: 652, media: 638, carrera: null });
    expect(salto!.cifra).toEqual({ valor: 638, anterior: 630, diferencia: 8, juicio: 'mejor' });
    expect(enElCiclo(dosCiclos(), PESO).filas[0]!.cifra).toEqual({ valor: 1467, anterior: 1430, diferencia: 37, juicio: 'mejor' });
  });

  it('una semana solo con nulos tiene fila, sin media: no es un cero', () => {
    const d = dosCiclos();
    series(d, '2026-12-01', (s: { apoyos: number; distancia_cm: number | null }) => s.apoyos === 12 && s.distancia_cm !== null).forEach((s) => Object.assign(s, { estado: 'nulo', distancia_cm: null }));
    const [fila] = enElCiclo(d, LONGITUD).filas;
    expect(fila!.cuenta).toMatchObject({ conMarca: 0, sinMarca: 7, mejor: null, media: null });
    expect(fila!.cifra).toEqual({ valor: null, anterior: 630, diferencia: null, juicio: null });
  });

  it('último mes: una fila por semana, sin diferencias', () => {
    const d = datosDelEjemplo();
    expect(detalleDe(d.sesiones, LONGITUD, ultimoMes(d.semanas, '2026-12-03')).filas.map((f) => [f.tramo.tipo, f.cifra])).toEqual([
      ['Carga 1', { valor: 630, anterior: null, diferencia: null, juicio: null }],
      ['Carga 2', { valor: 638, anterior: null, diferencia: null, juicio: null }],
    ]);
  });

  it('un entreno de una semana sin definir no sale en el ciclo; en el último mes y la temporada, sí', () => {
    const d = conSemanas(datosDelEjemplo(), '2026-11-23', ['Carga 1']);
    expect(enElCiclo(d, LONGITUD).filas.map((f) => f.tramo.desde)).toEqual(['2026-11-23']);
    expect(detalleDe(d.sesiones, LONGITUD, ultimoMes(d.semanas, '2026-12-03')).filas).toHaveLength(2);
    expect(detalleDe(d.sesiones, LONGITUD, periodoDeTemporada(HOY, 9)).filas).toHaveLength(2);
  });

  it('temporada: cada mes con el anterior; en carrera, siempre en gris', () => {
    const d = moverPrimeraSemana(datosDelEjemplo(), -28); // octubre y noviembre; los saltos del 1 dic, en diciembre
    const porMes = (v: Vista) => detalleDe(d.sesiones, v, periodoDeTemporada(HOY, 9)).filas.map((f) => [f.tramo.desde, f.cifra.diferencia, f.cifra.juicio]);
    expect(porMes(M60)).toEqual([['2026-10-01', null, null], ['2026-11-01', -3, null]]);
    expect(porMes(PESO)).toEqual([['2026-10-01', null, null], ['2026-11-01', 37, 'mejor']]);
    // Sin saltos en noviembre, diciembre no se compara con octubre.
    expect(porMes(LONGITUD)).toEqual([['2026-10-01', null, null], ['2026-12-01', null, null]]);
  });
});

describe('los tests no suman en las filas', () => {
  it('una semana que solo tiene un test no desaparece: sale su marca, sin media ni diferencia', () => {
    const d = dosCiclos();
    // El 150 m del 30 nov: 18,10 s, y es un test.
    Object.assign(series<SerieCarrera>(d, '2026-11-30', (s) => s.distancia_m === 150)[0]!, { tiempo_cs: 1810, es_test: true });
    const { filas, total } = enElCiclo(d, M150);
    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({ tramo: { tipo: 'Carga 1' }, test: { clave: '150|1', valor: 1810 }, cuenta: { conMarca: 0, media: null, mejor: null } });
    expect(filas[0]!.cifra).toEqual({ valor: null, anterior: null, diferencia: null, juicio: null });
    expect(total).toMatchObject({ conMarca: 0, carrera: { distancia_m: 0 } });
    // En la temporada, noviembre tiene además otro 150 m: no enseña el test. Si ese se corrió en octubre, sí.
    const porMes = (x: Datos) => detalleDe(x.sesiones, M150, periodoDeTemporada(HOY, 9)).filas.map((f) => [f.tramo.desde, f.cifra.valor, f.test?.valor ?? null]);
    expect(porMes(d)).toEqual([['2026-11-01', 1822, null]]);
    expect(porMes(moverPrimeraSemana(d, -7))).toEqual([['2026-10-01', 1822, null], ['2026-11-01', null, 1810]]);
  });

  it('con varios tests, el mejor; en Rodajes, el más largo', () => {
    const d = dosCiclos();
    series<SerieCarrera>(d, '2026-11-30', (s) => s.distancia_m === 60).slice(0, 2).forEach((s, i) => Object.assign(s, { es_test: true, tiempo_cs: 745 - i }));
    expect(enElCiclo(d, M60).filas[0]!.test).toMatchObject({ valor: 744 });
    correr(d, '2026-11-30', 150, [{ distancia_m: 5000, tiempo_cs: 120_000, es_test: true }]);
    correr(d, '2026-11-30', 300, [{ distancia_m: 3000, tiempo_cs: 66_000, es_test: true }]);
    expect(enElCiclo(d, 'rodajes').filas[0]).toMatchObject({ test: { clave: '5000|0', valor: 120_000 }, cifra: { valor: null } });
  });

  it('ni las demás series de su misma clave en ese entreno; las de otra clave, sí', () => {
    const d = dosCiclos();
    series(d, '2026-12-01', (s: { distancia_cm: number; es_test: boolean }) => s.distancia_cm === 652)[0]!.es_test = true;
    expect(enElCiclo(d, LONGITUD).filas).toMatchObject([{ test: { valor: 652 }, cuenta: { conMarca: 0 } }]);
    expect(enElCiclo(d, vista('horiz', 'pre:salto-longitud|8|0')).filas[0]!.cuenta).toMatchObject({ conMarca: 4, media: 606 });
  });

  it('tampoco cuentan en la semana con la que se compara', () => {
    const d = dosCiclos();
    series<SerieCarrera>(d, '2026-11-02', (s) => s.tiempo_cs === 748)[0]!.es_test = true;
    expect(enElCiclo(d, M60).filas[0]!.cifra).toEqual({ valor: 753, anterior: null, diferencia: null, juicio: null });
  });
});

describe('carrera larga y rodajes', () => {
  /** Noviembre: 10 km en 49:20. Diciembre: 10 km en 48:30 y, otro bloque, 5 km en 25:00. Todo al 85 %. */
  function conRodajes(): Datos {
    const d = dosCiclos();
    bloqueDe(d, '2026-11-02', 200).intensidad_pct = 85;
    bloqueDe(d, '2026-11-30', 150).intensidad_pct = 85;
    bloqueDe(d, '2026-11-30', 300).intensidad_pct = 85;
    correr(d, '2026-11-02', 200, [{ distancia_m: 10_000, tiempo_cs: 296_000 }]);
    correr(d, '2026-11-30', 300, [{ distancia_m: 10_000, tiempo_cs: 291_000 }]);
    correr(d, '2026-11-30', 150, [{ distancia_m: 5000, tiempo_cs: 150_000 }]);
    return d;
  }
  const DIEZ_KM = vista('carrera', '10000|0');

  it('desde 1000 m, incluido, la cifra es el ritmo', () => {
    expect([M60, vista('carrera', '800|1'), vista('carrera', '1000|1'), DIEZ_KM, 'rodajes', LONGITUD, PESO, ALTURA].map((v) => medidaDe(v as Vista))).toEqual([
      'media', 'media', 'ritmo', 'ritmo', 'ritmo', 'media', 'media', 'mejor',
    ]);
  });

  it('10 km: 4:51 /km frente a 4:56, 5 s/km menos', () => {
    const { filas, total } = enElCiclo(conRodajes(), DIEZ_KM);
    expect(filas[0]!.cifra).toEqual({ valor: 291, anterior: 296, diferencia: -5, juicio: 'mejor' });
    expect(total.carrera).toEqual({ distancia_m: 10_000, tiempo_cs: 291_000, ritmo_s: 291, intensidades: [85] });
  });

  it('el ritmo medio es el tiempo total entre los metros: 5 km a 5:00 y 10 km a 4:30 son 4:40, no 4:45', () => {
    const d = conRodajes();
    correr(d, '2026-11-30', 10_000, [{ tiempo_cs: 270_000 }]);
    expect(enElCiclo(d, 'rodajes').total.carrera).toMatchObject({ distancia_m: 15_000, tiempo_cs: 420_000, ritmo_s: 280 });
  });

  it('una serie sin tiempo suma metros, pero no entra en el ritmo', () => {
    const d = conRodajes();
    correr(d, '2026-11-30', 5000, [{ tiempo_cs: null }]);
    expect(enElCiclo(d, 'rodajes').total).toMatchObject({ conMarca: 1, sinMarca: 1, carrera: { distancia_m: 15_000, tiempo_cs: 291_000, ritmo_s: 291 } });
    correr(d, '2026-11-30', 10_000, [{ tiempo_cs: null }]);
    expect(enElCiclo(d, 'rodajes').total.carrera).toMatchObject({ distancia_m: 15_000, tiempo_cs: null, ritmo_s: null });
  });

  it('rodajes: cualquier distancia y calzado desde 3000 m, sin vallas, y las diferencias en gris', () => {
    const d = conRodajes();
    const [fila] = enElCiclo(d, 'rodajes').filas;
    expect(fila!.cuenta).toMatchObject({ conMarca: 2, mejor: null, media: null, carrera: { distancia_m: 15_000, ritmo_s: 294 } });
    expect(fila!.cifra).toEqual({ valor: 294, anterior: 296, diferencia: -2, juicio: null });
    correr(d, '2026-11-30', 5000, [{ distancia_m: 3000, clavos: true }]);
    expect(enElCiclo(d, 'rodajes').total.carrera!.distancia_m).toBe(13_000);
    correr(d, '2026-11-30', 3000, [{ vallas: { n: 28, altura_mm: 914, separacion_cm: 8000 } }]);
    expect(enElCiclo(d, 'rodajes').total.carrera!.distancia_m).toBe(10_000);
    correr(d, '2026-11-30', 3000, [{ distancia_m: 2999, vallas: null }]);
    expect(enElCiclo(d, 'rodajes').total.carrera!.distancia_m).toBe(10_000);
  });

  it('un test de 10 km sale de los rodajes, y los 5 km de ese día se quedan', () => {
    const d = conRodajes();
    series<SerieCarrera>(d, '2026-11-30', (s) => s.distancia_m === 10_000)[0]!.es_test = true;
    expect(enElCiclo(d, 'rodajes').total.carrera).toMatchObject({ distancia_m: 5000, ritmo_s: 300 });
  });

  it('una distancia larga tiene su línea si hay una marca guardada o se ha corrido tres veces', () => {
    const d = conRodajes(); // dos de 10 km y uno de 5 km
    expect(distanciasConLinea(d)).toEqual([]);
    const ref = { ...d.referencias[0]!, id: 'ref_5km', seccion: 'carrera' as const, clave: '5000|0', valor: 119_000 };
    expect(distanciasConLinea({ ...d, referencias: [...d.referencias, ref] })).toEqual([5000]);
    // Otro calzado es la misma distancia; con vallas, no; un nulo o una sin hacer no cuentan.
    correr(d, '2026-11-30', 5000, [{ distancia_m: 10_000, clavos: true, tiempo_cs: null }]);
    expect(distanciasConLinea(d)).toEqual([10_000]);
    expect(distanciasConLinea({ ...d, referencias: [...d.referencias, ref] })).toEqual([5000, 10_000]);
    expect(distanciasConLinea({ ...d, referencias: [...d.referencias, { ...ref, clave: '3000|1|28|914|8000' }] })).toEqual([10_000]);
    correr(d, '2026-11-02', 10_000, [{ estado: 'no_realizada', tiempo_cs: null }]);
    expect(distanciasConLinea(d)).toEqual([]);
  });

  it('sin ningún tiempo apuntado no hay nada que comparar', () => {
    const d = conRodajes();
    correr(d, '2026-11-30', 5000, [{ distancia_m: 10_000 }]);
    d.sesiones.flatMap(seriesDeSesion).forEach((c) => (c.serie as SerieCarrera).distancia_m === 10_000 && Object.assign(c.serie, { tiempo_cs: null }));
    expect(distanciasConLinea(d)).toEqual([]);
  });

  it('el rodaje más largo; si empatan, el último, y un test también cuenta', () => {
    expect(rodajeMasLargo(datosDelEjemplo().sesiones)).toBeNull();
    const d = conRodajes();
    // El 10 km del 2 nov pasa a ser el más rápido, pero el último sigue siendo el del 30.
    Object.assign(series<SerieCarrera>(d, '2026-11-02', (s) => s.distancia_m === 10_000)[0]!, { tiempo_cs: 281_000 });
    expect(rodajeMasLargo(d.sesiones)).toMatchObject({ distancia_m: 10_000, tiempo_cs: 291_000, fecha: '2026-11-30' });
    Object.assign(series<SerieCarrera>(d, '2026-11-02', (s) => s.distancia_m === 10_000)[0]!, { distancia_m: 12_000, tiempo_cs: null, es_test: true });
    expect(rodajeMasLargo(d.sesiones)).toMatchObject({ distancia_m: 12_000, tiempo_cs: null, fecha: '2026-11-02' });
  });
});

describe('saltos verticales', () => {
  it('la mejor altura salvada y cuántos válidos de cuántos, sin media', () => {
    const [fila] = enElCiclo(dosCiclos(), ALTURA).filas;
    expect(fila!.cuenta).toEqual({ conMarca: 7, sinMarca: 7, mejor: 185, media: null, carrera: null });
    expect(fila!.cifra).toEqual({ valor: 185, anterior: 180, diferencia: 5, juicio: 'mejor' });
  });

  it('por altura: salvados de cuántos intentos, y suman lo mismo que las filas', () => {
    const { vertical, total } = enElCiclo(dosCiclos(), ALTURA);
    expect(vertical!.porAltura.map((a) => `${a.altura_cm} ${a.salvados}/${a.intentos}`)).toEqual(['155 1/1', '160 1/1', '165 1/1', '170 1/2', '175 1/2', '180 1/2', '185 1/2', '190 0/3']);
    expect(vertical!.porAltura.reduce((n, a) => n + a.intentos, 0)).toBe(total.conMarca + total.sinMarca);
    expect(vertical!.porPertiga).toEqual([]);
  });

  it('una altura pasada no es un intento', () => {
    const d = dosCiclos();
    series<SerieVert>(d, '2026-12-01', (s) => s.altura_cm === 155)[0]!.estado = 'pasado';
    const { vertical, total } = enElCiclo(d, ALTURA);
    expect(vertical!.porAltura[0]).toEqual({ altura_cm: 160, salvados: 1, intentos: 1 });
    expect(total).toMatchObject({ conMarca: 6, sinMarca: 7 });
  });

  it('pértiga: la mejor altura con cada una, de siempre y también en un test', () => {
    const d = dosCiclos();
    const saltosDel = (fecha: Fecha) => series<SerieVert>(d, fecha, (s) => 'agarre' in s);
    const saltos = saltosDel('2026-12-01');
    saltos.forEach((s) => Object.assign(s, { pertiga: '4,40 m · 140 lb', agarre: 14.5 }));
    // Con esta solo saltó en noviembre: en diciembre también sale.
    saltosDel('2026-11-03').forEach((s) => Object.assign(s, { pertiga: '4,30 m · 130 lb', agarre: 14 }));
    const PERTIGAS = [
      { pertiga: '4,40 m · 140 lb', altura_cm: 185, agarre: 14.5 },
      { pertiga: '4,30 m · 130 lb', altura_cm: 180, agarre: 14 },
    ];
    expect(enElCiclo(d, ALTURA).vertical!.porPertiga).toEqual(PERTIGAS);
    saltos.find((s) => s.altura_cm === 185 && s.estado === 'salvado')!.es_test = true;
    // Por altura, los saltos de un test cuentan igual, aunque la fila solo enseñe su marca.
    const sinTest = enElCiclo(dosCiclos(), ALTURA).vertical!.porAltura;
    expect(enElCiclo(d, ALTURA)).toMatchObject({ filas: [{ test: { valor: 185 }, cuenta: { conMarca: 0 } }], total: { conMarca: 0 }, vertical: { porAltura: sinTest, porPertiga: PERTIGAS } });
  });
});

it('nada de esto cambia los datos que recibe', () => {
  const d = dosCiclos();
  const copia = structuredClone(d);
  for (const v of [M60, LONGITUD, ALTURA, PESO, 'rodajes'] as Vista[]) enElCiclo(d, v);
  rodajeMasLargo(d.sesiones);
  expect(d).toEqual(copia);
});
