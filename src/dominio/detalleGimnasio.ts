// El detalle de un ejercicio de gimnasio en Marcas (4.6 y 16, decisión 20), sin
// interfaz: de qué RM salen sus %, la tabla y la evolución de sus tests.
import { esCalistenia, rmDe } from './catalogo';
import { tarjetasDeMarcas, type TarjetaMarcas } from './marcas';
import { esAMano, pesoPlaneado, valorDeTest } from './referencias';
import type { Datos, Fecha, Referencia } from './tipos';

/** Los % de la tabla. */
export const PORCENTAJES = [70, 75, 80, 85, 90, 95] as const;

export interface FilaDeTabla {
  pct: number;
  kg: number;
}

/** Los kg de cada %, redondeados a 2,5 como el peso planeado (5.1). */
export const tablaDePorcentajes = (rm: number): FilaDeTabla[] => PORCENTAJES.map((pct) => ({ pct, kg: pesoPlaneado({ modo_plan: 'pct', valor_plan: pct }, rm)! }));

/** Los tests que caben en el gráfico con sus cifras. */
const EN_EL_GRAFICO = 6;

/** Un test en el gráfico. */
export interface PuntoEvolucion {
  id: string;
  fecha: Fecha | null;
  /** Con RIR si se apuntó; si no, sin él. `null`: no se sabe, o ningún test tiene uno distinto del real. */
  estimado: number | null;
  conRir: boolean;
  real: number | null;
}

function puntoDe({ id, fecha, test_gym, metodo, valor }: Referencia): PuntoEvolucion {
  // De un test del que no se sabe la serie solo queda el RM con el que se guardó.
  if (test_gym === null) return { id, fecha, conRir: false, estimado: metodo === 'real' ? null : valor, real: metodo === 'real' ? valor : null };
  const conRir = valorDeTest(test_gym, 'epley_rir');
  return { id, fecha, conRir: conRir !== null, estimado: conRir ?? valorDeTest(test_gym, 'epley'), real: test_gym.real.kg };
}

/**
 * Los seis últimos tests, del más antiguo al más reciente. Las marcas escritas a
 * mano no son tests. Con menos de dos, vacío: una línea con un punto no dice nada.
 * `marcas`: la más reciente primero, como en `TarjetaMarcas`.
 */
export function evolucionDe(marcas: readonly Referencia[], calistenia: boolean): PuntoEvolucion[] {
  const puntos = marcas.filter((r) => !esAMano(r)).slice(0, EN_EL_GRAFICO).reverse().map(puntoDe);
  if (puntos.length < 2) return [];
  const conEstimado = !calistenia && puntos.some((p) => p.estimado !== null && p.estimado !== p.real);
  return conEstimado ? puntos : puntos.map((p) => ({ ...p, estimado: null, conRir: false }));
}

export interface DetalleGimnasio {
  /** Sus propias marcas, o `null` si no tiene ninguna. */
  tarjeta: TarjetaMarcas | null;
  /** Sus kg son el lastre: sin tabla ni estimados (Epley no cuenta el peso corporal). */
  calistenia: boolean;
  /** El ejercicio del que salen sus %, si no son suyos (`rm_propio: false`). */
  porcentajesDe: string | null;
  /** La marca de la que salen: la vigente ahora. `null`, si ese ejercicio aún no tiene. */
  vigente: Referencia | null;
  /** Vacía en calistenia y sin RM. */
  tabla: FilaDeTabla[];
  evolucion: PuntoEvolucion[];
}

export function detalleDeGimnasio(datos: Pick<Datos, 'referencias' | 'sesiones' | 'ejercicios'>, ejercicioId: string): DetalleGimnasio {
  const deGym = tarjetasDeMarcas(datos).filter((x) => x.seccion === 'gym');
  const ejercicio = datos.ejercicios.find((e) => e.id === ejercicioId);
  const de = ejercicio ? rmDe(ejercicio, datos.ejercicios) : ejercicioId;
  const tarjeta = deGym.find((x) => x.clave === ejercicioId) ?? null;
  const vigente = deGym.find((x) => x.clave === de)?.principal ?? null;
  const calistenia = esCalistenia(datos.ejercicios, ejercicioId);
  return {
    tarjeta,
    calistenia,
    porcentajesDe: de === ejercicioId ? null : de,
    vigente,
    tabla: vigente && !calistenia ? tablaDePorcentajes(vigente.valor) : [],
    evolucion: evolucionDe(tarjeta?.marcas ?? [], calistenia),
  };
}
