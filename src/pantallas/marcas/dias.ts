// Lo que dice con palabras el detalle de carrera, saltos y lanzamientos, y entre
// qué claves se puede cambiar, sin interfaz. El cálculo está en dominio/diaADia.ts
// y dominio/detalle.ts.
import { es, IDIOMA } from '../../textos/es';
import { llevaRitmo } from '../../dominio/carrera';
import { nombreDeCiclo, type CicloDeSemanas } from '../../dominio/ciclos';
import { medidaDe, type FilaDetalle, type Medida, type Periodo, type Rodaje, type Vista } from '../../dominio/detalle';
import type { DiaDeMarca, SerieDeDia } from '../../dominio/diaADia';
import { temporadaDe } from '../../dominio/fechas';
import {
  formatearCifraMarca,
  formatearCifraTiempo,
  formatearDiaMesAnio,
  formatearDiferenciaMetros,
  formatearDiferenciaSegundos,
  formatearDiferenciaTiempo,
  formatearDistancia,
  formatearDuracion,
  formatearFechaMediaAnio,
  formatearMes,
  formatearPorcentaje,
  formatearRangoDias,
  formatearTiempoLargo,
  mayusculaInicial,
} from '../../dominio/formato';
import { leerClave, type TarjetaMarcas } from '../../dominio/marcas';
import type { Juicio } from '../../dominio/resumen';
import { esMejor } from '../../dominio/series';
import type { Ajustes, Ejercicio, Fecha } from '../../dominio/tipos';
import { textoPertiga } from '../verticales/logica';
import { describirClave, textoRitmo, textoValor } from './logica';

const t = es.marcas.dias;
const partes = es.marcas.partes;

// ---------- Entre qué claves se puede cambiar ----------

export interface OpcionClave {
  clave: string;
  nombre: string;
}

export interface Opciones {
  /** Los apoyos, los pesos o, en vallas, la altura y la separación. Vacía si solo hay una. */
  variantes: (OpcionClave & { elegida: boolean })[];
  /** Con clavos o sin ellos; en lanzamientos, el gesto. */
  forma: string;
  /** La misma variante de la otra forma, si se ha hecho. */
  otra: OpcionClave | null;
}

/** De las claves de una línea, las que se ofrecen al mirar una. En todas, lo último es la forma. */
export function opcionesDeClave(tarjetas: readonly TarjetaMarcas[], clave: string, ejercicios: readonly Ejercicio[]): Opciones {
  const todas = tarjetas.map((x) => {
    const { detalles } = describirClave(x.seccion, x.clave, ejercicios);
    const { apoyos, peso_g, vallas } = leerClave(x.seccion, x.clave);
    const orden = vallas ? vallas.altura_mm : (peso_g ?? apoyos);
    return { clave: x.clave, variante: partes(detalles.slice(0, -1)), forma: detalles.at(-1) ?? '', orden };
  });
  const esta = todas.find((x) => x.clave === clave) ?? todas[0]!;
  const nombres = [...new Set([...todas].sort((a, b) => a.orden - b.orden).map((x) => x.variante))];
  const otra = todas.find((x) => x.variante === esta.variante && x.forma !== esta.forma);
  return {
    variantes:
      nombres.length < 2
        ? []
        : nombres.map((nombre) => {
            const suyas = todas.filter((x) => x.variante === nombre);
            return { nombre, clave: (suyas.find((x) => x.forma === esta.forma) ?? suyas[0]!).clave, elegida: nombre === esta.variante };
          }),
    forma: mayusculaInicial(esta.forma),
    otra: otra ? { clave: otra.clave, nombre: mayusculaInicial(otra.forma) } : null,
  };
}

// ---------- La mejor marca, arriba ----------

export interface MejorEscrita {
  titulo: string;
  /** «23 dic», «6 dic · test», «18 oct · test · 4:41 /km». */
  detalle: string;
  valor: string;
}

export function escribirMejor({ seccion, clave, principal, enEntreno }: TarjetaMarcas, hoy: Fecha): MejorEscrita {
  const ganaEntreno = enEntreno !== null && (principal === null || esMejor(enEntreno.valor, principal.valor, seccion === 'carrera' ? 'menor' : 'mayor'));
  const mejor = ganaEntreno ? enEntreno : principal!;
  const { distancia_m } = leerClave(seccion, clave);
  return {
    titulo: t.mejorMarca,
    detalle: partes([
      mejor.fecha === null ? es.marcas.sinFecha : formatearDiaMesAnio(mejor.fecha, hoy),
      ...(ganaEntreno || principal!.origen === 'entreno' ? [] : [es.origenes[principal!.origen].toLocaleLowerCase(IDIOMA)]),
      ...(seccion === 'carrera' && llevaRitmo(distancia_m ?? 0) ? [textoRitmo(mejor.valor, distancia_m!)] : []),
    ]),
    valor: textoValor(seccion, clave, mejor.valor),
  };
}

export const escribirMasLargo = ({ distancia_m, tiempo_cs, fecha }: Rodaje, hoy: Fecha): MejorEscrita => ({
  titulo: es.marcas.masLargo,
  detalle: partes([formatearDiaMesAnio(fecha, hoy), ...(tiempo_cs === null ? [] : [formatearTiempoLargo(tiempo_cs), textoRitmo(tiempo_cs, distancia_m)])]),
  valor: formatearDistancia(distancia_m),
});

// ---------- El periodo ----------

const enFrase = (ciclos: readonly CicloDeSemanas[], i: number, hoy: Fecha): string => {
  const nombre = nombreDeCiclo(ciclos, i, hoy);
  return ciclos[i]!.nombre === null ? nombre.charAt(0).toLocaleLowerCase(IDIOMA) + nombre.slice(1) : nombre;
};

export interface PeriodoEscrito {
  /** Encima de la tabla: «Cada carga, frente a noviembre». */
  titulo: string;
  /** En su lugar, si no hay nada: «Sin datos en noviembre». */
  vacio: string;
}

export function escribirPeriodo(
  { periodo, ciclo }: { periodo: Periodo; ciclo: number | null },
  filas: readonly FilaDetalle[],
  { ciclos, hoy, mesInicio }: { ciclos: readonly CicloDeSemanas[]; hoy: Fecha; mesInicio: number },
): PeriodoEscrito {
  const compara = filas.some((f) => f.cifra.diferencia !== null);
  if (periodo.tipo === 'temporada') {
    const suya = temporadaDe(periodo.tramos[0]!.desde, mesInicio);
    return {
      titulo: compara ? t.frenteAlAnterior(t.cadaMes) : t.cadaMes,
      vacio: suya === temporadaDe(hoy, mesInicio) ? t.sinDatosTemporada : t.sinDatosEnTemporada(suya),
    };
  }
  if (ciclo === null) return { titulo: t.cadaSemana, vacio: t.sinDatosUltimoMes };
  return { titulo: compara ? t.frenteA(t.cadaCarga, enFrase(ciclos, ciclo - 1, hoy)) : t.cadaCarga, vacio: t.sinDatosEn(enFrase(ciclos, ciclo, hoy)) };
}

// ---------- Las cifras ----------

const esRodajes = (vista: Vista): vista is 'rodajes' => vista === 'rodajes';

/** Un valor en la medida de la vista: «7,28 s», «4:51 /km», «1,85 m». */
export function textoMedida(vista: Vista, valor: number): string {
  if (medidaDe(vista) === 'ritmo') return es.marcas.ritmo(formatearDuracion(Math.round(valor)));
  return esRodajes(vista) ? '' : textoValor(vista.seccion, vista.clave, Math.round(valor));
}

const CON: Record<Medida, (valor: string) => string> = { media: t.conMedia, mejor: t.conMejor, ritmo: (v) => v };

function textoDiferencia(vista: Vista, n: number): string {
  if (n === 0) return t.igual;
  if (medidaDe(vista) === 'ritmo') return t.difRitmo(formatearDiferenciaSegundos(n));
  return !esRodajes(vista) && vista.seccion === 'carrera' ? formatearDiferenciaTiempo(n) : formatearDiferenciaMetros(n);
}

const textoIntensidades = (intensidades: readonly number[]): string[] =>
  intensidades.length === 0 ? [] : [es.verEntreno.lista(intensidades.map((i) => formatearPorcentaje(i / 100)))];

// ---------- La tabla ----------

export interface FilaEscrita {
  nombre: string;
  /** «6 series · 85 %», «5 válidos · 1 nulo», «1 test». */
  detalle: string;
  /** «Media 20,41 s», «4:51 /km», «Test · 18,10 s». Vacía si no hubo ninguna marca. */
  valor: string;
  /** El valor es de un test: va en gris. */
  deTest: boolean;
  /** Vacía si no hay con qué comparar. */
  diferencia: string;
  juicio: Juicio;
}

function detalleDeFila({ cuenta, test, tests }: FilaDetalle, vista: Vista): string[] {
  const { conMarca, sinMarca, carrera } = cuenta;
  if (test) return [t.tests(tests), ...(esRodajes(vista) ? [formatearTiempoLargo(test.valor)] : [])];
  if (carrera) {
    const veces = conMarca + sinMarca;
    return [
      medidaDe(vista) === 'ritmo' ? t.veces(veces) : es.verEntreno.numSeries(veces),
      ...(sinMarca > 0 ? [es.verEntreno.sinTiempo(sinMarca)] : []),
      ...(medidaDe(vista) === 'ritmo' && carrera.tiempo_cs !== null ? [formatearTiempoLargo(carrera.tiempo_cs)] : []),
      ...textoIntensidades(carrera.intensidades),
    ];
  }
  if (medidaDe(vista) === 'mejor') return [es.verEntreno.validos(conMarca, conMarca + sinMarca)];
  return [t.validos(conMarca), ...(sinMarca > 0 ? [es.saltos.nulos(sinMarca)] : [])];
}

/** Una fila por semana o por mes. Dos semanas del mismo tipo se distinguen por sus días. */
export function escribirFilas(filas: readonly FilaDetalle[], vista: Vista, periodo: Periodo): FilaEscrita[] {
  return filas.map((f) => {
    const { desde, hasta, tipo } = f.tramo;
    const repetido = tipo !== null && periodo.tramos.filter((x) => x.tipo === tipo).length > 1;
    const marcaDeTest = f.test && (esRodajes(vista) ? formatearDistancia(leerClave('carrera', f.test.clave).distancia_m!) : textoValor(vista.seccion, vista.clave, f.test.valor));
    return {
      nombre: periodo.tipo === 'temporada' ? mayusculaInicial(formatearMes(desde)) : (tipo ?? formatearRangoDias(desde, hasta)),
      detalle: partes([...(repetido ? [formatearRangoDias(desde, hasta)] : []), ...detalleDeFila(f, vista)]),
      valor: marcaDeTest !== null ? partes([es.verEntreno.test, marcaDeTest]) : f.cifra.valor === null ? '' : CON[medidaDe(vista)](textoMedida(vista, f.cifra.valor)),
      deTest: f.test !== null,
      diferencia: f.cifra.diferencia === null ? '' : textoDiferencia(vista, f.cifra.diferencia),
      juicio: f.cifra.juicio,
    };
  });
}

// ---------- El día elegido ----------

export interface DiaEscrito {
  /** «Miércoles, 16 dic». */
  fecha: string;
  /** «Carga 3 · 95 % · Media 7,29 s». */
  detalle: string;
  /** «7,26 · 7,27 · 7,33 · 7,30»; en verticales, «1,80 XXO · 1,85 XO». Vacía si ya lo dice el detalle. */
  series: string;
  /** En pértiga, si se apuntó con cuál: sus saltos, con cada pértiga y agarre. Entonces `series` va vacía. */
  porPertiga: { con: string; saltos: string }[];
}

function textoSerie(vista: Vista, { valor, distancia_m }: SerieDeDia): string[] {
  if (esRodajes(vista)) return [t.rodaje(formatearDistancia(distancia_m!), valor === null ? null : formatearTiempoLargo(valor))];
  if (valor === null) return [];
  if (vista.seccion !== 'carrera') return [formatearCifraMarca(valor)];
  return [medidaDe(vista) === 'ritmo' ? formatearTiempoLargo(valor) : formatearCifraTiempo(valor)];
}

export function escribirDia(dia: DiaDeMarca, vista: Vista, hoy: Fecha, unidad: Ajustes['unidad_agarre']): DiaEscrito {
  const { cuenta, test, series, alturas } = dia;
  const medida = medidaDe(vista);
  const una = series.length === 1 && medida !== 'ritmo';
  const valor = test
    ? t.conTest(esRodajes(vista) ? textoMedida(vista, dia.valor) : textoValor(vista.seccion, vista.clave, test.valor))
    : una
      ? textoMedida(vista, dia.valor)
      : CON[medida](textoMedida(vista, dia.valor));
  const sinMarca = esRodajes(vista) || cuenta.sinMarca === 0 ? [] : [cuenta.carrera ? es.verEntreno.sinTiempo(cuenta.sinMarca) : es.saltos.nulos(cuenta.sinMarca)];
  // De un test de más de 1000 m, su tiempo ya va arriba: aquí, el ritmo.
  const escribirAlturas = (de: DiaDeMarca['alturas']) =>
    partes(de.map((a) => t.altura(formatearCifraMarca(a.altura_cm), a.salvados.map((s) => es.verticales.simbolos[s ? 'salvado' : 'fallo']).join(''))));
  const conQue = [...new Set(alturas.map((a) => textoPertiga(a, unidad)))];
  const conPertiga = conQue.some((con) => con !== '');
  const soloElTest = test !== null && series.length === 1 && medida === 'ritmo' && !esRodajes(vista);
  return {
    fecha: mayusculaInicial(formatearFechaMediaAnio(dia.fecha, hoy)),
    detalle: partes([...(dia.semana === null ? [] : [dia.semana]), ...textoIntensidades(cuenta.carrera?.intensidades ?? []), valor]),
    series: soloElTest
      ? textoMedida(vista, dia.valor)
      : alturas.length > 0
        ? conPertiga
          ? ''
          : escribirAlturas(alturas)
        : una
          ? ''
          : partes([...series.flatMap((s) => textoSerie(vista, s)), ...sinMarca]),
    porPertiga: conPertiga ? conQue.map((con) => ({ con, saltos: escribirAlturas(alturas.filter((a) => textoPertiga(a, unidad) === con)) })) : [],
  };
}
