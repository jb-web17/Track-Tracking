// El teclado de solo cifras, que entran por la derecha: los tiempos de Carrera y
// las distancias de los saltos. Va al pie de la pantalla (lo hecho) o dentro de
// una hoja (un objetivo).
import { es } from '../textos/es';
import type { TeclaCifra } from './tiempo';

const t = es.carrera.teclado;

const FILAS: readonly (readonly TeclaCifra[])[] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
];

interface Props {
  /** «Bloque 1 · Serie 3 de 4 · 150 m». */
  contexto: string;
  /** Debajo del contexto: una ayuda o por qué no vale lo escrito. */
  nota: string;
  /** Si se puede pulsar ✓ con lo que hay escrito. */
  puedeAceptar: boolean;
  alPulsar: (tecla: TeclaCifra) => void;
  alAceptar: () => void;
  alCerrar: () => void;
}

export function TecladoCifras({ contexto, nota, puedeAceptar, alPulsar, alAceptar, alCerrar }: Props) {
  const tecla = (d: TeclaCifra) => (
    <button key={d} class={d === '0' ? 'cero' : undefined} onClick={() => alPulsar(d)}>
      {d}
    </button>
  );
  return (
    <div class="teclado">
      <div class="teclado-contexto">
        <strong>{contexto}</strong>
        <span role="status">{nota}</span>
      </div>
      <div class="teclado-teclas teclado-tiempo">
        {FILAS[0]!.map(tecla)}
        <button class="especial" aria-label={t.cerrar} onClick={alCerrar}>
          ▾
        </button>
        {FILAS[1]!.map(tecla)}
        <button class="especial" aria-label={t.borrar} onClick={() => alPulsar('borrar')}>
          ⌫
        </button>
        {FILAS[2]!.map(tecla)}
        <button class="avanzar" aria-label={t.aceptar} disabled={!puedeAceptar} onClick={alAceptar}>
          ✓
        </button>
        {tecla('0')}
      </div>
    </div>
  );
}
