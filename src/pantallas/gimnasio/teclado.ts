// El teclado propio de Gimnasio, sin interfaz: qué queda escrito en una casilla
// de kg o de reps al pulsar cada tecla y qué número vale.
import { leerKg, separadorDecimal } from '../../dominio/formato';
import { MULTIPLO_KG, PASO_KG } from '../../dominio/gimnasio';
import { redondearA } from '../../dominio/referencias';

export type Campo = 'kg' | 'reps';
export type Digito = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9';
export type Tecla = Digito | 'coma' | 'borrar' | 'mas' | 'menos';

export interface Casilla {
  /** Lo escrito, tal cual («97,5»). `null`: nada todavía, se ve lo del plan. */
  texto: string | null;
  /** Se acaba de entrar en la casilla: el primer dígito sustituye lo que hay. */
  estreno: boolean;
}

/** Caracteres que caben en cada casilla. */
const MAXIMO: Record<Campo, number> = { kg: 6, reps: 3 };
/** Los kg van de 0,25 en 0,25: con más decimales no se gana nada. */
const DECIMALES = 2;

/** Un número como se escribe en la casilla: sin separar los miles. */
export function escribir(valor: number): string {
  return String(valor).replace('.', separadorDecimal());
}

/** El número que vale lo escrito: reps enteras y kg al múltiplo de 0,25 más cercano (97,3 → 97,25). */
export function valorDe(texto: string, campo: Campo): number | null {
  if (campo === 'reps') return /^\d+$/.test(texto) ? Number(texto) : null;
  const kg = leerKg(texto);
  return kg === null ? null : redondearA(kg, MULTIPLO_KG);
}

/**
 * Pulsar una tecla. `visible` es el número que se ve en la casilla (lo escrito o
 * lo del plan; `null` si sale «—»): es de donde parten + y −.
 */
export function pulsar(casilla: Casilla, tecla: Tecla, campo: Campo, visible: number | null): Casilla {
  const coma = separadorDecimal();
  switch (tecla) {
    case 'mas':
    case 'menos': {
      const pasos = tecla === 'mas' ? 1 : -1;
      const nuevo = campo === 'kg' ? Math.max(0, (visible ?? 0) + pasos * PASO_KG) : Math.max(1, (visible ?? 0) + pasos);
      return poner(escribir(nuevo), true);
    }
    case 'borrar':
      return casilla.texto === null ? casilla : { texto: casilla.texto.slice(0, -1) || null, estreno: false };
    case 'coma': {
      const base = casilla.estreno ? '' : (casilla.texto ?? '');
      if (campo === 'reps' || base.includes(coma)) return casilla;
      return poner(`${base || '0'}${coma}`, false);
    }
    default: {
      const base = casilla.estreno ? '' : (casilla.texto ?? '');
      return poner(base === '0' ? tecla : base + tecla, false);
    }
  }

  /** Si no cabe, la tecla no hace nada. */
  function poner(texto: string, estreno: boolean): Casilla {
    const cabe = texto.length <= MAXIMO[campo] && (texto.split(coma)[1]?.length ?? 0) <= DECIMALES;
    return cabe ? { texto, estreno } : casilla;
  }
}
