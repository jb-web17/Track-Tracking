// Lo que el Resumen dice con palabras, sin interfaz (contrato, 8 y 9). Las
// diferencias se calculan con las cifras ya redondeadas, las que se ven: si
// enseña 7,53 s y 7,57 s, la diferencia es 0,04 s.
import { es } from '../../textos/es';
import {
  cifraParaCampo,
  formatearDiferencia,
  formatearDiferenciaKg,
  formatearDiferenciaMarca,
  formatearDiferenciaPorcentaje,
  formatearDiferenciaTiempo,
  formatearDistancia,
  formatearEntero,
  formatearKg,
  formatearMarca,
  formatearMinutos,
  formatearPorcentaje,
  formatearTiempo,
} from '../../dominio/formato';
import { prsDeGimnasio } from '../../dominio/pr';
import type { Cifra, FilaResumen, Juicio, ResumenSeccion, ResumenSemanal } from '../../dominio/resumen';
import { seriesDeSesion } from '../../dominio/series';
import type { Datos, Ejercicio, SeccionId } from '../../dominio/tipos';
import { describirClave } from '../marcas/logica';
import { describirPR } from '../sesion/logica';

const t = es.resumen;

/** Una cifra como se lee: «7,42 s», «-0,06 s» y «antes 7,48 s». */
export interface CifraEscrita {
  valor: string;
  /** `null` si no hay con qué comparar. */
  diferencia: string | null;
  antes: string | null;
  /** `null`: es contexto, va en gris. */
  juicio: Juicio;
}

interface Formato {
  valor: (n: number) => string;
  diferencia: (n: number) => string;
  /** A cuántas partes de la unidad se redondea: 1, enteros; 10, décimas. */
  partes?: number;
}

function escribir({ valor, anterior, juicio }: Cifra, f: Formato): CifraEscrita {
  const partes = f.partes ?? 1;
  const redondear = (n: number) => Math.round(n * partes) / partes;
  if (valor === null) return { valor: t.sinDato, diferencia: null, antes: null, juicio: null };
  if (anterior === null) return { valor: f.valor(redondear(valor)), diferencia: null, antes: null, juicio: null };
  const diferencia = redondear(valor) - redondear(anterior);
  const igual = Math.abs(diferencia) < 1e-9;
  return {
    valor: f.valor(redondear(valor)),
    diferencia: igual ? t.igual : f.diferencia(diferencia),
    antes: f.valor(redondear(anterior)),
    juicio: igual && juicio !== null ? 'igual' : juicio,
  };
}

const TIEMPO: Formato = { valor: formatearTiempo, diferencia: formatearDiferenciaTiempo };
const MARCA: Formato = { valor: formatearMarca, diferencia: formatearDiferenciaMarca };
const PORCENTAJE: Formato = { valor: (n) => formatearPorcentaje(n / 100), diferencia: (n) => t.puntos(formatearDiferencia(n), Math.abs(n)) };

// ---------- Cada fila ----------

export interface FilaEscrita {
  clave: string;
  nombre: string;
  /** «12 apoyos · con clavos · 6 válidos · 1 nulo». */
  detalle: string;
  /** La semana anterior no se hizo. */
  nueva: boolean;
  mejor: CifraEscrita & { nombre: string };
  media: CifraEscrita & { nombre: string };
}

/** En gimnasio se enseña la serie, «95 kg × 5», y se compara su 1RM estimado (9.2). */
function mejorDeGimnasio({ mejor, mejorSerie, mejorSerieAnterior }: FilaResumen): CifraEscrita {
  const serie = (s: FilaResumen['mejorSerie']) => (s ? es.sesion.detalle.kgPorReps(formatearKg(s.kg), s.reps) : null);
  const c = escribir(mejor, { valor: formatearKg, diferencia: (n) => t.deRM(formatearDiferenciaKg(n)), partes: 10 });
  return { ...c, valor: serie(mejorSerie) ?? t.sinDato, antes: c.antes && serie(mejorSerieAnterior) };
}

function cifrasDe(f: FilaResumen): Pick<FilaEscrita, 'mejor' | 'media'> {
  const [mejor, media] = t.columnas[f.seccion];
  switch (f.seccion) {
    case 'gym': {
      const intensidad = escribir(f.media, PORCENTAJE);
      return { mejor: { nombre: mejor, ...mejorDeGimnasio(f) }, media: { nombre: media, ...intensidad, valor: f.media.valor === null ? t.sinDato : t.delRM(intensidad.valor) } };
    }
    case 'carrera':
      return { mejor: { nombre: mejor, ...escribir(f.mejor, TIEMPO) }, media: { nombre: media, ...escribir(f.media, TIEMPO) } };
    case 'vert':
      return { mejor: { nombre: mejor, ...escribir(f.mejor, MARCA) }, media: { nombre: media, ...escribir(f.media, PORCENTAJE) } };
    case 'horiz':
    case 'lanz':
      return { mejor: { nombre: mejor, ...escribir(f.mejor, MARCA) }, media: { nombre: media, ...escribir(f.media, MARCA) } };
  }
}

function cuantas({ seccion, n, nulos }: FilaResumen): string[] {
  if (seccion === 'gym' || seccion === 'carrera') return [t.series(n)];
  if (seccion === 'vert') return [t.intentos(n)];
  return [t.validos(n), ...(nulos > 0 ? [es.saltos.nulos(nulos)] : [])];
}

export function escribirFila(f: FilaResumen, ejercicios: readonly Ejercicio[]): FilaEscrita {
  const { nombre, detalles } = describirClave(f.seccion, f.clave, ejercicios);
  return { clave: f.clave, nombre, detalle: t.partes([...detalles, ...cuantas(f)]), nueva: f.estado === 'nueva', ...cifrasDe(f) };
}

// ---------- La cabecera y el contexto, en gris ----------

const enContexto: Record<SeccionId, (n: number) => string> = {
  gym: (n) => t.volumen(formatearKg(Math.round(n))),
  carrera: formatearDistancia,
  horiz: t.intentos,
  vert: t.intentos,
  lanz: t.intentos,
};

/** «-22 %»; «igual» si no llega al 1 %. `null` sin nada con qué comparar. */
function enPorcentaje({ valor, anterior }: Cifra): string | null {
  if (valor === null || !anterior) return null;
  const p = Math.round((valor / anterior - 1) * 100);
  return p === 0 ? t.igual : formatearDiferenciaPorcentaje(p / 100);
}

/** «Volumen 4245 kg (-22 %)», «11 intentos (+22 %)». */
export function textoContexto({ seccion, contexto }: ResumenSeccion): string {
  const texto = enContexto[seccion](contexto.valor ?? 0);
  const cambio = enPorcentaje(contexto);
  return cambio === null ? texto : t.conCambio(texto, cambio);
}

export function cifrasDeCabecera(r: ResumenSemanal): { nombre: string; valor: string; diferencia: string | null }[] {
  const entrenos = escribir(r.entrenos, { valor: formatearEntero, diferencia: formatearDiferencia });
  const rpe = escribir(r.rpe_medio, { valor: (n) => cifraParaCampo(n, 1), diferencia: (n) => formatearDiferencia(n, 1), partes: 10 });
  return [
    { nombre: t.entrenos, valor: entrenos.valor, diferencia: entrenos.diferencia },
    { nombre: t.tiempo, valor: formatearMinutos(Math.round((r.tiempo_s.valor ?? 0) / 60)), diferencia: enPorcentaje(r.tiempo_s) },
    { nombre: t.rpe, valor: rpe.valor, diferencia: rpe.diferencia },
  ];
}

/** Los PR de la semana, en el orden en que se hicieron. En gimnasio dice cuál es: «PR real · 120 kg». */
export function prsDeLaSemana(r: ResumenSemanal, { ejercicios, sesiones, referencias }: Datos): { id: string; ejercicio: string; detalle: string }[] {
  const series = r.sesiones.flatMap((s) => [...seriesDeSesion(s)]);
  const deGimnasio = prsDeGimnasio(sesiones, referencias);
  return r.prs.flatMap(({ serie_id }) => {
    const ctx = series.find((c) => c.serie.id === serie_id);
    if (!ctx) return [];
    const { ejercicio, detalle, insignia } = describirPR(ctx, ejercicios, deGimnasio.get(serie_id));
    return [{ id: serie_id, ejercicio, detalle: ctx.seccion === 'gym' ? t.partes([insignia, detalle]) : detalle }];
  });
}
