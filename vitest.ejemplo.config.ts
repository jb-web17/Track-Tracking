// Configuración solo para `npm run excel:ejemplo` (genera un .xlsx por cada copia .json de pruebas/).
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['scripts/excel-ejemplo.ts'] },
});
