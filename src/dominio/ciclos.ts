// Los ciclos, deducidos de las semanas de carga (4.3). No se guardan: si se
// corrige el tipo de una semana, su ciclo se corrige solo.
import { diasEntre, primeroDelMes, sumarDias } from './fechas';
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
 * uno cuando el tipo vuelve atrás en `tipos_semana` o tras cuatro semanas sin
 * definir. Un tipo que ya no está en la lista no corta.
 */
export function ciclosHasta(hoy: Fecha, { semanas, ciclos, ajustes }: Pick<Datos, 'semanas' | 'ciclos' | 'ajustes'>): CicloDeSemanas[] {
  const tipos = ajustes.tipos_semana;
  const grupos: { guardado: Ciclo | null; semanas: SemanaCarga[] }[] = [];
  /** Por dónde va el ciclo en la lista de tipos. */
  let posicion = -1;

  for (const semana of semanas.filter((s) => s.fecha_inicio <= hoy).sort((a, b) => (a.fecha_inicio < b.fecha_inicio ? -1 : 1))) {
    const actual = grupos.at(-1);
    const previa = actual?.semanas.at(-1);
    const suya = tipos.indexOf(semana.tipo);
    const corta = previa !== undefined && ((suya >= 0 && suya < posicion) || diasEntre(previa.fecha_inicio, semana.fecha_inicio) > 7 * SEMANAS_SIN_DEFINIR);

    let guardado = cicloDeFecha(ciclos, semana.fecha_inicio);
    if (guardado?.fecha_fin === null) {
      // Uno sin fecha de fin se corta como los demás, y ya no vuelve: si no, duraría para siempre.
      const empieza = previa === undefined || previa.fecha_inicio < guardado.fecha_inicio;
      const sigue = actual?.guardado === guardado && !corta;
      if (!empieza && !sigue) guardado = null;
    }

    // Dentro de uno guardado con sus dos fechas no corta nada: manda él.
    if (actual && actual.guardado === guardado && (!corta || guardado !== null)) {
      actual.semanas.push(semana);
      if (suya >= 0) posicion = suya;
    } else {
      grupos.push({ guardado, semanas: [semana] });
      posicion = suya;
    }
  }

  return grupos.map((g) => ({ nombre: g.guardado?.nombre ?? null, mes: mesDe(g.semanas, tipos.length), semanas: g.semanas }));
}
