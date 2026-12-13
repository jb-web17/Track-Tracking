// Genera un .xlsx por cada copia de seguridad .json de pruebas/ (por ejemplo,
// pruebas/ejemplo_v1.json → pruebas/ejemplo_v1.xlsx), para abrirlo en Excel,
// Google Sheets o LibreOffice y ver cómo queda la exportación.
// Cada copia se lee como en la app (validar y migrar): si no es válida, falla y dice por qué.
// Se ejecuta con: npm run excel:ejemplo
// (Va como una «prueba» de Vitest porque Vitest ya sabe ejecutar el TypeScript del proyecto.)
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { escribirXlsx } from '../src/almacen/exportarExcel';
import { leerCopia } from '../src/dominio/copia';
import { hojasExcel } from '../src/dominio/excel';

const carpeta = new URL('../pruebas/', import.meta.url);
const copias = readdirSync(carpeta).filter((n) => n.endsWith('.json'));

it('hay alguna copia .json en pruebas/', () => {
  expect(copias.length).toBeGreaterThan(0);
});

for (const nombre of copias) {
  const salida = nombre.replace(/\.json$/, '.xlsx');
  it(`genera pruebas/${salida}`, async () => {
    const lectura = leerCopia(readFileSync(new URL(nombre, carpeta), 'utf8'));
    if (!lectura.ok) throw new Error(`${nombre} no es una copia válida:\n${lectura.errores.map((e) => `${e.ruta}: ${e.mensaje}`).join('\n')}`);
    const bytes = await escribirXlsx(hojasExcel(lectura.datos));
    writeFileSync(new URL(salida, carpeta), new Uint8Array(bytes));
  });
}
