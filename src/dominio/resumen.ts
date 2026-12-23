// Comparación semanal (sección 9) y columna «anterior» dentro de una sesión.
// Devuelve números en unidades base; formatearlos es cosa de la pantalla.
import { esTransicion, normalizarNombre } from './catalogo';
import { lunesDe } from './fechas';
import { ordenarSesiones } from './pr';
import { epley, iniciosPorSerie, rmVigente, type InicioPorSerie } from './referencias';
import { claveHoriz, claveLanz, claveVert, marcaDeSerie, seriesDeSesion, type EjercicioEnSesion } from './series';
import type { Datos, EjercicioGym, Fecha, SeccionId, SemanaCarga, Serie, SerieCarrera, SerieGym, SerieHoriz, SerieLanz, SerieVert, Sesion } from './tipos';
import { SECCIONES } from './tipos';

export type Juicio = 'mejor' | 'peor' | 'igual' | null;

/** Un valor de esta semana, el de la anterior y su diferencia. `juicio` es `null` si la cifra es solo contexto. */
export interface Cifra {
  valor: number | null;
  anterior: number | null;
  diferencia: number | null;
  juicio: Juicio;
}

/** `comparada`: la clave existe las dos semanas · `nueva`: no existía la anterior · `mejores_marcas`: no hay semana anterior. */
export type EstadoFila = 'comparada' | 'nueva' | 'mejores_marcas';

export interface FilaResumen {
  seccion: SeccionId;
  /** Clave de la sección 7. */
  clave: string;
  ejercicio_id: string | null;
  estado: EstadoFila;
  /**
   * Carrera: mejor tiempo (cs). Saltos horizontales y lanzamientos: mejor marca (cm).
   * Verticales: mejor altura salvada (cm). Gimnasio: mayor 1RM estimado (kg).
   */
  mejor: Cifra;
  /**
   * Carrera, horizontales y lanzamientos: media de las series válidas.
   * Verticales: % de alturas salvadas. Gimnasio: intensidad media (% del RM, sin juicio).
   */
  media: Cifra;
  /** Series hechas (gimnasio, carrera), intentos válidos (horizontales, lanzamientos) o intentos (verticales). */
  n: number;
  /** Nulos, en horizontales y lanzamientos (se cuentan aparte). */
  nulos: number;
  /** Solo gimnasio: la mejor serie por 1RM estimado, que se enseña como «kg × reps». */
  mejorSerie: { kg: number; reps: number } | null;
  mejorSerieAnterior: { kg: number; reps: number } | null;
}

export interface ResumenSeccion {
  seccion: SeccionId;
  /** Contexto en gris: volumen en kg (gimnasio), distancia en m (carrera) o número de intentos. Sin juicio. */
  contexto: Cifra;
  filas: FilaResumen[];
}

export interface PRDeLaSemana {
  sesion_id: string;
  serie_id: string;
  seccion: SeccionId;
  clave: string | null;
}

export interface ResumenSemanal {
  semana: SemanaCarga;
  anterior: SemanaCarga | null;
  sesiones: Sesion[];
  entrenos: Cifra;
  tiempo_s: Cifra;
  rpe_medio: Cifra;
  secciones: ResumenSeccion[];
  prs: PRDeLaSemana[];
}

// ---------- Semanas ----------

/** La `SemanaCarga` de una fecha (4.3), o `null` si aún no se ha creado. */
export function semanaDeFecha(semanas: readonly SemanaCarga[], fecha: Fecha): SemanaCarga | null {
  const lunes = lunesDe(fecha);
  return semanas.find((s) => s.fecha_inicio === lunes) ?? null;
}

/** Sesiones guardadas cuya fecha cae en la semana que empieza en `fechaInicio`, en orden. */
export function sesionesDeSemana(sesiones: readonly Sesion[], fechaInicio: Fecha): Sesion[] {
  return ordenarSesiones(sesiones.filter((s) => s.estado === 'guardada' && lunesDe(s.fecha) === fechaInicio));
}

/** Los lunes de las semanas con entrenos guardados, en orden. También los de las que aún no tienen tipo, que no entran en el Resumen (4.3). */
export const semanasConEntrenos = (sesiones: readonly Sesion[]): Fecha[] =>
  [...new Set(sesiones.flatMap((s) => (s.estado === 'guardada' ? [lunesDe(s.fecha)] : [])))].sort();

/** La semana de carga inmediatamente anterior a `fechaInicio` que tiene entrenos guardados (9.1). */
export function semanaAnteriorConEntrenos(datos: Pick<Datos, 'semanas' | 'sesiones'>, fechaInicio: Fecha): SemanaCarga | null {
  const anteriores = datos.semanas.filter((s) => s.fecha_inicio < fechaInicio).sort((a, b) => (a.fecha_inicio < b.fecha_inicio ? 1 : -1));
  return anteriores.find((s) => sesionesDeSemana(datos.sesiones, s.fecha_inicio).length > 0) ?? null;
}

// ---------- Agregados de una semana ----------

interface Agregado {
  seccion: SeccionId;
  clave: string;
  ejercicio_id: string | null;
  valores: number[];
  nulos: number;
  fallos: number;
  /** Gimnasio. */
  mejorSerie: { kg: number; reps: number; e1rm: number } | null;
  intensidades: number[];
}

interface AgregadoSemana {
  porSeccion: Map<SeccionId, Map<string, Agregado>>;
  contexto: Map<SeccionId, number>;
}

function agregar(datos: Pick<Datos, 'ejercicios' | 'referencias'>, sesiones: readonly Sesion[], inicios: InicioPorSerie): AgregadoSemana {
  const porSeccion = new Map<SeccionId, Map<string, Agregado>>();
  const contexto = new Map<SeccionId, number>();
  const sumar = (s: SeccionId, v: number) => contexto.set(s, (contexto.get(s) ?? 0) + v);
  const agregado = (seccion: SeccionId, clave: string, ejercicio_id: string | null): Agregado => {
    let mapa = porSeccion.get(seccion);
    if (!mapa) porSeccion.set(seccion, (mapa = new Map()));
    let a = mapa.get(clave);
    if (!a) mapa.set(clave, (a = { seccion, clave, ejercicio_id, valores: [], nulos: 0, fallos: 0, mejorSerie: null, intensidades: [] }));
    return a;
  };

  for (const sesion of sesiones) {
    for (const ctx of seriesDeSesion(sesion)) {
      const idEj = ctx.ejercicio.ejercicio_id;
      switch (ctx.seccion) {
        case 'gym': {
          const s = ctx.serie as SerieGym;
          if (s.estado !== 'hecha' || s.kg === null || s.reps === null || s.reps < 1 || esTransicion(datos.ejercicios, idEj)) break;
          sumar('gym', s.reps * s.kg);
          const a = agregado('gym', idEj, idEj);
          a.valores.push(s.kg);
          const e1rm = epley(s.kg, s.reps);
          if (!a.mejorSerie || e1rm > a.mejorSerie.e1rm) a.mejorSerie = { kg: s.kg, reps: s.reps, e1rm };
          // Los % salen del RM de `rm_de_id`, que puede ser otro ejercicio (4.5).
          const rm = rmVigente(datos.referencias, (ctx.ejercicio as EjercicioGym).rm_de_id, sesion, inicios);
          if (rm) a.intensidades.push((s.kg / rm) * 100);
          break;
        }
        case 'carrera': {
          const s = ctx.serie as SerieCarrera;
          if (s.estado !== 'hecha') break;
          sumar('carrera', s.distancia_m ?? 0); // también los metros de las que no tienen tiempo (8)
          const m = marcaDeSerie(ctx);
          if (m) agregado('carrera', m.clave, null).valores.push(m.valor);
          break;
        }
        case 'horiz':
        case 'lanz': {
          const s = ctx.serie as SerieHoriz | SerieLanz;
          if (s.estado !== 'hecha' && s.estado !== 'nulo') break;
          const clave = ctx.seccion === 'horiz' ? claveHoriz(idEj, s as SerieHoriz) : claveLanz(idEj, s as SerieLanz);
          if (clave === null) break;
          const m = marcaDeSerie(ctx);
          if (s.estado === 'hecha' && !m) break;
          sumar(ctx.seccion, 1);
          const a = agregado(ctx.seccion, clave, idEj);
          if (m) a.valores.push(m.valor);
          else a.nulos++;
          break;
        }
        case 'vert': {
          const s = ctx.serie as SerieVert;
          if (s.estado !== 'salvado' && s.estado !== 'fallo') break; // «pasado» no es intento
          const m = marcaDeSerie(ctx);
          if (s.estado === 'salvado' && !m) break;
          sumar('vert', 1);
          const a = agregado('vert', claveVert(idEj, s), idEj);
          if (m) a.valores.push(m.valor);
          else a.fallos++;
          break;
        }
      }
    }
  }
  return { porSeccion, contexto };
}

/** `null` sin ningún valor: no es lo mismo que 0. */
export const media = (v: readonly number[]): number | null => (v.length ? v.reduce((x, y) => x + y, 0) / v.length : null);

/** Mejor y media de un agregado, según la sección (secciones 8 y 9). */
function mejorYMedia(a: Agregado): { mejor: number | null; media: number | null; n: number } {
  switch (a.seccion) {
    case 'carrera':
      return { mejor: a.valores.length ? Math.min(...a.valores) : null, media: media(a.valores), n: a.valores.length };
    case 'horiz':
    case 'lanz':
      return { mejor: a.valores.length ? Math.max(...a.valores) : null, media: media(a.valores), n: a.valores.length };
    case 'vert': {
      const intentos = a.valores.length + a.fallos;
      return { mejor: a.valores.length ? Math.max(...a.valores) : null, media: intentos ? (a.valores.length / intentos) * 100 : null, n: intentos };
    }
    case 'gym':
      return { mejor: a.mejorSerie?.e1rm ?? null, media: media(a.intensidades), n: a.valores.length };
  }
}

/** Qué es «mejor» en cada columna (9.6). `null` = sin juicio (va en gris). */
const SENTIDO: Record<SeccionId, { mejor: 'mayor' | 'menor'; media: 'mayor' | 'menor' | null }> = {
  gym: { mejor: 'mayor', media: null },
  carrera: { mejor: 'menor', media: 'menor' },
  horiz: { mejor: 'mayor', media: 'mayor' },
  vert: { mejor: 'mayor', media: 'mayor' },
  lanz: { mejor: 'mayor', media: 'mayor' },
};

/** Un valor frente al anterior. `sentido`: qué es mejorar; `null`, sin juicio. */
export function cifra(valor: number | null, anterior: number | null, sentido: 'mayor' | 'menor' | null): Cifra {
  const diferencia = valor !== null && anterior !== null ? valor - anterior : null;
  let juicio: Juicio = null;
  if (sentido && diferencia !== null) {
    if (Math.abs(diferencia) < 1e-9) juicio = 'igual';
    else juicio = (diferencia > 0) === (sentido === 'mayor') ? 'mejor' : 'peor';
  }
  return { valor, anterior, diferencia, juicio };
}

// ---------- Resumen semanal ----------

/** El Resumen de la semana que empieza en `fechaInicio`, comparado con la anterior (sección 9). `null` si la semana no existe. */
export function resumenSemanal(datos: Datos, fechaInicio: Fecha): ResumenSemanal | null {
  const semana = datos.semanas.find((s) => s.fecha_inicio === fechaInicio);
  if (!semana) return null;
  const anterior = semanaAnteriorConEntrenos(datos, fechaInicio);
  const sesiones = sesionesDeSemana(datos.sesiones, fechaInicio);
  const sesionesAnt = anterior ? sesionesDeSemana(datos.sesiones, anterior.fecha_inicio) : [];

  const inicios = iniciosPorSerie(datos.sesiones);
  const actual = agregar(datos, sesiones, inicios);
  const previo = anterior ? agregar(datos, sesionesAnt, inicios) : null;

  const secciones: ResumenSeccion[] = [];
  for (const seccion of SECCIONES) {
    // Con todas las series de carrera sin tiempo no hay filas, pero sí metros.
    if (!actual.contexto.has(seccion)) continue;
    const mapa = actual.porSeccion.get(seccion) ?? new Map<string, Agregado>();
    const filas: FilaResumen[] = [];
    for (const a of mapa.values()) {
      const p = previo?.porSeccion.get(seccion)?.get(a.clave) ?? null;
      const hoy = mejorYMedia(a);
      const ant = p ? mejorYMedia(p) : null;
      const sentido = SENTIDO[seccion];
      filas.push({
        seccion,
        clave: a.clave,
        ejercicio_id: a.ejercicio_id,
        estado: !anterior ? 'mejores_marcas' : p ? 'comparada' : 'nueva',
        mejor: cifra(hoy.mejor, ant?.mejor ?? null, ant ? sentido.mejor : null),
        media: cifra(hoy.media, ant?.media ?? null, ant ? sentido.media : null),
        n: hoy.n,
        nulos: a.nulos,
        mejorSerie: a.mejorSerie ? { kg: a.mejorSerie.kg, reps: a.mejorSerie.reps } : null,
        mejorSerieAnterior: p?.mejorSerie ? { kg: p.mejorSerie.kg, reps: p.mejorSerie.reps } : null,
      });
    }
    const ctxAnt = previo ? (previo.contexto.get(seccion) ?? null) : null;
    secciones.push({ seccion, contexto: cifra(actual.contexto.get(seccion) ?? 0, ctxAnt, null), filas });
  }

  const tiempo = (ses: Sesion[]) => ses.reduce((t, s) => t + (s.duracion_s ?? 0), 0);
  const rpeMedio = (ses: Sesion[]) => media(ses.flatMap((s) => (s.rpe === null ? [] : [s.rpe])));

  const prs: PRDeLaSemana[] = sesiones.flatMap((ses) =>
    seriesDeSesion(ses)
      .filter((c) => c.serie.pr)
      .map((c) => ({
        sesion_id: ses.id,
        serie_id: c.serie.id,
        seccion: c.seccion,
        clave: c.seccion === 'gym' ? c.ejercicio.ejercicio_id : (marcaDeSerie(c)?.clave ?? null),
      })),
  );

  return {
    semana,
    anterior,
    sesiones,
    entrenos: cifra(sesiones.length, anterior ? sesionesAnt.length : null, null),
    tiempo_s: cifra(tiempo(sesiones), anterior ? tiempo(sesionesAnt) : null, null),
    rpe_medio: cifra(rpeMedio(sesiones), anterior ? rpeMedio(sesionesAnt) : null, null),
    secciones,
    prs,
  };
}

// ---------- Columna «anterior» dentro de una sesión (final de la sección 9) ----------

type SeccionConAnterior = 'gym' | 'horiz' | 'vert' | 'lanz';

function ejerciciosDeSeccion(sesion: Sesion, seccion: SeccionId): EjercicioEnSesion[] {
  return (sesion.secciones.find((s) => s.tipo === seccion)?.ejercicios ?? []) as EjercicioEnSesion[];
}

/**
 * Las series que hiciste en la semana de carga anterior del mismo ejercicio, para
 * compararlas por posición (la serie 2 con la serie 2). Se busca en la sesión de
 * mismo título y, si no hay, en la más reciente de esa semana. Si el ejercicio sale
 * dos veces en la sesión (longitud con 12 apoyos y luego con 8), la segunda aparición
 * se compara con la segunda. `null` si no hay nada que enseñar (no se busca más atrás).
 */
export function seriesDeLaSemanaAnterior(
  datos: Pick<Datos, 'semanas' | 'sesiones'>,
  sesion: Sesion,
  seccion: SeccionConAnterior,
  indiceEjercicio: number,
): Serie[] | null {
  const ejercicios = ejerciciosDeSeccion(sesion, seccion);
  const ejercicio = ejercicios[indiceEjercicio];
  if (!ejercicio) return null;
  const id = ejercicio.ejercicio_id;
  const aparicion = ejercicios.slice(0, indiceEjercicio).filter((e) => e.ejercicio_id === id).length;

  const anterior = semanaAnteriorConEntrenos(datos, lunesDe(sesion.fecha));
  if (!anterior) return null;
  const candidatas = sesionesDeSemana(datos.sesiones, anterior.fecha_inicio).filter(
    (s) => s.id !== sesion.id && ejerciciosDeSeccion(s, seccion).some((e) => e.ejercicio_id === id),
  );
  if (candidatas.length === 0) return null;

  const titulo = normalizarNombre(sesion.titulo);
  const mismoTitulo = candidatas.filter((s) => normalizarNombre(s.titulo) === titulo);
  const elegida = (mismoTitulo.length ? mismoTitulo : candidatas).at(-1)!; // ya van en orden: la última es la más reciente

  const enElegida = ejerciciosDeSeccion(elegida, seccion).filter((e) => e.ejercicio_id === id)[aparicion];
  if (!enElegida || !('series' in enElegida)) return null;
  return enElegida.series as Serie[];
}
