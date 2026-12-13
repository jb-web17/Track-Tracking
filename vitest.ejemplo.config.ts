// Configuración solo para `npm run excel:ejemplo` (genera pruebas/ejemplo_v1.xlsx).
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['scripts/excel-ejemplo.ts'] },
});
