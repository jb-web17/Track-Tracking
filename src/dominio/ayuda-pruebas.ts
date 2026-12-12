// Solo para las pruebas: carga la copia de referencia pruebas/ejemplo_v1.json.
// Devuelve una copia nueva cada vez, para que una prueba no ensucie a otra.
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
