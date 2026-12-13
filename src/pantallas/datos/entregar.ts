// Sacar un archivo de la app (sección 10): con el menú de compartir del móvil
// (Drive, correo…) si lo hay, y si no, descargándolo. Quien llama decide si
// eso cuenta como copia hecha: «cancelado» nunca cuenta.

export type Entrega = 'compartido' | 'descargado' | 'cancelado';

/** Lo que se usa del navegador: así las pruebas pueden pasar uno falso. */
export interface EntornoEntrega {
  canShare?: (datos: ShareData) => boolean;
  share?: (datos: ShareData) => Promise<void>;
  descargar: (nombre: string, contenido: Blob) => void;
}

/** Descarga con un enlace temporal: el navegador guarda el archivo en «Descargas». */
export function descargarConEnlace(nombre: string, contenido: Blob): void {
  const url = URL.createObjectURL(contenido);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function entornoNavegador(): EntornoEntrega {
  return {
    canShare: typeof navigator.canShare === 'function' ? (d) => navigator.canShare(d) : undefined,
    share: typeof navigator.share === 'function' ? (d) => navigator.share(d) : undefined,
    descargar: descargarConEnlace,
  };
}

/** `true` si este navegador puede compartir archivos (para ofrecer también «descargar»). */
export function puedeCompartirArchivos(entorno: EntornoEntrega, nombre: string, tipo: string): boolean {
  if (!entorno.share || !entorno.canShare) return false;
  try {
    return entorno.canShare({ files: [new File([''], nombre, { type: tipo })] });
  } catch {
    return false;
  }
}

/**
 * Comparte el archivo o, si no se puede, lo descarga. Si se cierra el menú de
 * compartir sin elegir, da «cancelado» y no descarga nada. Si compartir falla
 * por otro motivo (por ejemplo, el navegador no lo permite en ese momento), descarga.
 */
export async function entregarArchivo(
  nombre: string,
  contenido: Blob,
  entorno: EntornoEntrega = entornoNavegador(),
  soloDescargar = false,
): Promise<Entrega> {
  if (!soloDescargar && puedeCompartirArchivos(entorno, nombre, contenido.type)) {
    try {
      await entorno.share!({ files: [new File([contenido], nombre, { type: contenido.type })], title: nombre });
      return 'compartido';
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return 'cancelado';
    }
  }
  entorno.descargar(nombre, contenido);
  return 'descargado';
}
