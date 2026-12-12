// Solo para las pruebas: carga la copia de referencia pruebas/ejemplo_v1.json.
// Devuelve una copia nueva cada vez, para que una prueba no ensucie a otra.
import ejemplo from '../../pruebas/ejemplo_v1.json';
import type { CopiaSeguridad } from './tipos';

export function cargarEjemplo(): CopiaSeguridad {
  return structuredClone(ejemplo) as unknown as CopiaSeguridad;
}

/** El archivo tal cual, como texto, para probar la lectura de copias. */
export function textoEjemplo(): string {
  return JSON.stringify(ejemplo);
}
