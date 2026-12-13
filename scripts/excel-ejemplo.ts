// Genera pruebas/ejemplo_v1.xlsx a partir de pruebas/ejemplo_v1.json, para
// abrirlo en Excel, Google Sheets o LibreOffice y ver cómo queda la exportación.
// Se ejecuta con: npm run excel:ejemplo
// (Va como una «prueba» de Vitest porque Vitest ya sabe ejecutar el TypeScript del proyecto.)
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { escribirXlsx } from '../src/almacen/exportarExcel';
import { datosDelEjemplo } from '../src/dominio/ayuda-pruebas';
import { hojasExcel } from '../src/dominio/excel';

it('genera pruebas/ejemplo_v1.xlsx', async () => {
  const bytes = await escribirXlsx(hojasExcel(datosDelEjemplo()));
  writeFileSync(new URL('../pruebas/ejemplo_v1.xlsx', import.meta.url), new Uint8Array(bytes));
});
