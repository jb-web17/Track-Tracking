// Exportación a Excel (contrato, 11.3), primera mitad: convertir los datos en
// hojas de filas y columnas. Es puro y no sabe nada de la librería que escribe
// el .xlsx (eso está en `almacen/exportarExcel.ts`).
//
// - Números como números, en unidades legibles (s, m, kg), con su formato de celda.
// - Fechas como número de serie con formato de fecha: así Excel las trata como fechas.
// - Booleanos como «Sí» / «No»; celda vacía (`null`) cuando no hay dato.
import { es } from '../textos/es';
import { serieHojaDeCalculo, temporadaDe } from './fechas';
import { ordenarSesiones } from './pr';
import { semanaDeFecha } from './resumen';
import { ejercicioDeClave, seriesDeSesion, type SerieEnContexto } from './series';
import type {
  Datos,
  EjercicioCarrera,
  Fecha,
  Referencia,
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
  /** Kilos de gimnasio: 100,0 · 97,5 · 97,25. */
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

function contextoDe(datos: Datos, sesion: Sesion): ContextoSesion {
  // El ciclo sale de la semana de carga, como en el modelo (Ciclo ──< SemanaCarga).
  const semana = semanaDeFecha(datos.semanas, sesion.fecha);
  const ciclo = semana?.ciclo_id ? (datos.ciclos.find((x) => x.id === semana.ciclo_id) ?? null) : null;
  return {
    sesion,
    fecha: serieHojaDeCalculo(sesion.fecha),
    temporada: temporadaDe(sesion.fecha, datos.ajustes.temporada_mes_inicio),
    ciclo: ciclo?.nombre ?? null,
    semana: semana?.tipo ?? null,
  };
}

/** Las cuatro primeras columnas de Series y Sesiones. */
function columnasDeSesion<T>(ctx: (f: T) => ContextoSesion): DefColumna<T>[] {
  return [
    { titulo: c.fecha, formato: FORMATOS.fecha, valor: (f) => ctx(f).fecha },
    { titulo: c.temporada, formato: null, valor: (f) => ctx(f).temporada },
    { titulo: c.ciclo, formato: null, valor: (f) => ctx(f).ciclo },
    { titulo: c.semana, formato: null, valor: (f) => ctx(f).semana },
  ];
}

// ---------- Hoja Series ----------

/** Estados que van al Excel. Sin `pendiente` ni `no_realizada`; los fallos sí (para el % de alturas salvadas). */
const ESTADOS_EN_EXCEL: ReadonlySet<string> = new Set(['hecha', 'nulo', 'salvado', 'fallo', 'pasado']);

interface FilaSerie {
  ses: ContextoSesion;
  s: SerieEnContexto;
}

/** La serie, si es de la sección pedida (para las columnas que solo aplican a una sección). */
const de = {
  gym: (f: FilaSerie) => (f.s.seccion === 'gym' ? (f.s.serie as SerieGym) : null),
  carrera: (f: FilaSerie) => (f.s.seccion === 'carrera' ? (f.s.serie as SerieCarrera) : null),
  horiz: (f: FilaSerie) => (f.s.seccion === 'horiz' ? (f.s.serie as SerieHoriz) : null),
  vert: (f: FilaSerie) => (f.s.seccion === 'vert' ? (f.s.serie as SerieVert) : null),
  lanz: (f: FilaSerie) => (f.s.seccion === 'lanz' ? (f.s.serie as SerieLanz) : null),
};

function ritmo(s: SerieCarrera | null): number | null {
  if (!s || s.tiempo_cs === null || !s.distancia_m) return null;
  return (s.tiempo_cs / 100 / s.distancia_m) * 1000;
}

const COLUMNAS_SERIES: DefColumna<FilaSerie>[] = [
  ...columnasDeSesion<FilaSerie>((f) => f.ses),
  { titulo: c.sesion, formato: null, valor: (f) => f.ses.sesion.titulo },
  { titulo: c.seccion, formato: null, valor: (f) => es.secciones[f.s.seccion] },
  // El nombre que tenía el ejercicio en esa sesión (principio 7).
  { titulo: c.ejercicio, formato: null, valor: (f) => f.s.ejercicio.nombre },
  { titulo: c.orden, formato: FORMATOS.entero, valor: (f) => f.s.orden },
  { titulo: c.bloque, formato: FORMATOS.entero, valor: (f) => (f.s.indiceBloque === null ? null : f.s.indiceBloque + 1) },
  { titulo: c.estado, formato: null, valor: (f) => es.estados[f.s.serie.estado as keyof typeof es.estados] },
  { titulo: c.test, formato: null, valor: (f) => siNo(f.s.serie.es_test) },
  { titulo: c.pr, formato: null, valor: (f) => siNo(f.s.serie.pr) },
  // Sección 7, punto 4: test si la serie es de test; si no, entreno.
  { titulo: c.origen, formato: null, valor: (f) => (f.s.serie.es_test ? es.origenes.test : es.origenes.entreno) },
  {
    titulo: c.clavos,
    formato: null,
    valor: (f) => {
      const s = de.carrera(f) ?? de.horiz(f) ?? de.vert(f);
      return s ? siNo(s.clavos) : null;
    },
  },
  { titulo: c.superficie, formato: null, valor: (f) => (f.s.seccion === 'carrera' ? es.superficies[(f.s.ejercicio as EjercicioCarrera).superficie] : null) },
  { titulo: c.recuperacion, formato: FORMATOS.entero, valor: (f) => de.carrera(f)?.recuperacion_s ?? null },
  { titulo: c.distancia, formato: FORMATOS.entero, valor: (f) => de.carrera(f)?.distancia_m ?? null },
  { titulo: c.tiempo, formato: FORMATOS.dosDecimales, valor: (f) => entre(de.carrera(f)?.tiempo_cs ?? null, 100) },
  { titulo: c.ritmo, formato: FORMATOS.unDecimal, valor: (f) => ritmo(de.carrera(f)) },
  { titulo: c.intensidad, formato: FORMATOS.entero, valor: (f) => f.s.bloque?.intensidad_pct ?? null },
  { titulo: c.vallas, formato: FORMATOS.entero, valor: (f) => de.carrera(f)?.vallas?.n ?? null },
  { titulo: c.vallasAltura, formato: FORMATOS.unDecimal, valor: (f) => entre(de.carrera(f)?.vallas?.altura_mm ?? null, 10) },
  { titulo: c.vallasSeparacion, formato: FORMATOS.dosDecimales, valor: (f) => entre(de.carrera(f)?.vallas?.separacion_cm ?? null, 100) },
  { titulo: c.repsPrevistas, formato: FORMATOS.entero, valor: (f) => de.gym(f)?.reps_plan ?? null },
  { titulo: c.reps, formato: FORMATOS.entero, valor: (f) => de.gym(f)?.reps ?? null },
  { titulo: c.peso, formato: FORMATOS.kg, valor: (f) => de.gym(f)?.kg ?? null },
  { titulo: c.rpe, formato: FORMATOS.entero, valor: (f) => (de.gym(f) ?? de.carrera(f))?.rpe ?? null },
  { titulo: c.apoyos, formato: FORMATOS.entero, valor: (f) => (de.horiz(f) ?? de.vert(f))?.apoyos ?? null },
  { titulo: c.marca, formato: FORMATOS.dosDecimales, valor: (f) => entre((de.horiz(f) ?? de.lanz(f))?.distancia_cm ?? null, 100) },
  { titulo: c.altura, formato: FORMATOS.dosDecimales, valor: (f) => entre(de.vert(f)?.altura_cm ?? null, 100) },
  { titulo: c.pertiga, formato: null, valor: (f) => de.vert(f)?.pertiga ?? null },
  { titulo: c.agarre, formato: FORMATOS.entero, valor: (f) => de.vert(f)?.agarre ?? null },
  { titulo: c.pesoArtefacto, formato: FORMATOS.dosDecimales, valor: (f) => entre(de.lanz(f)?.peso_g ?? null, 1000) },
  {
    titulo: c.gesto,
    formato: null,
    valor: (f) => {
      const s = de.lanz(f);
      return s ? es.gestos[s.gesto] : null;
    },
  },
  { titulo: c.nota, formato: null, valor: (f) => f.s.serie.nota || null },
];

// ---------- Hoja Sesiones ----------

const COLUMNAS_SESIONES: DefColumna<ContextoSesion>[] = [
  ...columnasDeSesion<ContextoSesion>((f) => f),
  { titulo: c.titulo, formato: null, valor: (f) => f.sesion.titulo },
  { titulo: c.duracion, formato: FORMATOS.entero, valor: (f) => entre(f.sesion.duracion_s, 60) },
  { titulo: c.diaTest, formato: null, valor: (f) => siNo(f.sesion.es_dia_test) },
  { titulo: c.rpe, formato: FORMATOS.entero, valor: (f) => f.sesion.rpe },
  { titulo: c.comentario, formato: null, valor: (f) => f.sesion.comentario || null },
];

// ---------- Hoja Referencias ----------

interface FilaReferencia {
  r: Referencia;
  /** Las partes de la clave (sección 7). */
  partes: string[];
  /** Nombre actual del ejercicio (vacío en carrera). */
  ejercicio: string | null;
  temporada: string | null;
}

const UNIDAD_REFERENCIA = { gym: 'kg', carrera: 's', horiz: 'm', vert: 'm', lanz: 'm' } as const;
const DIVISOR_REFERENCIA = { gym: 1, carrera: 100, horiz: 100, vert: 100, lanz: 100 } as const;

/** Una parte de la clave, como número, si la referencia es de una de esas secciones. */
function parteNumerica(f: FilaReferencia, secciones: readonly string[], indice: number): number | null {
  if (!secciones.includes(f.r.seccion)) return null;
  const n = Number(f.partes[indice]);
  return Number.isFinite(n) ? n : null;
}

const COLUMNAS_REFERENCIAS: DefColumna<FilaReferencia>[] = [
  { titulo: c.fecha, formato: FORMATOS.fecha, valor: (f) => (f.r.fecha ? serieHojaDeCalculo(f.r.fecha) : null) },
  { titulo: c.temporada, formato: null, valor: (f) => f.temporada },
  { titulo: c.seccion, formato: null, valor: (f) => es.secciones[f.r.seccion] },
  { titulo: c.ejercicio, formato: null, valor: (f) => f.ejercicio },
  { titulo: c.distancia, formato: FORMATOS.entero, valor: (f) => parteNumerica(f, ['carrera'], 0) },
  {
    titulo: c.clavos,
    formato: null,
    valor: (f) => {
      // Carrera `distancia|clavos`, horizontales `id|apoyos|clavos`, verticales `id|clavos`.
      const indice = { carrera: 1, horiz: 2, vert: 1 }[f.r.seccion as 'carrera' | 'horiz' | 'vert'];
      return indice === undefined ? null : siNo(f.partes[indice] === '1');
    },
  },
  // Vallas, de la clave de carrera `distancia|clavos|n|altura_mm|separacion_cm`; vacías si no hay vallas.
  { titulo: c.vallas, formato: FORMATOS.entero, valor: (f) => parteNumerica(f, ['carrera'], 2) },
  { titulo: c.vallasAltura, formato: FORMATOS.unDecimal, valor: (f) => entre(parteNumerica(f, ['carrera'], 3), 10) },
  { titulo: c.vallasSeparacion, formato: FORMATOS.dosDecimales, valor: (f) => entre(parteNumerica(f, ['carrera'], 4), 100) },
  { titulo: c.apoyos, formato: FORMATOS.entero, valor: (f) => parteNumerica(f, ['horiz'], 1) },
  { titulo: c.pesoArtefacto, formato: FORMATOS.dosDecimales, valor: (f) => entre(parteNumerica(f, ['lanz'], 1), 1000) },
  {
    titulo: c.gesto,
    formato: null,
    valor: (f) => (f.r.seccion === 'lanz' ? es.gestos[f.partes[2] === 'p' ? 'parado' : 'completo'] : null),
  },
  { titulo: c.valor, formato: FORMATOS.dosDecimales, valor: (f) => f.r.valor / DIVISOR_REFERENCIA[f.r.seccion] },
  { titulo: c.unidad, formato: null, valor: (f) => UNIDAD_REFERENCIA[f.r.seccion] },
  { titulo: c.metodo, formato: null, valor: (f) => es.metodos[f.r.metodo] },
  { titulo: c.repsTest, formato: FORMATOS.entero, valor: (f) => f.r.reps_test },
  { titulo: c.origen, formato: null, valor: (f) => es.origenes[f.r.origen] },
  { titulo: c.nota, formato: null, valor: (f) => f.r.nota || null },
];

// ---------- El libro entero ----------

/** Las tres hojas del Excel (11.3), con las sesiones guardadas en orden de fecha. */
export function hojasExcel(datos: Datos): HojaExcel[] {
  const sesiones = ordenarSesiones(datos.sesiones.filter((s) => s.estado === 'guardada')).map((s) => contextoDe(datos, s));

  const filasSeries: FilaSerie[] = sesiones.flatMap((ses) =>
    seriesDeSesion(ses.sesion)
      .filter((s) => ESTADOS_EN_EXCEL.has(s.serie.estado))
      .map((s) => ({ ses, s })),
  );

  const nombres = new Map(datos.ejercicios.map((e) => [e.id, e.nombre]));
  const filasReferencias: FilaReferencia[] = [...datos.referencias]
    // Primero las que no tienen fecha (cuentan como anteriores a todo, 4.6); después por fecha.
    .sort((a, b) => (a.fecha ?? '').localeCompare(b.fecha ?? '') || a.creado_en - b.creado_en)
    .map((r) => {
      const id = ejercicioDeClave(r.seccion, r.clave);
      return {
        r,
        partes: r.clave.split('|'),
        ejercicio: id === null ? null : (nombres.get(id) ?? null),
        temporada: r.fecha ? temporadaDe(r.fecha, datos.ajustes.temporada_mes_inicio) : null,
      };
    });

  return [
    hoja(es.excel.hojas.series, COLUMNAS_SERIES, filasSeries),
    hoja(es.excel.hojas.sesiones, COLUMNAS_SESIONES, sesiones),
    hoja(es.excel.hojas.referencias, COLUMNAS_REFERENCIAS, filasReferencias),
  ];
}
