import { datosDeDemo, datosDelEjemplo, ponerTest } from '../../dominio/ayuda-pruebas';
import { aplicarEdicion, borrarSesion, hayCambiosFuera } from '../../dominio/edicion';
import { aplicarMarca } from '../../dominio/marcas';
import { instanteLocal } from '../../dominio/fechas';
import { seriesDeSesion } from '../../dominio/series';
import { moverInicio } from '../../dominio/sesion';
import type { SerieGym, SerieHoriz } from '../../dominio/tipos';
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

  it('corregir solo las repeticiones con el RM real: la marca se reescribe, pero no hay nada que avisar', () => {
    const d = datosDeDemo();
    const copia = structuredClone(d.sesiones.find((s) => s.fecha === '2026-12-09')!);
    (seriesDeSesion(copia).find((c) => c.serie.id === TEST_125)!.serie as SerieGym).reps = 2;
    const r = aplicarEdicion(d, copia, AHORA);
    if (!r.ok) throw new Error(r.error);
    expect(r.cambios.guardar.referencias).toMatchObject([{ serie_id: TEST_125, valor: 125, reps_test: 2, test_gym: { real: { kg: 125, reps: 2 } } }]);
    expect(hayCambiosFuera(r.repercusion)).toBe(false);
    expect(lineasRepercusion(r.repercusion, d)).toEqual([]);
  });

  it('cambiar el calzado de un test: dice de qué es ahora la marca, con la misma distancia o con otra', () => {
    const d = datosDelEjemplo();
    const salto = d.sesiones.flatMap((s) => seriesDeSesion(s).map((c) => ({ c, s }))).find(({ c }) => c.seccion === 'horiz' && (c.serie as SerieHoriz).distancia_cm === 652)!;
    salto.c.serie.es_test = true;
    d.referencias.push({ ...d.referencias[0]!, id: 'ref_salto', seccion: 'horiz', clave: 'pre:salto-longitud|12|1', valor: 652, metodo: 'real', reps_test: null, test_gym: null, elecciones: [], serie_id: salto.c.serie.id, origen: 'test', fecha: salto.s.fecha });
    const lineas = (cambios: Partial<SerieHoriz>) => {
      const copia = structuredClone(salto.s);
      Object.assign(seriesDeSesion(copia).find((c) => c.serie.id === salto.c.serie.id)!.serie, cambios);
      const r = aplicarEdicion(d, copia, AHORA);
      if (!r.ok) throw new Error(r.error);
      return lineasRepercusion(r.repercusion, d)[0];
    };
    expect(lineas({ clavos: false })).toBe('Tu marca de 6,52 m pasa de salto de longitud (12 apoyos · con clavos) a salto de longitud (12 apoyos · sin clavos).');
    expect(lineas({ apoyos: 10, distancia_cm: 650 })).toBe('Tu marca de 6,52 m pasa de salto de longitud (12 apoyos · con clavos) a salto de longitud (10 apoyos · con clavos), con 6,50 m.');
  });

  it('mover ese entreno al 1-dic: la marca se mueve y otro entreno calcula con ella', () => {
    const d = datosDeDemo();
    const copia = moverInicio(structuredClone(d.sesiones.find((s) => s.fecha === '2026-12-09')!), '2026-12-01', instanteLocal('2026-12-01', 19, 0));
    const r = aplicarEdicion(d, copia, AHORA);
    if (!r.ok) throw new Error(r.error);
    expect(lineasRepercusion(r.repercusion, d)).toEqual([
      'Tu marca de sentadilla a 90° (125 kg) pasa al 1 dic.',
      '1 entreno calculará sus pesos con 125 kg.',
    ]);
  });

  it('cuántos entrenos cambian de RM, y cuántos se quedan sin él', () => {
    const d = datosDeDemo();
    const sentadilla = d.referencias[0]!;
    const afectados = [{ rm: 117.5, entrenos: 2 }, { rm: null, entrenos: 1 }];
    const repercusion = { marcas: [{ antes: sentadilla, despues: { ...sentadilla, valor: 117.5 }, desenlazada: false, afectados }], nuevas: [], prs: [], semanaNueva: null };
    expect(lineasRepercusion(repercusion, d)).toEqual([
      'Tu marca de sentadilla a 90° pasa de 120 kg a 117,5 kg.',
      '2 entrenos calcularán sus pesos con 117,5 kg.',
      '1 entreno se queda sin RM: sus series en % no tendrán peso planeado.',
    ]);
  });

  it('un test marcado en un entreno pasado: la marca nueva y los entrenos que calcularán con ella', () => {
    const d = datosDelEjemplo();
    const copia = structuredClone(d.sesiones.find((s) => s.fecha === '2026-11-24')!);
    const test = seriesDeSesion(copia)[0]!.serie; // sentadilla, 5 × 90 kg
    ponerTest(copia, test.id);
    const r = aplicarEdicion(d, copia, AHORA, { 'pre:sentadilla': { metodo: 'epley', serie_id: test.id } });
    if (!r.ok) throw new Error(r.error);
    expect(lineasRepercusion(r.repercusion, d)).toEqual(['Nueva marca de sentadilla a 90°: 105 kg, del 24 nov.', '1 entreno calculará sus pesos con 105 kg.']);
  });

  it('borrar: la marca queda suelta y los PR que cambian en otros entrenos', () => {
    const demo = datosDeDemo();
    const r1 = borrarSesion(demo, demo.sesiones.find((s) => s.fecha === '2026-12-09')!.id, AHORA);
    if (!r1.ok) throw new Error(r1.error);
    expect(lineasRepercusion(r1.repercusion, demo)).toEqual([
      'Tu marca de sentadilla a 90° de 125 kg ya no viene de ningún entreno. Sigue en Marcas, donde puedes corregirla o borrarla.',
    ]);

    const ej = datosDelEjemplo();
    const r2 = borrarSesion(ej, ej.sesiones.find((s) => s.fecha === '2026-11-24')!.id, AHORA);
    if (!r2.ok) throw new Error(r2.error);
    expect(lineasRepercusion(r2.repercusion, ej).sort()).toEqual(
      ['Deja de ser PR: Salto de altura del 1 dic (1,85 m · 9 apoyos · con clavos).', 'Deja de ser PR: Salto de longitud del 1 dic (6,52 m · 12 apoyos · con clavos).'].sort(),
    );
  });

  it('en gimnasio dice cuál de los dos PR es: 121 kg a mano antes del test de 125', () => {
    const d = datosDeDemo();
    const rm = d.referencias.find((r) => r.valor === 120)!;
    const conMarca = (valor: number, datos = d) => {
      const r = aplicarMarca(datos, { guardar: { ...rm, id: 'ref_nueva', valor, metodo: 'manual', reps_test: null, test_gym: null, elecciones: [], fecha: '2026-12-01' } }, AHORA);
      if (!r.ok) throw new Error(r.error);
      return { datos: r.datos, lineas: lineasRepercusion({ marcas: [], nuevas: [], prs: r.repercusion.prs, semanaNueva: null }, datos) };
    };
    expect(conMarca(121).lineas).toEqual([]);
    expect(conMarca(130).lineas).toEqual(['Deja de ser PR real: Sentadilla del 9 dic (125 kg).']);
    expect(conMarca(121, conMarca(130).datos).lineas).toEqual(['Pasa a ser PR real: Sentadilla del 9 dic (125 kg).']);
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
