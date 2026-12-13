import { cargarEjemplo } from './ayuda-pruebas';
import { calcularPR } from './pr';
import { epley, iniciosPorSerie, momentoReferencia, objetivoCarrera, pesoPlaneado, redondearA, referenciaVigente, valorDesdeTest } from './referencias';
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
    serie_id: null, origen: 'test', fecha: '2026-12-01', nota: null,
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
      serie_id: serie.id, origen: 'test', fecha: sesion.fecha, nota: null, creado_en: HOY, actualizado_en: HOY,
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

  it('una marca a mano del 2-dic apuntada hoy sigue usando su creado_en: no cuenta para las 18:00', () => {
    const { copia, tarde, inicios } = escenario();
    copia.referencias = copia.referencias.filter((r) => r.id !== 'ref_2dic_10h');
    const aMano: Referencia = { ...testDeSentadilla(structuredClone(tarde), 130, 'ref_a_mano'), serie_id: null, metodo: 'manual' };
    expect(momentoReferencia(aMano, inicios)).toBe(HOY);
    expect(referenciaVigente([...copia.referencias, aMano], 'gym', 'pre:sentadilla', tarde, inicios)?.valor).toBe(120);
  });

  it('si la serie de la referencia ya no está, cuenta su creado_en', () => {
    const { test125 } = escenario();
    expect(momentoReferencia(test125, new Map())).toBe(HOY);
  });
});

describe('objetivo de carrera (5.2)', () => {
  const copia = cargarEjemplo();
  const ref60 = copia.referencias[2]!; // 60|1 = 7,48

  it('test / intensidad, con la referencia de esa distancia y calzado', () => {
    expect(objetivoCarrera({ objetivo_cs: null, distancia_m: 60, vallas: null }, 85, ref60, copia.ajustes)).toBe(880);
  });

  it('sin referencia, usa el objetivo por defecto de ajustes', () => {
    expect(objetivoCarrera({ objetivo_cs: null, distancia_m: 150, vallas: null }, 85, null, copia.ajustes)).toBe(2353);
    expect(objetivoCarrera({ objetivo_cs: null, distancia_m: 400, vallas: null }, 85, null, copia.ajustes)).toBeNull();
  });

  it('manda el objetivo manual y las vallas no tienen objetivo', () => {
    expect(objetivoCarrera({ objetivo_cs: 900, distancia_m: 60, vallas: null }, 85, ref60, copia.ajustes)).toBe(900);
    expect(objetivoCarrera({ objetivo_cs: null, distancia_m: 60, vallas: { n: 5, altura_mm: 914, separacion_cm: 850 } }, 85, ref60, copia.ajustes)).toBeNull();
  });
});
