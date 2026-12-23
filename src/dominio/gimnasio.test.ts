// Lo que Gimnasio hace con el entreno (5.1, 6 y 8), con ejemplo_v1.json: el
// «Pierna + saltos» del 1 dic (sentadilla 5×95, 95, 92,5, 92,5 y 90 con plan de
// 5 al 80 % de 120 kg, y peso muerto rumano 3 × 8 × 80). Lo que el archivo no
// trae (series pendientes, transición, RM de otro) se cambia en la propia prueba.
import { datosDeDemo, datosDelEjemplo, ponerTest } from './ayuda-pruebas';
import { esTransicion } from './catalogo';
import { instanteLocal } from './fechas';
import {
  alternarTest,
  buscarSerie,
  cambiarDescanso,
  cambiarModo,
  confirmarSerie,
  cumplePlan,
  dejarSerie,
  deshacerSerie,
  ejerciciosGym,
  elegirRir,
  elegirRpe,
  esTestGym,
  eliminarSerie,
  insertarSeries,
  intensidadMedia,
  moverReps,
  moverValor,
  planDePartida,
  planearSerie,
  quitarEjercicio,
  rmVigentes,
  siguientePendiente,
  siguienteSinSeries,
  volumenDe,
  type Plan,
} from './gimnasio';
import { pesoPlaneado } from './referencias';
import { seriesDeLaSemanaAnterior } from './resumen';
import { mapearSeries } from './series';
import { contarPendientes, moverInicio, progresoSeccion } from './sesion';
import type { Datos, EjercicioGym, SerieGym, Sesion } from './tipos';
import { validarDatos } from './validacion';

const [S1, S2, S3, S4, S5] = [
  'ser_c2216b02-fc24-1d0b-c9d4-88b1cfbf3360',
  'ser_3d4882a5-ce5b-2a92-31f5-1707da45e18a',
  'ser_cda6c6fd-bd68-5167-6693-4036d17e4497',
  'ser_7e26f36a-8483-f8b8-332d-d3313a0b9965',
  'ser_fd56a926-076b-3e36-bb23-13f55b06258e',
] as const;
const RUMANO_1 = 'ser_78e4b98d-4787-f93b-ca44-eb860726e25c';

const deFecha = (d: Datos, fecha: string): Sesion => structuredClone(d.sesiones.find((s) => s.fecha === fecha && s.secciones.some((x) => x.tipo === 'gym'))!);
const del1dic = () => deFecha(datosDelEjemplo(), '2026-12-01');

/** El 1 dic antes de empezar: todas las series de gimnasio, pendientes. */
const sinHacer = () =>
  mapearSeries(del1dic(), (s, seccion) => (seccion === 'gym' ? ({ ...s, estado: 'pendiente', reps: null, kg: null, rpe: null } as SerieGym) : s));

const serie = (s: Sesion, id: string) => buscarSerie(s, id)!.serie;
const ej = (s: Sesion, i: number): EjercicioGym => ejerciciosGym(s)[i]!;

describe('RM vigente y peso planeado (4.6 y 5.1)', () => {
  it('80 % de 120 → 95 kg en sentadilla; 80 % de 80 → 65 kg en press banca', () => {
    const d = datosDelEjemplo();
    const rm = rmVigentes(d, del1dic());
    expect(rm('pre:sentadilla')).toBe(120);
    expect(pesoPlaneado(serie(del1dic(), S1), rm(ej(del1dic(), 0).rm_de_id))).toBe(95);

    const tren = deFecha(d, '2026-11-26');
    expect(pesoPlaneado(ej(tren, 0).series[0]!, rmVigentes(d, tren)('pre:press-banca'))).toBe(65);
  });

  it('con el RM de otro ejercicio (rm_de_id), el % sale del suyo', () => {
    const d = datosDelEjemplo();
    const s = del1dic();
    ej(s, 1).rm_de_id = 'pre:sentadilla'; // peso muerto rumano con el RM de la sentadilla
    expect(pesoPlaneado({ modo_plan: 'pct', valor_plan: 60 }, rmVigentes(d, s)(ej(s, 1).rm_de_id))).toBe(72.5); // 72 → 72,5
  });

  it('sin RM no hay peso que proponer', () => {
    const rm = rmVigentes(datosDelEjemplo(), del1dic())('pre:peso-muerto-rumano');
    expect(rm).toBeNull();
    expect(pesoPlaneado({ modo_plan: 'pct', valor_plan: 80 }, rm)).toBeNull();
  });

  it('un test no cambia los pesos de su propio entreno, tampoco si al editarlo se mueve de día', () => {
    const d = datosDeDemo(); // el 9 dic, test de 125 kg sobre un RM de 120
    const del9 = deFecha(d, '2026-12-09');
    expect(rmVigentes(d, del9)('pre:sentadilla')).toBe(120);
    const movido = moverInicio(del9, '2026-12-12', instanteLocal('2026-12-12', 18, 0));
    expect(rmVigentes(d, movido)('pre:sentadilla')).toBe(120);
    const otro = { ...movido, secciones: [] }; // un entreno posterior, que no es el del test
    expect(rmVigentes(d, otro)('pre:sentadilla')).toBe(125);
  });
});

describe('cifras de Gimnasio (8)', () => {
  it('1 dic: 2.325 + 1.920 = 4.245 kg y 8 de 8 series', () => {
    const s = del1dic();
    expect(ejerciciosGym(s).map(volumenDe)).toEqual([2325, 1920]);
    expect(progresoSeccion(s.secciones.find((x) => x.tipo === 'gym')!)).toEqual({ hechas: 8, total: 8 });
  });

  it('% medio del RM: 93 de 120 kg = 77,5 %; sin RM o sin series hechas, nada', () => {
    expect(intensidadMedia(ej(del1dic(), 0), 120)).toBeCloseTo(0.775, 10);
    expect(intensidadMedia(ej(del1dic(), 1), null)).toBeNull();
    expect(intensidadMedia(ej(sinHacer(), 0), 120)).toBeNull();
  });

  it('una serie de transición no suma volumen ni % medio', () => {
    const s = del1dic();
    for (const x of ej(s, 1).series) x.kg = null;
    expect(volumenDe(ej(s, 1))).toBe(0);
    expect(intensidadMedia(ej(s, 1), 120)).toBeNull();
  });

  it('columna «anterior»: la sentadilla del 1 dic enseña la del 24 nov', () => {
    const anterior = seriesDeLaSemanaAnterior(datosDelEjemplo(), del1dic(), 'gym', 0) as SerieGym[];
    expect(anterior.map((x) => [x.reps, x.kg])).toEqual([[5, 90], [5, 90], [5, 87.5], [5, 87.5], [5, 85]]);
  });
});

describe('color: si la serie cumple el plan (volumen planeado)', () => {
  it('5 × 95 con plan 5 × 95, sí; 5 × 92,5 y 5 × 90, no', () => {
    const s = del1dic();
    expect([S1, S2, S3, S4, S5].map((id) => cumplePlan(serie(s, id), 95))).toEqual([true, true, false, false, false]);
  });

  it('menos reps con más peso también cumple si llega al volumen', () => {
    expect(cumplePlan({ ...serie(del1dic(), S1), reps: 4, kg: 120 }, 95)).toBe(true); // 480 ≥ 475
    expect(cumplePlan({ ...serie(del1dic(), S1), reps: 4, kg: 110 }, 95)).toBe(false); // 440
  });

  it('sin RM no hay plan con el que comparar; una pendiente tampoco tiene color', () => {
    expect(cumplePlan(serie(del1dic(), S1), null)).toBeNull();
    expect(cumplePlan(serie(sinHacer(), S1), 95)).toBeNull();
  });

  it('en transición, y en calistenia sin lastre, mandan las reps', () => {
    const base = serie(del1dic(), S1);
    const transicion = { ...base, modo_plan: 'kg', valor_plan: 0, kg: null } as SerieGym;
    expect([4, 5, 6].map((reps) => cumplePlan({ ...transicion, reps }, 0))).toEqual([false, true, true]);
    const dominadas = { ...base, modo_plan: 'kg', valor_plan: 0, kg: 0 } as SerieGym;
    expect([4, 5].map((reps) => cumplePlan({ ...dominadas, reps }, 0))).toEqual([false, true]);
    expect(cumplePlan({ ...dominadas, reps: 5, kg: 10 }, 0)).toBe(true);
  });
});

describe('hacer las series (6)', () => {
  it('confirmar: con lo del plan o con lo escrito; un segundo toque no hace nada', () => {
    const s = confirmarSerie(sinHacer(), S1, { reps: 5, kg: 95 });
    expect(serie(s, S1)).toMatchObject({ estado: 'hecha', reps: 5, kg: 95, rpe: null, reps_plan: 5, modo_plan: 'pct', valor_plan: 80 });
    expect(confirmarSerie(s, S1, { reps: 3, kg: 60 })).toBe(s);
    expect(contarPendientes(s)).toBe(contarPendientes(sinHacer()) - 1);
  });

  it('0 reps no confirma', () => {
    const s = sinHacer();
    expect(confirmarSerie(s, S1, { reps: 0, kg: 95 })).toBe(s);
  });

  it('deshacer: vuelve a pendiente sin números y sigue siendo un test si lo era', () => {
    const conTest = del1dic();
    Object.assign(ponerTest(conTest, S1), { rir: 1 });
    const s = deshacerSerie(conTest, S1);
    expect(serie(s, S1)).toMatchObject({ estado: 'pendiente', reps: null, kg: null, rpe: null, rir: null, es_test: true });
    expect(deshacerSerie(s, S1)).toBe(s); // ya estaba pendiente
  });

  it('«No realizada» y «Dejar pendiente»: sin números y deja de ser test', () => {
    const conTest = del1dic();
    Object.assign(ponerTest(conTest, S1), { rir: 1 });
    for (const estado of ['no_realizada', 'pendiente'] as const) {
      expect(serie(dejarSerie(conTest, S1, estado), S1)).toMatchObject({ estado, reps: null, kg: null, rpe: null, rir: null, es_test: false });
    }
  });

  it('siguiente pendiente: la primera, la de detrás y la de otro ejercicio; al final, ninguna', () => {
    const s = sinHacer();
    expect(siguientePendiente(s)).toBe(S1);
    expect(siguientePendiente(s, S1)).toBe(S2);
    expect(siguientePendiente(s, S5)).toBe(RUMANO_1);
    expect(siguientePendiente(s, ej(s, 1).series.at(-1)!.id)).toBeNull(); // no vuelve al principio
    expect(siguientePendiente(confirmarSerie(s, S2, { reps: 5, kg: 95 }), S1)).toBe(S3); // se salta la hecha
    expect(siguientePendiente(del1dic())).toBeNull();
  });

  it('RPE: solo en una serie hecha, y el mismo otra vez lo quita', () => {
    const s = elegirRpe(del1dic(), S1, 8);
    expect(serie(s, S1).rpe).toBe(8);
    expect(serie(elegirRpe(s, S1, 9), S1).rpe).toBe(9);
    expect(serie(elegirRpe(s, S1, 8), S1).rpe).toBeNull();
    expect(serie(elegirRpe(sinHacer(), S1, 8), S1).rpe).toBeNull();
  });

  it('RIR: de 0 a 4 en una serie hecha con kg; el mismo otra vez lo quita, y al corregir la serie se puede conservar', () => {
    const s = elegirRir(del1dic(), S1, 0);
    expect(serie(s, S1).rir).toBe(0);
    expect(serie(elegirRir(s, S1, 2), S1).rir).toBe(2);
    expect(serie(elegirRir(s, S1, 0), S1).rir).toBeNull();
    expect(serie(elegirRir(sinHacer(), S1, 1), S1).rir).toBeNull();
    const sinLastre = del1dic();
    Object.assign(ej(sinLastre, 0).series[0]!, { kg: 0 });
    expect(serie(elegirRir(sinLastre, S1, 1), S1).rir).toBeNull();
    expect(serie(confirmarSerie(deshacerSerie(s, S1), S1, { reps: 5, kg: 97.5, rir: 0 }), S1)).toMatchObject({ kg: 97.5, rir: 0, rpe: null });
  });

  it('«Test de este ejercicio»: solo ese, y las dos veces si sale dos veces (4.5)', () => {
    const esTest = (s: Sesion) => ejerciciosGym(s).map((e) => e.es_test);
    const s = del1dic();
    const [SENTADILLA] = [ej(s, 0).ejercicio_id];
    ejerciciosGym(s).push({ ...structuredClone(ej(s, 0)), series: [] });
    const con = alternarTest(s, SENTADILLA);
    expect([esTest(s), esTest(con), esTest(alternarTest(con, SENTADILLA))]).toEqual([[false, false, false], [true, false, true], [false, false, false]]);
    expect([esTestGym(s, SENTADILLA), esTestGym(con, SENTADILLA)]).toEqual([false, true]);
  });

  it('apagarlo conserva los RIR, pero ninguna serie sigue siendo el test', () => {
    const con = del1dic();
    Object.assign(ponerTest(con, S1), { rir: 1 });
    const sin = alternarTest(con, ej(con, 0).ejercicio_id);
    expect(serie(sin, S1)).toMatchObject({ rir: 1, es_test: false });
    expect(serie(alternarTest(sin, ej(con, 0).ejercicio_id), S1).rir).toBe(1);
  });
});

describe('planear las series', () => {
  const plan: Plan = { reps_plan: 3, modo_plan: 'kg', valor_plan: 100 };

  it('insertar debajo: pendiente, con su plan, y las demás no se mueven', () => {
    const s = insertarSeries(del1dic(), 0, 1, plan, ['ser_nueva']);
    expect(ej(s, 0).series.map((x) => x.id)).toEqual([S1, 'ser_nueva', S2, S3, S4, S5]);
    expect(serie(s, 'ser_nueva')).toEqual({ id: 'ser_nueva', estado: 'pendiente', es_test: false, nota: null, pr: false, ...plan, reps: null, kg: null, rpe: null, rir: null });
  });

  it('el plan se aplica a esta serie y, si se pide, a las siguientes pendientes de su ejercicio', () => {
    const base = confirmarSerie(sinHacer(), S4, { reps: 5, kg: 95 });
    const solo = planearSerie(base, S3, (p) => moverReps(p, -2), false);
    expect(ej(solo, 0).series.map((x) => x.reps_plan)).toEqual([5, 5, 3, 5, 5]);
    const todas = planearSerie(base, S3, (p) => moverReps(p, -2), true);
    expect(ej(todas, 0).series.map((x) => x.reps_plan)).toEqual([5, 5, 3, 5, 3]); // la 4 está hecha
    expect(ej(todas, 1).series.map((x) => x.reps_plan)).toEqual([8, 8, 8]); // otro ejercicio
  });

  it('eliminar una serie', () => {
    expect(ej(eliminarSerie(del1dic(), S2), 0).series.map((x) => x.id)).toEqual([S1, S3, S4, S5]);
  });

  it('límites de reps, % y kg', () => {
    expect(moverReps({ ...plan, reps_plan: 1 }, -1).reps_plan).toBe(1);
    expect(moverReps({ ...plan, reps_plan: 50 }, 1).reps_plan).toBe(50);
    const pct = (v: number): Plan => ({ reps_plan: 5, modo_plan: 'pct', valor_plan: v });
    expect([moverValor(pct(30), -1), moverValor(pct(100), 1), moverValor(pct(80), 1)].map((p) => p.valor_plan)).toEqual([30, 100, 81]);
    expect([moverValor(plan, 1), moverValor(plan, -1), moverValor({ ...plan, valor_plan: 0 }, -1)].map((p) => p.valor_plan)).toEqual([102.5, 97.5, 0]);
  });

  it('de % a kg y vuelta: el mismo peso, y el mismo % si era múltiplo de 5', () => {
    const ochenta: Plan = { reps_plan: 5, modo_plan: 'pct', valor_plan: 80 };
    const enKg = cambiarModo(ochenta, 'kg', 120);
    expect(enKg).toEqual({ reps_plan: 5, modo_plan: 'kg', valor_plan: 95 });
    expect(cambiarModo(enKg, 'pct', 120)).toEqual(ochenta); // 95 de 120 es el 79,2 %, pero el 80 % da los mismos kg
    for (const rm of [80, 120, 125]) {
      for (let v = 30; v <= 100; v += 5) {
        expect(cambiarModo(cambiarModo({ ...ochenta, valor_plan: v }, 'kg', rm), 'pct', rm).valor_plan).toBe(v);
      }
    }
    expect(cambiarModo({ ...plan, valor_plan: 100 }, 'pct', 120).valor_plan).toBe(83); // 83,3 %: ningún múltiplo de 5 da 100 kg
    expect(cambiarModo({ ...plan, valor_plan: 20 }, 'pct', 120).valor_plan).toBe(30); // mínimo
  });

  it('sin RM no se puede pasar a %', () => {
    expect(cambiarModo(plan, 'pct', null)).toBe(plan);
    expect(cambiarModo(plan, 'kg', 120)).toBe(plan); // ya estaba en kg
  });

  it('valores de partida de «+ Series»', () => {
    const vacio = (s: Sesion, i: number): EjercicioGym => ({ ...ej(s, i), series: [] });
    const s = del1dic();
    expect(planDePartida(vacio(s, 0), false, 120)).toEqual({ series: 3, plan: { reps_plan: 5, modo_plan: 'pct', valor_plan: 80 } });
    expect(planDePartida(vacio(s, 1), false, null)).toEqual({ series: 3, plan: { reps_plan: 8, modo_plan: 'kg', valor_plan: 20 } });
    expect(planDePartida(vacio(s, 1), true, null)).toEqual({ series: 3, plan: { reps_plan: 5, modo_plan: 'kg', valor_plan: 0 } });
    expect(planDePartida(ej(s, 1), false, null)).toEqual({ series: 1, plan: { reps_plan: 8, modo_plan: 'kg', valor_plan: 80 } }); // como la última
    expect(planDePartida(ej(s, 0), false, null)).toEqual({ series: 1, plan: { reps_plan: 5, modo_plan: 'kg', valor_plan: 90 } }); // % sin RM: los kg de la última
  });
});

describe('ejercicios del entreno', () => {
  it('el descanso pasa por la lista y vuelve a empezar; el catálogo no cambia', () => {
    let s = del1dic(); // sentadilla: 3:00
    const vistos: number[] = [];
    for (let i = 0; i < 7; i++) {
      s = cambiarDescanso(s, 0);
      vistos.push(ej(s, 0).descanso_s);
    }
    expect(vistos).toEqual([240, 300, 60, 90, 120, 150, 180]);
    expect(ej(s, 1).descanso_s).toBe(120);
    ej(s, 0).descanso_s = 75; // uno que no está en la lista va al siguiente
    expect(ej(cambiarDescanso(s, 0), 0).descanso_s).toBe(90);
  });

  it('quitar un ejercicio; con el último desaparece la sección (4.4)', () => {
    const uno = quitarEjercicio(del1dic(), 0);
    expect(ejerciciosGym(uno).map((e) => e.ejercicio_id)).toEqual(['pre:peso-muerto-rumano']);
    const ninguno = quitarEjercicio(uno, 0);
    expect(ninguno.secciones.map((x) => x.tipo)).toEqual(del1dic().secciones.map((x) => x.tipo).filter((t) => t !== 'gym'));
    expect(quitarEjercicio(uno, 5)).toBe(uno);
  });

  it('el siguiente ejercicio sin series, para encadenar la hoja «+ Series»', () => {
    const s = del1dic();
    expect(siguienteSinSeries(s)).toBeNull();
    ej(s, 1).series = [];
    expect(siguienteSinSeries(s)).toBe(1);
    expect(siguienteSinSeries(s, 2)).toBeNull();
  });

  it('transición: lo dice el rol del catálogo', () => {
    const { ejercicios } = datosDelEjemplo();
    expect(esTransicion(ejercicios, 'pre:saltos-cajon')).toBe(true);
    expect(esTransicion(ejercicios, 'pre:sentadilla')).toBe(false);
  });

  it('lo que sale de estas funciones pasa la validación del contrato', () => {
    const d = datosDelEjemplo();
    let s: Sesion = { ...sinHacer(), estado: 'borrador', fin_ms: null, duracion_s: null, es_dia_test: true };
    s = confirmarSerie(s, S1, { reps: 5, kg: 97.25 });
    s = alternarTest(elegirRir(elegirRpe(s, S1, 9), S1, 2), ej(s, 0).ejercicio_id);
    s = insertarSeries(s, 0, 2, cambiarModo(serie(s, S2), 'kg', 120), ['ser_a', 'ser_b']);
    s = dejarSerie(cambiarDescanso(s, 1), RUMANO_1, 'no_realizada');
    expect(validarDatos({ ...d, sesiones: d.sesiones.map((x) => (x.id === s.id ? s : x)) })).toEqual([]);
  });
});
