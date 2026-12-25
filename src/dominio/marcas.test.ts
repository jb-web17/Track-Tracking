// Marcas (4.6), sobre ejemplo_v1.json y demo_corta.json. Lo que no traen (dos
// marcas el mismo día, un entreno en curso) se cambia dentro de cada prueba.
import { datosDeDemo, datosDelEjemplo, ponerMetodo } from './ayuda-pruebas';
import { aplicarEdicion } from './edicion';
import { instanteLocal } from './fechas';
import { cumplePlan } from './gimnasio';
import { aplicarMarca, avisosRM, claveDe, elegirRM, elegirRMDesdeAhora, leerClave, momentoDeEleccion, serieDeMarca, tarjetasDeMarcas, type CambioDeMarca } from './marcas';
import { camposDeTest, pesoPlaneado } from './referencias';
import { seriesDeSesion } from './series';
import type { Datos, Referencia, SeccionId, SerieCarrera, SerieGym, Sesion } from './tipos';
import { validarDatos } from './validacion';

const AHORA = instanteLocal('2026-12-13', 21, 0);

const aMano = (cambios: Partial<Referencia>): Referencia => ({
  id: 'ref_nueva', creado_en: AHORA, actualizado_en: AHORA, seccion: 'gym', clave: 'pre:sentadilla', valor: 125, metodo: 'manual',
  reps_test: null, serie_id: null, origen: 'entreno', fecha: '2026-12-13', nota: null, test_gym: null, elecciones: [], ...cambios,
});

const tarjeta = (d: Datos, clave: string) => tarjetasDeMarcas(d).find((x) => x.clave === clave)!;

function bien(d: Datos, cambio: CambioDeMarca) {
  const r = aplicarMarca(d, cambio, AHORA);
  if (!r.ok) throw new Error(`${r.error} ${JSON.stringify(r.errores ?? [])}`);
  return r;
}

/** Las marcas de carrera y saltos que ganan o pierden el PR: «2026-11-30: 742, no». */
const prs = (r: ReturnType<typeof bien>) =>
  r.repercusion.prs.map((p) => {
    const s = p.serie.serie as Partial<SerieCarrera & { distancia_cm: number }>;
    return `${p.sesion.fecha}: ${s.tiempo_cs ?? s.distancia_cm}, ${p.esPR ? 'sí' : 'no'}`;
  });

describe('la clave y sus campos', () => {
  it('ida y vuelta, una de cada forma', () => {
    const claves: [SeccionId, string][] = [
      ['gym', 'pre:sentadilla'],
      ['carrera', '60|1'],
      ['carrera', '110|0|10|1067|914'],
      ['horiz', 'pre:salto-longitud|12|1'],
      ['vert', 'pre:salto-altura|9|0'],
      ['lanz', 'pre:lanz-peso|6000|c'],
      ['lanz', 'pre:balon-medicinal-atras|4000|p'],
    ];
    for (const [seccion, clave] of claves) expect(claveDe(seccion, leerClave(seccion, clave))).toBe(clave);
    expect(leerClave('carrera', '110|0|10|1067|914')).toMatchObject({ distancia_m: 110, clavos: false, vallas: { n: 10, altura_mm: 1067, separacion_cm: 914 } });
  });

  it('sin ejercicio, sin distancia o sin peso no hay clave', () => {
    const vacia = { ...leerClave('gym', 'x'), ejercicio_id: null };
    for (const seccion of ['gym', 'carrera', 'horiz', 'vert', 'lanz'] as const) expect(claveDe(seccion, vacia)).toBeNull();
    expect(claveDe('lanz', { ...vacia, ejercicio_id: 'pre:disco' })).toBeNull();
  });
});

describe('las tarjetas', () => {
  it('una por clave: la sentadilla con su RM vigente y sus dos marcas, la más reciente primero', () => {
    const d = datosDeDemo();
    const s = tarjeta(d, 'pre:sentadilla');
    expect([s.principal!.valor, s.marcas.map((r) => r.valor), s.mejorId]).toEqual([125, [125, 120], null]);
    const conMarca = tarjetasDeMarcas(d).filter((x) => x.principal !== null);
    expect(conMarca.map((x) => x.clave).sort()).toEqual(['60|1', 'pre:press-banca', 'pre:sentadilla']);
  });

  it('el RM es el más reciente, aunque no sea el mejor: se dice cuál lo es', () => {
    const d = datosDeDemo();
    d.referencias.push(aMano({ valor: 115, fecha: '2026-12-12' }));
    const s = tarjeta(d, 'pre:sentadilla');
    expect([s.principal!.valor, s.marcas.map((r) => r.valor)]).toEqual([115, [115, 125, 120]]);
    expect(d.referencias.find((r) => r.id === s.mejorId)!.valor).toBe(125);
  });

  it('en carrera manda la mejor, y al lado la mejor hecha en un entreno', () => {
    const d = datosDeDemo();
    expect(tarjeta(d, '60|1')).toMatchObject({ principal: { valor: 748 }, mejorId: null, enEntreno: { valor: 742, fecha: '2026-12-07' } });
    d.referencias.push(aMano({ seccion: 'carrera', clave: '60|1', valor: 760, fecha: '2026-12-12' }));
    const s = tarjeta(d, '60|1');
    expect([s.principal!.valor, s.marcas.map((r) => r.valor)]).toEqual([748, [760, 748]]);
  });

  it('si la mejor del entreno ya es una de las marcas, no se repite', () => {
    const d = datosDeDemo();
    d.referencias.push(aMano({ seccion: 'carrera', clave: '60|1', valor: 742, metodo: 'real', serie_id: tarjeta(d, '60|1').enEntreno!.serie_id, fecha: '2026-12-07' }));
    expect(tarjeta(d, '60|1').enEntreno).toBeNull();
  });

  it('sin ninguna marca guardada también sale lo mejor de los entrenos, con la serie de la que viene', () => {
    const d = datosDelEjemplo();
    const ocho = tarjeta(d, 'pre:salto-longitud|8|0');
    expect(ocho).toMatchObject({ seccion: 'horiz', principal: null, marcas: [], enEntreno: { valor: 618, fecha: '2026-12-01' } });
    expect(serieDeMarca(ocho.enEntreno!, d.sesiones)).toMatchObject({ sesion: { fecha: '2026-12-01' }, ctx: { serie: { distancia_cm: 618 } } });
    expect(tarjeta(d, '150|1')).toMatchObject({ seccion: 'carrera', principal: null, enEntreno: { valor: 1790, fecha: '2026-11-28' } });
    // En gimnasio solo cuentan los tests.
    expect(tarjetasDeMarcas(d).filter((x) => x.seccion === 'gym').every((x) => x.principal !== null && x.enEntreno === null)).toBe(true);
    // Al guardar una a mano, pasa a ser una tarjeta con las dos.
    d.referencias.push(aMano({ seccion: 'horiz', clave: 'pre:salto-longitud|8|0', valor: 630, fecha: '2026-06-01' }));
    expect(tarjeta(d, 'pre:salto-longitud|8|0')).toMatchObject({ principal: { valor: 630 }, enEntreno: { valor: 618 } });
  });

  it('las marcas sin fecha van al final', () => {
    const d = datosDeDemo();
    d.referencias.unshift(aMano({ valor: 130, fecha: null }));
    expect(tarjeta(d, 'pre:sentadilla').marcas.map((r) => r.valor)).toEqual([125, 120, 130]);
  });

  it('qué ejercicios sacan sus % de ese RM; los archivados y los que usan el suyo, no', () => {
    const d = datosDeDemo();
    const base = d.ejercicios.find((e) => e.id === 'pre:sentadilla')!;
    const variante = (id: string, cambios: object) => ({ ...base, id, nombre: id, base_id: 'pre:sentadilla', predefinido: false, ...cambios });
    d.ejercicios = [base, variante('usr:a', {}), variante('usr:b', { rm_propio: true }), variante('usr:c', { archivado: true })];
    expect(tarjeta(d, 'pre:sentadilla').usan.map((e) => e.id)).toEqual(['usr:a']);
  });
});

it('cambiar de RM varias veces sin entrenar entre medias deja solo la última elección', () => {
  const d = datosDeDemo();
  const test_gym = { real: { kg: 95, reps: 5 }, estimado: { kg: 95, reps: 5, rir: null } };
  const ref = aMano({ reps_test: 5, ...camposDeTest(test_gym, [{ metodo: 'epley', desde_ms: null }]) });
  const real = elegirRMDesdeAhora(ref, 'real', d.sesiones, null, AHORA);
  expect([real.valor, real.elecciones]).toEqual([95, [{ metodo: 'epley', desde_ms: null }, { metodo: 'real', desde_ms: AHORA }]]);
  // Vuelve al de antes sin dejar rastro.
  expect(elegirRMDesdeAhora(real, 'epley', d.sesiones, null, AHORA + 5000)).toEqual(ref);
  // Con un entreno entre medias, ese sigue con el real.
  const entreno = { ...d.sesiones[0]!, inicio_ms: AHORA + 1000 };
  expect(elegirRMDesdeAhora(real, 'epley', [...d.sesiones, entreno], null, AHORA + 5000).elecciones).toHaveLength(3);
});

describe('la marca de un test', () => {
  const delTest = (d: Datos) => d.referencias.find((r) => r.serie_id !== null)!;

  it('se sabe de qué entreno y de qué serie viene; una a mano, de ninguno', () => {
    const d = datosDeDemo();
    const s = serieDeMarca(delTest(d), d.sesiones)!;
    expect([s.sesion.fecha, s.ctx.serie]).toMatchObject(['2026-12-09', { reps: 1, kg: 125 }]);
    expect(serieDeMarca(aMano({}), d.sesiones)).toBeNull();
  });

  it('de estimada a real con 5 × 95: de 110,75 a 95 kg desde ese momento, y sigue enlazada', () => {
    const test_gym = { real: { kg: 95, reps: 5 }, estimado: { kg: 95, reps: 5, rir: null } };
    const ref = aMano({ reps_test: 5, serie_id: 'ser_x', ...camposDeTest(test_gym, [{ metodo: 'epley', desde_ms: null }]) });
    const real = elegirRM(ref, 'real', AHORA);
    expect(real).toEqual({ ...ref, valor: 95, metodo: 'real', elecciones: [{ metodo: 'epley', desde_ms: null }, { metodo: 'real', desde_ms: AHORA }] });
    expect(elegirRM(real, 'epley', AHORA)).toEqual(ref); // dos cambios en el mismo entreno: cuenta el último
    expect(elegirRM(real, 'epley', AHORA + 1000).elecciones.map((e) => e.metodo)).toEqual(['epley', 'real', 'epley']);
    expect(elegirRM(real, 'real', AHORA + 1000)).toBe(real);
    expect(elegirRM(real, 'epley_rir', AHORA + 1000)).toMatchObject({ metodo: 'epley', valor: 110.75 }); // sin RIR no hay «con RIR»
    const manual = aMano({});
    expect(elegirRM(manual, 'real', AHORA)).toBe(manual);
  });

  it('desde cuándo cuenta: el inicio del entreno en curso; sin él, o si es a posteriori, ahora', () => {
    const inicio_ms = AHORA - 3_600_000;
    const enCurso = { ...datosDelEjemplo().sesiones[0]!, estado: 'borrador' as const, inicio_ms, creado_en: inicio_ms };
    expect([momentoDeEleccion(null, AHORA), momentoDeEleccion(enCurso, AHORA), momentoDeEleccion({ ...enCurso, creado_en: AHORA - 1000 }, AHORA)]).toEqual([AHORA, inicio_ms, AHORA]);
  });

  it('corregir la serie en su entreno mueve la marca: 5 × 100 estimado es 116,75 kg', () => {
    const d = datosDeDemo();
    const ref = delTest(d);
    ponerMetodo(ref, 'epley');
    const copia = structuredClone(serieDeMarca(ref, d.sesiones)!.sesion);
    Object.assign(seriesDeSesion(copia).find((c) => c.serie.id === ref.serie_id)!.serie, { reps: 5, kg: 100 });
    const r = aplicarEdicion(d, copia, AHORA);
    if (!r.ok) throw new Error(r.error);
    expect(r.datos.referencias.find((x) => x.id === ref.id)).toMatchObject({ valor: 116.75, serie_id: ref.serie_id });
  });
});

describe('guardar y borrar una marca: lo que cambia en los entrenos (7, regla 5)', () => {
  const sesenta = (cambios: Partial<Referencia>) => aMano({ seccion: 'carrera', clave: '60|1', ...cambios });

  it('60 m en 7,40 s del 20 jun: el 7,42 del 30 nov deja de ser PR; con 7,45 lo sigue siendo', () => {
    const d = datosDelEjemplo();
    const r = bien(d, { guardar: sesenta({ valor: 740, fecha: '2026-06-20' }) });
    expect(prs(r)).toEqual(['2026-11-30: 742, no']);
    expect(r.sesiones.map((s) => s.fecha)).toEqual(['2026-11-30']);
    expect(r.repercusion.afectados).toEqual([]); // una marca de carrera no calcula nada
    expect(prs(bien(d, { guardar: sesenta({ valor: 745, fecha: '2026-06-20' }) }))).toEqual([]);
  });

  it('escribir a mano el 7,42 del mismo 30 nov le quita el PR al entreno', () => {
    expect(prs(bien(datosDelEjemplo(), { guardar: sesenta({ valor: 742, fecha: '2026-11-30' }) }))).toEqual(['2026-11-30: 742, no']);
  });

  it('borrar la marca de 7,48: el 7,42 sigue siendo PR, porque ya había otra de antes', () => {
    const d = datosDelEjemplo();
    const r = bien(d, { borrar: d.referencias.find((x) => x.clave === '60|1')!.id });
    expect(r.repercusion.prs).toEqual([]);
    expect(r.datos.referencias).toHaveLength(d.referencias.length - 1);
  });

  it('RM de sentadilla de 125 kg del 25 nov: cambia el 1 dic, no el 24 nov', () => {
    const d = datosDelEjemplo();
    expect(bien(d, { guardar: aMano({ fecha: '2026-11-25' }) }).repercusion.afectados).toEqual([{ rm: 125, entrenos: 1 }]);
  });

  it('borrar el RM de sentadilla: dos entrenos se quedan sin él', () => {
    const d = datosDelEjemplo();
    const rm = d.referencias.find((r) => r.clave === 'pre:sentadilla')!;
    expect(bien(d, { borrar: rm.id }).repercusion.afectados).toEqual([{ rm: null, entrenos: 2 }]);
  });

  it('pasarla a otro ejercicio cuenta los entrenos de los dos', () => {
    const d = datosDelEjemplo();
    const rm = d.referencias.find((r) => r.clave === 'pre:sentadilla')!;
    // El rumano de los dos entrenos no tenía RM: ahora calcula con 120. La sentadilla se queda sin él.
    expect(bien(d, { guardar: { ...rm, clave: 'pre:peso-muerto-rumano', metodo: 'manual', reps_test: null, test_gym: null, elecciones: [] } }).repercusion.afectados).toEqual([
      { rm: null, entrenos: 2 },
      { rm: 120, entrenos: 2 },
    ]);
  });

  it('longitud con 12 apoyos y clavos, 6,60 m del 4 jul: el 6,52 del 1 dic deja de ser PR', () => {
    const r = bien(datosDelEjemplo(), { guardar: aMano({ seccion: 'horiz', clave: 'pre:salto-longitud|12|1', valor: 660, fecha: '2026-07-04' }) });
    expect(prs(r)).toEqual(['2026-12-01: 652, no']);
  });

  it('si no es válida no cambia nada', () => {
    const d = datosDelEjemplo();
    const antes = structuredClone(d);
    expect(aplicarMarca(d, { guardar: aMano({ clave: 'pre:no-existe' }) }, AHORA).ok).toBe(false);
    expect(aplicarMarca(d, { guardar: aMano({ valor: 97.3 }) }, AHORA).ok).toBe(false);
    expect(d).toEqual(antes);
    expect(validarDatos(d)).toEqual([]);
  });
});

describe('lo que se dice antes de guardar un RM', () => {
  /** El entreno del 1 dic del ejemplo, en curso y sin RM: sentadilla con 5 × 90 y 5 × 95 hechas, y una pendiente, todas al 80 %. */
  function enCurso(): { d: Datos; sesion: Sesion; series: SerieGym[] } {
    const d = datosDelEjemplo();
    d.referencias = d.referencias.filter((r) => r.clave !== 'pre:sentadilla');
    const sesion = d.sesiones.find((s) => s.fecha === '2026-12-01')!;
    Object.assign(sesion, { estado: 'borrador', fin_ms: null, duracion_s: null });
    const gym = sesion.secciones.find((s) => s.tipo === 'gym')!;
    if (gym.tipo !== 'gym') throw new Error('se esperaba gimnasio');
    const e = gym.ejercicios.find((x) => x.ejercicio_id === 'pre:sentadilla')!;
    e.series = e.series.slice(0, 3).map((s) => ({ ...s, reps_plan: 5, modo_plan: 'pct', valor_plan: 80 }));
    Object.assign(e.series[0]!, { reps: 5, kg: 90 });
    Object.assign(e.series[1]!, { reps: 5, kg: 95 });
    Object.assign(e.series[2]!, { estado: 'pendiente', reps: null, kg: null, rpe: null });
    return { d, sesion, series: e.series };
  }

  it('cuenta en el entreno en curso: la pendiente pasa a 95 kg y las hechas se comparan con el peso nuevo', () => {
    const { d, sesion, series } = enCurso();
    expect(avisosRM(d, sesion, aMano({ valor: 120, fecha: '2026-12-01' }))).toEqual([{ tipo: 'en_curso', pendientes: 1, hechas: 2, kg: 95 }]);
    const plan = pesoPlaneado(series[2]!, 120);
    expect([plan, cumplePlan(series[0]!, plan), cumplePlan(series[1]!, plan)]).toEqual([95, false, true]);
  });

  it('con pesos distintos en las pendientes no se dice uno solo', () => {
    const { d, sesion, series } = enCurso();
    series.push({ ...series[2]!, id: 'ser_otra', valor_plan: 70 });
    expect(avisosRM(d, sesion, aMano({ valor: 120, fecha: '2026-12-01' }))).toEqual([{ tipo: 'en_curso', pendientes: 2, hechas: 2, kg: null }]);
  });

  it('el entreno en curso es de antes: no cuenta en él', () => {
    const { d, sesion } = enCurso();
    expect(avisosRM(d, sesion, aMano({ valor: 120, fecha: '2026-12-13' }))).toEqual([{ tipo: 'no_cuenta', fecha: '2026-12-01' }]);
  });

  it('al cambiar de RM: en directo cuenta en el entreno en curso; en uno añadido a posteriori, no', () => {
    const { d, sesion } = enCurso();
    const test_gym = { real: { kg: 110, reps: 3 }, estimado: { kg: 110, reps: 3, rir: 1 } };
    const marca = aMano({ fecha: '2026-11-25', reps_test: 3, ...camposDeTest(test_gym, [{ metodo: 'epley_rir', desde_ms: null }]) });
    d.referencias.push(marca);
    const avisos = (creado_en: number) => {
      const s = { ...sesion, creado_en };
      return avisosRM(d, s, elegirRM(marca, 'real', momentoDeEleccion(s, AHORA)));
    };
    expect(avisos(sesion.inicio_ms)).toEqual([{ tipo: 'en_curso', pendientes: 1, hechas: 2, kg: 87.5 }]); // 80 % de 110
    expect(avisos(AHORA)).toEqual([{ tipo: 'no_cuenta', fecha: '2026-12-01' }]);
  });

  it('hay otra marca más reciente: el RM sigue siendo esa', () => {
    const avisos = avisosRM(datosDeDemo(), null, aMano({ valor: 130, fecha: '2026-11-20' }));
    expect(avisos).toMatchObject([{ tipo: 'sigue_otro', rm: { valor: 125, fecha: '2026-12-09' } }]);
  });

  it('nada que decir si es el más reciente y no hay entreno en curso, ni en las demás secciones', () => {
    expect(avisosRM(datosDeDemo(), null, aMano({}))).toEqual([]);
    expect(avisosRM(datosDeDemo(), null, aMano({ seccion: 'carrera', clave: '60|1', valor: 740, fecha: '2026-01-01' }))).toEqual([]);
  });
});
