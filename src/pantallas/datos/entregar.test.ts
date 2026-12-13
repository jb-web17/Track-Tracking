import { entregarArchivo, type EntornoEntrega } from './entregar';

const ARCHIVO = new Blob(['{}'], { type: 'application/json' });

/** Un navegador falso: comparte (o falla con `error`) y apunta lo que se descargó. */
function entorno(opciones: { compartir: boolean; error?: string }) {
  const descargas: string[] = [];
  const compartidos: string[] = [];
  const e: EntornoEntrega = {
    descargar: (nombre) => descargas.push(nombre),
  };
  if (opciones.compartir) {
    e.canShare = () => true;
    e.share = async (d) => {
      if (opciones.error) throw Object.assign(new Error('fallo'), { name: opciones.error });
      compartidos.push(d.files![0]!.name);
    };
  }
  return { e, descargas, compartidos };
}

describe('sacar un archivo de la app (sección 10)', () => {
  it('con menú de compartir, comparte y no descarga', async () => {
    const { e, descargas, compartidos } = entorno({ compartir: true });
    expect(await entregarArchivo('copia.json', ARCHIVO, e)).toBe('compartido');
    expect(compartidos).toEqual(['copia.json']);
    expect(descargas).toEqual([]);
  });

  it('si se cierra el menú sin elegir, es «cancelado» y no se descarga nada', async () => {
    const { e, descargas } = entorno({ compartir: true, error: 'AbortError' });
    expect(await entregarArchivo('copia.json', ARCHIVO, e)).toBe('cancelado');
    expect(descargas).toEqual([]);
  });

  it('si compartir falla por otro motivo, descarga', async () => {
    const { e, descargas } = entorno({ compartir: true, error: 'NotAllowedError' });
    expect(await entregarArchivo('copia.json', ARCHIVO, e)).toBe('descargado');
    expect(descargas).toEqual(['copia.json']);
  });

  it('sin menú de compartir, o si se pide solo descargar, descarga', async () => {
    const sin = entorno({ compartir: false });
    expect(await entregarArchivo('copia.json', ARCHIVO, sin.e)).toBe('descargado');
    const con = entorno({ compartir: true });
    expect(await entregarArchivo('copia.json', ARCHIVO, con.e, true)).toBe('descargado');
    expect(con.compartidos).toEqual([]);
  });

  it('un navegador que no comparte ese tipo de archivo descarga', async () => {
    const { e, descargas } = entorno({ compartir: true });
    e.canShare = () => false;
    expect(await entregarArchivo('datos.xlsx', ARCHIVO, e)).toBe('descargado');
    expect(descargas).toEqual(['datos.xlsx']);
  });
});
