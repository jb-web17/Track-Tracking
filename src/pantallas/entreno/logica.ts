// Lo que «Ver un entreno» dice con palabras, sin interfaz.
import { es, IDIOMA } from '../../textos/es';
import { llevaRitmo } from '../../dominio/carrera';
import {
  formatearCifraKg,
  formatearCifraMarca,
  formatearCifraTiempo,
  formatearDiaMesAnio,
  formatearDiferenciaMetros,
  formatearDiferenciaTiempo,
  formatearDiferenciaTiempoLargo,
  formatearDistancia,
  formatearDuracion,
  formatearFechaMediaAnio,
  formatearEntero,
  formatearKg,
  formatearMarca,
  formatearMinutosCorto,
  formatearPorcentaje,
  formatearTiempoLargo,
  mayusculaInicial,
} from '../../dominio/formato';
import { leerClave } from '../../dominio/marcas';
import { metodosElegibles, valorDeTest } from '../../dominio/referencias';
import type { Cifra, Juicio } from '../../dominio/resumen';
import type { Ejercicio, Fecha, SeriesDeTest, Sesion } from '../../dominio/tipos';
import type { EntrenoVisto, Intento, SerieVista, Tarjeta, TarjetaAlturas, TarjetaGym, TarjetaMedida } from '../../dominio/verEntreno';
import { dibujarSeries, type DibujoSeries } from '../graficos/series';
import { describirClave, nombreDeDistancia, textoValor } from '../marcas/logica';

const t = es.verEntreno;

// ---------- Cabecera ----------

/** «Lunes, 14 dic · Carga 3». */
export const subtitulo = (sesion: Sesion, { semana }: EntrenoVisto, hoy: Fecha): string =>
  t.partes([mayusculaInicial(formatearFechaMediaAnio(sesion.fecha, hoy)), ...(semana === null ? [] : [semana])]);

export function cifrasDeCabecera({ cifras: c }: EntrenoVisto): { nombre: string; valor: string }[] {
  const lista: [string, string | null][] = [
    [t.duracion, c.duracion_s === null ? null : formatearMinutosCorto(Math.round(c.duracion_s / 60))],
    [t.distancia, c.distancia_m === null ? null : formatearDistancia(c.distancia_m)],
    [t.volumen, c.volumen_kg === null ? null : formatearKg(c.volumen_kg)],
    [t.tests, c.tests === null ? null : formatearEntero(c.tests)],
    [t.series, c.series === 0 ? null : formatearEntero(c.series)],
    [t.rpe, c.rpe === null ? null : formatearEntero(c.rpe)],
  ];
  return lista.flatMap(([nombre, valor]) => (valor === null ? [] : [{ nombre, valor }]));
}

/** Una vez, arriba: con qué entreno se compara y cómo se leen los gráficos de carrera. */
export function explicacion({ comparadoCon, tarjetas }: EntrenoVisto, hoy: Fecha): string {
  const conGrafico = tarjetas.filter((x) => x.tipo === 'medida').filter(tieneGrafico);
  const gris = conGrafico.some((x) => x.anteriores.length > 0);
  return [
    ...(comparadoCon ? [t.comparado(formatearDiaMesAnio(comparadoCon.fecha, hoy), comparadoCon.tipo, gris)] : []),
    ...(conGrafico.some((x) => x.seccion === 'carrera') ? [t.masArriba] : []),
  ].join(' ');
}

// ---------- Las tarjetas ----------

/** Con una sola marca no hay nada que dibujar. */
export const tieneGrafico = ({ intentos }: TarjetaMedida): boolean => intentos.filter((i) => i.valor !== null).length > 1;

export interface CifraEscrita {
  /** «Media» o «Mejor». Vacío si es la única serie. */
  nombre: string;
  valor: string;
  diferencia: string | null;
  juicio: Juicio;
}

export interface TarjetaEscrita {
  nombre: string;
  /** Lo que la distingue y lo que se hizo: «4 series · 85 % · sin clavos». */
  detalle: string;
  /** Detrás del detalle, en saltos y lanzamientos: la media. */
  media: CifraEscrita | null;
  /** Arriba, a la derecha. `null` si no hay ninguna marca. */
  cifra: CifraEscrita | null;
}

const esLarga = (clave: string): boolean => llevaRitmo(leerClave('carrera', clave).distancia_m ?? 0);

function escribirCifra(tarjeta: TarjetaMedida | TarjetaAlturas, nombre: string, { valor, diferencia, juicio }: Cifra): CifraEscrita | null {
  if (valor === null) return null;
  const { seccion, clave } = tarjeta;
  const formatear = seccion !== 'carrera' ? formatearDiferenciaMetros : esLarga(clave) ? formatearDiferenciaTiempoLargo : formatearDiferenciaTiempo;
  return { nombre, valor: textoValor(seccion, clave, valor), diferencia: diferencia === null ? null : formatear(diferencia), juicio };
}

function escribirMedida(x: TarjetaMedida, detalles: string[]): Omit<TarjetaEscrita, 'nombre'> {
  const una = x.intentos.filter((i) => i.valor !== null).length === 1;
  if (x.seccion === 'carrera') {
    return {
      detalle: t.partes([
        t.numSeries(x.series),
        ...(x.sinTiempo > 0 ? [t.sinTiempo(x.sinTiempo)] : []),
        ...(x.intensidades.length > 0 ? [t.lista(x.intensidades.map((i) => formatearPorcentaje(i / 100)))] : []),
        ...detalles,
        ...(x.ritmo_s === null ? [] : [es.marcas.ritmo(formatearDuracion(Math.round(x.ritmo_s)))]),
      ]),
      media: null,
      cifra: escribirCifra(x, una ? '' : t.media, x.media),
    };
  }
  return {
    // Con gráfico, los nulos ya se ven en su sitio.
    detalle: t.partes([...detalles, ...(x.nulos > 0 && !tieneGrafico(x) ? [es.saltos.nulos(x.nulos)] : [])]),
    // Con una sola marca, la mejor y la media son la misma: la diferencia va con ella.
    media: una ? null : escribirCifra(x, t.media.toLocaleLowerCase(IDIOMA), x.media),
    cifra: una ? escribirCifra(x, '', x.media) : escribirCifra(x, t.mejor, { valor: x.mejor?.valor ?? null, anterior: null, diferencia: null, juicio: null }),
  };
}

export function escribirTarjeta(x: Tarjeta, ejercicios: readonly Ejercicio[]): TarjetaEscrita {
  if (x.tipo === 'gym') return { nombre: x.nombre, detalle: '', media: null, cifra: null };
  const { detalles } = describirClave(x.seccion, x.clave, ejercicios);
  if (x.tipo === 'alturas') {
    return { nombre: x.nombre, detalle: t.partes([...detalles, ...(x.intentos > 0 ? [t.validos(x.salvados, x.intentos)] : [])]), media: null, cifra: escribirCifra(x, t.mejor, x.mejor) };
  }
  return { nombre: x.seccion === 'carrera' ? nombreDeDistancia(x.clave) : x.nombre, ...escribirMedida(x, detalles) };
}

// ---------- Las series de una tarjeta ----------

/** Sin unidad: «8,05», «29:08,64», «6,40». */
function textoIntento({ seccion, clave }: TarjetaMedida, valor: number): string {
  if (seccion !== 'carrera') return formatearCifraMarca(valor);
  return esLarga(clave) ? formatearTiempoLargo(valor) : formatearCifraTiempo(valor);
}

export const dibujoDe = (x: TarjetaMedida): DibujoSeries =>
  dibujarSeries({ intentos: x.intentos, anteriores: x.anteriores, mejorId: x.mejor!.id, mejorEs: x.seccion === 'carrera' ? 'menor' : 'mayor', escribir: (v) => textoIntento(x, v) });

/** Todas, en orden, cuando no caben en el gráfico: «8,05», «Nulo»… */
export const intentosEscritos = (x: TarjetaMedida, intentos: readonly Intento[] = x.intentos): { id: string; texto: string }[] =>
  intentos.map(({ id, valor }) => ({ id, texto: valor === null ? es.estados.nulo : textoIntento(x, valor) }));

/** Lo que leen los lectores de pantalla en lugar del gráfico. */
export function descripcionDeGrafico(x: TarjetaMedida, nombre: string, comparadoCon: EntrenoVisto['comparadoCon'], hoy: Fecha): string {
  const valores = (intentos: readonly Intento[]) => intentosEscritos(x, intentos).map((i) => i.texto);
  return [
    t.graficoAria(nombre, valores(x.intentos)),
    ...(comparadoCon && x.anteriores.length > 0 ? [t.graficoAria(t.elDia(formatearDiaMesAnio(comparadoCon.fecha, hoy)), valores(x.anteriores))] : []),
  ].join(' ');
}

/** «12 × 102,5»; sin lastre, «12 reps». */
export const textoSerieGym = ({ reps, kg }: SerieVista): string => (kg === 0 ? es.gimnasio.reps(reps) : es.gimnasio.porKg(reps, formatearCifraKg(kg)));

/** «El 17 nov: 12 × 60 · 12 × 60 · 11 × 60» o «Igual que el 17 nov». */
export function textoAnteriorGym({ anteriores, igual }: TarjetaGym, comparadoCon: EntrenoVisto['comparadoCon'], hoy: Fecha): string | null {
  if (!comparadoCon || anteriores.length === 0) return null;
  const fecha = formatearDiaMesAnio(comparadoCon.fecha, hoy);
  return igual ? t.igualQue(fecha) : t.aquelDia(t.elDia(fecha), t.partes(anteriores.map(textoSerieGym)));
}

/** Lo que da un test de gimnasio: «RIR 2», «Con RIR 145 kg», «Sin RIR 137 kg». */
export function valoresDeTest(rm: SeriesDeTest): { nombre: string; valor: string | null }[] {
  const kg = (metodo: 'real' | 'epley' | 'epley_rir') => formatearKg(valorDeTest(rm, metodo)!);
  if (rm.estimado === null) return [{ nombre: es.marcas.lastre, valor: kg('real') }];
  if (rm.estimado.rir !== null)
    return [
      { nombre: es.gimnasio.rir(rm.estimado.rir), valor: null },
      { nombre: es.marcas.conRir, valor: kg('epley_rir') },
      { nombre: es.marcas.sinRir, valor: kg('epley') },
    ];
  // Una repetición sin RIR: el estimado es el mismo peso.
  if (metodosElegibles(rm).length === 1) return [{ nombre: es.rm.real, valor: kg('real') }];
  return [{ nombre: es.marcas.sinRir, valor: kg('epley') }];
}

/** «1,70 m» y «XO». */
export const filaDeAltura = ({ altura_cm, resultados }: Pick<TarjetaAlturas['filas'][number], 'altura_cm' | 'resultados'>) => ({
  altura: formatearMarca(altura_cm),
  saltos: resultados.map((r) => ({ simbolo: es.verticales.simbolos[r], salvado: r === 'salvado' })),
  cuantos: cuantosSaltos(resultados),
  aria: t.partes([formatearMarca(altura_cm), ...resultados.map((r) => es.estados[r]), ...(cuantosSaltos(resultados) ? [cuantosSaltos(resultados)] : [])]),
});

/** «3 de 4»: salvados y saltos. Vacío si la altura solo se pasó, porque no se saltó. */
function cuantosSaltos(resultados: TarjetaAlturas['filas'][number]['resultados']): string {
  const saltos = resultados.filter((r) => r !== 'pasado');
  return saltos.length === 0 ? '' : t.salvadosDe(saltos.filter((r) => r === 'salvado').length, saltos.length);
}

/** «Serie 3: molestia en el gemelo». */
export const textoNota = ({ seccion }: Tarjeta, { puesto, texto }: { puesto: number; texto: string }): string =>
  t.nota(seccion === 'gym' || seccion === 'carrera' ? t.serie(puesto) : es.saltos.intento(puesto), texto);
