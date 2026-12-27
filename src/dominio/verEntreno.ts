// Un entreno guardado, para verlo (contrato, 8, «Ver un entreno»), sin interfaz:
// sus cifras, una tarjeta por cada cosa que se hizo y con qué otro entreno se compara.
import { esCalistenia, esTransicion, normalizarNombre } from './catalogo';
import { distanciaTotal, llevaRitmo, ritmo } from './carrera';
import { ciclosHasta } from './ciclos';
import { periodoDeCiclo } from './detalle';
import { lunesDe } from './fechas';
import { ejerciciosGym, volumenDe } from './gimnasio';
import { seriesDeTest, serieDelEstimado, testCon } from './marcasDeTest';
import { ordenarSesiones } from './pr';
import { cifra, media, semanaDeFecha, type Cifra } from './resumen';
import { claveDeSerie, esMejor, marcaDeSerie, seriesDeSesion, type SerieEnContexto } from './series';
import type { Datos, Fecha, SeccionId, SerieCarrera, SerieGym, SeriesDeTest, SerieVert, Sesion } from './tipos';
import type { Resultado } from './verticales';

type DatosDeEntreno = Pick<Datos, 'sesiones' | 'semanas' | 'ciclos' | 'ajustes' | 'ejercicios'>;

// ---------- Con qué entreno se compara ----------

export interface Pareja {
  sesion: Sesion;
  /** El tipo de las dos semanas: «Carga 3». */
  tipo: string;
}

/**
 * El entreno del mismo título en la misma carga del ciclo anterior; si hay varios
 * con ese título en la semana, por orden. Los días de test no se comparan ni sirven
 * para comparar: se hacen descansado.
 */
export function parejaDe(sesion: Sesion, datos: DatosDeEntreno): Pareja | null {
  if (sesion.es_dia_test) return null;
  const lunes = lunesDe(sesion.fecha);
  const ciclos = ciclosHasta(sesion.fecha, datos);
  const i = ciclos.findIndex((c) => c.semanas.some((s) => s.fecha_inicio === lunes));
  if (i < 1) return null;
  const tramo = periodoDeCiclo(ciclos[i]!, ciclos[i - 1]!).tramos.find((t) => t.desde === lunes);
  if (!tramo?.anterior || tramo.tipo === null) return null;

  const titulo = normalizarNombre(sesion.titulo);
  const deLaSemana = (desde: Fecha) =>
    ordenarSesiones(datos.sesiones.filter((s) => s.estado === 'guardada' && !s.es_dia_test && lunesDe(s.fecha) === desde && normalizarNombre(s.titulo) === titulo));
  const puesto = deLaSemana(lunes).findIndex((s) => s.id === sesion.id);
  const pareja = puesto < 0 ? undefined : deLaSemana(tramo.anterior.desde)[puesto];
  return pareja ? { sesion: pareja, tipo: tramo.tipo } : null;
}

// ---------- Las tarjetas ----------

interface TarjetaBase {
  /** La de la sección 7: qué se compara con qué. */
  clave: string;
  /** El nombre que tenía el ejercicio ese día. En carrera manda la distancia, que va en la clave. */
  nombre: string;
  /** Alguna de sus series es un test. */
  test: boolean;
  /** Las notas de sus series, con su puesto en la tarjeta (desde 1). */
  notas: { puesto: number; texto: string }[];
}

/** Una serie de carrera con su tiempo, un salto o un lanzamiento. `valor: null`, un nulo. */
export interface Intento {
  id: string;
  valor: number | null;
}

/** Carrera, saltos horizontales y lanzamientos: lo que se mide serie a serie. */
export interface TarjetaMedida extends TarjetaBase {
  tipo: 'medida';
  seccion: 'carrera' | 'horiz' | 'lanz';
  /** En orden. Las carreras sin su tiempo no están. */
  intentos: Intento[];
  /** Todas las hechas, con los nulos y las que no tienen tiempo. */
  series: number;
  sinTiempo: number;
  nulos: number;
  /** El primero de los mejores. `null` si no hay ninguna marca. */
  mejor: { id: string; valor: number } | null;
  /** Frente a la del otro entreno, con las dos redondeadas como se enseñan. */
  media: Cifra;
  /** Los del otro entreno, para la línea gris. Vacío si no hay con qué comparar. */
  anteriores: Intento[];
  /** Solo en carrera: las de sus bloques, sin repetir y de menor a mayor. */
  intensidades: number[];
  /** Segundos por km, en carrera desde 1000 m. */
  ritmo_s: number | null;
}

export interface FilaAltura {
  altura_cm: number;
  /** Solo en pértiga, si se apuntaron. */
  pertiga: string | null;
  agarre: number | null;
  resultados: Resultado[];
}

/** Altura y pértiga. */
export interface TarjetaAlturas extends TarjetaBase {
  tipo: 'alturas';
  seccion: 'vert';
  /** Una por altura (en pértiga, con cada pértiga y agarre), en el orden en que se saltaron. */
  filas: FilaAltura[];
  /** La más alta salvada, frente a la del otro entreno. */
  mejor: Cifra;
  salvados: number;
  /** Salvados y fallos: las alturas pasadas no son intentos (6). */
  intentos: number;
}

export interface SerieVista {
  id: string;
  reps: number;
  /** 0 es peso corporal. */
  kg: number;
  test: boolean;
}

export interface TarjetaGym extends TarjetaBase {
  tipo: 'gym';
  seccion: 'gym';
  series: SerieVista[];
  /** Lo que da el test, si lo es. En calistenia no hay estimado: los kg son el lastre. */
  rm: SeriesDeTest | null;
  calistenia: boolean;
  /** Las del otro entreno. Vacío si no hay con qué comparar. */
  anteriores: SerieVista[];
  /** Las mismas repeticiones con los mismos kg, en el mismo orden. */
  igual: boolean;
}

/** Los ejercicios de transición de la sección: solo sus nombres. */
export interface Transiciones {
  tipo: 'transiciones';
  seccion: 'gym';
  nombres: string[];
}

export type Tarjeta = TarjetaMedida | TarjetaAlturas | TarjetaGym;

export interface EntrenoVisto {
  /** El tipo de su semana de carga, o `null` si está sin definir. */
  semana: string | null;
  /** `null`: no hay dato, y no sale. */
  cifras: {
    duracion_s: number | null;
    /** Solo si todo el entreno es de carrera y no es un día de test. */
    distancia_m: number | null;
    /** Solo si todo el entreno es de gimnasio y no es un día de test. */
    volumen_kg: number | null;
    tests: number | null;
    series: number;
    rpe: number | null;
  };
  /** El otro entreno, si alguna tarjeta se compara con él. */
  comparadoCon: { fecha: Fecha; tipo: string } | null;
  tarjetas: (Tarjeta | Transiciones)[];
}

/** Las que cuentan. Una altura pasada no es un intento, pero se ve en su fila. */
const CUENTAN: readonly string[] = ['hecha', 'nulo', 'salvado', 'fallo'];
const SE_VEN: readonly string[] = [...CUENTAN, 'pasado'];

interface Grupo {
  seccion: SeccionId;
  clave: string;
  series: SerieEnContexto[];
}

/** Las series que se ven, juntas por sección y clave, en el orden en que aparecen. Sin las transiciones. */
function gruposDe(sesion: Sesion, ejercicios: Datos['ejercicios']): Grupo[] {
  const grupos: Grupo[] = [];
  for (const ctx of seriesDeSesion(sesion)) {
    const clave = claveDeSerie(ctx);
    if (clave === null || !SE_VEN.includes(ctx.serie.estado) || (ctx.seccion === 'gym' && esTransicion(ejercicios, clave))) continue;
    const grupo = grupos.find((g) => g.seccion === ctx.seccion && g.clave === clave);
    if (grupo) grupo.series.push(ctx);
    else grupos.push({ seccion: ctx.seccion, clave, series: [ctx] });
  }
  return grupos;
}

const intentosDe = (series: readonly SerieEnContexto[]): Intento[] =>
  series.flatMap((c): Intento[] => {
    const marca = marcaDeSerie(c);
    return marca || c.serie.estado === 'nulo' ? [{ id: c.serie.id, valor: marca?.valor ?? null }] : [];
  });

const intensidadesDe = (series: readonly SerieEnContexto[]): number[] => [...new Set(series.flatMap((c) => c.bloque?.intensidad_pct ?? []))].sort((a, b) => a - b);

const valoresDe = (intentos: readonly Intento[]): number[] => intentos.flatMap((i) => i.valor ?? []);
const mediaRedonda = (intentos: readonly Intento[]): number | null => {
  const m = media(valoresDe(intentos));
  return m === null ? null : Math.round(m);
};

function tarjetaMedida(base: TarjetaBase, seccion: TarjetaMedida['seccion'], series: readonly SerieEnContexto[], previas: readonly SerieEnContexto[]): TarjetaMedida {
  const mejorEs = seccion === 'carrera' ? 'menor' : 'mayor';
  const intentos = intentosDe(series);
  const anteriores = intentosDe(previas);
  const comparable = valoresDe(anteriores).length > 0;
  const nulos = series.filter((c) => c.serie.estado === 'nulo').length;
  // Ir más lento al 80 % que al 90 % no es empeorar.
  const mismaIntensidad = new Set([...intensidadesDe(series), ...intensidadesDe(previas)]).size === 1;
  const corridas = seccion === 'carrera' ? series.map((c) => c.serie as SerieCarrera).filter((s) => s.tiempo_cs !== null) : [];
  const metros = corridas.reduce((m, s) => m + (s.distancia_m ?? 0), 0);
  return {
    ...base,
    tipo: 'medida',
    seccion,
    intentos,
    series: series.length,
    sinTiempo: series.length - intentos.length,
    nulos,
    mejor: intentos.reduce<TarjetaMedida['mejor']>((m, { id, valor }) => (valor !== null && (m === null || esMejor(valor, m.valor, mejorEs)) ? { id, valor } : m), null),
    media: cifra(mediaRedonda(intentos), mediaRedonda(anteriores), seccion !== 'carrera' ? 'mayor' : mismaIntensidad ? 'menor' : null),
    anteriores: comparable ? anteriores : [],
    intensidades: intensidadesDe(series),
    ritmo_s: corridas.length > 0 && llevaRitmo(corridas[0]!.distancia_m ?? 0) ? ritmo(corridas.reduce((t, s) => t + s.tiempo_cs!, 0), metros) : null,
  };
}

const mejorAltura = (series: readonly SerieEnContexto[]): number | null => {
  const salvadas = series.flatMap((c) => marcaDeSerie(c)?.valor ?? []);
  return salvadas.length > 0 ? Math.max(...salvadas) : null;
};

function tarjetaAlturas(base: TarjetaBase, series: readonly SerieEnContexto[], previas: readonly SerieEnContexto[]): TarjetaAlturas {
  const filas: FilaAltura[] = [];
  for (const { serie } of series) {
    const { altura_cm, pertiga, agarre, estado } = serie as SerieVert;
    if (altura_cm === null) continue;
    const fila = filas.find((f) => f.altura_cm === altura_cm && f.pertiga === pertiga && f.agarre === agarre);
    if (fila) fila.resultados.push(estado as Resultado);
    else filas.push({ altura_cm, pertiga, agarre, resultados: [estado as Resultado] });
  }
  const con = (estado: string) => series.filter((c) => c.serie.estado === estado).length;
  return {
    ...base,
    tipo: 'alturas',
    seccion: 'vert',
    filas,
    mejor: cifra(mejorAltura(series), mejorAltura(previas), 'mayor'),
    salvados: con('salvado'),
    intentos: con('salvado') + con('fallo'),
  };
}

function tarjetaGym(base: TarjetaBase, sesion: Sesion, series: readonly SerieEnContexto[], previas: readonly SerieEnContexto[], calistenia: boolean): TarjetaGym {
  const deTest = seriesDeTest(sesion, base.clave);
  const elegida = serieDelEstimado(deTest);
  const vistas = (de: readonly SerieEnContexto[]) =>
    de.map(({ serie }): SerieVista => {
      const s = serie as SerieGym;
      return { id: s.id, reps: s.reps ?? 0, kg: s.kg ?? 0, test: s.id === elegida?.id };
    });
  const [suyas, anteriores] = [vistas(series), vistas(previas)];
  return {
    ...base,
    tipo: 'gym',
    seccion: 'gym',
    test: elegida !== null,
    series: suyas,
    rm: elegida && testCon(deTest, elegida, calistenia),
    calistenia,
    anteriores,
    igual: suyas.length === anteriores.length && suyas.every((s, i) => s.reps === anteriores[i]!.reps && s.kg === anteriores[i]!.kg),
  };
}

function tarjetaDe({ seccion, clave, series }: Grupo, sesion: Sesion, otras: readonly Grupo[], ejercicios: Datos['ejercicios']): Tarjeta {
  const base: TarjetaBase = {
    clave,
    nombre: series[0]!.ejercicio.nombre,
    test: seccion !== 'gym' && series.some((c) => c.serie.es_test),
    notas: series.flatMap((c, i) => (c.serie.nota?.trim() ? [{ puesto: i + 1, texto: c.serie.nota.trim() }] : [])),
  };
  // Un test no se compara: se hace descansado.
  const previas = base.test ? [] : (otras.find((g) => g.seccion === seccion && g.clave === clave)?.series ?? []);
  if (seccion === 'gym') return tarjetaGym(base, sesion, series, previas, esCalistenia(ejercicios, clave));
  if (seccion === 'vert') return tarjetaAlturas(base, series, previas);
  return tarjetaMedida(base, seccion, series, previas);
}

const seCompara = (t: Tarjeta): boolean => (t.tipo === 'gym' ? t.anteriores.length > 0 : (t.tipo === 'medida' ? t.media : t.mejor).diferencia !== null);

const testsDe = (tarjetas: readonly Tarjeta[], series: readonly SerieEnContexto[]): number =>
  tarjetas.filter((t) => t.tipo === 'gym' && t.test).length + series.filter((c) => c.seccion !== 'gym' && c.serie.es_test && marcaDeSerie(c)).length;

/** Un número con algo que decir: sin nada, no hay cifra. */
const siHay = (n: number): number | null => (n > 0 ? n : null);

export function verEntreno(sesion: Sesion, datos: DatosDeEntreno): EntrenoVisto {
  const { ejercicios } = datos;
  const pareja = parejaDe(sesion, datos);
  const otras = pareja ? gruposDe(pareja.sesion, ejercicios) : [];
  const grupos = gruposDe(sesion, ejercicios);

  const transiciones = [...new Set(ejerciciosGym(sesion).flatMap((e) => (esTransicion(ejercicios, e.ejercicio_id) && e.series.some((s) => s.estado === 'hecha') ? [e.nombre] : [])))];
  const tarjetas = sesion.secciones.flatMap(({ tipo }): EntrenoVisto['tarjetas'] => [
    ...grupos.filter((g) => g.seccion === tipo).map((g) => tarjetaDe(g, sesion, otras, ejercicios)),
    ...(tipo === 'gym' && transiciones.length > 0 ? [{ tipo: 'transiciones' as const, seccion: 'gym' as const, nombres: transiciones }] : []),
  ]);
  const medibles = tarjetas.filter((t): t is Tarjeta => t.tipo !== 'transiciones');

  const series = grupos.flatMap((g) => g.series);
  const soloDe = (seccion: SeccionId) => !sesion.es_dia_test && sesion.secciones.every((s) => s.tipo === seccion);
  return {
    semana: semanaDeFecha(datos.semanas, sesion.fecha)?.tipo ?? null,
    cifras: {
      duracion_s: siHay(sesion.duracion_s ?? 0),
      distancia_m: soloDe('carrera') ? siHay(distanciaTotal(sesion)) : null,
      volumen_kg: soloDe('gym') ? siHay(ejerciciosGym(sesion).reduce((v, e) => v + volumenDe(e), 0)) : null,
      tests: sesion.es_dia_test ? siHay(testsDe(medibles, series)) : null,
      series: series.filter((c) => CUENTAN.includes(c.serie.estado)).length,
      rpe: sesion.rpe,
    },
    comparadoCon: pareja && medibles.some(seCompara) ? { fecha: pareja.sesion.fecha, tipo: pareja.tipo } : null,
    tarjetas,
  };
}
