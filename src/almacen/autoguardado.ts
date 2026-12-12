// Autoguardado del entreno en curso (sección 10): cada cambio llega a
// IndexedDB con 1 s de retraso como mucho. Si el usuario sigue tocando, no se
// espera a que pare: el primer cambio sin guardar marca el plazo.
import type { Sesion } from '../dominio/tipos';

export interface Autoguardado {
  /** Avisa de un cambio. Se escribirá la versión más reciente antes de `retrasoMs`. */
  programar(sesion: Sesion): void;
  /** Escribe ya lo pendiente (al ocultar la app o antes de terminar el entreno). */
  vaciar(): Promise<void>;
  /** `true` si hay un cambio que aún no está en IndexedDB. */
  hayPendiente(): boolean;
}

export interface OpcionesAutoguardado {
  retrasoMs?: number;
  /** Se llama si una escritura falla. El cambio no se pierde: se reintenta. */
  alFallar?: (error: unknown) => void;
}

export function crearAutoguardado(escribir: (sesion: Sesion) => Promise<unknown>, opciones: OpcionesAutoguardado = {}): Autoguardado {
  const retraso = opciones.retrasoMs ?? 1000;
  let pendiente: Sesion | null = null;
  let temporizador: ReturnType<typeof setTimeout> | null = null;
  // Las escrituras van en fila: una versión vieja nunca pisa a una más nueva.
  let fila: Promise<void> = Promise.resolve();

  const escribirPendiente = async () => {
    const sesion = pendiente;
    if (!sesion) return;
    pendiente = null;
    try {
      await escribir(sesion);
    } catch (error) {
      if (pendiente === null) pendiente = sesion; // si no hay otra más nueva, se reintenta esta
      opciones.alFallar?.(error);
      armar();
    }
  };

  const armar = () => {
    if (temporizador !== null) return;
    temporizador = setTimeout(() => {
      temporizador = null;
      fila = fila.then(escribirPendiente);
    }, retraso);
  };

  return {
    programar(sesion) {
      pendiente = sesion;
      armar();
    },
    async vaciar() {
      if (temporizador !== null) {
        clearTimeout(temporizador);
        temporizador = null;
      }
      fila = fila.then(escribirPendiente);
      await fila;
    },
    hayPendiente: () => pendiente !== null,
  };
}
