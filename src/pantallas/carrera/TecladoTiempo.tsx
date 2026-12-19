// El teclado de Carrera: solo cifras, que entran por la derecha. Lo que hace cada
// tecla está en tiempo.ts. Va al pie de la pantalla (el tiempo de una serie) o
// dentro de una hoja (un objetivo).
import { es } from '../../textos/es';
import { centesimasDe, type TeclaTiempo } from '../tiempo';
import { noEsTiempo } from './logica';

const t = es.carrera.teclado;

const FILAS: readonly (readonly TeclaTiempo[])[] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
];

interface Props {
  cifras: string;
  /** «Bloque 1 · Serie 3 de 4 · 150 m». */
  contexto: string;
  /** Debajo del contexto; si lo escrito no es un tiempo, sale el aviso en su lugar. */
  nota: string;
  /** Con lo escrito vacío también se puede aceptar: en un objetivo, es no tenerlo. */
  admiteVacio?: boolean;
  alPulsar: (tecla: TeclaTiempo) => void;
  alAceptar: () => void;
  alCerrar: () => void;
}

export function TecladoTiempo({ cifras, contexto, nota, admiteVacio, alPulsar, alAceptar, alCerrar }: Props) {
  const tecla = (d: TeclaTiempo) => (
    <button key={d} class={d === '0' ? 'cero' : undefined} onClick={() => alPulsar(d)}>
      {d}
    </button>
  );
  return (
    <div class="teclado">
      <div class="teclado-contexto">
        <strong>{contexto}</strong>
        <span role="status">{noEsTiempo(cifras) ? t.noEsTiempo : nota}</span>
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
        <button class="avanzar" aria-label={t.aceptar} disabled={cifras === '' ? !admiteVacio : centesimasDe(cifras) === null} onClick={alAceptar}>
          ✓
        </button>
        {tecla('0')}
      </div>
    </div>
  );
}
