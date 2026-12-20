// Saber que hay una versión nueva de la app y pasar a ella cuando el usuario
// quiera. El navegador la descarga entera en segundo plano y la deja esperando:
// sin este aviso, solo entra cuando se cierran todas las ventanas de la app.
//
// Va a mano y no con el registro de vite-plugin-pwa porque aquel recarga todas
// las ventanas que han visto el aviso, aunque tengan un entreno a medias. Aquí
// solo se recarga la ventana en la que se toca «Actualizar».
import { useEffect, useRef, useState } from 'preact/hooks';

/** Al volver a la app se pregunta si hay otra versión, como mucho una vez por hora. */
export const ENTRE_BUSQUEDAS_MS = 60 * 60 * 1000;

interface Avisos {
  /** Hay una descargada y esperando. */
  alHaberNueva: () => void;
  /** La han activado desde otra ventana: esta sigue con la de antes hasta que se recargue. */
  alActivarseEnOtra: () => void;
  recargar: () => void;
}

export interface Vigilante {
  actualizar: () => void;
  buscar: (ahora: number) => void;
}

/** `direccion`: la carpeta de la app («/» o «/Track-Tracking/»). */
export async function vigilarVersion(contenedor: ServiceWorkerContainer, direccion: string, avisos: Avisos, ahora: number): Promise<Vigilante> {
  const registro = await contenedor.register(`${direccion}sw.js`, { scope: direccion });
  let ultimaBusqueda = ahora;
  let pedida = false;

  /** En la primera instalación no hay ninguna activa: no es una versión nueva. */
  const mirar = () => {
    if (registro.waiting && registro.active) avisos.alHaberNueva();
  };
  const seguir = () => registro.installing?.addEventListener('statechange', mirar);
  registro.addEventListener('updatefound', seguir);
  seguir();
  mirar();
  contenedor.addEventListener('controllerchange', () => {
    if (!pedida) avisos.alActivarseEnOtra();
  });

  return {
    actualizar() {
      const nueva = registro.waiting;
      if (!nueva) {
        // Otra ventana ya la ha activado: basta con recargar.
        avisos.recargar();
        return;
      }
      if (!pedida) {
        nueva.addEventListener('statechange', () => {
          if (nueva.state === 'activated') avisos.recargar();
        });
      }
      pedida = true;
      nueva.postMessage({ type: 'SKIP_WAITING' });
    },
    buscar(momento) {
      if (momento - ultimaBusqueda < ENTRE_BUSQUEDAS_MS) return;
      ultimaBusqueda = momento;
      registro.update().catch(() => {}); // sin conexión: la próxima vez
    },
  };
}

export interface VersionNueva {
  hay: boolean;
  /** Ya está activa, porque se actualizó en otra ventana. */
  activada: boolean;
  actualizar: () => void;
}

/** En desarrollo no hay service worker: nunca hay versión nueva. */
export function useVersionNueva(): VersionNueva {
  const [estado, setEstado] = useState({ hay: false, activada: false });
  const vigilante = useRef<Vigilante | null>(null);

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    const avisos: Avisos = {
      alHaberNueva: () => setEstado((e) => ({ ...e, hay: true })),
      alActivarseEnOtra: () => setEstado({ hay: true, activada: true }),
      recargar: () => window.location.reload(),
    };
    vigilarVersion(navigator.serviceWorker, import.meta.env.BASE_URL, avisos, Date.now()).then(
      (v) => (vigilante.current = v),
      () => {}, // el navegador no deja registrarlo (una ventana privada, por ejemplo): la app va igual, con conexión
    );
    const alVolver = () => {
      if (document.visibilityState === 'visible') vigilante.current?.buscar(Date.now());
    };
    document.addEventListener('visibilitychange', alVolver);
    return () => document.removeEventListener('visibilitychange', alVolver);
  }, []);

  return { ...estado, actualizar: () => vigilante.current?.actualizar() };
}
