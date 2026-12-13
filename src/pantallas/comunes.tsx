// Piezas que comparten varias pantallas: la hoja que sube desde abajo, la barra
// de navegación, el reloj y la pantalla provisional.
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { es } from '../textos/es';
import type { SeccionId } from '../dominio/tipos';
import { colorTipoSemana } from './inicio/calendario';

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
  children: ComponentChildren;
}

/** Panel que sube desde abajo, sobre un velo oscuro. Tocar el velo lo cierra. */
export function Hoja({ titulo, sub, alCerrar, sinCruz, children }: PropsHoja) {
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
      <div class="hoja" role="dialog" aria-modal="true" aria-label={titulo}>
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

/** Etiqueta con el tipo de semana («Carga 2»), en su color del calendario. */
export function EtiquetaTipo({ tipos, tipo }: { tipos: readonly string[]; tipo: string }) {
  const color = colorTipoSemana(tipos, tipo);
  return (
    <span class="chip" style={{ background: color.fondo, color: color.texto }}>
      {tipo}
    </span>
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
