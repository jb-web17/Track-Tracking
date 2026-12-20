// Lo común a las tres secciones de intentos (saltos horizontales, saltos
// verticales y lanzamientos): encontrar un intento, cambiarlo y lo que se hace
// con un ejercicio entero. Lo propio de cada una está en su archivo. Las
// funciones que cambian el entreno devuelven uno nuevo o, si no hay nada que
// cambiar, el mismo.
import { DESCANSOS_S } from './gimnasio';
import { anterioresA } from './pr';
import type { EjercicioHoriz, EjercicioLanz, EjercicioVert, Fecha, Seccion, SerieHoriz, SerieLanz, SerieVert, Sesion } from './tipos';

interface PorSeccion {
  horiz: { ejercicio: EjercicioHoriz; serie: SerieHoriz };
  vert: { ejercicio: EjercicioVert; serie: SerieVert };
  lanz: { ejercicio: EjercicioLanz; serie: SerieLanz };
}

export type SeccionDeIntentos = keyof PorSeccion;

/** El objetivo que se le puso a un ejercicio en un entreno anterior, y cuándo. */
export interface ObjetivoAnterior {
  objetivo_cm: number;
  fecha: Fecha;
}

/** Las operaciones de una sección, con los tipos de sus ejercicios y de sus intentos. */
export function intentosDe<T extends SeccionDeIntentos>(tipo: T) {
  type E = PorSeccion[T]['ejercicio'];
  type S = PorSeccion[T]['serie'];
  const seriesDe = (e: E) => e.series as S[];
  const conSeries = (e: E, series: S[]) => ({ ...e, series }) as E;

  const ejercicios = (sesion: Sesion): E[] => (sesion.secciones.find((s) => s.tipo === tipo)?.ejercicios ?? []) as E[];

  /** Cambia los ejercicios de la sección. Sin ninguno, desaparece (4.4). */
  function cambiarEjercicios(sesion: Sesion, cambio: (ejs: E[]) => E[]): Sesion {
    return {
      ...sesion,
      secciones: sesion.secciones.flatMap((s): Seccion[] => {
        if (s.tipo !== tipo) return [s];
        const nuevos = cambio(s.ejercicios as E[]);
        return nuevos.length > 0 ? [{ ...s, ejercicios: nuevos } as Seccion] : [];
      }),
    };
  }

  function cambiarEjercicio(sesion: Sesion, indice: number, cambio: (e: E) => E): Sesion {
    if (!ejercicios(sesion)[indice]) return sesion;
    return cambiarEjercicios(sesion, (ejs) => ejs.map((e, i) => (i === indice ? cambio(e) : e)));
  }

  /** Dónde está un intento: su ejercicio, la posición de los dos y él mismo. `null` si ya no está. */
  function buscar(sesion: Sesion, serieId: string): { ejercicio: E; indice: number; serie: S; posicion: number } | null {
    for (const [indice, ejercicio] of ejercicios(sesion).entries()) {
      const posicion = seriesDe(ejercicio).findIndex((s) => s.id === serieId);
      if (posicion >= 0) return { ejercicio, indice, serie: seriesDe(ejercicio)[posicion]!, posicion };
    }
    return null;
  }

  /** Cambia los intentos del ejercicio que tiene ese. `cambio` recibe todos y la posición de él. */
  function cambiarSeries(sesion: Sesion, serieId: string, cambio: (series: S[], i: number) => S[]): Sesion {
    const donde = buscar(sesion, serieId);
    return donde ? cambiarEjercicio(sesion, donde.indice, (e) => conSeries(e, cambio(seriesDe(e), donde.posicion))) : sesion;
  }

  const cambiarSerie = (sesion: Sesion, serieId: string, cambio: (s: S) => S): Sesion =>
    cambiarSeries(sesion, serieId, (series, i) => series.map((s, j) => (j === i ? cambio(s) : s)));

  return {
    ejercicios,
    cambiarEjercicio,
    buscar,
    cambiarSeries,
    cambiarSerie,

    quitarEjercicio: (sesion: Sesion, indice: number): Sesion =>
      ejercicios(sesion)[indice] ? cambiarEjercicios(sesion, (ejs) => ejs.filter((_, i) => i !== indice)) : sesion,

    /** El descanso siguiente de la lista; después del más largo, el primero. Solo cambia este entreno, no el catálogo. */
    cambiarDescanso: (sesion: Sesion, indice: number): Sesion =>
      cambiarEjercicio(sesion, indice, (e) => ({ ...e, descanso_s: DESCANSOS_S.find((d) => d > e.descanso_s) ?? DESCANSOS_S[0] })),

    /** El primer ejercicio sin intentos a partir de una posición, o `null`: a los recién añadidos hay que ponérselos. */
    siguienteVacio(sesion: Sesion, desde = 0): number | null {
      const i = ejercicios(sesion).findIndex((e, j) => j >= desde && e.series.length === 0);
      return i < 0 ? null : i;
    },

    /** Inserta intentos a partir de la posición `en`. */
    insertar: (sesion: Sesion, indice: number, en: number, nuevos: readonly S[]): Sesion =>
      cambiarEjercicio(sesion, indice, (e) => conSeries(e, [...seriesDe(e).slice(0, en), ...nuevos, ...seriesDe(e).slice(en)])),

    /** El comentario de un intento; vacío, no hay. */
    comentar: (sesion: Sesion, serieId: string, texto: string): Sesion => cambiarSerie(sesion, serieId, (s) => ({ ...s, nota: texto === '' ? null : texto })),

    eliminar: (sesion: Sesion, serieId: string): Sesion => cambiarSeries(sesion, serieId, (series, i) => series.filter((_, j) => j !== i)),

    /** Los pendientes que vienen detrás en su mismo ejercicio. */
    pendientesDetras(sesion: Sesion, serieId: string): S[] {
      const donde = buscar(sesion, serieId);
      return donde
        ? seriesDe(donde.ejercicio)
            .slice(donde.posicion + 1)
            .filter((s) => s.estado === 'pendiente')
        : [];
    },

    /** «También en los pendientes de detrás»: lo que tenga el intento en `que`. Los hechos no se tocan: cambiaría la clave de sus marcas. */
    aplicarADetras: (sesion: Sesion, serieId: string, que: keyof S): Sesion =>
      cambiarSeries(sesion, serieId, (series, i) => series.map((s, j) => (j > i && s.estado === 'pendiente' ? { ...s, [que]: series[i]![que] } : s))),

    /** El próximo por hacer, aunque sea de otro ejercicio. */
    siguiente: (sesion: Sesion): string | null =>
      ejercicios(sesion)
        .flatMap(seriesDe)
        .find((s) => s.estado === 'pendiente')?.id ?? null,

    /** «Último»: el objetivo que se le puso a ese ejercicio la última vez, en un entreno anterior. */
    ultimoObjetivo(sesiones: readonly Sesion[], sesion: Sesion, ejercicioId: string, vale: (e: E) => boolean = () => true): ObjetivoAnterior | null {
      for (const s of anterioresA(sesiones, sesion)) {
        const objetivos = ejercicios(s).flatMap((e) => (e.ejercicio_id === ejercicioId && e.objetivo_cm !== null && vale(e) ? [e.objetivo_cm] : []));
        if (objetivos.length > 0) return { objetivo_cm: objetivos.at(-1)!, fecha: s.fecha };
      }
      return null;
    },
  };
}
