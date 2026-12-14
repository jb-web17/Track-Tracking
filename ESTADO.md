# Estado del proyecto

**Actualizado:** 14 de diciembre de 2026 · rama `v1/dominio`.

Este archivo dice dónde está el proyecto sin depender del historial de ninguna conversación. Es un resumen: si choca con `CONTRATO_DATOS.md`, manda el contrato. Se actualiza al terminar cada bloque, en el mismo commit.

**En una frase:** la base de la v1 está hecha y probada (datos, PR, copias, Excel, app instalable, Inicio, Sesión, «Tus datos» y editar, añadir o borrar entrenos), pero **todavía no se pueden apuntar series**. Faltan la lista de ejercicios, las cinco pantallas de sección, Marcas y Resumen.

---

## 1. Qué está hecho

Cada bloque lleva sus commits (hash y nombre) y lo que se puede ver o probar.

### 1.1 Punto de partida y contrato

- `6a4713c` Documentos de partida: CLAUDE.md, contrato de datos y boceto
- `387afee` Añade el boceto de 9 pantallas, la copia de ejemplo v1 y .gitignore (vídeos y PDF fuera del repositorio)
- `608bc16` Contrato: choques al fusionar, clave de referencia de gimnasio y referencia nueva sin efecto en la sesión en curso
- `bbe45d3` Contrato: peso planeado en % sin RM no propone peso (5.1); ejercicio repetido se compara por orden de aparición (9)
- `86b69f4` Contrato: almacenes auxiliares meta y copias_automaticas (solo las tres últimas) y aviso de copia precisado (10); Reemplazar todo con entreno en curso exige aviso y confirmación (11.2)
- `7cac94c` Contrato: editar, añadir a posteriori y borrar entrenos (4.4.1, 4.3, 4.6, 7.5, 10, 14, 16)

**Qué se ve:** nada en la app. Cada cambio del contrato tiene su fila en la sección 17. `version_esquema` sigue en `1`, porque ningún cambio ha tocado la estructura de los datos.

### 1.2 Dominio (funciones puras, sin pantalla)

- `111948a` Proyecto Vite + Preact + TypeScript; dominio: tipos, catálogo predefinido, formatos de pantalla y fechas, con pruebas
- `f92a7cf` Dominio: validación de copias y datos (sección 12) con pruebas sobre ejemplo_v1.json
- `1feef21` Dominio: claves de comparación, referencia vigente (sin efecto en la sesión en curso), Epley, peso planeado, objetivo de carrera y cálculo de PR, con pruebas
- `36bcfb5` Dominio: comparación semanal del Resumen y columna «anterior», con pruebas (60 m −6 cs; sentadilla 105,0 → 110,8)
- `aee9734` Dominio: copia de seguridad (exportar, leer, reemplazar, fusionar con resolución de choques) y migraciones, con pruebas
- `13a6268` Dominio para Inicio y Sesión: semanas de carga, objetivo, entreno en curso y textos; con pruebas

**Qué se prueba:** con `npm.cmd test`. Los resultados cuadran con los archivos de referencia:
- **`ejemplo_v1.json`:** al recalcular salen los mismos 4 PR que trae guardados. El Resumen de la semana 2 frente a la 1 da 60 m −6 cs (742 frente a 748) y sentadilla 105,0 → 110,8.
- **`demo_corta.json`:** salen los mismos 6 PR que trae guardados:
  - 7,42 s en 60 m y 18,10 s en 150 m;
  - el test de sentadilla de 125 kg;
  - 6,40 m en longitud, 1,70 m en altura y 14,02 m en peso.

El Resumen semanal ya está calculado y probado aquí, aunque todavía no tiene pantalla.

### 1.3 Almacén (IndexedDB)

- `1aa9d37` Almacén IndexedDB: arranque con migración y copia automática, terminar entreno con recálculo de PR, autoguardado (máx. 1 s), referencias, copias de seguridad y aviso de 14 días, con pruebas
- `ffd0b1a` guardarBorrador no pisa una sesión ya guardada (comprobación y escritura en la misma transacción); un segundo «Terminar» no vuelve a guardarla; con pruebas
- `06c128c` Almacén: solo se guardan las tres últimas copias automáticas; Reemplazar todo con entreno en curso no escribe nada sin confirmación; con pruebas. *El límite subió de 3 a 5 en `9de94fa`.*
- `a777698` Persistencia: una sola función para pedirla, sin repetir la petición al guardar el primer entreno

**Qué hace:**
- **Al abrir la app por primera vez:** crea los ajustes y los 21 ejercicios predefinidos.
- **Con datos de una versión antigua:** guarda una copia automática y después migra.
- **Autoguardado** del entreno en curso: como mucho 1 s después de cada cambio, y también cuando el móvil oculta la app.
- **Al terminar un entreno:** guarda el entreno y los PR recalculados en una sola transacción.
- **Sin servidor:** pide al navegador que no borre los datos (`navigator.storage.persist()`).

### 1.4 Textos y formatos

- `04e1510` Regla de textos en CLAUDE.md (textos en es.ts, números y fechas con Intl); formato.ts saca la coma decimal, los miles y las unidades de Intl
- `e8a4fc7` Textos: mensajes de validación, importación, migración y guardado pasan a es.ts como funciones con parámetros; las pruebas comparan con es.ts

**Qué se ve:** todo texto visible sale de `src/textos/es.ts`. La coma decimal y los miles salen de `Intl`.

### 1.5 Excel

- `875f538` Excel: conversión pura de los datos a las hojas Series, Sesiones y Referencias (11.3), con textos en es.ts y pruebas sobre ejemplo_v1.json
- `214d998` Excel: escritura del .xlsx con write-excel-file (carga solo al exportar), cabecera fija y filtros, y comando npm run excel:ejemplo; con pruebas que abren el archivo generado
- `3e77e33` Excel: columnas de vallas en la hoja Referencias, con los nombres y unidades de Series (contrato 11.3); con pruebas
- `a4b763f` Excel en una hoja por tema: Sesiones, una por sección y Marcas (antes Referencias); con pruebas
- `6a26842` Pruebas: copia corta demo_corta.json (4 sesiones, 2 semanas) para revisar el Excel

**Cómo verlo:** en la app, «Tus datos» → «Exportar a Excel». Desde la terminal, `npm.cmd run excel:ejemplo` genera `pruebas/ejemplo_v1.xlsx` y `pruebas/demo_corta.xlsx`.

**Qué debe salir:**
- 7 hojas: Sesiones, Gimnasio, Carrera, Saltos horizontales, Saltos verticales, Lanzamientos y Marcas.
- Primera fila fija y con filtros.
- Fechas como fechas reales y números con coma decimal.
- Sombreado alterno por sesión.

La librería `write-excel-file` solo se descarga al pulsar exportar.

### 1.6 App instalable, Inicio y Sesión

- `8ca9c85` App instalable y sin conexión (vite-plugin-pwa, index.html, iconos); pantallas Inicio y Sesión con autoguardado
- `3e90273` CLAUDE.md: comandos para probar la versión compilada y regenerar los iconos
- `2b50fe6` Inicio: la semana deja de parecer un tipo de sesión; entrenos por día en el calendario; con pruebas
- `a2e382f` Inicio: el botón principal sube arriba y sustituye al titular; Sesión sin etiqueta de semana
- `f2997b5` Inicio: flechas para cambiar de mes y días de los meses vecinos elegibles
- `cd68ca3` Aviso de copia en Inicio: dice si la copia se canceló o falló

**Inicio, de arriba abajo:**
- **Cabecera:** la fecha y el botón «Tus datos».
- **Botón grande:** «Iniciar entreno», o «Continuar entreno» si hay uno a medias.
- **Aviso ámbar de semana nueva:** sugiere el tipo de la semana y la crea.
- **Aviso de copia de 14 días:**
  - «Guardar copia» o «Ahora no»; «Ahora no» lo oculta hasta mañana.
  - Si la copia se cancela o falla, lo dice.
- **Calendario:**
  - flechas ‹ › para cambiar de mes;
  - los días de los meses vecinos también se pueden elegir;
  - un punto por entreno (hasta 3, y «+» si hay más);
  - la etiqueta «Semana · Carga N», que se toca para cambiar el tipo;
  - el contador «Esta semana: N entrenos».
- **Lista del día elegido:** cada entreno con su título y su hora. Un entreno en curso sale marcado «En curso» y se continúa tocándolo.
- **Tarjeta del objetivo** (por ejemplo, 100 m).
- **Barra inferior:** Inicio, Marcas y Resumen. Marcas y Resumen dicen «En construcción».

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

- `9de94fa` «Tus datos»: copia de seguridad, importar, Excel y copias automáticas; con pruebas
- `7b467ae` «Tus datos»: si leer o importar el archivo falla, lo dice y deja elegir otro

**Qué se ve:**
- **Guardar copia (.json):** usa el menú de compartir del móvil o, si no lo hay, la descarga. Si cancelas el menú, no cuenta como copia hecha.
- **Importar:**
  - Valida el archivo antes de tocar nada. Si tiene errores, enseña los cinco primeros.
  - Si es válido, lo resume y ofrece «Fusionar» o «Reemplazar todo».
  - «Reemplazar todo» pide confirmación siempre, en una hoja roja, y avisa si hay un entreno en curso.
- **Copias automáticas:**
  - Se guardan antes de importar, tanto al fusionar como al reemplazar.
  - Se quedan las 5 últimas y cada una se puede descargar.
- **Exportar a Excel:** está en la misma pantalla.
- **Si falla la lectura o la importación:** sale un mensaje en rojo y el botón «Elegir otro archivo».

### 1.8 Editar, añadir a posteriori y borrar entrenos (contrato 4.4.1)

- `083350f` Referencias: el momento de una marca que viene de una serie es el inicio de su sesión (4.6)
- `451bc4f` Dominio: editar, añadir a posteriori y borrar entrenos (4.4.1), con pruebas
- `1590c98` Almacén: guardar una edición, borrar un entreno y terminar uno añadido a posteriori
- `2ccc9a5` Pantallas: editar, añadir a posteriori y borrar entrenos (4.4.1)

**Qué se ve:**
- **Editar:** al tocar un entreno guardado de la lista del día, se abre en modo edición.
  - Trabaja sobre una copia que no se autoguarda, y aparece «● Cambios sin guardar».
  - En el panel se cambian el título y el día de test.
  - El botón del pie («Guardar cambios») **todavía no guarda**: abre la vista de terminar, como «Terminar entreno» en un entreno en directo. Ahí están la fecha, la hora, la duración, el comentario, el RPE, «Descartar cambios» y «Borrar entreno».
  - El «Guardar cambios» de esa vista es el que guarda. Antes de escribir, enseña lo que cambia fuera del entreno: marcas, PR de otros entrenos y entrenos posteriores.
  - Si sales con cambios sin guardar, la app pregunta.
- **Añadir a posteriori:** «+ Añadir entreno este día» (hoy o antes, nunca en el futuro).
  - Pide la hora; por defecto, las 18:00.
  - No lleva cronómetro; la duración se escribe al terminar.
  - Si la semana no existe, se crea sola con el tipo sugerido.
- **Con un entreno en curso:** al añadir otro, la app ofrece ir al que está en curso o descartarlo.

**Límite:** las series todavía no se editan en pantalla, porque faltan las pantallas de sección. El dominio ya sabe hacerlo: el caso de corregir un test de sentadilla de 125 a 120 kg tiene pruebas automáticas.

---

## 2. Qué falta de la v1 (orden propuesto)

1. **Gesto «atrás» de Android** (primer bloque, decidido el 14 dic). Con `history.pushState`/`popstate`: que vuelva a la pantalla anterior y que en modo edición pida confirmación, con pruebas de la lógica. Propuesta enviada el 14 dic; falta el visto bueno antes de construirlo.
2. **Lista de ejercicios y crear ejercicio** (`boceto/Ejercicio.dc.html`).
   - Es la puerta de todas las secciones. Hoy «+ Añadir ejercicio» dice «En construcción», y las cinco opciones de «¿Con qué empiezas?» abren la misma sesión vacía.
   - Crear ejercicio se hace como en el boceto (decisión 12).
3. **Gimnasio** (`Gimnasio.dc.html`), junto con el **temporizador de descanso común** de la sesión.
   - El temporizador aún no existe. Según el contrato (4.4), es de la sesión, no de cada pantalla.
   - Va primero porque es la sección que más lógica ya hecha usa: peso planeado por %, test que crea una marca y Epley.
4. **Pantalla mínima de Marcas:** lista por sección y alta a mano de marcas previas.
   - No está en el boceto. **Hay que enseñar una propuesta antes de construirla** (contrato, sección 16).
   - La adelanto respecto a lo que propuse el 13 dic: sin ella no hay forma de escribir tu RM, y los pesos por % de Gimnasio salen «—» hasta que hagas un test.
5. **Carrera** (`Carrera.dc.html`): bloques, recuperaciones, vallas y objetivo por intensidad.
6. **Saltos horizontales** (`Saltos.dc.html`).
7. **Lanzamientos** (`Lanzamientos.dc.html`): sus intentos se parecen a los de saltos horizontales (distancia y nulo) y añaden peso y gesto, así que aprovecha mucho de la pantalla anterior.
8. **Saltos verticales** (`Vertical.dc.html`): es la sección más distinta (alturas; salvado, fallo o pasado; fin tras 3 fallos; pértiga y agarre).
9. **Resumen semanal** (`Resumen.dc.html`).
   - El cálculo ya está hecho y probado; falta la pantalla.
   - Antes hay que decidir la 13 (las flechas de las filas).
   - El boceto compara carrera solo por distancia y gimnasio solo por kg. Manda el contrato (sección 9).

**Al cerrar la v1:**
- **Aviso de «versión nueva» en Inicio** (pedido el 14 dic). Hoy una versión nueva solo se aplica cuando se cierran todas las ventanas de la app, y nada lo dice. El aviso aparece solo en Inicio y sin entreno en curso, para no recargar nunca en mitad de un entreno.
- Probar en un móvil real. Hace falta decidir antes la publicación (decisión 15).
- Revisar el Excel con datos reales. Quedó aplazado el 13 dic.

**Con cada sección terminada,** el modo edición podrá cambiar también sus series.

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
9. **Frase de entrenos posteriores:** hay una por cada marca que cambia. Con una de gimnasio dice «1 entreno posterior calculará sus pesos con 125 kg.»; con una de carrera, «2 entrenos posteriores calcularán sus objetivos con 7,42 s.». Solo cuenta los entrenos de gimnasio y carrera cuyo valor vigente cambia, porque son los únicos que calculan con referencias.
10. **Actualizar la app instalada:** una versión nueva espera a que se cierren todas las ventanas de la app, para no recargar nunca en mitad de un entreno. Todavía no hay aviso; está pendiente para el cierre de la v1 (sección 2).
11. **Generador `excel:ejemplo`:** crea un `.xlsx` por cada `.json` de `pruebas/`. Antes, cada copia se valida y se migra como en la app.
12. **Textos que siguen en el código, fuera de `es.ts`:**
    - los nombres del catálogo predefinido, porque son datos editables;
    - dos avisos internos que solo saltan si el código tiene un error.

---

## 4. Cosas abiertas o dudosas

### Fallos y límites conocidos

- **Gesto «atrás» de Android.**
  - La app no usa el historial del navegador, así que el gesto no vuelve a la pantalla anterior: sale de la app.
  - En modo edición eso tiraría los cambios sin preguntar, porque la confirmación solo salta con la flecha ‹ de la app.
  - Lo deduzco del código; no lo he probado en un móvil. Es el primer bloque pendiente (sección 2).
- **Un botón que se llama igual que otro.** En modo edición, el botón del pie dice «Guardar cambios», pero no guarda: abre la vista con la fecha, la hora y «Borrar entreno». El que guarda es el segundo «Guardar cambios». Lo he propuesto cambiar a «Terminar edición», igual que «Terminar entreno» en directo; falta el visto bueno.
- **Pantallas sin hacer:** las series no se pueden apuntar ni editar. «+ Añadir ejercicio», las secciones, Marcas y Resumen dicen «En construcción».
- **Último cambio:** si cierras la app en el mismo segundo en que escribes, ese cambio puede perderse. Es el margen de 1 s que permite el contrato. Lo vi al recargar justo después de escribir.
- **Edición sin autoguardado:** si Android cierra la pestaña mientras editas, se pierden los cambios. Lo guardado antes queda intacto. Es lo que pide el contrato.
- **Entrenos que reaparecen:** fusionar con una copia antigua hace reaparecer los entrenos borrados después (contrato 11.2).
- **Excel, hoja Marcas:** `Valor` usa dos decimales para todo («120,00» kg, frente a «90,0» en Gimnasio). Aplazado hasta tener datos reales.
- **Avisos de seguridad de npm** (último recuento, 13 dic):
  - 4 moderados que llegan con `write-excel-file` a través de `archiver-node`. Esa parte solo se usa en Node, no en el móvil.
  - 3 en las herramientas de compilación.
  - **No ejecutes `npm audit fix --force`:** bajaría la librería a una versión antigua.
- **El código solo está en este ordenador:**
  - la rama `v1/dominio` no tiene repositorio remoto;
  - `main` sigue en el primer commit.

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
- **Una marca no se borra con su serie:** si borras la serie, le quitas el test o borras el entreno, la marca queda como marca a mano y la app lo avisa.
- **Pesos y marcas:**
  - un peso planeado en % sin RM vigente no propone peso («—»);
  - una marca creada durante un entreno no cambia ese entreno.
- **Ejercicio repetido en una sesión:** se compara por orden de aparición.
- **Fusión:**
  - gana el `actualizado_en` más reciente; con empate, el que ya estaba en el dispositivo;
  - con dos borradores, se queda el más reciente.

### Decisiones aplazadas (contrato, sección 16)

- **11. Títulos casi iguales:** la app ya avisa con la normalización del boceto (minúsculas, sin acentos ni signos). Falta decidir cuánto parecido basta.
- **12. Crear ejercicio:** se construye como en el boceto, junto con la lista de ejercicios.
- **13. Filas del Resumen:** el detalle de cada fila llega en v1.1. La idea es ocultar las flechas hasta entonces. Hay que decidirlo antes de hacer la pantalla.
- **14. Pila técnica:** cerrada. Aprobada el 12 dic; el contrato lo recoge desde el 14 dic.
- **15. Publicación:** sin decidir. Sin HTTPS la app no se instala en el móvil. La idea es GitHub Pages, que es gratis.
- **Pendientes de diseño:**
  - la pantalla mínima de Marcas: hay que proponerla antes de construirla;
  - el boceto del Resumen, que compara de otra manera que el contrato.

### Sin comprobar

- **En un móvil real:** la instalación, el menú de compartir (en el ordenador solo lo he simulado), `navigator.storage.persist()` y el gesto atrás.
- **Excel:** solo lo he abierto con LibreOffice, no con Excel ni con Google Sheets. En Sheets, la coma decimal depende de la configuración regional.
- **Actualización de la app instalada** a una versión nueva.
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
| `npm.cmd test` | `Test Files  25 passed (25)` y `Tests  268 passed (268)`, en unos 5 s. |
| `npm.cmd run test:vigilar` | Repite las pruebas cada vez que guardas un archivo. |
| `npm.cmd run tipos` | Solo la línea `tsc --noEmit`, sin errores. |
| `npm.cmd run excel:ejemplo` | Genera `pruebas/ejemplo_v1.xlsx` y `pruebas/demo_corta.xlsx`, que quedan fuera de git. |
| `npm.cmd run build` | Termina con `PWA v2.0.0 … precache 15 entries … files generated` y deja la app en `dist/`. |
| `npm.cmd run preview` | Sirve `dist/` en http://localhost:4173. Es la versión que funciona sin conexión. |
| `node scripts/iconos.mjs` | Regenera los iconos. Solo hace falta si cambia el dibujo. |

**Estado a 14 dic 2026:**
- 268 pruebas en 25 archivos, y **pasan todas**: dominio 166, almacén 57, pantallas 40 y textos 5.
- Los tipos compilan sin errores y `npm.cmd run build` funciona.

**Prueba a mano con datos (unos 5 minutos).** Importar con «Fusionar» mezcla la copia con lo que tengas. Si no quieres mezclar, usa una ventana privada.

1. **Importar:** «Tus datos» → «Elegir archivo» → `pruebas/demo_corta.json` → «Fusionar». En un dispositivo vacío sale «4 entrenos nuevos, 2 semanas nuevas, 4 marcas nuevas, 1 ciclo nuevo».
2. **Editar y mover un entreno:**
   - En Inicio, toca el 9 dic → «Fuerza + saltos». Se abre «Editar entreno».
   - Pulsa «Guardar cambios» en el pie. **Todavía no guarda:** abre la vista donde están la fecha y la hora (ver sección 4, «Un botón que se llama igual que otro»).
   - Cambia la fecha al 1 dic y pulsa el «Guardar cambios» de esa vista.
   - Sale la hoja «Esto cambia otros datos» con dos frases: «Tu marca de sentadilla (125 kg) pasa al 1 dic.» y «1 entreno posterior calculará sus pesos con 125 kg.»
   - Confirma con su botón «Guardar cambios»: sale «Cambios guardados».
3. **Borrar un entreno:**
   - Toca el 30 nov → «Velocidad» y pulsa «Guardar cambios» en el pie. Tampoco guarda: abre la misma vista, que es donde está el enlace rojo «Borrar entreno».
   - Pulsa «Borrar entreno». La hoja roja debe decir: «Deja de ser PR: Series y rodajes del 7 dic (18,10 s · 150 m · con clavos).»
   - Confirma con «Borrar entreno»: sale «Entreno borrado».
4. **Añadir a posteriori:**
   - Con ‹, ve a noviembre y toca el 25 → «+ Añadir entreno este día».
   - Deja la hora de las 18:00 y pulsa «Añadir entreno». Se abre el entreno sin cronómetro.
   - Pulsa «Terminar entreno», pon un título y una duración, y pulsa «Guardar entreno».
   - Debe salir: «La semana del 23 nov se ha creado como Carga 1…».

**Para Claude:**
- El usuario suele tener su propio servidor en el puerto 5173: no lo pares.
- Para probar, arranca otro en un puerto libre, por ejemplo con `npx.cmd vite --port 5180 --strictPort`, y para solo el tuyo.
- `.claude/launch.json` define dos arranques para el navegador de la app: `app-dev` (5173) y `app-compilada` (4173).

---

## 6. Mapa de carpetas

```
CLAUDE.md              instrucciones para trabajar en el proyecto
CONTRATO_DATOS.md      modelo de datos y reglas: manda sobre todo lo demás
ESTADO.md              este archivo
boceto/                las 9 pantallas de referencia (.dc.html, 390 × 844); no se ejecutan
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
- **`boceto-y-pruebas.zip`:** archivo del usuario, no del proyecto. Está en `.gitignore`.

**`pruebas/`**
- **`ejemplo_v1.json`:** la copia de referencia. Úsala para el PR, el Resumen y la importación.
- **`demo_corta.json`:** la prueba corta del usuario: 4 entrenos y 2 semanas. Tiene la única marca enlazada a una serie, el test de sentadilla de 125 kg del 9 dic.
- **Los `.xlsx`:** se generan con `npm.cmd run excel:ejemplo`.
- **No escribas datos de prueba propios.** Usa estas copias. Si una prueba necesita un caso que no traen, cambia lo mínimo dentro de la prueba y dilo.
- **Si un resultado no coincide** con lo que trae una copia, explica por qué antes de cambiar nada.

**`src/dominio/`** (funciones puras; cada archivo tiene su `.test.ts` al lado)
- **Datos:**
  - `tipos.ts`: los tipos del contrato;
  - `catalogo.ts`: el anexo A, los 21 ejercicios predefinidos;
  - `ajustes.ts`: los ajustes iniciales;
  - `validacion.ts`: las reglas de la sección 12.
- **Marcas y cálculos:**
  - `series.ts`: claves de comparación, recorrido de las series de una sesión y la marca de cada serie;
  - `pr.ts`: cálculo y recálculo de los PR;
  - `referencias.ts`: referencia vigente, momento de una marca, Epley, peso planeado y objetivo de una serie de carrera;
  - `objetivo.ts`: progreso hacia el objetivo de los ajustes (la tarjeta del Inicio);
  - `resumen.ts`: comparación semanal y columna «anterior».
- **Entrenos y semanas:**
  - `sesion.ts`: entreno en curso, terminar, a posteriori, hora por defecto;
  - `edicion.ts`: editar y borrar, y lo que cambia fuera del entreno;
  - `semanas.ts`: tipo sugerido y semana que falta.
- **Copias:**
  - `copia.ts`: exportar, leer, reemplazar y fusionar;
  - `migraciones.ts`: subir el esquema de los datos;
  - `excel.ts`: convierte los datos en las filas de cada hoja.
- **Formatos:**
  - `fechas.ts`: fechas locales, lunes de la semana, meses;
  - `formato.ts`: números y unidades con `Intl`.
- **Pruebas:** `ayuda-pruebas.ts` carga `ejemplo_v1.json` y `demo_corta.json`.

**`src/almacen/`**
- **Base de datos:**
  - `bd.ts`: abre IndexedDB con `idb`; almacenes, transacciones y copias automáticas (las 5 últimas);
  - `arranque.ts`: crea o migra los datos al abrir la app.
- **Entrenos:**
  - `autoguardado.ts`: autoguardado del entreno en curso;
  - `entreno.ts`: terminar, guardar una edición, borrar un entreno y guardar o borrar una marca, cada uno en una transacción.
- **Copias y Excel:**
  - `copias.ts`: exportar e importar, y el aviso de 14 días;
  - `exportarExcel.ts`: escribe el `.xlsx`; la librería se carga solo al exportar.
- **Navegador:** `persistencia.ts`, `navigator.storage.persist()`.
- **Pruebas:** `leer-zip.ts` abre el `.xlsx` generado; `ayuda-pruebas.ts`.

**`src/pantallas/`**
- **General:**
  - `App.tsx`: qué pantalla se ve, los datos en memoria y la copia de trabajo de una edición;
  - `comunes.tsx`: barra de navegación, reloj y pantalla «En construcción»;
  - `estilos.css`.
- **`inicio/`:** `Inicio.tsx` y `calendario.ts` (las filas del calendario, sin interfaz).
- **`sesion/`:**
  - `Sesion.tsx`: entreno en directo, a posteriori y modo edición;
  - `logica.ts`: tarjetas de sección y descripción de un PR;
  - `edicion.ts`: frases de lo que cambia al guardar o borrar.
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
