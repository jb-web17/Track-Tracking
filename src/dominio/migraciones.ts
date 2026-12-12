// Migraciones entre versiones del esquema (sección 13). Cada una es una
// función pura que recibe la copia de la versión N y devuelve la de la N+1.
import { VERSION_ESQUEMA } from './tipos';

export type CopiaSinTipo = Record<string, unknown>;
export type Migracion = (copia: CopiaSinTipo) => CopiaSinTipo;

/**
 * `MIGRACIONES[N]` es `migrar_N_a_N+1`. En la v1 no hay ninguna.
 * Al subir `version_esquema` se añade aquí la función, su prueba y un archivo
 * de ejemplo de la versión anterior en `pruebas/`.
 */
export const MIGRACIONES: Readonly<Record<number, Migracion>> = {};

export type ResultadoMigracion = { ok: true; copia: CopiaSinTipo; desde: number } | { ok: false; error: string };

/** Lleva una copia de su versión a `hasta`, paso a paso. No modifica la copia recibida. */
export function migrarCopia(
  copia: CopiaSinTipo,
  hasta: number = VERSION_ESQUEMA,
  migraciones: Readonly<Record<number, Migracion>> = MIGRACIONES,
): ResultadoMigracion {
  const desde = copia.version_esquema;
  if (!Number.isInteger(desde) || (desde as number) < 1) return { ok: false, error: 'La copia no dice de qué versión es (version_esquema).' };
  let version = desde as number;
  if (version > hasta) {
    return { ok: false, error: `La copia es de una versión más nueva de la app (esquema ${version}; esta app usa el ${hasta}). Actualiza la app para importarla.` };
  }
  let actual = structuredClone(copia);
  while (version < hasta) {
    const migrar = migraciones[version];
    if (!migrar) return { ok: false, error: `Falta la migración de la versión ${version} a la ${version + 1}.` };
    actual = migrar(actual);
    version++;
    actual.version_esquema = version;
    const ajustes = actual.ajustes;
    if (typeof ajustes === 'object' && ajustes !== null) (ajustes as CopiaSinTipo).version_esquema = version;
  }
  return { ok: true, copia: actual, desde: desde as number };
}
