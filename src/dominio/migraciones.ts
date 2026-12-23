// Migraciones entre versiones del esquema (sección 13). Cada una es una
// función pura que recibe la copia de la versión N y devuelve la de la N+1.
import { es } from '../textos/es';
import { baseDeFamilia, normalizarNombre } from './catalogo';
import { VERSION_ESQUEMA, type TipoGym } from './tipos';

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
  'pre:peso-muerto-rumano': { antes: 120, ahora: 180 },
  'pre:dominadas': { antes: 90, ahora: 120 },
  'pre:remo-sentado': { antes: 90, ahora: 120 },
  'pre:saltos-cajon': { antes: 60, ahora: 120 },
};

const TIPO_DE_ROL: Readonly<Record<string, TipoGym>> = { principal: 'carga', complementario: 'carga', transicion: 'transicion' };

/**
 * Esquema v2 (contrato, 4.2, 4.5 y 13):
 * - fuera `patron` y `zona`; `rol` pasa a `tipo_gym` (`carga` o `transicion`);
 * - `rm_propio` en los que llevan carga: `true` en las variantes del usuario,
 *   que hasta ahora calculaban sobre sí mismas; `false` en lo demás;
 * - el peso muerto rumano pasa a ser variante del peso muerto;
 * - `rm_de_id` (su propio `ejercicio_id`) en cada ejercicio de gimnasio de las
 *   sesiones, también en el entreno en curso;
 * - familias de un solo nivel: una variante de una variante pasa a colgar de la base;
 * - cambios del anexo A: cuatro descansos y «Sentadilla» → «Sentadilla a 90°»;
 * - fuera `ajustes.objetivos_distancia_cs`: el objetivo de carrera lo pone el usuario (5.2).
 *
 * No toca `actualizado_en`: migrar no es un cambio del usuario. Si lo tocara,
 * al fusionar, una copia vieja recién migrada ganaría a los datos de ahora.
 *
 * Vale también para el borrador de la v2 (`esBorradorDeV2`): ahí las sesiones ya
 * tienen su `rm_de_id`, que se conserva, y una variante cuyo `rm_de_id` era su
 * base sigue calculando sobre ella.
 */
export const migrar_1_a_2: Migracion = (copia) => {
  const ejercicios = objetosDe(copia.ejercicios);
  const suBase = (e: CopiaSinTipo) => (e.id === 'pre:peso-muerto-rumano' && e.base_id === null ? 'pre:peso-muerto' : e.base_id);
  const bases = new Map(ejercicios.map((e) => [e.id, suBase(e)]));
  const baseDe = (id: string): string | null => {
    const base = bases.get(id);
    return typeof base === 'string' ? base : null;
  };
  // Dos ejercicios no pueden llamarse igual (4.2): si el usuario ya tiene uno con ese nombre, no se renombra.
  const nombreNuevo = 'Sentadilla a 90°';
  const libre = !ejercicios.some((e) => e.id !== 'pre:sentadilla' && typeof e.nombre === 'string' && normalizarNombre(e.nombre) === normalizarNombre(nombreNuevo));

  const sinObjetivos = ({ objetivos_distancia_cs: _o, ...ajustes }: CopiaSinTipo) => ajustes;

  return {
    ...copia,
    ...(esObjeto(copia.ajustes) ? { ajustes: sinObjetivos(copia.ajustes) } : {}),
    ejercicios: cambiarCada(copia.ejercicios, (original) => {
      const { patron: _p, zona: _z, rol, rm_de_id, ...e } = original;
      e.base_id = suBase(e);
      if (e.tipo === 'gym' && !('tipo_gym' in e)) {
        e.tipo_gym = TIPO_DE_ROL[String(rol)] ?? rol; // un rol que no existe lo señalará la validación
        if (e.tipo_gym !== 'transicion') e.rm_propio = e.predefinido !== true && typeof e.base_id === 'string' && rm_de_id !== e.base_id;
      }
      if (typeof e.base_id === 'string') {
        const base = baseDeFamilia(e.base_id, baseDe);
        e.base_id = base === e.id ? null : base;
      }
      const descanso = DESCANSOS_V2[String(e.id)];
      if (descanso && e.descanso_s === descanso.antes) e.descanso_s = descanso.ahora;
      if (e.id === 'pre:sentadilla' && e.nombre === 'Sentadilla' && libre) e.nombre = nombreNuevo;
      return e;
    }),
    sesiones: cambiarCada(copia.sesiones, (s) => ({
      ...s,
      secciones: cambiarCada(s.secciones, (sec) =>
        sec.tipo === 'gym' ? { ...sec, ejercicios: cambiarCada(sec.ejercicios, (ej) => ({ ...ej, rm_de_id: ej.rm_de_id ?? ej.ejercicio_id })) } : sec,
      ),
    })),
  };
};

/**
 * Datos con un borrador del esquema 2, que nunca se publicó: aún llevan `rol` o
 * los objetivos por distancia. Solo los tiene un navegador de desarrollo que
 * abrió la app el 19 dic 2026.
 */
export function esBorradorDeV2(datos: { ejercicios?: unknown; ajustes?: unknown }): boolean {
  return objetosDe(datos.ejercicios).some((e) => 'rol' in e) || (esObjeto(datos.ajustes) && 'objetivos_distancia_cs' in datos.ajustes);
}

// ---------- 2 → 3 (20 dic 2026) ----------

/**
 * Esquema v3 (contrato, 5.2, 6 y 13): una serie de carrera puede estar `hecha`
 * con `tiempo_cs: null`, que es «hecha sin apuntar el tiempo». Antes, un `null`
 * solo podía ser una serie sin hacer. Los datos de la v2 ya valen tal cual: solo
 * sube la versión, para que una app anterior diga que hay que actualizarla en
 * vez de dar por mala la copia.
 */
export const migrar_2_a_3: Migracion = (copia) => copia;

// ---------- 3 → 4 (20 dic 2026) ----------

/**
 * Esquema v4 (contrato, 7 y 13): las marcas de saltos verticales se separan
 * también por apoyos. Su clave pasa de `ejercicio_id|clavos` a
 * `ejercicio_id|apoyos|clavos`. Los apoyos salen de la serie de la que viene la
 * marca; si se escribió a mano no los decía, y lleva los del ejercicio.
 *
 * Los `pr` guardados se calcularon con la clave anterior: quien migra los
 * recalcula después (`recalcularPR`), cuando los datos ya están validados.
 */
export const migrar_3_a_4: Migracion = (copia) => {
  const deSerie = new Map<unknown, unknown>();
  for (const sesion of objetosDe(copia.sesiones)) {
    for (const seccion of objetosDe(sesion.secciones)) {
      if (seccion.tipo !== 'vert') continue;
      for (const serie of objetosDe(seccion.ejercicios).flatMap((e) => objetosDe(e.series))) deSerie.set(serie.id, serie.apoyos);
    }
  }
  const deEjercicio = new Map(objetosDe(copia.ejercicios).map((e) => [e.id, e.apoyos_defecto]));
  return {
    ...copia,
    referencias: cambiarCada(copia.referencias, (r) => {
      if (r.seccion !== 'vert' || typeof r.clave !== 'string') return r;
      const [id, clavos, ...resto] = r.clave.split('|');
      const apoyos = deSerie.get(r.serie_id) ?? deEjercicio.get(id);
      // Una clave con otra forma, o sin apoyos de donde sacarlos, la señalará la validación.
      return clavos === undefined || resto.length > 0 || !Number.isInteger(apoyos) ? r : { ...r, clave: `${id}|${apoyos}|${clavos}` };
    }),
  };
};

// ---------- 4 → 5 (20 dic 2026) ----------

/** Los pesos oficiales que le faltaban al catálogo de la v4. Fijos: el catálogo puede cambiar después. */
const PESOS_OFICIALES_V5: Readonly<Record<string, readonly number[]>> = {
  'pre:lanz-peso': [2000, 3000],
  'pre:disco': [600, 750, 800],
  'pre:martillo': [2000, 3000],
  'pre:jabalina': [300, 400, 500],
};

/**
 * Esquema v5 (contrato, 13 y anexo A): los lanzamientos predefinidos ofrecen
 * también los pesos de las categorías inferiores y de máster. Solo se añaden los
 * que faltaban: si el usuario había quitado uno de los de antes, sigue quitado.
 * El peso de partida y los lanzamientos creados por el usuario no cambian.
 */
export const migrar_4_a_5: Migracion = (copia) => ({
  ...copia,
  ejercicios: cambiarCada(copia.ejercicios, (e) => {
    const nuevos = PESOS_OFICIALES_V5[String(e.id)];
    if (!nuevos || !Array.isArray(e.pesos_g)) return e;
    return { ...e, pesos_g: [...new Set([...(e.pesos_g as number[]), ...nuevos])].sort((a, b) => a - b) };
  }),
});

// ---------- 5 → 6 (23 dic 2026) ----------

/** Epley redondeado a 0,25, como en la v5. Fijo: el cálculo de la app puede cambiar después. */
const estimado_v5 = (kg: number, reps: number) => (reps <= 1 ? kg : Math.round((kg * (1 + reps / 30)) / 0.25) * 0.25);

/**
 * Los kg y las repeticiones del test de una marca de gimnasio, o `null` si no se
 * saben. Salen de su serie o, si la ha perdido, de su valor y sus repeticiones:
 * dos pesos distintos nunca dan el mismo estimado, así que deshacer Epley da el
 * peso exacto. Solo valen si dan el `valor` que ya tenía la marca.
 */
function hechoEnElTest(r: CopiaSinTipo, series: ReadonlyMap<unknown, CopiaSinTipo>): { kg: number; reps: number } | null {
  const { valor, metodo, reps_test } = r;
  if (typeof valor !== 'number' || (metodo !== 'real' && metodo !== 'epley')) return null;
  const serie = series.get(r.serie_id);
  const candidatos: [unknown, unknown][] = serie ? [[serie.kg, serie.reps]] : [];
  const reps = Number(reps_test);
  const kg = metodo === 'real' || reps <= 1 ? valor : Math.round(valor / (1 + reps / 30) / 0.25) * 0.25;
  candidatos.push(...[kg, kg - 0.25, kg + 0.25].map((k): [number, unknown] => [k, reps_test]));
  for (const [k, n] of candidatos) {
    if (typeof k !== 'number' || k <= 0 || !Number.isInteger(n) || (n as number) < 1) continue;
    if ((metodo === 'real' ? k : estimado_v5(k, n as number)) === valor) return { kg: k, reps: n as number };
  }
  return null;
}

/**
 * Esquema v6 (contrato, 4.5, 4.6, 5.1 y 13): test por ejercicio, RIR y los tres
 * RM de cada test.
 * - Cada serie de gimnasio lleva `rir: null` (no apuntado).
 * - Un ejercicio de gimnasio es test si alguna de sus series lo era. Su entreno
 *   pasa a ser un día de test: fuera de él, los tests de gimnasio no cuentan.
 * - Las marcas llevan `test_gym` y `elecciones`. Su `valor` y su `metodo` no
 *   cambian: la elección que tenían cuenta desde el test.
 *
 * Varios tests del mismo ejercicio en un entreno se quedan como están, cada
 * marca con su serie.
 */
export const migrar_5_a_6: Migracion = (copia) => {
  const series = new Map<unknown, CopiaSinTipo>();
  const sesiones = cambiarCada(copia.sesiones, (s) => {
    let conTest = false;
    const secciones = cambiarCada(s.secciones, (sec) => {
      if (sec.tipo !== 'gym') return sec;
      const ejercicios = cambiarCada(sec.ejercicios, (ej) => {
        const suyas = objetosDe(ej.series);
        for (const x of suyas) series.set(x.id, x);
        const es_test = suyas.some((x) => x.es_test === true);
        conTest ||= es_test;
        return { ...ej, es_test, series: cambiarCada(ej.series, (x) => ({ ...x, rir: null })) };
      });
      return { ...sec, ejercicios };
    });
    return { ...s, secciones, ...(conTest ? { es_dia_test: true } : {}) };
  });

  const calistenia = new Set(objetosDe(copia.ejercicios).flatMap((e) => (e.modalidad === 'calistenia' ? [e.id] : [])));
  return {
    ...copia,
    sesiones,
    referencias: cambiarCada(copia.referencias, (r) => {
      const hecho = r.seccion === 'gym' ? hechoEnElTest(r, series) : null;
      if (!hecho) return { ...r, test_gym: null, elecciones: [] };
      // En calistenia no hay estimado, salvo en las marcas que ya se guardaron con él.
      const estimado = calistenia.has(r.clave) && r.metodo === 'real' ? null : { ...hecho, rir: null };
      return { ...r, test_gym: { real: hecho, estimado }, elecciones: [{ metodo: r.metodo, desde_ms: null }] };
    }),
  };
};

/**
 * `MIGRACIONES[N]` es `migrar_N_a_N+1`. Al subir `version_esquema` se añade aquí
 * la función, su prueba y un archivo de ejemplo de la versión nueva en `pruebas/`.
 */
export const MIGRACIONES: Readonly<Record<number, Migracion>> = { 1: migrar_1_a_2, 2: migrar_2_a_3, 3: migrar_3_a_4, 4: migrar_4_a_5, 5: migrar_5_a_6 };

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
  if (version === 2 && esBorradorDeV2(actual)) actual = migrar_1_a_2(actual);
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
