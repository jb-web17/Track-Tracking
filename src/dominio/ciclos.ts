// Los ciclos, deducidos de las semanas de carga (4.3). No se guardan: si se
// corrige el tipo de una semana, su ciclo se corrige solo.
import { es } from '../textos/es';
import { diasEntre, primeroDelMes, sumarDias } from './fechas';
import { formatearAnio, formatearMes, mayusculaInicial } from './formato';
import { cicloDeFecha } from './semanas';
import type { Ciclo, Datos, Fecha, SemanaCarga } from './tipos';

/** Tras estas semanas seguidas sin definir (verano, lesión), lo siguiente es otro ciclo. */
const SEMANAS_SIN_DEFINIR = 4;

export interface CicloDeSemanas {
  /** El de un `Ciclo` guardado. Los deducidos no tienen: se llaman como su mes. */
  nombre: string | null;
  /** El día 1 del mes que le da nombre. */
  mes: Fecha;
  /** Sus semanas de carga, en orden. Al menos una. */
  semanas: SemanaCarga[];
}

/**
 * El mes en el que caen más días; si empatan, el primero. Mientras el ciclo es
 * más corto que la lista de tipos, cuenta como si fuera a durar tantas semanas
 * como tipos hay: así su nombre no cambia a mitad.
 */
function mesDe(semanas: readonly SemanaCarga[], minimo: number): Fecha {
  const primera = semanas[0]!.fecha_inicio;
  const dias = Math.max(diasEntre(primera, semanas.at(-1)!.fecha_inicio) + 7, minimo * 7);
  const porMes = new Map<Fecha, number>();
  for (let i = 0; i < dias; i++) {
    const mes = primeroDelMes(sumarDias(primera, i));
    porMes.set(mes, (porMes.get(mes) ?? 0) + 1);
  }
  return [...porMes].reduce((mejor, otro) => (otro[1] > mejor[1] ? otro : mejor))[0];
}

/**
 * Los ciclos que ya han empezado, en orden: el último es el de ahora. Empieza
 * uno al volver al primer tipo de `tipos_semana` después de haber pasado por
 * otro, o tras cuatro semanas sin definir. Lo demás puede ir en cualquier orden:
 * las semanas cambian según las competiciones.
 */
export function ciclosHasta(hoy: Fecha, { semanas, ciclos, ajustes }: Pick<Datos, 'semanas' | 'ciclos' | 'ajustes'>): CicloDeSemanas[] {
  const [primerTipo] = ajustes.tipos_semana;
  const grupos: { guardado: Ciclo | null; semanas: SemanaCarga[] }[] = [];

  for (const semana of semanas.filter((s) => s.fecha_inicio <= hoy).sort((a, b) => (a.fecha_inicio < b.fecha_inicio ? -1 : 1))) {
    const actual = grupos.at(-1);
    const previa = actual?.semanas.at(-1);
    const vuelve = semana.tipo === primerTipo && actual?.semanas.some((s) => s.tipo !== primerTipo);
    const corta = previa !== undefined && (vuelve || diasEntre(previa.fecha_inicio, semana.fecha_inicio) > 7 * SEMANAS_SIN_DEFINIR);

    let guardado = cicloDeFecha(ciclos, semana.fecha_inicio);
    if (guardado?.fecha_fin === null) {
      // Uno sin fecha de fin se corta como los demás, y ya no vuelve: si no, duraría para siempre.
      const empieza = previa === undefined || previa.fecha_inicio < guardado.fecha_inicio;
      const sigue = actual?.guardado === guardado && !corta;
      if (!empieza && !sigue) guardado = null;
    }

    // Dentro de uno guardado con sus dos fechas no corta nada: manda él.
    if (actual && actual.guardado === guardado && (!corta || guardado !== null)) actual.semanas.push(semana);
    else grupos.push({ guardado, semanas: [semana] });
  }

  return grupos.map((g) => ({ nombre: g.guardado?.nombre ?? null, mes: mesDe(g.semanas, ajustes.tipos_semana.length), semanas: g.semanas }));
}

/**
 * Cómo se llama uno de `ciclosHasta`: «Diciembre» y, si otro anterior ya se
 * llama igual, «Diciembre 2». Con `hoy`, los de hace un año o más llevan el año:
 * «Diciembre de 2025».
 */
export function nombreDeCiclo(ciclos: readonly CicloDeSemanas[], indice: number, hoy: Fecha | null = null): string {
  const { nombre, mes } = ciclos[indice]!;
  if (nombre !== null) return nombre;
  const puesto = ciclos.slice(0, indice + 1).filter((c) => c.nombre === null && c.mes === mes).length;
  const antiguo = hoy !== null && mes <= primeroDelMes(hoy, -12);
  return es.ciclos.nombre(mayusculaInicial(formatearMes(mes)), puesto, antiguo ? formatearAnio(mes) : null);
}
