// Lo que Marcas dice con palabras y en qué orden lo enseña, sin interfaz.
import { es, IDIOMA } from '../../textos/es';
import { PREDEFINIDOS } from '../../dominio/catalogo';
import { formatearAlturaValla, formatearDiaMesAnio, formatearKg, formatearMarca, formatearMetros, formatearPesoArtefacto, formatearTiempo } from '../../dominio/formato';
import { leerClave, type AvisoRM, type MejorEnEntreno, type TarjetaMarcas } from '../../dominio/marcas';
import { metodosElegibles, valorDeTest } from '../../dominio/referencias';
import { SECCIONES, type Ejercicio, type Fecha, type MetodoRM, type Referencia, type SeccionId, type SeriesDeTest } from '../../dominio/tipos';
import { gruposDeLista, textoApoyos, type Filtro } from '../ejercicios/logica';

const t = es.marcas;

// ---------- El nombre y el valor de una marca ----------

/** El valor con la unidad de su sección: «125 kg», «7,45 s», «6,52 m». */
export function textoValor(seccion: SeccionId, valor: number): string {
  if (seccion === 'gym') return formatearKg(valor);
  return seccion === 'carrera' ? formatearTiempo(valor) : formatearMarca(valor);
}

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

export interface GrupoMarcas {
  seccion: SeccionId;
  tarjetas: TarjetaMarcas[];
}

const porClave = new Intl.Collator(IDIOMA, { numeric: true });

/**
 * Las tarjetas por secciones. Los ejercicios van en el orden de su lista (los
 * archivados, en su sitio). Carrera, por distancia: primero sin vallas y, en
 * cada una, con clavos.
 */
export function gruposDeMarcas(tarjetas: readonly TarjetaMarcas[], ejercicios: readonly Ejercicio[], filtro: Filtro): GrupoMarcas[] {
  const enLista = gruposDeLista(ejercicios.map((e) => ({ ...e, archivado: false })), { filtro: 'todos', busqueda: '', abiertas: 'todas', marcados: [] });
  const puesto = new Map(enLista.flatMap((g) => g.filas).map((f, i) => [f.ejercicio.id, i]));
  const comparar = (a: TarjetaMarcas, b: TarjetaMarcas): number => {
    const [x, y] = [leerClave(a.seccion, a.clave), leerClave(b.seccion, b.clave)];
    if (a.seccion === 'carrera') {
      return (x.distancia_m ?? 0) - (y.distancia_m ?? 0) || Number(x.vallas !== null) - Number(y.vallas !== null) || Number(y.clavos) - Number(x.clavos) || porClave.compare(a.clave, b.clave);
    }
    const de = (id: string | null) => puesto.get(id ?? '') ?? puesto.size;
    return de(x.ejercicio_id) - de(y.ejercicio_id) || porClave.compare(a.clave, b.clave);
  };
  return SECCIONES.filter((s) => filtro === 'todos' || filtro === s)
    .map((seccion) => ({ seccion, tarjetas: tarjetas.filter((x) => x.seccion === seccion).sort(comparar) }))
    .filter((g) => g.tarjetas.length > 0);
}

/** El número de arriba: «RM 125 kg» en gimnasio y «7,48 s» en lo demás. Sin marcas guardadas, la mejor de los entrenos. */
export function textoPrincipal(tarjeta: TarjetaMarcas): string {
  const valor = textoValor(tarjeta.seccion, (tarjeta.principal ?? tarjeta.enEntreno!).valor);
  return tarjeta.seccion === 'gym' ? es.gimnasio.rm(valor) : valor;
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
