// El detalle de gimnasio (4.6 y decisión 20), sobre demo_corta.json.
import { datosDeDemo } from './ayuda-pruebas';
import { detalleDeGimnasio, tablaDePorcentajes } from './detalleGimnasio';
import { elegirRM } from './marcas';
import { camposDeTest, testDeUnaSerie } from './referencias';
import type { Datos, MetodoRM, Referencia } from './tipos';

const SENTADILLA = 'pre:sentadilla';
const kg = (rm: number) => tablaDePorcentajes(rm).map((f) => f.kg);
/** El último test de sentadilla, con otra serie y otro RM elegido. */
function conTest(d: Datos, serie: { kg: number; reps: number; rir: number | null }, metodo: MetodoRM): Referencia {
  const ref = d.referencias.find((r) => r.clave === SENTADILLA && r.fecha === '2026-12-09')!;
  return Object.assign(ref, { reps_test: serie.reps }, camposDeTest(testDeUnaSerie(serie), [{ metodo, desde_ms: null }]));
}

describe('la tabla de porcentajes', () => {
  it('3 × 110 kg con RIR 0: con el estimado y con el real', () => {
    expect(tablaDePorcentajes(121).map((f) => f.pct)).toEqual([70, 75, 80, 85, 90, 95]);
    expect(kg(121)).toEqual([85, 90, 97.5, 102.5, 110, 115]);
    expect(kg(110)).toEqual([77.5, 82.5, 87.5, 92.5, 100, 105]);
  });

  it('cambia con el RM elegido', () => {
    const d = datosDeDemo();
    const ref = conTest(d, { kg: 110, reps: 3, rir: 0 }, 'epley_rir');
    expect(detalleDeGimnasio(d, SENTADILLA)).toMatchObject({ vigente: { valor: 121 }, porcentajesDe: null, tabla: [{ pct: 70, kg: 85 }, {}, {}, {}, {}, { pct: 95, kg: 115 }] });
    Object.assign(ref, elegirRM(ref, 'real', Date.now()));
    expect(detalleDeGimnasio(d, SENTADILLA)).toMatchObject({ vigente: { valor: 110 }, tabla: [{ pct: 70, kg: 77.5 }, {}, {}, {}, {}, { pct: 95, kg: 105 }] });
  });

  it('una variante sin RM propio usa el de su base, y con uno propio, el suyo', () => {
    const d = datosDeDemo();
    const variante = { ...d.ejercicios.find((e) => e.id === SENTADILLA)!, id: 'usr:a', base_id: SENTADILLA, rm_propio: false, predefinido: false };
    d.ejercicios.push(variante);
    expect(detalleDeGimnasio(d, variante.id)).toMatchObject({ tarjeta: null, porcentajesDe: SENTADILLA, vigente: { valor: 125 }, evolucion: [] });
    variante.rm_propio = true;
    expect(detalleDeGimnasio(d, variante.id)).toMatchObject({ porcentajesDe: null, vigente: null, tabla: [] });
  });
});

describe('la evolución', () => {
  const puntos = (d: Datos) => detalleDeGimnasio(d, SENTADILLA).evolucion.map((p) => [p.fecha, p.estimado, p.conRir, p.real]);

  it('de repeticiones únicas, solo el real: el estimado diría lo mismo', () => {
    expect(puntos(datosDeDemo())).toEqual([['2026-11-10', null, false, 120], ['2026-12-09', null, false, 125]]);
  });

  it('el estimado, con RIR si lo hay; si no, sin él', () => {
    const d = datosDeDemo();
    conTest(d, { kg: 110, reps: 3, rir: 1 }, 'real');
    expect(puntos(d)).toEqual([['2026-11-10', 120, false, 120], ['2026-12-09', 124.75, true, 110]]);
  });

  it('un solo test no se dibuja, y una marca a mano no es un test', () => {
    const d = datosDeDemo();
    expect(detalleDeGimnasio(d, 'pre:press-banca').evolucion).toEqual([]);
    const antiguo = d.referencias.find((r) => r.clave === SENTADILLA && r.fecha === '2026-11-10')!;
    Object.assign(antiguo, { metodo: 'manual', test_gym: null, elecciones: [] });
    expect(detalleDeGimnasio(d, SENTADILLA)).toMatchObject({ evolucion: [], tarjeta: { marcas: [{}, {}] } });
  });

  it('los seis últimos, del más antiguo al más reciente', () => {
    const d = datosDeDemo();
    const ref = d.referencias.find((r) => r.clave === SENTADILLA && r.fecha === '2026-11-10')!;
    for (let mes = 1; mes <= 9; mes++) d.referencias.push({ ...ref, id: `ref_${mes}`, fecha: `2026-0${mes}-10` });
    expect(detalleDeGimnasio(d, SENTADILLA).evolucion.map((p) => p.fecha!.slice(5))).toEqual(['06-10', '07-10', '08-10', '09-10', '11-10', '12-09']);
  });
});

it('calistenia: solo el lastre, sin tabla ni estimados', () => {
  const d = datosDeDemo();
  conTest(d, { kg: 20, reps: 5, rir: null }, 'real');
  d.ejercicios.find((e) => e.id === SENTADILLA)!.modalidad = 'calistenia';
  const { calistenia, tabla, vigente, evolucion } = detalleDeGimnasio(d, SENTADILLA);
  expect([calistenia, tabla, vigente!.valor, evolucion.map((p) => [p.estimado, p.real])]).toEqual([true, [], 20, [[null, 120], [null, 20]]]);
});
