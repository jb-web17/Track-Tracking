// Catálogo predefinido (anexo A), secciones derivadas del tipo (4.2),
// estados válidos por sección (6) y normalización de nombres.
import type { Ejercicio, Instante, SeccionId, TipoEjercicio } from './tipos';

/** La sección se deduce del tipo; no se guarda (4.2). */
export function seccionDeTipo(tipo: TipoEjercicio): SeccionId {
  switch (tipo) {
    case 'gym':
      return 'gym';
    case 'carrera':
      return 'carrera';
    case 'salto_carrera':
    case 'salto_sin_carrera':
    case 'multisaltos':
      return 'horiz';
    case 'salto_altura':
    case 'pertiga':
      return 'vert';
    case 'lanzamiento':
      return 'lanz';
  }
}

/** Estados válidos de una serie según su sección (6). */
export const ESTADOS_POR_SECCION: Record<SeccionId, readonly string[]> = {
  gym: ['pendiente', 'hecha', 'no_realizada'],
  carrera: ['pendiente', 'hecha', 'no_realizada'],
  horiz: ['pendiente', 'hecha', 'nulo', 'no_realizada'],
  lanz: ['pendiente', 'hecha', 'nulo', 'no_realizada'],
  vert: ['pendiente', 'salvado', 'fallo', 'pasado', 'no_realizada'],
};

/**
 * Normaliza un nombre para compararlo sin mayúsculas, acentos ni signos.
 * Es la misma normalización que usa el boceto.
 * Ejemplo: «Salto de LONGITUD (10 cm)» → «salto de longitud 10 cm».
 */
export function normalizarNombre(texto: string): string {
  return String(texto)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

type DatosPredefinido = Omit<Ejercicio, 'creado_en' | 'actualizado_en' | 'predefinido' | 'archivado' | 'base_id'>;

const gym = (
  id: string,
  nombre: string,
  rol: Ejercicio['rol'],
  patron: Ejercicio['patron'],
  zona: Ejercicio['zona'],
  modalidad: Ejercicio['modalidad'],
  descanso_s: number,
): DatosPredefinido => ({ id, nombre, tipo: 'gym', descanso_s, rol, patron, zona, modalidad });

const lanz = (
  id: string,
  nombre: string,
  pesos_g: number[],
  peso_defecto_g: number,
  gesto_defecto: Ejercicio['gesto_defecto'],
  paso_g: number,
  descanso_s: number,
): DatosPredefinido => ({ id, nombre, tipo: 'lanzamiento', descanso_s, pesos_g, peso_defecto_g, gesto_defecto, paso_g });

/** Anexo A. Estos `id` son fijos: no se cambian ni se inventan otros. */
export const PREDEFINIDOS: readonly DatosPredefinido[] = [
  { id: 'pre:series-rodajes', nombre: 'Series y rodajes', tipo: 'carrera', descanso_s: 120 },
  gym('pre:sentadilla', 'Sentadilla', 'principal', 'empuje', 'inferior', 'peso_libre', 180),
  gym('pre:press-banca', 'Press banca', 'principal', 'empuje', 'superior', 'peso_libre', 180),
  gym('pre:peso-muerto', 'Peso muerto', 'principal', 'traccion', 'inferior', 'peso_libre', 180),
  gym('pre:peso-muerto-rumano', 'Peso muerto rumano', 'complementario', 'traccion', 'inferior', 'peso_libre', 120),
  gym('pre:remo-sentado', 'Remo sentado', 'complementario', 'traccion', 'superior', 'maquina', 90),
  gym('pre:dominadas', 'Dominadas', 'complementario', 'traccion', 'superior', 'calistenia', 90),
  gym('pre:saltos-cajon', 'Saltos al cajón', 'transicion', 'empuje', 'inferior', 'calistenia', 60),
  { id: 'pre:salto-longitud', nombre: 'Salto de longitud', tipo: 'salto_carrera', descanso_s: 180, apoyos_defecto: 12 },
  { id: 'pre:triple-salto', nombre: 'Triple salto', tipo: 'salto_carrera', descanso_s: 180, apoyos_defecto: 12 },
  { id: 'pre:pies-juntos', nombre: 'Pies juntos', tipo: 'salto_sin_carrera', descanso_s: 120, apoyos_defecto: 0 },
  { id: 'pre:multisaltos', nombre: 'Multisaltos', tipo: 'multisaltos', descanso_s: 180, apoyos_defecto: 5 },
  { id: 'pre:salto-altura', nombre: 'Salto de altura', tipo: 'salto_altura', descanso_s: 180, apoyos_defecto: 9, altura_inicial_cm: 170, paso_cm: 5 },
  { id: 'pre:altura-carrera-corta', nombre: 'Altura con carrera corta', tipo: 'salto_altura', descanso_s: 150, apoyos_defecto: 5, altura_inicial_cm: 160, paso_cm: 5 },
  { id: 'pre:pertiga', nombre: 'Pértiga', tipo: 'pertiga', descanso_s: 240, apoyos_defecto: 14, altura_inicial_cm: 340, paso_cm: 10 },
  { id: 'pre:pertiga-carrera-corta', nombre: 'Pértiga con carrera corta', tipo: 'pertiga', descanso_s: 240, apoyos_defecto: 8, altura_inicial_cm: 300, paso_cm: 10 },
  lanz('pre:lanz-peso', 'Lanzamiento de peso', [4000, 5000, 6000, 7260], 6000, 'completo', 250, 120),
  lanz('pre:disco', 'Disco', [1000, 1500, 1750, 2000], 1750, 'completo', 250, 120),
  lanz('pre:martillo', 'Martillo', [4000, 5000, 6000, 7260], 6000, 'completo', 250, 120),
  lanz('pre:jabalina', 'Jabalina', [600, 700, 800], 700, 'completo', 50, 120),
  lanz('pre:balon-medicinal-atras', 'Balón medicinal (atrás)', [3000, 4000, 5000, 6000], 4000, 'parado', 500, 90),
];

export const IDS_PREDEFINIDOS: ReadonlySet<string> = new Set(PREDEFINIDOS.map((p) => p.id));

/** Crea el registro completo de un predefinido, con sus marcas de tiempo. */
export function crearPredefinido(datos: DatosPredefinido, ahora: Instante): Ejercicio {
  const e: Ejercicio = { ...datos, predefinido: true, archivado: false, base_id: null, creado_en: ahora, actualizado_en: ahora };
  if (datos.pesos_g) e.pesos_g = [...datos.pesos_g];
  return e;
}

/**
 * Devuelve el catálogo con los predefinidos que falten (11.2, punto 5).
 * No toca los que ya están: el usuario puede haberlos editado o archivado.
 */
export function completarPredefinidos(ejercicios: readonly Ejercicio[], ahora: Instante): Ejercicio[] {
  const presentes = new Set(ejercicios.map((e) => e.id));
  const faltan = PREDEFINIDOS.filter((p) => !presentes.has(p.id)).map((p) => crearPredefinido(p, ahora));
  return [...ejercicios, ...faltan];
}
