// El descanso entre series y la pantalla encendida. Son del entreno en curso, no
// de una sección (4.4): los lleva App y se ven en Sesión y en Gimnasio. Ninguno
// de los dos se guarda.
import { useEffect } from 'preact/hooks';
import { es } from '../textos/es';
import { formatearDuracion } from '../dominio/formato';
import { moverDescansoEnMarcha, progresoDescanso, segundosQueFaltan, type Descanso } from '../dominio/temporizador';
import { useAhora } from './comunes';

const PASO_S = 15;

interface PropsBarra {
  descanso: Descanso;
  /** Con `null` se quita. */
  alCambiar: (descanso: Descanso | null) => void;
}

/** La barra con la cuenta atrás, encima de los botones de abajo. */
export function BarraDescanso({ descanso, alCambiar }: PropsBarra) {
  useAhora(250); // vuelve a pintar la barra cuatro veces por segundo
  const ahora = Date.now(); // la hora exacta: con la de useAhora, un descanso de 2:00 podría empezar en 2:01
  const faltan = segundosQueFaltan(descanso, ahora);
  const acabado = faltan === 0;
  const mover = (segundos: number) => alCambiar(moverDescansoEnMarcha(descanso, segundos, Date.now()));
  return (
    <div class={`descanso${acabado ? ' acabado' : ''}`}>
      <div class="descanso-progreso">
        <span style={{ width: `${progresoDescanso(descanso, ahora) * 100}%` }} />
      </div>
      <div class="descanso-fila">
        <button aria-label={es.descanso.menosAria} disabled={acabado} onClick={() => mover(-PASO_S)}>
          {es.descanso.menos}
        </button>
        <span class="descanso-tiempo" role="timer">
          <span>{acabado ? es.descanso.terminado : es.descanso.titulo}</span>
          <strong>{formatearDuracion(faltan)}</strong>
        </span>
        <button aria-label={es.descanso.masAria} onClick={() => mover(PASO_S)}>
          {es.descanso.mas}
        </button>
        <button class="descanso-omitir" onClick={() => alCambiar(null)}>
          {acabado ? es.descanso.cerrar : es.descanso.omitir}
        </button>
      </div>
    </div>
  );
}

/** Vibra cuando el descanso llega a 0, si el móvil sabe y la app está en pantalla. */
export function useVibrarAlAcabar(descanso: Descanso | null): void {
  useEffect(() => {
    if (!descanso || !('vibrate' in navigator)) return;
    const falta = descanso.fin_ms - Date.now();
    if (falta <= 0) return; // lo ha acabado el usuario con «−15»
    const id = setTimeout(() => navigator.vibrate([300, 150, 300]), falta);
    return () => clearTimeout(id);
  }, [descanso]);
}

/** Si este navegador puede mantener la pantalla encendida. */
export const puedeSeguirEncendida = (): boolean => 'wakeLock' in navigator;

/**
 * Mantiene la pantalla encendida mientras `activa`. El sistema suelta el bloqueo
 * al cambiar de aplicación: al volver, se pide otra vez.
 */
export function usePantallaEncendida(activa: boolean): void {
  useEffect(() => {
    if (!activa || !puedeSeguirEncendida()) return;
    let vigente = true;
    let bloqueo: WakeLockSentinel | null = null;
    const pedir = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const nuevo = await navigator.wakeLock.request('screen');
        if (vigente) bloqueo = nuevo;
        else void nuevo.release();
      } catch {
        // El sistema puede negarse (poca batería): la pantalla se apagará como siempre.
      }
    };
    const alVolver = () => void pedir();
    alVolver();
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      vigente = false;
      document.removeEventListener('visibilitychange', alVolver);
      void bloqueo?.release();
    };
  }, [activa]);
}

/** «Mantener la pantalla encendida»: opción de cada entreno, apagada de partida. */
export function OpcionPantalla({ activa, alCambiar }: { activa: boolean; alCambiar: (activa: boolean) => void }) {
  return (
    <button class="ajuste opcion-pantalla" role="switch" aria-checked={activa} onClick={() => alCambiar(!activa)}>
      <span class="fila-textos">
        <span class="opcion-pantalla-nombre">{es.descanso.pantalla}</span>
        <span class="fila-datos">{es.descanso.pantallaSub}</span>
      </span>
      <span class="interruptor" aria-hidden="true" />
    </button>
  );
}
