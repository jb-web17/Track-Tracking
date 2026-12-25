// Editar y borrar entrenos guardados (4.4.1), sobre las dos copias de prueba:
// ejemplo_v1.json (sin marcas que vengan de una serie) y demo_corta.json (con
// una: el test de sentadilla de 125 kg del 9-dic, que es PR sobre los 120 kg
// escritos a mano). Los cambios de cada prueba se hacen sobre una copia.
import { es } from '../textos/es';
import { datosDeDemo, datosDelEjemplo, ponerMetodo, ponerTest } from './ayuda-pruebas';
import { aplicarEdicion, aplicarTerminar, borrarSesion, hayCambios, hayCambiosFuera } from './edicion';
import { fechaLocal, instanteLocal } from './fechas';
import { alternarTest, ejerciciosGym, rmVigentes } from './gimnasio';
import { elegirRM, momentoDeEleccion } from './marcas';
import { eleccionesDePartida, estimarCon, testsSinMarca } from './marcasDeTest';
import { camposDeTest, iniciosPorSerie, pesoPlaneado, referenciaVigente, testDeUnaSerie } from './referencias';
import { mapearSeries, marcaDeSerie, seriesDeSesion } from './series';
import { moverInicio } from './sesion';
import type { Datos, EjercicioGym, MetodoRM, Referencia, SerieGym, Sesion } from './tipos';

const AHORA = new Date(2026, 11, 13, 21, 0).getTime();
const TEST_125 = 'ser_f38b2ffc-80a4-df5a-51c9-bc701e7ea419';
const REF_125 = (d: Datos) => d.referencias.find((r) => r.serie_id === TEST_125 || r.valor === 125)!;

/** Copia de trabajo del entreno guardado de esa fecha (como la que abre el modo edición). */
function copiaDe(datos: Datos, fecha: string): Sesion {
  return structuredClone(datos.sesiones.find((s) => s.fecha === fecha && s.estado === 'guardada')!);
}

function serie<T = SerieGym>(sesion: Sesion, id: string): T {
  return seriesDeSesion(sesion).find((c) => c.serie.id === id)!.serie as T;
}

/** id de serie → pr, de todas las sesiones. */
function prs(d: Datos): Map<string, boolean> {
  return new Map(d.sesiones.flatMap((s) => seriesDeSesion(s).map((c) => [c.serie.id, c.serie.pr] as const)));
}

function bien(r: ReturnType<typeof aplicarEdicion>) {
  if (!r.ok) throw new Error(`se esperaba ok: ${r.error} ${JSON.stringify(r.errores ?? [])}`);
  return r;
}

describe('editar un entreno guardado (4.4.1)', () => {
  it('cambiar el comentario solo escribe esa sesión y no avisa de nada (ejemplo_v1)', () => {
    const d = datosDelEjemplo();
    const copia = copiaDe(d, '2026-12-01');
    copia.comentario = 'Corregido';
    const r = bien(aplicarEdicion(d, copia, AHORA));
    expect(r.cambios.guardar.sesiones.map((s) => s.id)).toEqual([copia.id]);
    expect(r.cambios.guardar.referencias).toEqual([]);
    expect(r.cambios.guardar.semanas).toEqual([]);
    expect(r.cambios.borrar.sesiones).toEqual([]);
    expect(hayCambiosFuera(r.repercusion)).toBe(false);
    expect(r.sesion!.comentario).toBe('Corregido');
    expect(r.sesion!.actualizado_en).toBe(AHORA);
    expect(r.sesion!.estado).toBe('guardada');
    expect(prs(r.datos)).toEqual(prs(d)); // los PR del ejemplo no cambian
  });

  it('corregir el test de sentadilla del 9-dic de 125 a 120 kg: la marca le sigue y deja de ser PR', () => {
    const d = datosDeDemo();
    const copia = copiaDe(d, '2026-12-09');
    serie(copia, TEST_125).kg = 120;
    const r = bien(aplicarEdicion(d, copia, AHORA));

    expect(r.repercusion.marcas).toHaveLength(1);
    const m = r.repercusion.marcas[0]!;
    expect([m.antes.valor, m.despues.valor, m.desenlazada]).toEqual([125, 120, false]);
    expect(m.despues.serie_id).toBe(TEST_125);
    expect(m.despues.actualizado_en).toBe(AHORA);
    expect(hayCambiosFuera(r.repercusion)).toBe(true); // se enseña antes de guardar
    expect(r.cambios.guardar.referencias.map((x) => x.valor)).toEqual([120]);
    // 120 no supera los 120 escritos a mano: ya no es PR.
    expect(serie(r.sesion!, TEST_125).pr).toBe(false);
  });

  it('mover ese entreno al 1-dic: la marca se va con él y el entreno del 2-dic pasa a calcular con 125', () => {
    const d = datosDeDemo();
    const del2 = d.sesiones.find((s) => s.fecha === '2026-12-02')!;
    const copia = moverInicio(copiaDe(d, '2026-12-09'), '2026-12-01', instanteLocal('2026-12-01', 19, 0));
    const r = bien(aplicarEdicion(d, copia, AHORA));

    const m = r.repercusion.marcas[0]!;
    expect([m.antes.fecha, m.despues.fecha, m.despues.valor]).toEqual(['2026-12-09', '2026-12-01', 125]);
    expect(m.afectados).toEqual([{ rm: 125, entrenos: 1 }]); // el 2-dic, que tiene sentadilla al 75 %
    const vigente = (x: Datos) => referenciaVigente(x.referencias, 'gym', 'pre:sentadilla', del2, iniciosPorSerie(x.sesiones))!.valor;
    expect([vigente(d), vigente(r.datos)]).toEqual([120, 125]);
    // Su peso planeado al 75 % pasa de 90 a 95 kg (93,75 redondeado a 2,5).
    expect([pesoPlaneado({ modo_plan: 'pct', valor_plan: 75 }, vigente(d)), pesoPlaneado({ modo_plan: 'pct', valor_plan: 75 }, vigente(r.datos))]).toEqual([90, 95]);
    expect(serie(r.sesion!, TEST_125).pr).toBe(true); // 125 sigue superando los 120
  });

  it('un entreno cuenta si sus % salen de esa marca, sea cual sea su ejercicio (rm_de_id)', () => {
    /** Cuántos entrenos cambian al mover el test de sentadilla al 1-dic, si el del 2-dic usa esos RM. */
    const afectados = (rmSentadilla: string, rmPress: string) => {
      const d = datosDeDemo();
      const [sentadilla, press] = d.sesiones.find((s) => s.fecha === '2026-12-02')!.secciones[0]!.ejercicios as EjercicioGym[];
      sentadilla!.rm_de_id = rmSentadilla;
      press!.rm_de_id = rmPress;
      const copia = moverInicio(copiaDe(d, '2026-12-09'), '2026-12-01', instanteLocal('2026-12-01', 19, 0));
      return bien(aplicarEdicion(d, copia, AHORA)).repercusion.marcas[0]!.afectados;
    };
    const uno = [{ rm: 125, entrenos: 1 }];
    expect(afectados('pre:sentadilla', 'pre:press-banca')).toEqual(uno);
    expect(afectados('pre:press-banca', 'pre:press-banca')).toEqual([]); // la sentadilla ya no usa su RM
    expect(afectados('pre:press-banca', 'pre:sentadilla')).toEqual(uno); // lo usa el press
  });

  it('al llevarse la marca más tarde, se avisa del RM que queda: el anterior o ninguno', () => {
    const d = datosDeDemo();
    const al1 = bien(aplicarEdicion(d, moverInicio(copiaDe(d, '2026-12-09'), '2026-12-01', instanteLocal('2026-12-01', 19, 0)), AHORA)).datos;
    const deVuelta = (x: Datos) => bien(aplicarEdicion(x, moverInicio(copiaDe(x, '2026-12-01'), '2026-12-09', instanteLocal('2026-12-09', 19, 0)), AHORA));
    expect(deVuelta(al1).repercusion.marcas[0]!.afectados).toEqual([{ rm: 120, entrenos: 1 }]);
    const sinLaDe120 = { ...al1, referencias: al1.referencias.filter((r) => r.valor !== 120) };
    expect(deVuelta(sinLaDe120).repercusion.marcas[0]!.afectados).toEqual([{ rm: null, entrenos: 1 }]);
  });

  it('quitar el test: la marca queda suelta, con su método, y no cambia los pesos de su entreno', () => {
    const d = datosDeDemo();
    const copia = alternarTest(copiaDe(d, '2026-12-09'), 'pre:sentadilla');
    const r = bien(aplicarEdicion(d, copia, AHORA));
    const m = r.repercusion.marcas[0]!;
    expect(m.desenlazada).toBe(true);
    expect(m.despues).toMatchObject({ serie_id: null, valor: 125, fecha: '2026-12-09', metodo: 'real', origen: m.antes.origen });
    expect([rmVigentes(d, copia)('pre:sentadilla'), rmVigentes(r.datos, r.sesion!)('pre:sentadilla')]).toEqual([120, 120]);
  });

  it('quitar el día de test: igual, y el RIR apuntado no se pierde', () => {
    const d = datosDeDemo();
    const copia = copiaDe(d, '2026-12-09');
    copia.es_dia_test = false;
    serie(copia, TEST_125).rir = 1;
    const r = bien(aplicarEdicion(d, copia, AHORA));
    expect(r.repercusion.marcas.map((m) => [m.desenlazada, m.despues.valor])).toEqual([[true, 125]]);
    expect(ejerciciosGym(r.sesion!)[0]!.es_test).toBe(true); // el interruptor se queda como estaba
    expect(serie(r.sesion!, TEST_125)).toMatchObject({ rir: 1, es_test: false, pr: false });
  });

  it('borrar la serie del test: la marca pasa a otra del ejercicio; si no queda ninguna, se queda suelta', () => {
    const d = datosDeDemo();
    const sinSeries = (cuantas: number) => {
      const copia = copiaDe(d, '2026-12-09');
      ejerciciosGym(copia)[0]!.series.splice(0, cuantas); // 1 × 125 y tres de 5 × 95
      return bien(aplicarEdicion(d, copia, AHORA));
    };
    const ultima = ejerciciosGym(copiaDe(d, '2026-12-09'))[0]!.series.at(-1)!.id;
    const una = sinSeries(1);
    expect(una.repercusion.marcas.map((m) => [m.desenlazada, m.despues.serie_id, m.despues.valor])).toEqual([[false, ultima, 95]]);
    expect(serie(una.sesion!, ultima)).toMatchObject({ es_test: true, pr: false });
    expect(sinSeries(4).repercusion.marcas.map((m) => [m.desenlazada, m.despues.serie_id, m.despues.valor])).toEqual([[true, null, 125]]);
  });

  it('con método Epley, la marca se recalcula con Epley redondeado a 0,25', () => {
    const d = datosDeDemo();
    ponerMetodo(REF_125(d), 'epley'); // cambio de la prueba: el test se guardó con Epley
    const copia = copiaDe(d, '2026-12-09');
    Object.assign(serie(copia, TEST_125), { kg: 110, reps: 5 });
    const r = bien(aplicarEdicion(d, copia, AHORA));
    expect(r.repercusion.marcas[0]!.despues).toMatchObject({ valor: 128.25, reps_test: 5, metodo: 'epley' }); // 110 × (1 + 5/30) = 128,33
  });

  it('corregir el RIR o los kg de un test recalcula sus tres RM y conserva sus elecciones (4.6)', () => {
    const d = datosDeDemo();
    const ref = REF_125(d);
    Object.assign(d.sesiones.flatMap((s) => seriesDeSesion(s)).find((c) => c.serie.id === TEST_125)!.serie, { kg: 110, reps: 3, rir: 1 });
    Object.assign(ref, { reps_test: 3, test_gym: { real: { kg: 110, reps: 3 }, estimado: { kg: 110, reps: 3, rir: 1 } } });
    ponerMetodo(ref, 'epley_rir');
    const elecciones = [...ref.elecciones, { metodo: 'real' as const, desde_ms: AHORA }];
    Object.assign(ref, { metodo: 'real', valor: 110, elecciones });

    const copia = copiaDe(d, '2026-12-09');
    copia.comentario = 'Sin tocar el test';
    expect(bien(aplicarEdicion(d, copia, AHORA)).repercusion.marcas).toEqual([]);

    Object.assign(serie(copia, TEST_125), { kg: 112.5, rir: null });
    const { despues } = bien(aplicarEdicion(d, copia, AHORA)).repercusion.marcas[0]!;
    expect(despues).toMatchObject({
      valor: 112.5,
      test_gym: { real: { kg: 112.5, reps: 3 }, estimado: { kg: 112.5, reps: 3, rir: null } },
      elecciones: [{ metodo: 'epley', desde_ms: null }, { metodo: 'real', desde_ms: AHORA }], // sin RIR no hay «con RIR»
    });
  });

  it('cambiar otra serie del ejercicio puede cambiar el RM real; el estimado sigue saliendo de la suya', () => {
    const d = datosDeDemo();
    const copia = copiaDe(d, '2026-12-09');
    Object.assign(serie(copia, 'ser_d4f398ee-4b5c-1a95-33d9-18086edd77d8'), { reps: 1, kg: 130 });
    const { antes, despues } = bien(aplicarEdicion(d, copia, AHORA)).repercusion.marcas[0]!;
    expect([antes.valor, despues.valor]).toEqual([125, 130]);
    expect(despues).toMatchObject({ serie_id: TEST_125, reps_test: 1, test_gym: { real: { kg: 130, reps: 1 }, estimado: { kg: 125, reps: 1, rir: null } } });
  });

  it('sacar el estimado de otra serie es una corrección: la marca pasa a ella con todas sus elecciones', () => {
    const d = datosDeDemo();
    const ref = REF_125(d);
    Object.assign(ref, { metodo: 'real', elecciones: [{ metodo: 'epley', desde_ms: null }, { metodo: 'real', desde_ms: AHORA }] });
    const otra = 'ser_d4f398ee-4b5c-1a95-33d9-18086edd77d8'; // 5 × 95
    const r = bien(aplicarEdicion(d, estimarCon(copiaDe(d, '2026-12-09'), otra), AHORA));
    expect(r.datos.referencias.find((x) => x.id === ref.id)).toMatchObject({
      serie_id: otra, reps_test: 5, valor: 125, elecciones: ref.elecciones,
      test_gym: { real: { kg: 125, reps: 1 }, estimado: { kg: 95, reps: 5, rir: null } },
    });
    expect([serie(r.sesion!, TEST_125).es_test, serie(r.sesion!, otra)]).toMatchObject([false, { es_test: true, pr: true }]); // 125 real sigue superando los 120
  });

  it('apagar y encender el test sin guardar no cambia de qué serie sale el estimado', () => {
    const d = datosDeDemo();
    const elegido = bien(aplicarEdicion(d, estimarCon(copiaDe(d, '2026-12-09'), 'ser_d4f398ee-4b5c-1a95-33d9-18086edd77d8'), AHORA));
    const vuelta = alternarTest(alternarTest(elegido.sesion!, 'pre:sentadilla'), 'pre:sentadilla');
    expect(bien(aplicarEdicion(elegido.datos, vuelta, AHORA)).cambios.guardar.referencias).toEqual([]);
  });

  it('dos marcas del mismo ejercicio en un entreno (de antes del esquema 6): cada una sigue solo a su serie', () => {
    const d = datosDeDemo();
    const otra = 'ser_d4f398ee-4b5c-1a95-33d9-18086edd77d8';
    d.sesiones = d.sesiones.map((s) => mapearSeries(s, (x) => (x.id === otra ? { ...x, es_test: true } : x)));
    d.referencias.push({ ...REF_125(d), id: 'ref_otra', serie_id: otra, reps_test: 5, ...camposDeTest(testDeUnaSerie({ kg: 95, reps: 5, rir: null }), [{ metodo: 'epley', desde_ms: null }]) });
    const copia = copiaDe(d, '2026-12-09');
    copia.comentario = 'Sin tocar los tests';
    const igual = bien(aplicarEdicion(d, copia, AHORA));
    expect([igual.cambios.guardar.referencias, serie(igual.sesion!, otra).es_test]).toEqual([[], true]);
    serie(copia, otra).kg = 100;
    const r = bien(aplicarEdicion(d, copia, AHORA));
    expect(r.cambios.guardar.referencias).toMatchObject([{ id: 'ref_otra', valor: 116.75, test_gym: { real: { kg: 100, reps: 5 } } }]);
    expect([TEST_125, otra].map((id) => serie(r.sesion!, id).es_test)).toEqual([true, true]);
  });

  it('una marca de calistenia, solo con su RM real, no gana un estimado al corregir su entreno', () => {
    const d = datosDeDemo();
    d.ejercicios.find((e) => e.id === 'pre:sentadilla')!.modalidad = 'calistenia';
    REF_125(d).test_gym!.estimado = null;
    const copia = copiaDe(d, '2026-12-09');
    copia.comentario = 'Sin tocar el test';
    expect(bien(aplicarEdicion(d, copia, AHORA)).repercusion.marcas).toEqual([]);
    Object.assign(serie(copia, TEST_125), { kg: 122.5, reps: 3 });
    expect(bien(aplicarEdicion(d, copia, AHORA)).repercusion.marcas[0]!.despues).toMatchObject({ valor: 122.5, test_gym: { real: { kg: 122.5, reps: 3 }, estimado: null } });
  });

  it('lo pendiente pasa a no realizado; sin título no se guarda, salvo un día de test', () => {
    const d = datosDeDemo();
    const copia = copiaDe(d, '2026-12-09');
    serie(copia, 'ser_d4f398ee-4b5c-1a95-33d9-18086edd77d8').estado = 'pendiente';
    expect(serie(bien(aplicarEdicion(d, copia, AHORA)).sesion!, 'ser_d4f398ee-4b5c-1a95-33d9-18086edd77d8').estado).toBe('no_realizada');
    expect(aplicarEdicion(d, { ...copia, titulo: '  ', es_dia_test: false }, AHORA)).toEqual({ ok: false, error: es.guardar.sinTitulo });
    expect(bien(aplicarEdicion(d, { ...copia, titulo: '  ' }, AHORA)).sesion!.titulo).toBe('Test');
  });

  it('nunca a un día futuro ni a una hora posterior a ahora', () => {
    const d = datosDeDemo();
    const copia = copiaDe(d, '2026-12-09');
    const manana = moverInicio(copia, '2026-12-14', instanteLocal('2026-12-14', 10, 0));
    expect(aplicarEdicion(d, manana, AHORA)).toEqual({ ok: false, error: es.guardar.diaFuturo });
    const hoyMasTarde = moverInicio(copia, '2026-12-13', instanteLocal('2026-12-13', 22, 0));
    expect(aplicarEdicion(d, hoyMasTarde, AHORA)).toEqual({ ok: false, error: es.guardar.horaFutura });
    const hoyAntes = moverInicio(copia, '2026-12-13', instanteLocal('2026-12-13', 19, 0));
    expect(aplicarEdicion(d, hoyAntes, AHORA).ok).toBe(true);
  });

  it('si la semana de la nueva fecha no existe, se crea con el tipo sugerido en la misma escritura', () => {
    const d = datosDeDemo(); // semanas: 30-nov «Carga 1» y 7-dic «Carga 2»
    const copia = moverInicio(copiaDe(d, '2026-12-07'), '2026-11-25', instanteLocal('2026-11-25', 18, 0));
    const r = bien(aplicarEdicion(d, copia, AHORA, {}, () => 'sem_nueva'));
    expect(r.repercusion.semanaNueva).toMatchObject({ id: 'sem_nueva', fecha_inicio: '2026-11-23', tipo: 'Carga 1' });
    expect(r.cambios.guardar.semanas.map((s) => s.id)).toEqual(['sem_nueva']);
    // Dentro de una semana que ya existe, no se crea ninguna.
    const mismaSemana = moverInicio(copiaDe(d, '2026-12-09'), '2026-12-08', instanteLocal('2026-12-08', 18, 0));
    expect(bien(aplicarEdicion(d, mismaSemana, AHORA)).repercusion.semanaNueva).toBeNull();
  });

  it('corregir y volver a dejarlo como estaba devuelve los mismos PR y la misma marca', () => {
    const d = datosDeDemo();
    const copia = copiaDe(d, '2026-12-09');
    serie(copia, TEST_125).kg = 120;
    const r1 = bien(aplicarEdicion(d, copia, AHORA));
    const vuelta = structuredClone(r1.sesion!);
    serie(vuelta, TEST_125).kg = 125;
    const r2 = bien(aplicarEdicion(r1.datos, vuelta, AHORA + 60_000));
    expect(prs(r2.datos)).toEqual(prs(d));
    const sinFechaCambio = (x: Datos) => x.referencias.map(({ actualizado_en: _a, ...resto }) => resto);
    expect(sinFechaCambio(r2.datos)).toEqual(sinFechaCambio(d));
  });

  it('hay cambios solo si la copia es distinta del original', () => {
    const d = datosDeDemo();
    const copia = copiaDe(d, '2026-12-09');
    const original = d.sesiones.find((s) => s.id === copia.id)!;
    expect(hayCambios(original, copia)).toBe(false);
    copia.rpe = 8;
    expect(hayCambios(original, copia)).toBe(true);
  });
});

describe('los tests crean su marca al guardar (4.6)', () => {
  // ejemplo_v1, 1 dic: sentadilla 5 × 95, 95, 92,5, 92,5 y 90, con un RM de 120 kg del 10 nov.
  const S1 = 'ser_c2216b02-fc24-1d0b-c9d4-88b1cfbf3360';
  const S2 = 'ser_3d4882a5-ce5b-2a92-31f5-1707da45e18a';

  /** El ejemplo con el entreno del 1 dic aún en curso y esas series marcadas como test. */
  function enCurso(...tests: string[]) {
    const datos = datosDelEjemplo();
    const borrador = datos.sesiones.find((s) => s.fecha === '2026-12-01')!;
    Object.assign(borrador, { estado: 'borrador', fin_ms: null, duracion_s: null, creado_en: borrador.inicio_ms, es_dia_test: true });
    for (const id of tests) ponerTest(borrador, id);
    return { datos, borrador, fin: borrador.inicio_ms + 3_600_000 };
  }

  /** Lo elegido para la sentadilla: con qué RM y de qué serie. */
  const elegido = (metodo: MetodoRM, serie_id = S1) => ({ 'pre:sentadilla': { metodo, serie_id } });

  it('al terminar, la marca se escribe con el entreno y cuenta para el PR', () => {
    const { datos, borrador, fin } = enCurso(S1);
    serie(borrador, S1).kg = 105; // Epley de 5 × 105 = 122,5 kg: más que los 120 de antes
    const r = bien(aplicarTerminar(datos, borrador, fin, elegido('epley'), () => 'ref_nueva'));
    expect(r.cambios.guardar.referencias).toMatchObject([{ id: 'ref_nueva', valor: 122.5, metodo: 'epley', reps_test: 5, serie_id: S1, fecha: '2026-12-01' }]);
    expect(r.datos.referencias).toHaveLength(datos.referencias.length + 1);
    expect(serie(r.sesion!, S1).pr).toBe(true);
    expect(r.sesion).toMatchObject({ estado: 'guardada', duracion_s: 3600 });
    expect(hayCambiosFuera(r.repercusion)).toBe(false); // no hay entrenos posteriores
  });

  it('sin guardar la marca no hay PR; con una marca que no supera la anterior, tampoco', () => {
    const { datos, borrador, fin } = enCurso(S1);
    const sinMarca = bien(aplicarTerminar(datos, borrador, fin, { 'pre:sentadilla': null }));
    expect([sinMarca.cambios.guardar.referencias, serie(sinMarca.sesion!, S1).pr]).toEqual([[], false]);
    const conMarca = bien(aplicarTerminar(datos, borrador, fin, elegido('epley'))); // 110,75 < 120
    expect([conMarca.cambios.guardar.referencias.length, serie(conMarca.sesion!, S1).pr]).toEqual([1, false]);
  });

  it('la marca nueva no cambia los pesos de su propio entreno, sí los del siguiente', () => {
    const { datos, borrador, fin } = enCurso(S1);
    const r = bien(aplicarTerminar(datos, borrador, fin, elegido('epley')));
    expect(rmVigentes(r.datos, r.sesion!)('pre:sentadilla')).toBe(120);
    const siguiente = { ...r.sesion!, id: 'ses_otra', fecha: '2026-12-03', inicio_ms: instanteLocal('2026-12-03', 18, 0), secciones: [] };
    expect(rmVigentes(r.datos, siguiente)('pre:sentadilla')).toBe(110.75);
  });

  it('con dos series marcadas en el ejercicio, una sola marca, y el test se queda en la suya', () => {
    const { datos, borrador, fin } = enCurso(S1, S2);
    const r = bien(aplicarTerminar(datos, borrador, fin, elegido('epley')));
    expect(r.cambios.guardar.referencias).toMatchObject([{ valor: 110.75, serie_id: S1 }]);
    expect([S1, S2].map((id) => serie(r.sesion!, id).es_test)).toEqual([true, false]);
  });

  it('con dos marcas del mismo entreno, cuenta como vigente la mejor, en el orden que sea', () => {
    const base = datosDelEjemplo();
    const rm = base.referencias.find((r) => r.clave === 'pre:sentadilla')!;
    const marca = (serie_id: string, metodo: MetodoRM): Referencia => ({ ...rm, id: serie_id, serie_id, reps_test: 5, fecha: '2026-12-01', ...camposDeTest(testDeUnaSerie({ kg: 95, reps: 5, rir: null }), [{ metodo, desde_ms: null }]) });
    const despues = { fecha: '2026-12-03', inicio_ms: instanteLocal('2026-12-03', 18, 0) };
    for (const nuevas of [[marca(S1, 'real'), marca(S2, 'epley')], [marca(S1, 'epley'), marca(S2, 'real')]]) {
      expect(referenciaVigente([rm, ...nuevas], 'gym', 'pre:sentadilla', despues, iniciosPorSerie(base.sesiones))!.valor).toBe(110.75);
    }
  });

  it('al editar un día ya pasado, avisa de los entrenos que calcularán con la marca nueva', () => {
    const d = datosDelEjemplo();
    const test = 'ser_6b4cb242-4a23-d596-2217-beaddbc496cb'; // 24 nov, 5 × 90
    const copia = copiaDe(d, '2026-11-24');
    ponerTest(copia, test);
    const r = bien(aplicarEdicion(d, copia, AHORA, elegido('epley', test))); // 105 kg
    expect(r.repercusion.marcas).toEqual([]);
    expect(r.repercusion.nuevas.map((n) => [n.marca.valor, n.marca.fecha, n.afectados])).toEqual([[105, '2026-11-24', [{ rm: 105, entrenos: 1 }]]]); // el 1 dic
    expect(hayCambiosFuera(r.repercusion)).toBe(true);
    // Sin guardar la marca, no cambia nada fuera.
    expect(hayCambiosFuera(bien(aplicarEdicion(d, copia, AHORA, { 'pre:sentadilla': null })).repercusion)).toBe(false);
  });

  it('un entreno que ya está guardado no se termina otra vez', () => {
    const d = datosDelEjemplo();
    const guardada = copiaDe(d, '2026-12-01');
    expect(aplicarTerminar(d, { ...guardada, estado: 'borrador' }, AHORA)).toEqual({ ok: false, error: es.guardar.yaGuardada });
  });
});

describe('cambiar de RM vale desde ese momento (4.6)', () => {
  const T22 = instanteLocal('2026-12-22', 18, 0);

  /**
   * El ejemplo del contrato: un test de sentadilla de 3 × 110 con RIR 1 (el del
   * 9 dic de la demo, movido al 10), un entreno guardado el 12 y otro en curso
   * el 22. Los dos son el del 2 dic, con sus series al 80 %.
   */
  function ejemplo() {
    const d = datosDeDemo();
    const ref = REF_125(d);
    const otro = (id: string, fecha: string, inicio_ms: number): Sesion => {
      const s = mapearSeries(d.sesiones.find((x) => x.fecha === '2026-12-02')!, (x) => ({ ...x, id: `${id}-${x.id}`, pr: false }));
      for (const x of ejerciciosGym(s)[0]!.series) x.valor_plan = 80;
      return { ...s, id, fecha, inicio_ms, creado_en: inicio_ms };
    };
    const [del12, enCurso] = [otro('ses_12', '2026-12-12', instanteLocal('2026-12-12', 18, 0)), otro('ses_22', '2026-12-22', T22)];
    d.sesiones.push(del12);
    const test = moverInicio(copiaDe(d, '2026-12-09'), '2026-12-10', instanteLocal('2026-12-10', 18, 0));
    ejerciciosGym(test)[0]!.series.splice(1);
    Object.assign(serie(test, TEST_125), { reps: 3, kg: 110, rir: 1 });
    ponerMetodo(ref, 'real');
    const datos = bien(aplicarEdicion(d, test, AHORA)).datos;
    const marca = datos.referencias.find((r) => r.id === ref.id)!;
    Object.assign(marca, camposDeTest(marca.test_gym!, [{ metodo: 'epley_rir', desde_ms: null }]));
    Object.assign(enCurso, { estado: 'borrador', fin_ms: null, duracion_s: null });
    return { datos, marca, del12, enCurso };
  }

  /** El RM de sentadilla de un entreno y lo que propone su 80 %. */
  const pesos = (d: Datos, ...sesiones: Sesion[]) =>
    sesiones.map((s) => {
      const rm = rmVigentes(d, s)('pre:sentadilla');
      return [rm, pesoPlaneado({ modo_plan: 'pct', valor_plan: 80 }, rm)];
    });
  const con = (d: Datos, marca: Referencia): Datos => ({ ...d, referencias: d.referencias.map((r) => (r.id === marca.id ? marca : r)) });

  it('a mitad del entreno del 22, de estimado con RIR a real: el del 12 sigue con 124,75 y el del 22 pasa a 110', () => {
    const { datos, marca, del12, enCurso } = ejemplo();
    expect(pesos(datos, del12, enCurso)).toEqual([[124.75, 100], [124.75, 100]]);
    const cambiada = elegirRM(marca, 'real', momentoDeEleccion(enCurso, T22 + 1_800_000));
    expect(cambiada).toMatchObject({ metodo: 'real', valor: 110, elecciones: [{ metodo: 'epley_rir', desde_ms: null }, { metodo: 'real', desde_ms: T22 }] });
    expect(pesos(con(datos, cambiada), del12, enCurso)).toEqual([[124.75, 100], [110, 87.5]]);
  });

  it('el del 12 lo conserva aunque se edite después', () => {
    const { datos, marca, del12 } = ejemplo();
    const d = con(datos, elegirRM(marca, 'real', T22));
    const copia = structuredClone(del12);
    copia.comentario = 'Corregido el 23';
    const r = bien(aplicarEdicion(d, copia, T22 + 86_400_000));
    expect(pesos(r.datos, r.sesion!)).toEqual([[124.75, 100]]);
    expect(r.cambios.guardar.referencias).toEqual([]);
  });

  it('corregir el test a 112,5 kg sí recalcula los dos: 127,5 y 112,5; y avisa del guardado', () => {
    const { datos, marca, del12, enCurso } = ejemplo();
    const d = con(datos, elegirRM(marca, 'real', T22));
    const copia = copiaDe(d, '2026-12-10');
    serie(copia, TEST_125).kg = 112.5;
    const r = bien(aplicarEdicion(d, copia, T22 + 86_400_000));
    expect(pesos(r.datos, del12, enCurso)).toEqual([[127.5, 102.5], [112.5, 90]]);
    expect(r.repercusion.marcas.map((m) => [m.antes.valor, m.despues.valor, m.afectados])).toEqual([[110, 112.5, [{ rm: 127.5, entrenos: 1 }]]]);
  });

  describe('mover un entreno guardado no cambia el RM con el que se hizo', () => {
    const EL_23 = T22 + 86_400_000;
    /** El del 22 ya guardado, con el cambio a real hecho a mitad, y otros entrenos iguales en esos momentos. */
    function conEl22(...otros: number[]) {
      const { datos, marca, del12, enCurso } = ejemplo();
      const d = bien(aplicarTerminar(con(datos, elegirRM(marca, 'real', momentoDeEleccion(enCurso, T22 + 1_800_000))), enCurso, T22 + 3_600_000)).datos;
      const mas = otros.map((inicio_ms, i) => ({ ...mapearSeries(del12, (x) => ({ ...x, id: `otro_${i}-${x.id}` })), id: `ses_otro_${i}`, fecha: fechaLocal(inicio_ms), inicio_ms, fin_ms: inicio_ms }));
      return { ...d, sesiones: [...d.sesiones, ...mas] };
    }
    const mover = (d: Datos, id: string, inicio_ms: number) => bien(aplicarEdicion(d, moverInicio(structuredClone(d.sesiones.find((s) => s.id === id)!), fechaLocal(inicio_ms), inicio_ms), EL_23));
    const rms = (d: Datos) => Object.fromEntries(d.sesiones.filter((s) => s.fecha >= '2026-12-12').map((s) => [s.id, rmVigentes(d, s)('pre:sentadilla')]));
    const eleccionesDe = (d: Datos) => REF_110(d).elecciones.map((e) => [e.metodo, e.desde_ms]);
    const REF_110 = (d: Datos) => d.referencias.find((r) => r.elecciones.length > 1)!;

    it('el del 22, 10 minutos antes: sigue con 110 kg, y el cambio de RM se mueve con él', () => {
      const d = conEl22();
      expect(rms(d)).toEqual({ ses_12: 124.75, ses_22: 110 });
      // Al mover la hora, antes de guardar, la pantalla ya enseña los pesos con los que se quedará.
      expect(pesos(d, moverInicio(copiaDe(d, '2026-12-22'), '2026-12-22', T22 - 600_000))).toEqual([[110, 87.5]]);
      const r = mover(d, 'ses_22', T22 - 600_000);
      expect(pesos(r.datos, r.sesion!)).toEqual([[110, 87.5]]);
      expect(rms(r.datos)).toEqual({ ses_12: 124.75, ses_22: 110 });
      expect(eleccionesDe(r.datos)).toEqual([['epley_rir', null], ['real', T22 - 600_000]]);
      expect(r.cambios.guardar.referencias).toEqual([REF_110(r.datos)]);
      expect(hayCambiosFuera(r.repercusion)).toBe(false); // no hay nada que avisar: no cambia nada
    });

    it('10 minutos después, igual, y no hace falta tocar la marca', () => {
      const r = mover(conEl22(), 'ses_22', T22 + 600_000);
      expect([rms(r.datos), r.cambios.guardar.referencias]).toEqual([{ ses_12: 124.75, ses_22: 110 }, []]);
    });

    it('si salta por delante de otro entreno, cada uno conserva el suyo', () => {
      const d = conEl22(T22 - 86_400_000, T22 + 7_200_000); // el 21, con 124,75, y el 22 por la noche, con 110
      const antes = { ses_12: 124.75, ses_22: 110, ses_otro_0: 124.75, ses_otro_1: 110 };
      expect(rms(d)).toEqual(antes);
      expect(rms(mover(d, 'ses_22', T22 - 2 * 86_400_000).datos)).toEqual(antes);
      const r = mover(d, 'ses_12', T22 + 10_800_000); // el del 12, al 22 después de todos
      expect(rms(r.datos)).toEqual(antes);
      expect(REF_110(r.datos)).toMatchObject({ metodo: 'real', valor: 110 }); // los nuevos siguen con el real
      expect(hayCambiosFuera(r.repercusion)).toBe(false);
    });

    it('ir y volver deja la marca como estaba', () => {
      const d = conEl22();
      const vuelta = mover(mover(d, 'ses_22', T22 - 600_000).datos, 'ses_22', T22);
      expect(rms(vuelta.datos)).toEqual(rms(d));
      expect(REF_110(vuelta.datos).elecciones).toHaveLength(2);
    });

    it('antes de que hubiera test no hay RM que conservar: la marca no se toca', () => {
      const r = mover(conEl22(), 'ses_22', instanteLocal('2026-12-05', 18, 0));
      expect([rmVigentes(r.datos, r.sesion!)('pre:sentadilla'), r.cambios.guardar.referencias]).toEqual([120, []]);
    });
  });
});

describe('volver a encender un test recupera su marca (4.6)', () => {
  /** Guarda la copia y devuelve los datos y la sesión nuevos. Los tests sin marca, con lo que sale de partida. */
  const guardar = (d: Datos, copia: Sesion) => bien(aplicarEdicion(d, copia, AHORA, eleccionesDePartida(testsSinMarca(copia, d)), () => 'ref_otra'));
  const quitarDia = (s: Sesion): Sesion => ({ ...s, es_dia_test: false });
  const ponerDia = (s: Sesion): Sesion => ({ ...s, es_dia_test: true });

  /** La demo con el test del 9 dic de 3 × 110 y RIR 1: primero el estimado con RIR y luego el real, y con una nota. */
  function conHistoria() {
    const d = datosDeDemo();
    const ref = REF_125(d);
    Object.assign(d.sesiones.flatMap((s) => seriesDeSesion(s)).find((c) => c.serie.id === TEST_125)!.serie, { kg: 110, reps: 3, rir: 1 });
    Object.assign(ref, { nota: 'Con cinturón', reps_test: 3, ...camposDeTest(testDeUnaSerie({ kg: 110, reps: 3, rir: 1 }), [{ metodo: 'epley_rir', desde_ms: null }, { metodo: 'real', desde_ms: AHORA - 1000 }]) });
    return { d, ref };
  }

  it('gimnasio: apagar el día de test, guardar y encenderlo deja una sola marca, con su nota y sus elecciones', () => {
    const { d, ref } = conHistoria();
    const sin = guardar(d, quitarDia(copiaDe(d, '2026-12-09')));
    expect(sin.datos.referencias.find((r) => r.id === ref.id)!.serie_id).toBeNull();
    const encendido = ponerDia(sin.sesion!);
    expect(testsSinMarca(encendido, sin.datos)).toEqual([]); // ya está decidido: no se vuelve a preguntar
    const con = guardar(sin.datos, encendido);
    expect(con.datos.referencias).toHaveLength(d.referencias.length);
    expect(con.datos.referencias.find((r) => r.id === ref.id)).toEqual({ ...ref, actualizado_en: AHORA });
    expect(serie(con.sesion!, TEST_125).es_test).toBe(true);
    expect(hayCambiosFuera(con.repercusion)).toBe(false);
  });

  it('gimnasio: igual con el interruptor del ejercicio, y también si a la vez se corrigen los kg', () => {
    const { d, ref } = conHistoria();
    const copia = copiaDe(d, '2026-12-09');
    ejerciciosGym(copia)[0]!.es_test = false;
    const sin = guardar(d, copia);
    const otra = structuredClone(sin.sesion!);
    ejerciciosGym(otra)[0]!.es_test = true;
    serie(otra, TEST_125).kg = 112.5;
    const con = guardar(sin.datos, otra);
    expect(con.datos.referencias).toHaveLength(d.referencias.length);
    expect(con.datos.referencias.find((r) => r.id === ref.id)).toMatchObject({ serie_id: TEST_125, nota: 'Con cinturón', valor: 112.5, elecciones: ref.elecciones });
  });

  it('gimnasio: recuerda de qué serie salía el estimado', () => {
    const { d, ref } = conHistoria();
    const otra = 'ser_d4f398ee-4b5c-1a95-33d9-18086edd77d8'; // 5 × 95
    const elegida = guardar(d, estimarCon(copiaDe(d, '2026-12-09'), otra));
    const con = (() => { const sin = guardar(elegida.datos, quitarDia(elegida.sesion!)); return guardar(sin.datos, ponerDia(sin.sesion!)); })();
    expect(con.datos.referencias.find((r) => r.id === ref.id)).toMatchObject({ reps_test: 5, test_gym: { real: { kg: 110 }, estimado: { kg: 95 } } });
    expect(con.datos.referencias).toHaveLength(d.referencias.length);
  });

  it('no se lleva la de otro test: otro valor, otro día o escrita a mano', () => {
    const { d, ref } = conHistoria();
    const sin = guardar(d, quitarDia(copiaDe(d, '2026-12-09')));
    const suelta = sin.datos.referencias.find((r) => r.id === ref.id)!;
    for (const cambio of [camposDeTest(testDeUnaSerie({ kg: 100, reps: 3, rir: 1 }), suelta.elecciones), { fecha: '2026-12-08' }, { metodo: 'manual' as const, test_gym: null, elecciones: [], reps_test: null }]) {
      const datos = { ...sin.datos, referencias: sin.datos.referencias.map((r) => (r.id === ref.id ? { ...r, ...cambio } : r)) };
      const con = guardar(datos, ponerDia(sin.sesion!));
      expect(con.datos.referencias).toHaveLength(d.referencias.length + 1);
      expect(con.datos.referencias.find((r) => r.id === ref.id)).toEqual(datos.referencias.find((r) => r.id === ref.id));
    }
  });

  it('carrera, saltos y lanzamientos: igual al quitar el test de la serie y volver a ponerlo', () => {
    const casos = [
      ['2026-11-30', 'carrera', '60|1', 742],
      ['2026-12-01', 'horiz', 'pre:salto-longitud|12|1', 652],
      ['2026-12-01', 'vert', 'pre:salto-altura|9|1', 185],
    ] as const;
    const peso = datosDelEjemplo().sesiones.flatMap((s) => seriesDeSesion(s).flatMap((c) => (c.seccion === 'lanz' && marcaDeSerie(c) ? [[s.fecha, 'lanz', marcaDeSerie(c)!.clave, marcaDeSerie(c)!.valor] as const] : [])))[0]!;
    for (const [fecha, seccion, clave, valor] of [...casos, peso]) {
      const d = datosDelEjemplo();
      const poner = (s: Sesion, es_test: boolean): Sesion => {
        const id = seriesDeSesion(s).find((c) => c.seccion === seccion && marcaDeSerie(c)?.clave === clave && marcaDeSerie(c)?.valor === valor)!.serie.id;
        return mapearSeries({ ...s, es_dia_test: true }, (x) => (x.id === id ? { ...x, es_test } : x));
      };
      const primera = guardar(d, poner(copiaDe(d, fecha), true));
      const nueva = primera.datos.referencias.find((r) => r.id === 'ref_otra')!;
      expect(nueva).toMatchObject({ seccion, clave, valor });
      primera.datos.referencias = primera.datos.referencias.map((r) => (r === nueva ? { ...r, nota: 'Viento a favor' } : r));
      const sin = guardar(primera.datos, poner(primera.sesion!, false));
      expect(sin.datos.referencias.find((r) => r.id === 'ref_otra')!.serie_id).toBeNull();
      const con = bien(aplicarEdicion(sin.datos, poner(sin.sesion!, true), AHORA, { [nueva.serie_id!]: { metodo: 'real', serie_id: nueva.serie_id! } }, () => 'ref_repetida'));
      expect(con.datos.referencias.map((r) => r.id)).toEqual(primera.datos.referencias.map((r) => r.id));
      expect(con.datos.referencias.find((r) => r.id === 'ref_otra')).toMatchObject({ serie_id: nueva.serie_id, nota: 'Viento a favor', valor });
    }
  });
});

describe('borrar un entreno guardado (4.4.1)', () => {
  it('ejemplo_v1: borrar «Pierna + saltos» del 24-nov quita el PR de dos marcas posteriores, y se avisa', () => {
    const d = datosDelEjemplo();
    const id = d.sesiones.find((s) => s.fecha === '2026-11-24')!.id;
    const r = bien(borrarSesion(d, id, AHORA));
    expect(r.cambios.borrar.sesiones).toEqual([id]);
    expect(r.datos.sesiones.some((s) => s.id === id)).toBe(false);
    expect(r.repercusion.prs.map((p) => [p.serie.serie.id, p.esPR]).sort()).toEqual(
      [
        ['ser_1a4f44f9-a651-1445-b9f3-635cf88c422b', false], // altura 1,85
        ['ser_597a1ecf-fcf0-0fec-b91e-e9e5efe09f07', false], // longitud 6,52
      ].sort(),
    );
    expect(r.cambios.guardar.sesiones.map((s) => s.id).sort()).toEqual([...new Set(r.repercusion.prs.map((p) => p.sesion.id))].sort());
    expect(hayCambiosFuera(r.repercusion)).toBe(true);
  });

  it('demo: borrar el del 9-dic deja suelta la marca de 125 kg', () => {
    const d = datosDeDemo();
    const id = d.sesiones.find((s) => s.fecha === '2026-12-09')!.id;
    const r = bien(borrarSesion(d, id, AHORA));
    expect(r.repercusion.marcas.map((m) => [m.desenlazada, m.despues.valor, m.despues.fecha])).toEqual([[true, 125, '2026-12-09']]);
    expect(r.datos.referencias).toHaveLength(d.referencias.length); // no se borra ninguna marca
  });

  it('no borra un entreno que no está guardado', () => {
    const d = datosDeDemo();
    expect(borrarSesion(d, 'ses_no_existe', AHORA)).toEqual({ ok: false, error: es.guardar.noExiste });
  });
});
