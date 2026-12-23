import { cargarEjemplo } from './ayuda-pruebas';
import { aplicarPR, calcularPR, recalcularPR } from './pr';
import { seriesDeSesion } from './series';
import type { CopiaSeguridad, Referencia, SerieCarrera, SerieGym, SerieVert } from './tipos';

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
