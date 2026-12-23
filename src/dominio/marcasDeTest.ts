// Los tests que crean su marca al terminar el entreno o al guardar una edición
// (4.6), sin interfaz. En gimnasio el test es de todo el ejercicio: puede llevar
// varias series, pero da una sola marca.
import { esCalistenia } from './catalogo';
import { ejerciciosGym, puedeSerTest } from './gimnasio';
import { camposDeTest, metodosElegibles, testDeUnaSerie, valorDeTest } from './referencias';
import { marcaDeSerie, seriesDeSesion } from './series';
import type { Datos, EjercicioGym, Instante, MetodoRM, Referencia, SeccionId, SeriesDeTest, Sesion } from './tipos';

// ---------- Las series del test de un ejercicio de gimnasio ----------

/** Una serie hecha con kg de un ejercicio en test. */
export interface SerieDeTest {
  id: string;
  kg: number;
  reps: number;
  rir: number | null;
  /** La elegida para el estimado. */
  es_test: boolean;
}

/**
 * Las series que cuentan en el test de un ejercicio, en orden: las hechas con
 * kg. Ninguna si el ejercicio no es un test o no es un día de test. Si el
 * ejercicio sale dos veces en el entreno, es un solo test.
 */
export function seriesDeTest(sesion: Sesion, ejercicioId: string): SerieDeTest[] {
  const suyos = ejerciciosGym(sesion).filter((e) => e.ejercicio_id === ejercicioId);
  return sesion.es_dia_test && suyos.some((e) => e.es_test) ? hechasConKg(suyos) : [];
}

const hechasConKg = (ejercicios: readonly EjercicioGym[]): SerieDeTest[] =>
  ejercicios
    .flatMap((e) => e.series)
    .flatMap((s) => (puedeSerTest(s) && s.kg !== null && s.reps !== null && s.reps > 0 ? [{ id: s.id, kg: s.kg, reps: s.reps, rir: s.rir, es_test: s.es_test }] : []));

/** La serie más pesada; a igual peso, la de más repeticiones; si siguen empatadas, la que tiene RIR y, si no, la última. */
function masPesada(series: readonly SerieDeTest[]): SerieDeTest | null {
  const comparar = (a: SerieDeTest, b: SerieDeTest) => a.kg - b.kg || a.reps - b.reps || Number(a.rir !== null) - Number(b.rir !== null);
  return series.reduce<SerieDeTest | null>((m, s) => (m === null || comparar(s, m) >= 0 ? s : m), null);
}

/** De qué serie sale el estimado si el usuario no dice otra cosa: la elegida o, si no hay ninguna, la más pesada. */
export const serieDelEstimado = (series: readonly SerieDeTest[]): SerieDeTest | null => masPesada(series.filter((s) => s.es_test)) ?? masPesada(series);

/** Lo hecho en un test si el estimado sale de esa serie. El RM real es siempre el de la más pesada, salga de donde salga el estimado. */
export function testCon(series: readonly SerieDeTest[], elegida: SerieDeTest, soloReal: boolean): SeriesDeTest {
  const { kg, reps } = masPesada(series) ?? elegida;
  return { real: { kg, reps }, estimado: soloReal ? null : { kg: elegida.kg, reps: elegida.reps, rir: elegida.rir } };
}

/** El RM con el que se queda un test: el preferido o, si con esas series no se puede, el más parecido. Sin preferencia, el estimado, con RIR si lo hay. */
export function metodoPara(test: SeriesDeTest, preferido: MetodoRM | null): MetodoRM {
  const elegibles = metodosElegibles(test);
  const orden: MetodoRM[] = preferido === 'real' ? ['real'] : preferido === 'epley' ? ['epley', 'epley_rir'] : ['epley_rir', 'epley'];
  return orden.find((m) => elegibles.includes(m)) ?? 'real';
}

/**
 * Lo último que se eligió en un ejercicio, o `null`. Solo cuentan los tests en
 * los que había algo que elegir: uno de 1 × 120 sin RIR no dice nada. Y «sin
 * RIR» o «con RIR», el último que se eligió pudiendo elegir entre los dos.
 */
function ultimaEleccion(referencias: readonly Referencia[], ejercicioId: string): MetodoRM | null {
  const elegidas = referencias
    .flatMap((r) => {
      if (r.seccion !== 'gym' || r.clave !== ejercicioId || r.test_gym === null) return [];
      const opciones = metodosElegibles(r.test_gym).length;
      return opciones > 1 ? r.elecciones.map((e) => ({ metodo: e.metodo, opciones, cuando: e.desde_ms ?? r.creado_en })) : [];
    })
    .sort((a, b) => a.cuando - b.cuando);
  const ultima = elegidas.at(-1)?.metodo ?? null;
  if (ultima === null || ultima === 'real') return ultima;
  return elegidas.filter((e) => e.opciones > 2 && e.metodo !== 'real').at(-1)?.metodo ?? 'epley_rir';
}

// ---------- Los tests que aún no tienen su marca ----------

/** Qué marca se guarda de un test: el RM de los % y la serie de la que sale el estimado. En lo demás, `real` y su serie. */
export interface EleccionTest {
  metodo: MetodoRM;
  serie_id: string;
}

export interface TestGym {
  seccion: 'gym';
  /** El del ejercicio. */
  id: string;
  nombre: string;
  series: SerieDeTest[];
  /** En calistenia solo hay RM real: los kg son el lastre. */
  soloReal: boolean;
  /** El otro ejercicio de cuyo RM salen sus %, o `null` si salen del suyo (4.5). */
  rmDe: string | null;
  /** Lo que sale ya decidido. */
  partida: EleccionTest;
}

/** Donde la marca es lo hecho, sin nada que elegir: uno por serie. */
export interface TestMedido {
  seccion: Exclude<SeccionId, 'gym'>;
  /** El de su serie. */
  id: string;
  clave: string;
  /** Centésimas en carrera y cm en saltos y lanzamientos. */
  valor: number;
}

export type TestSinMarca = TestGym | TestMedido;

/** Qué se hace con cada test, por su `id`. `null`, o si no está: no se guarda su marca. */
export type EleccionesTest = Readonly<Record<string, EleccionTest | null>>;

type DatosDeTests = Pick<Datos, 'sesiones' | 'referencias' | 'ejercicios'>;

/** Los tests del entreno que ya tienen su marca, por su `id`. Al editar, también si su serie se acaba de quitar: la marca pasa a otra del ejercicio. */
function conMarca(sesion: Sesion, { sesiones, referencias }: DatosDeTests): Set<string> {
  const guardada = sesiones.find((s) => s.id === sesion.id);
  const series = new Set([...(guardada ? seriesDeSesion(guardada) : []), ...seriesDeSesion(sesion)].map((c) => c.serie.id));
  return new Set(referencias.flatMap((r) => (r.serie_id !== null && series.has(r.serie_id) ? [r.seccion === 'gym' ? r.clave : r.serie_id] : [])));
}

/**
 * Los tests del entreno que hay que decidir, en orden: los que no tienen su
 * `Referencia` ni la van a recuperar.
 */
export function testsSinMarca(sesion: Sesion, datos: DatosDeTests): TestSinMarca[] {
  const vuelven = new Set(marcasQueVuelven(sesion, datos).map((v) => v.test.id));
  return testsSinEnlace(sesion, datos).filter((t) => !vuelven.has(t.id));
}

/** Los tests del entreno sin una `Referencia` enlazada, en orden. */
function testsSinEnlace(sesion: Sesion, datos: DatosDeTests): TestSinMarca[] {
  const vistos = conMarca(sesion, datos);
  return seriesDeSesion(sesion).flatMap((ctx): TestSinMarca[] => {
    const { seccion, serie, ejercicio } = ctx;
    const id = seccion === 'gym' ? ejercicio.ejercicio_id : serie.id;
    if (vistos.has(id)) return [];
    if (seccion !== 'gym') {
      const m = serie.es_test ? marcaDeSerie(ctx) : null;
      return m && !m.conVallas ? [{ seccion, id, clave: m.clave, valor: m.valor }] : []; // con vallas, nunca (7, regla 6)
    }
    vistos.add(id);
    const series = seriesDeTest(sesion, id);
    const elegida = serieDelEstimado(series);
    if (!elegida) return [];
    const soloReal = esCalistenia(datos.ejercicios, id);
    const { rm_de_id } = ejercicio as EjercicioGym;
    const metodo = metodoPara(testCon(series, elegida, soloReal), ultimaEleccion(datos.referencias, id));
    return [{ seccion, id, nombre: ejercicio.nombre, series, soloReal, rmDe: rm_de_id === id ? null : rm_de_id, partida: { metodo, serie_id: elegida.id } }];
  });
}

export function eleccionesDePartida(tests: readonly TestSinMarca[]): EleccionesTest {
  return Object.fromEntries(tests.map((t) => [t.id, t.seccion === 'gym' ? t.partida : { metodo: 'real', serie_id: t.id }]));
}

// ---------- Las marcas que vuelven a su test ----------

const mismoTest = (a: SeriesDeTest, b: SeriesDeTest): boolean =>
  a.real.kg === b.real.kg && a.real.reps === b.real.reps && a.estimado?.kg === b.estimado?.kg && a.estimado?.reps === b.estimado?.reps && a.estimado?.rir === b.estimado?.rir;

/** La serie de la que salía una marca suelta de gimnasio, si lo que guarda es justo lo que dan esas series. */
function serieDeSuelta(ref: Referencia, series: readonly SerieDeTest[]): SerieDeTest | null {
  const { test_gym: test, metodo } = ref;
  const da = (s: SerieDeTest): boolean => {
    if (s.reps !== ref.reps_test || metodo === 'manual') return false;
    return test ? mismoTest(test, testCon(series, s, test.estimado === null)) : valorDeTest(testDeUnaSerie(s), metodo) === ref.valor;
  };
  return series.find(da) ?? null;
}

/**
 * Los tests que recuperan la marca suelta que dejaron al apagarse (4.6). Una
 * suelta no guarda de qué entreno era: se reconoce porque es del mismo día y de
 * la misma clave, y vale justo lo que da la serie, en el entreno guardado o en
 * la versión nueva. Las escritas a mano no cuentan.
 */
function marcasQueVuelven(sesion: Sesion, datos: DatosDeTests): { test: TestSinMarca; marca: Referencia; serie: SerieDeTest | null }[] {
  const guardada = datos.sesiones.find((s) => s.id === sesion.id) ?? sesion;
  const usadas = new Set<Referencia>();
  // Si hay dos iguales, la última que se tocó.
  const sueltas = datos.referencias.filter((r) => r.serie_id === null && r.metodo !== 'manual' && r.fecha === guardada.fecha).sort((a, b) => b.actualizado_en - a.actualizado_en);
  return testsSinEnlace(sesion, datos).flatMap((test) => {
    for (const marca of sueltas) {
      if (marca.seccion !== test.seccion || usadas.has(marca)) continue;
      let serie: SerieDeTest | null = null;
      if (test.seccion === 'gym') {
        if (marca.clave !== test.id) continue;
        serie = serieDeSuelta(marca, hechasConKg(ejerciciosGym(guardada).filter((e) => e.ejercicio_id === test.id))) ?? serieDeSuelta(marca, test.series);
        if (!serie) continue;
      } else {
        const previa = seriesDeSesion(guardada).find((c) => c.serie.id === test.id);
        const da = [test, previa ? marcaDeSerie(previa) : null].some((m) => m?.clave === marca.clave && m.valor === marca.valor);
        if (!da) continue;
      }
      usadas.add(marca);
      return [{ test, marca, serie }];
    }
    return [];
  });
}

/** Las referencias con las sueltas que vuelven a su test ya enlazadas, con su nota y sus elecciones. Las demás, el mismo objeto. */
export function recuperarMarcas(sesion: Sesion, datos: DatosDeTests, ahora: Instante): Referencia[] {
  const vueltas = new Map(
    marcasQueVuelven(sesion, datos).map(({ test: t, marca, serie }): [Referencia, Referencia] => {
      const comun = { ...marca, fecha: sesion.fecha, actualizado_en: ahora };
      if (t.seccion !== 'gym') return [marca, { ...comun, clave: t.clave, valor: t.valor, serie_id: t.id }];
      const suya = t.series.find((s) => s.id === serie?.id) ?? serieDelEstimado(t.series)!;
      const elecciones = marca.elecciones.length > 0 ? marca.elecciones : [{ metodo: marca.metodo as MetodoRM, desde_ms: null }];
      return [marca, { ...comun, serie_id: suya.id, reps_test: suya.reps, ...camposDeTest(testCon(t.series, suya, t.soloReal), elecciones) }];
    }),
  );
  return datos.referencias.map((r) => vueltas.get(r) ?? r);
}

// ---------- Las marcas nuevas ----------

/** Lo que se guarda de un test de gimnasio con esa elección. Si con esa serie no se puede ese RM, el más parecido. */
export function testElegido(t: TestGym, elegido: EleccionTest): { serie: SerieDeTest; test: SeriesDeTest; metodo: MetodoRM } {
  const serie = t.series.find((s) => s.id === elegido.serie_id) ?? serieDelEstimado(t.series)!;
  const test = testCon(t.series, serie, t.soloReal);
  return { serie, test, metodo: metodoPara(test, elegido.metodo) };
}

/** Las marcas que se crean con esas elecciones, con la fecha del entreno y enlazadas a su serie. */
export function marcasDeTests(
  sesion: Sesion,
  datos: DatosDeTests,
  elecciones: EleccionesTest,
  ahora: Instante,
  nuevoId: () => string = () => crypto.randomUUID(),
): Referencia[] {
  return testsSinMarca(sesion, datos).flatMap((t): Referencia[] => {
    const elegido = elecciones[t.id];
    if (!elegido) return [];
    const comun = { id: nuevoId(), creado_en: ahora, actualizado_en: ahora, origen: 'test' as const, fecha: sesion.fecha, nota: null };
    if (t.seccion !== 'gym') {
      return [{ ...comun, seccion: t.seccion, clave: t.clave, valor: t.valor, metodo: 'real', reps_test: null, serie_id: t.id, test_gym: null, elecciones: [] }];
    }
    const { serie, test, metodo } = testElegido(t, elegido);
    // La marca es del ejercicio, aunque sus % salgan del RM de otro (7, regla 7).
    return [{ ...comun, seccion: 'gym', clave: t.id, reps_test: serie.reps, serie_id: serie.id, ...camposDeTest(test, [{ metodo, desde_ms: null }]) }];
  });
}

// ---------- Al guardar ----------

/**
 * Deja `es_test` solo en la serie de la marca de cada ejercicio en test o, si no
 * se guardó, en la que la daría. `enlazadas`: las series que tienen marca. El
 * interruptor de cada ejercicio se queda como estaba, también si ya no es un día
 * de test, y vale para todas las veces que sale el ejercicio.
 */
export function marcarSeriesDeTest(sesion: Sesion, enlazadas: ReadonlySet<string | null>): Sesion {
  const enTest = new Set(ejerciciosGym(sesion).flatMap((e) => (e.es_test ? [e.ejercicio_id] : [])));
  const marcadas = new Set(
    [...enTest].flatMap((id) => {
      const series = seriesDeTest(sesion, id);
      const conMarca = series.filter((s) => enlazadas.has(s.id));
      return (conMarca.length > 0 ? conMarca : [serieDelEstimado(series)]).map((s) => s?.id);
    }),
  );
  return {
    ...sesion,
    secciones: sesion.secciones.map((sec) =>
      sec.tipo !== 'gym'
        ? sec
        : { ...sec, ejercicios: sec.ejercicios.map((e) => ({ ...e, es_test: enTest.has(e.ejercicio_id), series: e.series.map((s) => ({ ...s, es_test: marcadas.has(s.id) })) })) },
    ),
  };
}

/**
 * El entreno con el estimado del test saliendo de otra serie de su ejercicio. Al
 * guardarlo como una edición (4.4.1), su marca pasa a ella y se recalcula desde
 * el test, con todas sus elecciones: es una corrección (4.6).
 */
export function estimarCon(sesion: Sesion, serieId: string): Sesion {
  const ejercicio = ejerciciosGym(sesion).find((e) => e.series.some((s) => s.id === serieId))?.ejercicio_id;
  return {
    ...sesion,
    secciones: sesion.secciones.map((sec) =>
      sec.tipo !== 'gym'
        ? sec
        : { ...sec, ejercicios: sec.ejercicios.map((e) => (e.ejercicio_id !== ejercicio ? e : { ...e, series: e.series.map((s) => ({ ...s, es_test: s.id === serieId })) })) },
    ),
  };
}
