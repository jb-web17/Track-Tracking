// La lista de Marcas (16, decisión 20), sin interfaz: qué claves junta cada
// línea, qué marca enseña y cuánto ha cambiado.
import { esRodaje } from './carrera';
import { distanciasConLinea, rodajeMasLargo, type Rodaje } from './detalle';
import { leerClave, tarjetasDeMarcas, type TarjetaMarcas } from './marcas';
import { iniciosPorSerie, momentoReferencia, valorDeTest } from './referencias';
import { claveDeSerie, esMejor, marcaDeSerie, seriesDeSesion } from './series';
import type { Datos, Fecha, Instante, MetodoRM, Referencia, SeccionId, SerieCarrera } from './tipos';

/** Una línea: un ejercicio o una distancia, con todas sus claves. */
export interface LineaDeClaves {
  tipo: 'claves';
  id: string;
  seccion: SeccionId;
  /** La usada más recientemente, primero: es la que enseña la línea. */
  tarjetas: TarjetaMarcas[];
  /** En gimnasio, el RM vigente; en lo demás, la mejor de las guardadas y de los entrenos. */
  valor: number;
  fecha: Fecha | null;
  /**
   * En gimnasio, frente al test anterior; en lo demás, lo que mejoró a la mejor
   * de antes. `null`: no había ninguna.
   */
  cambio: number | null;
}

/** Los rodajes de distancias que no tienen línea propia (8). Enseña el más largo de todos. */
export interface LineaDeRodajes {
  tipo: 'rodajes';
  id: string;
  seccion: 'carrera';
  /** Puede estar vacía: rodajes sin su tiempo. */
  tarjetas: TarjetaMarcas[];
  rodaje: Rodaje;
}

export type LineaMarcas = LineaDeClaves | LineaDeRodajes;

const ID_RODAJES = 'carrera#rodajes';

/** Lo que juntan en una línea dos claves: el ejercicio o, en carrera, la distancia, con vallas aparte. */
function idDeLinea(seccion: SeccionId, clave: string): string {
  const { ejercicio_id, distancia_m, vallas } = leerClave(seccion, clave);
  return seccion === 'carrera' ? `carrera#${distancia_m}${vallas ? '|vallas' : ''}` : `${seccion}#${ejercicio_id}`;
}

// ---------- Cuándo se ha usado cada clave ----------

/** Para ordenar marcas en el tiempo: el día, el momento de ese día y el puesto en su entreno. */
type Cuando = readonly [Fecha, Instante, number];

const antes = (a: Cuando, b: Cuando): boolean => (a[0] !== b[0] ? a[0] < b[0] : a[1] !== b[1] ? a[1] < b[1] : a[2] < b[2]);

interface MarcaEnElTiempo {
  valor: number;
  fecha: Fecha | null;
  cuando: Cuando;
}

interface Historia {
  /** La última vez: también con un nulo, un fallo o una carrera sin su tiempo. */
  ultima: Cuando;
  marcas: MarcaEnElTiempo[];
}

/** Con una de estas se ha usado la clave. Lo que está por hacer, lo no realizado y las alturas pasadas, no. */
const USADAS: readonly string[] = ['hecha', 'nulo', 'salvado', 'fallo'];

/** Todas las marcas de cada `sección#clave`, de los entrenos guardados y escritas a mano o sueltas. */
function historias({ sesiones, referencias }: Pick<Datos, 'sesiones' | 'referencias'>): Map<string, Historia> {
  const todas = new Map<string, Historia>();
  const anotar = (k: string, cuando: Cuando, marca: Omit<MarcaEnElTiempo, 'cuando'> | null) => {
    const h = todas.get(k) ?? { ultima: cuando, marcas: [] };
    if (antes(h.ultima, cuando)) h.ultima = cuando;
    if (marca) h.marcas.push({ ...marca, cuando });
    todas.set(k, h);
  };
  for (const s of sesiones.filter((x) => x.estado === 'guardada')) {
    for (const ctx of seriesDeSesion(s)) {
      const clave = claveDeSerie(ctx);
      if (clave === null || !USADAS.includes(ctx.serie.estado)) continue;
      const m = marcaDeSerie(ctx);
      anotar(`${ctx.seccion}#${clave}`, [s.fecha, s.inicio_ms, ctx.orden], m && { valor: m.valor, fecha: s.fecha });
    }
  }
  const inicios = iniciosPorSerie(sesiones);
  for (const r of referencias) {
    // La de un test ya está: es la de su serie.
    if (r.serie_id !== null && inicios.has(r.serie_id)) continue;
    anotar(`${r.seccion}#${r.clave}`, [r.fecha ?? '', momentoReferencia(r, inicios), 0], { valor: r.valor, fecha: r.fecha });
  }
  return todas;
}

/** La mejor marca (si se repite, la primera vez) y cuánto mejoró a la mejor de los entrenos y los días de antes. */
function mejorConCambio(marcas: readonly MarcaEnElTiempo[], mejorEs: 'menor' | 'mayor'): Pick<LineaDeClaves, 'valor' | 'fecha' | 'cambio'> {
  const gana = (a: MarcaEnElTiempo, b: MarcaEnElTiempo) => (a.valor === b.valor ? antes(a.cuando, b.cuando) : esMejor(a.valor, b.valor, mejorEs));
  const mejor = marcas.reduce((m, x) => (gana(x, m) ? x : m));
  const [dia, momento] = mejor.cuando;
  // Sin fecha, no se sabe qué había antes.
  const previas = mejor.fecha === null ? [] : marcas.filter((x) => antes(x.cuando, [dia, momento, -1]));
  const previa = previas.length === 0 ? null : previas.reduce((m, x) => (gana(x, m) ? x : m));
  return { valor: mejor.valor, fecha: mejor.fecha, cambio: previa && mejor.valor - previa.valor };
}

/**
 * Lo que cambia el RM frente a la marca anterior, con el mismo tipo de RM en las
 * dos: el estimado con RIR solo si las dos lo tienen, como en los PR (7, regla 7).
 * Con una escrita a mano, el RM con el que contaba cada una.
 */
export function cambioDeRM(marca: Referencia, anterior: Referencia): number {
  const [suyo, otro] = [marca.test_gym, anterior.test_gym];
  if (suyo === null || otro === null) return marca.valor - anterior.valor;
  for (const metodo of [marca.metodo as MetodoRM, 'epley', 'real'] as const) {
    const [a, b] = [valorDeTest(suyo, metodo), valorDeTest(otro, metodo)];
    if (a !== null && b !== null) return a - b;
  }
  return marca.valor - anterior.valor;
}

// ---------- Las líneas ----------

/** Una línea por ejercicio o distancia, sin ordenar: el orden lo pone la pantalla. */
export function lineasDeMarcas(datos: Pick<Datos, 'referencias' | 'sesiones' | 'ejercicios'>): LineaMarcas[] {
  const historia = historias(datos);
  const conLinea = new Set(distanciasConLinea(datos));
  const esSuelto = (c: Pick<SerieCarrera, 'distancia_m' | 'vallas'>) => esRodaje(c) && !conLinea.has(c.distancia_m!);

  const porLinea = new Map<string, TarjetaMarcas[]>();
  const sueltos: TarjetaMarcas[] = [];
  for (const x of tarjetasDeMarcas(datos)) {
    if (x.seccion === 'carrera' && esSuelto(leerClave('carrera', x.clave) as Pick<SerieCarrera, 'distancia_m' | 'vallas'>)) sueltos.push(x);
    else {
      const id = idDeLinea(x.seccion, x.clave);
      porLinea.set(id, [...(porLinea.get(id) ?? []), x]);
    }
  }

  const ultima = (x: TarjetaMarcas): Cuando => historia.get(`${x.seccion}#${x.clave}`)!.ultima;
  const lineas = [...porLinea].map(([id, claves]): LineaDeClaves => {
    const tarjetas = claves.sort((a, b) => (antes(ultima(b), ultima(a)) ? -1 : 1));
    const { seccion, clave, principal, marcas } = tarjetas[0]!;
    if (seccion === 'gym') {
      const anterior = marcas[1] ?? null;
      return { tipo: 'claves', id, seccion, tarjetas, valor: principal!.valor, fecha: principal!.fecha, cambio: anterior && cambioDeRM(principal!, anterior) };
    }
    return { tipo: 'claves', id, seccion, tarjetas, ...mejorConCambio(historia.get(`${seccion}#${clave}`)!.marcas, seccion === 'carrera' ? 'menor' : 'mayor') };
  });

  const haySueltos = datos.sesiones.some(
    (s) => s.estado === 'guardada' && seriesDeSesion(s).some((c) => c.seccion === 'carrera' && c.serie.estado === 'hecha' && esSuelto(c.serie as SerieCarrera)),
  );
  const rodaje = haySueltos ? rodajeMasLargo(datos.sesiones) : null;
  return rodaje ? [...lineas, { tipo: 'rodajes', id: ID_RODAJES, seccion: 'carrera', tarjetas: sueltos, rodaje }] : lineas;
}
