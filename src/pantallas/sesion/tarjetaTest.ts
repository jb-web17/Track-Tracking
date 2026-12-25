// Lo que dice la tarjeta de cada test en «Tus tests», sin interfaz (4.6).
import { es } from '../../textos/es';
import { formatearKg, formatearPorcentaje } from '../../dominio/formato';
import { testElegido, type EleccionTest, type TestSinMarca } from '../../dominio/marcasDeTest';
import { metodosElegibles, pesoPlaneado, valorDeTest } from '../../dominio/referencias';
import type { Datos, Fecha, MetodoRM } from '../../dominio/tipos';
import { textoValor, tituloDeClave } from '../marcas/logica';

const t = es.sesion.tests;

/** El % que se enseña de muestra: el más habitual al planear. */
const PCT_DE_MUESTRA = 80;

/** Uno de los botones de «Cambiar»: lo que queda elegido al tocarlo. */
export interface OpcionDeTest {
  clave: string;
  /** «121 kg» o «3 × 110 kg». */
  titulo: string;
  /** «Est. sin RIR» o «RIR 1». */
  nota: string;
  puesta: boolean;
  eleccion: EleccionTest;
}

export interface TarjetaTest {
  nombre: string;
  /** Lo que se guarda: «124,75 kg», «7,42 s». */
  valor: string;
  /** De dónde sale: «RM estimado con RIR · 3 × 110 kg». Vacío en lo que no es gimnasio. */
  detalle: string;
  /** «Tu 80 %: 100 kg», o de qué ejercicio salen sus %. */
  pie: { texto: string; valor: string } | null;
  /** Con qué RM se calculan los %. Vacío si no hay nada que elegir. */
  metodos: OpcionDeTest[];
  /** De qué serie sale el estimado. Vacío si no hay nada que elegir. */
  series: OpcionDeTest[];
}

/** Los nombres de los RM. «Estimado», a secas, si solo hay uno. */
const nombreRM = (nombres: Readonly<Record<MetodoRM | 'estimado', string>>, metodo: MetodoRM, elegibles: readonly MetodoRM[]): string =>
  nombres[metodo !== 'real' && elegibles.length === 2 ? 'estimado' : metodo];

/** `fecha`: la del entreno. Si ya hay una marca posterior, esta no cambia los pesos de ahora y no se habla de ellos. */
export function tarjetaDeTest(x: TestSinMarca, elegido: EleccionTest, fecha: Fecha, datos: Pick<Datos, 'ejercicios' | 'referencias'>): TarjetaTest {
  if (x.seccion !== 'gym') return { nombre: tituloDeClave(x.seccion, x.clave, datos.ejercicios), valor: textoValor(x.seccion, x.clave, x.valor), detalle: '', pie: null, metodos: [], series: [] };

  const { serie, test, metodo } = testElegido(x, elegido);
  const elegibles = metodosElegibles(test);
  const rm = valorDeTest(test, metodo)!;
  const hecho = (s: { reps: number; kg: number }) => es.gimnasio.porKg(s.reps, formatearKg(s.kg));
  const rmLargo = nombreRM(t.rm, metodo, elegibles);

  // Dos series iguales dan el mismo RM: sale una sola, la elegida si es una de ellas.
  const como = (s: typeof serie) => `${s.reps}|${s.kg}|${s.rir}`;
  const distintas = x.series.filter((s, i) => (como(s) === como(serie) ? s.id === serie.id : x.series.findIndex((o) => como(o) === como(s)) === i));

  let pie: TarjetaTest['pie'] = null;
  const hayPosterior = datos.referencias.some((r) => r.seccion === 'gym' && r.clave === x.id && r.fecha !== null && r.fecha > fecha);
  if (x.rmDe !== null) pie = { texto: t.salenDe(datos.ejercicios.find((e) => e.id === x.rmDe)?.nombre ?? x.rmDe), valor: '' };
  else if (!x.soloReal && !hayPosterior) pie = { texto: t.tuPorcentaje(formatearPorcentaje(PCT_DE_MUESTRA / 100)), valor: formatearKg(pesoPlaneado({ modo_plan: 'pct', valor_plan: PCT_DE_MUESTRA }, rm)!) };

  return {
    nombre: x.nombre,
    valor: formatearKg(rm),
    detalle: metodo === 'real' ? rmLargo : t.detalle(rmLargo, hecho(serie)),
    pie,
    // Si sus % salen de otro ejercicio, su RM no calcula nada: solo se elige la serie.
    metodos:
      elegibles.length > 1 && x.rmDe === null
        ? elegibles.map((m) => ({ clave: m, titulo: formatearKg(valorDeTest(test, m)!), nota: nombreRM(t.rmCorto, m, elegibles), puesta: m === metodo, eleccion: { metodo: m, serie_id: serie.id } }))
        : [],
    // En calistenia no hay estimado. Al cambiar de serie sigue el RM que se prefería; si solo estaba el real, se pasa al estimado, que es lo que se busca.
    series:
      distintas.length > 1 && !x.soloReal
        ? distintas.map((s) => ({ clave: s.id, titulo: hecho(s), nota: s.rir === null ? '' : es.gimnasio.rir(s.rir), puesta: s.id === serie.id, eleccion: { metodo: elegibles.length > 1 ? elegido.metodo : 'epley_rir', serie_id: s.id } }))
        : [],
  };
}
