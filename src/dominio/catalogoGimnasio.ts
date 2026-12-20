// Los predefinidos de gimnasio (anexo A del contrato), en el orden en que salen
// en la lista. Cada familia es una base y sus variantes: los % de una variante
// salen del RM de su base, salvo en las que llevan RM_PROPIO (4.2).
import type { Modalidad, TipoGym } from './tipos';

const RM_PROPIO = true;
type Fila = readonly [id: string, nombre: string, tipo_gym: TipoGym, modalidad: Modalidad, descanso_s: number, rm_propio?: boolean];

const ejercicio = ([id, nombre, tipo_gym, modalidad, descanso_s, rm_propio = false]: Fila, base_id: string | null) => ({
  id,
  nombre,
  tipo: 'gym' as const,
  descanso_s,
  base_id,
  tipo_gym,
  modalidad,
  ...(tipo_gym === 'carga' ? { rm_propio } : {}), // en transición no hay pesos ni %
});

const familia = (base: Fila, ...variantes: Fila[]) => [ejercicio(base, null), ...variantes.map((v) => ejercicio(v, base[0]))];

/** Estos `id` son fijos: no se cambian ni se inventan otros. */
export const PREDEFINIDOS_GYM = [
  // Tren inferior
  ...familia(
    ['pre:sentadilla', 'Sentadilla a 90°', 'carga', 'peso_libre', 180],
    ['pre:sentadilla-profunda', 'Sentadilla profunda', 'carga', 'peso_libre', 180],
    ['pre:media-sentadilla', 'Media sentadilla', 'carga', 'peso_libre', 180],
    ['pre:sentadilla-frontal', 'Sentadilla frontal', 'carga', 'peso_libre', 180],
    ['pre:sentadilla-salto', 'Sentadilla con salto', 'carga', 'peso_libre', 180],
    ['pre:sentadilla-multipower', 'Sentadilla en multipower', 'carga', 'maquina', 120, RM_PROPIO],
    ['pre:sentadilla-unipodal', 'Sentadilla unipodal (con barra)', 'carga', 'peso_libre', 180],
  ),
  ...familia(
    ['pre:peso-muerto', 'Peso muerto', 'carga', 'peso_libre', 180],
    ['pre:peso-muerto-rumano', 'Peso muerto rumano', 'carga', 'peso_libre', 180],
    ['pre:peso-muerto-sumo', 'Peso muerto sumo', 'carga', 'peso_libre', 180],
    ['pre:peso-muerto-hexagonal', 'Peso muerto con barra hexagonal', 'carga', 'peso_libre', 180],
    ['pre:buenos-dias', 'Buenos días', 'carga', 'peso_libre', 180],
  ),
  ...familia(
    ['pre:hip-thrust', 'Hip thrust', 'carga', 'peso_libre', 180],
    ['pre:hip-thrust-una-pierna', 'Hip thrust a una pierna', 'carga', 'peso_libre', 180],
    ['pre:puente-gluteo', 'Puente de glúteo', 'carga', 'peso_libre', 180],
  ),
  ...familia(
    ['pre:curl-femoral', 'Curl femoral tumbado', 'carga', 'maquina', 120],
    ['pre:curl-femoral-sentado', 'Curl femoral sentado', 'carga', 'maquina', 120, RM_PROPIO],
    ['pre:curl-femoral-pie', 'Curl femoral de pie', 'carga', 'maquina', 120, RM_PROPIO],
  ),
  ...familia(
    ['pre:curl-nordico', 'Curl nórdico', 'carga', 'calistenia', 120],
    ['pre:ghr', 'Elevación glúteo-isquio (GHR)', 'carga', 'calistenia', 120],
  ),
  ...familia(['pre:extension-cuadriceps', 'Extensión de cuádriceps', 'carga', 'maquina', 120]),
  ...familia(
    ['pre:prensa', 'Prensa de piernas', 'carga', 'maquina', 120],
    ['pre:sentadilla-hack', 'Sentadilla hack (hack squat)', 'carga', 'maquina', 120, RM_PROPIO],
  ),
  ...familia(
    ['pre:talones-pie', 'Elevación de talones de pie', 'carga', 'maquina', 120],
    ['pre:talones-sentado', 'Elevación de talones sentado (máquina de sóleo)', 'carga', 'maquina', 120, RM_PROPIO],
  ),
  ...familia(['pre:tibial', 'Elevación de puntas (tibial)', 'carga', 'calistenia', 120]),
  ...familia(
    ['pre:aductor-maquina', 'Aductor en máquina', 'carga', 'maquina', 120],
    ['pre:aduccion-goma', 'Aducción con goma', 'carga', 'calistenia', 120, RM_PROPIO],
  ),
  ...familia(
    ['pre:abductor-maquina', 'Abductor en máquina', 'carga', 'maquina', 120],
    ['pre:abduccion-goma', 'Abducción con goma', 'carga', 'calistenia', 120, RM_PROPIO],
  ),

  // Olímpicos y derivados
  ...familia(
    ['pre:cargada', 'Cargada (de fuerza, sin bajar a sentadilla)', 'carga', 'peso_libre', 180],
    ['pre:cargada-colgante', 'Cargada colgante', 'carga', 'peso_libre', 180],
    ['pre:cargada-bloques', 'Cargada desde bloques', 'carga', 'peso_libre', 180],
    ['pre:cargada-completa', 'Cargada completa (recibiendo en sentadilla)', 'carga', 'peso_libre', 180],
    ['pre:tiron-cargada', 'Tirón de cargada', 'carga', 'peso_libre', 180],
  ),
  ...familia(['pre:cargada-envion', 'Cargada y envión (clean and jerk)', 'carga', 'peso_libre', 180]),
  ...familia(
    ['pre:arrancada', 'Arrancada', 'carga', 'peso_libre', 180],
    ['pre:arrancada-colgante', 'Arrancada colgante', 'carga', 'peso_libre', 180],
    ['pre:tiron-arrancada', 'Tirón de arrancada', 'carga', 'peso_libre', 180],
  ),

  // Tren superior
  ...familia(
    ['pre:press-militar', 'Press militar', 'carga', 'peso_libre', 180],
    ['pre:push-press', 'Push press', 'carga', 'peso_libre', 180],
    ['pre:push-jerk', 'Push jerk', 'carga', 'peso_libre', 180],
    ['pre:envion-tijera', 'Envión en tijera', 'carga', 'peso_libre', 180],
  ),
  ...familia(
    ['pre:press-banca', 'Press banca', 'carga', 'peso_libre', 180],
    ['pre:press-inclinado', 'Press inclinado', 'carga', 'peso_libre', 180],
    ['pre:press-agarre-estrecho', 'Press banca agarre estrecho', 'carga', 'peso_libre', 180],
  ),
  ...familia(['pre:remo-sentado', 'Remo sentado', 'carga', 'maquina', 120]),
  ...familia(['pre:remo-barra', 'Remo con barra', 'carga', 'peso_libre', 180]),
  ...familia(['pre:triceps-polea', 'Extensión de tríceps en polea', 'carga', 'maquina', 120]),
  ...familia(['pre:press-frances', 'Press francés', 'carga', 'peso_libre', 120]),
  ...familia(
    ['pre:curl-biceps', 'Curl de bíceps con barra', 'carga', 'peso_libre', 120],
    ['pre:curl-barra-z', 'Curl con barra Z', 'carga', 'peso_libre', 120],
  ),
  ...familia(['pre:face-pull', 'Face pull', 'carga', 'maquina', 120]),

  // Mancuernas (kg de cada mancuerna)
  ...familia(
    ['pre:zancada', 'Zancada', 'carga', 'peso_libre', 120],
    ['pre:zancada-atras', 'Zancada atrás', 'carga', 'peso_libre', 120],
    ['pre:zancada-caminando', 'Zancada caminando', 'carga', 'peso_libre', 120],
    ['pre:sentadilla-bulgara', 'Sentadilla búlgara', 'carga', 'peso_libre', 120],
  ),
  ...familia(
    ['pre:subida-cajon', 'Subida al cajón', 'carga', 'peso_libre', 120],
    ['pre:subida-cajon-lateral', 'Subida al cajón lateral', 'carga', 'peso_libre', 120],
    ['pre:subida-cajon-rodilla', 'Subida al cajón con elevación de rodilla', 'carga', 'peso_libre', 120],
  ),
  ...familia(
    ['pre:talones-mancuernas', 'Elevación de talones con mancuernas', 'carga', 'peso_libre', 120],
    ['pre:talones-una-pierna', 'Elevación de talones a una pierna', 'carga', 'peso_libre', 120],
  ),
  ...familia(['pre:rumano-una-pierna', 'Peso muerto rumano a una pierna', 'carga', 'peso_libre', 120]),
  ...familia(['pre:arrancada-mancuerna', 'Arrancada con mancuerna', 'carga', 'peso_libre', 120]),
  ...familia(
    ['pre:press-mancuernas', 'Press con mancuernas', 'carga', 'peso_libre', 120],
    ['pre:press-inclinado-mancuernas', 'Press inclinado con mancuernas', 'carga', 'peso_libre', 120],
  ),
  ...familia(['pre:press-hombro-mancuernas', 'Press de hombro con mancuernas', 'carga', 'peso_libre', 120]),
  ...familia(['pre:remo-mancuerna', 'Remo con mancuerna', 'carga', 'peso_libre', 120]),
  ...familia(
    ['pre:curl-mancuernas', 'Curl con mancuernas', 'carga', 'peso_libre', 120],
    ['pre:curl-inclinado', 'Curl inclinado con mancuernas', 'carga', 'peso_libre', 120],
  ),
  ...familia(['pre:elevaciones-laterales', 'Elevaciones laterales', 'carga', 'peso_libre', 120]),

  // Core y peso corporal
  ...familia(
    ['pre:flexiones', 'Flexiones', 'carga', 'calistenia', 120],
    ['pre:flexiones-pica', 'Flexiones en pica', 'carga', 'calistenia', 120],
    ['pre:flexiones-palmada', 'Flexiones con palmada', 'transicion', 'calistenia', 120],
  ),
  ...familia(['pre:fondos', 'Fondos en paralelas', 'carga', 'calistenia', 120]),
  ...familia(
    ['pre:dominadas', 'Dominadas', 'carga', 'calistenia', 120],
    ['pre:dominadas-supinas', 'Dominadas supinas', 'carga', 'calistenia', 120],
    ['pre:jalon-pecho', 'Jalón al pecho', 'carga', 'maquina', 120, RM_PROPIO],
  ),
  ...familia(['pre:remo-invertido', 'Remo invertido', 'carga', 'calistenia', 120]),
  ...familia(['pre:rueda-abdominal', 'Rueda abdominal', 'carga', 'calistenia', 120]),
  ...familia(
    ['pre:elevacion-piernas', 'Elevación de piernas colgado', 'carga', 'calistenia', 120],
    ['pre:elevacion-rodillas', 'Elevación de rodillas colgado', 'carga', 'calistenia', 120],
    ['pre:elevacion-piernas-l', 'Elevación de piernas en L', 'carga', 'calistenia', 120],
  ),
  ...familia(['pre:pallof', 'Pallof press', 'carga', 'maquina', 120]),
  ...familia(['pre:lenador', 'Leñador en polea', 'carga', 'maquina', 120]),
  ...familia(['pre:crunch-polea', 'Crunch en polea', 'carga', 'maquina', 120]),
  ...familia(['pre:hiperextension', 'Hiperextensión lumbar', 'carga', 'calistenia', 120]),
  ...familia(['pre:giros-rusos', 'Giros rusos', 'carga', 'calistenia', 120]),

  // Pliometría y transición
  ...familia(
    ['pre:saltos-cajon', 'Saltos al cajón', 'transicion', 'calistenia', 120],
    ['pre:saltos-cajon-una-pierna', 'Saltos al cajón a una pierna', 'transicion', 'calistenia', 120],
    ['pre:drop-jump', 'Salto en profundidad (drop jump)', 'transicion', 'calistenia', 120],
  ),
  ...familia(
    ['pre:saltos-vallas', 'Saltos de vallas (pies juntos)', 'transicion', 'calistenia', 120],
    ['pre:saltos-vallas-una-pierna', 'Saltos de vallas a una pierna', 'transicion', 'calistenia', 120],
  ),
  ...familia(
    ['pre:salto-vertical', 'Salto vertical', 'transicion', 'calistenia', 120],
    ['pre:saltos-rodillas-pecho', 'Saltos con rodillas al pecho', 'transicion', 'calistenia', 120],
    ['pre:pogos', 'Saltos de tobillo (pogos)', 'transicion', 'calistenia', 120],
  ),

  // Multilanzamientos (balón medicinal)
  ...familia(
    ['pre:balon-pase-pecho', 'Pase de pecho a la pared, dos brazos', 'transicion', 'peso_libre', 120],
    ['pre:balon-pecho-pared-uno', 'Pase de pecho a la pared, un brazo', 'transicion', 'peso_libre', 120],
    ['pre:balon-cabeza-pared', 'Lanzamiento por encima de la cabeza a la pared, dos brazos', 'transicion', 'peso_libre', 120],
    ['pre:balon-cabeza-pared-uno', 'Lanzamiento por encima de la cabeza a la pared, un brazo', 'transicion', 'peso_libre', 120],
    ['pre:balon-lateral-pared', 'Lanzamiento lateral a la pared', 'transicion', 'peso_libre', 120],
  ),
  ...familia(
    ['pre:balon-slam', 'Lanzamiento al suelo de frente', 'transicion', 'peso_libre', 120],
    ['pre:balon-suelo-lado', 'Lanzamiento al suelo de lado a lado', 'transicion', 'peso_libre', 120],
  ),
  ...familia(
    ['pre:balon-banco-pecho', 'Lanzamiento en banco hacia arriba, de pecho', 'transicion', 'peso_libre', 120],
    ['pre:balon-banco-cabeza', 'Lanzamiento en banco hacia arriba, por encima de la cabeza', 'transicion', 'peso_libre', 120],
    ['pre:balon-banco-pecho-uno', 'Lanzamiento en banco hacia arriba, de pecho a un brazo', 'transicion', 'peso_libre', 120],
    ['pre:balon-banco-cabeza-uno', 'Lanzamiento en banco hacia arriba, por encima de la cabeza a un brazo', 'transicion', 'peso_libre', 120],
  ),
];

/** Los bloques del anexo A, cada uno con el ejercicio por el que empieza. Son los rótulos de la lista, no un dato: no se guardan. */
const EMPIEZA_EN = {
  inferior: 'pre:sentadilla',
  olimpicos: 'pre:cargada',
  superior: 'pre:press-militar',
  mancuernas: 'pre:zancada',
  core: 'pre:flexiones',
  pliometria: 'pre:saltos-cajon',
  multilanzamientos: 'pre:balon-pase-pecho',
} as const;

export type BloqueGym = keyof typeof EMPIEZA_EN;

/** El bloque de cada predefinido de gimnasio, por su `id`. */
export const BLOQUE_DE_GYM: ReadonlyMap<string, BloqueGym> = (() => {
  const empiezan = new Map(Object.entries(EMPIEZA_EN).map(([bloque, id]) => [id as string, bloque as BloqueGym]));
  let bloque: BloqueGym = 'inferior';
  return new Map(PREDEFINIDOS_GYM.map(({ id }) => [id, (bloque = empiezan.get(id) ?? bloque)]));
})();
