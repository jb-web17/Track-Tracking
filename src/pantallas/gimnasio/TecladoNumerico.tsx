// El teclado propio de Gimnasio (boceto/Gimnasio.dc.html). Lo que hace cada tecla está en teclado.ts.
import { es } from '../../textos/es';
import { separadorDecimal } from '../../dominio/formato';
import type { Campo, Digito, Tecla } from './teclado';

const t = es.gimnasio.teclado;

interface Props {
  campo: Campo;
  /** «Sentadilla a 90° · Serie 3 · Peso (kg)». */
  contexto: string;
  /** «Carga 1, misma serie: 5 × 90 kg», o vacío si no hay con qué comparar. */
  anterior: string;
  /** Con 0 reps no se puede confirmar. */
  puedeAvanzar: boolean;
  alPulsar: (tecla: Tecla) => void;
  /** «→»: de kg a reps. «✓»: confirma la serie y pasa a la siguiente. */
  alAvanzar: () => void;
  alCerrar: () => void;
}

export function TecladoNumerico({ campo, contexto, anterior, puedeAvanzar, alPulsar, alAvanzar, alCerrar }: Props) {
  const digitos = (...teclas: Digito[]) =>
    teclas.map((d) => (
      <button key={d} onClick={() => alPulsar(d)}>
        {d}
      </button>
    ));
  return (
    <div class="teclado">
      <div class="teclado-contexto">
        <strong>{contexto}</strong>
        <span>{anterior}</span>
      </div>
      <div class="teclado-teclas">
        {digitos('1', '2', '3')}
        <button class="especial" aria-label={t.cerrar} onClick={alCerrar}>
          ▾
        </button>
        {digitos('4', '5', '6')}
        <button class="especial" aria-label={t.mas[campo]} onClick={() => alPulsar('mas')}>
          +
        </button>
        {digitos('7', '8', '9')}
        <button class="especial" aria-label={t.menos[campo]} onClick={() => alPulsar('menos')}>
          −
        </button>
        <button aria-label={t.coma} disabled={campo === 'reps'} onClick={() => alPulsar('coma')}>
          {separadorDecimal()}
        </button>
        {digitos('0')}
        <button class="especial" aria-label={t.borrar} onClick={() => alPulsar('borrar')}>
          ⌫
        </button>
        <button class="avanzar" aria-label={campo === 'kg' ? t.aReps : t.confirmar} disabled={!puedeAvanzar} onClick={alAvanzar}>
          {campo === 'kg' ? '→' : '✓'}
        </button>
      </div>
    </div>
  );
}
