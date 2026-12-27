# Estado del proyecto

**Actualizado:** 27 de diciembre de 2026 · rama `v2/marcas`, que sale de `v1/dominio`.

Este archivo dice dónde está el proyecto sin depender del historial de ninguna conversación. Es un resumen: si choca con `CONTRATO_DATOS.md`, manda el contrato. Se actualiza al terminar cada bloque, en el mismo commit.

**En una frase:** la base de la v1 está hecha y probada (datos, PR, copias, Excel, app instalable, Inicio, Sesión, «Tus datos», editar, añadir o borrar entrenos y el gesto «atrás»), y está publicada en https://jb-web17.github.io/Track-Tracking/. Desde la publicación del 20 dic ya se puede apuntar un entreno completo de todas las secciones: esquema 2 (apartado 1.11), lista de ejercicios y crear ejercicio (1.12), Gimnasio (1.13), Marcas (1.14), Carrera (1.15), Saltos horizontales (1.16), Saltos verticales (1.17) y Lanzamientos (1.18). También están el Resumen semanal (1.19), archivar los ejercicios tuyos (1.20) y el aviso de versión nueva (1.21). **Desde la publicación del 27 dic** están además: marcar una serie de carrera como hecha sin su tiempo (1.22), las marcas de altura y pértiga por apoyos (1.23), el Resumen con desplegables (1.24) y los pesos de los lanzamientos (1.25). **Y la versión 2** (día de test, RIR y Marcas): están hechos los datos (1.26) y los cálculos: los tests de gimnasio (1.27) y los ciclos, los periodos y los rodajes (1.28). De las pantallas están el día de test, de «Iniciar entreno» a «Tus tests de hoy» (1.30), la lista de Marcas con el detalle de gimnasio (1.31), ver un entreno guardado (1.32) y el detalle de carrera, saltos y lanzamientos, día a día (1.33). Para cerrar la v1 falta lo del final de la sección 2.

---

## 1. Qué está hecho

Cada bloque lleva sus commits (hash y nombre) y lo que se puede ver o probar.

### 1.1 Punto de partida y contrato

- `3115730` Documentos de partida: CLAUDE.md, contrato de datos y boceto
- `437c599` Añade el boceto de 9 pantallas, la copia de ejemplo v1 y .gitignore (vídeos y PDF fuera del repositorio)
- `281eaaa` Contrato: choques al fusionar, clave de referencia de gimnasio y referencia nueva sin efecto en la sesión en curso
- `05f7ed1` Contrato: peso planeado en % sin RM no propone peso (5.1); ejercicio repetido se compara por orden de aparición (9)
- `6a5e3ee` Contrato: almacenes auxiliares meta y copias_automaticas (solo las tres últimas) y aviso de copia precisado (10); Reemplazar todo con entreno en curso exige aviso y confirmación (11.2)
- `5179e7e` Contrato: editar, añadir a posteriori y borrar entrenos (4.4.1, 4.3, 4.6, 7.5, 10, 14, 16)

**Qué se ve:** nada en la app. Cada cambio del contrato tiene su fila en la sección 17. Ninguno de estos tocó la estructura de los datos; el primero que lo hace es el del 19 dic, que sube `version_esquema` a `2` (apartado 1.11).

### 1.2 Dominio (funciones puras, sin pantalla)

- `80e7abb` Proyecto Vite + Preact + TypeScript; dominio: tipos, catálogo predefinido, formatos de pantalla y fechas, con pruebas
- `85fdbb5` Dominio: validación de copias y datos (sección 12) con pruebas sobre ejemplo_v1.json
- `0c85082` Dominio: claves de comparación, referencia vigente (sin efecto en la sesión en curso), Epley, peso planeado, objetivo de carrera y cálculo de PR, con pruebas
- `524e748` Dominio: comparación semanal del Resumen y columna «anterior», con pruebas (60 m −6 cs; sentadilla 105,0 → 110,8)
- `b6460ef` Dominio: copia de seguridad (exportar, leer, reemplazar, fusionar con resolución de choques) y migraciones, con pruebas
- `b9472d0` Dominio para Inicio y Sesión: semanas de carga, objetivo, entreno en curso y textos; con pruebas

**Qué se prueba:** con `npm.cmd test`. Los resultados cuadran con los archivos de referencia:
- **`ejemplo_v1.json`:** al recalcular salen los mismos 4 PR que trae guardados. El Resumen de la semana 2 frente a la 1 da 60 m −6 cs (742 frente a 748) y sentadilla 105,0 → 110,8.
- **`demo_corta.json`:** salen los mismos 6 PR que trae guardados:
  - 7,42 s en 60 m y 18,10 s en 150 m;
  - el test de sentadilla de 125 kg;
  - 6,40 m en longitud, 1,70 m en altura y 14,02 m en peso.

El Resumen semanal se calcula aquí; su pantalla está en el apartado 1.19.

### 1.3 Almacén (IndexedDB)

- `90c1a38` Almacén IndexedDB: arranque con migración y copia automática, terminar entreno con recálculo de PR, autoguardado (máx. 1 s), referencias, copias de seguridad y aviso de 14 días, con pruebas
- `7432149` guardarBorrador no pisa una sesión ya guardada (comprobación y escritura en la misma transacción); un segundo «Terminar» no vuelve a guardarla; con pruebas
- `1277a39` Almacén: solo se guardan las tres últimas copias automáticas; Reemplazar todo con entreno en curso no escribe nada sin confirmación; con pruebas. *El límite subió de 3 a 5 en `8cb72e3`.*
- `45a632e` Persistencia: una sola función para pedirla, sin repetir la petición al guardar el primer entreno

**Qué hace:**
- **Al abrir la app por primera vez:** crea los ajustes y los 121 ejercicios predefinidos.
- **Con datos de una versión antigua:** guarda una copia automática y después migra.
- **Autoguardado** del entreno en curso: como mucho 1 s después de cada cambio, y también cuando el móvil oculta la app.
- **Al terminar un entreno:** guarda el entreno y los PR recalculados en una sola transacción.
- **Sin servidor:** pide al navegador que no borre los datos (`navigator.storage.persist()`).

### 1.4 Textos y formatos

- `ed82f83` Regla de textos en CLAUDE.md (textos en es.ts, números y fechas con Intl); formato.ts saca la coma decimal, los miles y las unidades de Intl
- `f4cd2e5` Textos: mensajes de validación, importación, migración y guardado pasan a es.ts como funciones con parámetros; las pruebas comparan con es.ts

**Qué se ve:** todo texto visible sale de `src/textos/es.ts`. La coma decimal y los miles salen de `Intl`.

### 1.5 Excel

- `71994a2` Excel: conversión pura de los datos a las hojas Series, Sesiones y Referencias (11.3), con textos en es.ts y pruebas sobre ejemplo_v1.json
- `b4a9b34` Excel: escritura del .xlsx con write-excel-file (carga solo al exportar), cabecera fija y filtros, y comando npm run excel:ejemplo; con pruebas que abren el archivo generado
- `34e5ec0` Excel: columnas de vallas en la hoja Referencias, con los nombres y unidades de Series (contrato 11.3); con pruebas
- `42e2eb7` Excel en una hoja por tema: Sesiones, una por sección y Marcas (antes Referencias); con pruebas
- `58139cc` Pruebas: copia corta demo_corta.json (4 sesiones, 2 semanas) para revisar el Excel

**Cómo verlo:** en la app, «Tus datos» → «Exportar a Excel». Desde la terminal, `npm.cmd run excel:ejemplo` genera `pruebas/ejemplo_v1.xlsx` y `pruebas/demo_corta.xlsx`.

**Qué debe salir:**
- 7 hojas: Sesiones, Gimnasio, Carrera, Saltos horizontales, Saltos verticales, Lanzamientos y Marcas.
- Primera fila fija y con filtros.
- Fechas como fechas reales y números con coma decimal.
- Sombreado alterno por sesión.

La librería `write-excel-file` solo se descarga al pulsar exportar.

### 1.6 App instalable, Inicio y Sesión

- `5a77404` App instalable y sin conexión (vite-plugin-pwa, index.html, iconos); pantallas Inicio y Sesión con autoguardado
- `050e199` CLAUDE.md: comandos para probar la versión compilada y regenerar los iconos
- `4c42bb4` Inicio: la semana deja de parecer un tipo de sesión; entrenos por día en el calendario; con pruebas
- `3292f7e` Inicio: el botón principal sube arriba y sustituye al titular; Sesión sin etiqueta de semana
- `af18621` Inicio: flechas para cambiar de mes y días de los meses vecinos elegibles
- `18d6e5e` Aviso de copia en Inicio: dice si la copia se canceló o falló

**Inicio, de arriba abajo:**
- **Cabecera:** la fecha y el botón «Tus datos».
- **Botón grande:** «Iniciar entreno», o «Continuar entreno» si hay uno a medias.
- **Aviso ámbar de semana nueva:** sugiere el tipo de la semana y la crea.
- **Aviso de copia de 14 días:**
  - «Guardar copia» o «Ahora no»; «Ahora no» lo oculta hasta mañana.
  - Si la copia falla, lo dice. También si se cancela, donde haya menú de compartir (en el móvil no sale: apartado 1.7).
- **Calendario:**
  - flechas ‹ › para cambiar de mes o, con el dedo, deslizar de lado sobre los días (19 dic): a la izquierda, el mes siguiente; a la derecha, el anterior;
  - los días de los meses vecinos también se pueden elegir;
  - un punto por entreno (hasta 3, y «+» si hay más);
  - la etiqueta «Semana · Carga N», que se toca para cambiar el tipo;
  - el contador «Esta semana: N entrenos».
- **Lista del día elegido:** cada entreno con su título y su hora. Un entreno en curso sale marcado «En curso» y se continúa tocándolo.
- **Tarjeta del objetivo** (por ejemplo, 100 m).
- **Barra inferior:** Inicio, Marcas (apartado 1.14) y Resumen (1.19).

**Sesión:**
- **Durante el entreno:**
  - cronómetro;
  - título, con aviso si se parece a uno ya usado;
  - etiqueta «Día de test»;
  - una tarjeta por sección, con su progreso;
  - los PR del entreno en curso;
  - el estado «Borrador guardado».
- **«Terminar entreno»:**
  - pide título, comentario y RPE;
  - lo pendiente pasa a «no realizada»;
  - la pantalla final enseña los PR.
- **«Descartar este entreno»:** borra el entreno en curso y no toca nada más.

**Sin conexión:** con `npm.cmd run build` y `npm.cmd run preview`, la app sigue abriendo con el servidor apagado (comprobado en el ordenador).

### 1.7 «Tus datos» (copias de seguridad)

- `8cb72e3` «Tus datos»: copia de seguridad, importar, Excel y copias automáticas; con pruebas
- `f661d69` «Tus datos»: si leer o importar el archivo falla, lo dice y deja elegir otro

**Qué se ve:**
- **Guardar copia (.json)** y **Exportar a Excel** descargan el archivo, también en el móvil.
  - Chrome no deja compartir archivos `.json` ni `.xlsx`, así que `entregar.ts` no abre el menú de compartir y descarga, como debe. Se queda así (19 dic).
  - La copia cuenta como hecha al empezar la descarga. Si algún navegador sí abre el menú y lo cancelas, no cuenta.
- **Importar:**
  - Valida el archivo antes de tocar nada. Si tiene errores, enseña los cinco primeros.
  - Si es válido, lo resume y ofrece «Fusionar» o «Reemplazar todo».
  - «Reemplazar todo» pide confirmación siempre, en una hoja roja, y avisa si hay un entreno en curso.
- **Copias automáticas:**
  - Se guardan antes de importar, tanto al fusionar como al reemplazar.
  - Se quedan las 5 últimas y cada una se puede descargar.
- **Si falla la lectura o la importación:** sale un mensaje en rojo y el botón «Elegir otro archivo».

**Probado en el móvil por el usuario** (19 dic, versión publicada): exportar a Excel y guardar copia. Funciona.

### 1.8 Editar, añadir a posteriori y borrar entrenos (contrato 4.4.1)

- `24295bd` Referencias: el momento de una marca que viene de una serie es el inicio de su sesión (4.6)
- `8e8ed13` Dominio: editar, añadir a posteriori y borrar entrenos (4.4.1), con pruebas
- `42b250c` Almacén: guardar una edición, borrar un entreno y terminar uno añadido a posteriori
- `9c88c5d` Pantallas: editar, añadir a posteriori y borrar entrenos (4.4.1)

**Qué se ve:**
- **Editar:** al tocar un entreno guardado de la lista del día, se abre en modo edición.
  - Trabaja sobre una copia que no se autoguarda, y aparece «● Cambios sin guardar».
  - En el panel se cambian el título y el día de test.
  - El botón del pie, «Terminar edición», **no guarda**: abre la vista «Terminar edición», como «Terminar entreno» en un entreno en directo. Ahí están la fecha, la hora, la duración, el comentario, el RPE, «Descartar cambios» y «Borrar entreno».
  - El único «Guardar cambios» es el botón final de esa vista, y es el que guarda. Antes de escribir, enseña lo que cambia fuera del entreno (marcas, PR de otros entrenos y entrenos posteriores) en la hoja «Esto cambia otros datos», que se confirma con «Sí, guardar».
  - Si sales con cambios sin guardar, la app pregunta «¿Salir sin guardar?» (apartado 1.9).
- **Añadir a posteriori:** «+ Añadir entreno este día» (hoy o antes, nunca en el futuro).
  - Pide la hora; por defecto, las 18:00.
  - No lleva cronómetro; la duración se escribe al terminar.
  - Si la semana no existe, se crea sola con el tipo sugerido.
- **Con un entreno en curso:** al añadir otro, la app ofrece ir al que está en curso o descartarlo.

**Límite:** las series todavía no se editan en pantalla, porque faltan las pantallas de sección. El dominio ya sabe hacerlo: el caso de corregir un test de sentadilla de 125 a 120 kg tiene pruebas automáticas.

### 1.9 Gesto «atrás» y hoja del título

- `2891daa` Pantallas: gesto «atrás» con el historial del navegador, «Terminar edición», «Sí, guardar» y título que se queda como se escribió

**Cómo funciona:**
- **Una entrada por pantalla y por hoja.** Cada pantalla interior (Sesión, edición, «Tus datos», la vista «Terminar», las pantallas «En construcción») y cada hoja abierta añaden una entrada al historial del navegador (`pushState`). Inicio es la entrada de base.
- **Un solo camino.** El gesto de Android, el botón «atrás» del navegador, la flecha ‹ y los cierres de hoja (✕, velo, Esc, «Cancelar») retroceden en el historial. La pantalla cambia al llegar el `popstate`.
- **Hojas que llevan a otra pantalla** («¿Con qué empiezas?», «Ir al entreno en curso», «Añadir entreno») ceden su entrada a esa pantalla. Así, «atrás» desde la sesión vuelve a Inicio, no a la hoja.
- **Pestañas:** de Inicio a Marcas o Resumen se añade una entrada; entre Marcas y Resumen se sustituye. La pestaña Inicio es «atrás».
- **Pantalla final** (guardado, descartado o borrado): «atrás» y «Volver al inicio» llevan a Inicio de una vez, sin pasar por el entreno que ya no existe.
- **Edición con cambios sin guardar:**
  - «atrás» desde el panel enseña «¿Salir sin guardar?». No vuelve a apilar la entrada: el historial ya está en Inicio.
  - «Seguir editando» la apila de nuevo. Es un toque, así que Chrome no se la salta.
  - «Salir sin guardar» vuelve a Inicio sin apilar nada.
  - **Un segundo «atrás» con la pregunta abierta sale de la app.** Los cambios sin guardar se pierden; lo guardado queda como estaba, y un entreno en curso sigue autoguardado.
- **Recargar** en una pantalla interior arranca en Inicio (o con «Continuar entreno») y retrocede hasta la primera entrada: no rehace la pila vieja.
- **Hoja del título:** lo que escribes pasa al entreno al momento. Cierres la hoja como la cierres, el título queda tal como lo escribiste. Si se parece a uno ya usado, la app solo avisa; se cambia por ese únicamente al pulsar «Usar».

**Textos:** el pie y la cabecera de la vista final, en modo edición, dicen «Terminar edición»; la hoja «Esto cambia otros datos» confirma con «Sí, guardar»; la de salir, «¿Salir sin guardar?» con «Salir sin guardar» y «Seguir editando».

**Pruebas:**
- `src/pantallas/atras.test.ts` (19): un historial de navegador falso, que retrocede y avisa con `popstate` cuando se le pide. Cubre:
  - pantallas, hojas, la flecha ‹, salir desde Inicio y el doble toque;
  - la edición: preguntar sin apilar, «Seguir editando», «Salir sin guardar» y el segundo «atrás» con la pregunta abierta;
  - recargar, hojas que llevan a pantallas, la pantalla final, las pestañas y «adelante».
- `src/pantallas/sesion/logica.test.ts` (4 nuevas): la regla del título con los títulos de `ejemplo_v1.json`.
- **Probado en el navegador del ordenador** (15 dic): los casos de la lista de la sección 5.
- **Probado en el móvil por el usuario** (19 dic, versión publicada): editar un entreno y «Salir sin guardar» con el gesto «atrás». Funciona.

### 1.10 Publicación en GitHub Pages (publicada)

- `a52633c` Publicación en GitHub Pages: flujo que comprueba, prueba y publica al subir a main (decisión 15)

**Qué hay:**
- `.github/workflows/publicar.yml`: cada vez que se sube algo a la rama `main`, GitHub instala las dependencias, comprueba los tipos, pasa las pruebas y, si todo va bien, compila y publica. Si una prueba falla, no publica.
- La app está en **https://jb-web17.github.io/Track-Tracking/**. Se compila para esa subcarpeta con `--base`; el código no cambia.

**Comprobado en el ordenador (15 dic):**
- Compilada para una subcarpeta (`/entreno-atletismo/`), todas las rutas la llevan: iconos, manifiesto y service worker. La app abre y funciona servida así.
- Las 291 pruebas pasan también con la hora en UTC, que es la de los servidores de GitHub.
- **Sin conexión:** el 15 dic no se pudo comprobar, porque el navegador integrado de Claude no admitía service workers. Comprobado el 20 dic en el ordenador (apartado 1.21).

**Decidido (15 dic):** repositorio **público** y, de momento, la dirección de GitHub. El objetivo a largo plazo es Google Play (sección 2, «A largo plazo»).

**Publicada (16 dic), lo hizo el usuario:**
- Repositorio público `jb-web17/Track-Tracking` (https://github.com/jb-web17/Track-Tracking), con las ramas `main` y `v1/dominio`.
- GitHub Pages, con «Source: GitHub Actions», en verde.
- **`main` es lo que ve el móvil:** cada subida a `main` publica. El trabajo diario va a `v1/dominio` (sección 5, «Publicar»).

### 1.11 Esquema 2 de los datos (publicado el 20 dic)

- `a9ec7c7` Contrato y esquema v2: rm_de_id, familias de un nivel, sin patrón ni zona; migración 1 → 2 con pruebas
- `50a1a7a` Catálogo de gimnasio definitivo: 107 ejercicios en 49 familias
- `4ee20bf` Regla del RM escrito a mano y fuera los objetivos por distancia

**Qué cambia en los datos** (contrato 4.2, 4.5, 11.2, 13 y anexo A):
- **`rm_propio` («% sobre el RM de»):** los % de una variante salen del RM de su base o, si se elige, del suyo. Cada entreno guarda de qué ejercicio salió (`rm_de_id`), así que cambiarlo después no altera lo ya hecho. El PR sigue siendo de cada ejercicio.
- **`tipo_gym`:** `carga` o `transicion`. Sustituye al rol: el catálogo no dice qué es principal. El usuario lo pidió como `tipo`, pero ese campo ya existe en todos los ejercicios (gimnasio, carrera…).
- **Familias de un solo nivel:** una variante cuelga de la base, nunca de otra variante.
- **Fuera `patron`, `zona` y `rol`.**
- **Catálogo de gimnasio definitivo:** 107 ejercicios en 49 familias (anexo A), cada uno con su descanso: 3:00 los multiarticulares con barra y 2:00 el resto. «Sentadilla» pasa a llamarse «Sentadilla a 90°».

**Cuándo se migra:** al abrir la app con datos del esquema 1 (antes guarda una copia automática) y al importar una copia del esquema 1.

- **Fuera `ajustes.objetivos_distancia_cs`:** el objetivo de una serie de carrera lo pones tú.

**El RM escrito a mano** (contrato 4.6):
- Cuenta en todos los entrenos de su día, también en el que está en curso. El de un test, desde el entreno siguiente.
- Si el mismo día hay uno de cada, manda el que se escribió después. Con esto se arregla el fallo del RM de 120 y el test de 125 (el día siguiente calculaba con 120).
- Una marca que pierde su serie queda «suelta»: no cuenta como escrita a mano.

**La migración 1 → 2 ya está completa.** `main` no se toca hasta que el usuario lo diga: el móvil sigue en el esquema 1.
- **Un navegador que abrió un borrador del esquema 2** (por ejemplo, `localhost:5173`, el 19 dic) se pone al día solo al abrir la app, con copia automática antes. Sus entrenos conservan el RM con el que se calcularon.
- **Los `id` del catálogo quedan fijos** desde que se publique.

**Qué se ve en la app:** «Sentadilla a 90°» en los textos de marcas («Tu marca de sentadilla a 90°…»). Los entrenos ya hechos conservan el nombre con el que se hicieron.

**Pruebas:** `migraciones.test.ts` (15), y las de validación, fusión, arranque, Resumen y edición. `catalogo.test.ts` compara los 107 ejercicios, fila a fila, con las tablas del contrato. `pruebas/ejemplo_v2.json` es `ejemplo_v1.json` migrado, y una prueba comprueba que coinciden.

**Comprobado en el navegador del ordenador** (19 dic): datos creados con la versión publicada, con un entreno a medias, y abiertos después con esta. Pasan al esquema 2, el entreno sigue y en «Tus datos» queda la copia de antes.

### 1.12 Lista de ejercicios y crear ejercicio (publicado el 20 dic)

- `d7c08f2` Lista de ejercicios y crear ejercicio, con familias, buscador y avisos de nombre

**Cómo se llega:** con «+ Añadir ejercicio» en el entreno en curso, en uno añadido a posteriori o al editar uno guardado. «Iniciar entreno» → «Gimnasio» abre la lista directamente, con el filtro de gimnasio.

**La lista:**
- Buscador, filtros por sección y, en gimnasio, familias que se despliegan. El buscador encuentra las variantes aunque su familia esté cerrada.
- Se marcan uno o varios y se añaden juntos, en el orden en que se marcaron. De momento, **los de gimnasio, carrera y saltos horizontales**; los demás se ven, pero sin círculo.
- Uno que ya está en el entreno avisa, pero deja añadirlo otra vez.
- En gimnasio salen las 49 bases en el orden del anexo A; los ejercicios tuyos, detrás y por nombre.
- Cada bloque lleva su rótulo (20 dic): «Tren inferior», «Olímpicos y derivados»… y «Tuyos». No se guardan en los datos y no salen al buscar. Están también en las hojas para elegir un ejercicio.

**Nuevo ejercicio,** de cualquier tipo menos carrera:
- Avisa si el nombre ya existe (no deja crearlo) o se parece a otro («Usar «X»» o «Es otro, crear»).
- «Partir de un ejercicio existente» copia el tipo y los ajustes. La variante cuelga de la base de la familia.
- En gimnasio: con carga o transición, modalidad, descanso (2:00 de partida) y, si es una variante, «% sobre el RM de»: «Su base» o «Él mismo».
- Se guarda en tu lista aunque luego descartes el entreno. Los de gimnasio vuelven a la lista ya marcados.

**En el entreno,** un ejercicio recién añadido no tiene series: se ponen en Gimnasio (apartado 1.13). Mientras no las tenga, su sección sale «En curso» aunque lo demás esté hecho.

**Pruebas:** `ejercicios.test.ts` (dominio y almacén), `pantallas/ejercicios/logica.test.ts`, y casos nuevos en `sesion.test.ts`, `atras.test.ts` (volver de una vez a una pantalla) y `sesion/logica.test.ts`. El ejemplo no trae ejercicios propios: las pruebas los forman dentro, a partir de los del ejemplo.

**Comprobado en el navegador del ordenador** (19 dic), a 390 px: crear una variante, uno suelto y uno de lanzamientos; añadir al entreno en curso y al editar uno guardado; y el «atrás» en cada paso. Con el catálogo definitivo: la lista entera, una variante nueva de la sentadilla profunda y su tarjeta en Gimnasio.

### 1.13 Gimnasio, descanso y tests al terminar (publicado el 20 dic)

- `ae1c0d1` Lógica de Gimnasio, temporizador y marcas de los tests, con pruebas (sin pantalla)
- `38ab2f9` Pantalla Gimnasio con su teclado, descanso común y guardar los tests al terminar

**Cómo se llega:** en el entreno, toca la tarjeta «Gimnasio». Funciona en directo, a posteriori y al editar un entreno guardado.

**La pantalla:**
- Una tarjeta por ejercicio, con su RM, su descanso y la columna de la semana anterior.
- **✓ confirma la serie con el plan.** En una serie hecha, la devuelve a pendiente con sus números, para corregirla.
- **Tocar los kg o las reps** abre un teclado propio. Al confirmar, salta a la serie siguiente.
- **Tocar el número** abre el menú: plan, RPE, insertar, no realizada, eliminar.
- **Un ejercicio recién añadido** abre solo su hoja «+ Series». Si son varios, uno detrás de otro.
- Verde si la serie cumple el plan y ámbar si no. Sin color si no hay con qué comparar (un % sin RM).

**El descanso:**
- Empieza al confirmar una serie, se ve en Gimnasio y en Sesión, y cuenta con la hora de fin.
- Al acabar, el móvil vibra si la app está en pantalla.
- «Mantener la pantalla encendida» es una opción de cada entreno, apagada de partida.
- Solo en directo: no sale a posteriori ni al editar. No se guarda.

**Los tests:** cambiados en la versión 2 (apartado 1.30). Al editar un entreno pasado, avisa de los entrenos posteriores que calcularán con la marca nueva.

**Pruebas:** `gimnasio.test.ts`, `marcasDeTest.test.ts` y `temporizador.test.ts` (dominio); `teclado.test.ts` y `logica.test.ts` (`pantallas/gimnasio/`); y casos nuevos en `edicion.test.ts` (dominio y pantalla) y `almacen/entreno.test.ts`.

**Comprobado en el navegador del ordenador** (19 dic) con `demo_corta.json`, a 390 × 844 y a 360 × 640: todo lo de arriba, y el «atrás» con el teclado, las hojas y la pantalla final. Falta en el móvil (sección 4, «Sin comprobar»).

### 1.14 Marcas (publicado el 20 dic)

*La lista cambia en la versión 2 (apartado 1.31).*

- `9ccab79` Lógica de Marcas: tarjetas, formulario y lo que cambia fuera, con pruebas
- `ed7db6b` Pantalla de Marcas: lista, alta a mano, corregir un test y «Escribir RM» desde Gimnasio

**Cómo se llega:** pestaña «Marcas». Y desde Gimnasio, con «Escribir RM», donde un ejercicio dice «sin RM».

**La lista:**
- Una tarjeta por cada cosa que se compara entre sí: «60 m con clavos» y «60 m vallas» son dos.
- En gimnasio manda el RM más reciente, el que da los pesos. Si otro es mejor, lleva la etiqueta «Mejor». En lo demás manda la mejor marca.
- Dice de qué otros ejercicios da los %.
- **La mejor hecha en un entreno** (20 dic), en todo menos gimnasio: sale con su fecha, aunque no hayas guardado ninguna marca de esa distancia o ese salto. Al tocarla se abre ese entreno con la serie señalada, para corregirla si se apuntó mal, y al acabar vuelve a Marcas. No se guarda: se calcula cada vez. De saltos verticales y lanzamientos abre el entreno, pero la serie no se puede cambiar hasta que tengan pantalla.

**Nueva marca y editar:**
- Cada sección pide solo lo que distingue la marca. La fecha no puede ser futura, y hay «No la recuerdo».
- El tiempo se escribe con cifras: `742` es 7,42 s y `14823`, 1:48,23.
- «¿No sabes tu RM?» lo estima con Epley.
- Antes de guardar un RM dice qué pasa con el entreno en curso, o si otra marca más reciente manda.
- Si cambia entrenos ya guardados, sale «Esto cambia otros datos». Borrar pregunta siempre.

**La marca de un test** se abre en una hoja: real o estimada, nota, borrar y «Corregir en el entreno», que abre ese entreno con la serie señalada y al acabar vuelve a Marcas.

**«Escribir RM» en Gimnasio** pone la fecha del entreno. No sale al editar un entreno guardado.

**Pruebas:** `marcas.test.ts` (dominio); `tiempo.test.ts`, `marcas/formulario.test.ts` y `marcas/logica.test.ts` (`pantallas/`), y casos nuevos en `atras.test.ts`.

**Comprobado en el navegador del ordenador** (19 dic) con `demo_corta.json`, a 390 px de ancho, también con 450 px de alto: todo lo de arriba. Falta en el móvil.

### 1.15 Carrera (publicado el 20 dic)

- `f9c96f0` Lógica de Carrera: bloques, objetivos a mano, tiempos y colores, con pruebas
- `747e952` Pantalla de Carrera, con sus hojas y su teclado de tiempos

**Cómo se llega:** «Iniciar entreno» → «Carrera» abre «Nuevo bloque» de una vez (al entreno no se añade nada hasta crearlo). También con la tarjeta «Carrera» de Sesión, o añadiendo «Series y rodajes» desde la lista.

**Los bloques:**
- «Nuevo bloque» mezcla distancias («3 × 60 m» y «1 × 150 m»), con calzado, vallas, recuperaciones, intensidad y, si quieres, un objetivo por distancia.
- «Repetir» copia el bloque al final, sin los tiempos. Eliminar uno con series hechas pregunta antes.
- La intensidad y la superficie cambian al tocarlas.

**Cada serie:**
- **El ✓ de la izquierda** la marca hecha sin tiempo, o con el que haya escrito (apartado 1.22).
- **Tocar el tiempo** abre el teclado: `742` es 7,42 s. ✓ guarda y empieza el descanso. Corregir un tiempo no lo reinicia.
- **Tocar la distancia** abre su menú: distancia, objetivo, recuperación, calzado, vallas, RPE, test, insertar, «No realizada» y eliminar.
- **Colores** según el objetivo: verde hasta un 2 %, ámbar hasta un 5 % y rojo a partir de ahí, también si vas más rápido. Sin objetivo, o si es un test, sin color.
- En gris, la diferencia con tu mejor marca anterior. Al pie, un resumen por distancia y calzado.

**Objetivos:** los pones tú. «Último: 7,40 s · 19 dic» ofrece el de la última vez en esa distancia con esa intensidad, y lo trae al tocarlo.

**Tests:** al terminar, la app propone guardar la marca. «Corregir en el entreno», desde Marcas, abre Carrera con la serie señalada.

**Lo común con Gimnasio** (cabecera, RPE, final del menú y serie a la vista) está ahora en `pantallas/seccion.tsx`, para las secciones que faltan.

**Pruebas:** `carrera.test.ts` (dominio) y `carrera/logica.test.ts` (pantallas), y casos nuevos en `marcasDeTest.test.ts`, `sesion.test.ts`, `formato.test.ts`, `tiempo.test.ts` y `ejercicios/logica.test.ts`.

**Comprobado en el navegador del ordenador** (19 dic) con `demo_corta.json`, a 390 × 844 y a 360 × 640: todo lo de arriba. Falta en el móvil.

### 1.16 Saltos horizontales (publicado el 20 dic)

**Cómo se llega:** «Iniciar entreno» → «Saltos horizontales» abre la lista de esa sección. También con «+ Añadir ejercicio» o con la tarjeta «Saltos horizontales» de Sesión.

**Cada ejercicio:**
- Al añadirlo se abre solo «+ Intentos»: cuántos, apoyos (nº de saltos en multisaltos; nada en pies juntos) y calzado. Si son varios, uno detrás de otro.
- Arriba, tu PR con los apoyos y el calzado del próximo intento, el objetivo y el descanso.
- El **objetivo** vale para todos sus intentos y lo pones tú. Ofrece el último y tu mejor marca, pero no rellena nada.
- Al pie, mejor, media y nulos **por cada combinación** de apoyos y calzado: no se mezclan.

**Cada intento:**
- **Tocar la distancia** abre el teclado: `645` es 6,45 m. ✓ la guarda, cierra el teclado y empieza el descanso.
- **«Nulo»** lo marca de un toque y también empieza el descanso. «Deshacer» lo deja pendiente. Corregir no reinicia el descanso.
- **«✎ Editar»** (o el número) abre el menú: apoyos, calzado, aplicarlos a los pendientes de detrás, comentario, test, nulo, insertar, «No realizado» y eliminar.
- **Colores** según el objetivo: verde si llega, ámbar hasta un 3 % por debajo y rojo más abajo. Sin objetivo, o si es un test, sin color.
- Si la semana anterior fue con otros apoyos u otro calzado, lo dice debajo: no son comparables.

**Tests:** solo un intento válido. Al terminar, la app propone guardar la marca.

**Excel:** columna nueva «Objetivo (m)» en la hoja de saltos horizontales.

**Arreglado de paso:** un PR de multisaltos decía «5 apoyos» en vez de «5 saltos», y uno de pies juntos, «0 apoyos».

**Lo común con Carrera:** el teclado de cifras está ahora en `pantallas/TecladoCifras.tsx`.

**Pruebas:** `horizontales.test.ts` (dominio), `distancia.test.ts` y `saltos/logica.test.ts` (pantallas), y casos nuevos en `marcas.test.ts`, `marcasDeTest.test.ts`, `sesion.test.ts`, los del Excel y los de `marcas/`, `sesion/` y `ejercicios/`.

**Comprobado en el navegador del ordenador** (20 dic) con `ejemplo_v1.json`, a 390 × 844: añadir tres ejercicios, el menú, el objetivo, los tres colores, nulo y deshacer, test, terminar con PR y marca guardada, y corregir una marca desde Marcas. Falta en el móvil.

### 1.17 Saltos verticales, con pértiga (publicado el 20 dic)

**Cómo se llega:** «Iniciar entreno» → «Saltos verticales», «+ Añadir ejercicio» o la tarjeta «Saltos verticales» de Sesión.

**Empezar un ejercicio:** al añadirlo se abre solo «Empezar».
- **Los apoyos** salen de la última vez (apartado 1.23).
- **La altura inicial depende del ejercicio y de los apoyos:** es donde empezaste la última vez con esa carrera. Si cambias los apoyos, cambia la propuesta. Si nunca lo has hecho así, usa la de la lista, y lo dice.
- Lo que sube el listón (2, 3, 5 o 10 cm), el calzado y, en pértiga, la pértiga y el agarre en puños, de medio en medio.

**Cada intento** se apunta de un toque, como en una competición: **O** salvado, **X** fallo, **–** paso. Tocar el mismo otra vez lo deja pendiente.
- **El intento siguiente sale solo:** tras O o –, el listón sube; tras X, se repite. Si corriges un resultado, cambia con él.
- **Tras 3 fallos seguidos** en una altura, avisa de que se acaba; «+ Intento» sigue.
- **Tocar la altura** abre el teclado: `185` es 1,85 m.
- **«✎ Editar»:** altura, apoyos, calzado, pértiga, agarre, comentario, test, insertar, no realizado y eliminar.

**En la tarjeta:** tu PR con esos apoyos y ese calzado, el objetivo, lo que sube el listón, el descanso, una línea con la semana anterior («Carga 2: mejor 1,85 m en 14 intentos») y tus alturas en notación («1,80 m XO · 1,85 m XXX»).

**Las pértigas** se añaden y se quitan al elegirlas. Quitar una de la lista no cambia los entrenos que ya la llevan.

**Excel:** columna nueva «Objetivo (m)» en la hoja de saltos verticales.

**Por dentro:** lo que comparten saltos y lanzamientos está en `dominio/intentos.ts` y `pantallas/HojaObjetivoMarca.tsx`. `App.tsx` abre todas las secciones por el mismo camino.

**Pruebas:** `verticales.test.ts` (dominio), `verticales/logica.test.ts` (pantallas), y casos nuevos en `sesion.test.ts`, `ejercicios/logica.test.ts` y los del Excel.

**Comprobado en el navegador del ordenador** (20 dic) con `ejemplo_v1.json`, a 390 × 844: altura y pértiga en el mismo entreno, la propuesta al cambiar los apoyos, una pértiga nueva, O, X, – y corregir, 3 fallos, el teclado, el objetivo, un test, terminar con PR y abrir un salto desde Marcas. Falta en el móvil.

### 1.18 Lanzamientos (publicado el 20 dic)

**Cómo se llega:** «Iniciar entreno» → «Lanzamientos», «+ Añadir ejercicio» o la tarjeta «Lanzamientos» de Sesión. Con esto, los ejercicios de todas las secciones se pueden añadir.

**Se apunta como en saltos horizontales:** `1480` es 14,80 m, y «Nulo» al lado. Lo propio de los lanzamientos:
- **Cada intento lleva su peso y su gesto** (completo o parado). «+ Intentos» propone los de la última vez. En «✎ Editar» se cambian, también en los pendientes de detrás.
- **Cada peso y cada gesto tienen su PR** y su línea en el resumen: «6 kg · completo: mejor 14,95 m · media 14,68 m».
- **El objetivo es de un peso:** «Objetivo 14,80 m con 6 kg». Con otro peso no hay color ni diferencia.
- **La lista de pesos** se cambia al elegir el peso («Cambiar la lista de pesos»). Vale para ese ejercicio en todos los entrenos. Quitar un peso no cambia lo ya apuntado.

**Excel:** columna nueva «Objetivo (m)» en la hoja Lanzamientos, solo en los intentos con el peso del objetivo.

**Por dentro:** lo común a los intentos con distancia está en `dominio/distancias.ts` y `pantallas/intentos.tsx`. Ya no hay secciones «En construcción».

**Pruebas:** `lanzamientos.test.ts` (dominio), `lanzamientos/logica.test.ts` (pantallas) y un caso nuevo del Excel.

**Comprobado en el navegador del ordenador** (20 dic) con `ejemplo_v1.json`, a 390 × 844: disco y peso en el mismo entreno, un peso nuevo y quitarlo, el objetivo, los colores, otro peso y gesto, un nulo, un test, terminar con 2 PR y abrir un lanzamiento desde Marcas. Falta en el móvil.

### 1.19 Resumen semanal (publicado el 20 dic)

**Cómo se llega:** pestaña «Resumen». Se abre en la última semana con entrenos; ‹ y › cambian de semana.

**Qué enseña,** de arriba abajo:
- con qué semana se compara: «Carga 2 vs Carga 1 (23–29 nov)», y si la semana está en curso o completa;
- entrenos, tiempo y RPE medio, con su cambio en gris;
- los PR de la semana;
- **un desplegable por sección** (apartado 1.24), con una fila por cada serie comparable: lo mejor, la media, la diferencia y lo de antes. Verde si mejora y ámbar si empeora, nunca rojo. «Nuevo» si la semana anterior no lo hiciste;
- los entrenos de la semana: al tocar uno se abre para editarlo, como en Inicio. Al volver, el Resumen sigue donde estaba.

**Una semana sin tipo** (Carga 1, Descarga…) no se compara: lo dice y lleva al calendario del Inicio para elegirlo.

**Por dentro:** `pantallas/resumen/`. El cálculo ya existía (`dominio/resumen.ts`). Ya no queda ninguna pantalla «En construcción».

**Pruebas:** `resumen/logica.test.ts` y casos nuevos en `resumen.test.ts` y `formato.test.ts`.

**Comprobado en el navegador del ordenador** (20 dic) con `ejemplo_v1.json`, a 390 × 844 y a 320 de ancho: las dos semanas, las flechas, abrir un entreno y volver, y la semana sin tipo. Las cifras son las de referencia: 60 m −0,06 s y sentadilla 105,0 → 110,8. Falta en el móvil.

### 1.20 Archivar o borrar un ejercicio tuyo (publicado el 20 dic)

**Cómo se llega:** en «Añadir ejercicio», el botón «⋯» de los que has creado tú. Los que vienen con la app no lo tienen.

- **Si ya lo has usado** (en un entreno, en una marca o como base de otro): «Archivar». Deja de salir en la lista, pero tus entrenos y tus marcas no cambian.
- **Si nunca lo has usado:** «Borrar ejercicio». Se va del todo y su nombre queda libre. Es el caso de uno creado por error.
- **Recuperar:** «Archivados · 2», al final de la lista, y «Recuperar». Si al crear uno escribes el nombre de un archivado, el aviso ofrece recuperarlo.

**Por dentro:** `seHaUsado` (`dominio/ejercicios.ts`), `borrarEjercicio` (`almacen/ejercicios.ts`) y `pantallas/ejercicios/Hojas.tsx`. Al borrar se comprueba la base, por si otra pestaña lo acaba de usar.

**Pruebas:** casos nuevos en los dos `ejercicios.test.ts`.

**Comprobado en el navegador del ordenador** (20 dic): crear y borrar, usar y archivar, recuperar desde la lista y desde el aviso. Falta en el móvil.

### 1.21 Aviso de versión nueva (publicado el 20 dic)

**Qué hace:** el móvil descarga la versión nueva en segundo plano. Cuando está lista, en Inicio sale «Hay una versión nueva de la app», con «Actualizar» y «Ahora no».
- **«Actualizar»** recarga la app con ella. Tarda un momento y también va sin conexión, porque ya está descargada.
- **«Ahora no»** calla hasta que vuelvas a abrir la app. Si no lo tocas nunca, entra al cerrar todas las ventanas, como antes.
- **Con un entreno en curso no sale.** Si el entreno está en otra ventana, «Actualizar» lo dice y no hace nada.
- **Cuándo la busca:** al abrir la app y al volver a ella, como mucho una vez por hora.

**Por dentro:** `pantallas/version.ts` registra el service worker. Antes lo hacía `vite-plugin-pwa`, pero su registro recarga todas las ventanas que han visto el aviso, aunque tengan un entreno a medias.

**Pruebas:** `version.test.ts`.

**Comprobado en el navegador del ordenador** (20 dic), con tres compilaciones distintas: la primera instalación no avisa; con un entreno en curso calla; «Ahora no»; pasar de una versión a otra; y dos ventanas a la vez. También que la app abre con el servidor parado. Falta en el móvil.

**Ojo con la primera vez:** la versión publicada antes del 20 dic no tenía este aviso. El móvil coge la del 20 dic cerrando todas las ventanas de la app. El aviso sirve para las siguientes.

### 1.22 Series de carrera hechas sin tiempo (publicado el 27 dic)

Pedido por el usuario el 20 dic, después de publicar.

- **El ✓ de cada serie,** como en Gimnasio: un toque la marca hecha y empieza el descanso. Pone «sin tiempo».
- **Otro toque** la deja pendiente. Si tenía tiempo, se queda escrito para corregirlo.
- **En el teclado,** el ✓ también vale con la casilla vacía. Así se quita además un tiempo mal apuntado.
- **Se le puede apuntar el tiempo después,** tocando «sin tiempo».
- **Qué cuenta:** suma en las series y en los metros. No entra en la media ni en los PR, y no puede ser un test. En el Resumen semanal suma sus metros, pero no se compara. El resumen al pie de Carrera dice cuántas hay: «3 series · 2 sin tiempo · media 7,45 s».

**Datos:** sube `version_esquema` a `3`, porque un tiempo vacío ya no significa siempre «sin hacer». Los datos no cambian. Al abrir se guarda antes una copia automática. Una copia hecha con esta versión no se puede abrir en la publicada antes: pide actualizar la app.

**Pruebas:** casos nuevos en `carrera.test.ts`, `resumen.test.ts`, `carrera/logica.test.ts`, `validacion.test.ts`, `excel.test.ts` y `migraciones.test.ts`.

**Comprobado en el navegador del ordenador** (20 dic), a 390 × 844 y a 320 de ancho: todo lo de arriba, guardar un entreno así, y pasar de la versión publicada a esta con sus datos. Falta en el móvil.

### 1.23 Marcas de altura y pértiga por apoyos (publicado el 27 dic)

Pedido por el usuario el 20 dic: en Marcas no se podían decir los apoyos de un salto de altura, y parecían fijos.

- **La causa:** la marca se guardaba solo por ejercicio y calzado. Un 1,70 m con 5 apoyos competía con el 1,90 m de 9, y nunca podía ser PR.
- **Ahora cada número de apoyos tiene su marca y su PR,** como en longitud. Vale también para pértiga.
- **En Marcas,** «Apoyos de carrera» se elige con − y +.
- **En el entreno,** el PR de la tarjeta, la línea de la semana anterior y el resumen al pie van por apoyos y calzado. «Empezar» propone los apoyos de la última vez, no los de la lista.
- **En las listas de ejercicios** pone «9 apoyos de partida»: son los que se proponen, no los únicos.
- **También** en el Resumen semanal y en la hoja Marcas del Excel (columna «Apoyos»).

**Datos:** sube `version_esquema` a `4`, porque cambia la clave de esas marcas. Al abrir se guarda antes una copia automática y se recalculan los PR. Una marca que viene de un entreno toma los apoyos de su intento. **Las escritas a mano no los decían:** quedan con los del ejercicio (9 en «Salto de altura») y se corrigen en Marcas.

**Pruebas:** casos nuevos en `pr.test.ts`, `verticales.test.ts`, `migraciones.test.ts`, `arranque.test.ts`, `excel.test.ts` y `marcas/formulario.test.ts`.

**Comprobado en el navegador del ordenador** (20 dic), a 390 × 844: pasar los datos de la 3 a la 4, añadir y borrar una marca de 5 apoyos, y un entreno con 5 apoyos cuyo 1,75 m sale como PR aunque haya 1,90 m con 9. Falta en el móvil.

### 1.24 Resumen con desplegables (publicado el 27 dic)

Pedido por el usuario el 20 dic: la pantalla era una lista demasiado larga de ejercicios.

- **Cada sección es una tarjeta plegada,** con su nombre y su total: «Carrera · 1,11 km (-18 %)». Las cinco caben de un vistazo.
- **Al tocarla** salen sus mejores resultados: a la izquierda el ejercicio, a la derecha lo mejor y cuánto cambia, y debajo, en gris, lo de antes y la media. Cada ejercicio ocupa la mitad que antes.
- **Puedes abrir varias.** Siguen abiertas al cambiar de semana y al volver de un entreno. Al guardar un entreno nuevo se pliegan.
- Arriba no cambia nada: entrenos, tiempo, RPE y los PR de la semana siguen a la vista.

**Por dentro:** solo `Resumen.tsx` y sus estilos; las cifras son las mismas. Qué está abierto vive en `App.tsx`, junto a la semana elegida.

**Comprobado en el navegador del ordenador** (20 dic) con `ejemplo_v1.json`, a 390 × 844 y a 320 de ancho: abrir y cerrar, cambiar de semana, y abrir un entreno y volver. Falta en el móvil.

### 1.25 Pesos de los lanzamientos (publicado el 27 dic)

Pedido por el usuario el 20 dic: faltaban pesos oficiales y no se veía cómo añadir uno propio.

- **Pesos oficiales de sub-12 a máster,** ya en la lista: peso y martillo desde 2 kg, disco desde 600 g y jabalina desde 300 g (anexo A del contrato).
- **«+ Otro peso»,** al final de los pesos, en las tres pantallas donde se elige: el lanzamiento, el objetivo y la marca a mano. Antes estaba escondido en «Cambiar la lista de pesos», y en las otras dos no existía. El peso queda en la lista de ese ejercicio.
- **Se escribe en kg** (`7,26`) o en gramos (`800`).
- **«Quitar pesos de la lista»,** en el lanzamiento, para dejar solo los tuyos.

**Datos:** `version_esquema` 5. La migración añade los que faltan una sola vez: los que quites después no vuelven. Copia de ejemplo: `pruebas/ejemplo_v5.json`.

**Por dentro:** `ElegirPeso` (`pantallas/ejercicios/pesos.tsx`) lo comparten las tres pantallas.

**Comprobado en el navegador del ordenador** (21 dic) con `ejemplo_v1.json`, a 390 × 844 y a 320 de ancho: el paso de datos de la 4 a la 5 (conserva un peso propio y no devuelve uno quitado), añadir un peso en Marcas, en «+ Intentos», en el menú de un intento, en el objetivo y en «Nuevo ejercicio», y que siga ahí al reabrir. Falta en el móvil.

### 1.26 Versión 2, bloque 1: datos y migración (publicado el 27 dic)

Aprobado por el usuario el 23 dic (contrato, decisión 20). **En pantalla no cambia casi nada:** es la base de los bloques siguientes.

**Datos:** `version_esquema` 6. Copia de ejemplo: `pruebas/ejemplo_v6.json`.
- **Serie de gimnasio:** `rir`, de 0 a 4 o `null`. Todavía no hay dónde apuntarlo.
- **Ejercicio de gimnasio en el entreno:** `es_test`.
- **Marca de un test de gimnasio:** guarda las series de las que sale (`test_gym`) y qué RM se eligió desde cuándo (`elecciones`). Ejemplo: 3 × 110 kg con RIR 1 da 110 kg (real), 121 kg (estimado) y 124,75 kg (estimado con RIR).
- **Excel:** «RIR» en `Gimnasio`; en `Marcas`, «RIR» y los tres RM.

**Al abrir la app** se guarda una copia automática y los datos pasan de la 5 a la 6. Ni el valor de las marcas ni los PR cambian. Un entreno con un test de gimnasio pasa a ser día de test.

**Dos fallos anteriores, arreglados:**
- Corregir solo las repeticiones de un test guardado como «Real» sacaba el aviso «Esto cambia otros datos» sin nada debajo. Ya no sale, porque el valor no cambia.
- Cambiar solo el calzado, los apoyos, el peso o la distancia de un test sacaba el mismo aviso vacío, o no decía el cambio de clave. Ahora dice: «Tu marca de 6,52 m pasa de salto de longitud (12 apoyos · con clavos) a salto de longitud (12 apoyos · sin clavos).»

**El código aún no cumple todo el contrato,** que ya describe la versión entera. Falta: una sola marca por ejercicio, cambiar de RM solo desde ese momento, el PR «lo mismo con lo mismo», los ciclos deducidos, los periodos, el ritmo, los rodajes y las pantallas (sección 2).

**Comprobado en el navegador del ordenador** (23 dic) con `demo_corta.json` puesto en el esquema 5 y un entreno en curso, a 390 × 844 y a 320 de ancho: la migración, marcar un test, terminar, cambiar entre real y estimada en Marcas y corregir el test en su entreno. Falta en el móvil.

### 1.27 Versión 2, bloque 2a: los tests de gimnasio (publicado el 27 dic)

Son los cálculos. Las pantallas nuevas llegan en los bloques 3 y 4; mientras, las de ahora ya siguen estas reglas.

**Una sola marca por ejercicio.** Antes, una por serie.
- El RM real sale de la serie más pesada del ejercicio, y el estimado, de la que marcas como test. Si marcas varias, de la más pesada.
- Al terminar sale elegido lo último que elegiste en ese ejercicio. La primera vez, el estimado.
- **Hace falta que sea un día de test.** Si lo quitas al editar, la marca queda suelta, con su aviso.
- Si borras la serie del test y quedan otras, la marca pasa a la más pesada de las que quedan. Antes se quedaba suelta.
- **En calistenia, solo RM real.**

**Cambiar de RM vale desde ese momento.** Ejemplo, con un test del 10 dic de 3 × 110 kg y RIR 1, y las series al 80 %:

| | Entreno del 12 dic, guardado | Entreno del 22 dic, en curso |
|---|---|---|
| Con el estimado con RIR | 124,75 kg → 100 kg | 124,75 kg → 100 kg |
| El 22 cambias a real | 124,75 kg → 100 kg | 110 kg → 87,5 kg |
| Luego corriges el test a 112,5 kg | 127,5 kg → 102,5 kg | 112,5 kg → 90 kg |

**PR de gimnasio: real con real y estimado con estimado.** Con estos tests, uno detrás de otro:

| Test | Real | Sin RIR | Con RIR | ¿PR? |
|---|---|---|---|---|
| 8 × 105 kg, sin RIR | 105 | 133 | — | No: es el primero |
| 5 × 100 kg, RIR 2 | 100 | 116,75 | 123,25 | No |
| 5 × 102,5 kg, RIR 2 | 102,5 | 119,5 | 126,5 | No: gana al segundo, pero no al primero |

- La insignia dice cuál es, y con qué kg: «¡PR real! Sentadilla · 125 kg» al terminar, y «Sentadilla · PR real · 125 kg» en el Resumen. Es lo único que cambia ahí.
- En las copias de ejemplo no cambia ningún PR.

**Comprobado en el navegador del ordenador** (23 dic) con `demo_corta.json`, a 390 y a 320 de ancho: cambiar de RM con un entreno en curso, terminar con dos series marcadas y RIR, el Resumen y borrar la serie de un test guardado. El RIR lo puse a mano en los datos. Falta en el móvil.

### 1.28 Versión 2, bloque 2b: ciclos, periodos, ritmo y rodajes (publicado el 27 dic)

**En la app no cambia nada:** son los cálculos que usará el detalle de Marcas (bloque 5). Se comprueban con sus pruebas: `npx.cmd vitest run src/dominio/ciclos.test.ts src/dominio/detalle.test.ts`.

**Ciclos, deducidos de las semanas.** Ejemplo:

| Semanas | Ciclo |
|---|---|
| 2 nov Carga 1 · 9 nov Carga 2 · 16 nov Carga 3 · 23 nov Descarga | Noviembre |
| 30 nov Carga 1 (vuelve al primer tipo: empieza otro) | Diciembre |

El que empieza el 23 nov se llama «Diciembre» desde el primer día: 20 días contra 8.

**El detalle de una marca, por ciclo, último mes o temporada.** Con `ejemplo_v1.json`, si los entrenos del 23 nov fueran del 2 nov:

| Marca | Carga 1 de noviembre | Carga 1 de diciembre | Diferencia |
|---|---|---|---|
| 60 m con clavos | 7,56 s de media | 7,53 s | -0,03 s, en verde |
| 150 m con clavos | 18,22 s, al 85 % | 18,35 s, al 90 % | +0,13 s, en gris: otra intensidad |
| Longitud, 12 apoyos | 6,30 m · 3 nulos | 6,38 m · 1 nulo | +8 cm, en verde |
| Altura, 9 apoyos | 1,80 m · 5 de 11 | 1,85 m · 7 de 14 | +5 cm, en verde |

- **Ritmo medio:** el tiempo total entre los metros. 5 km a 5:00 y 10 km a 4:30 son 4:40 /km, no 4:45.
- **Una serie sin tiempo** suma metros, pero no entra en el ritmo.
- **Rodajes:** todas las series de 3000 m o más, sin vallas. Arriba, el más largo. Un 10 km que has corrido 3 veces, o que tiene una marca guardada, tendrá además su propia línea.
- **Saltos válidos por altura:** 1,80 m, 2 de 5 entre los dos entrenos.
- **Un test no entra en las cuentas,** ni lo demás que se hizo igual en ese entreno. Lo que se hizo de otra forma (8 apoyos en vez de 12) sí. Si en la semana no hay otra cosa, su fila dice «Test · 18,10 s», sin diferencia. Los saltos por altura sí cuentan los de los tests.

### 1.29 Versión 2: correcciones de los bloques 1 y 2 (publicado el 27 dic)

Pedidas por el usuario el 23 dic, tras revisarlos.

**Dos fallos, arreglados:**

| Qué hacías | Antes | Ahora |
|---|---|---|
| Cambias a real a mitad del entreno del 22 dic, lo terminas y corriges su inicio 10 minutos antes | Pasaba de 110 a 124,75 kg sin avisar | Sigue con 110 kg. El cambio a real se mueve con él, y los demás entrenos conservan el suyo |
| Quitas «Día de test» a un entreno, guardas, lo vuelves a poner y guardas | Dos marcas del mismo test | Una: recupera la suelta, con su nota y sus elecciones |

- El segundo pasaba también en carrera, saltos y lanzamientos. Arreglado en todos.
- **Lo que no puede reconocer:** si apagas el test, guardas, corriges los kg, vuelves a guardar y luego lo enciendes, la suelta ya no vale lo mismo que el test. Se propone una nueva y la antigua se queda en Marcas, donde la puedes borrar.

**Tres reglas cambiadas,** ya puestas en los apartados 1.27 y 1.28: cuándo empieza un ciclo, qué distancias largas tienen su línea y qué se ve de un test en el detalle. Estas tres aún no se ven en la app: llegan con los bloques 4 y 5.

**Ciclos.** Carga 1, Carga 2, Descarga, Carga 3, Descarga es ahora un solo ciclo. Antes salían dos.

### 1.30 Versión 2, bloque 3: el día de test (publicado el 27 dic)

**Un entreno normal no gana ni un toque.** Solo se ve algo nuevo al iniciar: «Normal | Test», con Normal puesto.

**Iniciar entreno:** «Saltos» se parte en horizontales y verticales. «Sesión libre» queda la última.

**En un día de test, en Gimnasio:**
- Cada ejercicio lleva el interruptor «Test de este ejercicio», apagado. En los de transición no sale.
- Encendido, cada serie hecha tiene «+ RIR»: «¿Cuántas más podrías haber hecho?», de 0 a 4. El mismo número lo quita. Al elegir, la fila de números se cierra; «RIR 2» la vuelve a abrir (25 dic).
- Al ponerlo salen sus dos RM. Ejemplo, 5 × 97,5 kg con RIR 2: sin RIR 113,75 kg y con RIR 120,25 kg.
- Al apagarlo, los RIR se guardan: «2 RIR apuntados. Vuelven si lo enciendes.»
- En calistenia no hay «+ RIR»: cuenta el lastre más pesado.
- Se han quitado «Marcar como test» del menú de la serie y el recuadro «Tests de hoy» del final.

**Al terminar:** título, comentario y RPE → «Siguiente» → «Tus tests de hoy» → «Guardar entreno». Sin tests, como siempre.
- Sin título, un día de test sale con «Test» puesto, y se puede cambiar (25 dic). Si apagas el día de test, vuelve a faltar el título.
- Una tarjeta por ejercicio, ya decidida: «Sentadilla a 90° · RM estimado con RIR · 5 × 97,5 kg · 120,25 kg · Tu 80 %: 95 kg». Lo normal es guardar sin tocar nada.
- «Cambiar» se despliega dentro: con qué RM van los porcentajes, de qué serie sale el estimado y «No guardar este test».
- Los tests de carrera, saltos y lanzamientos, y los de calistenia, llevan «Guardar | No guardar».
- Si el entreno no es de hoy, el título es «Tus tests». Al editar uno guardado, el botón es «Guardar cambios».

**De paso:**
- A 320 px, el ✓ de cada serie se salía de la tarjeta. Arreglado.
- Los avisos morados de Carrera, Saltos y Lanzamientos ahora ocupan una frase.
- Apagar y encender un test guardado ya no cambia la serie de la que sale su estimado.

**Pruebas:** `tarjetaTest.test.ts` (nuevo, en `pantallas/sesion/`) y casos en `gimnasio.test.ts` y `edicion.test.ts` (dominio) y `logica.test.ts` (`pantallas/gimnasio/`).

**Comprobado en el navegador del ordenador** (23 dic) con `demo_corta.json`, a 390 y a 320 de ancho y sin errores en la consola: iniciar en Test, sentadilla con RIR, dominadas con lastre y un 60 m; «Cambiar», «No guardar» y el «atrás» en cada paso; guardar y verlo en Marcas; y editar dos entrenos guardados, uno con la hoja «Esto cambia otros datos». Falta en el móvil.

### 1.31 Versión 2, bloque 4: la lista de Marcas y el detalle de gimnasio (publicado el 27 dic)

**La lista:** una línea por ejercicio o distancia, con lo que la distingue, la marca y lo que ha cambiado. Filtros: Todas, Gimnasio, Carrera, Saltos y Lanzamientos. Al tocar una línea se abre su detalle, y al volver la lista sigue donde estaba.
- **Gimnasio:** el RM que da los %. «Estimado con RIR · real 145 kg», 178,75 kg, +0,25 kg. Sin test anterior, «Primer test».
- **Carrera:** «Con clavos · 23 dic», 7,22 s, -0,03 s. Desde 1000 m, con el ritmo: «Sin clavos · 18 oct · 4:41 /km».
- **Saltos y lanzamientos:** «12 apoyos · con clavos», 6,40 m, +0,09 m.

**El detalle de gimnasio,** de arriba abajo: «Tus porcentajes salen de», la tabla del 70 al 95 %, la evolución y los tests.
- Al tocar otro RM, la tabla cambia al momento y queda guardado. Los entrenos guardados no cambian.
- 3 × 110 kg con RIR 0: con 121 kg, 85 · 90 · 97,5 · 102,5 · 110 · 115; con 110 kg, 77,5 · 82,5 · 87,5 · 92,5 · 100 · 105.
- RM escrito a mano: sin selector ni gráfico. Un solo test: sin gráfico. Calistenia: solo el lastre.
- Una variante sin RM propio usa el de su base y lo dice: «% sobre Zancada».
- Tocar un test abre la hoja de siempre: RM, nota, «Corregir en el entreno» y borrar.

**El detalle de lo demás** era provisional hasta el bloque 5b (apartado 1.33). «+ Añadir» sale en todos los detalles, con el ejercicio o la distancia ya puestos.

**De paso:** en calistenia ya no sale «¿No sabes tu RM?».

**Pruebas nuevas:** `listaDeMarcas.test.ts` y `detalleGimnasio.test.ts` (dominio) y `grafico.test.ts` (`pantallas/marcas/`), y casos en `marcas`, `formato`, `formulario` y `logica`.

**Comprobado en el navegador del ordenador** (25 dic), a 390 y a 320 de ancho, sin cifras cortadas ni errores en la consola: con una temporada inventada de 16 semanas, la lista, los filtros, volver al mismo sitio, cambiar de RM, la variante, «Corregir en el entreno» y volver; con `demo_corta.json`, saltos, lanzamientos y borrar la última marca de un detalle. Falta en el móvil.

### 1.32 Versión 2, bloque 5a: ver un entreno (publicado el 27 dic)

**Al tocar un entreno guardado,** en el calendario o en el Resumen, se ve cómo fue. «Editar», arriba a la derecha, abre lo de siempre. Al guardar o salir se vuelve aquí con los datos al día; si se borra, a donde se estaba antes. «Corregir en el entreno», en Marcas, sigue yendo directo a la edición.

**Qué enseña:** la cabecera con sus cifras, el comentario y una tarjeta por cada cosa, en el orden del entreno. Las reglas están en el contrato (8, «Ver un entreno»).
- **Carrera:** «60 m · Media 8,15 s · -0,25 s», «4 series · 85 % · sin clavos» y el gráfico con los tiempos en orden.
- **Gimnasio:** cada serie («12 × 102,5») y «Igual que el 17 nov» o lo que hiciste aquel día. En un test, el RIR y los dos RM.
- **Saltos horizontales y lanzamientos:** la mejor, la media y el gráfico, con los nulos en su sitio.
- **Altura y pértiga:** la mejor y una fila por altura, con cada salto y cuántos salvaste: «1,80 m · O X O O · 3 de 4».

**La cuenta del usuario sale igual:** el 14 dic frente al 16 nov, 60 m 8,15 s (-0,25), 120 m 15,33 (-0,37), 180 m 23,68 (-0,61) y 80 m 10,53 (-0,24).

**Pruebas nuevas:** `verEntreno.test.ts` (dominio), `graficos/series.test.ts`, `entreno/logica.test.ts` y casos en `atras.test.ts`.

**Comprobado en el navegador del ordenador** (26 dic): los 198 entrenos de `demo_temporada.json`, `demo_saltos_y_lanzamientos.json` y `demo_corta.json` a 320 de ancho, y los de la primera también a 390, sin cifras cortadas ni encimadas ni errores en la consola; un día con 16 series de la misma distancia; editar, guardar, salir sin guardar y borrar, desde Inicio y desde el Resumen. Falta en el móvil.

### 1.33 Versión 2, bloque 5b: el detalle de carrera, saltos y lanzamientos, día a día (publicado el 27 dic)

**Al tocar una línea de Marcas** que no es de gimnasio se ve, de arriba abajo:
- **La mejor marca,** con su fecha. En Rodajes, el más largo.
- **«Diciembre | Temporada»** y el gráfico: un punto por día con la media, otra línea con lo mejor de cada día, las series en puntos claros y los tests en morado y huecos.
- **El día elegido:** «Miércoles, 16 dic · Carga 3 · 95 % · Media 7,29 s» y todos sus tiempos. Se cambia tocando el gráfico o con ‹ ›. En altura, cada salto: «1,80 XXO»; en pértiga, además, con qué pértiga y agarre.
- **«Ver el entreno»** abre el de ese día. Al volver siguen el día, el periodo y lo que se había bajado.
- **La tabla,** «Cada carga, frente a noviembre», con ‹ › para ir a otro ciclo o a otra temporada.
- **En altura y pértiga,** los saltos válidos por altura y, en pértiga, la mejor con cada una.
- **«Marcas guardadas · 7»,** plegado, con «+ Añadir» dentro.

Las reglas están en el contrato (8). **Excel:** la columna `Ciclo` lleva ya el ciclo deducido.

**La cuenta del usuario sale igual:** 60 m con clavos, 2 dic 7,28 · 9 dic 7,37 · 16 dic 7,29 · 23 dic 7,24 s.

**Pruebas nuevas:** `diaADia.test.ts` (dominio), `graficos/dias.test.ts`, `marcas/dias.test.ts` y un caso en `excel.test.ts`.

**Comprobado en el navegador del ordenador** (27 dic), sin cifras cortadas ni encimadas ni errores en la consola:
- las 23 marcas de `demo_temporada.json` y `demo_saltos_y_lanzamientos.json`, en Ciclo y en Temporada, a 390 y a 320 de ancho;
- un día con 16 series, una temporada de doce meses, Rodajes y Último mes, con copias hechas para eso;
- ver, editar y volver; borrar el entreno desde ahí; añadir una marca y volver.

Falta en el móvil.

---

## 2. Qué falta de la v1 (orden propuesto)

**El encargo del 19 dic.** Cada paso lleva su commit:
1. Contrato y esquema 2: **hecho** (apartado 1.11).
2. Lista de ejercicios y crear ejercicio: **hecho** (apartado 1.12).
3. Gimnasio, temporizador de descanso común y guardar los tests al terminar: **hecho** (apartado 1.13).
4. Cambiar de mes en Inicio deslizando sobre el calendario: **hecho** (apartado 1.6). El gesto empieza dentro del calendario, para no chocar con el «atrás» de Android, y no bloquea el desplazamiento vertical.

**Revisado por el usuario el 19 dic:** los cuatro pasos están bien. Los tipos y las 446 pruebas salen en verde también en otra máquina.

**Catálogo de gimnasio definitivo** (mensaje del usuario del 19 dic, noche): **hecho** (apartados 1.11 y 1.12).

**Dos propuestas aprobadas por el usuario el 19 dic:** Marcas (apartado 1.14) y Carrera (1.15), las dos **hechas**. Sus archivos se han borrado: lo decidido está en el contrato.

**Espera un mensaje del usuario:** los lanzamientos de balón que se miden por distancia, para la sección Lanzamientos.

**Los bloques de la v1:**

1. **Lista de ejercicios y crear ejercicio:** hecho (apartado 1.12). Es la puerta de todas las secciones.
2. **Gimnasio** y el **temporizador de descanso común:** hecho (apartado 1.13). Las demás secciones usarán el mismo temporizador (`pantallas/descanso.tsx`): al confirmar una serie, llaman a `alDescansar`.
3. **Pantalla mínima de Marcas:** hecha (apartado 1.14). Carrera usará su forma de escribir un tiempo (`pantallas/tiempo.ts`).
4. **Carrera:** hecha (apartado 1.15).
5. **Saltos horizontales:** hecho (apartado 1.16). Las 4 respuestas del usuario (20 dic) están en el contrato, decisión 17.
6. **Saltos verticales:** hecho (apartado 1.17). Las respuestas del usuario (20 dic) están en el contrato, decisión 18.
7. **Lanzamientos:** hecho (apartado 1.18). Lo que decidí sin preguntar está en el contrato, decisión 19: **falta que el usuario lo revise.**
8. **Resumen semanal:** hecho (apartado 1.19).

**Antes de cerrar la v1:**
- **Archivar ejercicios propios** (19 dic): **hecho** (apartado 1.20). Renombrar queda para después.
- **Aviso de «versión nueva» en Inicio** (pedido el 14 dic): **hecho** (apartado 1.21).
- Terminar de probar en un móvil real (sección 4, «Sin comprobar»): sin cable en https://jb-web17.github.io/Track-Tracking/, o con el cable USB contra el servidor del ordenador (sección 5).
- Revisar el Excel con datos reales. Quedó aplazado el 13 dic.

**Con cada sección terminada,** el modo edición podrá cambiar también sus series.

**Idea para la v1.1 (pedida el 19 dic; no se construye ahora): calcular tu «85 %» real.** La intensidad de un bloque de carrera es una sensación, pero cada serie guarda su tiempo y su bloque, la intensidad. Con eso la app puede decir, por ejemplo: «tus series al 85 % en 150 m salen de media al 95 % de tu marca».
- Solo es cálculo (marca ÷ tiempo), sin datos nuevos. Encaja en la evolución por ejercicio.
- Habrá que decidir con qué marca se compara: la mejor que tenías el día de cada serie, para que el pasado no cambie al mejorar.

**Versión 2: día de test, RIR y Marcas** (mensaje del usuario del 22 dic). La propuesta (`PROPUESTA_MARCAS_V2.md`) está **aprobada entera** desde el 23 dic; se borra cuando esté todo construido. Un commit por bloque, en `v2/marcas`:

1. Contrato, esquema 6 y migración: **hecho** (apartado 1.26).
2. **2a.** Cálculos: los tres RM, una marca por ejercicio, cambiar de RM desde un momento y PR: **hecho** (apartado 1.27). **2b.** Ciclos, periodos, ritmo, rodajes y porcentaje por altura: **hecho** (apartado 1.28). Con las correcciones del usuario (apartado 1.29).
3. Iniciar entreno, test en gimnasio y Al terminar: **hecho** (apartado 1.30).
4. Lista de Marcas y detalle de gimnasio: **hecho** (apartado 1.31), con el visto bueno del usuario.
5. **5a.** Ver un entreno: **hecho** (apartado 1.32), con el visto bueno del usuario. **5b.** El detalle de carrera, saltos y lanzamientos, con el gráfico día a día: **hecho** (apartado 1.33), con el visto bueno del usuario.
6. **Queda:** los límites nuevos de Carrera, 50 km y 9:59:59,99 (contrato, decisión 20). Tocan las pantallas de apuntar, que el usuario pidió no tocar en el bloque 5: se hacen cuando lo diga.

**Ideas de ese mensaje que no se construyen ahora:**
- **Series de arrastre en carrera.** Habrá que guardar el peso, y no se comparan con las normales de la misma distancia.
- **Preparar el test:** 6 al 85 %, 4 al 90 % y 3 al 95 %, con los kg calculados.
- **Mejor peso por repeticiones** (a 1, 3 y 5).
- **Antigüedad del RM:** «último test hace 9 semanas».
- **Aviso cuando `reps + rir` pasa de 10,** porque la estimación es poco fiable.
- **El Resumen** no se toca: es lo siguiente que se diseñará.

**Para versiones futuras del gimnasio** (19 dic):
- **Ejercicios dinámicos** (ejemplo: tijeras simples). El usuario los explicará.
- **Isométricos y ejercicios por tiempo o distancia** (plancha, trineo, paseo del granjero): fuera de la v1, porque una serie de gimnasio solo guarda repeticiones y kg.

**A largo plazo (no se construye nada todavía):**
- **Google Play como Trusted Web Activity,** empaquetada con Bubblewrap (decisión 15 del contrato).
  - **Antes de compartir la app con nadie, hace falta un dominio propio.** Google Play comprueba que la app es tuya con `/.well-known/assetlinks.json`, que debe estar en la raíz del dominio. Además, la dirección no debe cambiar nunca: cada dirección tiene su propia base de datos.
  - **Dominio: pendiente.** Hasta entonces, la dirección de GitHub. Al pasar al dominio, tus datos se mueven con «Guardar copia» y «Elegir archivo».
  - **Tiene coste:** el dominio se paga cada año y la cuenta de desarrollador de Google Play tiene una cuota. `CLAUDE.md` dice «sin coste»; habrá que cambiarlo cuando llegue el momento.
- **Posible red social** para atletas, entrenadores y opositores, con servidor y cuentas (contrato, sección 14, «v2 o posterior»).
  - No cambia nada de la v1. Solo se mantiene lo que ya facilita sincronizar: el `id` de cada registro, `actualizado_en` y la fusión por `id`.
  - Choca con «sin servidor, sin cuentas» de `CLAUDE.md` y traería obligaciones de protección de datos: habría que decidirlo entonces.

---

## 3. Decisiones mías que no están en el contrato

Las que se han ido aprobando y recogiendo ya están en el contrato y no se repiten aquí.

**Aprobadas en la conversación, pero no escritas en el contrato:**
- **Botón «Tus datos»** arriba a la derecha del Inicio, en vez de una pestaña.
- **Sin copia automática antes de borrar un entreno.** Borrar entrenos uno a uno expulsaría enseguida la copia de antes de migrar. A cambio, la confirmación dice cuál se borra y que no se puede deshacer.

**Mías, que conviene revisar:**
1. **«Ahora» del objetivo:** la mejor marca de esa distancia, con o sin clavos, sin vallas y contando las marcas a mano. El contrato solo dice «la mejor marca de esa distancia». **La decide el usuario: no la cambies hasta que lo haga** (14 dic).
2. **Ajustes iniciales:** sin pértigas y con el agarre en «puños», como en el boceto.
3. **Formato con `Intl`:**
   - El signo menos es «-» (guion), no «−».
   - Los miles llevan punto solo desde 10.000: `5457,5` pero `12.500 kg`.
4. **Un segundo toque en «Terminar»** no vuelve a guardar el entreno con otra hora de fin.
5. **Cabecera de Terminar sin el «Semana 2» del boceto,** porque el contrato no define qué número es.
6. **Al volver de editar,** el calendario sigue en el día y el mes donde estabas.
7. **Al terminar un entreno añadido a posteriori** también se puede cambiar la fecha, no solo la hora y la duración.
8. **«Tienes un entreno en curso»:** ofrece «Ir al entreno en curso» o «Descartarlo y añadir este», y avisa de que descartar no se puede deshacer.
9. **Frase de los entrenos que cambian de RM:** una por cada RM nuevo: «1 entreno calculará sus pesos con 125 kg.» o, si se quedan sin ninguno, «2 entrenos se quedan sin RM: sus series en % no tendrán peso planeado.». Solo cuenta los de gimnasio: en carrera las marcas no calculan nada. Antes decía siempre los kg de la marca que cambiaba, y era falso si la movías a un día posterior.
10. **Actualizar la app instalada:** una versión nueva espera a que toques «Actualizar» en Inicio o cierres todas las ventanas de la app, para no recargar nunca en mitad de un entreno (apartado 1.21).
11. **Generador `excel:ejemplo`:** crea un `.xlsx` por cada `.json` de `pruebas/`. Antes, cada copia se valida y se migra como en la app.
12. **Textos que siguen en el código, fuera de `es.ts`:**
    - los nombres del catálogo predefinido, porque son datos editables;
    - tres avisos internos que solo saltan si el código tiene un error.
13. **Gesto «atrás»** (lo aprobado está en el apartado 1.9; esto es lo que añadí yo):
    - **Doble toque:** mientras la app espera a que el navegador retroceda, otro toque en ‹ o en «Cancelar» no retrocede otra vez. Una hoja solo se cierra si sigue siendo la de arriba.
    - **Esc o tocar el velo** con «¿Salir sin guardar?» abierta cuentan como «Seguir editando».
    - **El enlace «Descartar cambios»** de la vista final abre la misma pregunta, pero como hoja normal, con su entrada: «Seguir editando» la cierra, y «Salir sin guardar» vuelve a Inicio de una vez.
    - **Al borrar o al confirmar con «Sí, guardar»,** la hoja se queda a la vista, con los botones apagados, hasta que termina de escribir. Si falla, se cierra y el error sale en la vista final.
    - **«Adelante»** del navegador del ordenador se ignora: la app vuelve a donde estaba.
    - **Hoja del título:** al abrirla, el campo «Título nuevo» enseña el título si no es uno de la lista, y la lista marca un título solo si es exactamente ese.
14. **Lista y crear ejercicio** (lo aprobado está en el apartado 1.12; esto es lo que añadí yo):
    - **Orden:** en gimnasio, el del anexo A y los propios detrás (pedido por el usuario). En lo demás, por tipo y luego por nombre.
    - **Buscar:** tienen que estar todas las palabras, en cualquier orden y aunque sean solo una parte. «banca pre» encuentra «Press banca».
    - **Varios nombres parecidos:** propone el más cercano y, si empatan, la base antes que una variante. «Zancadas» cuenta como «Zancada». En gimnasio, «salto» distingue: «Sentadilla con salto» no es «Sentadilla».
    - **Variante con carga de una base de transición:** sus % salen de su propio RM, porque la base no tiene. Al partir de un ejercicio, no avisa de que el nombre se parece al suyo.
    - **Fuera de gimnasio** no se pliega nada: las variantes salen siempre debajo de su base.
    - **Al volver de «Nuevo ejercicio»,** la lista sigue por donde iba; si se ha creado uno, lo enseña. Con «+ Crear «X»» el formulario empieza vacío, con ese nombre.
    - **«Otro peso» de un lanzamiento:** entre 0,1 y 30 kg. Entra también al salir del campo, para no perderlo si se toca «Crear ejercicio» sin pulsar «+ Guardar».
    - **Apoyos por defecto:** de 1 a 60 (en multisaltos, al menos 2).
15. **Gimnasio (lógica):**
    - **Deshacer una serie de test** para corregirla no le quita la marca de test. Si se la quitara, al editar un entreno su marca se quedaría suelta.
    - **Dos marcas del mismo ejercicio en un entreno:** la vigente es la mejor (añadido al contrato, 4.6). Desde el esquema 6 solo pasa con entrenos anteriores.
    - **Un test necesita kg:** con peso corporal (0 kg) no se puede marcar.
16. **Gimnasio (pantalla),** lo que añadí yo a lo aprobado:
    - **«Descanso 3:00» con palabras,** en vez del reloj ⏱ del boceto, que en el móvil sale como emoji.
    - **Las dos líneas del teclado** van una debajo de la otra: con un nombre largo no caben juntas.
    - **En una serie «No realizada»,** tocar la × la deja otra vez pendiente. En el boceto no hacía nada.
    - **Con 0 reps,** el ✓ del teclado se apaga.
    - **Corregir una serie** y volver a confirmarla empieza el descanso otra vez: la app no sabe si la has repetido.
    - **Lo escrito sin confirmar** se conserva al ir a otra pantalla y volver, pero no al cerrar la app.
    - **Test con «No guardar»:** la pregunta vuelve a salir si editas ese entreno y cambias algo.
17. **Deslizar el calendario:**
    - Cuenta como gesto de lado desde 48 px y si va al menos el doble de lado que de alto. Menos es un toque.
    - Solo con el dedo o un lápiz: con el ratón están las flechas.
    - El mes cambia al levantar el dedo, sin animación. El día elegido no cambia, igual que con las flechas.
18. **Marcas,** lo que añadí yo a lo aprobado:
    - **«Esto cambia otros datos» y «¿Borrar esta marca?»,** abiertas desde la hoja de un test, ocupan su sitio: «atrás» vuelve a la lista, no a la hoja. Es lo mismo que al terminar un entreno.
    - **«Escribir el RM de…»,** en el aviso de una variante, cambia el ejercicio y vacía los kg, para no guardar en la base lo que pensabas para la variante.
    - **Una marca nueva** empieza en la sección que tengas filtrada.
    - **Pesos de un lanzamiento:** solo los del ejercicio. Si te falta uno, hoy hay que crear el ejercicio con ese peso.
19. **Carrera,** lo que añadí yo a lo aprobado:
    - **Los atajos «Ya usadas»** añaden la distancia al bloque de una vez, con el número de series y el calzado que haya puestos.
    - **Una distancia escrita y sin añadir** también entra al pulsar «Crear bloque».
    - **La distancia de una serie** se cambia al salir del campo o al cerrar el menú, no con cada cifra: al escribir 150 pasaría por 1 y por 15, y cada cambio quita el objetivo.
    - **Un tiempo a medias** se queda en la serie, con «sin confirmar», aunque vayas a otra pantalla. Al cerrar la app se pierde, como en Gimnasio.
20. **Saltos verticales,** lo que añadí yo a lo aprobado:
    - **El descanso** empieza con O y con X, no con –: pasar una altura no cansa. Corregir no lo reinicia.
    - **Cambiar el listón** en el teclado se apunta según escribes; ✓ solo cierra. Así, pulsar O con el teclado abierto guarda la altura que ves.
    - **Primer agarre:** si no hay ninguno apuntado, el primer + pone 14 puños.
    - **Con dos ejercicios en marcha,** el intento siguiente solo sale en el último en el que has saltado. En el otro, «+ Intento».
    - **«Fusionar» una copia** no junta las listas de pértigas: se queda la del móvil, como el resto de los ajustes. «Reemplazar todo» sí trae la de la copia.
21. **Lanzamientos** (el contrato, decisión 19, tiene lo importante; esto son detalles):
    - **El objetivo se propone con el peso del próximo intento.** Al elegir otro peso, cambian «Último» y «Tu mejor marca».
    - **«Tu mejor marca» del objetivo** es la de ese peso con el gesto del próximo intento.
    - **Si quitas de la lista el peso elegido** al añadir intentos, vuelve el propuesto. En un intento ya apuntado, no cambia.
22. **Resumen** (para que lo revise el usuario):
    - **Sin flechas en las filas** hasta la v1.1 (decisión 13 del contrato).
    - **«vs semana 1» del boceto** solo sale una vez, arriba, y no en cada fila. La etiqueta de la fila queda para lo que es «Nuevo».
    - **Las semanas no llevan número** («Semana 2 · Carga 2» en el boceto): el contrato no define cuál es. Llevan su tipo y sus fechas.
    - **Al guardar un entreno,** el Resumen vuelve a la última semana.
23. **Archivar ejercicios** (para que lo revise el usuario):
    - **Uno que nunca se ha usado se borra** en vez de archivarse: es el creado por error, y así su nombre queda libre.
    - **Solo los tuyos.** Los que vienen con la app no se pueden archivar todavía, aunque el contrato lo permite.
24. **Aviso de versión nueva** (para que lo revise el usuario):
    - **«Ahora no»** dura hasta que se vuelve a abrir la app; no se guarda.
    - **Otra ventana abierta** se pone al día sola en cuanto está en Inicio y sin entreno en curso.
    - **También sale en la pantalla de error** («Reintentar»): si una versión falla al abrir, es la forma de llegar a la que lo arregla.
25. **Series sin tiempo** (para que lo revise el usuario):
    - **Solo en Carrera.** En saltos y lanzamientos, un intento hecho sigue necesitando su marca.
    - **El ▶ de la serie siguiente** deja su sitio al ✓. La siguiente se reconoce por el borde verde y la palabra «siguiente».
    - **Al deshacer una serie** con ✓ se pierde su RPE, si lo tenía; el tiempo no.
26. **Marcas de altura por apoyos** (para que lo revise el usuario):
    - **«Altura con carrera corta» y «Salto de altura» con 5 apoyos** son dos ejercicios distintos, cada uno con sus marcas. Conviene usar siempre el mismo para la carrera corta. Pasa igual en pértiga.
27. **Tests de gimnasio** (para que lo revise el usuario):
    - **Dos cambios de RM en el mismo entreno:** solo cuenta el último.
    - **Una marca de antes del esquema 6** conserva su RM real, el de la serie que marcaste, hasta que corriges ese ejercicio. Entonces pasa a la más pesada.
    - **Un test que no guardas** vuelve a salir si editas ese entreno.
    - **Mover un entreno a otro día** también conserva el RM elegido, no solo cambiarle la hora. Si queda antes del test, calcula con la marca anterior.
    - **Un test que recupera su marca** no vuelve a preguntar nada al guardar.
28. **Detalle por periodos** (para que lo revise el usuario):
    - **Si el mes anterior no tiene series,** no hay diferencia: no se compara con el último que las tenga.
    - **Una semana solo con nulos** tiene su fila, con «—» en la media.
    - **El ritmo, la distancia y el tiempo de arriba** no cuentan los tests, para que sumen lo mismo que las filas.
    - **Las 3 veces de una distancia larga** son series hechas, con cualquier calzado y aunque sean del mismo día. Si ninguna tiene tiempo, no tiene línea: no habría nada que comparar.
    - **Varios tests en una semana que solo tiene tests:** sale el mejor. En Rodajes, el más largo.
    - **«Mejor con cada pértiga»** es de siempre y cuenta los tests, como la mejor marca de arriba. No cambia con el periodo, igual que en el boceto.
    - **El rodaje más largo:** si empatan, el último, como en el boceto.
29. **Día de test** (para que lo revise el usuario):
    - **Los colores de las secciones** son los que ya tenía la app, no los del boceto, para que coincidan con las demás pantallas.
    - **«Serie para estimar»** no repite series iguales: tres de 5 × 95 kg salen una vez.
    - **Si solo hay RM real** (1 × 120 sin RIR) y eliges una serie de más repeticiones, pasa al estimado de esa serie.
    - **En un entreno antiguo,** si ya hay una marca posterior de ese ejercicio, no sale «Tu 80 %»: no sería el de ahora.
    - **La frase bajo «Tus tests de hoy»** es «Si te vale lo que sale, guarda.» La del boceto explicaba los porcentajes, y eso ya lo dice la tarjeta.
30. **Lista de Marcas y detalle de gimnasio** (para que lo revise el usuario):
    - **Con el filtro «Saltos»** siguen saliendo dos grupos, horizontales y verticales, cada uno con su color.
    - **El estimado va en el marrón de Gimnasio y el real, en el verde de la app,** con línea discontinua. Lo que empeora sale en gris, no en rojo.
    - **El cambio de la lista compara el mismo tipo de RM.** Si el último test no lleva RIR y el anterior sí, compara los dos sin RIR: 151,25 frente a 137 (+14,25 kg), aunque en el gráfico el anterior sea 145, con RIR.
    - **Los porcentajes** solo salen con el RM elegido: la tabla no compara los dos.
31. **Ver un entreno** (para que lo revise el usuario):
    - **En un día de test** no salen ni la distancia ni el volumen, solo duración, tests, series y RPE.
    - **Con más de 6 series,** un nulo es una × en el gráfico y «Nulo» en la línea de texto.
    - **Si aquel día hiciste más o menos series,** cada línea acaba donde acabó.
    - **La pértiga y el agarre** van encima de las alturas que se saltaron con ellos (pedido el 27 dic: el agarre, en puños).
    - **Al apuntar, tras un salto válido el listón sube solo** y la altura se cambia tocando su cifra: vale repetir, subir más o bajar. El usuario descartó unos botones «Repetir / Subir» (26 dic), porque a veces se quiere subir más o menos.
    - **Una cifra del gráfico baja** al otro lado de su punto si la línea le pasaría por encima.
32. **El detalle día a día** (para que lo revise el usuario):
    - **No hay botones para saltar de 60 m a 150 m,** como en `boceto/v2/`: el boceto del 26 dic no los lleva. Los apoyos, los pesos y las vallas sí tienen botones, porque es la única forma de llegar a ellos.
    - **Con tests y entrenos muy distintos** (200 m: 22,50 y 26,31 s), los tests quedan arriba y la línea sale casi plana.
    - **Un ciclo con dos semanas iguales** («Carga 2» y «Carga 2») dice los días de cada una.
    - **Dos entrenos el mismo día** son un punto, con un botón para ver cada uno.
    - **En altura y pértiga** el color de la sección y el de los tests es el mismo morado: se distinguen porque los tests van huecos.
    - **Una temporada anterior** se llama «2025-26» en su pestaña.
    - **Otra línea une lo mejor de cada día,** más fina y clara que la de la media. El usuario pidió «otra línea que marque los mejores tiempos o la media» (27 dic); la media ya estaba.

---

## 4. Cosas abiertas o dudosas

### Versión 2: del bloque 5, para cuando toque

- **El ciclo deducido** ya va en el Excel. En Inicio y en el Resumen, cuando se rediseñe el Resumen (25 dic).

### Fallos y límites conocidos

- **Segundo «atrás» con «¿Salir sin guardar?» abierta:** sale de la app y se pierden los cambios sin guardar. Es lo acordado: no se apila nada sin un toque, para que Chrome no se salte la entrada. Si molesta, la alternativa es apilar una entrada de guarda con el primer cambio (que también es un toque).
- **Intervención de Chrome:** Chrome en Android se salta, al ir atrás, las entradas apiladas sin un toque del usuario. Todas las de la app se apilan al tocar algo, salvo una: la hoja «+ Series» que se abre sola con un ejercicio recién añadido. Si haces el gesto antes de tocar nada en ella, Chrome puede llevarte a Sesión en vez de dejarte en Gimnasio. No se pierde nada. En el móvil, «Salir sin guardar» con el gesto funciona (19 dic); falta probar «Seguir editando» y repetir el gesto.
- **Texto de ayuda del título** en la vista final: dice siempre «Pierna + saltos» contra «Pierna + saltos», como el boceto, aunque el entreno se llame de otra forma. Es un ejemplo fijo; no lo he cambiado.
- **Mancuernas:** `kg` es el peso de cada una, no del par (contrato 5.1). Por eso el volumen de un ejercicio con dos mancuernas cuenta la mitad de lo que levantas. Comparado consigo mismo de una semana a otra, sale bien.
- **Descanso con el móvil bloqueado:** al volver marca bien, pero no vibra mientras la pantalla está apagada. Es un límite de las apps web.
- **Un ejercicio creado no se puede corregir todavía:** ni el nombre ni los ajustes. Si te equivocas, bórralo con «⋯» y créalo otra vez; si ya lo has usado, solo se puede archivar (apartado 1.20).
- **Último cambio:** si cierras la app en el mismo segundo en que escribes, ese cambio puede perderse. Es el margen de 1 s que permite el contrato. Lo vi al recargar justo después de escribir.
- **Edición sin autoguardado:** si Android cierra la pestaña mientras editas, se pierden los cambios. Lo guardado antes queda intacto. Es lo que pide el contrato.
- **Entrenos que reaparecen:** fusionar con una copia antigua hace reaparecer los entrenos borrados después (contrato 11.2).
- **Excel, hoja Marcas:** `Valor` usa dos decimales para todo («120,00» kg, frente a «90,0» en Gimnasio). Aplazado hasta tener datos reales.
- **Avisos de seguridad de npm** (último recuento, 13 dic):
  - 4 moderados que llegan con `write-excel-file` a través de `archiver-node`. Esa parte solo se usa en Node, no en el móvil.
  - 3 en las herramientas de compilación.
  - **No ejecutes `npm audit fix --force`:** bajaría la librería a una versión antigua.
- **Datos personales, revisados antes del primer `push`** (el repositorio es público):
  - **Hecho:** `CLAUDE.md` ya no dice qué estudias ni dónde.
  - **Hecho (16 dic): historial reescrito** con `git filter-repo`.
    - Los 40 commits de `main` y `v1/dominio` llevan como autor `Javier <369421687+jb-web17@users.noreply.github.com>`, la dirección anónima de GitHub, que queda configurada solo en este repositorio.
    - La frase de los estudios ya no está en ninguna versión de `CLAUDE.md`.
    - Comprobado: `git log` no muestra el correo personal, y ninguna versión de ningún archivo lo contiene.
    - Todos los hashes cambiaron; los de la sección 1 ya son los nuevos.
  - **Copia del historial viejo:** `Desktop\CLAUDE\copia-antes-de-reescribir.bundle`, fuera del proyecto y de git. Sirve para volver atrás si algo falla. Contiene el correo personal: **bórrala si no lo has hecho ya**, y nunca la subas.
  - **Si vuelves a hacer commits desde otro programa u ordenador,** configura allí la misma dirección anónima. En GitHub → «Settings» → «Emails», activa «Block command line pushes that expose my email»: GitHub rechazará cualquier subida con el correo personal.
  - **Revisión del 15 dic** de todos los archivos rastreados, de los mensajes de commit y de cada versión antigua de cada archivo, incluidos los 9 bloques comprimidos de `Entreno en vivo - boceto.html`:
    - el Gmail solo está como autor de los commits;
    - la frase de los estudios, en `CLAUDE.md` y en su historial;
    - el nombre «Javier» firma los commits;
    - los datos de ejemplo de `pruebas/` no llevan nombre (`nombre_atleta: null`);
    - no hay rutas del ordenador, teléfonos ni otros correos.
  - Se verán el contrato, el boceto y los datos de ejemplo. Tus entrenos no: viven en el navegador de cada dispositivo.

### Casos raros (resueltos, pero conviene recordarlos)

- **Momento de una marca del mismo día:**
  - si viene de una serie, cuenta el inicio de su sesión;
  - si esa serie ya no existe, cuenta su `creado_en`.
  - Ejemplo: un test del 2 dic a las 10:00 apuntado hoy sí cuenta para el entreno del 2 dic a las 18:00.
- **Entreno a posteriori sin duración:** `duracion_s = null` y `fin_ms = inicio_ms`.
- **Semana que no existe:**
  - Al guardar un entreno añadido o editado, la semana se crea sola.
  - Un entreno en directo sin semana sigue con el aviso ámbar y no entra en el Resumen hasta que se cree.
- **Entreno en curso y edición a la vez:** se permite.
- **Una marca no se borra con su serie:** si borras la serie, le quitas el test o borras el entreno, la marca queda suelta, sin entreno, y la app lo avisa. En gimnasio, si quedan otras series hechas del ejercicio, pasa a una de ellas (apartado 1.27).
- **Pesos y marcas:**
  - un peso planeado en % sin RM vigente no propone peso («—»);
  - una marca creada durante un entreno no cambia ese entreno.
- **Ejercicio repetido en una sesión:** se compara por orden de aparición.
- **Fusión:**
  - gana el `actualizado_en` más reciente; con empate, el que ya estaba en el dispositivo;
  - con dos borradores, se queda el más reciente;
  - dos ejercicios con el mismo nombre se juntan en uno. Si son de distinto tipo (uno de gimnasio y uno de saltos, por ejemplo) no se pueden juntar: se quedan los dos, uno pasa a llamarse «Comba (2)» y el informe lo dice (contrato 11.2).
- **Ejercicio nuevo de la app que se llama como uno tuyo:** al abrir la versión nueva se juntan. Se queda el de la app, con tus entrenos y tus marcas, y antes se guarda una copia automática.

### Decisiones aplazadas (contrato, sección 16)

- **11. Títulos casi iguales:** la app avisa con la normalización del boceto (minúsculas, sin acentos ni signos) y solo cambia el título si pulsas «Usar» (15 dic). Falta decidir cuánto parecido basta.
- **12. Lista, crear ejercicio y Gimnasio:** cerrada el 19 dic (contrato, sección 16).
- **13. Filas del Resumen:** cerrada el 20 dic. Van sin flecha hasta que llegue su detalle, en la v1.1.
- **14. Pila técnica:** cerrada. Aprobada el 12 dic; el contrato lo recoge desde el 14 dic.
- **15. Publicación:** cerrada el 15 dic: GitHub Pages, repositorio público y la dirección de GitHub de momento. Publicada el 16 dic en https://jb-web17.github.io/Track-Tracking/ (apartado 1.10). Dominio propio pendiente, antes de compartir la app (sección 2).
- **16. Carrera:** cerrada el 19 dic (contrato, sección 16).

### Sin comprobar

- **Deslizar el calendario en un móvil real:** en el ordenador solo he simulado el dedo (sección 5).
- **Gimnasio en un móvil real:** la vibración, la pantalla encendida, la vuelta tras un minuto bloqueado y el gesto «atrás» con el teclado y las hojas (sección 5, «Gimnasio»).
- **Carrera en un móvil real:** si se apunta bien un tiempo con el dedo cansado y al sol, y el gesto «atrás» con el teclado y las hojas (sección 5, «Carrera»).
- **Saltos y Lanzamientos en un móvil real:** el teclado de distancias, O, X y – con el dedo, y el gesto «atrás» con las hojas.
- **Marcas en un móvil real:** el teclado de números en los kg y en el tiempo, y el gesto «atrás» desde «Corregir en el entreno» (sección 5, «Marcas»).
- **En un móvil real:** la instalación, `navigator.storage.persist()` y el resto de los casos del gesto «atrás» (la lista está en la sección 5). Lo ya probado está en los apartados 1.7 y 1.9.
- **Excel:** solo lo he abierto con LibreOffice, no con Excel ni con Google Sheets. En Sheets, la coma decimal depende de la configuración regional.
- **Actualización de la app instalada** en un móvil real: en el ordenador, el aviso y «Actualizar» funcionan (apartado 1.21). Se podrá probar con la segunda publicación que lleve el aviso.
- **Cambios de hora y zonas horarias:** hay una prueba de que el cambio de hora de marzo no descuadra la cuenta de días. No hay ninguna de horas de inicio en el propio día del cambio ni con otra zona horaria.
- **Dos pestañas de la app abiertas a la vez** con el mismo entreno en curso.
- **Rendimiento con años de datos:** cada guardado recalcula todos los PR. El contrato lo da por barato, pero no lo he medido.

---

## 5. Cómo arrancar y probar

**Antes de empezar:**
- Hace falta tener instalados Node (está la v26.15.0) y Git.
- En Windows, usa `npm.cmd` si PowerShell bloquea `npm`.
- Si la terminal se abrió antes de instalar Node, abre una nueva.

| Comando | Qué debe salir |
|---|---|
| `npm.cmd install` | Instala las dependencias. Solo hace falta la primera vez o si cambia `package.json`. |
| `npm.cmd run dev` | Arranca el servidor en http://localhost:5173. Ábrelo con el navegador en tamaño móvil (390 px). En un dispositivo vacío, el Inicio sale sin semanas ni entrenos. |
| `npm.cmd test` | `Test Files  63 passed (63)` y `Tests  953 passed (953)`, en unos 15 s. |
| `npm.cmd run test:vigilar` | Repite las pruebas cada vez que guardas un archivo. |
| `npm.cmd run tipos` | Solo la línea `tsc --noEmit`, sin errores. |
| `npx.cmd vitest run -u src/dominio/migraciones.test.ts` | Regenera `pruebas/ejemplo_v2.json`, `ejemplo_v3.json`, `ejemplo_v4.json`, `ejemplo_v5.json` y `ejemplo_v6.json`. Solo si una migración cambia a propósito. |
| `npm.cmd run excel:ejemplo` | Genera un `.xlsx` por cada copia de `pruebas/`, que quedan fuera de git. |
| `npm.cmd run build` | Termina con `PWA v2.0.0 … precache 14 entries … files generated` y deja la app en `dist/`. |
| `npm.cmd run preview` | Sirve `dist/` en http://localhost:4173. Es la versión que funciona sin conexión. |
| `node scripts/iconos.mjs` | Regenera los iconos. Solo hace falta si cambia el dibujo. |

**Estado a 27 dic 2026:**
- 953 pruebas en 63 archivos, y **pasan todas**: dominio 617, almacén 68, pantallas 263 y textos 5.
- Los tipos compilan sin errores y `npm.cmd run build` funciona.

**Prueba a mano con datos (unos 5 minutos).** Importar con «Fusionar» mezcla la copia con lo que tengas. Si no quieres mezclar, usa una ventana privada.

1. **Importar:** «Tus datos» → «Elegir archivo» → `pruebas/demo_corta.json` → «Fusionar». En un dispositivo vacío sale «4 entrenos nuevos, 2 semanas nuevas, 4 marcas nuevas, 1 ciclo nuevo».
2. **Editar y mover un entreno:**
   - En Inicio, toca el 9 dic → «Fuerza + saltos». Se ve el entreno: 18 series y una tarjeta por ejercicio. Pulsa «Editar».
   - Pulsa «Terminar edición» en el pie. No guarda: abre la vista donde están la fecha y la hora.
   - Cambia la fecha al 1 dic y pulsa «Guardar cambios», abajo.
   - Sale la hoja «Esto cambia otros datos» con dos frases: «Tu marca de sentadilla a 90° (125 kg) pasa al 1 dic.» y «1 entreno calculará sus pesos con 125 kg.»
   - Confirma con «Sí, guardar»: sale «Cambios guardados». «Volver al entreno» lo enseña ya con la fecha nueva, y ‹ lleva a Inicio.
3. **Borrar un entreno:**
   - Toca el 30 nov → «Velocidad» → «Editar» y pulsa «Terminar edición». En esa vista está el enlace rojo «Borrar entreno».
   - Pulsa «Borrar entreno». La hoja roja debe decir: «Deja de ser PR: Series y rodajes del 7 dic (18,10 s · 150 m · con clavos).»
   - Confirma con «Borrar entreno»: sale «Entreno borrado».
4. **Añadir a posteriori:**
   - Con ‹, ve a noviembre y toca el 25 → «+ Añadir entreno este día».
   - Deja la hora de las 18:00 y pulsa «Añadir entreno». Se abre el entreno sin cronómetro.
   - Pulsa «Terminar entreno», pon un título y una duración, y pulsa «Guardar entreno».
   - Debe salir: «La semana del 23 nov se ha creado como Carga 1…».
5. **Crear una variante y añadirla:**
   - «Iniciar entreno» → «Gimnasio». Se abre «Añadir ejercicio» con el filtro de gimnasio.
   - Busca «zancadas»: no hay ninguno y sale «+ Crear «zancadas»». Borra la búsqueda con la ✕.
   - «+ Crear ejercicio nuevo» → «Partir de un ejercicio existente» → «Sentadilla a 90°». El aviso rojo dice que ese nombre ya existe.
   - Cambia el nombre a «Sentadilla profunda», elige «Complementario» (el descanso pasa a 2:00) y, en «% sobre el RM de», «Sentadilla a 90°».
   - «Crear y marcar para la sesión»: vuelves a la lista, con el aviso verde y la variante marcada debajo de «Sentadilla a 90°».
   - «Añadir 1 ejercicio al entreno» → «Volver a la sesión»: la tarjeta «Gimnasio» dice «1 ejercicio · Sentadilla profunda».

**Comprobaciones del «atrás» en el ordenador (unos 10 minutos).** El botón «atrás» del navegador hace de gesto. Para probar que se sale de la app, la pestaña tiene que venir de otra página: abre antes cualquier otra (por ejemplo http://localhost:5173/pruebas/demo_corta.json) y luego http://localhost:5173. Usa los datos de `demo_corta.json`.

1. **Pestañas:** Marcas → Resumen → «atrás»: vuelves a Inicio, no a Marcas.
2. **Hoja:** toca «Iniciar entreno» → «atrás»: se cierra la hoja y sigues en Inicio.
3. **Hoja que lleva a otra pantalla:** «Iniciar entreno» → «Gimnasio» abre la lista de ejercicios. Un «atrás» lleva al entreno; otro, a Inicio (con «Continuar entreno»), no a la hoja.
4. **Título:** abre «Fuerza + saltos» del 9 dic, pulsa «Editar», toca el título y escribe «velocidad».
   - Sale el aviso «Se parece a «Velocidad»…», pero el título ya dice «velocidad».
   - Cierra con «atrás», con el velo o con la ✕: el título sigue siendo «velocidad».
   - Vuelve a abrir la hoja: el campo enseña «velocidad». Solo «Usar» lo cambia a «Velocidad».
5. **Salir sin guardar:** con ese cambio, «atrás» desde el panel → «¿Salir sin guardar?».
   - «Seguir editando»: sigues en la edición con el cambio. Otro «atrás» vuelve a preguntar.
   - **«Atrás» otra vez con la pregunta abierta:** sales de la app, a la página anterior. Vuelve con «adelante»: arranca en Inicio y «Fuerza + saltos» sigue igual.
   - Repite y pulsa «Salir sin guardar»: vuelves a ver el entreno, sin el cambio.
6. **Enlace «Descartar cambios»:** cambia algo, «Terminar edición» → «Descartar cambios» → «Seguir editando»: solo se cierra la hoja. Repite con «Salir sin guardar»: vuelves a ver el entreno.
7. **Pantalla final:** cambia el comentario y pulsa «Guardar cambios» → «Cambios guardados» → «atrás»: vuelves a ver el entreno de una vez. Otro «atrás», a Inicio.
8. **Doble toque:** en «Terminar entreno», abre «Descartar este entreno» y toca dos veces seguidas «Cancelar»: se cierra la hoja y sigues en «Terminar entreno».
9. **Recargar dentro:** en la vista «Terminar edición», recarga (F5): arranca en Inicio. Un solo «atrás» sale de la app.
10. **«Tus datos»:** la flecha ‹ y «atrás» vuelven a Inicio.
11. **Lista de ejercicios:** en «+ Añadir ejercicio» → «+ Crear ejercicio nuevo», escribe un nombre y ve «atrás»: vuelves a la lista. Entra otra vez: el nombre sigue ahí. Al añadir un ejercicio, «Volver a la sesión» va al entreno de una vez, y el siguiente «atrás», a Inicio.
12. **Gimnasio y Carrera:** con el teclado o una hoja abiertos, «atrás» los cierra y sigues en la sección. Otro «atrás» va a Sesión. «Terminar entreno» desde allí y «atrás»: vuelves a la sección.

**Deslizar el calendario, en el móvil** (con el ratón no funciona, a propósito):
1. En Inicio, desliza hacia la izquierda sobre los días: sale el mes siguiente. Hacia la derecha, el anterior.
2. Desliza hacia arriba empezando sobre los días: la página se mueve y el mes no cambia.
3. Toca un día: se elige, sin cambiar de mes.
4. Desliza desde el borde de la pantalla: es el «atrás» de Android, no el calendario.

**Gimnasio, con `demo_corta.json` importada:**
1. «Iniciar entreno» → «Gimnasio» → marca «Sentadilla a 90°» y «Remo sentado» → «Añadir» → «Volver a la sesión» → toca «Gimnasio».
2. Se abre sola «Series de Sentadilla a 90°»: 3 × 5 al 80 %. Añádelas y sale la de «Remo sentado», en kg porque no tiene RM.
3. Pulsa ✓ en la serie 1: verde, «según plan», y empieza el descanso de 3:00. Ve a Sesión y vuelve: sigue contando.
4. Toca los kg de la serie 2, escribe `97,3`, «→», `4`, ✓. Queda en 97,25 (los kg van de 0,25 en 0,25), en ámbar, con «-1 rep», y el teclado pasa a la serie 3.
5. Pulsa el ✓ de la serie 2: vuelve a pendiente con sus números. Confírmala otra vez.
6. Activa «Día de test» y enciende «Test de este ejercicio». En la serie 1, «+ RIR» → 2: salen sus dos RM. «Terminar entreno» → elige título → «Siguiente»: sale «Tus tests de hoy», ya decidido.
7. En el móvil: deja acabar un descanso con la app a la vista (vibra) y bloquéalo un minuto durante otro (al volver marca un minuto menos). Activa «Mantener la pantalla encendida» y comprueba que no se apaga.

**Marcas, con `demo_corta.json` importada:**
1. «Marcas»: Sentadilla a 90° con RM 125 kg, Press banca con RM 80 kg y 60 m con 7,48 s.
2. «+ Añadir marca» → «Sentadilla a 90°» → 130 kg, del 25 nov. Avisa de que tu RM seguirá siendo 125. Al guardar dice que 2 entrenos calcularán con 130 kg y que el 125 del 9 dic deja de ser PR.
3. Toca el 125 «de un entreno» → «Corregir en el entreno»: se abre Gimnasio con la serie señalada en morado. «Atrás» dos veces y estás en Marcas.
4. Repite, cámbiala a 5 × 100 y guarda: «Tu marca de sentadilla a 90° pasa de 125 kg a 100 kg.». Vuelves a Marcas. Tócala y pásala a «Estimada»: 116,75 kg.
5. En un entreno nuevo, añade «Hip thrust» y toca «Escribir RM». Al guardar vuelves a Gimnasio con «RM 150 kg».

**El detalle día a día, con `demo_temporada.json` importada** (con el ordenador en diciembre de 2026):
1. Marcas → 60 m: sale «Diciembre» con cuatro puntos y, debajo, «Miércoles, 23 dic · Descarga · 95 % · Media 7,24 s».
2. Toca el punto del 9 dic (Media 7,37 s) y luego ›: Media 7,29 s, el 16 dic.
3. «Ver el entreno» y «atrás»: sigue en el 16 dic.
4. ‹ junto a «Cada carga, frente a noviembre»: la pestaña pasa a «Noviembre».
5. Marcas → 100 m → «Temporada»: siete tests unidos con una línea, de 11,00 a 10,70 s.

**Carrera, con `demo_corta.json` importada:**
1. «Iniciar entreno» → «Carrera»: se abre «Nuevo bloque». Escribe 60, sube las series a 3 y pulsa «Añadir 3 × 60 m». Toca «150 m» en «Ya usadas».
2. Pon un objetivo de `740` en 60 m y pulsa «Crear bloque · 4 series».
3. Toca el tiempo de la serie 1 (no su ✓ de la izquierda, que la marca hecha sin tiempo), escribe `745` y ✓: verde, «+0,05 s» y «+0,03 s de tu mejor marca», y empieza el descanso de 3:00. Con `770`, la serie 2 sale ámbar; con `790`, la 3 sale roja.
4. Corrige la serie 3 a `760`: pasa a ámbar y el descanso sigue donde iba.
5. Toca «60 m» en una serie pendiente: cambia el calzado o pon vallas y aplícalo a las de detrás. «Atrás» cierra el menú y sigues en Carrera.
6. Activa «Día de test», corrige la serie 1 a `735` y márcala como test en su menú. Al terminar sale «Guardar tus tests en Marcas» y, después, «¡PR! … 7,35 s · 60 m».
7. En Marcas, toca el 7,35 «de un entreno» → «Corregir en el entreno»: se abre Carrera con la serie señalada en morado.

**Lanzamientos, con `ejemplo_v1.json` importada:**
1. «Iniciar entreno» → «Lanzamientos» → «Lanzamiento de peso» → «Añadir» → «Volver a la sesión» → toca «Lanzamientos». Se abre «+ Intentos» con 3 de 6 kg, completo.
2. «+ Objetivo» → `1480` → ✓. Apunta `1495` en el intento 1: verde, «+15 cm». Con `1440`, el 2 sale ámbar.
3. «✎ Editar» del 3 → 5 kg y «Parado». Apúntale `1600`: sin color, y con su propia línea en el resumen.
4. Termina: «¡PR! Lanzamiento de peso · 14,95 m · 6 kg · completo».

**Resumen, con `ejemplo_v1.json` importada:**
1. «Resumen»: sale Carga 2 frente a Carga 1, con las secciones plegadas. Toca «Carrera»: en 60 m, 7,42 s y «-0,06 s» en verde; en 150 m, «+0,10 s» en ámbar; 300 m, «Nuevo».
2. ‹ lleva a Carga 1, la primera: sin diferencias.
3. Baja y toca «Pierna + saltos»: se ve el entreno. «Atrás» vuelve al mismo sitio del Resumen.

**Archivar y borrar un ejercicio tuyo:**
1. En «Añadir ejercicio», crea uno y toca su «⋯» → «Borrar ejercicio»: se va, y puedes volver a usar su nombre.
2. Créalo otra vez, añádelo al entreno y toca «⋯» → «Archivar»: deja de salir y, al final de la lista, aparece «Archivados · 1».
3. «+ Crear ejercicio nuevo» con ese nombre: avisa de que está archivado y ofrece recuperarlo.

**Aviso de versión nueva, en el ordenador:**
1. `npm.cmd run build` y `npm.cmd run preview`. Abre http://localhost:4173 y recarga una vez.
2. Cambia algún texto de `src/textos/es.ts`, repite `npm.cmd run build` y recarga: en Inicio sale el aviso. «Actualizar» trae el texto nuevo.
3. Deshaz el cambio del texto.

**En el móvil, con el cable USB (Android y Chrome).** Por la wifi no funciona: la app usa `crypto.randomUUID`, que el navegador solo da en `https://` o en `localhost`. El cable hace que el móvil vea el servidor del ordenador como `localhost`.

*Preparar el móvil (una vez):*
1. Ajustes → Información del teléfono → toca 7 veces «Número de compilación». Se activan las «Opciones para desarrolladores».
2. Ajustes → Sistema → Opciones para desarrolladores → activa «Depuración por USB». Los nombres del menú cambian algo según la marca.

*Cada vez:*
1. En el ordenador, arranca el servidor: `npm.cmd run dev` (puerto 5173).
2. Conecta el móvil con el cable. En el móvil sale «¿Permitir depuración por USB?» → «Permitir».
3. En el Chrome del ordenador, abre `chrome://inspect/#devices` y marca «Discover USB devices». Debe salir el móvil. Si no sale, instala el controlador USB de la marca del móvil.
4. Pulsa «Port forwarding…», añade el puerto `5173` con destino `localhost:5173`, marca «Enable port forwarding» y pulsa «Done».
5. En el Chrome del móvil, abre `http://localhost:5173`. Tiene su propia base de datos, vacía: **no toca la de la app publicada,** porque el navegador guarda los datos de cada dirección por separado.
6. Para tener datos: abre `http://localhost:5173/pruebas/demo_corta.json` en el móvil, descárgalo (menú ⋮ → icono de descarga) e impórtalo en «Tus datos» → «Elegir archivo» → «Fusionar».
   Para probar con los tuyos: en la app publicada, exporta una copia en «Tus datos» e impórtala en la de prueba. No importes en la publicada una copia hecha en la de prueba: es de una versión más nueva.
7. Si algo falla, en `chrome://inspect` pulsa «inspect» bajo la pestaña del móvil: ves su consola en el ordenador.

*Para la app instalada:* `npm.cmd run build` y `npm.cmd run preview` (puerto 4173), añade también el reenvío `4173` → `localhost:4173`, abre `http://localhost:4173` en el móvil y elige «Instalar app» en el menú ⋮. Tiene otra base de datos distinta de la del 5173.

*Qué mirar en el móvil* (además de repetir con el gesto los puntos 1–8 de arriba):
- **El gesto «atrás»** hace lo mismo que la flecha ‹ en cada pantalla y cierra las hojas sin salir de la pantalla.
- **Chrome no se salta entradas:** «Seguir editando» y luego el gesto deben volver a preguntar. Si el gesto sale de la edición sin preguntar, Chrome se ha saltado la entrada.
- **Con el teclado abierto** (escribiendo el título), el primer gesto cierra el teclado, el segundo cierra la hoja, y el título queda como lo escribiste.
- **Lista de ejercicios con el teclado abierto:** se ven el buscador y los primeros resultados, y la tecla de buscar cierra el teclado.
- **Desde Inicio,** el gesto sale de la app: en Chrome, a la página anterior; en la app instalada, al escritorio del móvil.
- **Tras recargar** en una pantalla interior (en Chrome), arranca en Inicio y un gesto sale.
- **En la app instalada:** los mismos puntos.

**Publicación (hecha el 16 dic).** El repositorio es `https://github.com/jb-web17/Track-Tracking` (remoto `origin`) y la app, https://jb-web17.github.io/Track-Tracking/. En el móvil: abre esa dirección en Chrome y elige «Instalar app» en el menú ⋮.

**Tus datos no viajan solos.** Cada dirección tiene su propia base de datos: lo que apuntes en `localhost:5173` no aparece en la versión publicada, ni al revés. Para pasarlos, «Tus datos» → «Guardar copia» en uno, y «Elegir archivo» en el otro.

**Las tres ramas:**
- **`v2/marcas`** es donde se trabaja desde el 23 dic. Al terminar cada bloque se sube con `git push origin v2/marcas`; eso no publica nada.
- **`v1/dominio`** es la v1 con todos sus arreglos, sin la versión 2. No se toca.
- **`main`** es lo que ve el móvil: cada subida a `main` publica la app. Solo se mueve cuando el usuario lo pide.

**Publicar (solo cuando el usuario lo pida).** El 27 dic se publicó `v2/marcas`. Este comando lleva `main` a lo último de esa rama, sin forzar. No publiques ya `v1/dominio`: es más antigua y no abre los datos de la nueva:
```powershell
git push origin v2/marcas:main
```
Luego, en GitHub → «Actions», el flujo «Publicar en GitHub Pages» tiene que salir en verde. La app instalada avisa en Inicio de que hay una versión nueva (apartado 1.21). Si no tocas «Actualizar», se actualiza cuando cierras todas sus ventanas.

**Para Claude:**
- **Al terminar cada bloque:** commit, ESTADO.md actualizado en el mismo commit y `git push origin v2/marcas`.
- **No muevas `main` ni la subas sin preguntar** (16 dic): `main` es lo que ve el móvil.
- El usuario suele tener su propio servidor en el puerto 5173: no lo pares.
- Para probar, arranca otro en un puerto libre, por ejemplo con `npx.cmd vite --port 5180 --strictPort`, y para solo el tuyo.
- `.claude/launch.json` define dos arranques para el navegador de la app: `app-dev` (5173) y `app-compilada` (4173).

---

## 6. Mapa de carpetas

```
CLAUDE.md              instrucciones para trabajar en el proyecto
CONTRATO_DATOS.md      modelo de datos y reglas: manda sobre todo lo demás
ESTADO.md              este archivo
boceto/                las 9 pantallas de la v1 (.dc.html, 390 × 844); no se ejecutan
  v2/                  las 11 de la versión 2, con sus capturas
  dia-y-mes/           las 7 de ver un entreno y el gráfico día a día (bloque 5), con sus capturas
pruebas/               copias de ejemplo y sus Excel generados
public/                iconos de la app
scripts/               excel-ejemplo.ts (genera los Excel) e iconos.mjs (dibuja los iconos)
src/
  main.tsx             punto de entrada de la app
  dominio/             reglas sin interfaz ni base de datos, con pruebas
  almacen/             IndexedDB: guardar, autoguardar, copias, Excel
  pantallas/           interfaz (Preact)
  textos/              todos los textos visibles (es.ts)
index.html, vite.config.ts, vitest.ejemplo.config.ts, tsconfig.json   configuración
dist/                  app compilada (se genera, fuera de git)
```

**Material de referencia y archivos fuera de git:**
- **`Entreno en vivo - boceto.html`:** el boceto en una sola página. Está en git.
- **El PDF y los vídeos:** están en la carpeta, pero fuera de git (ver `.gitignore`).
- **`boceto-y-pruebas.zip`, `boceto-v2.zip` y `boceto-dia-y-mes.zip`** (con su carpeta descomprimida, `boceto/boceto-dia-y-mes/`): archivos del usuario, no del proyecto. Están en `.gitignore`.

**`pruebas/`**
- **`ejemplo_v1.json`:** la copia de referencia, del esquema 1. Úsala para el PR, el Resumen y la importación. Las pruebas la migran al cargarla, como la app.
- **`ejemplo_v2.json`**, **`ejemplo_v3.json`**, **`ejemplo_v4.json`**, **`ejemplo_v5.json`** y **`ejemplo_v6.json`:** la misma, ya en los esquemas 2, 3, 4, 5 y 6. Las generan las migraciones; no se editan a mano.
- **`demo_corta.json`:** la prueba corta del usuario: 4 entrenos y 2 semanas. Tiene la única marca enlazada a una serie, el test de sentadilla de 125 kg del 9 dic.
- **`temporada_velocista.json`, `demo_temporada.json` y `demo_saltos_y_lanzamientos.json`:** temporadas inventadas para mirar las pantallas. Fuera de git; las pruebas no la usan.
- **Los `.xlsx`:** se generan con `npm.cmd run excel:ejemplo`.
- **No escribas datos de prueba propios.** Usa estas copias. Si una prueba necesita un caso que no traen, cambia lo mínimo dentro de la prueba y dilo.
- **Si un resultado no coincide** con lo que trae una copia, explica por qué antes de cambiar nada.

**`src/dominio/`** (funciones puras; cada archivo tiene su `.test.ts` al lado)
- **Datos:**
  - `tipos.ts`: los tipos del contrato;
  - `catalogo.ts`: el anexo A (los 121 predefinidos), las familias y de qué ejercicio sale el RM;
  - `catalogoGimnasio.ts`: los 107 de gimnasio, en el orden de la lista, y a qué bloque va cada uno;
  - `ejercicios.ts`: crear un ejercicio: nombres que chocan, valores de partida de cada tipo y el registro que se guarda;
  - `ajustes.ts`: los ajustes iniciales;
  - `validacion.ts`: las reglas de la sección 12.
- **Marcas y cálculos:**
  - `series.ts`: claves de comparación, recorrido de las series de una sesión y la marca de cada serie;
  - `pr.ts`: cálculo y recálculo de los PR, cuál es en gimnasio (real o estimado) y la mejor marca anterior de cada serie;
  - `referencias.ts`: referencia y RM vigentes, momento de una marca, Epley, los tres RM de un test, entre cuáles se elige y el peso planeado;
  - `objetivo.ts`: progreso hacia el objetivo de los ajustes (la tarjeta del Inicio);
  - `resumen.ts`: comparación semanal y columna «anterior»;
  - `ciclos.ts`: los ciclos, deducidos de las semanas;
  - `listaDeMarcas.ts`: las líneas de la lista de Marcas, su marca y lo que ha cambiado;
  - `detalleGimnasio.ts`: de qué RM salen los % de un ejercicio, su tabla y su evolución;
  - `detalle.ts`: los periodos del detalle de una marca, sus filas y con qué se comparan, y el rodaje más largo;
  - `diaADia.ts`: qué ciclo o temporada se mira y los puntos del gráfico, uno por día;
  - `verEntreno.ts`: lo que enseña un entreno guardado y con cuál se compara.
- **Entrenos y semanas:**
  - `sesion.ts`: entreno en curso, añadir ejercicios, terminar, a posteriori, hora por defecto;
  - `gimnasio.ts`: planear y hacer las series de gimnasio, y sus cifras;
  - `carrera.ts`: bloques, objetivos, tiempos, colores, ritmo y resumen de carrera;
  - `intentos.ts`: lo común a los intentos de saltos y lanzamientos (añadir, insertar, comentar, eliminar, el siguiente);
  - `distancias.ts`: lo común a los que se miden por distancia: apuntar, nulos, tests, colores y resumen;
  - `horizontales.ts`, `verticales.ts` y `lanzamientos.ts`: lo propio de cada sección;
  - `marcas.ts`: las tarjetas de Marcas, cambiar de RM desde un momento, guardar o borrar una marca con lo que cambia fuera, y los avisos de un RM;
  - `marcasDeTest.ts`: los tests que crean su marca al guardar, con qué RM y de qué serie;
  - `temporizador.ts`: el descanso entre series;
  - `edicion.ts`: terminar, editar y borrar, y lo que cambia fuera del entreno;
  - `semanas.ts`: tipo sugerido y semana que falta.
- **Copias:**
  - `copia.ts`: exportar, leer, reemplazar, fusionar y completar el catálogo sin nombres repetidos;
  - `migraciones.ts`: subir el esquema de los datos, una función por versión (`migrar_5_a_6` es la última);
  - `excel.ts`: convierte los datos en las filas de cada hoja.
- **Formatos:**
  - `fechas.ts`: fechas locales, lunes de la semana, meses;
  - `formato.ts`: números y unidades con `Intl`.
- **Pruebas:** `ayuda-pruebas.ts` carga `ejemplo_v1.json` y `demo_corta.json`, ya migrados.

**`src/almacen/`**
- **Base de datos:**
  - `bd.ts`: abre IndexedDB con `idb`; almacenes, transacciones y copias automáticas (las 5 últimas);
  - `arranque.ts`: crea o migra los datos al abrir la app.
- **Entrenos:**
  - `autoguardado.ts`: autoguardado del entreno en curso;
  - `entreno.ts`: terminar, guardar una edición, borrar un entreno y guardar o borrar una marca, cada uno en una transacción.
- **Catálogo:** `ejercicios.ts`, guardar un ejercicio nuevo y borrar uno sin usar.
- **Copias y Excel:**
  - `copias.ts`: exportar e importar, y el aviso de 14 días;
  - `exportarExcel.ts`: escribe el `.xlsx`; la librería se carga solo al exportar.
- **Navegador:** `persistencia.ts`, `navigator.storage.persist()`.
- **Pruebas:** `leer-zip.ts` abre el `.xlsx` generado; `ayuda-pruebas.ts`.

**`.github/workflows/publicar.yml`:** comprueba, prueba y publica en GitHub Pages al subir a `main`.

**`src/pantallas/`**
- **General:**
  - `App.tsx`: qué pantalla se ve, los datos en memoria, la copia de trabajo de una edición, el descanso en marcha y el arranque del «atrás»;
  - `atras.ts`: el gesto «atrás» con el historial del navegador, sin interfaz (pruebas en `atras.test.ts`);
  - `version.ts`: la app sin conexión y el aviso de versión nueva (pruebas en `version.test.ts`);
  - `comunes.tsx`: el contexto del «atrás» y las hojas con su entrada, la hoja, el contador − valor +, las cifras de la cabecera, la barra de navegación y el reloj;
  - `seccion.tsx`: lo que comparten las pantallas de sección: la cabecera, el RPE y el final del menú de una serie, y que la serie que toca quede a la vista;
  - `intentos.tsx`: lo que comparten saltos y lanzamientos: la fila de un intento, «+ Intentos» y el menú;
  - `HojaObjetivoMarca.tsx`: el objetivo de un ejercicio de saltos o de lanzamientos;
  - `TecladoCifras.tsx`: el teclado de solo cifras, para tiempos y distancias;
  - `tiempo.ts` y `distancia.ts`: escribir un tiempo o una distancia solo con cifras, sin interfaz;
  - `descanso.tsx`: la barra de descanso, la vibración y la pantalla encendida, para todas las secciones;
  - `estilos.css`.
- **`inicio/`:** `Inicio.tsx`, `calendario.ts` (las filas del calendario) y `deslizar.ts` (si un movimiento del dedo cambia de mes), los dos sin interfaz.
- **`sesion/`:**
  - `Sesion.tsx`: entreno en directo, a posteriori y modo edición;
  - `Tests.tsx`: «Tus tests de hoy», el paso antes de guardar;
  - `tarjetaTest.ts`: qué dice la tarjeta de cada test y qué se puede cambiar, sin interfaz;
  - `logica.ts`: la fecha y la duración de la cabecera, tarjetas de sección, descripción de un PR y la regla de la hoja del título;
  - `edicion.ts`: frases de lo que cambia al guardar o borrar.
- **`gimnasio/`:**
  - `Gimnasio.tsx`: la pantalla, las tarjetas y cada serie;
  - `TecladoNumerico.tsx` y `Hojas.tsx`: el teclado, el menú de la serie, «+ Series» y «¿Quitar…?»;
  - `teclado.ts`: qué hace cada tecla, sin interfaz;
  - `logica.ts`: lo que dice cada serie y qué guarda ✓, sin interfaz.
- **`carrera/`:**
  - `Carrera.tsx`: la pantalla, los bloques y cada serie;
  - `Hojas.tsx` y `campos.tsx`: «Nuevo bloque», «+ Serie», el menú de la serie y los objetivos, y los campos que comparten;
  - `TecladoTiempo.tsx`: el teclado de cifras, con el aviso de lo que no es un tiempo;
  - `logica.ts`: lo que dice cada serie y los objetivos escritos, sin interfaz.
- **`saltos/`** (horizontales):
  - `Saltos.tsx`: la pantalla, los ejercicios y cada intento;
  - `Hojas.tsx`: «+ Intentos» y el menú del intento;
  - `logica.ts`: lo que dice cada intento y el resumen, sin interfaz.
- **`verticales/`** y **`lanzamientos/`:** los mismos tres archivos, cada uno con lo suyo.
- **`entreno/`:** `VerEntreno.tsx`, ver un entreno guardado, y `logica.ts`, lo que dice cada tarjeta, sin interfaz.
- **`graficos/`:** `GraficoSeries.tsx`, las series de un entreno en orden, y `GraficoDias.tsx`, un punto por día; `series.ts` y `dias.ts`, dónde va cada cosa en cada uno, y `lienzo.ts`, lo común a los gráficos, los tres sin interfaz.
- **`marcas/`:**
  - `Marcas.tsx`: la lista;
  - `Detalle.tsx`, `DetalleGimnasio.tsx` y `DetalleDias.tsx` (carrera, saltos y lanzamientos): el detalle de una línea; `dias.ts`, lo que dice el último;
  - `Evolucion.tsx` y `grafico.ts`: el gráfico, y dónde va cada punto, sin interfaz;
  - `acciones.tsx`: abrir, guardar, corregir y borrar una marca desde cualquier detalle;
  - `Marca.tsx`: «Nueva marca» y «Editar marca»;
  - `Hojas.tsx`: la marca de un test, estimar el RM y las confirmaciones;
  - `formulario.ts`: de lo escrito a la marca que se guarda, sin interfaz;
  - `logica.ts`: nombres, orden y frases, sin interfaz.
- **`resumen/`:** `Resumen.tsx`, la pantalla, y `logica.ts`, lo que dice cada cifra, sin interfaz.
- **`ejercicios/`:**
  - `Ejercicios.tsx`: lo que comparten la lista y «Nuevo ejercicio» (lo marcado, el filtro, el formulario) y la hoja «Añadido al entreno»;
  - `Lista.tsx` y `NuevoEjercicio.tsx`: las dos vistas;
  - `Hojas.tsx`: archivar o borrar uno tuyo, y recuperar los archivados;
  - `ElegirEjercicio.tsx`: la hoja para elegir uno («Partir de…» y «% sobre el RM de»);
  - `Buscador.tsx`: el campo de búsqueda;
  - `pesos.tsx`: añadir y quitar pesos de un lanzamiento, también desde Lanzamientos;
  - `logica.ts`: grupos, familias, búsqueda y línea de datos de cada fila, sin interfaz.
- **`datos/`:**
  - `TusDatos.tsx`;
  - `logica.ts`: leer, importar y mensajes de copia;
  - `entregar.ts`: compartir o descargar un archivo.

**`src/textos/`**
- `es.ts`: todos los textos visibles y el idioma de `Intl`.
- `es.test.ts`: comprueba que los parámetros llegan a su sitio en el texto.

---

## 7. Reglas de trabajo

Están en `CLAUDE.md`, que manda sobre este archivo. Las acordadas después en la conversación están en la sección donde se aplican: `npm audit` en la 4, el servidor del puerto 5173 en la 5 y los datos de prueba en la 6.
