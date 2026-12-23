// Editar y borrar entrenos guardados (4.4.1), sobre las dos copias de prueba:
// ejemplo_v1.json (sin marcas que vengan de una serie) y demo_corta.json (con
// una: el test de sentadilla de 125 kg del 9-dic, que es PR sobre los 120 kg
// escritos a mano). Los cambios de cada prueba se hacen sobre una copia.
import { es } from '../textos/es';
import { datosDeDemo, datosDelEjemplo, ponerMetodo, ponerTest } from './ayuda-pruebas';
import { aplicarEdicion, aplicarTerminar, borrarSesion, hayCambios, hayCambiosFuera } from './edicion';
import { instanteLocal } from './fechas';
import { rmVigentes } from './gimnasio';
import { iniciosPorSerie, pesoPlaneado, referenciaVigente } from './referencias';
import { seriesDeSesion } from './series';
import { moverInicio } from './sesion';
import type { Datos, EjercicioGym, SerieGym, Sesion } from './tipos';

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

  it('quitar «test» a la serie: la marca queda suelta, con su método, y no cambia los pesos de su entreno', () => {
    const d = datosDeDemo();
    const copia = copiaDe(d, '2026-12-09');
    serie(copia, TEST_125).es_test = false;
    const r = bien(aplicarEdicion(d, copia, AHORA));
    const m = r.repercusion.marcas[0]!;
    expect(m.desenlazada).toBe(true);
    expect(m.despues).toMatchObject({ serie_id: null, valor: 125, fecha: '2026-12-09', metodo: 'real', origen: m.antes.origen });
    expect([rmVigentes(d, copia)('pre:sentadilla'), rmVigentes(r.datos, r.sesion!)('pre:sentadilla')]).toEqual([120, 120]);
  });

  it('borrar la serie del test: igual, la marca queda suelta', () => {
    const d = datosDeDemo();
    const copia = copiaDe(d, '2026-12-09');
    const gym = copia.secciones.find((s) => s.tipo === 'gym')!;
    if (gym.tipo !== 'gym') throw new Error('se esperaba gimnasio');
    gym.ejercicios[0]!.series = gym.ejercicios[0]!.series.filter((s) => s.id !== TEST_125);
    const r = bien(aplicarEdicion(d, copia, AHORA));
    expect(r.repercusion.marcas.map((m) => [m.desenlazada, m.despues.serie_id, m.despues.valor])).toEqual([[true, null, 125]]);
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

  it('una marca de calistenia, solo con su RM real, no gana un estimado al editar su entreno', () => {
    const d = datosDeDemo();
    REF_125(d).test_gym!.estimado = null;
    const copia = copiaDe(d, '2026-12-09');
    copia.comentario = 'Sin tocar el test';
    expect(bien(aplicarEdicion(d, copia, AHORA)).repercusion.marcas).toEqual([]);
  });

  it('lo pendiente pasa a no realizado; sin título no se guarda', () => {
    const d = datosDeDemo();
    const copia = copiaDe(d, '2026-12-09');
    serie(copia, 'ser_d4f398ee-4b5c-1a95-33d9-18086edd77d8').estado = 'pendiente';
    expect(serie(bien(aplicarEdicion(d, copia, AHORA)).sesion!, 'ser_d4f398ee-4b5c-1a95-33d9-18086edd77d8').estado).toBe('no_realizada');
    expect(aplicarEdicion(d, { ...copia, titulo: '  ' }, AHORA)).toEqual({ ok: false, error: es.guardar.sinTitulo });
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

  it('al terminar, la marca se escribe con el entreno y cuenta para el PR', () => {
    const { datos, borrador, fin } = enCurso(S1);
    serie(borrador, S1).kg = 105; // Epley de 5 × 105 = 122,5 kg: más que los 120 de antes
    const r = bien(aplicarTerminar(datos, borrador, fin, { [S1]: 'epley' }, () => 'ref_nueva'));
    expect(r.cambios.guardar.referencias).toMatchObject([{ id: 'ref_nueva', valor: 122.5, metodo: 'epley', reps_test: 5, serie_id: S1, fecha: '2026-12-01' }]);
    expect(r.datos.referencias).toHaveLength(datos.referencias.length + 1);
    expect(serie(r.sesion!, S1).pr).toBe(true);
    expect(r.sesion).toMatchObject({ estado: 'guardada', duracion_s: 3600 });
    expect(hayCambiosFuera(r.repercusion)).toBe(false); // no hay entrenos posteriores
  });

  it('sin guardar la marca no hay PR; con una marca que no supera la anterior, tampoco', () => {
    const { datos, borrador, fin } = enCurso(S1);
    const sinMarca = bien(aplicarTerminar(datos, borrador, fin, { [S1]: null }));
    expect([sinMarca.cambios.guardar.referencias, serie(sinMarca.sesion!, S1).pr]).toEqual([[], false]);
    const conMarca = bien(aplicarTerminar(datos, borrador, fin, { [S1]: 'epley' })); // 110,75 < 120
    expect([conMarca.cambios.guardar.referencias.length, serie(conMarca.sesion!, S1).pr]).toEqual([1, false]);
  });

  it('la marca nueva no cambia los pesos de su propio entreno, sí los del siguiente', () => {
    const { datos, borrador, fin } = enCurso(S1);
    const r = bien(aplicarTerminar(datos, borrador, fin, { [S1]: 'epley' }));
    expect(rmVigentes(r.datos, r.sesion!)('pre:sentadilla')).toBe(120);
    const siguiente = { ...r.sesion!, id: 'ses_otra', fecha: '2026-12-03', inicio_ms: instanteLocal('2026-12-03', 18, 0), secciones: [] };
    expect(rmVigentes(r.datos, siguiente)('pre:sentadilla')).toBe(110.75);
  });

  it('dos tests del mismo ejercicio: cuenta como vigente la mejor marca, en el orden que sea', () => {
    for (const elecciones of [{ [S1]: 'real', [S2]: 'epley' }, { [S1]: 'epley', [S2]: 'real' }] as const) {
      const { datos, borrador, fin } = enCurso(S1, S2);
      const r = bien(aplicarTerminar(datos, borrador, fin, elecciones)); // 95 y 110,75 kg
      expect(r.cambios.guardar.referencias).toHaveLength(2);
      expect(r.repercusion.nuevas.map((n) => n.marca.valor)).toEqual([110.75]);
      const despues = { fecha: '2026-12-03', inicio_ms: instanteLocal('2026-12-03', 18, 0) };
      expect(referenciaVigente(r.datos.referencias, 'gym', 'pre:sentadilla', despues, iniciosPorSerie(r.datos.sesiones))!.valor).toBe(110.75);
    }
  });

  it('al editar un día ya pasado, avisa de los entrenos que calcularán con la marca nueva', () => {
    const d = datosDelEjemplo();
    const test = 'ser_6b4cb242-4a23-d596-2217-beaddbc496cb'; // 24 nov, 5 × 90
    const copia = copiaDe(d, '2026-11-24');
    ponerTest(copia, test);
    const r = bien(aplicarEdicion(d, copia, AHORA, { [test]: 'epley' })); // 105 kg
    expect(r.repercusion.marcas).toEqual([]);
    expect(r.repercusion.nuevas.map((n) => [n.marca.valor, n.marca.fecha, n.afectados])).toEqual([[105, '2026-11-24', [{ rm: 105, entrenos: 1 }]]]); // el 1 dic
    expect(hayCambiosFuera(r.repercusion)).toBe(true);
    // Sin guardar la marca, no cambia nada fuera.
    expect(hayCambiosFuera(bien(aplicarEdicion(d, copia, AHORA, { [test]: null })).repercusion)).toBe(false);
  });

  it('un entreno que ya está guardado no se termina otra vez', () => {
    const d = datosDelEjemplo();
    const guardada = copiaDe(d, '2026-12-01');
    expect(aplicarTerminar(d, { ...guardada, estado: 'borrador' }, AHORA)).toEqual({ ok: false, error: es.guardar.yaGuardada });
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
