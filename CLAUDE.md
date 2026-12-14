# App de entrenamiento de atletismo

App web instalable (PWA) para registrar entrenamientos de atletismo en el móvil: gimnasio, carrera, saltos horizontales, saltos verticales y lanzamientos, todo mezclable en una misma sesión. Empieza siendo para un solo atleta (el dueño del proyecto) y más adelante para otros. Sin servidor, sin cuentas, sin coste: los datos viven en el dispositivo.

## Antes de tocar nada, lee

1. `CONTRATO_DATOS.md`: modelo de datos, unidades, estados, claves de PR, exportar/importar, capas. **Manda sobre todo lo demás.**
2. `boceto/`: las 9 pantallas diseñadas (`.dc.html`, 390 × 844). Es la referencia de **cómo se ve y se comporta** cada pantalla. Sus nombres de campo son cortos y distintos entre pantallas: tradúcelos con la tabla de la sección 15 del contrato. Sus datos de ejemplo no son coherentes entre sí: no los uses como pruebas. Son unas 5.600 líneas: **no lo leas entero**, abre solo la pantalla que vayas a construir.
3. `pruebas/ejemplo_v1.json`: copia de seguridad de ejemplo con datos realistas. Úsala para probar el Resumen, el PR y la importación.
4. `ESTADO.md`: dónde está el proyecto (qué está hecho, qué falta, decisiones, dudas y cómo probarlo). **Actualízalo al terminar cada bloque, en el mismo commit.**

## Reglas de datos (resumen; el detalle está en el contrato)

- Enteros y unidades base: tiempos en centésimas (`742` = 7,42 s), marcas en cm, pesos de artefacto en gramos. La coma decimal es solo de pantalla.
- Un nulo no es un cero. Una serie sin hacer guarda `null`.
- Estado de serie: `pendiente`, `hecha`, `no_realizada` (más `nulo` en saltos y lanzamientos; `salvado`/`fallo`/`pasado` en verticales).
- Claves de PR con `ejercicio_id`, nunca con el nombre. Una marca solo se compara con las de su misma clave.
- Los ejercicios predefinidos tienen `id` fijo (anexo A del contrato). No inventes otros.
- Los cálculos con referencias (pesos por %, objetivos) usan la referencia vigente en la fecha de la sesión, para que el pasado no cambie solo.
- **No cambies el nombre, el tipo ni el significado de un campo sin** actualizar el contrato, subir `version_esquema` y escribir la migración con su prueba.
- Autoguardado del entreno en curso en cada cambio. Si falta una decisión (contrato, sección 16), pregunta; no la inventes.

## Cómo trabajar

- **Responde siempre en español.**
- **Git desde el primer día.** Inicia un repositorio y haz un commit por cada bloque terminado y probado, con un mensaje en español que diga qué cambió. Así cualquier paso se puede deshacer.
- **Por capas.** Construye v1, comprueba que funciona y solo entonces pasa a v1.1. No adelantes funciones de capas posteriores.
- **Primero lo que no es pantalla:** tipos, validación, cálculo de PR, comparación semanal, exportar/importar y migraciones, **con pruebas automáticas** (son funciones puras y es donde más caro sale un error). Luego, las pantallas.
- Móvil primero (390 px de ancho). Textos en español de España, coma decimal, sin emoji. Funciona sin conexión.
- **Textos y formatos:** todos los textos que ve el usuario van en `src/textos/es.ts` y las pantallas los piden por nombre (`es.secciones.gym`), nunca escritos dentro del componente. Los números y las fechas se formatean con `Intl` (`Intl.NumberFormat`, `Intl.DateTimeFormat`) en el idioma de `es.ts`, no a mano: la coma decimal y los miles salen de ahí (`src/dominio/formato.ts`).
- Antes de añadir una dependencia nueva, di cuál y por qué en una línea. La exportación a `.xlsx` necesitará una librería: compara dos o tres (por ejemplo ExcelJS u otras más ligeras) y enséñame la elegida antes de instalarla. Criterios: funciona sin conexión en el navegador, tamaño, mantenimiento activo y que escriba números, fechas y formato de celda reales (contrato, sección 11.3).
- Cambios pequeños y revisables. Después de cada bloque, di en pocas líneas qué cambió y cómo comprobarlo.
- Pila técnica: PWA con TypeScript y Vite, IndexedDB para guardar. El framework de interfaz (React, Preact u otro) **no está decidido**: propón uno en la primera sesión, con una frase de motivo, y espera el visto bueno.

## Sobre quién trabaja contigo

Está aprendiendo Claude Code y programación web. Aprende bien con explicaciones **cortas y con ejemplos**. Quiere críticas francas: si algo del diseño te parece un error, dilo antes de construirlo. Quien use la app no tiene por qué saber programar: la exportación para análisis es un Excel (.xlsx), no un formato técnico (contrato, sección 11.3).

## Comandos

En Windows, si PowerShell bloquea `npm`, usa `npm.cmd` con los mismos argumentos.

- Instalar dependencias: `npm install`
- Desarrollar (servidor local): `npm run dev`
- Pruebas automáticas: `npm test` (una vez) · `npm run test:vigilar` (repite al guardar)
- Comprobar tipos: `npm run tipos`
- Generar los Excel de ejemplo (un `.xlsx` por cada copia `.json` de `pruebas/`: `ejemplo_v1.json` → `ejemplo_v1.xlsx`): `npm run excel:ejemplo`
- Compilar para publicar: `npm run build`
- Probar la versión compilada (la que funciona sin conexión): `npm run build` y después `npm run preview`
- Regenerar los iconos de `public/` (solo si cambia el dibujo): `node scripts/iconos.mjs`

Pila aprobada: Preact + TypeScript + Vite, Vitest para pruebas, `idb` para IndexedDB, `vite-plugin-pwa` para funcionar sin conexión. La validación es propia, sin librería.

## Estructura prevista

```
CLAUDE.md
CONTRATO_DATOS.md
boceto/            pantallas de referencia (no se ejecutan)
pruebas/           copias de ejemplo por versión de esquema
src/
  dominio/         tipos, validación, PR, comparación, migraciones (sin interfaz)
  almacen/         IndexedDB, autoguardado, exportar/importar
  pantallas/
```
