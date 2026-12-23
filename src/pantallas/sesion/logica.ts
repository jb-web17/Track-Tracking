// Lo que la pantalla Sesión calcula para enseñar, sin interfaz: el estado de
// cada tarjeta de sección, cómo se describe un PR y la regla de la hoja del
// título. Se prueba aparte.
import { es, IDIOMA } from '../../textos/es';
import { formatearFechaMedia, formatearHora, formatearKg, formatearMarca, formatearMetros, formatearPesoArtefacto, formatearTiempo, mayusculaInicial } from '../../dominio/formato';
import type { PRDeGimnasio } from '../../dominio/pr';
import type { SerieEnContexto } from '../../dominio/series';
import { progresoSeccion, tituloParecido, type TituloUsado } from '../../dominio/sesion';
import { textoApoyos } from '../ejercicios/logica';
import type { Ejercicio, Seccion, SerieCarrera, SerieGym, SerieHoriz, SerieLanz, SerieVert, Sesion } from '../../dominio/tipos';

// ---------- Cabecera del entreno (también en Gimnasio) ----------

/** Minutos que enseña la cifra «Duración»: en directo, el reloj; si no, la duración escrita (o `null`, «—»). */
export function minutosDe(sesion: Sesion, ahora: number, conReloj: boolean): number | null {
  if (conReloj) return Math.max(0, Math.floor((ahora - sesion.inicio_ms) / 60_000));
  return sesion.duracion_s === null ? null : Math.round(sesion.duracion_s / 60);
}

/** «Miércoles, 2 dic», y la hora si no es en directo: «Miércoles, 2 dic · 18:00». */
export function cuando(sesion: Sesion, enDirecto: boolean): string {
  const fecha = mayusculaInicial(formatearFechaMedia(sesion.fecha));
  return enDirecto ? fecha : es.sesion.cabeceraTerminar([fecha, formatearHora(sesion.inicio_ms)]);
}

// ---------- Tarjetas y PR ----------

export type EstadoTarjeta = 'pendiente' | 'en_curso' | 'hecha';

/** «Pendiente» si no se ha hecho nada, «Hecha» si está todo, «En curso» si va a medias. Un ejercicio recién añadido, aún sin series, está por hacer. */
export function estadoDeSeccion(seccion: Seccion): EstadoTarjeta {
  const { hechas, total } = progresoSeccion(seccion);
  if (hechas === 0) return 'pendiente';
  const sinSeries = seccion.ejercicios.some((e) => ('bloques' in e ? e.bloques : e.series).length === 0);
  return hechas < total || sinSeries ? 'en_curso' : 'hecha';
}

/** «3 ejercicios · Salto de longitud · Pies juntos · Multisaltos»; desde el cuarto, «· +1». */
export function resumenEjercicios(seccion: Seccion): string {
  const nombres = seccion.ejercicios.map((e) => e.nombre);
  const vistos = nombres.slice(0, 3);
  if (nombres.length > 3) vistos.push(es.sesion.masEjercicios(nombres.length - 3));
  return es.sesion.detalle.partes([es.sesion.ejercicios(nombres.length), ...vistos]);
}

export interface PRDescrito {
  ejercicio: string;
  detalle: string;
  insignia: string;
}

/**
 * Cómo se enseña un PR: «Salto de longitud», «6,52 m · 12 apoyos · con clavos» y
 * «PR». En gimnasio, el RM con el que lo es: «125 kg» y «PR real» o «PR estimado»
 * (`gym`, de `prsDeGimnasio`), que puede no ser el peso de esa serie.
 */
export function describirPR(ctx: SerieEnContexto, ejercicios: readonly Ejercicio[], gym?: PRDeGimnasio | null): PRDescrito {
  const clavos = (c: boolean) => (c ? es.sesion.detalle.conClavos : es.sesion.detalle.sinClavos);
  let partes: string[] = [];
  switch (ctx.seccion) {
    case 'carrera': {
      const s = ctx.serie as SerieCarrera;
      partes = [formatearTiempo(s.tiempo_cs ?? 0), formatearMetros(s.distancia_m ?? 0), clavos(s.clavos)];
      break;
    }
    case 'horiz': {
      const s = ctx.serie as SerieHoriz;
      partes = [formatearMarca(s.distancia_cm ?? 0), ...textoApoyos(ejercicios.find((e) => e.id === ctx.ejercicio.ejercicio_id)?.tipo, s.apoyos), clavos(s.clavos)];
      break;
    }
    case 'vert': {
      const s = ctx.serie as SerieVert;
      partes = [formatearMarca(s.altura_cm ?? 0), es.sesion.detalle.apoyos(s.apoyos), clavos(s.clavos)];
      break;
    }
    case 'lanz': {
      const s = ctx.serie as SerieLanz;
      partes = [formatearMarca(s.distancia_cm ?? 0), ...(s.peso_g ? [formatearPesoArtefacto(s.peso_g)] : []), es.gestos[s.gesto].toLocaleLowerCase(IDIOMA)];
      break;
    }
    case 'gym': {
      const s = ctx.serie as SerieGym;
      partes = [gym ? formatearKg(gym.valor) : es.sesion.detalle.kgPorReps(formatearKg(s.kg ?? 0), s.reps ?? 0)];
      break;
    }
  }
  return { ejercicio: ctx.ejercicio.nombre, detalle: es.sesion.detalle.partes(partes), insignia: es.insigniasPR[gym?.tipo ?? 'pr'] };
}

// ---------- Hoja del título ----------
//
// Lo que se escribe en «Título nuevo» pasa al entreno al momento, tal cual: si
// la hoja se cierra por cualquier camino (atrás, ✕, velo), el título queda como
// se escribió. Si se parece a uno ya usado, solo se avisa; se cambia por ese
// únicamente al pulsar «Usar» (decisión 11).

/** El campo «Título nuevo» al abrir la hoja: vacío si el título es uno de los ya usados (se ve marcado arriba); si no, el título tal cual. */
export function textoInicialTitulo(titulos: readonly TituloUsado[], actual: string): string {
  return titulos.some((t) => t.titulo === actual) ? '' : actual;
}

/** Al escribir: el título del entreno pasa a ser lo escrito, sin tocar; `aviso` es el usado casi igual, si lo hay. */
export function escribirTitulo(titulos: readonly TituloUsado[], texto: string): { titulo: string; aviso: string | null } {
  return { titulo: texto, aviso: tituloParecido(titulos, texto) };
}

/** Al pulsar «Usar»: el usado casi igual, si lo hay; si no, lo escrito sin espacios a los lados. */
export function usarTitulo(titulos: readonly TituloUsado[], texto: string): string {
  return tituloParecido(titulos, texto) ?? texto.trim();
}
