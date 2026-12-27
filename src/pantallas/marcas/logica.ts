// Lo que Marcas dice con palabras y en qué orden lo enseña, sin interfaz: la
// lista, el detalle de gimnasio y las hojas.
import { es, IDIOMA } from '../../textos/es';
import { esCalistenia, PREDEFINIDOS } from '../../dominio/catalogo';
import { llevaRitmo, ritmo } from '../../dominio/carrera';
import {
  formatearAlturaValla,
  formatearDiaMesAnio,
  formatearDiferenciaKg,
  formatearDiferenciaMetros,
  formatearDiferenciaTiempo,
  formatearDiferenciaTiempoLargo,
  formatearDistancia,
  formatearDuracion,
  formatearKg,
  formatearMarca,
  formatearMetros,
  formatearPesoArtefacto,
  formatearTiempo,
  formatearTiempoLargo,
  mayusculaInicial,
} from '../../dominio/formato';
import type { LineaDeClaves, LineaMarcas } from '../../dominio/listaDeMarcas';
import { leerClave, type AvisoRM, type MejorEnEntreno, type TarjetaMarcas } from '../../dominio/marcas';
import { esAMano, metodosElegibles, valorDeTest } from '../../dominio/referencias';
import { esMejor } from '../../dominio/series';
import { SECCIONES, type Ejercicio, type Fecha, type MetodoRM, type Referencia, type SeccionId, type SeriesDeTest } from '../../dominio/tipos';
import { gruposDeLista, textoApoyos } from '../ejercicios/logica';

const t = es.marcas;

// ---------- El nombre y el valor de una marca ----------

/** Desde 1000 m, un tiempo va sin «,00», con horas y con su ritmo. */
const esLarga = (clave: string): boolean => llevaRitmo(leerClave('carrera', clave).distancia_m ?? 0);

/** El valor con la unidad de su sección: «125 kg», «7,45 s», «46:50», «6,52 m». */
export function textoValor(seccion: SeccionId, clave: string, valor: number): string {
  if (seccion === 'gym') return formatearKg(valor);
  if (seccion === 'carrera') return esLarga(clave) ? formatearTiempoLargo(valor) : formatearTiempo(valor);
  return formatearMarca(valor);
}

/** Lo que ha cambiado: «+4,75 kg», «-0,06 s», «+0,08 m». */
function textoCambio(seccion: SeccionId, clave: string, cambio: number): string {
  if (seccion === 'gym') return formatearDiferenciaKg(cambio);
  if (seccion === 'carrera') return esLarga(clave) ? formatearDiferenciaTiempoLargo(cambio) : formatearDiferenciaTiempo(cambio);
  return formatearDiferenciaMetros(cambio);
}

/** «4:41 /km». */
export const textoRitmo = (tiempo_cs: number, distancia_m: number): string => t.ritmo(formatearDuracion(Math.round(ritmo(tiempo_cs, distancia_m))));

const clavos = (c: boolean) => (c ? es.sesion.detalle.conClavos : es.sesion.detalle.sinClavos);

/** Qué marca es, con todo lo que la distingue de las demás: «Salto de longitud» y «12 apoyos», «con clavos». */
export function describirClave(seccion: SeccionId, clave: string, ejercicios: readonly Ejercicio[]): { nombre: string; detalles: string[] } {
  const c = leerClave(seccion, clave);
  if (seccion === 'carrera') {
    const distancia = formatearMetros(c.distancia_m ?? 0);
    if (!c.vallas) return { nombre: distancia, detalles: [clavos(c.clavos)] };
    const { n, altura_mm, separacion_cm } = c.vallas;
    return { nombre: t.conVallas(distancia), detalles: [t.vallas(n, formatearAlturaValla(altura_mm), formatearMarca(separacion_cm)), clavos(c.clavos)] };
  }
  const ejercicio = ejercicios.find((e) => e.id === c.ejercicio_id);
  const nombre = ejercicio?.nombre ?? PREDEFINIDOS.find((p) => p.id === c.ejercicio_id)?.nombre ?? clave;
  switch (seccion) {
    case 'gym':
      return { nombre, detalles: [] };
    case 'horiz':
    case 'vert':
      return { nombre, detalles: [...textoApoyos(ejercicio?.tipo, c.apoyos), clavos(c.clavos)] };
    case 'lanz':
      return { nombre, detalles: [formatearPesoArtefacto(c.peso_g ?? 0), es.gestos[c.gesto].toLocaleLowerCase(IDIOMA)] };
  }
}

/** «60 m · con clavos». */
export function tituloDeClave(seccion: SeccionId, clave: string, ejercicios: readonly Ejercicio[]): string {
  const { nombre, detalles } = describirClave(seccion, clave, ejercicios);
  return t.partes([nombre, ...detalles]);
}

/** Para dentro de una frase: «sentadilla a 90°», «60 m con clavos», «salto de longitud (12 apoyos · con clavos)». */
export function claveEnFrase(seccion: SeccionId, clave: string, ejercicios: readonly Ejercicio[]): string {
  const { nombre, detalles } = describirClave(seccion, clave, ejercicios);
  if (seccion === 'carrera') return [nombre, ...detalles.slice(0, -1).map((d) => `(${d})`), detalles.at(-1)].join(' ');
  const minuscula = nombre.charAt(0).toLocaleLowerCase(IDIOMA) + nombre.slice(1);
  return detalles.length > 0 ? `${minuscula} (${t.partes(detalles)})` : minuscula;
}

/** Un RM de los que se pueden elegir en un test de gimnasio. */
export interface OpcionRM {
  metodo: MetodoRM;
  /** «Real» y «Estimado» o, si se puede elegir entre los dos, «Estimado sin RIR» y «Estimado con RIR». */
  nombre: string;
  valor: string;
}

export function opcionesRM(test: SeriesDeTest): OpcionRM[] {
  const metodos = metodosElegibles(test);
  return metodos.map((metodo) => ({
    metodo,
    nombre: metodo !== 'real' && metodos.length === 2 ? es.rm.estimado : es.rm[metodo],
    valor: formatearKg(valorDeTest(test, metodo) ?? test.real.kg),
  }));
}

// ---------- La lista ----------

/** Los saltos horizontales y los verticales, juntos: es lo único que cambia de los filtros de la lista de ejercicios. */
export type FiltroMarcas = 'todos' | 'gym' | 'carrera' | 'saltos' | 'lanz';
export const FILTROS_MARCAS: readonly FiltroMarcas[] = ['todos', 'gym', 'carrera', 'saltos', 'lanz'];

export const seccionesDe = (filtro: FiltroMarcas): readonly SeccionId[] =>
  filtro === 'todos' ? SECCIONES : filtro === 'saltos' ? ['horiz', 'vert'] : [filtro];

export const nombreDeFiltro = (filtro: FiltroMarcas): string => (filtro === 'todos' ? t.todas : filtro === 'saltos' ? t.saltosFiltro : es.secciones[filtro]);

export interface GrupoMarcas {
  seccion: SeccionId;
  lineas: LineaMarcas[];
}

/**
 * Las líneas por secciones. Los ejercicios van en el orden de su lista (los
 * archivados, en su sitio). Carrera, por distancia, primero sin vallas; los
 * rodajes, al final.
 */
export function gruposDeMarcas(lineas: readonly LineaMarcas[], ejercicios: readonly Ejercicio[], filtro: FiltroMarcas): GrupoMarcas[] {
  const enLista = gruposDeLista(ejercicios.map((e) => ({ ...e, archivado: false })), { filtro: 'todos', busqueda: '', abiertas: 'todas', marcados: [] });
  const puesto = new Map(enLista.flatMap((g) => g.filas).map((f, i) => [f.ejercicio.id, i]));
  const orden = (x: LineaMarcas): [number, number] => {
    if (x.tipo === 'rodajes') return [Infinity, 0];
    const { ejercicio_id, distancia_m, vallas } = leerClave(x.seccion, x.tarjetas[0]!.clave);
    return x.seccion === 'carrera' ? [distancia_m ?? 0, vallas ? 1 : 0] : [puesto.get(ejercicio_id ?? '') ?? puesto.size, 0];
  };
  const comparar = (a: LineaMarcas, b: LineaMarcas): number => {
    const [x, y] = [orden(a), orden(b)];
    return x[0] === y[0] ? x[1] - y[1] : x[0] - y[0];
  };
  return seccionesDe(filtro)
    .map((seccion) => ({ seccion, lineas: lineas.filter((x) => x.seccion === seccion).sort(comparar) }))
    .filter((g) => g.lineas.length > 0);
}

/** Desde aquí, una distancia se dice en km. */
const DESDE_KM = 10_000;

/** «60 m», «60 m vallas», «10 km». */
export function nombreDeDistancia(clave: string): string {
  const { distancia_m, vallas } = leerClave('carrera', clave);
  return !vallas && (distancia_m ?? 0) >= DESDE_KM ? formatearDistancia(distancia_m!) : describirClave('carrera', clave, []).nombre;
}

/** El ejercicio o la distancia: «Sentadilla a 90°», «60 m», «60 m vallas», «10 km», «Rodajes». */
export function nombreDeLinea(linea: LineaMarcas, ejercicios: readonly Ejercicio[]): string {
  if (linea.tipo === 'rodajes') return t.rodajes;
  const { clave } = linea.tarjetas[0]!;
  return linea.seccion === 'carrera' ? nombreDeDistancia(clave) : describirClave(linea.seccion, clave, ejercicios).nombre;
}

export interface LineaEscrita {
  nombre: string;
  /** Lo que la distingue: «Con clavos · 9 dic», «Estimado con RIR · real 110 kg». */
  datos: string;
  valor: string;
  /** Lo que ha mejorado o, si no hay con qué comparar, «Primer test» o «Primera marca». */
  cambio: string;
  mejora: boolean;
}

/** En gimnasio: con qué RM van los % y, al lado, el otro. */
function datosDeRM(ref: Referencia, calistenia: boolean): string[] {
  if (esAMano(ref)) return [t.aMano];
  if (calistenia) return [t.lastre];
  const opciones = ref.test_gym ? opcionesRM(ref.test_gym) : [];
  const elegida = opciones.find((o) => o.metodo === ref.metodo);
  if (!elegida) return [es.rm[ref.metodo as MetodoRM]];
  const otra = ref.metodo === 'real' ? (opciones.length > 1 ? opciones.at(-1) : undefined) : opciones[0];
  return [elegida.nombre, ...(otra ? [(ref.metodo === 'real' ? t.yEstimado : t.yReal)(otra.valor)] : [])];
}

function datosDeClaves({ seccion, tarjetas, valor, fecha }: LineaDeClaves, ejercicios: readonly Ejercicio[], hoy: Fecha): string {
  const { clave, principal } = tarjetas[0]!;
  if (seccion === 'gym') return t.partes(datosDeRM(principal!, esCalistenia(ejercicios, clave)));
  const { detalles } = describirClave(seccion, clave, ejercicios);
  if (seccion !== 'carrera') return mayusculaInicial(t.partes(detalles));
  const cuando = fecha === null ? t.sinFecha : formatearDiaMesAnio(fecha, hoy);
  const { distancia_m } = leerClave('carrera', clave);
  return mayusculaInicial(t.partes([...detalles, cuando, ...(esLarga(clave) ? [textoRitmo(valor, distancia_m!)] : [])]));
}

export function escribirLinea(linea: LineaMarcas, ejercicios: readonly Ejercicio[], hoy: Fecha): LineaEscrita {
  const nombre = nombreDeLinea(linea, ejercicios);
  if (linea.tipo === 'rodajes') {
    const { distancia_m, tiempo_cs, fecha } = linea.rodaje;
    const datos = t.partes([formatearDiaMesAnio(fecha, hoy), ...(tiempo_cs === null ? [] : [textoRitmo(tiempo_cs, distancia_m)])]);
    return { nombre, datos, valor: formatearDistancia(distancia_m), cambio: t.masLargo, mejora: false };
  }
  const { seccion, valor, cambio } = linea;
  const { clave, principal } = linea.tarjetas[0]!;
  const primera = seccion === 'gym' && !esAMano(principal!) ? t.primerTest : t.primeraMarca;
  return {
    nombre,
    datos: datosDeClaves(linea, ejercicios, hoy),
    valor: textoValor(seccion, clave, valor),
    cambio: cambio === null ? primera : textoCambio(seccion, clave, cambio),
    mejora: cambio !== null && (seccion === 'carrera' ? cambio < 0 : cambio > 0),
  };
}

// ---------- Las marcas de una clave ----------

/** La mejor, de las guardadas y de los entrenos: «7,42 s». */
export function textoPrincipal({ seccion, clave, principal, enEntreno }: TarjetaMarcas): string {
  const valores = [principal, enEntreno].flatMap((m) => (m ? [m.valor] : []));
  return textoValor(seccion, clave, valores.reduce((a, b) => (esMejor(b, a, seccion === 'carrera' ? 'menor' : 'mayor') ? b : a)));
}

/** Debajo del valor: «9 dic · test · estimada · de un entreno». */
export function detalleDeMarca(ref: Referencia, hoy: Fecha): string {
  return t.partes([
    ref.fecha === null ? t.sinFecha : formatearDiaMesAnio(ref.fecha, hoy),
    es.origenes[ref.origen].toLocaleLowerCase(IDIOMA),
    ...(ref.metodo === 'epley' ? [t.estimada] : ref.metodo === 'epley_rir' ? [t.estimadaConRir] : []),
    ...(ref.serie_id !== null ? [t.deUnEntreno] : []),
    ...(ref.nota ? [ref.nota] : []),
  ]);
}

/** Al lado del valor de la mejor hecha en un entreno: «7 dic · mejor en un entreno». */
export const textoEnEntreno = (m: MejorEnEntreno, hoy: Fecha): string => t.partes([formatearDiaMesAnio(m.fecha, hoy), t.enEntreno]);

/** Cuántos nombres se dicen antes de «y 3 más». */
const NOMBRES = 2;

/** «Da los % de: Sentadilla profunda, Media sentadilla y 3 más», o `null` si solo lo usa él. */
export function textoUsan(usan: readonly Ejercicio[]): string | null {
  if (usan.length === 0) return null;
  const nombres = usan.map((e) => e.nombre);
  return t.daLosPct(nombres.length <= NOMBRES + 1 ? nombres : nombres.slice(0, NOMBRES), nombres.length <= NOMBRES + 1 ? 0 : nombres.length - NOMBRES);
}

// ---------- El detalle de gimnasio ----------

/** Los RM entre los que se elige, como en `opcionesRM`. Con RIR 0 se dice, porque los dos estimados son el mismo. */
export function opcionesDeDetalle(test: SeriesDeTest): OpcionRM[] {
  const opciones = opcionesRM(test);
  return opciones.length === 2 && test.estimado?.rir === 0 ? opciones.map((o) => (o.metodo === 'real' ? o : { ...o, nombre: t.partes([o.nombre, es.gimnasio.rir(0)]) })) : opciones;
}

/** Cómo se llama el RM de una marca que no tiene entre qué elegir. */
export const nombreDeRM = (ref: Referencia): string => (ref.metodo === 'manual' ? t.aMano : es.rm[ref.metodo]);

export interface FilaDeMarca {
  /** «3 × 110 kg · RIR 0» o «Escrito a mano». */
  hecho: string;
  /** «22 dic», con el RM real si viene de otra serie y la nota. */
  detalle: string;
  valores: { nombre: string; valor: string }[];
}

/** Una marca en la lista de «Tests»: qué serie, cuándo y sus RM. */
export function filaDeMarca(ref: Referencia, calistenia: boolean, hoy: Fecha): FilaDeMarca {
  const { test_gym, metodo, valor, reps_test, origen } = ref;
  const fecha = ref.fecha === null ? t.sinFecha : formatearDiaMesAnio(ref.fecha, hoy);
  const nota = ref.nota ? [ref.nota] : [];
  if (test_gym === null) {
    // Escrita a mano, o de un test del que ya no se sabe la serie.
    const [hecho, nombre] = metodo === 'manual' ? [t.aMano, t.rm] : [reps_test === null ? es.origenes.test : es.gimnasio.reps(reps_test), es.rm[metodo]];
    const deDonde = metodo === 'manual' && origen !== 'entreno' ? [es.origenes[origen].toLocaleLowerCase(IDIOMA)] : [];
    return { hecho, detalle: t.partes([fecha, ...deDonde, ...nota]), valores: [{ nombre: calistenia ? t.lastre : nombre, valor: formatearKg(valor) }] };
  }
  const { real } = test_gym;
  const estimado = calistenia ? null : test_gym.estimado;
  const serie = estimado ?? real;
  const kg = (m: MetodoRM) => formatearKg(valorDeTest(test_gym, m)!);
  const valores = !estimado
    ? [{ nombre: calistenia ? t.lastre : es.rm.real, valor: kg('real') }]
    : estimado.rir !== null
      ? [{ nombre: t.conRir, valor: kg('epley_rir') }, { nombre: t.sinRir, valor: kg('epley') }]
      : [{ nombre: metodosElegibles(test_gym).length === 1 ? es.rm.real : es.rm.estimado, valor: kg('epley') }];
  return {
    hecho: t.partes([es.gimnasio.porKg(serie.reps, formatearKg(serie.kg)), ...(estimado && estimado.rir !== null ? [es.gimnasio.rir(estimado.rir)] : [])]),
    detalle: t.partes([fecha, ...(real.kg !== serie.kg ? [t.yReal(formatearKg(real.kg))] : []), ...nota]),
    valores,
  };
}

// ---------- Lo que se dice antes de guardar ----------

export function textoAviso(a: AvisoRM, hoy: Fecha): string {
  switch (a.tipo) {
    case 'en_curso':
      return t.avisos.enCurso(a.pendientes, a.hechas, a.kg === null ? null : formatearKg(a.kg));
    case 'no_cuenta':
      return t.avisos.noCuenta(formatearDiaMesAnio(a.fecha, hoy));
    case 'sigue_otro':
      return t.avisos.sigueOtro(formatearKg(a.rm.valor), a.rm.fecha === null ? null : formatearDiaMesAnio(a.rm.fecha, hoy));
  }
}
