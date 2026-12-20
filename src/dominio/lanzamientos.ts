// Lo que la pantalla de Lanzamientos hace con el entreno, sin interfaz: añadir
// lanzamientos, con qué peso y gesto, el objetivo de un peso (5.5) y la lista de
// pesos de cada ejercicio (4.2). Apuntar la distancia es como en saltos
// horizontales (distancias.ts).
import { INTENTOS_DE_PARTIDA, intentosConDistancia, LIMITE_INTENTOS, resumenPorClave, type ResumenDistancias } from './distancias';
import { pesoMasCercano } from './ejercicios';
import type { ObjetivoAnterior } from './intentos';
import { anterioresA } from './pr';
import { claveLanz } from './series';
import type { Ejercicio, EjercicioLanz, SerieLanz, Sesion } from './tipos';

/** Lo que distingue las marcas de un mismo ejercicio (7). */
export type ComoSeLanza = Pick<SerieLanz, 'peso_g' | 'gesto'>;

const lanz = intentosConDistancia('lanz');

export const ejerciciosLanz = lanz.ejercicios;
export const buscarLanzamiento = lanz.buscar;
export const quitarEjercicioLanz = lanz.quitarEjercicio;
export const cambiarDescansoLanz = lanz.cambiarDescanso;
export const siguienteSinLanzamientos = lanz.siguienteVacio;
export const comentarLanzamiento = lanz.comentar;
export const eliminarLanzamiento = lanz.eliminar;
export const aplicarADetrasLanz = lanz.aplicarADetras;
export const pendientesDetrasDeLanz = lanz.pendientesDetras;
export const siguienteLanzamiento = lanz.siguiente;
export const apuntarLanzamiento = lanz.apuntar;
export const dejarLanzamiento = lanz.dejar;
export const alternarTestLanz = lanz.alternarTest;

export const cambiarComoSeLanza = (sesion: Sesion, serieId: string, cambio: Partial<ComoSeLanza>): Sesion => lanz.cambiarSerie(sesion, serieId, (s) => ({ ...s, ...cambio }));

// ---------- Añadir lanzamientos ----------

/** Inserta un lanzamiento pendiente por cada `id`, a partir de la posición `en`. */
export function insertarLanzamientos(sesion: Sesion, indice: number, en: number, { peso_g, gesto }: ComoSeLanza, ids: readonly string[]): Sesion {
  const nuevos = ids.map((id): SerieLanz => ({ id, estado: 'pendiente', es_test: false, nota: null, pr: false, peso_g, gesto, distancia_cm: null }));
  return lanz.insertar(sesion, indice, en, nuevos);
}

/**
 * Con qué se abre «Añadir intentos»: uno más como el último o, en un ejercicio
 * vacío, tres con el peso y el gesto con los que se empezó la última vez. Si
 * nunca se ha hecho, con los del catálogo.
 */
export function partidaDeLanzamientos(
  sesiones: readonly Sesion[],
  sesion: Sesion,
  indice: number,
  catalogo: Pick<Ejercicio, 'pesos_g' | 'peso_defecto_g' | 'gesto_defecto'>,
): ComoSeLanza & { intentos: number } {
  const ejercicio = ejerciciosLanz(sesion)[indice];
  const ultimo = ejercicio?.series.at(-1);
  if (ultimo) return { intentos: LIMITE_INTENTOS.min, peso_g: ultimo.peso_g, gesto: ultimo.gesto };
  const primeroDe = (s: Sesion) =>
    ejerciciosLanz(s)
      .findLast((e) => e.ejercicio_id === ejercicio?.ejercicio_id && e.series.some(lanzado))
      ?.series.find(lanzado);
  const anterior = [sesion, ...anterioresA(sesiones, sesion)].map(primeroDe).find((x) => x !== undefined);
  return {
    intentos: INTENTOS_DE_PARTIDA,
    peso_g: anterior?.peso_g ?? catalogo.peso_defecto_g ?? catalogo.pesos_g?.[0] ?? null,
    gesto: anterior?.gesto ?? catalogo.gesto_defecto ?? 'completo',
  };
}

const lanzado = (s: SerieLanz): boolean => s.estado === 'hecha' || s.estado === 'nulo';

// ---------- El objetivo, que es de un peso (5.5) ----------

/** Pone el objetivo del ejercicio para un peso, o lo quita con `null`. */
export const ponerObjetivoLanz = (sesion: Sesion, indice: number, objetivo_cm: number | null, peso_g: number | null): Sesion =>
  lanz.cambiarEjercicio(sesion, indice, (e) => ({ ...e, objetivo_cm, objetivo_peso_g: objetivo_cm === null ? null : peso_g }));

/** El objetivo de un lanzamiento: el del ejercicio, si es de su mismo peso. Con otro peso no se compara. */
export const objetivoDeLanz = ({ objetivo_cm, objetivo_peso_g }: EjercicioLanz, { peso_g }: Pick<SerieLanz, 'peso_g'>): number | null =>
  objetivo_peso_g !== null && objetivo_peso_g === peso_g ? objetivo_cm : null;

/** «Último»: el objetivo que se le puso a ese ejercicio con ese peso la última vez. */
export const ultimoObjetivoLanz = (sesiones: readonly Sesion[], sesion: Sesion, ejercicioId: string, peso_g: number | null): ObjetivoAnterior | null =>
  lanz.ultimoObjetivo(sesiones, sesion, ejercicioId, (e) => e.objetivo_peso_g === peso_g);

// ---------- Los pesos que ofrece un ejercicio (4.2) ----------

/** Añade un peso a la lista del ejercicio, en orden. Si ya está, no cambia nada. */
export function ofrecerPeso(ejercicio: Ejercicio, peso_g: number): Ejercicio {
  const pesos = ejercicio.pesos_g ?? [];
  return pesos.includes(peso_g) ? ejercicio : { ...ejercicio, pesos_g: [...pesos, peso_g].sort((a, b) => a - b) };
}

/** Quita un peso de la lista; el último no, porque un lanzamiento tiene al menos uno. Si era el de partida, pasa a serlo el más cercano. */
export function dejarDeOfrecerPeso(ejercicio: Ejercicio, peso_g: number): Ejercicio {
  const pesos = ejercicio.pesos_g ?? [];
  const quedan = pesos.filter((p) => p !== peso_g);
  if (quedan.length === 0 || quedan.length === pesos.length) return ejercicio;
  return { ...ejercicio, pesos_g: quedan, ...(ejercicio.peso_defecto_g === peso_g ? { peso_defecto_g: pesoMasCercano(quedan, peso_g) } : {}) };
}

// ---------- Cálculos (8) ----------

export type ResumenLanz = ComoSeLanza & Omit<ResumenDistancias<SerieLanz>, 'primero'>;

/** Una línea por cada combinación de peso y gesto. */
export const resumenLanz = (ejercicio: EjercicioLanz): ResumenLanz[] =>
  resumenPorClave(ejercicio.series, (s) => claveLanz(ejercicio.ejercicio_id, s)).map(({ primero: { peso_g, gesto }, ...r }) => ({ ...r, peso_g, gesto }));
