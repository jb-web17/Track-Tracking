// Exportación a Excel (contrato, 11.3), primera mitad: convertir los datos en
// hojas de filas y columnas. Es puro y no sabe nada de la librería que escribe
// el .xlsx (eso está en `almacen/exportarExcel.ts`).
//
// - Números como números, en unidades legibles (s, m, kg), con su formato de celda.
// - Fechas como número de serie con formato de fecha: así Excel las trata como fechas.
// - Booleanos como «Sí» / «No»; celda vacía (`null`) cuando no hay dato.
// - Una hoja por tema: Sesiones, una por sección y Marcas.
import { es } from '../textos/es';
import { ciclosHasta, nombreDeCiclo } from './ciclos';
import { serieHojaDeCalculo, temporadaDe } from './fechas';
import { objetivoDeLanz } from './lanzamientos';
import { ordenarSesiones } from './pr';
import { valorDeTest } from './referencias';
import { semanaDeFecha } from './resumen';
import { ejercicioDeClave, seriesDeSesion, type SerieEnContexto } from './series';
import type {
  Datos,
  EjercicioCarrera,
  EjercicioHoriz,
  EjercicioLanz,
  EjercicioVert,
  Fecha,
  MetodoRM,
  Referencia,
  SeccionId,
  SerieCarrera,
  SerieGym,
  SerieHoriz,
  SerieLanz,
  SerieVert,
  Sesion,
} from './tipos';

export type Celda = string | number | null;

export interface ColumnaExcel {
  titulo: string;
  /**
   * Formato de celda en el código de Excel, que siempre usa punto: «0.00» se ve
   * «7,42» en un Excel en español. `null` para texto.
   */
  formato: string | null;
  /** Ancho aproximado en caracteres. */
  ancho: number;
}

export interface HojaExcel {
  nombre: string;
  columnas: ColumnaExcel[];
  filas: Celda[][];
  /** Una por fila: `true` si la fila va sombreada (sombreado alterno por sesión, en las hojas de series). */
  sombreadas: boolean[];
}

export function nombreArchivoExcel(hoy: Fecha): string {
  return `entreno-${hoy}.xlsx`;
}

// ---------- Formatos de celda ----------

export const FORMATOS = {
  fecha: 'dd/mm/yyyy',
  entero: '0',
  unDecimal: '0.0',
  dosDecimales: '0.00',
  /** Kilos de gimnasio, y el agarre de pértiga: 100,0 · 97,5 · 97,25. */
  kg: '0.0#',
} as const;

// ---------- Ayudas ----------

const c = es.excel.columnas;
const siNo = (v: boolean): string => (v ? es.si : es.no);
const entre = (v: number | null, divisor: number): number | null => (v === null ? null : v / divisor);

interface DefColumna<T> {
  titulo: string;
  formato: string | null;
  valor: (fila: T) => Celda;
}

function hoja<T>(nombre: string, columnas: DefColumna<T>[], elementos: readonly T[]): HojaExcel {
  const filas = elementos.map((e) => columnas.map((col) => col.valor(e)));
  return {
    nombre,
    filas,
    sombreadas: filas.map(() => false),
    columnas: columnas.map((col, i) => ({ titulo: col.titulo, formato: col.formato, ancho: anchoColumna(col.titulo, filas.map((f) => f[i] ?? null)) })),
  };
}

/** Ancho que deja leer la cabecera y casi todos los valores, entre 6 y 40 caracteres. */
export function anchoColumna(titulo: string, valores: readonly Celda[]): number {
  const largo = (v: Celda) => (v === null ? 0 : typeof v === 'number' ? Math.min(String(v).length, 10) : v.length);
  return Math.max(6, Math.min(40, Math.max(titulo.length, ...valores.map(largo)) + 2));
}

/** Lo que una sesión aporta a sus filas: fecha, temporada, ciclo y semana. */
interface ContextoSesion {
  sesion: Sesion;
  fecha: number;
  temporada: string;
  ciclo: string | null;
  semana: string | null;
}

/** El ciclo de cada semana de carga, guardado o deducido (4.3), con el nombre que lleva en Marcas. */
function ciclosPorSemana(datos: Datos): Map<string, string> {
  const ultima = datos.semanas.reduce((u, s) => (s.fecha_inicio > u ? s.fecha_inicio : u), '');
  const ciclos = ciclosHasta(ultima, datos);
  return new Map(ciclos.flatMap((c, i) => c.semanas.map((s): [string, string] => [s.id, nombreDeCiclo(ciclos, i)])));
}

function contextoDe(datos: Datos, ciclos: ReadonlyMap<string, string>, sesion: Sesion): ContextoSesion {
  const semana = semanaDeFecha(datos.semanas, sesion.fecha);
  return {
    sesion,
    fecha: serieHojaDeCalculo(sesion.fecha),
    temporada: temporadaDe(sesion.fecha, datos.ajustes.temporada_mes_inicio),
    ciclo: (semana && ciclos.get(semana.id)) ?? null,
    semana: semana?.tipo ?? null,
  };
}

// ---------- Hoja Sesiones ----------

const COLUMNAS_SESIONES: DefColumna<ContextoSesion>[] = [
  { titulo: c.fecha, formato: FORMATOS.fecha, valor: (f) => f.fecha },
  // Temporada, ciclo y semana van solo aquí; las hojas de series se cruzan con esta por fecha y título.
  { titulo: c.temporada, formato: null, valor: (f) => f.temporada },
  { titulo: c.ciclo, formato: null, valor: (f) => f.ciclo },
  { titulo: c.semana, formato: null, valor: (f) => f.semana },
  { titulo: c.titulo, formato: null, valor: (f) => f.sesion.titulo },
  { titulo: c.duracion, formato: FORMATOS.entero, valor: (f) => entre(f.sesion.duracion_s, 60) },
  { titulo: c.diaTest, formato: null, valor: (f) => siNo(f.sesion.es_dia_test) },
  { titulo: c.rpe, formato: FORMATOS.entero, valor: (f) => f.sesion.rpe },
  { titulo: c.comentario, formato: null, valor: (f) => f.sesion.comentario || null },
];

// ---------- Hojas de series (una por sección) ----------

/** Estados que van al Excel. Sin `pendiente` ni `no_realizada`; los fallos sí (para el % de alturas salvadas). */
const ESTADOS_EN_EXCEL: ReadonlySet<string> = new Set(['hecha', 'nulo', 'salvado', 'fallo', 'pasado']);

/** Una fila de una hoja de series: la serie de la sección `S`, con su sesión. */
interface FilaSerie<S> {
  ses: ContextoSesion;
  s: SerieEnContexto;
  serie: S;
  /** Posición de la serie dentro de su sección en esa sesión (1, 2, 3…), contando también las que no salen. */
  orden: number;
}

/** Las columnas con las que empieza cada hoja de series: con qué sesión cruzar la fila. */
function columnasDeSerie<S>(): DefColumna<FilaSerie<S>>[] {
  return [
    { titulo: c.fecha, formato: FORMATOS.fecha, valor: (f) => f.ses.fecha },
    { titulo: c.sesion, formato: null, valor: (f) => f.ses.sesion.titulo },
  ];
}

// Columnas que se repiten de una hoja a otra.
const ejercicio = <S,>(): DefColumna<FilaSerie<S>> => ({ titulo: c.ejercicio, formato: null, valor: (f) => f.s.ejercicio.nombre }); // el nombre que tenía en esa sesión (principio 7)
const orden = <S,>(): DefColumna<FilaSerie<S>> => ({ titulo: c.orden, formato: FORMATOS.entero, valor: (f) => f.orden });
const estado = <S,>(): DefColumna<FilaSerie<S>> => ({ titulo: c.estado, formato: null, valor: (f) => es.estados[f.s.serie.estado as keyof typeof es.estados] });
const test = <S,>(): DefColumna<FilaSerie<S>> => ({ titulo: c.test, formato: null, valor: (f) => siNo(f.s.serie.es_test) });
const pr = <S,>(): DefColumna<FilaSerie<S>> => ({ titulo: c.pr, formato: null, valor: (f) => siNo(f.s.serie.pr) });
const nota = <S,>(): DefColumna<FilaSerie<S>> => ({ titulo: c.nota, formato: null, valor: (f) => f.s.serie.nota || null });
const clavos = <S extends { clavos: boolean }>(): DefColumna<FilaSerie<S>> => ({ titulo: c.clavos, formato: null, valor: (f) => siNo(f.serie.clavos) });

function ritmo(s: SerieCarrera): number | null {
  if (s.tiempo_cs === null || !s.distancia_m) return null;
  return (s.tiempo_cs / 100 / s.distancia_m) * 1000;
}

// Gimnasio y carrera no llevan Estado: en el Excel solo salen sus series hechas.
const COLUMNAS_GYM: DefColumna<FilaSerie<SerieGym>>[] = [
  ...columnasDeSerie<SerieGym>(),
  ejercicio(),
  orden(),
  test(),
  pr(),
  { titulo: c.repsPrevistas, formato: FORMATOS.entero, valor: (f) => f.serie.reps_plan },
  { titulo: c.reps, formato: FORMATOS.entero, valor: (f) => f.serie.reps },
  { titulo: c.peso, formato: FORMATOS.kg, valor: (f) => f.serie.kg },
  { titulo: c.rpe, formato: FORMATOS.entero, valor: (f) => f.serie.rpe },
  { titulo: c.rir, formato: FORMATOS.entero, valor: (f) => f.serie.rir },
  nota(),
];

// Carrera no lleva Ejercicio: solo existe «Series y rodajes».
const COLUMNAS_CARRERA: DefColumna<FilaSerie<SerieCarrera>>[] = [
  ...columnasDeSerie<SerieCarrera>(),
  { titulo: c.bloque, formato: FORMATOS.entero, valor: (f) => (f.s.indiceBloque === null ? null : f.s.indiceBloque + 1) },
  orden(),
  test(),
  pr(),
  { titulo: c.distancia, formato: FORMATOS.entero, valor: (f) => f.serie.distancia_m },
  { titulo: c.tiempo, formato: FORMATOS.dosDecimales, valor: (f) => entre(f.serie.tiempo_cs, 100) },
  { titulo: c.objetivo, formato: FORMATOS.dosDecimales, valor: (f) => entre(f.serie.objetivo_cs, 100) },
  { titulo: c.ritmo, formato: FORMATOS.unDecimal, valor: (f) => ritmo(f.serie) },
  { titulo: c.intensidad, formato: FORMATOS.entero, valor: (f) => f.s.bloque?.intensidad_pct ?? null },
  { titulo: c.recuperacion, formato: FORMATOS.entero, valor: (f) => f.serie.recuperacion_s },
  { titulo: c.superficie, formato: null, valor: (f) => es.superficies[(f.s.ejercicio as EjercicioCarrera).superficie] },
  clavos(),
  { titulo: c.vallas, formato: FORMATOS.entero, valor: (f) => f.serie.vallas?.n ?? null },
  { titulo: c.vallasAltura, formato: FORMATOS.unDecimal, valor: (f) => entre(f.serie.vallas?.altura_mm ?? null, 10) },
  { titulo: c.vallasSeparacion, formato: FORMATOS.dosDecimales, valor: (f) => entre(f.serie.vallas?.separacion_cm ?? null, 100) },
  { titulo: c.rpe, formato: FORMATOS.entero, valor: (f) => f.serie.rpe },
  nota(),
];

const COLUMNAS_HORIZ: DefColumna<FilaSerie<SerieHoriz>>[] = [
  ...columnasDeSerie<SerieHoriz>(),
  ejercicio(),
  orden(),
  estado(),
  test(),
  pr(),
  { titulo: c.marca, formato: FORMATOS.dosDecimales, valor: (f) => entre(f.serie.distancia_cm, 100) },
  { titulo: c.objetivoSalto, formato: FORMATOS.dosDecimales, valor: (f) => entre((f.s.ejercicio as EjercicioHoriz).objetivo_cm, 100) },
  { titulo: c.apoyos, formato: FORMATOS.entero, valor: (f) => f.serie.apoyos },
  clavos(),
  nota(),
];

const COLUMNAS_VERT: DefColumna<FilaSerie<SerieVert>>[] = [
  ...columnasDeSerie<SerieVert>(),
  ejercicio(),
  orden(),
  estado(),
  test(),
  pr(),
  { titulo: c.altura, formato: FORMATOS.dosDecimales, valor: (f) => entre(f.serie.altura_cm, 100) },
  { titulo: c.objetivoSalto, formato: FORMATOS.dosDecimales, valor: (f) => entre((f.s.ejercicio as EjercicioVert).objetivo_cm, 100) },
  { titulo: c.apoyos, formato: FORMATOS.entero, valor: (f) => f.serie.apoyos },
  clavos(),
  { titulo: c.pertiga, formato: null, valor: (f) => f.serie.pertiga ?? null },
  { titulo: c.agarre, formato: FORMATOS.kg, valor: (f) => f.serie.agarre ?? null },
  nota(),
];

const COLUMNAS_LANZ: DefColumna<FilaSerie<SerieLanz>>[] = [
  ...columnasDeSerie<SerieLanz>(),
  ejercicio(),
  orden(),
  estado(),
  test(),
  pr(),
  { titulo: c.marca, formato: FORMATOS.dosDecimales, valor: (f) => entre(f.serie.distancia_cm, 100) },
  // Solo en los lanzamientos del peso para el que se puso (5.5).
  { titulo: c.objetivoSalto, formato: FORMATOS.dosDecimales, valor: (f) => entre(objetivoDeLanz(f.s.ejercicio as EjercicioLanz, f.serie), 100) },
  { titulo: c.pesoArtefacto, formato: FORMATOS.dosDecimales, valor: (f) => entre(f.serie.peso_g, 1000) },
  { titulo: c.gesto, formato: null, valor: (f) => es.gestos[f.serie.gesto] },
  nota(),
];

/**
 * Sombreado alterno por sesión: las filas de una sesión comparten fondo y el
 * fondo cambia con la sesión siguiente de esa misma hoja. La primera va sin sombrear.
 */
export function sombreadoPorSesion(sesiones: readonly unknown[]): boolean[] {
  let sombreada = true;
  return sesiones.map((s, i) => {
    if (i === 0 || s !== sesiones[i - 1]) sombreada = !sombreada;
    return sombreada;
  });
}

/** Las filas de una sección, en el orden de las sesiones. */
function filasDeSeccion<S>(sesiones: readonly ContextoSesion[], seccion: SeccionId): FilaSerie<S>[] {
  return sesiones.flatMap((ses) =>
    seriesDeSesion(ses.sesion)
      .filter((s) => s.seccion === seccion)
      // `orden` se numera antes de quitar las que no salen: si la tercera no se hizo, se ve 1, 2, 4.
      .map((s, i) => ({ ses, s, serie: s.serie as S, orden: i + 1 }))
      .filter((f) => ESTADOS_EN_EXCEL.has(f.s.serie.estado)),
  );
}

function hojaDeSeries<S>(seccion: SeccionId, columnas: DefColumna<FilaSerie<S>>[], sesiones: readonly ContextoSesion[]): HojaExcel {
  const filas = filasDeSeccion<S>(sesiones, seccion);
  return { ...hoja(es.excel.hojas[seccion], columnas, filas), sombreadas: sombreadoPorSesion(filas.map((f) => f.ses)) };
}

// ---------- Hoja Marcas ----------

interface FilaMarca {
  r: Referencia;
  /** Las partes de la clave (sección 7). */
  partes: string[];
  /** Nombre actual del ejercicio (vacío en carrera). */
  ejercicio: string | null;
}

const UNIDAD_MARCA = { gym: 'kg', carrera: 's', horiz: 'm', vert: 'm', lanz: 'm' } as const;
const DIVISOR_MARCA = { gym: 1, carrera: 100, horiz: 100, vert: 100, lanz: 100 } as const;

/** Una parte de la clave, como número, si la marca es de una de esas secciones. */
function parteNumerica(f: FilaMarca, secciones: readonly string[], indice: number): number | null {
  if (!secciones.includes(f.r.seccion)) return null;
  const n = Number(f.partes[indice]);
  return Number.isFinite(n) ? n : null;
}

const rmDeTest = ({ r }: FilaMarca, metodo: MetodoRM): number | null => (r.test_gym ? valorDeTest(r.test_gym, metodo) : null);

// Esta hoja mezcla secciones: las columnas de la clave que no aplican a una sección van vacías.
const COLUMNAS_MARCAS: DefColumna<FilaMarca>[] = [
  { titulo: c.fecha, formato: FORMATOS.fecha, valor: (f) => (f.r.fecha ? serieHojaDeCalculo(f.r.fecha) : null) },
  { titulo: c.seccion, formato: null, valor: (f) => es.secciones[f.r.seccion] },
  { titulo: c.ejercicio, formato: null, valor: (f) => f.ejercicio },
  { titulo: c.distancia, formato: FORMATOS.entero, valor: (f) => parteNumerica(f, ['carrera'], 0) },
  {
    titulo: c.clavos,
    formato: null,
    valor: (f) => {
      // Carrera `distancia|clavos`; saltos, `id|apoyos|clavos`.
      const indice = { carrera: 1, horiz: 2, vert: 2 }[f.r.seccion as 'carrera' | 'horiz' | 'vert'];
      return indice === undefined ? null : siNo(f.partes[indice] === '1');
    },
  },
  // Vallas, de la clave de carrera `distancia|clavos|n|altura_mm|separacion_cm`; vacías si no hay vallas.
  { titulo: c.vallas, formato: FORMATOS.entero, valor: (f) => parteNumerica(f, ['carrera'], 2) },
  { titulo: c.vallasAltura, formato: FORMATOS.unDecimal, valor: (f) => entre(parteNumerica(f, ['carrera'], 3), 10) },
  { titulo: c.vallasSeparacion, formato: FORMATOS.dosDecimales, valor: (f) => entre(parteNumerica(f, ['carrera'], 4), 100) },
  { titulo: c.apoyos, formato: FORMATOS.entero, valor: (f) => parteNumerica(f, ['horiz', 'vert'], 1) },
  { titulo: c.pesoArtefacto, formato: FORMATOS.dosDecimales, valor: (f) => entre(parteNumerica(f, ['lanz'], 1), 1000) },
  {
    titulo: c.gesto,
    formato: null,
    valor: (f) => (f.r.seccion === 'lanz' ? es.gestos[f.partes[2] === 'p' ? 'parado' : 'completo'] : null),
  },
  { titulo: c.valor, formato: FORMATOS.dosDecimales, valor: (f) => f.r.valor / DIVISOR_MARCA[f.r.seccion] },
  { titulo: c.unidad, formato: null, valor: (f) => UNIDAD_MARCA[f.r.seccion] },
  { titulo: c.metodo, formato: null, valor: (f) => es.metodos[f.r.metodo] },
  { titulo: c.repsTest, formato: FORMATOS.entero, valor: (f) => f.r.reps_test },
  // Los tres RM de un test de gimnasio. Cuál da los % lo dice «Método», y su valor es «Valor».
  { titulo: c.rir, formato: FORMATOS.entero, valor: (f) => f.r.test_gym?.estimado?.rir ?? null },
  { titulo: c.rmReal, formato: FORMATOS.dosDecimales, valor: (f) => rmDeTest(f, 'real') },
  { titulo: c.rmSinRir, formato: FORMATOS.dosDecimales, valor: (f) => rmDeTest(f, 'epley') },
  { titulo: c.rmConRir, formato: FORMATOS.dosDecimales, valor: (f) => rmDeTest(f, 'epley_rir') },
  // Aquí sí: es un dato guardado de la marca y lo único que distingue una de competición.
  { titulo: c.origen, formato: null, valor: (f) => es.origenes[f.r.origen] },
  { titulo: c.nota, formato: null, valor: (f) => f.r.nota || null },
];

// ---------- El libro entero ----------

/** Las siete hojas del Excel (11.3), con las sesiones guardadas en orden de fecha. */
export function hojasExcel(datos: Datos): HojaExcel[] {
  const ciclos = ciclosPorSemana(datos);
  const sesiones = ordenarSesiones(datos.sesiones.filter((s) => s.estado === 'guardada')).map((s) => contextoDe(datos, ciclos, s));

  const nombres = new Map(datos.ejercicios.map((e) => [e.id, e.nombre]));
  const filasMarcas: FilaMarca[] = [...datos.referencias]
    // Primero las que no tienen fecha (cuentan como anteriores a todo, 4.6); después por fecha.
    .sort((a, b) => (a.fecha ?? '').localeCompare(b.fecha ?? '') || a.creado_en - b.creado_en)
    .map((r) => {
      const id = ejercicioDeClave(r.seccion, r.clave);
      return { r, partes: r.clave.split('|'), ejercicio: id === null ? null : (nombres.get(id) ?? null) };
    });

  return [
    hoja(es.excel.hojas.sesiones, COLUMNAS_SESIONES, sesiones),
    hojaDeSeries('gym', COLUMNAS_GYM, sesiones),
    hojaDeSeries('carrera', COLUMNAS_CARRERA, sesiones),
    hojaDeSeries('horiz', COLUMNAS_HORIZ, sesiones),
    hojaDeSeries('vert', COLUMNAS_VERT, sesiones),
    hojaDeSeries('lanz', COLUMNAS_LANZ, sesiones),
    hoja(es.excel.hojas.marcas, COLUMNAS_MARCAS, filasMarcas),
  ];
}
