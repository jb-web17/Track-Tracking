// Crear un ejercicio (4.2): si su nombre choca con otro, los valores de partida
// de cada tipo, lo que falta por rellenar y el registro que se guarda en el
// catálogo. Sin interfaz: la pantalla es pantallas/ejercicios/NuevoEjercicio.tsx.
import { normalizarNombre, PREDEFINIDOS, seccionDeTipo } from './catalogo';
import { ejercicioDeClave } from './series';
import type { Datos, Ejercicio, Gesto, Instante, Modalidad, Sesion, TipoEjercicio, TipoGym } from './tipos';

// ---------- Nombres parecidos ----------

export interface Parecido {
  /** `igual`: no se puede crear con ese nombre. `parecido`: solo se avisa. */
  grado: 'igual' | 'parecido';
  ejercicio: Ejercicio;
}

/** Palabras que no distinguen un ejercicio de otro: «Salto a pies juntos» es «Pies juntos». */
const SIN_VALOR = new Set(['de', 'del', 'con', 'a', 'al', 'el', 'la', 'los', 'las', 'en', 'y']);
/** Tampoco estas, salvo en gimnasio: «Sentadilla con salto» no es «Sentadilla». */
const SALTO = new Set(['salto', 'saltos']);

/** Sin la «s» final: «Zancadas» es «Zancada». */
const palabras = (nombre: string, deGimnasio: boolean): string[] =>
  normalizarNombre(nombre)
    .split(' ')
    .filter((p) => p !== '' && !SIN_VALOR.has(p) && (deGimnasio || !SALTO.has(p)))
    .map((p) => (p.length > 2 ? p.replace(/s$/, '') : p));
const estanEn = (unas: readonly string[], otras: readonly string[]) => unas.every((p) => otras.includes(p));

/**
 * Si `nombre` choca con un ejercicio del catálogo (como en el boceto):
 * - **igual**, si es el mismo sin mayúsculas, acentos ni signos, o tiene las
 *   mismas palabras en otro orden. Cuentan también los archivados: el nombre
 *   es único en todo el catálogo (4.2);
 * - **parecido**, si todas las palabras del más corto están en el otro. De
 *   varios, el que menos palabras tiene de diferencia y, si empatan, una base
 *   antes que una variante. El ejercicio del que se
 *   ha partido y su base no cuentan: ya se sabe que es una variante suya.
 */
export function buscarParecido(nombre: string, ejercicios: readonly Ejercicio[], copiadoDe: Ejercicio | null = null): Parecido | null {
  const n = normalizarNombre(nombre);
  if (n === '') return null;
  const mismo = ejercicios.find((e) => normalizarNombre(e.nombre) === n);
  if (mismo) return { grado: 'igual', ejercicio: mismo };
  if (n.length < 3) return null;

  // «Series y rodajes» no entra: la carrera no se crea ni se añade con otro nombre.
  const otros = ejercicios
    .filter((e) => e.tipo !== 'carrera')
    .map((e) => ({ e, suyas: palabras(e.nombre, e.tipo === 'gym'), nuevas: palabras(nombre, e.tipo === 'gym') }))
    .filter(({ suyas, nuevas }) => suyas.length > 0 && nuevas.length > 0);
  const igual = otros.find(({ suyas, nuevas }) => suyas.length === nuevas.length && estanEn(nuevas, suyas) && estanEn(suyas, nuevas));
  if (igual) return { grado: 'igual', ejercicio: igual.e };

  const suFamilia = [copiadoDe?.id, copiadoDe?.base_id];
  const diferencia = ({ suyas, nuevas }: (typeof otros)[number]) => Math.abs(suyas.length - nuevas.length);
  const parecidos = otros
    .filter(({ e }) => !e.archivado && !suFamilia.includes(e.id))
    .filter(({ suyas, nuevas }) => (suyas.length < nuevas.length ? estanEn(suyas, nuevas) : estanEn(nuevas, suyas)))
    .sort((a, b) => diferencia(a) - diferencia(b) || Number(a.e.base_id !== null) - Number(b.e.base_id !== null));
  return parecidos[0] ? { grado: 'parecido', ejercicio: parecidos[0].e } : null;
}

// ---------- El formulario ----------

/** Los tipos que se pueden crear. Carrera no: solo hay un ejercicio de carrera (4.2). */
export type TipoCreable = Exclude<TipoEjercicio, 'carrera'>;

/** Lo que se elige en «Nuevo ejercicio». Lleva los ajustes de todos los tipos; al crear se guardan solo los del suyo. */
export interface FormularioEjercicio {
  nombre: string;
  tipo: TipoCreable | null;
  /** «Partir de un ejercicio existente»: de cuál se copiaron los ajustes. Con otro tipo deja de ser variante suya. */
  copiado_de: Ejercicio | null;
  /** «Es otro, crear»: el usuario ya ha visto el aviso de nombre parecido. */
  es_otro: boolean;
  descanso_s: number;
  // gimnasio
  tipo_gym: TipoGym;
  modalidad: Modalidad;
  /** «% sobre el RM de»: `false`, «Su base»; `true`, «Él mismo». Solo cuenta en una variante. */
  rm_propio: boolean;
  // saltos
  apoyos_defecto: number;
  // verticales
  altura_inicial_cm: number;
  paso_cm: number;
  // lanzamientos
  pesos_g: readonly number[];
  peso_defecto_g: number;
  gesto_defecto: Gesto;
  paso_g: number;
}

export const LIMITE_DESCANSO = { min: 15, max: 600, paso: 15 } as const;
export const MAX_APOYOS = 60;
/** Los tipos en los que se eligen los apoyos (en multisaltos, los saltos). */
export const llevaApoyos = (tipo: TipoEjercicio): boolean => tipo === 'salto_carrera' || tipo === 'multisaltos' || tipo === 'salto_altura' || tipo === 'pertiga';
export const LIMITE_PESO_G = { min: 100, max: 30_000 } as const;

/** Los atajos de «Pesos del artefacto»: pesos, peso de partida, gesto y paso, los del predefinido de cada uno. */
export const ARTEFACTOS = {
  peso: 'pre:lanz-peso',
  disco: 'pre:disco',
  martillo: 'pre:martillo',
  jabalina: 'pre:jabalina',
  balon: 'pre:balon-medicinal-atras',
} as const;
export type Artefacto = keyof typeof ARTEFACTOS;

type AjustesLanz = Pick<FormularioEjercicio, 'pesos_g' | 'peso_defecto_g' | 'gesto_defecto' | 'paso_g'>;

function ajustesDe(artefacto: Artefacto): AjustesLanz {
  const p = PREDEFINIDOS.find((x) => x.id === ARTEFACTOS[artefacto])!;
  return { pesos_g: p.pesos_g!, peso_defecto_g: p.peso_defecto_g!, gesto_defecto: p.gesto_defecto!, paso_g: p.paso_g! };
}

export const FORMULARIO_VACIO: FormularioEjercicio = {
  nombre: '',
  tipo: null,
  copiado_de: null,
  es_otro: false,
  descanso_s: 120,
  tipo_gym: 'carga',
  modalidad: 'peso_libre',
  rm_propio: false,
  apoyos_defecto: 0,
  altura_inicial_cm: 170,
  paso_cm: 5,
  ...ajustesDe('peso'),
};

/** Con qué empieza cada tipo, como en el boceto; las alturas y los pasos, del contrato (4.2). */
const DE_PARTIDA: Readonly<Record<TipoCreable, Partial<FormularioEjercicio>>> = {
  gym: { tipo_gym: 'carga', modalidad: 'peso_libre', rm_propio: false, descanso_s: 120 },
  salto_carrera: { apoyos_defecto: 12, descanso_s: 180 },
  salto_sin_carrera: { apoyos_defecto: 0, descanso_s: 120 },
  multisaltos: { apoyos_defecto: 5, descanso_s: 180 },
  salto_altura: { apoyos_defecto: 9, altura_inicial_cm: 170, paso_cm: 5, descanso_s: 180 },
  pertiga: { apoyos_defecto: 14, altura_inicial_cm: 340, paso_cm: 10, descanso_s: 240 },
  lanzamiento: { ...ajustesDe('peso'), descanso_s: 120 },
};

export function cambiarNombre(f: FormularioEjercicio, nombre: string): FormularioEjercicio {
  return { ...f, nombre, es_otro: false };
}

/** Otro tipo: sus valores de partida. Si se había partido de un ejercicio, ya no es una variante suya. */
export function elegirTipo(f: FormularioEjercicio, tipo: TipoCreable): FormularioEjercicio {
  return tipo === f.tipo ? f : { ...f, ...DE_PARTIDA[tipo], tipo, copiado_de: null };
}

export function elegirArtefacto(f: FormularioEjercicio, artefacto: Artefacto): FormularioEjercicio {
  return { ...f, ...ajustesDe(artefacto) };
}

/** «Otro peso»: entra en la lista, en orden, y pasa a ser el de partida. */
export function anadirPeso(f: FormularioEjercicio, peso_g: number): FormularioEjercicio {
  return { ...f, pesos_g: [...new Set([...f.pesos_g, peso_g])].sort((a, b) => a - b), peso_defecto_g: peso_g };
}

/** El peso de la lista más parecido a uno que ya no está; a igual distancia, el más ligero. */
export const pesoMasCercano = (pesos: readonly number[], peso_g: number): number =>
  pesos.reduce((mejor, p) => (Math.abs(p - peso_g) < Math.abs(mejor - peso_g) ? p : mejor));

/** Quita un peso; el último no se puede quitar. Si era el de partida, pasa a serlo el más cercano. */
export function quitarPeso(f: FormularioEjercicio, peso_g: number): FormularioEjercicio {
  const pesos_g = f.pesos_g.filter((p) => p !== peso_g);
  if (pesos_g.length === 0) return f;
  return { ...f, pesos_g, peso_defecto_g: f.peso_defecto_g === peso_g ? pesoMasCercano(pesos_g, peso_g) : f.peso_defecto_g };
}

/** Un peso de artefacto razonable: de 100 g a 30 kg. */
export function esPesoValido(peso_g: number | null): peso_g is number {
  return peso_g !== null && peso_g >= LIMITE_PESO_G.min && peso_g <= LIMITE_PESO_G.max;
}

const acotar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function moverApoyos(f: FormularioEjercicio, delta: number): FormularioEjercicio {
  return { ...f, apoyos_defecto: acotar(f.apoyos_defecto + delta, f.tipo === 'multisaltos' ? 2 : 1, MAX_APOYOS) };
}

export function moverDescanso(f: FormularioEjercicio, pasos: number): FormularioEjercicio {
  return { ...f, descanso_s: acotar(f.descanso_s + pasos * LIMITE_DESCANSO.paso, LIMITE_DESCANSO.min, LIMITE_DESCANSO.max) };
}

/** «Partir de un ejercicio existente»: copia el tipo y los ajustes, también `rm_propio`. El nombre, para que el usuario añada qué la distingue. */
export function partirDe(e: Ejercicio): FormularioEjercicio {
  const f = e.tipo === 'carrera' ? FORMULARIO_VACIO : elegirTipo(FORMULARIO_VACIO, e.tipo);
  return {
    ...f,
    nombre: e.nombre,
    copiado_de: e,
    descanso_s: e.descanso_s,
    tipo_gym: e.tipo_gym ?? f.tipo_gym,
    modalidad: e.modalidad ?? f.modalidad,
    rm_propio: e.rm_propio ?? f.rm_propio,
    apoyos_defecto: e.apoyos_defecto ?? f.apoyos_defecto,
    altura_inicial_cm: e.altura_inicial_cm ?? f.altura_inicial_cm,
    paso_cm: e.paso_cm ?? f.paso_cm,
    pesos_g: e.pesos_g ?? f.pesos_g,
    peso_defecto_g: e.peso_defecto_g ?? f.peso_defecto_g,
    gesto_defecto: e.gesto_defecto ?? f.gesto_defecto,
    paso_g: e.paso_g ?? f.paso_g,
  };
}

/** De qué base cuelga la variante: la de la familia, aunque se parta de otra variante (un solo nivel, 4.2). */
export function baseDe(copiadoDe: Ejercicio | null): string | null {
  return copiadoDe === null ? null : (copiadoDe.base_id ?? copiadoDe.id);
}

export type Falta = 'nombre' | 'tipo' | 'igual' | 'parecido';

/** Lo primero que impide crear el ejercicio, o `null` si ya se puede. */
export function loQueFalta(f: FormularioEjercicio, parecido: Parecido | null): Falta | null {
  if (normalizarNombre(f.nombre).length < 2) return 'nombre';
  if (f.tipo === null) return 'tipo';
  if (parecido?.grado === 'igual') return 'igual';
  if (parecido?.grado === 'parecido' && !f.es_otro) return 'parecido';
  return null;
}

/** El registro del catálogo, solo con los campos de su tipo (4.2). `null` si aún no se ha elegido el tipo. */
export function crearEjercicio(f: FormularioEjercicio, id: string, ahora: Instante): Ejercicio | null {
  if (f.tipo === null) return null;
  const comun: Ejercicio = {
    id,
    creado_en: ahora,
    actualizado_en: ahora,
    nombre: f.nombre.trim().replace(/\s+/g, ' '),
    tipo: f.tipo,
    descanso_s: f.descanso_s,
    predefinido: false,
    archivado: false,
    base_id: baseDe(f.copiado_de),
  };
  switch (seccionDeTipo(f.tipo)) {
    case 'gym': // en transición no hay pesos ni %: no lleva rm_propio
      return { ...comun, tipo_gym: f.tipo_gym, modalidad: f.modalidad, ...(f.tipo_gym === 'transicion' ? {} : { rm_propio: comun.base_id !== null && f.rm_propio }) };
    case 'horiz':
      return { ...comun, apoyos_defecto: f.apoyos_defecto };
    case 'vert':
      return { ...comun, apoyos_defecto: f.apoyos_defecto, altura_inicial_cm: f.altura_inicial_cm, paso_cm: f.paso_cm };
    case 'lanz':
      return { ...comun, pesos_g: [...f.pesos_g], peso_defecto_g: f.peso_defecto_g, gesto_defecto: f.gesto_defecto, paso_g: f.paso_g };
    default:
      return comun;
  }
}

// ---------- Quitar de la lista uno propio ----------

/**
 * Si algo depende de ese ejercicio: un entreno (como ejercicio o como RM del que
 * salen los %), una marca o una variante suya. Uno usado solo se archiva; uno
 * que no, se puede borrar. `abiertos`: el entreno en curso y el que se edita.
 */
export function seHaUsado(id: string, { ejercicios, referencias, sesiones }: Pick<Datos, 'ejercicios' | 'referencias' | 'sesiones'>, abiertos: readonly Sesion[] = []): boolean {
  return (
    ejercicios.some((e) => e.base_id === id) ||
    referencias.some((r) => ejercicioDeClave(r.seccion, r.clave) === id) ||
    [...sesiones, ...abiertos].some((s) => s.secciones.some((x) => x.ejercicios.some((e) => e.ejercicio_id === id || ('rm_de_id' in e && e.rm_de_id === id))))
  );
}
