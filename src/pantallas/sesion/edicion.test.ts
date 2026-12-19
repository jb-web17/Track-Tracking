import { datosDeDemo, datosDelEjemplo } from '../../dominio/ayuda-pruebas';
import { aplicarEdicion, borrarSesion } from '../../dominio/edicion';
import { instanteLocal } from '../../dominio/fechas';
import { seriesDeSesion } from '../../dominio/series';
import { moverInicio } from '../../dominio/sesion';
import type { SerieGym } from '../../dominio/tipos';
import { leerHora, leerMinutos, lineaSemanaNueva, lineasRepercusion, nombreMarca, valorHora, valorMarca, valorMinutos } from './edicion';

const AHORA = new Date(2026, 11, 13, 21, 0).getTime();
const TEST_125 = 'ser_f38b2ffc-80a4-df5a-51c9-bc701e7ea419';

describe('lo que se enseña antes de guardar o borrar (sección 7, regla 5)', () => {
  it('nombre y valor de una marca', () => {
    const d = datosDeDemo();
    const [sentadilla, , sesenta] = d.referencias;
    expect([nombreMarca(sentadilla!, d), valorMarca(sentadilla!)]).toEqual(['sentadilla a 90°', '120 kg']);
    expect([nombreMarca(sesenta!, d), valorMarca(sesenta!)]).toEqual(['60 m con clavos', '7,48 s']);
  });

  it('corregir el test de 125 a 120 kg', () => {
    const d = datosDeDemo();
    const copia = structuredClone(d.sesiones.find((s) => s.fecha === '2026-12-09')!);
    (seriesDeSesion(copia).find((c) => c.serie.id === TEST_125)!.serie as SerieGym).kg = 120;
    const r = aplicarEdicion(d, copia, AHORA);
    if (!r.ok) throw new Error(r.error);
    expect(lineasRepercusion(r.repercusion, d)).toEqual(['Tu marca de sentadilla a 90° pasa de 125 kg a 120 kg.']);
  });

  it('mover ese entreno al 1-dic: la marca se mueve y un entreno posterior calcula con ella', () => {
    const d = datosDeDemo();
    const copia = moverInicio(structuredClone(d.sesiones.find((s) => s.fecha === '2026-12-09')!), '2026-12-01', instanteLocal('2026-12-01', 19, 0));
    const r = aplicarEdicion(d, copia, AHORA);
    if (!r.ok) throw new Error(r.error);
    expect(lineasRepercusion(r.repercusion, d)).toEqual([
      'Tu marca de sentadilla a 90° (125 kg) pasa al 1 dic.',
      '1 entreno posterior calculará sus pesos con 125 kg.',
    ]);
  });

  it('una marca de carrera cambia los objetivos de los entrenos posteriores, no los pesos', () => {
    // Cada frase habla de una sola marca: una de gimnasio solo cambia pesos y
    // una de carrera solo cambia objetivos (5.1 y 5.2). Ninguna copia de
    // `pruebas/` trae una marca de carrera enlazada a una serie, así que se
    // toma la de 60 m de demo_corta y se cambia solo su valor (7,48 → 7,42 s).
    const d = datosDeDemo();
    const sesenta = d.referencias[2]!;
    const repercusion = { marcas: [{ antes: sesenta, despues: { ...sesenta, valor: 742 }, desenlazada: false, posteriores: 2 }], nuevas: [], prs: [], semanaNueva: null };
    expect(lineasRepercusion(repercusion, d)).toEqual([
      'Tu marca de 60 m con clavos pasa de 7,48 s a 7,42 s.',
      '2 entrenos posteriores calcularán sus objetivos con 7,42 s.',
    ]);
  });

  it('un test marcado en un entreno pasado: la marca nueva y los entrenos que calcularán con ella', () => {
    const d = datosDelEjemplo();
    const copia = structuredClone(d.sesiones.find((s) => s.fecha === '2026-11-24')!);
    const test = seriesDeSesion(copia)[0]!.serie; // sentadilla, 5 × 90 kg
    test.es_test = true;
    const r = aplicarEdicion(d, copia, AHORA, { [test.id]: 'epley' });
    if (!r.ok) throw new Error(r.error);
    expect(lineasRepercusion(r.repercusion, d)).toEqual(['Nueva marca de sentadilla a 90°: 105 kg, del 24 nov.', '1 entreno posterior calculará sus pesos con 105 kg.']);
  });

  it('borrar: la marca queda a mano y los PR que cambian en otros entrenos', () => {
    const demo = datosDeDemo();
    const r1 = borrarSesion(demo, demo.sesiones.find((s) => s.fecha === '2026-12-09')!.id, AHORA);
    if (!r1.ok) throw new Error(r1.error);
    expect(lineasRepercusion(r1.repercusion, demo)).toEqual([
      'Tu marca de sentadilla a 90° de 125 kg ya no viene de ningún entreno: queda como marca a mano. Puedes borrarla en Marcas.',
    ]);

    const ej = datosDelEjemplo();
    const r2 = borrarSesion(ej, ej.sesiones.find((s) => s.fecha === '2026-11-24')!.id, AHORA);
    if (!r2.ok) throw new Error(r2.error);
    expect(lineasRepercusion(r2.repercusion, ej).sort()).toEqual(
      ['Deja de ser PR: Salto de altura del 1 dic (1,85 m · con clavos).', 'Deja de ser PR: Salto de longitud del 1 dic (6,52 m · 12 apoyos · con clavos).'].sort(),
    );
  });

  it('la semana creada sola, en la pantalla final', () => {
    expect(lineaSemanaNueva(null)).toBeNull();
    expect(lineaSemanaNueva({ id: 's', creado_en: 0, actualizado_en: 0, ciclo_id: null, fecha_inicio: '2026-11-23', tipo: 'Carga 1', nota: null })).toBe(
      'La semana del 23 nov se ha creado como Carga 1. Puedes cambiarla en el calendario.',
    );
  });
});

describe('campos de hora y duración', () => {
  it('hora: «HH:MM» de ida y vuelta', () => {
    expect(valorHora(instanteLocal('2026-12-02', 8, 5))).toBe('08:05');
    expect(leerHora('18:30')).toEqual({ horas: 18, minutos: 30 });
    expect(leerHora('')).toBeNull();
    expect(leerHora('25:00')).toBeNull();
  });

  it('duración en minutos: vacía es «no se sabe», con letras no vale', () => {
    expect(valorMinutos(4500)).toBe('75');
    expect(valorMinutos(null)).toBe('');
    expect(leerMinutos('75')).toBe(4500);
    expect(leerMinutos(' ')).toBeNull();
    expect(leerMinutos('-5')).toBeUndefined();
    expect(leerMinutos('1h')).toBeUndefined();
  });
});
