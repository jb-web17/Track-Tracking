// Solo para las pruebas: carga la copia de referencia pruebas/ejemplo_v1.json
// y la prueba corta pruebas/demo_corta.json (la única con una marca que viene
// de una serie: el test de sentadilla de 125 kg del 9-dic).
// Devuelve una copia nueva cada vez, para que una prueba no ensucie a otra.
import demo from '../../pruebas/demo_corta.json';
import ejemplo from '../../pruebas/ejemplo_v1.json';
import type { CopiaSeguridad, Datos } from './tipos';

export function cargarEjemplo(): CopiaSeguridad {
  return structuredClone(ejemplo) as unknown as CopiaSeguridad;
}

/** Los datos del ejemplo, sin la cabecera de la copia. */
export function datosDelEjemplo(): Datos {
  const { formato: _f, version_esquema: _v, exportado_en: _e, ...datos } = cargarEjemplo();
  return datos;
}

/** El archivo tal cual, como texto, para probar la lectura de copias. */
export function textoEjemplo(): string {
  return JSON.stringify(ejemplo);
}

/** Los datos de la prueba corta (demo_corta.json), sin la cabecera de la copia. */
export function datosDeDemo(): Datos {
  const { formato: _f, version_esquema: _v, exportado_en: _e, ...datos } = structuredClone(demo) as unknown as CopiaSeguridad;
  return datos;
}
