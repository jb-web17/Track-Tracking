// Lo que la pantalla de Saltos horizontales hace con el entreno, sin interfaz:
// añadir intentos, con qué apoyos y calzado, y el resumen de cada combinación.
// Apuntar la distancia, los nulos y el color (5.3) están en distancias.ts, con
// lo de lanzamientos. Las funciones que cambian el entreno devuelven uno nuevo
// o, si no hay nada que cambiar, el mismo.
import { INTENTOS_DE_PARTIDA, intentosConDistancia, LIMITE_INTENTOS, resumenPorClave, type ResumenDistancias } from './distancias';
import { MAX_APOYOS } from './ejercicios';
import { anterioresA } from './pr';
import { claveHoriz } from './series';
import type { EjercicioHoriz, SerieHoriz, Sesion, TipoEjercicio } from './tipos';

/** Lo que distingue las marcas de un mismo ejercicio (7). */
export type ComoSeSalta = Pick<SerieHoriz, 'apoyos' | 'clavos'>;

/** − y + en los apoyos: de 1 a 60; en multisaltos son saltos, y hacen falta 2. */
export const moverApoyos = (apoyos: number, pasos: number, tipo: TipoEjercicio): number =>
  Math.min(MAX_APOYOS, Math.max(tipo === 'multisaltos' ? 2 : 1, apoyos + pasos));

const horiz = intentosConDistancia('horiz');

export const ejerciciosHoriz = horiz.ejercicios;
export const buscarIntento = horiz.buscar;
export const quitarSalto = horiz.quitarEjercicio;
export const cambiarDescansoSalto = horiz.cambiarDescanso;
export const siguienteSinIntentos = horiz.siguienteVacio;
export const comentarIntento = horiz.comentar;
export const eliminarIntento = horiz.eliminar;
export const aplicarADetras = horiz.aplicarADetras;
export const pendientesDetrasDeIntento = horiz.pendientesDetras;
export const siguienteIntento = horiz.siguiente;
export const ultimoObjetivoSalto = horiz.ultimoObjetivo;
export const apuntarDistancia = horiz.apuntar;
export const dejarIntento = horiz.dejar;
export const alternarTestSalto = horiz.alternarTest;

export const cambiarComoSeSalta = (sesion: Sesion, serieId: string, cambio: Partial<ComoSeSalta>): Sesion => horiz.cambiarSerie(sesion, serieId, (s) => ({ ...s, ...cambio }));

/** Pone el objetivo del ejercicio, o lo quita con `null`. */
export const ponerObjetivoSalto = (sesion: Sesion, indice: number, objetivo_cm: number | null): Sesion =>
  horiz.cambiarEjercicio(sesion, indice, (e) => ({ ...e, objetivo_cm }));

// ---------- Añadir intentos ----------

/** Inserta un intento pendiente por cada `id`, a partir de la posición `en`. */
export function insertarIntentos(sesion: Sesion, indice: number, en: number, { apoyos, clavos }: ComoSeSalta, ids: readonly string[]): Sesion {
  const nuevos = ids.map((id): SerieHoriz => ({ id, estado: 'pendiente', es_test: false, nota: null, pr: false, apoyos, distancia_cm: null, clavos }));
  return horiz.insertar(sesion, indice, en, nuevos);
}

/**
 * Con qué se abre «Añadir intentos»: uno más como el último o, en un ejercicio
 * vacío, tres con los apoyos del catálogo y el calzado de la última vez que se
 * hizo. Si nunca se ha hecho, sin clavos.
 */
export function partidaDeIntentos(sesiones: readonly Sesion[], sesion: Sesion, indice: number, apoyos_defecto: number): ComoSeSalta & { intentos: number } {
  const ejercicio = ejerciciosHoriz(sesion)[indice];
  const ultimo = ejercicio?.series.at(-1);
  if (ultimo) return { intentos: LIMITE_INTENTOS.min, apoyos: ultimo.apoyos, clavos: ultimo.clavos };
  const suyos = (s: Sesion) => ejerciciosHoriz(s).flatMap((e) => (e.ejercicio_id === ejercicio?.ejercicio_id ? e.series : []));
  const anterior = [sesion, ...anterioresA(sesiones, sesion)].map((s) => suyos(s).at(-1)).find((x) => x !== undefined);
  return { intentos: INTENTOS_DE_PARTIDA, apoyos: apoyos_defecto, clavos: anterior?.clavos ?? false };
}

// ---------- Cálculos (8) ----------

export type ResumenSaltos = ComoSeSalta & Omit<ResumenDistancias<SerieHoriz>, 'primero'>;

/** Una línea por cada combinación de apoyos y calzado. */
export const resumenSaltos = (ejercicio: EjercicioHoriz): ResumenSaltos[] =>
  resumenPorClave(ejercicio.series, (s) => claveHoriz(ejercicio.ejercicio_id, s)).map(({ primero: { apoyos, clavos }, ...r }) => ({ ...r, apoyos, clavos }));
