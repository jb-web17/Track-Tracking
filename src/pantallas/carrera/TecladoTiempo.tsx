// El teclado de Carrera: el de cifras, con el aviso de lo que no es un tiempo.
import { es } from '../../textos/es';
import { TecladoCifras } from '../TecladoCifras';
import { centesimasDe, type TeclaCifra } from '../tiempo';
import { noEsTiempo } from './logica';

interface Props {
  cifras: string;
  /** «Bloque 1 · Serie 3 de 4 · 150 m». */
  contexto: string;
  /** Debajo del contexto; si lo escrito no es un tiempo, sale el aviso en su lugar. */
  nota: string;
  /** Con lo escrito vacío también se puede aceptar: en un objetivo, es no tenerlo. */
  admiteVacio?: boolean;
  alPulsar: (tecla: TeclaCifra) => void;
  alAceptar: () => void;
  alCerrar: () => void;
}

export function TecladoTiempo({ cifras, nota, admiteVacio, ...resto }: Props) {
  return (
    <TecladoCifras
      {...resto}
      nota={noEsTiempo(cifras) ? es.carrera.teclado.noEsTiempo : nota}
      puedeAceptar={cifras === '' ? Boolean(admiteVacio) : centesimasDe(cifras) !== null}
    />
  );
}
