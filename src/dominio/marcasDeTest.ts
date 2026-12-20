// Los tests de gimnasio, carrera y saltos horizontales que crean su marca al terminar el entreno
// o al guardar una edición (4.6), sin interfaz.
import { puedeSerTest } from './gimnasio';
import { valorDesdeTest } from './referencias';
import { marcaDeSerie, seriesDeSesion } from './series';
import type { Instante, Referencia, SerieGym, Sesion } from './tipos';

export interface TestGym {
  seccion: 'gym';
  serie_id: string;
  ejercicio_id: string;
  nombre: string;
  reps: number;
  kg: number;
}

/** Donde la marca es lo hecho, sin nada que estimar. */
export interface TestMedido {
  seccion: 'carrera' | 'horiz';
  serie_id: string;
  clave: string;
  /** Centésimas en carrera y cm en saltos. */
  valor: number;
}

/** Una serie de test hecha que aún no tiene su marca. */
export type TestSinMarca = TestGym | TestMedido;

/** La marca real (los kg levantados) o la estimada con Epley. */
export type MetodoTest = 'real' | 'epley';

/** Qué se hace con cada test, por el `id` de su serie. `null`, o si no está: no se guarda su marca. */
export type EleccionesTest = Readonly<Record<string, MetodoTest | null>>;

/** Los tests del entreno que aún no tienen su `Referencia`, en orden. */
export function testsSinMarca(sesion: Sesion, referencias: readonly Referencia[]): TestSinMarca[] {
  const conMarca = new Set(referencias.map((r) => r.serie_id));
  return seriesDeSesion(sesion).flatMap((ctx): TestSinMarca[] => {
    const { seccion, serie, ejercicio } = ctx;
    if (!serie.es_test || conMarca.has(serie.id)) return [];
    if (seccion === 'carrera' || seccion === 'horiz') {
      const m = marcaDeSerie(ctx);
      return m && !m.conVallas ? [{ seccion, serie_id: serie.id, clave: m.clave, valor: m.valor }] : []; // con vallas, nunca (7, regla 6)
    }
    if (seccion !== 'gym') return [];
    const { reps, kg } = serie as SerieGym;
    if (!puedeSerTest(serie as SerieGym) || reps === null || kg === null) return [];
    return [{ seccion, serie_id: serie.id, ejercicio_id: ejercicio.ejercicio_id, nombre: ejercicio.nombre, reps, kg }];
  });
}

/** Con 1 repetición no hay nada que estimar: la marca son los kg (4.6). En carrera y en saltos, nunca: la marca es lo hecho. */
export const seEstima = (test: Pick<TestGym, 'reps'> | TestMedido): boolean => 'reps' in test && test.reps > 1;

/** Lo que sale marcado de partida: la estimada, si la hay. */
export function eleccionesDePartida(tests: readonly TestSinMarca[]): EleccionesTest {
  return Object.fromEntries(tests.map((t) => [t.serie_id, seEstima(t) ? 'epley' : 'real']));
}

/** Las marcas que se crean con esas elecciones, con la fecha del entreno y enlazadas a su serie. */
export function marcasDeTests(
  sesion: Sesion,
  referencias: readonly Referencia[],
  elecciones: EleccionesTest,
  ahora: Instante,
  nuevoId: () => string = () => crypto.randomUUID(),
): Referencia[] {
  return testsSinMarca(sesion, referencias).flatMap((t) => {
    const elegido = elecciones[t.serie_id];
    if (!elegido) return [];
    const metodo = seEstima(t) ? elegido : 'real';
    return [
      {
        id: nuevoId(),
        creado_en: ahora,
        actualizado_en: ahora,
        seccion: t.seccion,
        // En gimnasio, el PR es de cada ejercicio, aunque use el RM de otro (7, regla 7).
        ...(t.seccion === 'gym'
          ? { clave: t.ejercicio_id, valor: valorDesdeTest(t.kg, t.reps, metodo), reps_test: t.reps }
          : { clave: t.clave, valor: t.valor, reps_test: null }),
        metodo,
        serie_id: t.serie_id,
        origen: 'test',
        fecha: sesion.fecha,
        nota: null,
      },
    ];
  });
}
