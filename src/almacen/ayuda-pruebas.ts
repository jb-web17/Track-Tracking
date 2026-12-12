// Solo para las pruebas del almacén: IndexedDB simulado en memoria y una base
// nueva por prueba, para que unas no ensucien a otras.
import 'fake-indexeddb/auto';
import { seriesDeSesion } from '../dominio/series';
import type { Datos } from '../dominio/tipos';
import { Almacen } from './bd';

export function abrirAlmacenDePrueba(): Promise<Almacen> {
  return Almacen.abrir(`prueba-${crypto.randomUUID()}`);
}

/** Los `id` de las series con `pr = true`, ordenados. */
export function idsPR(datos: Pick<Datos, 'sesiones'>): string[] {
  return datos.sesiones.flatMap((s) => seriesDeSesion(s).filter((c) => c.serie.pr).map((c) => c.serie.id)).sort();
}

/** Cada lista ordenada por `id`, que es como las devuelve IndexedDB. */
export function ordenadoPorId(datos: Datos): Datos {
  const por = <T extends { id: string }>(l: T[]) => [...l].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return {
    ...datos,
    ejercicios: por(datos.ejercicios),
    ciclos: por(datos.ciclos),
    semanas: por(datos.semanas),
    sesiones: por(datos.sesiones),
    referencias: por(datos.referencias),
    competiciones: por(datos.competiciones),
  };
}
