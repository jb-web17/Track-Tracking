// Piezas que comparten varias pantallas: el «atrás», la hoja que sube desde
// abajo, el contador − valor +, la barra de navegación, el reloj y la pantalla
// provisional.
import { createContext, type ComponentChildren } from 'preact';
import { useContext, useEffect, useRef, useState } from 'preact/hooks';
import { es } from '../textos/es';
import type { SeccionId } from '../dominio/tipos';
import type { Atras, Capa } from './atras';

/** El «atrás» de la app (atras.ts). Lo crea App. */
export const AtrasContexto = createContext<Atras | null>(null);

export function useAtras(): Atras {
  const atras = useContext(AtrasContexto);
  if (!atras) throw new Error('useAtras necesita AtrasContexto');
  return atras;
}

export interface Hojas<T> {
  hoja: T | null;
  /** Abre la hoja con su entrada en el historial. */
  abrir: (hoja: T) => void;
  /** ✕, velo, «Cancelar»: como el gesto «atrás». Si la hoja ya no está arriba, no hace nada. */
  cerrar: () => void;
  /** Cambia lo que se ve sin tocar el historial: otra hoja en la misma entrada, o ninguna porque otra capa ocupa su entrada. */
  cambiar: (hoja: T | null) => void;
}

/** La hoja abierta de una pantalla. Cada `abrir` apila una entrada; «atrás» la cierra. */
export function useHojas<T>(): Hojas<T> {
  const atras = useAtras();
  const [hoja, setHoja] = useState<T | null>(null);
  const capa = useRef<Capa | null>(null);
  return {
    hoja,
    abrir: (h) => {
      setHoja(h);
      capa.current = { hoja: true, alQuitar: () => setHoja(null) };
      atras.abrir(capa.current);
    },
    cerrar: () => atras.cerrar(capa.current),
    cambiar: setHoja,
  };
}

/** Colores de cada sección, como en el boceto de la pantalla Sesión. */
export const COLOR_SECCION: Record<SeccionId, string> = {
  carrera: '#0C447C',
  horiz: '#16796B',
  vert: '#534AB7',
  gym: '#993C1D',
  lanz: '#854F0B',
};

/** La hora actual, refrescada cada `cadaMs` (para la duración del entreno y el «hoy»). */
export function useAhora(cadaMs: number): number {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), cadaMs);
    return () => clearInterval(id);
  }, [cadaMs]);
  return ahora;
}

interface PropsHoja {
  titulo: string;
  sub?: string;
  alCerrar: () => void;
  /** Sin la cruz de cerrar: la hoja tiene su propio botón «Cancelar». */
  sinCruz?: boolean;
  /** Para confirmar algo que borra datos: el título va en rojo. */
  peligro?: boolean;
  /** Para decir que algo ha salido bien: el título va en verde. */
  exito?: boolean;
  /** Ocupa casi toda la pantalla y no cambia de alto: para las que llevan buscador, que al filtrar se quedarían bajo el teclado. */
  alta?: boolean;
  children: ComponentChildren;
}

/** Panel que sube desde abajo, sobre un velo oscuro. Tocar el velo, la ✕ o Esc llaman a `alCerrar`. */
export function Hoja({ titulo, sub, alCerrar, sinCruz, peligro, exito, alta, children }: PropsHoja) {
  useEffect(() => {
    const alPulsar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') alCerrar();
    };
    document.addEventListener('keydown', alPulsar);
    return () => document.removeEventListener('keydown', alPulsar);
  }, [alCerrar]);
  return (
    <>
      <div class="velo" onClick={alCerrar} />
      <div class={`hoja${peligro ? ' hoja-peligro' : ''}${exito ? ' hoja-exito' : ''}${alta ? ' hoja-alta' : ''}`} role="dialog" aria-modal="true" aria-label={titulo}>
        <div class="hoja-cabecera">
          <span class="hoja-titulo">{titulo}</span>
          {!sinCruz && (
            <button class="boton-cerrar" aria-label={es.navegacion.cerrar} onClick={alCerrar}>
              ✕
            </button>
          )}
        </div>
        {sub && <div class="hoja-sub">{sub}</div>}
        {children}
      </div>
    </>
  );
}

interface PropsContador {
  /** Qué se cuenta: lo leen los lectores de pantalla en cada botón. */
  nombre: string;
  /** El valor, ya formateado. */
  valor: string;
  /** Con un paso de −1 o +1. */
  alMover: (pasos: -1 | 1) => void;
}

/** «− 12 +»: un número que se sube o se baja a toques. Los límites los pone quien lo usa. */
export function Contador({ nombre, valor, alMover }: PropsContador) {
  return (
    <span class="contador">
      <button type="button" aria-label={es.contador.menos(nombre)} onClick={() => alMover(-1)}>
        −
      </button>
      <span class="contador-valor">{valor}</span>
      <button type="button" aria-label={es.contador.mas(nombre)} onClick={() => alMover(1)}>
        +
      </button>
    </span>
  );
}

/** Un ajuste con su contador: «Descanso por defecto  − 2:00 +». */
export function Ajuste({ nombre, nota, valor, alMover }: { nombre: string; nota?: string; valor: string; alMover: (pasos: -1 | 1) => void }) {
  return (
    <div class="ajuste">
      <span class="fila-textos">
        <span class="campo-nombre">{nombre}</span>
        {nota && <span class="campo-ayuda">{nota}</span>}
      </span>
      <Contador nombre={nombre} valor={valor} alMover={alMover} />
    </div>
  );
}

interface PropsOpciones<T extends string> {
  valores: readonly T[];
  textos: Readonly<Record<T, string>>;
  valor: T;
  alElegir: (valor: T) => void;
}

/** Botones de los que se elige uno. */
export function Opciones<T extends string>({ valores, textos, valor, alElegir }: PropsOpciones<T>) {
  return (
    <div class="opciones">
      {valores.map((v) => (
        <button key={v} aria-pressed={v === valor} onClick={() => alElegir(v)}>
          {textos[v]}
        </button>
      ))}
    </div>
  );
}

/** Para el `ref` de una fila de filtros que se desplaza de lado: al abrirse, el elegido queda a la vista. */
export function verElegido(fila: HTMLElement | null): void {
  fila?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
}

/** Una cifra de la cabecera de un entreno: «Duración» y, debajo, «32 min». */
export function Cifra({ nombre, valor, color }: { nombre: string; valor: string; color?: string | undefined }) {
  return (
    <div class="sesion-cifra">
      <span class="sesion-cifra-nombre">{nombre}</span>
      <span class="sesion-cifra-valor" style={color ? { color } : undefined}>
        {valor}
      </span>
    </div>
  );
}

export type Pestana = 'inicio' | 'marcas' | 'resumen';

/** Barra inferior. «Historial» llega en v1.1 (contrato, sección 14): por eso no está. */
export function Navegacion({ actual, alElegir }: { actual: Pestana; alElegir: (p: Pestana) => void }) {
  const pestanas: Pestana[] = ['inicio', 'marcas', 'resumen'];
  return (
    <nav class="navegacion">
      {pestanas.map((p) => (
        <button key={p} aria-current={p === actual ? 'page' : undefined} onClick={() => alElegir(p)}>
          {es.navegacion[p]}
        </button>
      ))}
    </nav>
  );
}

/** Hueco para una pantalla que aún no está hecha. Se quita al construirla. */
export function Provisional({ titulo, alVolver }: { titulo: string; alVolver?: () => void }) {
  return (
    <div class="pantalla">
      <div class="centro">
        <span class="fin-titulo">{es.provisional.titulo}</span>
        <span class="fin-sub">{es.provisional.texto(titulo)}</span>
        {alVolver && (
          <button class="boton boton-borde" onClick={alVolver}>
            {es.provisional.volver}
          </button>
        )}
      </div>
    </div>
  );
}
