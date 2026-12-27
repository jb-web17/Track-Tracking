// El detalle de una marca de carrera, saltos o lanzamientos (8), sin interfaz:
// los periodos, qué series entran en cada fila, lo que suman y con qué se
// comparan. El de gimnasio no va por periodos, sino por tests.
import { esRodaje, llevaRitmo, ritmo } from './carrera';
import type { CicloDeSemanas } from './ciclos';
import { inicioDeTemporada, limitesDelMes, lunesDe, primeroDelMes, sumarDias } from './fechas';
import { leerClave } from './marcas';
import { ordenarSesiones } from './pr';
import { cifra, media, semanaDeFecha, type Cifra } from './resumen';
import { claveDeSerie, esMejor, marcaDeSerie, seriesDeSesion, type Marca, type SerieEnContexto } from './series';
import type { Datos, Fecha, SeccionId, SemanaCarga, SerieCarrera, SerieVert, Sesion } from './tipos';
import { aciertosPorAltura, mejorPorPertiga, type AciertoPorAltura, type MejorConPertiga } from './verticales';

// ---------- Periodos ----------

/** Una semana o un mes, con sus dos extremos incluidos. */
export interface Dias {
  desde: Fecha;
  hasta: Fecha;
}

/** Los días de una fila. */
export interface Tramo extends Dias {
  /** El de la semana de carga. `null` en un mes y en una semana sin definir. */
  tipo: string | null;
  /** Con qué días se compara; `null`, con ninguno. */
  anterior: Dias | null;
}

export interface Periodo {
  tipo: 'ciclo' | 'ultimo_mes' | 'temporada';
  tramos: Tramo[];
}

const semanaDesde = (lunes: Fecha): Dias => ({ desde: lunes, hasta: sumarDias(lunes, 6) });

function mesDesde(inicio: Fecha, meses: number): Dias {
  const { primero, ultimo } = limitesDelMes(primeroDelMes(inicio, meses));
  return { desde: primero, hasta: ultimo };
}

/**
 * Una fila por semana del ciclo. Cada una se compara con la misma carga del
 * ciclo anterior y, si hay dos del mismo tipo, por orden: la segunda «Carga 2»
 * con la segunda. Sin pareja, con ninguna.
 */
export function periodoDeCiclo(ciclo: CicloDeSemanas, anterior: CicloDeSemanas | null): Periodo {
  const delTipo = (c: CicloDeSemanas | null, tipo: string) => (c?.semanas ?? []).filter((s) => s.tipo === tipo);
  return {
    tipo: 'ciclo',
    tramos: ciclo.semanas.map((s) => {
      const pareja = delTipo(anterior, s.tipo)[delTipo(ciclo, s.tipo).indexOf(s)];
      return { ...semanaDesde(s.fecha_inicio), tipo: s.tipo, anterior: pareja ? semanaDesde(pareja.fecha_inicio) : null };
    }),
  };
}

/** Las últimas cuatro semanas, contando la de hoy. Sin diferencia: cada una es de una carga distinta. */
export function ultimoMes(semanas: readonly SemanaCarga[], hoy: Fecha): Periodo {
  return {
    tipo: 'ultimo_mes',
    tramos: [-21, -14, -7, 0].map((dias) => {
      const lunes = sumarDias(lunesDe(hoy), dias);
      return { ...semanaDesde(lunes), tipo: semanaDeFecha(semanas, lunes)?.tipo ?? null, anterior: null };
    }),
  };
}

/** Una fila por mes de la temporada de esa fecha, comparado con el anterior. El primero, con ninguno: el de antes es de otra temporada. */
export function periodoDeTemporada(fecha: Fecha, mesInicio: number): Periodo {
  const inicio = inicioDeTemporada(fecha, mesInicio);
  return {
    tipo: 'temporada',
    tramos: Array.from({ length: 12 }, (_, i) => ({ ...mesDesde(inicio, i), tipo: null, anterior: i === 0 ? null : mesDesde(inicio, i - 1) })),
  };
}

// ---------- Qué series se miran ----------

/** Las de una misma clave (7) o los rodajes, que no son una clave: juntan distancias y calzados distintos. */
export type Vista = { seccion: Exclude<SeccionId, 'gym'>; clave: string } | 'rodajes';

export interface SerieMirada extends SerieEnContexto {
  fecha: Fecha;
  sesion_id: string;
  /** Es un test, o se hizo en el mismo entreno que un test de su misma clave. */
  conTest: boolean;
}

/** Las que cuentan, con marca o aparte. Las que están por hacer, las no realizadas y las alturas pasadas no dicen nada. */
const CUENTAN: readonly string[] = ['hecha', 'nulo', 'salvado', 'fallo'];

/** Las series guardadas de una vista, de la más antigua a la más reciente. */
export function seriesDe(sesiones: readonly Sesion[], vista: Vista): SerieMirada[] {
  const seMira = (ctx: SerieEnContexto): boolean =>
    vista === 'rodajes' ? ctx.seccion === 'carrera' && esRodaje(ctx.serie as SerieCarrera) : ctx.seccion === vista.seccion && claveDeSerie(ctx) === vista.clave;
  return ordenarSesiones(sesiones.filter((s) => s.estado === 'guardada')).flatMap((sesion) => {
    const suyas = seriesDeSesion(sesion).filter(seMira);
    const enTest = new Set(suyas.filter((c) => c.serie.es_test && marcaDeSerie(c)).map(claveDeSerie));
    return suyas.filter((c) => CUENTAN.includes(c.serie.estado)).map((c) => ({ ...c, fecha: sesion.fecha, sesion_id: sesion.id, conTest: enTest.has(claveDeSerie(c)) }));
  });
}

// ---------- Lo que suman ----------

/** Lo que suman las series de una fila o de todo el periodo. Sin datos, `null`: no es un cero. */
export interface Cuenta {
  /** Las que tienen marca: válidas, salvadas o con su tiempo. */
  conMarca: number;
  /** Las demás, que se cuentan aparte: nulos, fallos o carreras sin su tiempo. */
  sinMarca: number;
  /** Centésimas o cm. `null` en Rodajes: junta distancias distintas. */
  mejor: number | null;
  /** También `null` en saltos verticales: la altura la elige el atleta. */
  media: number | null;
  carrera: CuentaDeCarrera | null;
}

export interface CuentaDeCarrera {
  /** También los metros de las que no tienen tiempo. */
  distancia_m: number;
  tiempo_cs: number | null;
  /** Segundos por km: el tiempo total entre los metros de las que lo tienen. No es la media de los ritmos. */
  ritmo_s: number | null;
  /** Las de sus bloques, sin repetir y de menor a mayor. */
  intensidades: number[];
}

function contarCarrera(series: readonly SerieEnContexto[]): CuentaDeCarrera {
  const metros = (de: readonly SerieCarrera[]) => de.reduce((m, s) => m + (s.distancia_m ?? 0), 0);
  const corridas = series.map((c) => c.serie as SerieCarrera);
  const conTiempo = corridas.filter((s) => s.tiempo_cs !== null);
  const tiempo_cs = conTiempo.length === 0 ? null : conTiempo.reduce((t, s) => t + s.tiempo_cs!, 0);
  return {
    distancia_m: metros(corridas),
    tiempo_cs,
    ritmo_s: tiempo_cs === null ? null : ritmo(tiempo_cs, metros(conTiempo)),
    intensidades: [...new Set(series.flatMap((c) => c.bloque?.intensidad_pct ?? []))].sort((a, b) => a - b),
  };
}

export function contar(series: readonly SerieEnContexto[], vista: Vista): Cuenta {
  const marcas = series.flatMap((c) => marcaDeSerie(c)?.valor ?? []);
  const seccion = vista === 'rodajes' ? 'carrera' : vista.seccion;
  const comparables = vista === 'rodajes' ? [] : marcas;
  return {
    conMarca: marcas.length,
    sinMarca: series.length - marcas.length,
    mejor: comparables.length === 0 ? null : seccion === 'carrera' ? Math.min(...comparables) : Math.max(...comparables),
    media: seccion === 'vert' ? null : media(comparables),
    carrera: seccion === 'carrera' ? contarCarrera(series) : null,
  };
}

// ---------- El detalle ----------

/** La cifra que cada fila enseña y compara: el ritmo en carrera desde 1000 m, la mejor altura en verticales y la media en lo demás. */
export type Medida = 'media' | 'mejor' | 'ritmo';

export function medidaDe(vista: Vista): Medida {
  if (vista === 'rodajes') return 'ritmo';
  if (vista.seccion === 'vert') return 'mejor';
  return vista.seccion === 'carrera' && llevaRitmo(leerClave('carrera', vista.clave).distancia_m ?? 0) ? 'ritmo' : 'media';
}

export interface FilaDetalle {
  tramo: Tramo;
  cuenta: Cuenta;
  /** La cifra de `medidaDe` frente a la de los días con los que se compara. `juicio: null`: la diferencia va en gris. */
  cifra: Cifra;
  /**
   * Solo si en esos días no hubo más que tests: su marca, que se enseña en lugar
   * de la cifra («Test · 18,10 s»). `cuenta` y `cifra` van vacías, sin media y
   * sin diferencia.
   */
  test: Marca | null;
  /** Cuántos tests hubo en esos días. */
  tests: number;
}

export interface DetalleDeMarca {
  /** Solo los tramos en los que hay alguna serie o algún test, en orden. */
  filas: FilaDetalle[];
  /** Lo que suman todas las filas, sin los tests. */
  total: Cuenta;
  /** Solo en saltos verticales. */
  vertical: {
    /** De todos los saltos del periodo, también los de un test: es cuando más alto se salta. */
    porAltura: AciertoPorAltura[];
    /** De siempre y también en los tests, como la mejor marca: no cambia con el periodo. Vacío si no es pértiga. */
    porPertiga: MejorConPertiga[];
  } | null;
}

/**
 * Qué es mejorar en una fila, o `null` si no se puede decir. En carrera, solo
 * dentro de un ciclo y si todas las series de las dos semanas llevan la misma
 * intensidad: ir más lento al 80 % que al 90 % no es empeorar.
 */
function sentidoDe(vista: Vista, periodo: Periodo, a: Cuenta, b: Cuenta): 'mayor' | 'menor' | null {
  if (vista !== 'rodajes' && vista.seccion !== 'carrera') return 'mayor';
  const intensidades = new Set([a, b].flatMap((c) => c.carrera?.intensidades ?? []));
  return vista !== 'rodajes' && periodo.tipo === 'ciclo' && intensidades.size === 1 ? 'menor' : null;
}

const esTestConMarca = (s: SerieMirada): boolean => s.serie.es_test && marcaDeSerie(s) !== null;

/** La marca de los tests de unos días: la mejor. En Rodajes, donde no se comparan entre sí, la del más largo; si empatan, el último. */
export function marcaDeTests(series: readonly SerieMirada[], vista: Vista): Marca | null {
  const metros = (m: Marca) => leerClave('carrera', m.clave).distancia_m ?? 0;
  const gana = (a: Marca, b: Marca) => (vista === 'rodajes' ? metros(a) >= metros(b) : esMejor(a.valor, b.valor, a.mejorEs));
  return series
    .flatMap((s) => (s.serie.es_test ? (marcaDeSerie(s) ?? []) : []))
    .reduce<Marca | null>((mejor, m) => (mejor === null || gana(m, mejor) ? m : mejor), null);
}

/**
 * Las filas de un periodo y lo que suman. Los tests no suman, porque se hacen
 * descansado, y tampoco las demás series de su misma clave en ese entreno; si en
 * esos días no hubo otra cosa, la fila enseña la marca del test.
 */
export function detalleDe(sesiones: readonly Sesion[], vista: Vista, periodo: Periodo): DetalleDeMarca {
  const todas = seriesDe(sesiones, vista);
  const deFilas = todas.filter((s) => !s.conTest);
  const entre = (series: readonly SerieMirada[], { desde, hasta }: Dias) => series.filter((s) => desde <= s.fecha && s.fecha <= hasta);

  const medida = medidaDe(vista);
  // Redondeada: la diferencia es la que hay entre las dos cifras que se ven.
  const valor = (c: Cuenta) => {
    const v = medida === 'ritmo' ? (c.carrera?.ritmo_s ?? null) : c[medida];
    return v === null ? null : Math.round(v);
  };

  const filas = periodo.tramos.flatMap((tramo): FilaDetalle[] => {
    const suyas = entre(deFilas, tramo);
    const cuenta = contar(suyas, vista);
    const tests = entre(todas, tramo).filter(esTestConMarca).length;
    if (suyas.length === 0) {
      const test = marcaDeTests(entre(todas, tramo), vista);
      return test ? [{ tramo, cuenta, cifra: cifra(null, null, null), test, tests }] : [];
    }
    const previa = contar(tramo.anterior ? entre(deFilas, tramo.anterior) : [], vista);
    return [{ tramo, cuenta, cifra: cifra(valor(cuenta), valor(previa), sentidoDe(vista, periodo, cuenta, previa)), test: null, tests }];
  });

  const delPeriodo = (series: readonly SerieMirada[]) => periodo.tramos.flatMap((t) => entre(series, t));
  const saltos = (series: readonly SerieMirada[]) => series.map((s) => s.serie as SerieVert);
  return {
    filas,
    total: contar(delPeriodo(deFilas), vista),
    vertical: vista !== 'rodajes' && vista.seccion === 'vert' ? { porAltura: aciertosPorAltura(saltos(delPeriodo(todas))), porPertiga: mejorPorPertiga(saltos(todas)) } : null,
  };
}

// ---------- Rodajes ----------

/** Con estas veces, una distancia larga ya se puede comparar consigo misma. */
const VECES_CON_LINEA = 3;

/**
 * Las distancias de rodaje que tienen su propia línea en Marcas y su propio
 * filtro en el detalle, de menor a mayor: las que tienen una `Referencia` o se
 * han corrido tres veces o más, con cualquier calzado. Las demás solo salen en
 * «Rodajes». Sin ningún tiempo no hay marca que enseñar.
 */
export function distanciasConLinea({ sesiones, referencias }: Pick<Datos, 'sesiones' | 'referencias'>): number[] {
  const conReferencia = referencias.flatMap((r) => (r.seccion === 'carrera' ? [leerClave('carrera', r.clave)] : [])).flatMap((c) => (esRodaje(c) ? [c.distancia_m!] : []));
  const corridas = new Map<number, SerieCarrera[]>();
  for (const { serie } of seriesDe(sesiones, 'rodajes')) {
    const s = serie as SerieCarrera;
    corridas.set(s.distancia_m!, [...(corridas.get(s.distancia_m!) ?? []), s]);
  }
  const repetidas = [...corridas].flatMap(([m, series]) => (series.length >= VECES_CON_LINEA && series.some((s) => s.tiempo_cs !== null) ? [m] : []));
  return [...new Set([...conReferencia, ...repetidas])].sort((a, b) => a - b);
}

export interface Rodaje {
  distancia_m: number;
  /** `null` si no se apuntó. */
  tiempo_cs: number | null;
  fecha: Fecha;
  serie_id: string;
}

/** El rodaje más largo de todos, que va arriba en lugar de la mejor marca; si empatan, el último. Los tests también cuentan. */
export function rodajeMasLargo(sesiones: readonly Sesion[]): Rodaje | null {
  const rodajes = seriesDe(sesiones, 'rodajes').map(({ fecha, serie }): Rodaje => {
    const { id, distancia_m, tiempo_cs } = serie as SerieCarrera;
    return { distancia_m: distancia_m ?? 0, tiempo_cs, fecha, serie_id: id };
  });
  return rodajes.reduce<Rodaje | null>((m, r) => (m === null || r.distancia_m >= m.distancia_m ? r : m), null);
}
