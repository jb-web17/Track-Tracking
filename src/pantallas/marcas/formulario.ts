// El formulario de una marca, sin interfaz: lo que se escribe, lo que falta y la
// `Referencia` que sale (4.6). Los números se guardan como texto, tal como se
// escriben; se leen al guardar.
import { cifraParaCampo, leerAlturaValla, leerKg, leerMarca } from '../../dominio/formato';
import { MAX_DISTANCIA_M } from '../../dominio/carrera';
import { MULTIPLO_KG } from '../../dominio/gimnasio';
import { claveDe, leerClave, type CamposClave } from '../../dominio/marcas';
import { epley, redondearA } from '../../dominio/referencias';
import type { Ejercicio, Fecha, Gesto, Instante, Referencia, SeccionId, Vallas } from '../../dominio/tipos';
import { centesimasDe, cifrasDeTiempo } from '../tiempo';

/** Límite de la pantalla (contrato, 16). */
export const LIMITE_APOYOS = { min: 0, max: 60 } as const;

export interface FormularioMarca {
  seccion: SeccionId;
  ejercicio_id: string | null;
  // carrera
  distancia: string;
  conVallas: boolean;
  vallas_n: string;
  /** En cm: «91,4». */
  vallas_altura: string;
  /** En metros: «8,50». */
  vallas_separacion: string;
  // carrera y saltos
  clavos: boolean;
  // saltos
  apoyos: number;
  // lanzamientos
  peso_g: number | null;
  gesto: Gesto;
  /** Los kg o los metros, como se escriben; en carrera, las cifras del tiempo: «742». */
  valor: string;
  /** Se conserva al marcar «No la recuerdo», para volver a ella. */
  fecha: Fecha;
  sinFecha: boolean;
  origen: Referencia['origen'];
  nota: string;
}

export function marcaVacia(seccion: SeccionId, fecha: Fecha): FormularioMarca {
  return {
    seccion,
    ejercicio_id: null,
    distancia: '',
    conVallas: false,
    vallas_n: '',
    vallas_altura: '',
    vallas_separacion: '',
    clavos: true,
    apoyos: 0,
    peso_g: null,
    gesto: 'completo',
    valor: '',
    fecha,
    sinFecha: false,
    origen: 'entreno',
    nota: '',
  };
}

/** Otra sección: lo que identifica la marca y su valor empiezan de cero; la fecha, el origen y la nota se quedan. */
export function elegirSeccion(f: FormularioMarca, seccion: SeccionId): FormularioMarca {
  if (seccion === f.seccion) return f;
  const { fecha, sinFecha, origen, nota } = f;
  return { ...marcaVacia(seccion, fecha), sinFecha, origen, nota };
}

/** Un ejercicio: los apoyos, el peso y el gesto salen de él. */
export function elegirEjercicio(f: FormularioMarca, e: Ejercicio): FormularioMarca {
  return { ...f, ejercicio_id: e.id, apoyos: e.apoyos_defecto ?? 0, peso_g: e.peso_defecto_g ?? null, gesto: e.gesto_defecto ?? 'completo' };
}

export function moverApoyos(f: FormularioMarca, pasos: number, minimo: number): FormularioMarca {
  return { ...f, apoyos: Math.min(LIMITE_APOYOS.max, Math.max(minimo, f.apoyos + pasos)) };
}

// ---------- Abrir una marca que ya existe, u otra como ella ----------

/** Una nueva con lo que distingue a una clave ya puesto: el ejercicio o la distancia, el calzado, las vallas… */
export function marcaDeClave(seccion: SeccionId, clave: string, fecha: Fecha): FormularioMarca {
  const c = leerClave(seccion, clave);
  return {
    ...marcaVacia(seccion, fecha),
    ejercicio_id: c.ejercicio_id,
    distancia: c.distancia_m === null ? '' : String(c.distancia_m),
    clavos: c.clavos,
    apoyos: c.apoyos,
    peso_g: c.peso_g,
    gesto: c.gesto,
    ...(c.vallas
      ? { conVallas: true, vallas_n: String(c.vallas.n), vallas_altura: cifraParaCampo(c.vallas.altura_mm / 10, 1), vallas_separacion: cifraParaCampo(c.vallas.separacion_cm / 100, 2) }
      : {}),
  };
}

const textoDelValor = (ref: Referencia): string =>
  ref.seccion === 'carrera' ? cifrasDeTiempo(ref.valor) : ref.seccion === 'gym' ? cifraParaCampo(ref.valor, 2) : cifraParaCampo(ref.valor / 100, 2);

export function formularioDe(ref: Referencia, hoy: Fecha): FormularioMarca {
  return {
    ...marcaDeClave(ref.seccion, ref.clave, ref.fecha ?? hoy),
    valor: textoDelValor(ref),
    sinFecha: ref.fecha === null,
    origen: ref.origen,
    nota: ref.nota ?? '',
  };
}

// ---------- Leer lo escrito ----------

const enteroPositivo = (texto: string, max: number): number | null => {
  const n = /^\d+$/.test(texto.trim()) ? Number(texto) : 0;
  return n >= 1 && n <= max ? n : null;
};

/** Una distancia de carrera en metros, o `null` si no vale. */
export const leerDistancia = (texto: string): number | null => enteroPositivo(texto, MAX_DISTANCIA_M);

const positivo = (n: number | null): number | null => (n !== null && n > 0 ? n : null);

export const distanciaDe = (f: FormularioMarca): number | null => leerDistancia(f.distancia);

export function vallasDe(f: FormularioMarca): Vallas | null {
  const n = enteroPositivo(f.vallas_n, 50);
  const altura_mm = positivo(leerAlturaValla(f.vallas_altura));
  const separacion_cm = positivo(leerMarca(f.vallas_separacion));
  return n && altura_mm && separacion_cm ? { n, altura_mm, separacion_cm } : null;
}

/** Los kg escritos, en múltiplos de 0,25: «97,3» → 97,25. */
const kgDe = (texto: string): number | null => {
  const kg = leerKg(texto);
  return kg === null ? null : positivo(redondearA(kg, MULTIPLO_KG));
};

/** El valor en la unidad de la sección: kg, centésimas o cm. `null` si no se entiende o es 0. */
export function valorEscrito(f: FormularioMarca): number | null {
  if (f.seccion === 'gym') return kgDe(f.valor);
  return f.seccion === 'carrera' ? centesimasDe(f.valor) : positivo(leerMarca(f.valor));
}

export function claveEscrita(f: FormularioMarca): string | null {
  const vallas = f.conVallas ? vallasDe(f) : null;
  if (f.seccion === 'carrera' && f.conVallas && !vallas) return null;
  const campos: CamposClave = { ejercicio_id: f.ejercicio_id, distancia_m: distanciaDe(f), clavos: f.clavos, vallas, apoyos: f.apoyos, peso_g: f.peso_g, gesto: f.gesto };
  return claveDe(f.seccion, campos);
}

export type FaltaMarca = 'ejercicio' | 'distancia' | 'vallas' | 'valor' | 'fecha';

/** Lo primero que impide guardar, o `null` si ya se puede. */
export function loQueFalta(f: FormularioMarca, hoy: Fecha): FaltaMarca | null {
  if (f.seccion === 'carrera') {
    if (distanciaDe(f) === null) return 'distancia';
    if (f.conVallas && vallasDe(f) === null) return 'vallas';
  } else if (f.ejercicio_id === null) return 'ejercicio';
  if (valorEscrito(f) === null) return 'valor';
  if (!f.sinFecha && (f.fecha === '' || f.fecha > hoy)) return 'fecha';
  return null;
}

/**
 * La marca que se guarda, o `null` si falta algo. Una nueva es «a mano». Al
 * cambiar una que ya existe (a mano o suelta), también lo pasa a ser si cambian
 * su valor, su fecha o su clave; si solo cambian el origen o la nota, no (4.6).
 */
export function marcaDelFormulario(f: FormularioMarca, hoy: Fecha, id: string, ahora: Instante, original: Referencia | null = null): Referencia | null {
  const clave = claveEscrita(f);
  const valor = valorEscrito(f);
  if (clave === null || valor === null || loQueFalta(f, hoy) !== null) return null;
  const fecha = f.sinFecha ? null : f.fecha;
  const igual = original !== null && original.clave === clave && original.valor === valor && original.fecha === fecha;
  return {
    id: original?.id ?? id,
    creado_en: original?.creado_en ?? ahora,
    actualizado_en: ahora,
    seccion: f.seccion,
    clave,
    valor,
    metodo: igual ? original.metodo : 'manual',
    reps_test: igual ? original.reps_test : null,
    serie_id: null,
    origen: f.origen,
    fecha,
    nota: f.nota.trim() === '' ? null : f.nota.trim(),
    test_gym: igual ? original.test_gym : null,
    elecciones: igual ? original.elecciones : [],
  };
}

/** «¿No sabes tu RM?»: la estimada con Epley, redondeada a 0,25. `null` si falta algo. */
export function rmEstimado(reps: string, kg: string): number | null {
  const n = enteroPositivo(reps, 50);
  const peso = kgDe(kg);
  return n === null || peso === null ? null : redondearA(epley(peso, n), MULTIPLO_KG);
}
