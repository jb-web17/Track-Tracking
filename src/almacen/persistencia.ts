// Pedir al navegador que no borre los datos de la app por falta de espacio
// (sección 10): al instalarla, al abrirla ya instalada sin el permiso y al
// guardar el primer entreno. Si no lo concede, la app sigue igual.
import type { Datos } from '../dominio/tipos';

/** Lo que se usa de `navigator`: así las pruebas pueden pasar uno falso. */
export interface NavegadorPersistencia {
  storage?: {
    persisted?: () => Promise<boolean>;
    persist?: () => Promise<boolean>;
  };
}

/**
 * Pide el almacenamiento persistente si aún no lo tiene. Devuelve `true` si
 * queda persistente. Nunca falla: un navegador sin la función o un error dan `false`.
 */
export async function pedirPersistencia(nav: NavegadorPersistencia = navigator): Promise<boolean> {
  const storage = nav.storage;
  if (!storage?.persist) return false;
  try {
    if (storage.persisted && (await storage.persisted())) return true;
    return await storage.persist();
  } catch {
    return false;
  }
}

/** `true` si la app está abierta instalada, a pantalla completa (no en una pestaña del navegador). */
export function abiertaInstalada(ventana: VentanaInstalada = window): boolean {
  return ventana.matchMedia('(display-mode: standalone)').matches || (ventana.navigator as { standalone?: boolean }).standalone === true;
}

/** Lo que se usa de `window`. `navigator.standalone` solo existe en Safari de iPhone. */
export interface VentanaInstalada {
  matchMedia: (consulta: string) => { matches: boolean };
  navigator: object;
}

/** `true` si el entreno que se acaba de guardar es el primero del dispositivo. */
export function esPrimerEntreno(datos: Datos): boolean {
  return datos.sesiones.filter((s) => s.estado === 'guardada').length === 1;
}
