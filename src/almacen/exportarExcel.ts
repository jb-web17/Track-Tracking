// Exportación a Excel (11.3), segunda mitad: escribir el .xlsx a partir de las
// hojas que prepara `dominio/excel.ts`. La librería (write-excel-file) se carga
// solo al exportar: Vite la deja en un archivo aparte y no pesa al abrir la app.
import { es } from '../textos/es';
import { hojasExcel, nombreArchivoExcel, type Celda, type HojaExcel } from '../dominio/excel';
import type { Fecha } from '../dominio/tipos';
import type { Almacen } from './bd';

export const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Una celda en el formato de la librería: números con su formato de celda, textos como texto. */
function celda(v: Celda, formato: string | null) {
  if (v === null) return null;
  if (typeof v === 'number') return { value: v, type: Number, format: formato ?? undefined };
  return { value: v, type: String };
}

/**
 * Escribe el .xlsx: cabecera en negrita, primera fila fija y filtros activados (11.3).
 * Devuelve los bytes del archivo.
 */
export async function escribirXlsx(hojas: readonly HojaExcel[]): Promise<ArrayBuffer> {
  const { default: escribir } = await import('write-excel-file/universal-single-thread');
  return escribir(
    hojas.map((h) => ({
      sheet: h.nombre,
      data: [
        h.columnas.map((c) => ({ value: c.titulo, type: String, fontWeight: 'bold' as const })),
        ...h.filas.map((fila) => fila.map((v, i) => celda(v, h.columnas[i]!.formato))),
      ],
      columns: h.columnas.map((c) => ({ width: c.ancho })),
      stickyRowsCount: 1,
      // Filtros en la cabecera, de la primera a la última columna y fila con datos.
      autoFilter: { from: { row: 1, column: 1 }, to: { row: h.filas.length + 1, column: h.columnas.length } },
    })),
  ).toArrayBuffer();
}

/** El archivo `entreno-AAAA-MM-DD.xlsx` con todos los datos del dispositivo, listo para descargar. */
export async function exportarExcel(almacen: Almacen, hoy: Fecha): Promise<{ nombre: string; archivo: Blob }> {
  const datos = await almacen.cargarDatos();
  if (!datos) throw new Error(es.guardar.sinDatos);
  const bytes = await escribirXlsx(hojasExcel(datos));
  return { nombre: nombreArchivoExcel(hoy), archivo: new Blob([bytes], { type: TIPO_XLSX }) };
}
