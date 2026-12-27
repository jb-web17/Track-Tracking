// Ver un entreno (8). Los tiempos del 14 dic y del 16 nov son los del mensaje del
// usuario (26 dic), con su tabla de medias. Lo demás, con demo_corta.json y ejemplos
// montados aquí: pruebas/demo_temporada.json no está en el repositorio.
import { datosDeDemo, datosDelEjemplo, ponerTest } from './ayuda-pruebas';
import { completarPredefinidos } from './catalogo';
import { sumarDias } from './fechas';
import { seriesDeSesion } from './series';
import type { BloqueCarrera, Datos, EjercicioGym, Fecha, SerieCarrera, SerieGym, SerieHoriz, SerieVert, Sesion } from './tipos';
import { parejaDe, verEntreno, type TarjetaAlturas, type TarjetaGym, type TarjetaMedida } from './verEntreno';

const ejemplo = datosDelEjemplo();
const base: Datos = { ...ejemplo, ejercicios: completarPredefinidos(ejemplo.ejercicios, 0) };
const TIPOS = ['Carga 1', 'Carga 2', 'Carga 3', 'Descarga'];

/** Dos ciclos enteros: el 2 nov y el 30 nov son Carga 1. */
const datosCon = (sesiones: Sesion[], tipos: string[] = [...TIPOS, ...TIPOS]): Datos => ({
  ...base,
  ciclos: [],
  semanas: tipos.map((tipo, i) => ({ ...base.semanas[0]!, id: `sem_${i}`, ciclo_id: null, fecha_inicio: sumarDias('2026-11-02', 7 * i), tipo })),
  sesiones,
});

let n = 0;
const sesion = (fecha: Fecha, titulo: string, secciones: Sesion['secciones'], extra: Partial<Sesion> = {}): Sesion => ({
  ...base.sesiones[0]!,
  id: `ses_${++n}`,
  fecha,
  titulo,
  inicio_ms: Date.UTC(2026, 0, 1, 17) + n,
  estado: 'guardada',
  es_dia_test: false,
  secciones,
  ...extra,
});

const comun = { es_test: false, nota: null, pr: false };
const correr = (distancia_m: number, tiempo_cs: number | null, extra: Partial<SerieCarrera> = {}): SerieCarrera => ({
  ...comun,
  id: `s_${++n}`,
  estado: 'hecha',
  distancia_m,
  tiempo_cs,
  objetivo_cs: null,
  recuperacion_s: 180,
  rpe: null,
  clavos: false,
  vallas: null,
  ...extra,
});
const carrera = (...bloques: [number, SerieCarrera[]][]): Sesion['secciones'] => [
  {
    tipo: 'carrera',
    ejercicios: [
      {
        ejercicio_id: 'pre:series-rodajes',
        nombre: 'Series y rodajes',
        descanso_s: 180,
        superficie: 'pista',
        bloques: bloques.map(([intensidad_pct, series]): BloqueCarrera => ({ id: `b_${++n}`, intensidad_pct, recuperacion_bloque_s: 300, series })),
      },
    ],
  },
];
const gym = (id: string, series: [number, number | null][], extra: Partial<EjercicioGym> = {}): EjercicioGym => ({
  ejercicio_id: id,
  nombre: id,
  descanso_s: 180,
  rm_de_id: id,
  es_test: false,
  series: series.map(([reps, kg]): SerieGym => ({ ...comun, id: `s_${++n}`, estado: 'hecha', reps_plan: reps, modo_plan: 'kg', valor_plan: kg ?? 0, reps, kg, rpe: null, rir: null })),
  ...extra,
});
const saltar = (...marcas: (number | null)[]): Sesion['secciones'] => [
  {
    tipo: 'horiz',
    ejercicios: [
      {
        ejercicio_id: 'pre:salto-longitud',
        nombre: 'Salto de longitud',
        descanso_s: 180,
        objetivo_cm: null,
        series: marcas.map((distancia_cm): SerieHoriz => ({ ...comun, id: `s_${++n}`, estado: distancia_cm === null ? 'nulo' : 'hecha', apoyos: 12, clavos: true, distancia_cm })),
      },
    ],
  },
];

const RV = 'Resistencia a la velocidad';
/** Cuatro vueltas de 60, 120, 180 y 80 m, como en demo_temporada.json. */
const vueltas = (filas: number[][], pct = 85) => carrera(...filas.map((f): [number, SerieCarrera[]] => [pct, f.map((t, i) => correr([60, 120, 180, 80][i]!, t))]));
const nov16 = () => sesion('2026-11-16', RV, vueltas([[831, 1549, 2400, 1068], [839, 1563, 2422, 1077], [844, 1581, 2446, 1077], [847, 1588, 2447, 1084]]));
const dic14 = (pct?: number) => sesion('2026-12-14', RV, vueltas([[805, 1517, 2351, 1049], [815, 1530, 2372, 1053], [813, 1533, 2360, 1051], [827, 1552, 2387, 1058]], pct));

const medidas = (s: Sesion, d: Datos) => verEntreno(s, d).tarjetas as TarjetaMedida[];

describe('carrera: el 14 dic frente al 16 nov', () => {
  const hoy = dic14();
  const datos = datosCon([nov16(), hoy]);

  it('una tarjeta por distancia, con la media y la diferencia de la tabla del usuario', () => {
    expect(medidas(hoy, datos).map((t) => [t.clave, t.media.valor, t.media.diferencia, t.media.juicio])).toEqual([
      ['60|0', 815, -25, 'mejor'],
      ['120|0', 1533, -37, 'mejor'],
      ['180|0', 2368, -61, 'mejor'],
      ['80|0', 1053, -24, 'mejor'],
    ]);
  });

  it('cabecera, con quién se compara, los tiempos en orden y el mejor', () => {
    const v = verEntreno(hoy, datos);
    expect(v.semana).toBe('Carga 3');
    expect(v.comparadoCon).toEqual({ fecha: '2026-11-16', tipo: 'Carga 3' });
    expect(v.cifras).toMatchObject({ distancia_m: 1760, volumen_kg: null, tests: null, series: 16 });
    const [m60] = v.tarjetas as TarjetaMedida[];
    expect(m60!.intentos.map((i) => i.valor)).toEqual([805, 815, 813, 827]);
    expect(m60!.anteriores.map((i) => i.valor)).toEqual([831, 839, 844, 847]);
    expect(m60!.mejor?.valor).toBe(805);
    expect(m60!.intensidades).toEqual([85]);
    expect(m60!.ritmo_s).toBeNull();
  });

  it('con otra intensidad, la diferencia va en gris', () => {
    const otro = dic14(90);
    expect(medidas(otro, datosCon([nov16(), otro]))[0]!.media).toMatchObject({ diferencia: -25, juicio: null });
  });

  it('el calzado y las vallas separan tarjetas; una distancia que no se hizo aquel día no se compara', () => {
    const vallas = { n: 5, altura_mm: 1067, separacion_cm: 914 };
    const s = sesion('2026-12-14', RV, carrera([85, [correr(60, 810), correr(60, 740, { clavos: true }), correr(60, 900, { vallas }), correr(60, 820)]]));
    expect(medidas(s, datosCon([nov16(), s])).map((t) => [t.clave, t.series, t.media.diferencia])).toEqual([
      ['60|0', 2, -25],
      ['60|1', 1, null],
      ['60|0|5|1067|914', 1, null],
    ]);
  });

  it('una serie sin tiempo cuenta como serie y suma metros, pero no entra en la media ni en el gráfico', () => {
    const s = sesion('2026-12-14', RV, carrera([85, [correr(60, 800), correr(60, null), correr(60, 820), correr(60, null, { estado: 'no_realizada' })]]));
    const v = verEntreno(s, datosCon([s]));
    expect(v.cifras).toMatchObject({ series: 3, distancia_m: 180 });
    expect(v.tarjetas[0]).toMatchObject({ series: 3, sinTiempo: 1, media: { valor: 810 } });
    expect((v.tarjetas[0] as TarjetaMedida).intentos).toHaveLength(2);
  });

  it('desde 1000 m, el ritmo', () => {
    const s = sesion('2026-12-12', 'Rodaje', carrera([70, [correr(6000, 174_864)]]));
    expect(medidas(s, datosCon([s]))[0]!.ritmo_s).toBeCloseTo(291.44);
  });
});

describe('con qué entreno se compara', () => {
  const pareja = (s: Sesion, d: Datos) => parejaDe(s, d)?.sesion.fecha ?? null;

  it('el título, sin mirar mayúsculas ni acentos; ni el de otra carga ni el de otro título', () => {
    const s = dic14();
    expect(pareja(s, datosCon([sesion('2026-11-17', 'resistencia a la VELOCIDAD', []), s]))).toBe('2026-11-17');
    expect(pareja(s, datosCon([sesion('2026-11-09', RV, []), sesion('2026-12-07', RV, []), sesion('2026-11-16', 'Series', []), s]))).toBeNull();
  });

  it('con varios en la semana, por orden: el segundo, con el segundo; un tercero, con ninguno', () => {
    const antes = ['2026-11-16', '2026-11-18'].map((f) => sesion(f, RV, []));
    const ahora = ['2026-12-14', '2026-12-16', '2026-12-18'].map((f) => sesion(f, RV, []));
    const d = datosCon([...ahora, ...antes]);
    expect(ahora.map((s) => pareja(s, d))).toEqual(['2026-11-16', '2026-11-18', null]);
  });

  it('en el primer ciclo, o en una semana sin definir, con ninguno', () => {
    const [a, b] = [nov16(), dic14()];
    expect(pareja(a, datosCon([a, b]))).toBeNull();
    expect(pareja(b, datosCon([a, b], TIPOS))).toBeNull();
  });

  it('un día de test no se compara ni sirve para comparar', () => {
    const [a, b] = [nov16(), dic14()];
    expect(pareja({ ...b, es_dia_test: true }, datosCon([a, b]))).toBeNull();
    expect(pareja(b, datosCon([{ ...a, es_dia_test: true }, b]))).toBeNull();
  });

  it('si no coincide ninguna distancia, no se dice nada', () => {
    const s = sesion('2026-12-14', RV, carrera([85, [correr(300, 4200)]]));
    expect(verEntreno(s, datosCon([nov16(), s])).comparadoCon).toBeNull();
  });
});

describe('gimnasio', () => {
  const entreno = (fecha: Fecha, ...ejercicios: EjercicioGym[]) => sesion(fecha, 'Gimnasio A', [{ tipo: 'gym', ejercicios }]);
  const tarjetas = (s: Sesion, d: Datos) => verEntreno(s, d).tarjetas as TarjetaGym[];

  it('cada serie, el volumen y si fue igual que la otra vez', () => {
    const nov = entreno('2026-11-17', gym('pre:sentadilla', [[12, 102.5], [12, 102.5]]), gym('pre:jalon-pecho', [[12, 60], [11, 60]]));
    const dic = entreno('2026-12-15', gym('pre:sentadilla', [[12, 102.5], [12, 102.5]]), gym('pre:jalon-pecho', [[12, 57.5], [12, 57.5]]), gym('pre:hip-thrust', [[10, 100]]));
    const d = datosCon([nov, dic]);
    expect(verEntreno(dic, d).cifras).toMatchObject({ volumen_kg: 2460 + 1380 + 1000, distancia_m: null, series: 5 });
    expect(tarjetas(dic, d).map((t) => [t.clave, t.igual, t.anteriores.map((s) => [s.reps, s.kg])])).toEqual([
      ['pre:sentadilla', true, [[12, 102.5], [12, 102.5]]],
      ['pre:jalon-pecho', false, [[12, 60], [11, 60]]],
      ['pre:hip-thrust', false, []],
    ]);
  });

  it('en un test, los datos para sus RM, la serie señalada y cuántos tests; sin volumen', () => {
    const s = entreno('2026-11-24', gym('pre:sentadilla', [[5, 117.5], [5, 117.5]]), gym('pre:hip-thrust', [[5, 100]]));
    const serie = ponerTest(s, (s.secciones[0]!.ejercicios[0] as EjercicioGym).series[1]!.id);
    serie.rir = 2;
    const v = verEntreno(s, datosCon([s]));
    expect(v.cifras).toMatchObject({ tests: 1, series: 3, volumen_kg: null });
    const [sentadilla, hip] = v.tarjetas as TarjetaGym[];
    expect(sentadilla).toMatchObject({ test: true, rm: { real: { kg: 117.5 }, estimado: { kg: 117.5, reps: 5, rir: 2 } } });
    expect(sentadilla!.series.map((x) => x.test)).toEqual([false, true]);
    expect(hip).toMatchObject({ test: false, rm: null });
  });

  it('las transiciones, solo su nombre, al final de la sección y sin contar', () => {
    const transicion = base.ejercicios.find((e) => e.tipo_gym === 'transicion')!;
    const s = entreno('2026-12-15', gym(transicion.id, [[5, null], [5, null]], { nombre: transicion.nombre }), gym('pre:sentadilla', [[5, 100]]));
    const v = verEntreno(s, datosCon([s]));
    expect(v.cifras.series).toBe(1);
    expect(v.tarjetas.map((t) => (t.tipo === 'transiciones' ? t.nombres : t.clave))).toEqual(['pre:sentadilla', [transicion.nombre]]);
  });
});

describe('saltos y lanzamientos', () => {
  it('los nulos, en su sitio y fuera de la media', () => {
    const [nov, dic] = [sesion('2026-11-17', 'Saltos', saltar(630, null, 636)), sesion('2026-12-15', 'Saltos', saltar(638, 633, null, 640))];
    const [t] = medidas(dic, datosCon([nov, dic]));
    expect(t!.intentos.map((i) => i.valor)).toEqual([638, 633, null, 640]);
    expect(t).toMatchObject({ nulos: 1, sinTiempo: 0, mejor: { valor: 640 }, media: { valor: 637, diferencia: 4, juicio: 'mejor' } });
  });

  it('solo con nulos no hay marca, y con un solo nulo anterior no hay con qué comparar', () => {
    const [nov, dic] = [sesion('2026-11-17', 'Saltos', saltar(null)), sesion('2026-12-15', 'Saltos', saltar(null, null))];
    const v = verEntreno(dic, datosCon([nov, dic]));
    expect(v.tarjetas[0]).toMatchObject({ nulos: 2, mejor: null, media: { valor: null }, anteriores: [] });
    expect(v.comparadoCon).toBeNull();
  });

  it('una marca de test lleva su etiqueta y cuenta en la cabecera', () => {
    const s = sesion('2026-12-23', 'Test', saltar(681, 656), { es_dia_test: true });
    seriesDeSesion(s)[0]!.serie.es_test = true;
    const v = verEntreno(s, datosCon([s]));
    expect(v.cifras.tests).toBe(1);
    expect(v.tarjetas[0]).toMatchObject({ test: true });
  });

  it('un entreno mixto, el 9 dic de demo_corta.json: por orden, sin distancia ni volumen', () => {
    const d = datosDeDemo();
    const s = d.sesiones.find((x) => x.fecha === '2026-12-09')!;
    const v = verEntreno(s, d);
    expect(v.cifras).toMatchObject({ distancia_m: null, volumen_kg: null, series: 18 });
    expect(v.tarjetas.map((t) => t.seccion)).toEqual(['gym', 'horiz', 'vert', 'lanz']);
    const altura = v.tarjetas[2] as TarjetaAlturas;
    expect(altura).toMatchObject({ salvados: 2, intentos: 6, mejor: { valor: 170 } });
    expect(altura.filas).toEqual([
      { altura_cm: 165, pertiga: null, agarre: null, resultados: ['salvado'] },
      { altura_cm: 170, pertiga: null, agarre: null, resultados: ['fallo', 'salvado'] },
      { altura_cm: 175, pertiga: null, agarre: null, resultados: ['fallo', 'fallo', 'fallo'] },
    ]);
  });

  it('en pértiga, la misma altura con otra pértiga u otro agarre va en otra fila', () => {
    const d = datosDeDemo();
    const s = d.sesiones.find((x) => x.fecha === '2026-12-09')!;
    const suyas = (verEntreno(s, d).tarjetas[2] as TarjetaAlturas).filas.length;
    const saltos = seriesDeSesion(s).flatMap((c) => (c.seccion === 'vert' ? [c.serie as SerieVert] : [])).filter((x) => x.altura_cm === 175);
    Object.assign(saltos[0]!, { pertiga: '4,30 m', agarre: 14 });
    Object.assign(saltos[1]!, { pertiga: '4,30 m', agarre: 14.5 });
    Object.assign(saltos[2]!, { pertiga: '4,30 m', agarre: 14.5 });
    const { filas } = verEntreno(s, d).tarjetas[2] as TarjetaAlturas;
    expect(filas).toHaveLength(suyas + 1);
    expect(filas.slice(-2).map((f) => [f.agarre, f.resultados.length])).toEqual([[14, 1], [14.5, 2]]);
  });

  it('una altura pasada se ve, pero no es un intento; si se vuelve a una altura, sigue en su fila', () => {
    const d = datosDeDemo();
    const s = d.sesiones.find((x) => x.fecha === '2026-12-09')!;
    const series = seriesDeSesion(s).flatMap((c) => (c.seccion === 'vert' ? [c.serie as SerieVert] : []));
    series[0]!.estado = 'pasado';
    series[5]!.altura_cm = 170;
    const t = verEntreno(s, d).tarjetas[2] as TarjetaAlturas;
    expect(t).toMatchObject({ salvados: 1, intentos: 5 });
    expect(t.filas.map((f) => [f.altura_cm, f.resultados.length])).toEqual([[165, 1], [170, 3], [175, 2]]);
  });
});

it('las notas, con el puesto de su serie; un entreno sin nada hecho no tiene tarjetas', () => {
  const s = sesion('2026-12-14', RV, carrera([85, [correr(60, 800), correr(60, 810, { nota: ' Viento ' })]]));
  expect((verEntreno(s, datosCon([s])).tarjetas[0] as TarjetaMedida).notas).toEqual([{ puesto: 2, texto: 'Viento' }]);
  const vacio = sesion('2026-12-14', RV, carrera([85, [correr(60, null, { estado: 'no_realizada' })]]), { duracion_s: null });
  expect(verEntreno(vacio, datosCon([vacio]))).toMatchObject({ tarjetas: [], cifras: { duracion_s: null, distancia_m: null, series: 0 } });
});
