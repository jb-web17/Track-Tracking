// Terminar el entreno en curso, y editar y borrar los guardados (4.4.1), sin
// interfaz. Lo que cambia la sesión, las marcas de sus tests y las que ya venían
// de sus series (4.6), los PR de todas las sesiones (sección 7, regla 5) y la
// semana que falte (4.3) se calcula aquí y se devuelve como una lista de cambios
// para escribirla en una sola transacción.
import { es } from '../textos/es';
import { recalcularPR } from './pr';
import { marcasDeTests, type EleccionesTest } from './marcasDeTest';
import { camposDeTest, iniciosPorSerie, masReciente, referenciaVigente, testDeUnaSerie } from './referencias';
import { marcaDeSerie, seriesDeSesion, type SerieEnContexto } from './series';
import { cerrarSesion, errorDeMomento, esAPosteriori, terminarSesion } from './sesion';
import { semanaQueFalta } from './semanas';
import type { Datos, EjercicioGym, Instante, Referencia, SemanaCarga, SerieGym, Sesion } from './tipos';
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
  const estaba = datos.sesiones.some((s) => s.id === original.id);
  const otras = datos.sesiones.filter((s) => s.id !== original.id);
  const sesiones = !nueva ? otras : estaba ? datos.sesiones.map((s) => (s.id === original.id ? nueva : s)) : [...otras, nueva];
  const seriesOriginal = new Set(seriesDeSesion(original).map((c) => c.serie.id));
  const seguidas = seguirSeries(datos.referencias, seriesOriginal, sesiones, ahora);
  const creadas = nueva ? marcasDeTests(nueva, datos.referencias, elecciones, ahora, nuevoId) : [];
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
    repercusion: { marcas, nuevas, prs: cambiosDePR(datos.sesiones, despues.sesiones, original.id), semanaNueva },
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

/** Lo que una marca copia de su serie. */
type DatosDeTest = Pick<Referencia, 'clave' | 'valor' | 'reps_test' | 'metodo' | 'test_gym' | 'elecciones'>;

/** La clave, el valor y lo demás que da una serie de test válida, o `null` si ya no lo es. */
function datosDeTest(ctx: SerieEnContexto, ref: Referencia): DatosDeTest | null {
  if (!ctx.serie.es_test || ctx.seccion !== ref.seccion) return null;
  if (ctx.seccion === 'gym') {
    const s = ctx.serie as SerieGym;
    if (s.estado !== 'hecha' || s.kg === null || s.kg <= 0 || s.reps === null || s.reps < 1) return null;
    const comun = { clave: ctx.ejercicio.ejercicio_id, reps_test: s.reps };
    if (ref.metodo === 'manual') return { ...comun, valor: s.kg, metodo: 'manual', test_gym: null, elecciones: [] };
    const test = testDeUnaSerie({ kg: s.kg, reps: s.reps, rir: s.rir });
    if (ref.test_gym?.estimado === null) test.estimado = null; // calistenia: solo tiene RM real
    return { ...comun, ...camposDeTest(test, ref.elecciones.length > 0 ? ref.elecciones : [{ metodo: ref.metodo, desde_ms: null }]) };
  }
  const m = marcaDeSerie(ctx);
  const { reps_test, metodo, test_gym, elecciones } = ref;
  return m ? { clave: m.clave, valor: m.valor, reps_test, metodo, test_gym, elecciones } : null;
}

/**
 * Las referencias que venían de series del entreno cambiado siguen a su serie:
 * mismo método, clave y fecha de la sesión. Si la serie ya no está o ya no es
 * un test válido, pierden el enlace y quedan sueltas, con su método. Las demás
 * no se tocan (mismo objeto).
 */
function seguirSeries(referencias: readonly Referencia[], seriesAfectadas: ReadonlySet<string>, sesiones: readonly Sesion[], ahora: Instante): Referencia[] {
  const donde = new Map<string, { ctx: SerieEnContexto; sesion: Sesion }>();
  for (const sesion of sesiones) for (const ctx of seriesDeSesion(sesion)) if (seriesAfectadas.has(ctx.serie.id)) donde.set(ctx.serie.id, { ctx, sesion });

  return referencias.map((ref) => {
    if (ref.serie_id === null || !seriesAfectadas.has(ref.serie_id)) return ref;
    const d = donde.get(ref.serie_id);
    const test = d ? datosDeTest(d.ctx, ref) : null;
    if (!d || !test) return { ...ref, serie_id: null, actualizado_en: ahora };
    const igual = ref.fecha === d.sesion.fecha && (Object.keys(test) as (keyof DatosDeTest)[]).every((k) => JSON.stringify(ref[k]) === JSON.stringify(test[k]));
    return igual ? ref : { ...ref, ...test, fecha: d.sesion.fecha, actualizado_en: ahora };
  });
}

// ---------- Lo que cambia fuera del entreno ----------

/** Si alguna serie de la sesión calcula con el RM de ese ejercicio, que puede no ser el suyo (4.5). */
const usaRM = (sesion: Sesion, ejercicioId: string): boolean =>
  seriesDeSesion(sesion).some((c) => c.seccion === 'gym' && (c.ejercicio as EjercicioGym).rm_de_id === ejercicioId);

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
      const rmAntes = referenciaVigente(antes.referencias, 'gym', id, sesion, iniciosAntes)?.valor ?? null;
      const rm = referenciaVigente(despues.referencias, 'gym', id, sesion, iniciosDespues)?.valor ?? null;
      if (rm !== rmAntes) nuevos.add(rm);
    }
    for (const rm of nuevos) porRM.set(rm, (porRM.get(rm) ?? 0) + 1);
  }
  return [...porRM].map(([rm, entrenos]) => ({ rm, entrenos }));
}

/** Las series de otros entrenos guardados que ganan o pierden el PR. */
export function cambiosDePR(antes: readonly Sesion[], despues: readonly Sesion[], idEditada: string | null = null): CambioPR[] {
  const prAntes = new Map<string, boolean>();
  for (const s of antes) for (const c of seriesDeSesion(s)) prAntes.set(c.serie.id, c.serie.pr);
  const cambios: CambioPR[] = [];
  for (const sesion of despues) {
    if (sesion.id === idEditada || sesion.estado !== 'guardada') continue;
    for (const c of seriesDeSesion(sesion)) {
      if ((prAntes.get(c.serie.id) ?? false) !== c.serie.pr) cambios.push({ sesion, serie: c, esPR: c.serie.pr });
    }
  }
  return cambios;
}
