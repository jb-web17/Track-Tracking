import { cargarEjemplo, datosDeDemo, ponerTest } from './ayuda-pruebas';
import { instanteLocal } from './fechas';
import { aplicarPR, calcularPR, prsDeGimnasio, recalcularPR } from './pr';
import { camposDeTest, testDeUnaSerie } from './referencias';
import { mapearSeries, seriesDeSesion } from './series';
import type { CopiaSeguridad, MetodoRM, Referencia, SerieCarrera, SerieGym, SeriesDeTest, SerieVert } from './tipos';

/** Mapa id de serie → pr de todas las sesiones. */
function prPorSerie(copia: Pick<CopiaSeguridad, 'sesiones'>): Map<string, boolean> {
  return new Map(copia.sesiones.flatMap((s) => seriesDeSesion(s).map((c) => [c.serie.id, c.serie.pr] as const)));
}

describe('PR sobre la copia de referencia', () => {
  it('al recalcular salen exactamente los pr que trae guardados', () => {
    const copia = cargarEjemplo();
    const guardados = prPorSerie(copia);
    const recalculados = prPorSerie(recalcularPR(copia));
    expect(recalculados).toEqual(guardados);
    expect([...guardados.values()].filter(Boolean)).toHaveLength(4);
  });

  it('si se borran todos los pr, el recálculo los recupera', () => {
    const copia = cargarEjemplo();
    const limpia = { ...copia, sesiones: aplicarPR(copia.sesiones, new Set()) };
    expect([...prPorSerie(limpia).values()].some(Boolean)).toBe(false);
    expect(prPorSerie(recalcularPR(limpia))).toEqual(prPorSerie(copia));
  });

  it('son los cuatro PR esperados', () => {
    const copia = cargarEjemplo();
    const prs = calcularPR(copia.sesiones, copia.referencias);
    expect([...prs].sort()).toEqual(
      [
        'ser_8f2c6ec8-cc41-69a3-ae3a-2b7fdfe01893', // 60 m en 7,42 (mejora el 7,48 escrito a mano)
        'ser_4fd58dbe-7bdc-968b-7afb-2c68774b15d7', // peso 6 kg completo, 14,81 m
        'ser_597a1ecf-fcf0-0fec-b91e-e9e5efe09f07', // longitud 12 apoyos con clavos, 6,52 m
        'ser_1a4f44f9-a651-1445-b9f3-635cf88c422b', // altura con clavos, 1,85 m
      ].sort(),
    );
  });
});

describe('reglas del PR', () => {
  it('igualar la mejor marca anterior no es PR (el 7,48 del 23-nov iguala la referencia)', () => {
    const prs = calcularPR(cargarEjemplo().sesiones, cargarEjemplo().referencias);
    expect(prs.has('ser_6513270e-269e-0d37-f2a7-4de452e6b438')).toBe(false);
  });

  it('al borrar una sesión, la siguiente pasa a ser la primera marca de su clave y deja de ser PR', () => {
    const copia = cargarEjemplo();
    copia.sesiones = copia.sesiones.filter((s) => s.fecha !== '2026-11-24'); // borro «Pierna + saltos» del 24-nov
    const prs = calcularPR(copia.sesiones, copia.referencias);
    expect(prs.has('ser_597a1ecf-fcf0-0fec-b91e-e9e5efe09f07')).toBe(false); // longitud 6,52
    expect(prs.has('ser_1a4f44f9-a651-1445-b9f3-635cf88c422b')).toBe(false); // altura 1,85
    expect(prs.has('ser_8f2c6ec8-cc41-69a3-ae3a-2b7fdfe01893')).toBe(true); // el 60 m no depende de esa sesión
  });

  it('en altura, cada número de apoyos tiene sus PR', () => {
    const copia = cargarEjemplo();
    const salvada = (fecha: string, cm: number): SerieVert =>
      copia.sesiones.filter((s) => s.fecha === fecha).flatMap(seriesDeSesion).flatMap((c) => (c.seccion === 'vert' ? [c.serie as SerieVert] : [])).find((s) => s.altura_cm === cm && s.estado === 'salvado')!;
    const esPR = (s: SerieVert) => calcularPR(copia.sesiones, copia.referencias).has(s.id);
    salvada('2026-12-01', 170).apoyos = 5;
    expect(esPR(salvada('2026-12-01', 170))).toBe(false); // la primera con 5 apoyos: no hay con qué compararla
    salvada('2026-11-24', 160).apoyos = 5;
    expect(esPR(salvada('2026-12-01', 170))).toBe(true); // mejora el 1,60 con 5, aunque con 9 ya había 1,80
    expect(esPR(salvada('2026-12-01', 185))).toBe(true); // el de 9 apoyos, también
  });

  it('una serie con vallas nunca es PR en entreno y no cuenta para la clave sin vallas', () => {
    const copia = cargarEjemplo();
    const sec = copia.sesiones[4]!.secciones[0]!; // 30-nov, carrera
    if (sec.tipo !== 'carrera') throw new Error('se esperaba carrera');
    const s742 = sec.ejercicios[0]!.bloques[0]!.series[0]! as SerieCarrera;
    s742.vallas = { n: 5, altura_mm: 914, separacion_cm: 850 };
    const prs = calcularPR(copia.sesiones, copia.referencias);
    expect(prs.has(s742.id)).toBe(false);
    // Sin el 7,42, lo mejor de ese día en 60|1 es 7,48: iguala la referencia, no es PR.
    expect([...prs].some((id) => sec.ejercicios[0]!.bloques[0]!.series.some((s) => s.id === id))).toBe(false);
  });

  it('las sesiones en borrador no cuentan', () => {
    const copia = cargarEjemplo();
    copia.sesiones[4]!.estado = 'borrador'; // la del 7,42
    expect(calcularPR(copia.sesiones, copia.referencias).has('ser_8f2c6ec8-cc41-69a3-ae3a-2b7fdfe01893')).toBe(false);
  });
});

describe('PR de gimnasio: solo por test y con su referencia (sección 7, regla 7)', () => {
  /** Convierte la primera serie de sentadilla del 1-dic en un test de 1 repetición con `kg`. */
  function conTestDeSentadilla(kg: number, crearReferencia: boolean) {
    const copia = cargarEjemplo();
    const sesion = copia.sesiones[5]!; // 2026-12-01 «Pierna + saltos»
    const sec = sesion.secciones[0]!;
    if (sec.tipo !== 'gym') throw new Error('se esperaba gimnasio');
    const serie: SerieGym = sec.ejercicios[0]!.series[0]!;
    Object.assign(serie, { es_test: true, reps: 1, kg });
    if (crearReferencia) {
      const ref: Referencia = {
        id: 'ref_test', seccion: 'gym', clave: 'pre:sentadilla', valor: kg, metodo: 'real', reps_test: 1,
        serie_id: serie.id, origen: 'test', fecha: sesion.fecha, nota: null, test_gym: null, elecciones: [],
        creado_en: sesion.inicio_ms + 600000, actualizado_en: sesion.inicio_ms + 600000,
      };
      copia.referencias.push(ref);
    }
    return { copia, serie };
  }

  it('un test que supera la referencia anterior (120 kg) es PR', () => {
    const { copia, serie } = conTestDeSentadilla(125, true);
    expect(calcularPR(copia.sesiones, copia.referencias).has(serie.id)).toBe(true);
  });

  it('un test que no la supera no es PR', () => {
    const { copia, serie } = conTestDeSentadilla(120, true);
    expect(calcularPR(copia.sesiones, copia.referencias).has(serie.id)).toBe(false);
  });

  it('si no se creó la referencia, la serie de test no cuenta', () => {
    const { copia, serie } = conTestDeSentadilla(125, false);
    expect(calcularPR(copia.sesiones, copia.referencias).has(serie.id)).toBe(false);
  });

  it('una serie normal, por pesada que sea, no es PR', () => {
    const { copia, serie } = conTestDeSentadilla(140, false);
    serie.es_test = false;
    expect(calcularPR(copia.sesiones, copia.referencias).has(serie.id)).toBe(false);
  });
});

describe('gimnasio: se compara lo mismo con lo mismo (sección 7, regla 7)', () => {
  type Hecho = [kg: number, reps: number, rir?: number | null, metodo?: MetodoRM];

  /**
   * Un test de sentadilla por entreno, en orden: el del 24 nov, el del 1 dic y
   * ese mismo repetido el 3. `aMano`: un RM escrito antes; el ejemplo trae 120 kg.
   */
  function tests(hechos: readonly Hecho[], aMano: number | null = null, cambiar: (t: SeriesDeTest) => SeriesDeTest = (t) => t) {
    const copia = cargarEjemplo();
    const [nov24, dic1] = ['2026-11-24', '2026-12-01'].map((f) => copia.sesiones.find((s) => s.fecha === f)!);
    const inicio_ms = instanteLocal('2026-12-03', 18, 0);
    const dic3 = { ...mapearSeries(dic1!, (s) => ({ ...s, id: `${s.id}-dic3` })), id: 'ses_dic3', fecha: '2026-12-03', inicio_ms, creado_en: inicio_ms };
    copia.sesiones.push(dic3);
    const rm = copia.referencias.find((r) => r.clave === 'pre:sentadilla')!;
    copia.referencias = copia.referencias.filter((r) => r !== rm);
    if (aMano !== null) copia.referencias.push({ ...rm, valor: aMano, metodo: 'manual', reps_test: null, test_gym: null, elecciones: [] });
    const ids = hechos.map(([kg, reps, rir = null, metodo = 'real'], i) => {
      const sesion = [nov24!, dic1!, dic3][i]!;
      const serie = ponerTest(sesion, seriesDeSesion(sesion)[0]!.serie.id);
      Object.assign(serie, { kg, reps, rir });
      copia.referencias.push({
        ...rm, id: `ref_test_${i}`, reps_test: reps, serie_id: serie.id, origen: 'test', fecha: sesion.fecha, creado_en: sesion.inicio_ms,
        ...camposDeTest(cambiar(testDeUnaSerie({ kg, reps, rir })), [{ metodo, desde_ms: null }]),
      });
      return serie.id;
    });
    const prs = prsDeGimnasio(copia.sesiones, copia.referencias);
    expect([...calcularPR(copia.sesiones, copia.referencias)].filter((id) => ids.includes(id)).sort()).toEqual([...prs.keys()].sort());
    return ids.map((id) => {
      const pr = prs.get(id);
      return pr ? `${pr.tipo} ${pr.valor}` : null;
    });
  }

  it('5 × 105 guardado como real y luego 5 × 100 como estimado (116,75): no mejora ni en real ni en estimado', () => {
    expect(tests([[105, 5, null, 'real'], [100, 5, null, 'epley']])).toEqual([null, null]);
  });

  it('se compara con los anteriores uno a uno: ganar solo al último no basta', () => {
    // 8 × 105 sin RIR (133) · 5 × 100 con RIR 2 (116,75 y 123,25) · 5 × 102,5 con RIR 2 (119,5 y 126,5).
    expect(tests([[105, 8], [100, 5, 2], [102.5, 5, 2]])).toEqual([null, null, null]);
    expect(tests([[100, 5, 2], [100, 5, 3]])).toEqual([null, 'estimado 126.75']); // los dos con RIR: 126,75 contra 123,25
  });

  it('empezar a apuntar el RIR no da un PR: si uno de los dos no lo tiene, se compara sin él', () => {
    expect(tests([[100, 5], [100, 5, 3]])).toEqual([null, null]);
    expect(tests([[100, 5, 3], [102.5, 5]])).toEqual([null, 'real 102.5']);
  });

  it('PR real si levanta más, aunque el estimado sea menor; si no, PR estimado', () => {
    expect(tests([[105, 5], [110, 1], [107.5, 5]])).toEqual([null, 'real 110', 'estimado 125.5']);
  });

  it('una marca a mano cuenta para los dos: con 120, un 3 × 110 con RIR 1 es PR estimado; con 121, no', () => {
    expect(tests([[110, 3, 1]], 120)).toEqual(['estimado 124.75']); // sin RIR, 121 > 120
    expect(tests([[110, 3, 1]], 121)).toEqual([null]);
    expect(tests([[122.5, 1]], 120)).toEqual(['real 122.5']);
  });

  it('da igual con qué RM se calculen los %', () => {
    for (const metodo of ['real', 'epley', 'epley_rir'] as const) expect(tests([[110, 3, 1, metodo]], 120)).toEqual(['estimado 124.75']);
  });

  it('calistenia, sin estimado: solo se compara el real', () => {
    const sinEstimado = (t: SeriesDeTest) => ({ ...t, estimado: null });
    expect(tests([[20, 5], [20, 8], [22.5, 3]], null, sinEstimado)).toEqual([null, null, 'real 22.5']);
  });

  it('el test de 125 kg de la demo es PR real sobre los 120 de antes', () => {
    const { sesiones, referencias } = datosDeDemo();
    expect([...prsDeGimnasio(sesiones, referencias).values()]).toEqual([{ tipo: 'real', valor: 125 }]);
  });

  it('con dos tests del ejercicio en un mismo entreno (de antes del esquema 6), una sola insignia', () => {
    const d = datosDeDemo();
    const ref = d.referencias.find((r) => r.serie_id !== null)!;
    const del9 = d.sesiones.find((s) => s.fecha === '2026-12-09')!;
    const otra = ponerTest(del9, seriesDeSesion(del9)[1]!.serie.id); // 5 × 95: 110,75 estimado
    Object.assign(otra, { kg: 110 }); // 128,25 estimado: también superaría los 120
    d.referencias.push({ ...ref, id: 'ref_otra', serie_id: otra.id, ...camposDeTest(testDeUnaSerie({ kg: 110, reps: 5, rir: null }), [{ metodo: 'epley', desde_ms: null }]) });
    expect([...prsDeGimnasio(d.sesiones, d.referencias)]).toEqual([[ref.serie_id, { tipo: 'real', valor: 125 }]]);
  });
});
