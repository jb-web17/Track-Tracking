// Lo que comparten las pantallas de sección (Gimnasio, Carrera…): lo que reciben,
// la cabecera con sus cifras, el pie, que la serie que toca quede a la vista, y
// el final del menú de una serie.
import type { ComponentChildren, RefObject } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { es } from '../textos/es';
import { formatearEntero, formatearMinutos } from '../dominio/formato';
import { semanaDeFecha } from '../dominio/resumen';
import { esAPosteriori } from '../dominio/sesion';
import type { Datos, SeccionId, Sesion } from '../dominio/tipos';
import { Cifra, useAtras } from './comunes';
import { colorTipoSemana } from './inicio/calendario';
import { cuando, minutosDe } from './sesion/logica';

/** Lo que recibe la pantalla de cualquier sección. */
export interface PropsSeccion {
  sesion: Sesion;
  /** Es la copia de trabajo de un entreno guardado (4.4.1). */
  editando: boolean;
  datos: Datos;
  ahora: number;
  alCambiar: (cambio: (s: Sesion) => Sesion) => void;
  /** Se acaba de hacer una serie o un intento: empieza su descanso (0: no hay). */
  alDescansar: (segundos: number) => void;
  /** La serie que se viene a corregir desde Marcas: sale señalada y a la vista. */
  serieSenalada: string | null;
  alTerminar: () => void;
  /** La barra de descanso, si está en marcha. */
  descanso: ComponentChildren;
  /** «Mantener la pantalla encendida», si se puede. */
  opciones: ComponentChildren;
}

/** Lo que reciben las que añaden ejercicios desde la lista: todas menos Carrera. */
export interface PropsConLista extends PropsSeccion {
  /** La posición del primer ejercicio recién añadido: al entrar se abre la hoja con la que se empieza. `null`: no hay ninguno nuevo. */
  nuevosDesde: number | null;
  /** Ya se ha abierto: si la hoja se cierra, no insiste. */
  alVerNuevos: () => void;
  alAnadirEjercicio: () => void;
}

/** En un día de test, cómo se marca un test en esa sección. */
export function BannerTest({ texto }: { texto: string }) {
  return (
    <div class="banner-test">
      <strong>{es.sesion.bannerTestNegrita}</strong> {texto}
    </div>
  );
}

/** La sección, vacía. */
export function Vacia({ titulo = es.gimnasio.vacio, texto = es.gimnasio.vacioSub }: { titulo?: string; texto?: string }) {
  return (
    <div class="vacia">
      <span class="vacia-titulo">{titulo}</span>
      <span class="vacia-texto">{texto}</span>
    </div>
  );
}

interface PropsPie {
  /** «+ Añadir salto». */
  anadir: string;
  alAnadir: () => void;
  editando: boolean;
  alTerminar: () => void;
}

/** Los dos botones de abajo: añadir y terminar. */
export function PieSeccion({ anadir, alAnadir, editando, alTerminar }: PropsPie) {
  return (
    <div class="pie">
      <button class="boton boton-borde" onClick={alAnadir}>
        {anadir}
      </button>
      <button class="boton boton-acento" onClick={alTerminar}>
        {editando ? es.edicion.terminarEdicion : es.sesion.terminar}
      </button>
    </div>
  );
}

interface PropsCabecera {
  tipo: SeccionId;
  sesion: Sesion;
  editando: boolean;
  datos: Datos;
  ahora: number;
  alCambiar: (cambio: (s: Sesion) => Sesion) => void;
  /** Las que van detrás de la duración, ya formateadas. */
  cifras: readonly { nombre: string; valor: string }[];
  /** Botones propios de la sección, delante de «Día de test». */
  children?: ComponentChildren;
}

export function CabeceraSeccion({ tipo, sesion, editando, datos, ahora, alCambiar, cifras, children }: PropsCabecera) {
  const atras = useAtras();
  const enDirecto = !editando && !esAPosteriori(sesion);
  const minutos = minutosDe(sesion, ahora, enDirecto);
  const semana = semanaDeFecha(datos.semanas, sesion.fecha);
  const color = colorTipoSemana(datos.ajustes.tipos_semana, semana?.tipo ?? null);
  return (
    <>
      <div class="sesion-cabecera">
        <button class="boton-volver" aria-label={es.sesion.volverSesion} onClick={() => atras.atras()}>
          ‹
        </button>
        <div class="sesion-cabecera-textos">
          <div class="sesion-titulo">{es.secciones[tipo]}</div>
          <div class="sesion-sub">
            <span>{cuando(sesion, enDirecto)} ·</span>
            {children}
            <button class="chip-test" aria-pressed={sesion.es_dia_test} aria-label={es.sesion.diaTestAria} onClick={() => alCambiar((s) => ({ ...s, es_dia_test: !s.es_dia_test }))}>
              {sesion.es_dia_test ? es.sesion.diaTestActivo : es.sesion.diaTest}
            </button>
          </div>
        </div>
        {semana && (
          <span class="chip" style={{ background: color.fondo, color: color.texto }}>
            {semana.tipo}
          </span>
        )}
      </div>

      <div class="sesion-cifras">
        <Cifra nombre={es.sesion.duracion} valor={minutos === null ? es.edicion.sinDuracion : formatearMinutos(minutos)} color={enDirecto ? 'var(--acento)' : undefined} />
        {cifras.map((c) => (
          <Cifra key={c.nombre} {...c} />
        ))}
      </div>
    </>
  );
}

interface SerieALaVista {
  /** La próxima por hacer. */
  siguiente: string | null;
  /** La que tiene el teclado. */
  foco: string | null;
  /** La que se viene a corregir desde Marcas. */
  senalada: string | null;
  /** Ya hay alguna hecha. */
  aMedias: boolean;
}

/** Para el `ref` de la lista: la serie que toca (la que lleva `data-serie`) queda siempre a la vista. */
export function useSerieALaVista({ siguiente, foco, senalada, aMedias }: SerieALaVista): RefObject<HTMLDivElement | null> {
  const lista = useRef<HTMLDivElement>(null);
  const llevarA = (serieId: string | null, donde: ScrollLogicalPosition) => {
    if (serieId) lista.current?.querySelector(`[data-serie="${serieId}"]`)?.scrollIntoView({ block: donde });
  };
  const recienAbierta = useRef(true);
  useEffect(() => {
    // Al volver con el entreno a medias, en el centro; después, solo si no se ve.
    if (recienAbierta.current && senalada) llevarA(senalada, 'center');
    else llevarA(siguiente, recienAbierta.current && aMedias ? 'center' : 'nearest');
    recienAbierta.current = false;
  }, [siguiente]);
  useEffect(() => llevarA(foco, 'nearest'), [foco]);
  return lista;
}

/** El RPE de una serie, de 1 a 10. Solo se elige con la serie hecha. */
export function ElegirRpe({ rpe, hecha, alElegir }: { rpe: number | null; hecha: boolean; alElegir: (rpe: number) => void }) {
  return (
    <>
      <span class="plan-nota">{hecha ? es.gimnasio.hojaSerie.rpe : es.gimnasio.hojaSerie.rpePendiente}</span>
      <div class="rpe rpe-serie">
        {es.sesion.rpeNotas.map((_, i) => {
          const n = i + 1;
          return (
            <button key={n} class={n <= 5 ? 'suave' : n <= 7 ? 'medio' : 'duro'} disabled={!hecha} aria-pressed={rpe === n} onClick={() => alElegir(n)}>
              {formatearEntero(n)}
            </button>
          );
        })}
      </div>
    </>
  );
}

interface PropsFinal {
  /** En saltos son intentos, no series. */
  textos?: Record<'insertar' | 'noRealizada' | 'pendiente' | 'eliminar' | 'listo', string>;
  estado: string;
  alInsertar: () => void;
  alDejar: (estado: 'pendiente' | 'no_realizada') => void;
  /** `null`: la serie aún no está guardada y no hay nada que eliminar. */
  alEliminar: (() => void) | null;
  alCerrar: () => void;
}

/** El final del menú de una serie: insertar, «No realizada», «Dejar pendiente», eliminar y «Listo». */
export function FinalMenuSerie({ textos: t = es.gimnasio.hojaSerie, estado, alInsertar, alDejar, alEliminar, alCerrar }: PropsFinal) {
  return (
    <>
      <button class="enlace-acento" onClick={alInsertar}>
        {t.insertar}
      </button>
      <div class="serie-enlaces">
        <button class="boton-texto" disabled={estado === 'no_realizada'} onClick={() => alDejar('no_realizada')}>
          {t.noRealizada}
        </button>
        <button class="boton-texto" disabled={estado === 'pendiente'} onClick={() => alDejar('pendiente')}>
          {t.pendiente}
        </button>
        {alEliminar && (
          <button class="boton-texto peligro" onClick={alEliminar}>
            {t.eliminar}
          </button>
        )}
      </div>
      <button class="boton boton-acento" onClick={alCerrar}>
        {t.listo}
      </button>
    </>
  );
}
