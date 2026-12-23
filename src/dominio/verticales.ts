// Lo que la pantalla de Saltos verticales hace con el entreno, sin interfaz:
// empezar un ejercicio a una altura, apuntar el resultado de cada intento, qué
// altura toca después (5.4) y los cálculos que enseña (8).
//
// El intento que toca no se guarda hasta que se toca: `conPropuesto` lo calcula
// con lo ya saltado. Así, al corregir un resultado cambia solo, y al terminar
// no quedan intentos que nadie pensaba hacer.
import { normalizarNombre } from './catalogo';
import { MAX_APOYOS } from './ejercicios';
import { intentosDe } from './intentos';
import { anterioresA } from './pr';
import type { Ejercicio, EjercicioVert, Fecha, SerieVert, Sesion } from './tipos';

const vert = intentosDe('vert');

export const ejerciciosVert = vert.ejercicios;
export const buscarIntentoVert = vert.buscar;
export const quitarVertical = vert.quitarEjercicio;
export const cambiarDescansoVert = vert.cambiarDescanso;
export const siguienteSinEmpezar = vert.siguienteVacio;
export const comentarIntentoVert = vert.comentar;
export const eliminarIntentoVert = vert.eliminar;
export const aplicarADetrasVert = vert.aplicarADetras;
export const pendientesDetrasDeVert = vert.pendientesDetras;
export const siguienteIntentoVert = vert.siguiente;
export const ultimoObjetivoVert = vert.ultimoObjetivo;

/** Lo que puede subir el listón cada vez. */
export const PASOS_CM = [2, 3, 5, 10] as const;
export const LIMITE_ALTURA = { min: 30, max: 999 } as const;
/** Con estos fallos seguidos en la misma altura, se acaba el ejercicio. */
const FALLOS_SEGUIDOS = 3;

/** Con qué se salta un intento; la pértiga y el agarre, solo en pértiga. */
export type ComoSeSaltaVert = Pick<SerieVert, 'apoyos' | 'clavos' | 'pertiga' | 'agarre'>;

/** Cómo se empieza un ejercicio: la altura del primer intento, lo que sube el listón y con qué se salta. */
export interface PartidaVert extends ComoSeSaltaVert {
  altura_cm: number;
  paso_cm: number;
}

/** La que propone la app, y el día del que sale: `null` si es la del catálogo. */
export interface PartidaPropuesta extends PartidaVert {
  fecha: Fecha | null;
}

const entre = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export const moverAltura = (altura_cm: number, cm: number): number => entre(altura_cm + cm, LIMITE_ALTURA.min, LIMITE_ALTURA.max);
export const moverApoyosVert = (apoyos: number, pasos: number): number => entre(apoyos + pasos, 1, MAX_APOYOS);

/** Lo que se escribe en el campo de una pértiga nueva. */
export const MAX_PERTIGA = 40;

/**
 * Apunta una pértiga en la lista del usuario y dice cuál queda elegida. Si ya hay
 * una casi igual, es esa: no se repite. `null` si no se ha escrito nada.
 */
export function anadirPertiga(pertigas: readonly string[], texto: string): { pertigas: string[]; pertiga: string } | null {
  const nueva = texto.trim().slice(0, MAX_PERTIGA);
  if (normalizarNombre(nueva) === '') return null;
  const igual = pertigas.find((x) => normalizarNombre(x) === normalizarNombre(nueva));
  return igual === undefined ? { pertigas: [...pertigas, nueva], pertiga: nueva } : { pertigas: [...pertigas], pertiga: igual };
}

/** El agarre, en puños y de medio en medio (decisión 18). */
const AGARRE = { paso: 0.5, partida: 14, max: 60 } as const;

/** − y + en el agarre. Sin ninguno apuntado, la primera pulsación pone uno de partida. */
export const moverAgarre = (agarre: number | null, pasos: number): number =>
  agarre === null ? AGARRE.partida : entre(agarre + pasos * AGARRE.paso, AGARRE.paso, AGARRE.max);

// ---------- Ejercicios ----------

/** Pone el objetivo del ejercicio, o lo quita con `null`. */
export const ponerObjetivoVert = (sesion: Sesion, indice: number, objetivo_cm: number | null): Sesion =>
  vert.cambiarEjercicio(sesion, indice, (e) => ({ ...e, objetivo_cm }));

/** Cambia lo que sube el listón a partir de ahora. Lo ya saltado no cambia. */
export const ponerPaso = (sesion: Sesion, indice: number, paso_cm: number): Sesion => vert.cambiarEjercicio(sesion, indice, (e) => ({ ...e, paso_cm }));

const pendiente = (id: string, altura_cm: number, { apoyos, clavos, pertiga, agarre }: ComoSeSaltaVert): SerieVert => ({
  id, estado: 'pendiente', es_test: false, nota: null, pr: false, altura_cm, apoyos, clavos, pertiga, agarre,
});

/** «Empezar»: el primer intento de un ejercicio y lo que subirá el listón. */
export function empezarVertical(sesion: Sesion, indice: number, partida: PartidaVert, id: string): Sesion {
  return vert.insertar(ponerPaso(sesion, indice, partida.paso_cm), indice, 0, [pendiente(id, partida.altura_cm, partida)]);
}

/** Un intento que se saltó o se pasó. Los pendientes y los no realizados no dicen nada. */
const resuelto = (s: SerieVert): boolean => s.estado === 'salvado' || s.estado === 'fallo' || s.estado === 'pasado';

/**
 * Con qué se propone empezar: los apoyos de la última vez y la altura en la que
 * se empezó la última vez ese ejercicio **con esos apoyos**, con su escalón, su
 * calzado, su pértiga y su agarre. La carrera cambia la altura, así que con
 * otros apoyos (`pedidos`) no vale. Si nunca se ha hecho así, lo del catálogo, y
 * solo el calzado de la última vez.
 */
export function partidaVert(
  sesiones: readonly Sesion[],
  sesion: Sesion,
  ejercicioId: string,
  catalogo: Pick<Ejercicio, 'apoyos_defecto' | 'altura_inicial_cm' | 'paso_cm'>,
  pedidos?: number,
): PartidaPropuesta {
  const veces = [sesion, ...anterioresA(sesiones, sesion)].flatMap((s) =>
    ejerciciosVert(s)
      .filter((e) => e.ejercicio_id === ejercicioId)
      .reverse()
      .map((e) => ({ fecha: s.fecha, paso_cm: e.paso_cm, hechos: e.series.filter(resuelto) })),
  );
  const ultimos = veces.find((v) => v.hechos.length > 0)?.hechos;
  const apoyos = pedidos ?? ultimos?.[0]?.apoyos ?? catalogo.apoyos_defecto ?? 1;
  for (const { fecha, paso_cm, hechos } of veces) {
    const primero = hechos.find((s) => s.apoyos === apoyos && s.altura_cm !== null);
    if (primero) return { altura_cm: primero.altura_cm!, paso_cm, apoyos, clavos: primero.clavos, pertiga: primero.pertiga, agarre: primero.agarre, fecha };
  }
  return { altura_cm: catalogo.altura_inicial_cm ?? 150, paso_cm: catalogo.paso_cm ?? 5, apoyos, clavos: ultimos?.at(-1)?.clavos ?? true, pertiga: null, agarre: null, fecha: null };
}

// ---------- El intento siguiente (5.4) ----------

/** La altura en la que se acabó el ejercicio por tres fallos seguidos, o `null`. */
export function finDeAlturas({ series }: EjercicioVert): number | null {
  const ultimos = series.filter(resuelto).slice(-FALLOS_SEGUIDOS);
  const altura = ultimos[0]?.altura_cm ?? null;
  return ultimos.length === FALLOS_SEGUIDOS && ultimos.every((s) => s.estado === 'fallo' && s.altura_cm === altura) ? altura : null;
}

/**
 * El intento que toca: tras salvar o pasar, el listón sube; tras un fallo, se
 * repite la altura. `null` si ya hay uno por hacer, si el último no se realizó,
 * si se acabó el ejercicio o si aún no ha empezado.
 */
function intentoQueToca(ejercicio: EjercicioVert, id: string): SerieVert | null {
  const { series, paso_cm } = ejercicio;
  const ultimo = series.at(-1);
  if (!ultimo || !resuelto(ultimo) || ultimo.altura_cm === null || series.some((s) => s.estado === 'pendiente')) return null;
  if (finDeAlturas(ejercicio) !== null) return null;
  return pendiente(id, ultimo.estado === 'fallo' ? ultimo.altura_cm : moverAltura(ultimo.altura_cm, paso_cm), ultimo);
}

/** El `id` que llevará el intento que va detrás de otro: siempre el mismo, para que sea el suyo cuando se guarde. */
type IdTras = (ultimoId: string) => string;

/**
 * El entreno con el intento que toca, como uno más por hacer, al final del
 * ejercicio que está en marcha: el último en el que se ha saltado. Es solo para
 * enseñarlo: se guarda con `guardarPropuesto`.
 */
export function conPropuesto(sesion: Sesion, idTras: IdTras): Sesion {
  const ejercicios = ejerciciosVert(sesion);
  const enMarcha = ejercicios.findLastIndex((e) => e.series.some(resuelto));
  const propuesto = ejercicios[enMarcha] && intentoQueToca(ejercicios[enMarcha], idTras(ejercicios[enMarcha].series.at(-1)!.id));
  return propuesto ? vert.insertar(sesion, enMarcha, ejercicios[enMarcha]!.series.length, [propuesto]) : sesion;
}

/** Guarda el intento propuesto, si es ese: desde aquí es uno más. Cualquier otro ya está guardado. */
export function guardarPropuesto(sesion: Sesion, serieId: string, idTras: IdTras): Sesion {
  const con = conPropuesto(sesion, idTras);
  return !vert.buscar(sesion, serieId) && vert.buscar(con, serieId) ? con : sesion;
}

/** «+ Intento»: el que toca o, si no toca ninguno, otro a la altura del último. */
export function anadirIntentoVert(sesion: Sesion, indice: number, id: string): Sesion {
  const e = ejerciciosVert(sesion)[indice];
  const ultimo = e?.series.at(-1);
  return e && ultimo ? vert.insertar(sesion, indice, e.series.length, [intentoQueToca(e, id) ?? pendiente(id, ultimo.altura_cm ?? LIMITE_ALTURA.min, ultimo)]) : sesion;
}

/** «+ Insertar intento debajo»: uno igual, por hacer, a la misma altura. */
export function insertarDebajo(sesion: Sesion, serieId: string, id: string): Sesion {
  return vert.cambiarSeries(sesion, serieId, (series, i) => [...series.slice(0, i + 1), pendiente(id, series[i]!.altura_cm ?? LIMITE_ALTURA.min, series[i]!), ...series.slice(i + 1)]);
}

// ---------- Los intentos ----------

export type Resultado = 'salvado' | 'fallo' | 'pasado';

/** O, X o –. Pulsar el que ya tiene lo deja por hacer. Solo una altura salvada puede seguir siendo test. */
export function marcarResultado(sesion: Sesion, serieId: string, resultado: Resultado): Sesion {
  return vert.cambiarSerie(sesion, serieId, (s) => {
    const estado = s.estado === resultado ? 'pendiente' : resultado;
    return { ...s, estado, es_test: s.es_test && estado === 'salvado' };
  });
}

/** Deja el intento por hacer o no realizado. La altura se queda: es la del listón, no una marca. */
export const dejarIntentoVert = (sesion: Sesion, serieId: string, estado: 'pendiente' | 'no_realizada'): Sesion =>
  vert.cambiarSerie(sesion, serieId, (s) => ({ ...s, estado, es_test: false }));

/** Cambia la altura del listón de un intento, hecho o por hacer. Fuera de los límites no hace nada. */
export const cambiarAltura = (sesion: Sesion, serieId: string, altura_cm: number): Sesion =>
  altura_cm === moverAltura(altura_cm, 0) ? vert.cambiarSerie(sesion, serieId, (s) => ({ ...s, altura_cm })) : sesion;

export const cambiarComoSeSaltaVert = (sesion: Sesion, serieId: string, cambio: Partial<ComoSeSaltaVert>): Sesion =>
  vert.cambiarSerie(sesion, serieId, (s) => ({ ...s, ...cambio }));

/** Un test es una altura salvada (4.4). */
export const puedeSerTestVert = (s: SerieVert): boolean => s.estado === 'salvado' && (s.altura_cm ?? 0) > 0;

export const alternarTestVert = (sesion: Sesion, serieId: string): Sesion =>
  vert.cambiarSerie(sesion, serieId, (s) => (s.es_test || puedeSerTestVert(s) ? { ...s, es_test: !s.es_test } : s));

// ---------- Cálculos (8) ----------

/** Los resultados seguidos a una misma altura, en orden: «1,80 XO» son un fallo y un salvado. */
export interface GrupoAltura {
  altura_cm: number;
  resultados: Resultado[];
}

/** El entreno como se apunta en una competición. Los pendientes y los no realizados no salen. */
export function notacion({ series }: EjercicioVert): GrupoAltura[] {
  const grupos: GrupoAltura[] = [];
  for (const s of series) {
    if (!resuelto(s) || s.altura_cm === null) continue;
    const ultimo = grupos.at(-1);
    if (ultimo?.altura_cm === s.altura_cm) ultimo.resultados.push(s.estado as Resultado);
    else grupos.push({ altura_cm: s.altura_cm, resultados: [s.estado as Resultado] });
  }
  return grupos;
}

/** Lo que separa las marcas de un mismo ejercicio (7): los apoyos y el calzado. */
export type CarreraVert = Pick<SerieVert, 'apoyos' | 'clavos'>;

const mismaCarrera = (a: CarreraVert, b: CarreraVert): boolean => a.apoyos === b.apoyos && a.clavos === b.clavos;

export interface ResumenVert extends CarreraVert {
  /** La más alta salvada; `null` si no se salvó ninguna. */
  mejor_cm: number | null;
  salvados: number;
  fallos: number;
}

/** Una línea por cada combinación de apoyos y calzado, en el orden en que se saltó. Las alturas pasadas no son intentos (6). */
export function resumenVert(series: readonly SerieVert[]): ResumenVert[] {
  const lineas: ResumenVert[] = [];
  for (const s of series) {
    if (s.estado !== 'salvado' && s.estado !== 'fallo') continue;
    let linea = lineas.find((l) => mismaCarrera(l, s));
    if (!linea) lineas.push((linea = { apoyos: s.apoyos, clavos: s.clavos, mejor_cm: null, salvados: 0, fallos: 0 }));
    if (s.estado === 'fallo') linea.fallos++;
    else {
      linea.salvados++;
      linea.mejor_cm = Math.max(linea.mejor_cm ?? 0, s.altura_cm ?? 0);
    }
  }
  return lineas;
}

export interface AciertoPorAltura {
  altura_cm: number;
  salvados: number;
  /** Salvados y fallos: las alturas pasadas no son intentos (6). */
  intentos: number;
}

/** Cuántas veces se ha salvado cada altura, de la más baja a la más alta. */
export function aciertosPorAltura(series: readonly SerieVert[]): AciertoPorAltura[] {
  const porAltura = new Map<number, AciertoPorAltura>();
  for (const { estado, altura_cm } of series) {
    if ((estado !== 'salvado' && estado !== 'fallo') || altura_cm === null) continue;
    const { salvados, intentos } = porAltura.get(altura_cm) ?? { salvados: 0, intentos: 0 };
    porAltura.set(altura_cm, { altura_cm, salvados: salvados + Number(estado === 'salvado'), intentos: intentos + 1 });
  }
  return [...porAltura.values()].sort((a, b) => a.altura_cm - b.altura_cm);
}

export interface MejorConPertiga {
  pertiga: string;
  altura_cm: number;
  /** El de ese salto. `null` si no se apuntó. */
  agarre: number | null;
}

/**
 * La mejor altura salvada con cada pértiga, de la más alta a la más baja. Las
 * series van de la más antigua a la más reciente: si una altura se repite,
 * cuenta la última vez. Los saltos sin pértiga apuntada no salen.
 */
export function mejorPorPertiga(series: readonly SerieVert[]): MejorConPertiga[] {
  const mejores = new Map<string, MejorConPertiga>();
  for (const { estado, altura_cm, pertiga, agarre } of series) {
    if (estado !== 'salvado' || altura_cm === null || pertiga === null) continue;
    const cual = normalizarNombre(pertiga); // casi igual escrita, es la misma (`anadirPertiga`)
    if (altura_cm >= (mejores.get(cual)?.altura_cm ?? 0)) mejores.set(cual, { pertiga, altura_cm, agarre });
  }
  return [...mejores.values()].sort((a, b) => b.altura_cm - a.altura_cm);
}

/**
 * Lo que se enseña de la semana anterior (9): la mejor altura y los intentos con
 * los apoyos y el calzado de hoy. Si aquel día no se saltó así, con los mismos
 * apoyos y el otro calzado o, si tampoco, lo primero que se hizo. `null` si no
 * hubo ningún intento.
 */
export function resumenAnteriorVert(series: readonly SerieVert[] | null, hoy: CarreraVert): ResumenVert | null {
  const lineas = resumenVert(series ?? []);
  return lineas.find((l) => mismaCarrera(l, hoy)) ?? lineas.find((l) => l.apoyos === hoy.apoyos) ?? lineas[0] ?? null;
}

/** Si ya se ha salvado una altura igual o mayor que el objetivo. */
export const objetivoCumplido = ({ objetivo_cm, series }: EjercicioVert): boolean =>
  objetivo_cm !== null && series.some((s) => s.estado === 'salvado' && (s.altura_cm ?? 0) >= objetivo_cm);
