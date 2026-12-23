// Lo que la pantalla Carrera hace con el entreno, sin interfaz: crear bloques,
// poner objetivos, apuntar tiempos (5.2 y 6), y los cálculos que enseña (8). Las
// funciones que cambian el entreno devuelven uno nuevo o, si no hay nada que
// cambiar, el mismo.
import { anterioresA } from './pr';
import { claveCarrera } from './series';
import { anadirEjercicios } from './sesion';
import type { BloqueCarrera, Ejercicio, EjercicioCarrera, Fecha, Seccion, SerieCarrera, Sesion, Vallas } from './tipos';

export const LIMITE_SERIES = { min: 1, max: 10 } as const;
/** La distancia más larga que se puede escribir (16). */
export const MAX_DISTANCIA_M = 10_000;
/** La sensación de esfuerzo de un bloque: los valores por los que pasa su botón. */
export const INTENSIDADES = [70, 75, 80, 85, 90, 95, 100] as const;
/** Las recuperaciones van de 30 en 30 s, de 0 a 20 min. */
export const PASO_RECUPERACION_S = 30;
const LIMITE_RECUPERACION = { min: 0, max: 1200 } as const;
export const ATAJOS_RECUPERACION_S = { series: [60, 90, 120, 180, 240, 300, 480], bloque: [180, 300, 480, 600] } as const;

/** Lo que se ajusta de unas vallas con − y +, y sus atajos. */
export const VALLAS = {
  n: { min: 1, max: 12, paso: 1 },
  altura_mm: { min: 300, max: 1200, paso: 10 },
  separacion_cm: { min: 300, max: 5000, paso: 10 },
} as const;
export const ATAJOS_VALLAS = { altura_mm: [762, 840, 914, 991, 1067], separacion_cm: [850, 914, 3500] } as const;
/** Sin ninguna anterior que copiar. */
const VALLAS_DE_PARTIDA: Vallas = { n: 10, altura_mm: 914, separacion_cm: 914 };

const entre = (n: number, { min, max }: { min: number; max: number }) => Math.min(max, Math.max(min, n));

export const moverRecuperacion = (segundos: number, pasos: number): number => entre(segundos + pasos * PASO_RECUPERACION_S, LIMITE_RECUPERACION);
export const moverNumeroDeSeries = (n: number, pasos: number): number => entre(n + pasos, LIMITE_SERIES);
export function moverVallas(vallas: Vallas, campo: keyof Vallas, pasos: number): Vallas {
  return { ...vallas, [campo]: entre(vallas[campo] + pasos * VALLAS[campo].paso, VALLAS[campo]) };
}

// ---------- Leer y cambiar la sección ----------

function ejerciciosCarrera(sesion: Sesion): EjercicioCarrera[] {
  return sesion.secciones.find((s) => s.tipo === 'carrera')?.ejercicios ?? [];
}

/** Los bloques del entreno, en orden. Si una copia trae dos ejercicios de carrera, los de los dos. */
export function bloquesDe(sesion: Sesion): BloqueCarrera[] {
  return ejerciciosCarrera(sesion).flatMap((e) => e.bloques);
}

export const seriesCarrera = (sesion: Sesion): SerieCarrera[] => bloquesDe(sesion).flatMap((b) => b.series);

function cambiarEjercicios(sesion: Sesion, cambio: (ejercicios: EjercicioCarrera[]) => EjercicioCarrera[]): Sesion {
  return {
    ...sesion,
    secciones: sesion.secciones.flatMap((s): Seccion[] => {
      if (s.tipo !== 'carrera') return [s];
      const ejercicios = cambio(s.ejercicios);
      return ejercicios.length > 0 ? [{ ...s, ejercicios }] : [];
    }),
  };
}

/**
 * Cambia un bloque por los que devuelva `cambio`: uno, varios (al repetirlo) o
 * ninguno. Un bloque sin series desaparece y, sin ningún bloque, la sección (4.4).
 */
function cambiarBloques(sesion: Sesion, bloqueId: string, cambio: (b: BloqueCarrera) => BloqueCarrera[]): Sesion {
  if (!bloquesDe(sesion).some((b) => b.id === bloqueId)) return sesion;
  return cambiarEjercicios(sesion, (ejercicios) =>
    ejercicios.flatMap((e) => {
      if (!e.bloques.some((b) => b.id === bloqueId)) return [e];
      const bloques = e.bloques.flatMap((b) => (b.id === bloqueId ? cambio(b).filter((x) => x.series.length > 0) : [b]));
      return bloques.length > 0 ? [{ ...e, bloques }] : [];
    }),
  );
}

const cambiarBloque = (sesion: Sesion, bloqueId: string, cambio: (b: BloqueCarrera) => BloqueCarrera): Sesion =>
  cambiarBloques(sesion, bloqueId, (b) => [cambio(b)]);

/** Dónde está una serie: su bloque, las posiciones de los dos y ella misma. `null` si ya no está. */
export function buscarSerieCarrera(sesion: Sesion, serieId: string): { bloque: BloqueCarrera; indiceBloque: number; serie: SerieCarrera; posicion: number } | null {
  for (const [indiceBloque, bloque] of bloquesDe(sesion).entries()) {
    const posicion = bloque.series.findIndex((s) => s.id === serieId);
    if (posicion >= 0) return { bloque, indiceBloque, serie: bloque.series[posicion]!, posicion };
  }
  return null;
}

/** Cambia las series del bloque que tiene esa serie. `cambio` recibe todas y la posición de ella. */
function cambiarSeries(sesion: Sesion, serieId: string, cambio: (series: SerieCarrera[], i: number) => SerieCarrera[]): Sesion {
  const d = buscarSerieCarrera(sesion, serieId);
  return d ? cambiarBloque(sesion, d.bloque.id, (b) => ({ ...b, series: cambio(b.series, d.posicion) })) : sesion;
}

const cambiarSerie = (sesion: Sesion, serieId: string, cambio: (s: SerieCarrera) => SerieCarrera): Sesion =>
  cambiarSeries(sesion, serieId, (series, i) => series.map((s, j) => (j === i ? cambio(s) : s)));

// ---------- Objetivos (5.2) ----------

type QueSeCorre = Pick<SerieCarrera, 'distancia_m' | 'vallas'>;

/** Las series que comparten objetivo: misma distancia y, con vallas, las mismas vallas. El calzado no cuenta. */
export function grupoDe({ distancia_m, vallas }: QueSeCorre): string {
  return vallas ? `${distancia_m}|${vallas.n}|${vallas.altura_mm}|${vallas.separacion_cm}` : `${distancia_m}`;
}

/** Un objetivo por grupo: los segundos (en centésimas) o `null`, si se quita. */
export type Objetivos = Readonly<Record<string, number | null>>;

export interface ObjetivoDeGrupo extends QueSeCorre {
  grupo: string;
  /** `null`: ninguna lo tiene. `'varios'`: no todas tienen el mismo. */
  objetivo_cs: number | null | 'varios';
  hechas: number;
  /** Las que no están hechas. */
  porHacer: number;
}

/** El objetivo de cada distancia de un bloque, en el orden en que salen. */
export function objetivosDeBloque(bloque: BloqueCarrera): ObjetivoDeGrupo[] {
  const grupos = new Map<string, SerieCarrera[]>();
  for (const s of bloque.series) grupos.set(grupoDe(s), [...(grupos.get(grupoDe(s)) ?? []), s]);
  return [...grupos].map(([grupo, series]) => {
    const { distancia_m, vallas, objetivo_cs } = series[0]!;
    const hechas = series.filter((s) => s.estado === 'hecha').length;
    const iguales = series.every((s) => s.objetivo_cs === objetivo_cs);
    return { grupo, distancia_m, vallas, objetivo_cs: iguales ? objetivo_cs : 'varios', hechas, porHacer: series.length - hechas };
  });
}

/**
 * Pone (o quita, con `null`) el objetivo de los grupos dados. Las series hechas
 * conservan el suyo, salvo con `tambienHechas` o si en su grupo no queda ninguna por hacer.
 */
export function ponerObjetivos(sesion: Sesion, bloqueId: string, objetivos: Objetivos, tambienHechas: boolean): Sesion {
  return cambiarBloque(sesion, bloqueId, (b) => {
    const acabados = new Set(objetivosDeBloque(b).flatMap((g) => (g.porHacer === 0 ? [g.grupo] : [])));
    return {
      ...b,
      series: b.series.map((s) => {
        const objetivo = objetivos[grupoDe(s)];
        if (objetivo === undefined || (s.estado === 'hecha' && !tambienHechas && !acabados.has(grupoDe(s)))) return s;
        return { ...s, objetivo_cs: objetivo };
      }),
    };
  });
}

export const cambiarObjetivo = (sesion: Sesion, serieId: string, objetivo_cs: number | null): Sesion =>
  cambiarSerie(sesion, serieId, (s) => ({ ...s, objetivo_cs }));

export interface ObjetivoUsado {
  objetivo_cs: number;
  fecha: Fecha;
}

/**
 * «Último»: el objetivo que se puso la última vez a ese grupo con esa misma
 * intensidad, en este entreno (sin contar el bloque `salvo`) o en los anteriores.
 */
export function ultimoObjetivo(sesiones: readonly Sesion[], sesion: Sesion, grupo: string, intensidad_pct: number, salvo: string | null = null): ObjetivoUsado | null {
  for (const s of [sesion, ...anterioresA(sesiones, sesion)]) {
    const objetivos = bloquesDe(s)
      .filter((b) => b.id !== salvo && b.intensidad_pct === intensidad_pct)
      .flatMap((b) => b.series.flatMap((x) => (grupoDe(x) === grupo && x.objetivo_cs !== null ? [x.objetivo_cs] : [])));
    if (objetivos.length > 0) return { objetivo_cs: objetivos.at(-1)!, fecha: s.fecha };
  }
  return null;
}

export type Color = 'verde' | 'ambar' | 'rojo';

/**
 * El color de una serie hecha (5.2), en los dos sentidos: verde hasta un 2 % del
 * objetivo, ámbar hasta un 5 % y rojo si se pasa. Sin objetivo, o si es un test, ninguno.
 */
export function colorDe(serie: SerieCarrera): Color | null {
  const { estado, tiempo_cs, objetivo_cs, es_test } = serie;
  if (estado !== 'hecha' || es_test || tiempo_cs === null || objetivo_cs === null) return null;
  const diferencia = Math.abs(tiempo_cs - objetivo_cs) * 100;
  if (diferencia <= 2 * objetivo_cs) return 'verde';
  return diferencia <= 5 * objetivo_cs ? 'ambar' : 'rojo';
}

// ---------- Bloques ----------

/** «3 × 60 m»: unas cuantas series iguales de un bloque. */
export interface Tramo {
  series: number;
  distancia_m: number;
  clavos: boolean;
  vallas: Vallas | null;
}

/** Con qué se abre «Nuevo bloque» (16). */
export const BLOQUE_DE_PARTIDA = { intensidad_pct: 85, recuperacion_s: 180, recuperacion_bloque_s: 300 } as const;

export interface BloqueNuevo {
  tramos: readonly Tramo[];
  objetivos: Objetivos;
  intensidad_pct: number;
  recuperacion_s: number;
  recuperacion_bloque_s: number;
}

type DatosSerie = Pick<SerieCarrera, 'id' | 'distancia_m' | 'objetivo_cs' | 'recuperacion_s' | 'clavos' | 'vallas'>;

const seriePendiente = (datos: DatosSerie): SerieCarrera => ({
  ...datos,
  estado: 'pendiente',
  es_test: false, // se marca después de apuntar el tiempo (4.4)
  nota: null,
  pr: false,
  tiempo_cs: null,
  rpe: null,
});

/** Crea un bloque al final. Si el entreno aún no tiene carrera, le añade «Series y rodajes» del catálogo. */
export function anadirBloque(sesion: Sesion, nuevo: BloqueNuevo, catalogo: readonly Ejercicio[], nuevoId: () => string): Sesion {
  const series = nuevo.tramos.flatMap((t) =>
    Array.from({ length: t.series }, () =>
      seriePendiente({
        id: nuevoId(),
        distancia_m: t.distancia_m,
        objetivo_cs: nuevo.objetivos[grupoDe(t)] ?? null,
        recuperacion_s: nuevo.recuperacion_s,
        clavos: t.clavos,
        vallas: t.vallas,
      }),
    ),
  );
  if (series.length === 0) return sesion;
  const { intensidad_pct, recuperacion_bloque_s } = nuevo;
  const bloque: BloqueCarrera = { id: nuevoId(), intensidad_pct, recuperacion_bloque_s, series };
  const con = ejerciciosCarrera(sesion).length > 0 ? sesion : anadirEjercicios(sesion, catalogo.filter((e) => e.tipo === 'carrera').slice(0, 1), catalogo);
  return cambiarEjercicios(con, (ejercicios) => ejercicios.map((e, i) => (i === ejercicios.length - 1 ? { ...e, bloques: [...e.bloques, bloque] } : e)));
}

/** Otro bloque igual debajo: las mismas series y objetivos, sin nada de lo hecho. */
export function repetirBloque(sesion: Sesion, bloqueId: string, nuevoId: () => string): Sesion {
  return cambiarBloques(sesion, bloqueId, (b) => [b, { ...b, id: nuevoId(), series: b.series.map((s) => seriePendiente({ ...s, id: nuevoId() })) }]);
}

export const eliminarBloque = (sesion: Sesion, bloqueId: string): Sesion => cambiarBloques(sesion, bloqueId, () => []);

/** La intensidad siguiente; después del 100 %, la primera. */
export function cambiarIntensidad(sesion: Sesion, bloqueId: string): Sesion {
  return cambiarBloque(sesion, bloqueId, (b) => ({ ...b, intensidad_pct: INTENSIDADES.find((i) => i > b.intensidad_pct) ?? INTENSIDADES[0] }));
}

export const moverRecuperacionBloque = (sesion: Sesion, bloqueId: string, pasos: number): Sesion =>
  cambiarBloque(sesion, bloqueId, (b) => ({ ...b, recuperacion_bloque_s: moverRecuperacion(b.recuperacion_bloque_s, pasos) }));

/** Pista ↔ calle. Es de toda la sección. */
export function cambiarSuperficie(sesion: Sesion): Sesion {
  const superficie = superficieDe(sesion) === 'pista' ? 'calle' : 'pista';
  return cambiarEjercicios(sesion, (ejercicios) => ejercicios.map((e) => ({ ...e, superficie })));
}

/** `null` si el entreno aún no tiene carrera. */
export const superficieDe = (sesion: Sesion): EjercicioCarrera['superficie'] | null => ejerciciosCarrera(sesion)[0]?.superficie ?? null;

// ---------- Series ----------

/**
 * Inserta series en un bloque, a partir de la posición `en`. La recuperación y
 * el calzado salen de la serie anterior; el objetivo, de las de su mismo grupo.
 */
export function insertarSeriesCarrera(sesion: Sesion, bloqueId: string, en: number, que: { distancia_m: number; vallas: Vallas | null }, ids: readonly string[]): Sesion {
  return cambiarBloque(sesion, bloqueId, (b) => {
    const [antes, despues] = [b.series.slice(0, en), b.series.slice(en)];
    const vecina = antes.at(-1) ?? despues[0]!;
    const deSuGrupo = (s: SerieCarrera) => grupoDe(s) === grupoDe(que);
    const objetivo_cs = (antes.filter(deSuGrupo).at(-1) ?? despues.find(deSuGrupo))?.objetivo_cs ?? null;
    const nuevas = ids.map((id) => seriePendiente({ id, ...que, objetivo_cs, recuperacion_s: vecina.recuperacion_s, clavos: vecina.clavos }));
    return { ...b, series: [...antes, ...nuevas, ...despues] };
  });
}

/** Si cambia lo que se corre, el objetivo se quita: el de 150 m no sirve para 60. */
function correr(serie: SerieCarrera, cambio: Partial<QueSeCorre>): SerieCarrera {
  const nueva = { ...serie, ...cambio };
  if (grupoDe(nueva) === grupoDe(serie)) return serie;
  // Con vallas no puede ser un test (7, regla 6).
  return { ...nueva, objetivo_cs: null, es_test: serie.es_test && nueva.vallas === null };
}

export const cambiarDistancia = (sesion: Sesion, serieId: string, distancia_m: number): Sesion =>
  cambiarSerie(sesion, serieId, (s) => correr(s, { distancia_m }));

export const cambiarVallas = (sesion: Sesion, serieId: string, vallas: Vallas | null): Sesion => cambiarSerie(sesion, serieId, (s) => correr(s, { vallas }));

export const cambiarCalzado = (sesion: Sesion, serieId: string, clavos: boolean): Sesion => cambiarSerie(sesion, serieId, (s) => ({ ...s, clavos }));

export const moverRecuperacionSerie = (sesion: Sesion, serieId: string, pasos: number): Sesion =>
  cambiarSerie(sesion, serieId, (s) => ({ ...s, recuperacion_s: moverRecuperacion(s.recuperacion_s, pasos) }));

/** Las pendientes que vienen detrás de una serie, también en los bloques siguientes. */
export function pendientesDetrasDe(sesion: Sesion, serieId: string): SerieCarrera[] {
  const series = seriesCarrera(sesion);
  const i = series.findIndex((s) => s.id === serieId);
  return i < 0 ? [] : series.slice(i + 1).filter((s) => s.estado === 'pendiente');
}

/** «Aplicar a las siguientes pendientes»: su calzado o sus vallas. Las hechas no se tocan: cambiaría la clave de sus marcas. */
export function aplicarASiguientes(sesion: Sesion, serieId: string, que: 'calzado' | 'vallas'): Sesion {
  const origen = buscarSerieCarrera(sesion, serieId)?.serie;
  if (!origen) return sesion;
  return pendientesDetrasDe(sesion, serieId).reduce(
    (ses, { id }) => (que === 'calzado' ? cambiarCalzado(ses, id, origen.clavos) : cambiarVallas(ses, id, origen.vallas)),
    sesion,
  );
}

export const eliminarSerieCarrera = (sesion: Sesion, serieId: string): Sesion => cambiarSeries(sesion, serieId, (series, i) => series.filter((_, j) => j !== i));

/** Apunta o corrige el tiempo de una serie: pasa a `hecha`. Un tiempo de 0 no hace nada. */
export function apuntarTiempo(sesion: Sesion, serieId: string, tiempo_cs: number): Sesion {
  if (tiempo_cs <= 0) return sesion;
  return cambiarSerie(sesion, serieId, (s) => ({ ...s, estado: 'hecha', tiempo_cs }));
}

/** Hecha sin apuntar el tiempo (6): suma su serie y sus metros, pero no da ninguna marca, así que no puede ser un test. */
export const marcarHechaSinTiempo = (sesion: Sesion, serieId: string): Sesion =>
  cambiarSerie(sesion, serieId, (s) => ({ ...s, estado: 'hecha', tiempo_cs: null, es_test: false }));

/** Devuelve una serie hecha a `pendiente`, para corregirla. Como en gimnasio, sigue siendo un test si lo era. */
export const deshacerSerieCarrera = (sesion: Sesion, serieId: string): Sesion =>
  cambiarSerie(sesion, serieId, (s) => (s.estado === 'hecha' ? { ...s, estado: 'pendiente', tiempo_cs: null, rpe: null } : s));

/** «No realizada» y «Dejar pendiente»: la serie se queda sin datos y deja de ser test. Su objetivo se queda. */
export const dejarSerieCarrera = (sesion: Sesion, serieId: string, estado: 'pendiente' | 'no_realizada'): Sesion =>
  cambiarSerie(sesion, serieId, (s) => ({ ...s, estado, tiempo_cs: null, rpe: null, es_test: false }));

/** El RPE de una serie hecha; el mismo otra vez lo quita. */
export const elegirRpeCarrera = (sesion: Sesion, serieId: string, rpe: number): Sesion =>
  cambiarSerie(sesion, serieId, (s) => (s.estado === 'hecha' ? { ...s, rpe: s.rpe === rpe ? null : rpe } : s));

/** Un test es una serie hecha, con su tiempo y sin vallas (7, regla 6). */
export const puedeSerTestCarrera = (s: SerieCarrera): boolean => s.estado === 'hecha' && s.vallas === null && s.distancia_m !== null && (s.tiempo_cs ?? 0) > 0;

export const alternarTestCarrera = (sesion: Sesion, serieId: string): Sesion =>
  cambiarSerie(sesion, serieId, (s) => (s.es_test || puedeSerTestCarrera(s) ? { ...s, es_test: !s.es_test } : s));

export const siguientePendienteCarrera = (sesion: Sesion): string | null => seriesCarrera(sesion).find((s) => s.estado === 'pendiente')?.id ?? null;

/** El descanso que toca después de una serie: su recuperación; tras la última del bloque, la del bloque; tras la última de todas, 0. */
export function descansoTras(sesion: Sesion, serieId: string): number {
  const d = buscarSerieCarrera(sesion, serieId);
  if (!d) return 0;
  if (d.posicion < d.bloque.series.length - 1) return d.serie.recuperacion_s;
  return d.indiceBloque < bloquesDe(sesion).length - 1 ? d.bloque.recuperacion_bloque_s : 0;
}

// ---------- De dónde parte lo que se añade ----------

const ENTRENOS_RECIENTES = 10;
const MAX_USADAS = 8;

/** Las series de este entreno y las de los últimos con carrera, la más reciente primero. */
function seriesRecientes(sesiones: readonly Sesion[], sesion: Sesion): SerieCarrera[] {
  const conCarrera = anterioresA(sesiones, sesion).filter((s) => bloquesDe(s).length > 0);
  return [sesion, ...conCarrera.slice(0, ENTRENOS_RECIENTES)].flatMap((s) => seriesCarrera(s).reverse());
}

/** «Ya usadas»: las distancias de este entreno y de los últimos, de menor a mayor. */
export function distanciasUsadas(sesiones: readonly Sesion[], sesion: Sesion): number[] {
  const usadas = new Set(seriesRecientes(sesiones, sesion).flatMap((s) => s.distancia_m ?? []));
  return [...usadas].slice(0, MAX_USADAS).sort((a, b) => a - b);
}

/** El calzado de la última serie; si nunca ha corrido, zapatillas. */
export const calzadoDePartida = (sesiones: readonly Sesion[], sesion: Sesion): boolean => seriesRecientes(sesiones, sesion)[0]?.clavos ?? false;

/** Las últimas vallas usadas; si no hay, 10 de 91,4 cm a 9,14 m. */
export const vallasDePartida = (sesiones: readonly Sesion[], sesion: Sesion): Vallas =>
  seriesRecientes(sesiones, sesion).find((s) => s.vallas !== null)?.vallas ?? VALLAS_DE_PARTIDA;

// ---------- Cálculos (8) ----------

/** Desde aquí, un tiempo se enseña con su ritmo por km. */
const DESDE_RITMO_M = 1000;
/** Desde aquí, una serie es un rodaje. */
const DESDE_RODAJE_M = 3000;

/** El ritmo, en segundos por km: 46:50 en 10 km son 281, «4:41 /km». */
export const ritmo = (tiempo_cs: number, distancia_m: number): number => (tiempo_cs / distancia_m) * 10;

export const llevaRitmo = (distancia_m: number): boolean => distancia_m >= DESDE_RITMO_M;

/** Vale cualquier distancia desde 3000 m y cualquier calzado, pero sin vallas. */
export const esRodaje = ({ distancia_m, vallas }: QueSeCorre): boolean => vallas === null && (distancia_m ?? 0) >= DESDE_RODAJE_M;

/** Metros de las series hechas. */
export function distanciaTotal(sesion: Sesion): number {
  return seriesCarrera(sesion).reduce((m, s) => (s.estado === 'hecha' ? m + (s.distancia_m ?? 0) : m), 0);
}

export interface LineaResumen extends Pick<SerieCarrera, 'distancia_m' | 'clavos' | 'vallas'> {
  clave: string;
  /** Las hechas, también las que no tienen el tiempo apuntado. */
  series: number;
  sinTiempo: number;
  /** De las que tienen tiempo; `null` si ninguna lo tiene. */
  media_cs: number | null;
  /** Cuántas tienen objetivo, sin contar los tests, y cuántas de ellas salen verdes. */
  conObjetivo: number;
  enObjetivo: number;
}

/** El resumen al pie: una línea por clave (distancia, calzado y vallas), de la distancia más corta a la más larga. */
export function resumenCarrera(sesion: Sesion): LineaResumen[] {
  const grupos = new Map<string, SerieCarrera[]>();
  for (const s of seriesCarrera(sesion)) {
    const clave = claveCarrera(s);
    if (s.estado === 'hecha' && clave !== null) grupos.set(clave, [...(grupos.get(clave) ?? []), s]);
  }
  return [...grupos]
    .map(([clave, series]) => {
      const { distancia_m, clavos, vallas } = series[0]!;
      const colores = series.map(colorDe).filter((c) => c !== null);
      const tiempos = series.flatMap((s) => s.tiempo_cs ?? []);
      const media_cs = tiempos.length === 0 ? null : Math.round(tiempos.reduce((suma, cs) => suma + cs, 0) / tiempos.length);
      return { clave, distancia_m, clavos, vallas, series: series.length, sinTiempo: series.length - tiempos.length, media_cs, conObjetivo: colores.length, enObjetivo: colores.filter((c) => c === 'verde').length };
    })
    .sort((a, b) => (a.distancia_m ?? 0) - (b.distancia_m ?? 0) || Number(a.vallas !== null) - Number(b.vallas !== null));
}
