import { cargarEjemplo, datosDeDemo } from './ayuda-pruebas';
import { calcularPR } from './pr';
import { camposDeTest, epley, iniciosPorSerie, masReciente, metodosElegibles, momentoReferencia, pesoPlaneado, redondearA, referenciaVigente, rmVigente, testDeUnaSerie, valorDesdeTest, valorDeTest, valorEn } from './referencias';
import { mapearSeries } from './series';
import type { Referencia, SerieGym, Sesion } from './tipos';

describe('Epley y redondeos', () => {
  it('1RM estimado sin redondear; con 1 repetición, los kg', () => {
    expect(epley(90, 5)).toBeCloseTo(105, 10);
    expect(epley(95, 5)).toBeCloseTo(110.8333, 4);
    expect(epley(100, 1)).toBe(100);
  });

  it('la referencia de un test con Epley se redondea a 0,25', () => {
    expect(valorDesdeTest(95, 5, 'epley')).toBe(110.75);
    expect(valorDesdeTest(95, 5, 'real')).toBe(95);
    expect(valorDesdeTest(120, 1, 'epley')).toBe(120); // con 1 repetición no se aplica Epley
  });

  it('peso planeado: % del RM redondeado a 2,5 kg', () => {
    expect(redondearA(96, 2.5)).toBe(95);
    expect(pesoPlaneado({ modo_plan: 'pct', valor_plan: 80 }, 120)).toBe(95);
    expect(pesoPlaneado({ modo_plan: 'pct', valor_plan: 80 }, 125)).toBe(100);
    expect(pesoPlaneado({ modo_plan: 'kg', valor_plan: 80 }, 120)).toBe(80);
    expect(pesoPlaneado({ modo_plan: 'pct', valor_plan: 80 }, null)).toBeNull();
  });
});

describe('referencia vigente (4.6)', () => {
  const copia = cargarEjemplo();
  const sesion1dic = copia.sesiones[5]!; // 2026-12-01, empieza a las inicio_ms
  const inicios = iniciosPorSerie(copia.sesiones);

  /** Test de sentadilla a 125 kg creado `minutos` después de empezar el entreno del 1-dic. */
  const test125 = (minutos: number): Referencia => ({
    id: 'ref_125', seccion: 'gym', clave: 'pre:sentadilla', valor: 125, metodo: 'real', reps_test: 1,
    serie_id: null, origen: 'test', fecha: '2026-12-01', nota: null, test_gym: null, elecciones: [],
    creado_en: sesion1dic.inicio_ms + minutos * 60000, actualizado_en: sesion1dic.inicio_ms + minutos * 60000,
  });

  it('usa la más reciente anterior a la sesión', () => {
    expect(referenciaVigente(copia.referencias, 'gym', 'pre:sentadilla', sesion1dic, inicios)?.valor).toBe(120);
    expect(referenciaVigente(copia.referencias, 'carrera', '60|1', copia.sesiones[0]!, inicios)?.valor).toBe(748);
    expect(referenciaVigente(copia.referencias, 'carrera', '60|0', copia.sesiones[0]!, inicios)).toBeNull();
  });

  it('una referencia creada durante la sesión no cambia esa sesión', () => {
    const refs = [...copia.referencias, test125(10)];
    expect(referenciaVigente(refs, 'gym', 'pre:sentadilla', sesion1dic, inicios)?.valor).toBe(120);
  });

  it('se aplica desde la sesión siguiente, aunque sea del mismo día', () => {
    const refs = [...copia.referencias, test125(10)];
    const tarde = { fecha: '2026-12-01', inicio_ms: sesion1dic.inicio_ms + 6 * 3600000 };
    expect(referenciaVigente(refs, 'gym', 'pre:sentadilla', tarde, inicios)?.valor).toBe(125);
  });

  it('el pasado no cambia: una referencia de enero no afecta a diciembre', () => {
    const enero: Referencia = { ...test125(0), id: 'ref_enero', valor: 130, fecha: '2027-01-15', creado_en: 1800000000000 };
    expect(referenciaVigente([...copia.referencias, enero], 'gym', 'pre:sentadilla', sesion1dic, inicios)?.valor).toBe(120);
  });

  it('una referencia sin fecha cuenta como anterior a todo', () => {
    const sinFecha: Referencia = { ...test125(0), id: 'ref_sin_fecha', clave: 'pre:press-banca', fecha: null, creado_en: 1900000000000 };
    expect(referenciaVigente([sinFecha], 'gym', 'pre:press-banca', copia.sesiones[0]!, inicios)?.id).toBe('ref_sin_fecha');
  });
});

describe('momento de una referencia que viene de una serie: el inicio de su sesión (4.6)', () => {
  // Caso: hoy (13-dic) se añaden a posteriori dos entrenos del 2-dic, uno a las 10:00
  // con un test de sentadilla de 125 kg y otro a las 18:00. Las dos marcas se apuntan
  // hoy (creado_en del 13-dic), pero el test fue el 2-dic a las 10:00.
  // Los dos entrenos son copias del «Pierna + saltos» del 1-dic del ejemplo, movidas al 2-dic.
  const HOY = new Date(2026, 11, 13, 21, 0).getTime();
  const A_LAS_10 = new Date(2026, 11, 2, 10, 0).getTime();
  const A_LAS_18 = new Date(2026, 11, 2, 18, 0).getTime();

  /** Copia del entreno del 1-dic con otro id, otras series y la fecha y hora dadas. */
  function copiaDel1dic(base: Sesion, id: string, inicio_ms: number): Sesion {
    const s = mapearSeries(structuredClone(base), (serie) => ({ ...serie, id: `${serie.id}-${id}` }));
    return { ...s, id, fecha: '2026-12-02', inicio_ms, fin_ms: inicio_ms + 3_600_000, creado_en: HOY, actualizado_en: HOY };
  }

  /** Convierte la primera serie de sentadilla en un test de 1 repetición y crea su referencia, apuntada hoy. */
  function testDeSentadilla(sesion: Sesion, kg: number, idRef: string): Referencia {
    const sec = sesion.secciones[0]!;
    if (sec.tipo !== 'gym') throw new Error('se esperaba gimnasio');
    const serie: SerieGym = sec.ejercicios[0]!.series[0]!;
    Object.assign(serie, { es_test: true, reps: 1, kg, estado: 'hecha' });
    return {
      id: idRef, seccion: 'gym', clave: 'pre:sentadilla', valor: kg, metodo: 'real', reps_test: 1,
      serie_id: serie.id, origen: 'test', fecha: sesion.fecha, nota: null, test_gym: null, elecciones: [], creado_en: HOY, actualizado_en: HOY,
    };
  }

  function escenario() {
    const copia = cargarEjemplo();
    const manana = copiaDel1dic(copia.sesiones[5]!, 'ses_2dic_10h', A_LAS_10);
    const tarde = copiaDel1dic(copia.sesiones[5]!, 'ses_2dic_18h', A_LAS_18);
    const test125 = testDeSentadilla(manana, 125, 'ref_2dic_10h');
    copia.sesiones.push(manana, tarde);
    copia.referencias.push(test125);
    return { copia, manana, tarde, test125, inicios: iniciosPorSerie(copia.sesiones) };
  }

  it('el momento del test es las 10:00 del 2-dic, no la hora a la que se apuntó', () => {
    const { test125, inicios } = escenario();
    expect(test125.creado_en).toBeGreaterThan(A_LAS_18); // con creado_en no contaría para las 18:00
    expect(momentoReferencia(test125, inicios)).toBe(A_LAS_10);
  });

  it('el test de las 10:00 es la referencia vigente del entreno de las 18:00, no la de su propio entreno', () => {
    const { copia, manana, tarde, inicios } = escenario();
    expect(referenciaVigente(copia.referencias, 'gym', 'pre:sentadilla', tarde, inicios)?.valor).toBe(125);
    expect(referenciaVigente(copia.referencias, 'gym', 'pre:sentadilla', manana, inicios)?.valor).toBe(120);
  });

  it('PR: un test de 123 a las 18:00 no supera al de 125 de las 10:00', () => {
    const { copia, tarde } = escenario();
    const test123 = testDeSentadilla(tarde, 123, 'ref_2dic_18h');
    copia.referencias.push(test123);
    const prs = calcularPR(copia.sesiones, copia.referencias);
    expect(prs.has(test123.serie_id!)).toBe(false);
    expect(prs.has(copia.referencias.find((r) => r.id === 'ref_2dic_10h')!.serie_id!)).toBe(true); // 125 > 120
  });

  // --- El RM escrito a mano ---

  /** Un RM de sentadilla escrito a mano con esa fecha, en ese instante. */
  const aMano = (valor: number, fecha: string | null, creado_en: number): Referencia => ({
    id: `ref_mano_${valor}`, seccion: 'gym', clave: 'pre:sentadilla', valor, metodo: 'manual', reps_test: null,
    serie_id: null, origen: 'entreno', fecha, nota: null, test_gym: null, elecciones: [], creado_en, actualizado_en: creado_en,
  });
  const DIA_SIGUIENTE = { fecha: '2026-12-03', inicio_ms: new Date(2026, 11, 3, 18, 0).getTime() };

  /** El RM con el que calculan el entreno de las 10:00 (el del test de 125), el de las 18:00 y el del día siguiente. */
  function rmDelDia(...marcas: Referencia[]): (number | undefined)[] {
    const { copia, manana, tarde, inicios } = escenario();
    const refs = [...copia.referencias, ...marcas];
    return [manana, tarde, DIA_SIGUIENTE].map((s) => referenciaVigente(refs, 'gym', 'pre:sentadilla', s, inicios)?.valor);
  }

  it('escrito a mitad del entreno y antes del test: cuenta en ese entreno; después manda el test', () => {
    const rm = aMano(122, '2026-12-02', A_LAS_10 + 20 * 60_000);
    expect(rmDelDia(rm)).toEqual([122, 125, 125]);
    const { copia, test125 } = escenario();
    expect(calcularPR(copia.sesiones, [...copia.referencias, rm]).has(test125.serie_id!)).toBe(true); // 125 > 122
  });

  it('escrito después del test: manda en todos los entrenos de ese día y en los siguientes', () => {
    const rm = aMano(130, '2026-12-02', HOY + 60_000);
    expect(rmDelDia(rm)).toEqual([130, 130, 130]);
    const { copia, test125 } = escenario();
    expect(calcularPR(copia.sesiones, [...copia.referencias, rm]).has(test125.serie_id!)).toBe(false); // 125 < 130
  });

  it('dos a mano del mismo día: la última que se escribió, aunque sea peor', () => {
    expect(rmDelDia(aMano(130, '2026-12-02', HOY + 60_000), aMano(128, '2026-12-02', HOY + 120_000))).toEqual([128, 128, 128]);
  });

  it('con fecha de hoy no cuenta en un entreno del 2-dic; sin fecha, cuenta como la más antigua', () => {
    expect(rmDelDia(aMano(130, '2026-12-13', HOY))).toEqual([120, 125, 125]);
    expect(rmDelDia(aMano(130, null, HOY))).toEqual([120, 125, 125]);
  });

  it('si la serie de la referencia ya no está, cuenta su creado_en', () => {
    const { test125 } = escenario();
    expect(momentoReferencia(test125, new Map())).toBe(HOY);
  });
});

describe('los tres RM de un test (4.6)', () => {
  const test = (kg: number, reps: number, rir: number | null) => testDeUnaSerie({ kg, reps, rir });
  const rms = (kg: number, reps: number, rir: number | null) => (['real', 'epley', 'epley_rir'] as const).map((m) => valorDeTest(test(kg, reps, rir), m));

  it('3 × 110 con RIR 1: 110 kg, 121 kg y 124,75 kg', () => {
    expect(rms(110, 3, 1)).toEqual([110, 121, 124.75]);
  });

  it('con 1 repetición y RIR 2 sí se estima; si entre las dos es 1, son los kg', () => {
    expect(rms(100, 1, 2)).toEqual([100, 100, 110]);
    expect(rms(100, 1, 0)).toEqual([100, 100, 100]);
  });

  it('con RIR 0 los dos estimados coinciden; sin apuntarlo, no hay estimado con RIR', () => {
    expect(rms(110, 3, 0)).toEqual([110, 121, 121]);
    expect(rms(110, 3, null)).toEqual([110, 121, null]);
  });

  it('sin estimado (calistenia) solo queda el real', () => {
    const lastre = { real: { kg: 20, reps: 5 }, estimado: null };
    expect((['real', 'epley', 'epley_rir'] as const).map((m) => valorDeTest(lastre, m))).toEqual([20, null, null]);
  });

  it('entre qué se puede elegir: los tres con RIR; con RIR 0 o sin apuntarlo, un solo estimado; si da los mismos kg, nada', () => {
    expect(metodosElegibles(test(110, 3, 1))).toEqual(['real', 'epley', 'epley_rir']);
    expect(metodosElegibles(test(100, 1, 2))).toEqual(['real', 'epley', 'epley_rir']);
    expect(metodosElegibles(test(110, 3, 0))).toEqual(['real', 'epley_rir']);
    expect(metodosElegibles(test(110, 3, null))).toEqual(['real', 'epley']);
    for (const rir of [null, 0]) expect(metodosElegibles(test(120, 1, rir))).toEqual(['real']);
    expect(metodosElegibles({ real: { kg: 20, reps: 5 }, estimado: null })).toEqual(['real']);
    // 1 × 120 sin RIR no se estima, pero 5 × 110 del mismo test sí.
    expect(metodosElegibles({ real: { kg: 120, reps: 1 }, estimado: { kg: 110, reps: 5, rir: null } })).toEqual(['real', 'epley']);
  });

  it('cada sesión usa la última elección que ya contaba al empezar', () => {
    const [ref] = datosDeDemo().referencias.filter((r) => r.serie_id !== null);
    const elecciones = [{ metodo: 'epley_rir' as const, desde_ms: null }, { metodo: 'real' as const, desde_ms: 1000 }, { metodo: 'epley' as const, desde_ms: 2000 }];
    const conTres = { ...ref!, ...camposDeTest(test(110, 3, 1), elecciones) };
    expect([0, 999, 1000, 1999, 2000, Infinity].map((en) => valorEn(conTres, en))).toEqual([124.75, 124.75, 110, 110, 121, 121]);
    expect(conTres.valor).toBe(121); // el de la última
    const aMano = datosDeDemo().referencias.find((r) => r.valor === 748)!;
    expect(valorEn(aMano, 0)).toBe(748);
  });

  it('con dos tests del mismo entreno, la vigente es la mejor en ese momento', () => {
    const d = datosDeDemo();
    const ref = d.referencias.find((r) => r.serie_id !== null)!;
    const T = new Date(2026, 11, 22, 18, 0).getTime();
    const a = { ...ref, id: 'a', ...camposDeTest(test(110, 3, 1), [{ metodo: 'epley_rir', desde_ms: null }, { metodo: 'real', desde_ms: T }]) };
    const b = { ...ref, id: 'b', ...camposDeTest(test(115, 1, null), [{ metodo: 'real', desde_ms: null }]) };
    const inicios = iniciosPorSerie(d.sesiones);
    const rm = (fecha: string, inicio_ms: number) => rmVigente([a, b], 'pre:sentadilla', { fecha, inicio_ms }, inicios);
    expect(rm('2026-12-12', T - 10 * 86_400_000)).toBe(124.75);
    expect(rm('2026-12-22', T)).toBe(115);
    expect(masReciente([a, b], inicios)!.id).toBe('b');
  });

  it('al corregir el test se conservan las elecciones, con los kg nuevos', () => {
    const elecciones = [{ metodo: 'epley_rir' as const, desde_ms: null }, { metodo: 'real' as const, desde_ms: 1000 }];
    expect(camposDeTest(test(112.5, 3, 1), elecciones)).toEqual({ test_gym: test(112.5, 3, 1), elecciones, metodo: 'real', valor: 112.5 });
    expect(camposDeTest(test(112.5, 3, 1), elecciones.slice(0, 1))).toMatchObject({ metodo: 'epley_rir', valor: 127.5 });
  });

  it('si se quita el RIR, «con RIR» pasa a «sin RIR»; sin estimado, a real', () => {
    const conRir = [{ metodo: 'epley_rir' as const, desde_ms: null }];
    expect(camposDeTest(test(110, 3, null), conRir)).toMatchObject({ metodo: 'epley', valor: 121, elecciones: [{ metodo: 'epley', desde_ms: null }] });
    expect(camposDeTest({ real: { kg: 20, reps: 5 }, estimado: null }, conRir)).toMatchObject({ metodo: 'real', valor: 20 });
  });
});
