// Tipos del modelo de datos. Fuente: CONTRATO_DATOS.md, secciones 4 y 5.
// Unidades base (sección 2): tiempos en centésimas (_cs), marcas en cm (_cm),
// pesos de artefacto en gramos (_g), recuperaciones y descansos en segundos (_s).

export const VERSION_ESQUEMA = 6;
export const FORMATO_COPIA = 'entreno-atletismo';

/** Fecha local sin zona horaria, `AAAA-MM-DD`. */
export type Fecha = string;
/** Milisegundos desde 1970, UTC. */
export type Instante = number;

export interface Registro {
  id: string;
  creado_en: Instante;
  actualizado_en: Instante;
}

// ---------- Secciones y tipos de ejercicio ----------

export const SECCIONES = ['gym', 'carrera', 'horiz', 'vert', 'lanz'] as const;
export type SeccionId = (typeof SECCIONES)[number];

export const TIPOS_EJERCICIO = [
  'gym',
  'carrera',
  'salto_carrera',
  'salto_sin_carrera',
  'multisaltos',
  'salto_altura',
  'pertiga',
  'lanzamiento',
] as const;
export type TipoEjercicio = (typeof TIPOS_EJERCICIO)[number];

// ---------- Ajustes (4.1) ----------

export interface Objetivo {
  prueba: string;
  distancia_m: number;
  inicio_cs: number;
  meta_cs: number;
  fecha_limite: Fecha;
}

export interface Ajustes extends Registro {
  version_esquema: number;
  nombre_atleta: string | null;
  objetivo: Objetivo | null;
  tipos_semana: string[];
  pertigas: string[];
  unidad_agarre: 'puños' | 'cm';
  temporada_mes_inicio: number;
}

// ---------- Ejercicio (4.2) ----------

export const TIPOS_GYM = ['carga', 'transicion'] as const;
export type TipoGym = (typeof TIPOS_GYM)[number];
export const MODALIDADES = ['peso_libre', 'maquina', 'calistenia'] as const;
export type Modalidad = (typeof MODALIDADES)[number];
export const ORIGENES = ['entreno', 'test', 'competicion'] as const;
export type Origen = (typeof ORIGENES)[number];
export const GESTOS = ['completo', 'parado'] as const;
export type Gesto = (typeof GESTOS)[number];

export interface Ejercicio extends Registro {
  nombre: string;
  tipo: TipoEjercicio;
  descanso_s: number;
  predefinido: boolean;
  archivado: boolean;
  /** Si es una variante, la base de su familia (un solo nivel: la base tiene `null`). */
  base_id: string | null;
  // gym
  /** `transicion`: solo repeticiones, sin kg, sin % y sin PR. */
  tipo_gym?: TipoGym;
  modalidad?: Modalidad;
  /** «% sobre el RM de»: `false`, el de su base; `true`, el suyo. Sin base no se usa. Los de transición no lo llevan. */
  rm_propio?: boolean;
  // saltos
  apoyos_defecto?: number;
  // verticales
  altura_inicial_cm?: number;
  paso_cm?: number;
  // lanzamientos
  pesos_g?: number[];
  peso_defecto_g?: number;
  gesto_defecto?: Gesto;
  paso_g?: number;
}

// ---------- Ciclo y SemanaCarga (4.3) ----------

export interface Ciclo extends Registro {
  nombre: string;
  fecha_inicio: Fecha;
  fecha_fin: Fecha | null;
}

export interface SemanaCarga extends Registro {
  ciclo_id: string | null;
  /** Siempre un lunes. Único. */
  fecha_inicio: Fecha;
  tipo: string;
  nota: string | null;
}

// ---------- Series (5) ----------

export interface SerieBase {
  id: string;
  estado: string;
  es_test: boolean;
  nota: string | null;
  pr: boolean;
}

export type EstadoGym = 'pendiente' | 'hecha' | 'no_realizada';
export type EstadoCarrera = 'pendiente' | 'hecha' | 'no_realizada';
export type EstadoHoriz = 'pendiente' | 'hecha' | 'nulo' | 'no_realizada';
export type EstadoVert = 'pendiente' | 'salvado' | 'fallo' | 'pasado' | 'no_realizada';
export type EstadoLanz = 'pendiente' | 'hecha' | 'nulo' | 'no_realizada';

export interface SerieGym extends SerieBase {
  estado: EstadoGym;
  reps_plan: number;
  modo_plan: 'pct' | 'kg';
  valor_plan: number;
  reps: number | null;
  /** Con mancuernas, el peso de cada una, no el del par (5.1). */
  kg: number | null;
  rpe: number | null;
  /** Cuántas más podrías haber hecho, de 0 a 4. `null`: no se apuntó, que no es lo mismo que 0. Solo en series hechas. */
  rir: number | null;
}

export interface Vallas {
  n: number;
  altura_mm: number;
  separacion_cm: number;
}

export interface SerieCarrera extends SerieBase {
  estado: EstadoCarrera;
  distancia_m: number | null;
  tiempo_cs: number | null;
  objetivo_cs: number | null;
  recuperacion_s: number;
  rpe: number | null;
  clavos: boolean;
  vallas: Vallas | null;
}

export interface SerieHoriz extends SerieBase {
  estado: EstadoHoriz;
  apoyos: number;
  distancia_cm: number | null;
  clavos: boolean;
}

export interface SerieVert extends SerieBase {
  estado: EstadoVert;
  altura_cm: number | null;
  apoyos: number;
  clavos: boolean;
  pertiga: string | null;
  agarre: number | null;
}

export interface SerieLanz extends SerieBase {
  estado: EstadoLanz;
  peso_g: number | null;
  gesto: Gesto;
  distancia_cm: number | null;
}

export type Serie = SerieGym | SerieCarrera | SerieHoriz | SerieVert | SerieLanz;

// ---------- EjercicioEnSesion (4.5) ----------

interface EjercicioEnSesionBase {
  ejercicio_id: string;
  /** Copia del nombre en el momento de la sesión (principio 7). */
  nombre: string;
  descanso_s: number;
}

export interface EjercicioGym extends EjercicioEnSesionBase {
  /**
   * El ejercicio cuyo RM da los % de este entreno. Se copia del catálogo ya
   * resuelto (nunca `null`), para que cambiarlo después no altere el pasado.
   */
  rm_de_id: string;
  /** Este ejercicio es un test en este entreno. Su marca sale de la serie con `es_test` (4.6). */
  es_test: boolean;
  series: SerieGym[];
}

export interface BloqueCarrera {
  id: string;
  intensidad_pct: number;
  recuperacion_bloque_s: number;
  series: SerieCarrera[];
}

export interface EjercicioCarrera extends EjercicioEnSesionBase {
  superficie: 'pista' | 'calle';
  bloques: BloqueCarrera[];
}

export interface EjercicioHoriz extends EjercicioEnSesionBase {
  objetivo_cm: number | null;
  series: SerieHoriz[];
}

export interface EjercicioVert extends EjercicioEnSesionBase {
  objetivo_cm: number | null;
  paso_cm: number;
  series: SerieVert[];
}

export interface EjercicioLanz extends EjercicioEnSesionBase {
  objetivo_cm: number | null;
  objetivo_peso_g: number | null;
  series: SerieLanz[];
}

export type Seccion =
  | { tipo: 'gym'; ejercicios: EjercicioGym[] }
  | { tipo: 'carrera'; ejercicios: EjercicioCarrera[] }
  | { tipo: 'horiz'; ejercicios: EjercicioHoriz[] }
  | { tipo: 'vert'; ejercicios: EjercicioVert[] }
  | { tipo: 'lanz'; ejercicios: EjercicioLanz[] };

// ---------- Sesion (4.4) ----------

export interface Sesion extends Registro {
  fecha: Fecha;
  titulo: string;
  estado: 'borrador' | 'guardada';
  inicio_ms: Instante;
  fin_ms: Instante | null;
  duracion_s: number | null;
  es_dia_test: boolean;
  comentario: string;
  rpe: number | null;
  secciones: Seccion[];
}

// ---------- Referencia (4.6) ----------

/** De dónde sale el RM de un test: el peso levantado, Epley sin contar el RIR o contándolo. */
export type MetodoRM = 'real' | 'epley' | 'epley_rir';

/** Lo hecho en un test de gimnasio, para poder enseñar sus tres RM aunque pierda su serie. */
export interface SeriesDeTest {
  /** La serie más pesada. */
  real: { kg: number; reps: number };
  /** La serie de la que sale el estimado. `null` en calistenia: Epley no cuenta el peso corporal. */
  estimado: { kg: number; reps: number; rir: number | null } | null;
}

/** Con qué RM se calculan los %, y desde qué momento. `desde_ms: null`: desde el test. */
export interface EleccionRM {
  metodo: MetodoRM;
  desde_ms: Instante | null;
}

export interface Referencia extends Registro {
  seccion: SeccionId;
  /** Clave de la sección 7 (gimnasio: `ejercicio_id`; carrera: `distancia_m|clavos`). */
  clave: string;
  /** kg (gimnasio), centésimas (carrera) o cm (saltos y lanzamientos). */
  valor: number;
  /** En un test de gimnasio, el de la última de sus `elecciones`; `valor` también. */
  metodo: MetodoRM | 'manual';
  reps_test: number | null;
  serie_id: string | null;
  origen: Origen;
  /** `null` si no se recuerda: cuenta como anterior a todo. */
  fecha: Fecha | null;
  nota: string | null;
  /** Solo en los tests de gimnasio. `null` en lo demás, en las escritas a mano y si no se sabe de qué serie salió. */
  test_gym: SeriesDeTest | null;
  /** En orden: la primera cuenta desde el test. Vacía si no hay `test_gym`. */
  elecciones: EleccionRM[];
}

// ---------- Competicion (4.7, reservada para v1.2) ----------

export interface Competicion extends Registro {
  [campo: string]: unknown;
}

// ---------- Conjunto de datos y copia de seguridad (11.1) ----------

export interface Datos {
  ajustes: Ajustes;
  ejercicios: Ejercicio[];
  ciclos: Ciclo[];
  semanas: SemanaCarga[];
  sesiones: Sesion[];
  referencias: Referencia[];
  competiciones: Competicion[];
}

export interface CopiaSeguridad extends Datos {
  formato: typeof FORMATO_COPIA;
  version_esquema: number;
  exportado_en: Instante;
}
