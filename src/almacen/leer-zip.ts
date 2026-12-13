// Solo para las pruebas: abre un .xlsx (que es un .zip) y devuelve el texto de
// sus archivos, para comprobar lo que lleva dentro sin depender de otra librería.
// Lee el directorio central del zip y descomprime con DecompressionStream.

async function descomprimir(datos: Uint8Array<ArrayBuffer>, metodo: number): Promise<Uint8Array> {
  if (metodo === 0) return datos; // guardado sin comprimir
  if (metodo !== 8) throw new Error(`Método de compresión no soportado: ${metodo}`);
  const flujo = new Blob([datos]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(flujo).arrayBuffer());
}

/** `{ 'xl/workbook.xml': '<?xml…', … }` */
export async function leerZip(bytes: ArrayBuffer): Promise<Record<string, string>> {
  const v = new DataView(bytes);
  const u8 = new Uint8Array(bytes);
  // Fin del directorio central: firma 0x06054b50, buscando desde el final.
  let fin = bytes.byteLength - 22;
  while (fin >= 0 && v.getUint32(fin, true) !== 0x06054b50) fin--;
  if (fin < 0) throw new Error('No es un archivo zip.');
  const total = v.getUint16(fin + 10, true);
  let p = v.getUint32(fin + 16, true);

  const archivos: Record<string, string> = {};
  for (let i = 0; i < total; i++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('Directorio central dañado.');
    const metodo = v.getUint16(p + 10, true);
    const tamano = v.getUint32(p + 20, true);
    const largoNombre = v.getUint16(p + 28, true);
    const largoExtra = v.getUint16(p + 30, true);
    const largoComentario = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const nombre = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + largoNombre));
    const inicio = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    archivos[nombre] = new TextDecoder().decode(await descomprimir(u8.subarray(inicio, inicio + tamano), metodo));
    p += 46 + largoNombre + largoExtra + largoComentario;
  }
  return archivos;
}
