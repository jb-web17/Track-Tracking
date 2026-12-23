// Terminar el entreno en curso, y editar y borrar los guardados (4.4.1), sin
// interfaz. Lo que cambia la sesión, las marcas de sus tests y las que ya venían
// de sus series (4.6), los PR de todas las sesiones (sección 7, regla 5) y la
// semana que falte (4.3) se calcula aquí y se devuelve como una lista de cambios
// para escribirla en una sola transacción.
import { es } from '../textos/es';
import { esCalistenia } from './catalogo';
import { prsDeGimnasio, recalcularPR, type PRDeGimnasio } from './pr';
import { marcarSeriesDeTest, marcasDeTests, recuperarMarcas, serieDelEstimado, seriesDeTest, testCon, type EleccionesTest } from './marcasDeTest';
import { camposDeTest, iniciosPorSerie, masReciente, referenciasAlMover, rmVigente, usaRM } from './referencias';
import { marcaDeSerie, seriesDeSesion, type SerieEnContexto } from './series';
import { cerrarSesion, errorDeMomento, esAPosteriori, terminarSesion } from './sesion';
import { semanaQueFalta } from './semanas';
import type { Datos, Instante, Referencia, SemanaCarga, Sesion } from './tipos';
import { validarDatos, type ErrorValidacion } from './validacion';

/** Entrenos guardados cuyos pesos por % pasan a salir de otro RM. `rm: null`: se quedan sin él. */
export interface EntrenosAfectados {
  rm: number | null;
  entrenos: number;
}

/** Una referencia que viene de una serie del entreno y cambia al guardar. */
export interface CambioMarca {
  antes: Referencia;
  despues: Referencia;
  /** Su serie ya no existe o ya no es un test: queda suelta, sin entreno (4.6). */
  desenlazada: boolean;
  /** Los demás entrenos guardados que calcularán con otro RM. */
  afectados: EntrenosAfectados[];
}

/** La marca que crea un test al guardar (4.6). */
export interface MarcaNueva {
  marca: Referencia;
  /** Los demás entrenos guardados que calcularán con otro RM: pasa si el test es de un día ya pasado. */
  afectados: EntrenosAfectados[];
}

/** Una serie de otro entreno que gana o pierde el PR. */
export interface CambioPR {
  sesion: Sesion;
  serie: SerieEnContexto;
  esPR: boolean;
  /** En gimnasio, cuál de los dos es (o era). */
  gym: PRDeGimnasio | null;
}

/** Lo que un cambio altera fuera del entreno editado, para enseñarlo antes de guardar (7, regla 5). */
export interface Repercusion {
  /** Solo las que cambian de valor, fecha o clave, pierden su serie o cambian el RM de otro entreno. */
  marcas: CambioMarca[];
  /** Una por ejercicio: si hay varios tests suyos, la que queda vigente. */
  nuevas: MarcaNueva[];
  prs: CambioPR[];
  /** La semana que se crea sola con el tipo sugerido (4.3), si hace falta. */
  semanaNueva: SemanaCarga | null;
}

/** Si hay que pedir confirmación: cambian PR o pesos de otros entrenos, o marcas que vienen de sus series. */
export function hayCambiosFuera(r: Repercusion): boolean {
  return r.marcas.length > 0 || r.prs.length > 0 || r.nuevas.some((n) => n.afectados.length > 0);
}

/** Lo que hay que escribir, todo en una transacción. */
export interface CambiosEdicion {
  guardar: { sesiones: Sesion[]; referencias: Referencia[]; semanas: SemanaCarga[] };
  borrar: { sesiones: string[] };
}

export type ResultadoEdicion =
  | { ok: true; datos: Datos; sesion: Sesion | null; cambios: CambiosEdicion; repercusion: Repercusion }
  | { ok: false; error: string; errores?: ErrorValidacion[] };

/** `true` si la copia de trabajo es distinta del entreno guardado (para pedir confirmación al salir). */
export function hayCambios(original: Sesion, copia: Sesion): boolean {
  return JSON.stringify(original) !== JSON.stringify(copia);
}

/**
 * «Guardar entreno» (4.4 y 6): lo pendiente pasa a no realizado, los tests
 * elegidos crean su marca (4.6) y se recalculan los PR. En uno añadido a
 * posteriori, además, la fecha y la hora nunca son futuras y, si su semana no
 * existe, se crea con el tipo sugerido (4.3); en directo la pide Inicio.
 */
export function aplicarTerminar(datos: Datos, borrador: Sesion, ahora: Instante, elecciones: EleccionesTest = {}, nuevoId?: () => string): ResultadoEdicion {
  // Un segundo toque en «Guardar entreno» no vuelve a guardarlo con otra hora de fin.
  if (datos.sesiones.some((s) => s.id === borrador.id && s.estado !== 'borrador')) return { ok: false, error: es.guardar.yaGuardada };
  const conSemana = esAPosteriori(borrador);
  const momento = conSemana ? errorDeMomento(borrador.fecha, borrador.inicio_ms, ahora) : null;
  if (momento) return { ok: false, error: momento };
  const t = terminarSesion(borrador, ahora);
  if (!t.ok) return t;
  return aplicar(datos, borrador, t.sesion, ahora, { conSemana, elecciones, nuevoId });
}

/**
 * «Guardar cambios» de un entreno guardado (4.4.1): reglas de terminar, la
 * fecha y la hora nunca futuras, las referencias de sus series las siguen, los
 * tests elegidos crean su marca, PR recalculados y semana nueva si hace falta.
 */
export function aplicarEdicion(datos: Datos, editada: Sesion, ahora: Instante, elecciones: EleccionesTest = {}, nuevoId?: () => string): ResultadoEdicion {
  const original = datos.sesiones.find((s) => s.id === editada.id && s.estado === 'guardada');
  if (!original) return { ok: false, error: es.guardar.noExiste };
  const momento = errorDeMomento(editada.fecha, editada.inicio_ms, ahora);
  if (momento) return { ok: false, error: momento };
  const c = cerrarSesion({ ...editada, estado: 'guardada' }, ahora);
  if (!c.ok) return c;
  return aplicar(datos, original, c.sesion, ahora, { conSemana: true, elecciones, nuevoId });
}

/** «Borrar entreno» (4.4.1): sus referencias quedan sueltas y se recalculan los PR. */
export function borrarSesion(datos: Datos, id: string, ahora: Instante): ResultadoEdicion {
  const original = datos.sesiones.find((s) => s.id === id && s.estado === 'guardada');
  if (!original) return { ok: false, error: es.guardar.noExiste };
  return aplicar(datos, original, null, ahora, { conSemana: false, elecciones: {} });
}

interface Opciones {
  conSemana: boolean;
  elecciones: EleccionesTest;
  nuevoId?: (() => string) | undefined;
}

/** Cambia `original` por `nueva` (o lo borra, con `null`) y calcula todo lo que eso arrastra. */
function aplicar(datos: Datos, original: Sesion, nueva: Sesion | null, ahora: Instante, { conSemana, elecciones, nuevoId }: Opciones): ResultadoEdicion {
  const seguidas = referenciasDespues(datos, original, nueva, ahora);
  const creadas = nueva ? marcasDeTests(nueva, { ...datos, referencias: seguidas }, elecciones, ahora, nuevoId) : [];
  const conTests = nueva && marcarSeriesDeTest(nueva, new Set([...seguidas, ...creadas].map((r) => r.serie_id)));
  const estaba = datos.sesiones.some((s) => s.id === original.id);
  const otras = datos.sesiones.filter((s) => s.id !== original.id);
  const sesiones = !conTests ? otras : estaba ? datos.sesiones.map((s) => (s.id === original.id ? conTests : s)) : [...otras, conTests];
  const semanaNueva = nueva && conSemana ? semanaQueFalta(datos, nueva.fecha, ahora, nuevoId) : null;
  const semanas = semanaNueva ? [...datos.semanas, semanaNueva] : datos.semanas;

  const despues = recalcularPR({ ...datos, sesiones, referencias: [...seguidas, ...creadas], semanas });
  const errores = validarDatos(despues);
  if (errores.length > 0) return { ok: false, error: es.guardar.sesionNoValida, errores };

  const previas = new Map(datos.sesiones.map((s) => [s.id, s]));
  const refsCambiadas = seguidas.filter((r, i) => r !== datos.referencias[i]);
  const afectados = (ref: Referencia, ...claves: string[]) => (ref.seccion === 'gym' ? entrenosAfectados(datos, despues, claves, original.id) : []);
  const marcas = refsCambiadas.map((r) => {
    const antes = datos.referencias.find((x) => x.id === r.id)!;
    return { antes, despues: r, desenlazada: antes.serie_id !== null && r.serie_id === null, afectados: afectados(r, antes.clave, r.clave) };
  }).filter(seNota);
  const nuevas = vigentesPorClave(creadas, sesiones).map((marca) => ({ marca, afectados: afectados(marca, marca.clave) }));
  return {
    ok: true,
    datos: despues,
    sesion: nueva ? despues.sesiones.find((s) => s.id === original.id)! : null,
    cambios: {
      guardar: { sesiones: despues.sesiones.filter((s) => previas.get(s.id) !== s), referencias: [...refsCambiadas, ...creadas], semanas: semanaNueva ? [semanaNueva] : [] },
      borrar: { sesiones: nueva ? [] : [original.id] },
    },
    repercusion: { marcas, nuevas, prs: cambiosDePR(datos, despues, original.id), semanaNueva },
  };
}

/** Si hay algo que avisar. Con el RM real, corregir solo las repeticiones reescribe la marca, pero vale lo mismo. */
const seNota = ({ antes, despues, desenlazada, afectados }: CambioMarca): boolean =>
  desenlazada || antes.valor !== despues.valor || antes.fecha !== despues.fecha || antes.clave !== despues.clave || afectados.length > 0;

/** De las marcas de un mismo entreno, la que queda vigente de cada ejercicio. */
function vigentesPorClave(creadas: readonly Referencia[], sesiones: readonly Sesion[]): Referencia[] {
  const inicios = iniciosPorSerie(sesiones);
  return [...new Set(creadas.map((r) => r.clave))].map((clave) => masReciente(creadas.filter((r) => r.clave === clave), inicios)!);
}

// ---------- Referencias que siguen a su serie (4.6) ----------

/** Carrera, saltos y lanzamientos: lo que da ahora la serie de una marca, o `null` si ya no es un test válido. */
function deSuSerie(ref: Referencia, nueva: Sesion): Partial<Referencia> | null {
  const ctx = seriesDeSesion(nueva).find((c) => c.serie.id === ref.serie_id);
  const m = ctx?.serie.es_test && ctx.seccion === ref.seccion ? marcaDeSerie(ctx) : null;
  return m && { clave: m.clave, valor: m.valor };
}

/**
 * Gimnasio: lo que da ahora el test de su ejercicio, o `null` si ya no hay test.
 * El RM real sale de la serie más pesada y los estimados, de la elegida; si ya
 * no está, de la que tocaría de partida. `unica`: si es la única marca de ese
 * ejercicio en el entreno. Con varias (de antes del esquema 6), cada una sigue
 * solo a su serie.
 */
function deSuEjercicio(ref: Referencia, original: Sesion, nueva: Sesion, ejercicios: Datos['ejercicios'], unica: boolean): Partial<Referencia> | null {
  const series = seriesDeTest(nueva, ref.clave);
  // Sin tocar el ejercicio no se recalcula: el RM real de una marca antigua es el de su serie, y solo cambia al corregirlo.
  if (JSON.stringify(series) === JSON.stringify(seriesDeTest(original, ref.clave))) return {};
  const cuentan = unica ? series : series.filter((s) => s.id === ref.serie_id && s.es_test);
  // Apagar y encender el test sin guardar le quita la señal a su serie, pero nadie ha elegido otra.
  const otra = cuentan.some((s) => s.es_test && s.id !== ref.serie_id);
  const elegida = cuentan.find((s) => s.id === ref.serie_id && (s.es_test || !otra)) ?? serieDelEstimado(cuentan);
  if (!elegida) return null;
  const suya = { serie_id: elegida.id, reps_test: elegida.reps };
  if (ref.metodo === 'manual') return { ...suya, valor: elegida.kg };
  const soloReal = ref.metodo === 'real' && !ref.test_gym?.estimado && esCalistenia(ejercicios, ref.clave);
  return { ...suya, ...camposDeTest(testCon(cuentan, elegida, soloReal), ref.elecciones.length > 0 ? ref.elecciones : [{ metodo: ref.metodo, desde_ms: null }]) };
}

/**
 * Las referencias que venían de series del entreno cambiado las siguen, con la
 * fecha de la sesión. Si ya no hay un test válido, pierden el enlace y quedan
 * sueltas, con su método. Las demás no se tocan (mismo objeto).
 */
function seguirSeries({ referencias, ejercicios }: Datos, original: Sesion, nueva: Sesion | null, ahora: Instante): Referencia[] {
  const eran = new Set(seriesDeSesion(original).map((c) => c.serie.id));
  const suyas = new Set(referencias.filter((r) => r.serie_id !== null && eran.has(r.serie_id)));
  const cuantas = (clave: string) => [...suyas].filter((r) => r.seccion === 'gym' && r.clave === clave).length;
  return referencias.map((ref) => {
    if (!suyas.has(ref)) return ref;
    const ahoraDa = !nueva ? null : ref.seccion === 'gym' ? deSuEjercicio(ref, original, nueva, ejercicios, cuantas(ref.clave) === 1) : deSuSerie(ref, nueva);
    if (!nueva || !ahoraDa) return { ...ref, serie_id: null, actualizado_en: ahora };
    const cambiada = { ...ref, ...ahoraDa, fecha: nueva.fecha };
    return JSON.stringify(cambiada) === JSON.stringify(ref) ? ref : { ...cambiada, actualizado_en: ahora };
  });
}

/**
 * Las referencias que ya había, tras el cambio: las de sus series las siguen, las
 * sueltas vuelven a su test si se ha encendido otra vez y, si el entreno empieza
 * a otra hora, conserva el RM que tenía. Las que no cambian son el mismo objeto.
 */
function referenciasDespues(datos: Datos, original: Sesion, nueva: Sesion | null, ahora: Instante): Referencia[] {
  const seguidas = seguirSeries(datos, original, nueva, ahora);
  if (!nueva) return seguidas;
  const recuperadas = recuperarMarcas(nueva, { ...datos, referencias: seguidas }, ahora);
  return referenciasAlMover({ ...datos, referencias: recuperadas }, nueva).map((r, i) => (r === recuperadas[i] ? r : { ...r, actualizado_en: ahora }));
}

// ---------- Lo que cambia fuera del entreno ----------

/**
 * Los entrenos guardados que calcularán con otro RM vigente de alguno de esos
 * ejercicios, contados por el RM nuevo. `idEditada` es el que se está cambiando,
 * que no cuenta. Solo gimnasio calcula con las marcas (4.6).
 */
export function entrenosAfectados(
  antes: Pick<Datos, 'sesiones' | 'referencias'>,
  despues: Pick<Datos, 'sesiones' | 'referencias'>,
  ejercicioIds: readonly string[],
  idEditada: string | null = null,
): EntrenosAfectados[] {
  const iniciosAntes = iniciosPorSerie(antes.sesiones);
  const iniciosDespues = iniciosPorSerie(despues.sesiones);
  const porRM = new Map<number | null, number>();
  for (const sesion of despues.sesiones) {
    if (sesion.estado !== 'guardada' || sesion.id === idEditada) continue;
    const nuevos = new Set<number | null>();
    for (const id of ejercicioIds) {
      if (!usaRM(sesion, id)) continue;
      const rmAntes = rmVigente(antes.referencias, id, sesion, iniciosAntes);
      const rm = rmVigente(despues.referencias, id, sesion, iniciosDespues);
      if (rm !== rmAntes) nuevos.add(rm);
    }
    for (const rm of nuevos) porRM.set(rm, (porRM.get(rm) ?? 0) + 1);
  }
  return [...porRM].map(([rm, entrenos]) => ({ rm, entrenos }));
}

/** Las series de otros entrenos guardados que ganan o pierden el PR. */
export function cambiosDePR(antes: Pick<Datos, 'sesiones' | 'referencias'>, despues: Pick<Datos, 'sesiones' | 'referencias'>, idEditada: string | null = null): CambioPR[] {
  const prAntes = new Map<string, boolean>();
  for (const s of antes.sesiones) for (const c of seriesDeSesion(s)) prAntes.set(c.serie.id, c.serie.pr);
  const [deGymAntes, deGym] = [antes, despues].map((d) => prsDeGimnasio(d.sesiones, d.referencias)) as [Map<string, PRDeGimnasio>, Map<string, PRDeGimnasio>];
  const cambios: CambioPR[] = [];
  for (const sesion of despues.sesiones) {
    if (sesion.id === idEditada || sesion.estado !== 'guardada') continue;
    for (const c of seriesDeSesion(sesion)) {
      const { id, pr } = c.serie;
      if ((prAntes.get(id) ?? false) !== pr) cambios.push({ sesion, serie: c, esPR: pr, gym: (pr ? deGym : deGymAntes).get(id) ?? null });
    }
  }
  return cambios;
}
