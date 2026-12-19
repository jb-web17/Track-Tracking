// Lo que calcula la lista de ejercicios, sin interfaz: los grupos por sección,
// las familias que se despliegan, la búsqueda y la línea de datos de cada fila.
import { es, IDIOMA } from '../../textos/es';
import { normalizarNombre, seccionDeTipo } from '../../dominio/catalogo';
import { formatearPesoArtefacto } from '../../dominio/formato';
import { ROLES, SECCIONES, TIPOS_EJERCICIO, type Ejercicio, type SeccionId } from '../../dominio/tipos';

export type Filtro = 'todos' | SeccionId;
export const FILTROS: readonly Filtro[] = ['todos', ...SECCIONES];

/** Las secciones cuyos ejercicios ya se pueden añadir a un entreno. Crece con cada pantalla de sección. */
export const SECCIONES_HECHAS: ReadonlySet<SeccionId> = new Set(['gym']);

export const seAnade = (e: Ejercicio): boolean => SECCIONES_HECHAS.has(seccionDeTipo(e.tipo));

export interface Fila {
  ejercicio: Ejercicio;
  /** Cuelga del principal que tiene encima: sale sangrada. */
  esVariante: boolean;
  /** Solo en un principal con variantes que se pueda plegar: cuántas tiene y cuántas hay marcadas. */
  familia: { variantes: number; marcadas: number; abierta: boolean } | null;
}

export interface Grupo {
  seccion: SeccionId;
  /** Los ejercicios del grupo, también los que esconde una familia cerrada. */
  total: number;
  filas: Fila[];
}

export interface Vista {
  filtro: Filtro;
  busqueda: string;
  /** Los `id` de los principales con la familia desplegada, o `'todas'`. */
  abiertas: ReadonlySet<string> | 'todas';
  marcados: readonly string[];
}

const porNombre = new Intl.Collator(IDIOMA, { sensitivity: 'base', numeric: true });

/** En gimnasio, primero los principales; en lo demás, por tipo. A igualdad, por nombre. */
function comparar(a: Ejercicio, b: Ejercicio): number {
  const puesto = (e: Ejercicio) => (e.tipo === 'gym' ? ROLES.indexOf(e.rol ?? 'principal') : TIPOS_EJERCICIO.indexOf(e.tipo));
  return puesto(a) - puesto(b) || porNombre.compare(a.nombre, b.nombre);
}

/** Todas las palabras buscadas están en el nombre, en cualquier orden y sin contar mayúsculas ni acentos. */
export function coincide(e: Ejercicio, busqueda: string): boolean {
  const nombre = normalizarNombre(e.nombre);
  return normalizarNombre(busqueda)
    .split(' ')
    .every((p) => nombre.includes(p));
}

/**
 * La lista, por secciones y, dentro, por familias (4.2): el principal y debajo
 * sus variantes. Solo se pliegan las de gimnasio. Al buscar sale justo lo que
 * coincide, también las variantes de una familia cerrada. Los archivados no
 * salen. Una variante cuyo principal no sale (archivado o de otro tipo) va suelta.
 */
export function gruposDeLista(ejercicios: readonly Ejercicio[], vista: Vista): Grupo[] {
  const buscando = normalizarNombre(vista.busqueda) !== '';
  const visibles = ejercicios.filter((e) => !e.archivado && coincide(e, vista.busqueda));
  return SECCIONES.filter((s) => vista.filtro === 'todos' || vista.filtro === s)
    .map((seccion) => {
      const suyos = visibles.filter((e) => seccionDeTipo(e.tipo) === seccion);
      return { seccion, total: suyos.length, filas: filasDeFamilias(suyos, seccion === 'gym' && !buscando, vista) };
    })
    .filter((g) => g.total > 0);
}

function filasDeFamilias(ejercicios: readonly Ejercicio[], plegable: boolean, { abiertas, marcados }: Vista): Fila[] {
  const ids = new Set(ejercicios.map((e) => e.id));
  const cabezas = ejercicios.filter((e) => e.base_id === null || !ids.has(e.base_id)).sort(comparar);
  return cabezas.flatMap((cabeza): Fila[] => {
    const variantes = ejercicios.filter((e) => e.base_id === cabeza.id).sort(comparar);
    const abierta = !plegable || abiertas === 'todas' || abiertas.has(cabeza.id);
    const familia =
      plegable && abiertas !== 'todas' && variantes.length > 0
        ? { variantes: variantes.length, marcadas: variantes.filter((v) => marcados.includes(v.id)).length, abierta }
        : null;
    return [
      { ejercicio: cabeza, esVariante: false, familia },
      ...(abierta ? variantes.map((ejercicio): Fila => ({ ejercicio, esVariante: true, familia: null })) : []),
    ];
  });
}

/**
 * La línea de datos de una fila: «Principal · peso libre · % de Sentadilla a 90°»,
 * «Salto con carrera · 12 apoyos», «Pesos: 4 kg · 5 kg».
 */
export function datosDeEjercicio(e: Ejercicio, nombreDe: (id: string) => string | undefined): string {
  const t = es.ejercicios;
  switch (e.tipo) {
    case 'gym': {
      const deOtro = e.rm_de_id ? nombreDe(e.rm_de_id) : undefined;
      return t.partes([
        es.roles[e.rol ?? 'principal'],
        es.modalidades[e.modalidad ?? 'peso_libre'].toLocaleLowerCase(IDIOMA),
        ...(deOtro ? [t.porcentajeDe(deOtro)] : []),
      ]);
    }
    case 'carrera':
      return t.datosCarrera;
    case 'lanzamiento':
      return t.pesos(t.partes((e.pesos_g ?? []).map(formatearPesoArtefacto)));
    case 'salto_sin_carrera':
      return es.tiposEjercicio[e.tipo].nombre;
    case 'multisaltos':
      return t.partes([es.tiposEjercicio[e.tipo].nombre, t.saltos(e.apoyos_defecto ?? 0)]);
    default:
      return t.partes([es.tiposEjercicio[e.tipo].nombre, es.sesion.detalle.apoyos(e.apoyos_defecto ?? 0)]);
  }
}
