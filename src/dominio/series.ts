// Recorrer las series de una sesión, construir sus claves de comparación
// (sección 7) y sacar la marca comparable de cada una.
import type {
  BloqueCarrera,
  EjercicioCarrera,
  EjercicioGym,
  EjercicioHoriz,
  EjercicioLanz,
  EjercicioVert,
  SeccionId,
  Serie,
  SerieCarrera,
  SerieHoriz,
  SerieLanz,
  SerieVert,
  Sesion,
} from './tipos';

// ---------- Claves (sección 7) ----------
// Se construyen con ids, nunca con nombres. Los booleanos van como 1/0.

const b = (v: boolean) => (v ? '1' : '0');

/** `60|1`, o con vallas `110|1|10|1067|914`. `null` si aún no hay distancia. */
export function claveCarrera(s: Pick<SerieCarrera, 'distancia_m' | 'clavos' | 'vallas'>): string | null {
  if (s.distancia_m === null) return null;
  const base = `${s.distancia_m}|${b(s.clavos)}`;
  return s.vallas ? `${base}|${s.vallas.n}|${s.vallas.altura_mm}|${s.vallas.separacion_cm}` : base;
}

/** `pre:salto-longitud|12|1` */
export function claveHoriz(ejercicioId: string, s: Pick<SerieHoriz, 'apoyos' | 'clavos'>): string {
  return `${ejercicioId}|${s.apoyos}|${b(s.clavos)}`;
}

/** `pre:salto-altura|9|1`: con otra carrera es otra marca, como en longitud. */
export function claveVert(ejercicioId: string, s: Pick<SerieVert, 'apoyos' | 'clavos'>): string {
  return `${ejercicioId}|${s.apoyos}|${b(s.clavos)}`;
}

/** `pre:lanz-peso|6000|c`. `null` si el intento no tiene peso. */
export function claveLanz(ejercicioId: string, s: Pick<SerieLanz, 'peso_g' | 'gesto'>): string | null {
  if (s.peso_g === null) return null;
  return `${ejercicioId}|${s.peso_g}|${s.gesto === 'completo' ? 'c' : 'p'}`;
}

/** La clave de una serie, tenga marca o no: también la de un nulo. `null` si aún le falta la distancia o el peso. */
export function claveDeSerie({ seccion, serie, ejercicio }: Pick<SerieEnContexto, 'seccion' | 'serie' | 'ejercicio'>): string | null {
  switch (seccion) {
    case 'gym':
      return ejercicio.ejercicio_id;
    case 'carrera':
      return claveCarrera(serie as SerieCarrera);
    case 'horiz':
      return claveHoriz(ejercicio.ejercicio_id, serie as SerieHoriz);
    case 'vert':
      return claveVert(ejercicio.ejercicio_id, serie as SerieVert);
    case 'lanz':
      return claveLanz(ejercicio.ejercicio_id, serie as SerieLanz);
  }
}

/** El `ejercicio_id` que va dentro de una clave (todas las secciones menos carrera). */
export function ejercicioDeClave(seccion: SeccionId, clave: string): string | null {
  if (seccion === 'carrera') return null;
  return seccion === 'gym' ? clave : (clave.split('|')[0] ?? null);
}

/** Cambia el `ejercicio_id` de una clave por otro (para la fusión, 11.2). */
export function cambiarEjercicioDeClave(seccion: SeccionId, clave: string, nuevoId: string): string {
  if (seccion === 'carrera') return clave;
  if (seccion === 'gym') return nuevoId;
  const [, ...resto] = clave.split('|');
  return [nuevoId, ...resto].join('|');
}

// ---------- Recorrido ----------

export type EjercicioEnSesion = EjercicioGym | EjercicioCarrera | EjercicioHoriz | EjercicioVert | EjercicioLanz;

export interface SerieEnContexto {
  seccion: SeccionId;
  serie: Serie;
  ejercicio: EjercicioEnSesion;
  /** Posición del ejercicio dentro de su sección (desde 0). */
  indiceEjercicio: number;
  /** Bloque de carrera; `null` en el resto. */
  bloque: BloqueCarrera | null;
  indiceBloque: number | null;
  /** Posición de la serie dentro de la sesión, desde 1. */
  orden: number;
}

/** Todas las series de una sesión, en orden, con su sección, ejercicio y bloque. */
export function seriesDeSesion(sesion: Sesion): SerieEnContexto[] {
  const lista: SerieEnContexto[] = [];
  let orden = 0;
  for (const sec of sesion.secciones) {
    sec.ejercicios.forEach((ejercicio, indiceEjercicio) => {
      if (sec.tipo === 'carrera') {
        const ej = ejercicio as EjercicioCarrera;
        ej.bloques.forEach((bloque, indiceBloque) => {
          for (const serie of bloque.series) {
            lista.push({ seccion: 'carrera', serie, ejercicio: ej, indiceEjercicio, bloque, indiceBloque, orden: ++orden });
          }
        });
      } else {
        const series = (ejercicio as Exclude<EjercicioEnSesion, EjercicioCarrera>).series as Serie[];
        for (const serie of series) {
          lista.push({ seccion: sec.tipo, serie, ejercicio, indiceEjercicio, bloque: null, indiceBloque: null, orden: ++orden });
        }
      }
    });
  }
  return lista;
}

/**
 * Devuelve la sesión con cada serie transformada por `fn`. Si ninguna cambia,
 * devuelve el mismo objeto (así se sabe qué sesiones hay que volver a guardar).
 */
export function mapearSeries(sesion: Sesion, fn: (serie: Serie, seccion: SeccionId) => Serie): Sesion {
  let cambio = false;
  const mapear = <S extends Serie>(series: S[], seccion: SeccionId): S[] => {
    let cambioLista = false;
    const nuevas = series.map((s) => {
      const n = fn(s, seccion) as S;
      if (n !== s) cambioLista = true;
      return n;
    });
    if (cambioLista) cambio = true;
    return cambioLista ? nuevas : series;
  };

  const secciones = sesion.secciones.map((sec) => {
    if (sec.tipo === 'carrera') {
      const ejercicios = sec.ejercicios.map((ej) => {
        const bloques = ej.bloques.map((bl) => {
          const series = mapear(bl.series, 'carrera');
          return series === bl.series ? bl : { ...bl, series };
        });
        return bloques.every((bl, i) => bl === ej.bloques[i]) ? ej : { ...ej, bloques };
      });
      return ejercicios.every((ej, i) => ej === sec.ejercicios[i]) ? sec : { ...sec, ejercicios };
    }
    const ejercicios = (sec.ejercicios as Exclude<EjercicioEnSesion, EjercicioCarrera>[]).map((ej) => {
      const series = mapear(ej.series as Serie[], sec.tipo);
      return series === ej.series ? ej : { ...ej, series };
    });
    return ejercicios.every((ej, i) => ej === sec.ejercicios[i]) ? sec : ({ ...sec, ejercicios } as typeof sec);
  });

  return cambio ? { ...sesion, secciones } : sesion;
}

// ---------- Marca comparable de una serie ----------

export interface Marca {
  seccion: Exclude<SeccionId, 'gym'>;
  clave: string;
  /** Centésimas en carrera, cm en el resto. */
  valor: number;
  mejorEs: 'menor' | 'mayor';
  serieId: string;
  conVallas: boolean;
}

/**
 * La marca que una serie aporta a las comparaciones, o `null` si no aporta ninguna.
 * Solo cuentan las series `hecha` o `salvado` con valor válido (secciones 6 y 8).
 * Gimnasio no se compara serie a serie: su PR sale de las referencias de test (sección 7).
 */
export function marcaDeSerie(ctx: SerieEnContexto): Marca | null {
  const { serie, ejercicio } = ctx;
  switch (ctx.seccion) {
    case 'carrera': {
      const s = serie as SerieCarrera;
      const clave = claveCarrera(s);
      if (s.estado !== 'hecha' || !s.tiempo_cs || s.tiempo_cs <= 0 || clave === null) return null;
      return { seccion: 'carrera', clave, valor: s.tiempo_cs, mejorEs: 'menor', serieId: s.id, conVallas: s.vallas !== null };
    }
    case 'horiz': {
      const s = serie as SerieHoriz;
      if (s.estado !== 'hecha' || !s.distancia_cm || s.distancia_cm <= 0) return null;
      return { seccion: 'horiz', clave: claveHoriz(ejercicio.ejercicio_id, s), valor: s.distancia_cm, mejorEs: 'mayor', serieId: s.id, conVallas: false };
    }
    case 'vert': {
      const s = serie as SerieVert;
      if (s.estado !== 'salvado' || !s.altura_cm || s.altura_cm <= 0) return null;
      return { seccion: 'vert', clave: claveVert(ejercicio.ejercicio_id, s), valor: s.altura_cm, mejorEs: 'mayor', serieId: s.id, conVallas: false };
    }
    case 'lanz': {
      const s = serie as SerieLanz;
      const clave = claveLanz(ejercicio.ejercicio_id, s);
      if (s.estado !== 'hecha' || !s.distancia_cm || s.distancia_cm <= 0 || clave === null) return null;
      return { seccion: 'lanz', clave, valor: s.distancia_cm, mejorEs: 'mayor', serieId: s.id, conVallas: false };
    }
    case 'gym':
      return null;
  }
}

/** `true` si `a` es estrictamente mejor que `b`. */
export function esMejor(a: number, b: number, mejorEs: 'menor' | 'mayor'): boolean {
  return mejorEs === 'menor' ? a < b : a > b;
}
