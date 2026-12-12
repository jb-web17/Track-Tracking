import { cargarEjemplo } from './ayuda-pruebas';
import { epley, objetivoCarrera, pesoPlaneado, redondearA, referenciaVigente, valorDesdeTest } from './referencias';
import type { Referencia } from './tipos';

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

  /** Test de sentadilla a 125 kg creado `minutos` después de empezar el entreno del 1-dic. */
  const test125 = (minutos: number): Referencia => ({
    id: 'ref_125', seccion: 'gym', clave: 'pre:sentadilla', valor: 125, metodo: 'real', reps_test: 1,
    serie_id: null, origen: 'test', fecha: '2026-12-01', nota: null,
    creado_en: sesion1dic.inicio_ms + minutos * 60000, actualizado_en: sesion1dic.inicio_ms + minutos * 60000,
  });

  it('usa la más reciente anterior a la sesión', () => {
    expect(referenciaVigente(copia.referencias, 'gym', 'pre:sentadilla', sesion1dic)?.valor).toBe(120);
    expect(referenciaVigente(copia.referencias, 'carrera', '60|1', copia.sesiones[0]!)?.valor).toBe(748);
    expect(referenciaVigente(copia.referencias, 'carrera', '60|0', copia.sesiones[0]!)).toBeNull();
  });

  it('una referencia creada durante la sesión no cambia esa sesión', () => {
    const refs = [...copia.referencias, test125(10)];
    expect(referenciaVigente(refs, 'gym', 'pre:sentadilla', sesion1dic)?.valor).toBe(120);
  });

  it('se aplica desde la sesión siguiente, aunque sea del mismo día', () => {
    const refs = [...copia.referencias, test125(10)];
    const tarde = { fecha: '2026-12-01', inicio_ms: sesion1dic.inicio_ms + 6 * 3600000 };
    expect(referenciaVigente(refs, 'gym', 'pre:sentadilla', tarde)?.valor).toBe(125);
  });

  it('el pasado no cambia: una referencia de enero no afecta a diciembre', () => {
    const enero: Referencia = { ...test125(0), id: 'ref_enero', valor: 130, fecha: '2027-01-15', creado_en: 1800000000000 };
    expect(referenciaVigente([...copia.referencias, enero], 'gym', 'pre:sentadilla', sesion1dic)?.valor).toBe(120);
  });

  it('una referencia sin fecha cuenta como anterior a todo', () => {
    const sinFecha: Referencia = { ...test125(0), id: 'ref_sin_fecha', clave: 'pre:press-banca', fecha: null, creado_en: 1900000000000 };
    expect(referenciaVigente([sinFecha], 'gym', 'pre:press-banca', copia.sesiones[0]!)?.id).toBe('ref_sin_fecha');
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
