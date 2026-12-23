// Solo para las pruebas: carga la copia de referencia pruebas/ejemplo_v1.json
// y la prueba corta pruebas/demo_corta.json (la única con una marca que viene
// de una serie: el test de sentadilla de 125 kg del 9-dic).
// Las dos son del esquema v1: se migran al cargarlas, como hace la app al importarlas.
// Devuelve una copia nueva cada vez, para que una prueba no ensucie a otra.
import demo from '../../pruebas/demo_corta.json';
import ejemplo from '../../pruebas/ejemplo_v1.json';
import { migrarCopia, type CopiaSinTipo } from './migraciones';
import { valorDeTest } from './referencias';
import { seriesDeSesion } from './series';
import type { CopiaSeguridad, Datos, EjercicioGym, MetodoRM, Referencia, SerieGym, Sesion } from './tipos';

function migrada(copia: unknown): CopiaSeguridad {
  const r = migrarCopia(copia as CopiaSinTipo); // no toca la original: trabaja sobre un clon
  if (!r.ok) throw new Error(r.error);
  return r.copia as unknown as CopiaSeguridad;
}

/** ejemplo_v1.json, ya en la versión de la app. */
export function cargarEjemplo(): CopiaSeguridad {
  return migrada(ejemplo);
}

/** ejemplo_v1.json sin migrar, para probar las migraciones. */
export function ejemploV1(): CopiaSinTipo {
  return structuredClone(ejemplo) as unknown as CopiaSinTipo;
}

/** Los datos del ejemplo, sin la cabecera de la copia. */
export function datosDelEjemplo(): Datos {
  const { formato: _f, version_esquema: _v, exportado_en: _e, ...datos } = cargarEjemplo();
  return datos;
}

/** El archivo tal cual (esquema v1), como texto, para probar la lectura de copias. */
export function textoEjemplo(): string {
  return JSON.stringify(ejemplo);
}

/** Marca como test una serie de gimnasio, su ejercicio y el día, sobre la misma sesión. Devuelve la serie. */
export function ponerTest(sesion: Sesion, serieId: string): SerieGym {
  sesion.es_dia_test = true;
  const ctx = seriesDeSesion(sesion).find((c) => c.serie.id === serieId)!;
  (ctx.ejercicio as EjercicioGym).es_test = true;
  ctx.serie.es_test = true;
  return ctx.serie as SerieGym;
}

/** La marca de un test como si se hubiera elegido ese RM desde el principio, sobre la misma marca. */
export function ponerMetodo(ref: Referencia, metodo: MetodoRM): Referencia {
  return Object.assign(ref, { metodo, valor: valorDeTest(ref.test_gym!, metodo)!, elecciones: [{ metodo, desde_ms: null }] });
}

/** Los datos de la prueba corta (demo_corta.json), sin la cabecera de la copia. */
export function datosDeDemo(): Datos {
  const { formato: _f, version_esquema: _v, exportado_en: _e, ...datos } = migrada(demo);
  return datos;
}
