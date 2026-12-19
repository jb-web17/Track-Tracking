// Migraciones entre versiones del esquema (sección 13). Cada una es una
// función pura que recibe la copia de la versión N y devuelve la de la N+1.
import { es } from '../textos/es';
import { normalizarNombre, principalDe } from './catalogo';
import { VERSION_ESQUEMA } from './tipos';

export type CopiaSinTipo = Record<string, unknown>;
export type Migracion = (copia: CopiaSinTipo) => CopiaSinTipo;

// ---------- Ayudas ----------
// La copia que se migra aún no se ha validado (eso se hace después, con las
// reglas de la versión nueva): puede faltar una lista o venir algo que no es un
// objeto. Las migraciones cambian lo que entienden y dejan el resto como está,
// para que la validación lo señale.

const esObjeto = (v: unknown): v is CopiaSinTipo => typeof v === 'object' && v !== null && !Array.isArray(v);
const objetosDe = (v: unknown): CopiaSinTipo[] => (Array.isArray(v) ? v.filter(esObjeto) : []);

/** Cambia cada objeto de una lista con `fn`. Lo que no es una lista, o no es un objeto, se queda igual. */
const cambiarCada = (v: unknown, fn: (o: CopiaSinTipo) => CopiaSinTipo): unknown => (Array.isArray(v) ? v.map((x) => (esObjeto(x) ? fn(x) : x)) : v);

// ---------- 1 → 2 (19 dic 2026) ----------

/** Descansos del anexo A que cambian. Solo se aplican si siguen con el valor de la v1: si no, los cambió el usuario. */
const DESCANSOS_V2: Readonly<Record<string, { antes: number; ahora: number }>> = {
  'pre:dominadas': { antes: 90, ahora: 120 },
  'pre:remo-sentado': { antes: 90, ahora: 120 },
  'pre:saltos-cajon': { antes: 60, ahora: 120 },
};

/**
 * Esquema v2 (contrato, 4.2 y 4.5):
 * - fuera `patron` y `zona`; `rm_de_id: null` en los de gimnasio que no son de transición;
 * - `rm_de_id` (su propio `ejercicio_id`) en cada ejercicio de gimnasio de las
 *   sesiones, también en el entreno en curso;
 * - familias de un solo nivel: una variante de una variante pasa a colgar del principal;
 * - cambios del anexo A: tres descansos y «Sentadilla» → «Sentadilla a 90°».
 *
 * No toca `actualizado_en`: migrar no es un cambio del usuario. Si lo tocara,
 * al fusionar, una copia vieja recién migrada ganaría a los datos de ahora.
 */
export const migrar_1_a_2: Migracion = (copia) => {
  const ejercicios = objetosDe(copia.ejercicios);
  const bases = new Map(ejercicios.map((e) => [e.id, e.base_id]));
  const baseDe = (id: string): string | null => {
    const base = bases.get(id);
    return typeof base === 'string' ? base : null;
  };
  // Dos ejercicios no pueden llamarse igual (4.2): si el usuario ya tiene uno con ese nombre, no se renombra.
  const nombreNuevo = 'Sentadilla a 90°';
  const libre = !ejercicios.some((e) => e.id !== 'pre:sentadilla' && typeof e.nombre === 'string' && normalizarNombre(e.nombre) === normalizarNombre(nombreNuevo));

  return {
    ...copia,
    ejercicios: cambiarCada(copia.ejercicios, (original) => {
      const { patron: _p, zona: _z, ...e } = original;
      if (e.tipo === 'gym' && e.rol !== 'transicion') e.rm_de_id = null;
      if (typeof e.base_id === 'string') {
        const principal = principalDe(e.base_id, baseDe);
        e.base_id = principal === e.id ? null : principal;
      }
      const descanso = DESCANSOS_V2[String(e.id)];
      if (descanso && e.descanso_s === descanso.antes) e.descanso_s = descanso.ahora;
      if (e.id === 'pre:sentadilla' && e.nombre === 'Sentadilla' && libre) e.nombre = nombreNuevo;
      return e;
    }),
    sesiones: cambiarCada(copia.sesiones, (s) => ({
      ...s,
      secciones: cambiarCada(s.secciones, (sec) =>
        sec.tipo === 'gym' ? { ...sec, ejercicios: cambiarCada(sec.ejercicios, (ej) => ({ ...ej, rm_de_id: ej.ejercicio_id })) } : sec,
      ),
    })),
  };
};

/**
 * `MIGRACIONES[N]` es `migrar_N_a_N+1`. Al subir `version_esquema` se añade aquí
 * la función, su prueba y un archivo de ejemplo de la versión nueva en `pruebas/`.
 */
export const MIGRACIONES: Readonly<Record<number, Migracion>> = { 1: migrar_1_a_2 };

export type ResultadoMigracion = { ok: true; copia: CopiaSinTipo; desde: number } | { ok: false; error: string };

/** Lleva una copia de su versión a `hasta`, paso a paso. No modifica la copia recibida. */
export function migrarCopia(
  copia: CopiaSinTipo,
  hasta: number = VERSION_ESQUEMA,
  migraciones: Readonly<Record<number, Migracion>> = MIGRACIONES,
): ResultadoMigracion {
  const desde = copia.version_esquema;
  if (!Number.isInteger(desde) || (desde as number) < 1) return { ok: false, error: es.importar.sinVersion };
  let version = desde as number;
  if (version > hasta) {
    return { ok: false, error: es.importar.versionMasNueva(version, hasta) };
  }
  let actual = structuredClone(copia);
  while (version < hasta) {
    const migrar = migraciones[version];
    if (!migrar) return { ok: false, error: es.importar.faltaMigracion(version) };
    actual = migrar(actual);
    version++;
    actual.version_esquema = version;
    const ajustes = actual.ajustes;
    if (typeof ajustes === 'object' && ajustes !== null) (ajustes as CopiaSinTipo).version_esquema = version;
  }
  return { ok: true, copia: actual, desde: desde as number };
}
