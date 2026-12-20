// Lo común a los intentos que se miden por distancia, saltos horizontales y
// lanzamientos: apuntarla, los nulos, el color frente al objetivo y el resumen.
// Lo que distingue a unos intentos de otros está en el archivo de cada sección.
import { intentosDe } from './intentos';
import type { SerieHoriz, SerieLanz, Sesion } from './tipos';

type SerieConDistancia = SerieHoriz | SerieLanz;

/** Cuántos intentos se añaden de una vez. */
export const LIMITE_INTENTOS = { min: 1, max: 12 } as const;
/** Los que propone un ejercicio recién añadido. */
export const INTENTOS_DE_PARTIDA = 3;
/** Hasta cuánto por debajo del objetivo es ámbar, en % (5.3). */
const MARGEN_AMBAR = 3;

export const moverIntentos = (n: number, pasos: number): number => Math.min(LIMITE_INTENTOS.max, Math.max(LIMITE_INTENTOS.min, n + pasos));

/** Un test es un intento válido: un nulo no tiene marca que guardar (4.4). */
export const puedeSerTestDistancia = (s: SerieConDistancia): boolean => s.estado === 'hecha' && (s.distancia_cm ?? 0) > 0;

/** Las operaciones de `intentosDe` y, además, las de la distancia. */
export function intentosConDistancia<T extends 'horiz' | 'lanz'>(tipo: T) {
  const ops = intentosDe(tipo);
  return {
    ...ops,

    /** Apunta o corrige la distancia: el intento pasa a `hecha`, también si era nulo. Una de 0 no hace nada. */
    apuntar: (sesion: Sesion, serieId: string, distancia_cm: number): Sesion =>
      distancia_cm <= 0 ? sesion : ops.cambiarSerie(sesion, serieId, (s) => ({ ...s, estado: 'hecha', distancia_cm })),

    /** Los demás estados: el intento se queda sin distancia y deja de ser test. Con qué se hizo y el comentario se quedan. */
    dejar: (sesion: Sesion, serieId: string, estado: Exclude<SerieConDistancia['estado'], 'hecha'>): Sesion =>
      ops.cambiarSerie(sesion, serieId, (s) => ({ ...s, estado, distancia_cm: null, es_test: false })),

    alternarTest: (sesion: Sesion, serieId: string): Sesion =>
      ops.cambiarSerie(sesion, serieId, (s) => (s.es_test || puedeSerTestDistancia(s) ? { ...s, es_test: !s.es_test } : s)),
  };
}

export type ColorDeDistancia = 'verde' | 'ambar' | 'rojo';

/**
 * El color de un intento frente al objetivo: verde si llega o se pasa, ámbar
 * hasta un 3 % por debajo y rojo más abajo. `null` sin objetivo, sin distancia
 * o si es un test.
 */
export function colorDeDistancia({ estado, distancia_cm, es_test }: SerieConDistancia, objetivo_cm: number | null): ColorDeDistancia | null {
  if (estado !== 'hecha' || distancia_cm === null || objetivo_cm === null || es_test) return null;
  const falta = objetivo_cm - distancia_cm;
  if (falta <= 0) return 'verde';
  return falta * 100 <= MARGEN_AMBAR * objetivo_cm ? 'ambar' : 'rojo';
}

export interface ResumenDistancias<S> {
  clave: string;
  /** El primer intento con esa clave: dice con qué se hicieron todos. */
  primero: S;
  /** `null` si todos son nulos. */
  mejor_cm: number | null;
  media_cm: number | null;
  validos: number;
  nulos: number;
}

/** Una línea por cada clave, en el orden en que se hicieron: solo se comparan entre sí (7). */
export function resumenPorClave<S extends SerieConDistancia>(series: readonly S[], claveDe: (s: S) => string | null): ResumenDistancias<S>[] {
  const grupos = new Map<string, S[]>();
  for (const s of series) {
    const clave = claveDe(s);
    if (clave === null || (s.estado !== 'hecha' && s.estado !== 'nulo')) continue;
    grupos.set(clave, [...(grupos.get(clave) ?? []), s]);
  }
  return [...grupos].map(([clave, suyas]) => {
    const marcas = suyas.flatMap((s) => (s.estado === 'hecha' && s.distancia_cm !== null ? [s.distancia_cm] : []));
    const hay = marcas.length > 0;
    return {
      clave,
      primero: suyas[0]!,
      mejor_cm: hay ? Math.max(...marcas) : null,
      media_cm: hay ? Math.round(marcas.reduce((a, b) => a + b, 0) / marcas.length) : null,
      validos: marcas.length,
      nulos: suyas.length - marcas.length,
    };
  });
}
