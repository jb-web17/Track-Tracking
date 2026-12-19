# Propuesta · Lista de ejercicios, crear ejercicio y Gimnasio

**Estado:** aprobada y en construcción (19 dic 2026). Ya lleva tus respuestas y los cambios del esquema 2. Lo decidido está en el contrato; este archivo se borra en el commit que termine el bloque.

**Fuentes:**
- `boceto/Ejercicio.dc.html` y `boceto/Gimnasio.dc.html`;
- el contrato: 4.2, 4.4, 4.5, 4.6, 5.1, 6, 7, 9 y anexo A.

Donde el boceto y el contrato chocan, manda el contrato.

**Se construye en dos partes,** cada una con su commit:
1. **Lista de ejercicios y crear ejercicio.** Ya sirve para todas las secciones. **Hecha** (19 dic; `ESTADO.md`, apartado 1.12).
2. **Gimnasio, el temporizador de descanso común y guardar los tests al terminar.**

Cada parte lleva sus pruebas, `ESTADO.md` al día y `git push origin v1/dominio`. `main` no se toca.

---

## 1. Pantallas y cómo se llega a ellas

```
Inicio ─ «Iniciar entreno» ─ «Gimnasio» ──► Sesión ──► Lista (filtro Gimnasio)
Sesión ─ «+ Añadir ejercicio» ──────────────────────► Lista (Todos)
Sesión ─ tarjeta «Gimnasio» ──► Gimnasio ─ «+ Añadir ejercicio» ──► Lista (filtro Gimnasio)
Lista ─ «+ Crear ejercicio nuevo» o «+ Crear «texto»» ──► Nuevo ejercicio
```

Las demás opciones de «¿Con qué empiezas?» (Carrera, Saltos, Lanzamientos y Libre) siguen abriendo la Sesión, como hoy, hasta que existan sus pantallas.

### 1.1 Lista de ejercicios («Añadir ejercicio»)

- **Cabecera:** ‹, «Añadir ejercicio» y «Marca uno o varios y añádelos al entreno.».
- **Buscador:** sin contar mayúsculas ni acentos.
- **Filtros:** Todos, Gimnasio, Carrera, Saltos horizontales, Saltos verticales y Lanzamientos. Sin filtros de tren superior o inferior.
- **Grupos** en ese orden, con su número («GIMNASIO · 7»).
- **Gimnasio, por familias desplegables:** el principal y, debajo, sus variantes.
  - Cerrada, enseña el principal y cuántas variantes tiene. Si alguna está marcada, lo dice.
  - Al buscar, salen las variantes que coinciden aunque su familia esté cerrada.
- **Cada fila** lleva un círculo para marcarla, el nombre y una línea de datos:
  - gimnasio: «Principal · peso libre», y «% de…» si el RM sale de otro ejercicio («Principal · peso libre · % de Sentadilla a 90°»);
  - carrera: «Bloques por distancia, tiempos y recuperaciones»;
  - saltos: tipo y apoyos («Salto con carrera · 12 apoyos»);
  - lanzamientos: «Pesos: 4 kg · 5 kg · 6 kg · 7,26 kg».
- **Etiqueta de la fila:** «En la sesión» si ya está en este entreno, o «Tuyo» si lo creaste tú. La primera avisa, pero deja añadirlo otra vez.
- **Solo se pueden marcar los de gimnasio,** de momento. Los demás salen en la lista, sin círculo, con una frase que lo explica.
- **Archivados:** no salen (4.2). De momento no hay ninguno, porque aún no se puede archivar.
- **Sin resultados:** «No hay ningún ejercicio que se llame «X»» y el botón «+ Crear «X»», que abre el formulario con ese nombre.
- **Abajo:**
  - «+ Crear ejercicio nuevo»;
  - el botón principal, «Añadir 2 ejercicios al entreno». Sin ninguno marcado, sale en gris y dice «Marca uno o más ejercicios».
- **Al añadir:** hoja «✓ Añadido al entreno», con cada ejercicio y su sección, y dos botones: «Volver a la sesión» y «Seguir añadiendo».

### 1.2 Nuevo ejercicio

Es otra vista de la misma pantalla, como en el boceto.

1. **«Partir de un ejercicio existente (variantes)»:**
   - abre una hoja con el catálogo, sin «Series y rodajes»;
   - copia el tipo y los ajustes, también «% sobre el RM de»; tú pones el nombre de la variante;
   - la variante cuelga del principal de la familia, aunque partas de otra variante.
2. **Nombre**, con los avisos del boceto:
   - **Igual** (rojo, no deja crear): el mismo nombre sin contar mayúsculas, acentos ni signos. También cuentan las mismas palabras en otro orden, sin contar «de», «con», «salto»… Ejemplo: «longitud» choca con «Salto de longitud».
   - **Parecido** (ámbar): todas las palabras del nombre más corto están en el otro. Ejemplo: «Press banca inclinado» y «Press banca». Botones «Usar «Press banca»» y «Es otro, crear».
3. **Tipo**, en cuatro grupos: Gimnasio, Saltos horizontales, Saltos verticales y Lanzamientos. Carrera no sale, porque solo hay un ejercicio de carrera (4.2).
4. **Ajustes según el tipo:**
   - **Gimnasio:** rol, modalidad y «% sobre el RM de».
     - El rol pone el descanso: Principal 3:00, Complementario 2:00, Transición 2:00.
     - «% sobre el RM de» es una lista de ejercicios de gimnasio, con «Él mismo» marcado de partida. En transición no sale.
   - **Saltos con carrera, multisaltos y verticales:** apoyos por defecto (en multisaltos, el número de saltos).
   - **Lanzamientos:**
     - pesos del artefacto: atajos (Peso, Disco, Martillo, Jabalina y Balón), «Otro peso» en kg y ✕ para quitar uno;
     - el peso de partida;
     - el gesto.
   - **Todos:** descanso por defecto, de 0:15 a 10:00, en pasos de 15 s.
5. **«Crear y marcar para la sesión»:**
   - Sale en gris mientras falte algo, con una pista de qué falta.
   - Al pulsarlo, guarda el ejercicio en el catálogo.
   - Vuelve a la lista con el ejercicio marcado y enseña un aviso verde.

### 1.3 Gimnasio

- **Cabecera:**
  - ‹ y «Gimnasio»;
  - la fecha y el chip «Día de test»: «Viernes, 4 dic · Día de test». El chip cambia `es_dia_test` de todo el entreno, igual que en Sesión;
  - la etiqueta de la semana («Carga 2»).
- **Cifras:**
  - **duración:** en directo; «—» en un entreno añadido a posteriori; en modo edición, la duración guardada;
  - **volumen** en kg;
  - **series:** hechas / total.
- **Una tarjeta por ejercicio:**
  - nombre, rol y ✕ para quitarlo;
  - una línea con:
    - la modalidad («peso libre»);
    - el RM vigente («RM 120 kg») o, si sale de otro ejercicio, «RM de Sentadilla a 90° · 120 kg»;
    - el descanso («⏱ 3:00»). Al tocarlo pasa a 1:00, 1:30, 2:00, 2:30, 3:00, 4:00 o 5:00, y solo cambia este entreno;
  - las columnas: SERIE, semana anterior («CARGA 1»), KG, REPS y ✓;
  - **cada serie:** su número (abre el menú de la serie), lo que hiciste la semana anterior («5 × 90»), kg, reps y ✓;
  - **debajo de cada serie:**
    - pendiente: el plan («plan 5 × 95 kg · 80 %»);
    - hecha: la diferencia con el plan («−1 rep · RPE 9»);
    - en las dos, «✎ Editar plan»;
  - **color de una serie hecha:** verde si cumple el plan y ámbar si no, sin rojo, como el Resumen (contrato 9.6). Cumplirlo es llegar al volumen planeado (reps × kg);
  - **pie:** «+ Series» y «Vol. 2.325 kg · 78 % medio del RM».
- **Teclado propio** al tocar kg o reps:
  - números y ⌫, y la coma solo en kg;
  - + y −: 2,5 kg o 1 rep;
  - ▾ para cerrarlo;
  - «→» pasa de kg a reps, y «✓» confirma la serie y salta a la siguiente pendiente;
  - encima, dos líneas: «Sentadilla · Serie 3 · Peso (kg)» y «Carga 1, misma serie: 5 × 90 kg».
- **✓ sin abrir el teclado:**
  - en una serie pendiente, la confirma con el plan;
  - en una serie hecha, la devuelve a pendiente con sus números, para corregirlos.
- **Menú de la serie** (se abre tocando el número):
  - el plan de esta serie: reps; % del RM o kg (el % solo si hay RM); «También a las siguientes pendientes»;
  - RPE, de 1 a 10;
  - «Marcar como test», solo en día de test y con la serie ya hecha;
  - «+ Insertar serie debajo»;
  - «No realizada», «Dejar pendiente» y «Eliminar serie»;
  - «Listo».
- **Ejercicio recién añadido:** entra vacío y se abre sola la hoja «+ Series». Si añades varios a la vez, al poner las series de uno pasa al siguiente; si cierras la hoja, no insiste.
- **«+ Series»:** abre la hoja «Series de Sentadilla».
  - Eliges el número de series, las reps y el % o los kg.
  - Una vista previa lo resume: «3 × 5 rep al 80 % de 120 kg → 95 kg».
  - Valores de partida:
    - si el ejercicio ya tiene series, los de la última;
    - si no tiene, 3 × 5 al 80 % con RM, o 3 × 8 con 20 kg sin RM;
    - en transición, 3 × 5 sin peso.
- **«Tests de hoy»**, solo en día de test:
  - cada serie marcada como test, con su marca real y la estimada;
  - ejemplo: «5 × 95 kg · 1RM est. 110,75 kg».
- **Abajo:** «+ Añadir ejercicio» y «Terminar entreno» («Terminar edición» en modo edición).

### 1.4 Temporizador de descanso común

- Arranca al confirmar una serie, con el descanso de su ejercicio.
- Es una barra encima de los botones de abajo:
  - el progreso y «Descanso 2:41»;
  - los botones −15, +15 y «Omitir»;
  - al llegar a 0, dice «¡Descanso terminado!», el móvil vibra (si lo permite y la app está en pantalla) y el botón pasa a «Cerrar».
- **Pantalla encendida:** una opción de cada entreno, apagada de partida. Como el temporizador, no se guarda.
- **Es de la sesión** (contrato 4.4):
  - sigue contando si vas de Gimnasio a Sesión y vuelves, y se ve en las dos pantallas;
  - las demás secciones lo usarán igual.
- **No se guarda:** si la app se cierra, se pierde.
- **Cuenta con la hora de fin**, en vez de restar segundos. Así, si bloqueas el móvil un minuto, al volver marca bien.
- **No sale** en un entreno añadido a posteriori ni en modo edición, porque no son en directo.

### 1.5 Guardar los tests al terminar (hoja nueva en Sesión)

Hoy un test de gimnasio no crea su marca. El contrato (4.6) pide proponerla al terminar:

- Al pulsar «Terminar entreno» («Guardar cambios» en edición), si hay series de test hechas, sale una hoja: «Guardar tus tests en Marcas».
- Cada test tiene una línea:

  ```
  Sentadilla · 5 × 95 kg
  [ Real 95 kg ]  [ Estimada 110,75 kg ]   No guardar
  ```

- De partida sale marcada la estimada (Epley).
- Con 1 repetición no hay que elegir entre las dos: la marca son los kg.
- La marca se escribe con el entreno, en la misma transacción que los PR.

---

## 2. Qué lee y qué escribe (con los nombres del contrato)

### 2.1 Lista y Nuevo ejercicio

**Lee** el catálogo (`ejercicios`) y el entreno abierto (el borrador o la copia de edición).

**Escribe:**
- **Un `Ejercicio` nuevo** en el catálogo, en cuanto lo creas. Se queda en tu lista aunque luego descartes el entreno.
- En el entreno, un **`EjercicioEnSesion`** por cada ejercicio añadido:
  - con `ejercicio_id`, `nombre` (copia), `descanso_s` (el del catálogo), `rm_de_id` ya resuelto y `series: []`;
  - va a la sección de su tipo; si esa sección no existe, se crea al final (4.4: el orden es el de añadir).

| Boceto (`Ejercicio.dc.html`) | Contrato |
|---|---|
| `name` | `nombre` |
| `type`: `gym`, `run`, `carrera`, `sin`, `multi`, `altura`, `pertiga`, `lanzamiento` | `tipo`: `gym`, `carrera`, `salto_carrera`, `salto_sin_carrera`, `multisaltos`, `salto_altura`, `pertiga`, `lanzamiento` |
| `rol`: «Principal», «Complementario», «Transición» | `rol`: `principal`, `complementario`, `transicion` |
| `modal` | `modalidad` (`peso_libre`, `maquina`, `calistenia`) |
| `patron`, `zona` | No existen desde el esquema 2 |
| `rest` | `descanso_s` |
| `ap` | `apoyos_defecto` (`0` en salto sin carrera) |
| `ws`, `w`, `g` (`'c'`/`'p'`) | `pesos_g`, `peso_defecto_g`, `gesto_defecto` (`completo`/`parado`) |
| `dupOf` (un nombre) | `base_id` (el `id` del principal de la familia) |
| `mine` | `predefinido: false` |
| `inSes` (nombres) | los `ejercicio_id` que ya están en el entreno |
| — | `id` (`crypto.randomUUID()`), `archivado: false`, `creado_en`, `actualizado_en` |
| — (no está en el boceto) | `rm_de_id` (gimnasio) |
| — (no está en el boceto) | `altura_inicial_cm` y `paso_cm` (verticales), `paso_g` (lanzamientos): valores de partida, sin preguntar (contrato 4.2) |

### 2.2 Gimnasio

**Lee:**
- de la sesión: `fecha`, `inicio_ms`, `es_dia_test` y la sección `gym`;
- del catálogo: `rol` y `modalidad` de cada ejercicio;
- las `referencias` de gimnasio del ejercicio de `rm_de_id`, para el RM vigente en la fecha de la sesión (4.6);
- las semanas y las sesiones guardadas, para la etiqueta de la semana y la columna «anterior» (9).

**Escribe** en el borrador, que se autoguarda, o en la copia de edición:

| Boceto (`Gimnasio.dc.html`) | Contrato |
|---|---|
| `testDay` | `es_dia_test` |
| `exs[].rest` | `EjercicioEnSesion.descanso_s` |
| `p`, `m`, `v` | `reps_plan`, `modo_plan` (`pct`/`kg`), `valor_plan` |
| `reps`, `kg`, `rpe` | `reps`, `kg`, `rpe` |
| `e`: `pend`, `hecha`, `no` | `estado`: `pendiente`, `hecha`, `no_realizada` |
| `test` | `es_test` |
| — | el `id` de cada serie, `nota: null` (Gimnasio no la pide) y `pr: false` (se calcula al guardar) |
| en transición: `m: 'kg'`, `v: 0` | `modo_plan: "kg"`, `valor_plan: 0`, `kg: null` |

**No se guarda** lo que es estado de pantalla:
- `dReps` y `dKg`: lo que escribes antes de confirmar;
- `kpa`: el teclado;
- `rest`: el temporizador;
- `sel`: la serie del menú;
- `ap` y `addTo`: la hoja de añadir series;
- `applyNext`: «También a las siguientes».

**Se calcula, sin guardarlo:**
- el `pr` del boceto, que es el RM vigente;
- `prev`: la columna «anterior»;
- `weekPrev`: el tipo de la semana anterior;
- el volumen, el % medio y los colores.

**Al terminar** escribe, además, una `Referencia` por cada test que guardes:

| Campo | Valor |
|---|---|
| `seccion` | `"gym"` |
| `clave` | el `ejercicio_id` (el PR es de cada ejercicio, aunque use el RM de otro) |
| `valor` | los kg reales, o Epley redondeado a 0,25 |
| `metodo` | `real` o `epley` |
| `reps_test` | las reps de la serie |
| `serie_id` | el `id` de la serie |
| `origen` | `"test"` |
| `fecha` | la de la sesión |
| `nota` | `null` |

Los campos son los del esquema 2, que ya está hecho.

---

## 3. Piezas que servirán también para Carrera, Saltos y Lanzamientos

No he abierto sus bocetos: lo confirmaré al construirlas.

| Pieza | Para qué |
|---|---|
| **Lista de ejercicios y Nuevo ejercicio** | Nacen ya con todos los tipos y filtros. Cada sección abre la lista con su filtro. |
| **Cabecera de sección** | ‹, título, fecha, chip «Día de test», etiqueta de la semana y tres cifras. |
| **Tarjeta de ejercicio** | Nombre, etiqueta, ✕ con confirmación, línea de datos y descanso (⏱). |
| **Teclado numérico** | Con o sin coma, paso de +/−, tecla «→» o «✓» y línea de contexto. Saltos y lanzamientos escriben metros; carrera, tiempos. |
| **Temporizador de descanso** | La lógica en un archivo propio, sin pantalla (`temporizador.ts`), y la barra. Uno por sesión. |
| **Menú de serie** | La parte común: «No realizada», «Dejar pendiente», «Eliminar serie», RPE (gimnasio y carrera) y «Marcar como test». |
| **Contador − valor +** | Plan de series, apoyos, descanso y pesos. |
| **Hoja «Guardar tus tests en Marcas»** | Carrera también crea su marca desde un test (4.6). |
| **Lógica de sesión** | Añadir y quitar ejercicios, buscar la siguiente serie pendiente, confirmar o deshacer una serie. La columna «anterior» ya está hecha y probada. |

---

## 4. Cómo encaja con el «atrás»

La regla de siempre: cada pantalla y cada hoja tiene su entrada en el historial, y el gesto «atrás», ‹ y ✕ hacen lo mismo.

| Pantalla u hoja | Entradas | «Atrás» |
|---|---|---|
| Lista de ejercicios | +1 | Vuelve a donde se abrió (Sesión o Gimnasio). Lo marcado sin añadir se pierde. |
| Nuevo ejercicio | +1 | Vuelve a la lista. El formulario se conserva mientras la lista siga abierta, como en el boceto. |
| «Crear y marcar» | −1 | Hace lo mismo que ‹, y la lista enseña el aviso verde. |
| Hoja «Duplicar ejercicio» | +1 | La cierra. |
| Hoja «Añadido al entreno» | +1 | «Seguir añadiendo» o «atrás» la cierran. «Volver a la sesión» retrocede dos entradas de una vez (la hoja y la lista). Para eso hace falta un método nuevo en `atras.ts`, `volverA(capa)`, con sus pruebas. |
| Gimnasio | +1 | Vuelve a Sesión. |
| Teclado | +1 mientras está abierto | Lo cierra, como el teclado del móvil. Pasar de kg a reps, o a la serie siguiente, no añade entradas. |
| Menú de la serie, «+ Series», «¿Quitar Sentadilla?» | +1 cada una | La cierra. |
| «Insertar serie debajo» | 0 | Ocupa la entrada del menú de la serie (`cambiar`). «Atrás» vuelve a Gimnasio. |
| «Terminar entreno» desde Gimnasio | las de Sesión | Al guardar, igual que hoy (`finalizar`): «atrás» desde la pantalla final va a Inicio. |
| Barra de descanso | 0 | No es una capa. |
| Inicio → «Iniciar entreno» → «Gimnasio» | Sesión ocupa la entrada de la hoja (como hoy) y la lista añade 1 | «Atrás»: de la lista a Sesión y de Sesión a Inicio. |

En **modo edición**, la lista y Gimnasio se abren encima de la edición. «¿Salir sin guardar?» solo sale al dejar la edición, como ahora.

---

## 5. Cambios respecto al boceto (los 12 aprobados el 19 dic)

1. **Peso por %, sin RM vigente:** manda el contrato (5.1).
   - La casilla de kg sale «—»; el boceto pondría «80 kg».
   - ✓ no confirma una serie sin kg: en su lugar, abre el teclado en kg.
2. **Kg en múltiplos de 0,25** (contrato, 2). Si escribes 97,3, al confirmar se queda en 97,25 y lo ves.
3. **0 reps no confirma:** una serie hecha tiene al menos 1 rep (6). Para no hacerla está «No realizada».
4. **«RM 120 kg» en vez de «PR 120 kg»** en la tarjeta, y «% medio del RM» en el pie. El número es el RM vigente (el más reciente), que no siempre es el mejor. Si sale de otro ejercicio, «RM de Sentadilla a 90° · 120 kg».
5. **Quitar un ejercicio con alguna serie hecha pide confirmación.** En el boceto se borra al tocar ✕.
6. **«Terminar entreno» en Gimnasio usa las mismas hojas que Sesión:** título, pendientes, tests, PR y pantalla final. La barra «✓ Entreno terminado · Ver resumen» del boceto no hace falta, porque la pantalla final ya existe.
7. **«Usar «Sentadilla»»** vuelve a la lista con «Sentadilla» marcado. En el boceto solo borra el nombre.
8. **«al entreno» en vez de «a la sesión de hoy»,** porque puede ser un entreno añadido a posteriori o uno que estás editando.
9. **Variante:** si partes de un ejercicio y le cambias el tipo, deja de ser variante (`base_id: null`). Una variante es el mismo gesto con otro detalle.
10. **Sin semana:**
    - si la semana del entreno no existe, no sale la etiqueta;
    - si no hay semana anterior, la columna se llama «ANTERIOR» y va vacía («–»).
11. **Sin color** en las series con % y sin RM: no hay plan en kg con el que comparar.
12. **«Tests de hoy» sin el enlace «en Marcas ›»,** hasta que exista la pantalla de Marcas.

---

## 6. Respuestas a las preguntas (19 dic)

1. **Buscador y filtros por sección:** sí, ya. La lista de gimnasio va por familias desplegables.
2. **Día de test:** el usuario marca cada test en gimnasio, como en el boceto. En saltos y lanzamientos se decide al hacerlos.
3. **Real o estimada:** se elige al terminar, con la estimada (Epley) marcada de partida.
4. **Fin del descanso:** vibración, sí. Pantalla encendida: opción de cada entreno, apagada de partida. Ni sonido ni notificaciones en la v1.
5. **Solo se añaden ejercicios de gimnasio** por ahora. Crear, de cualquier tipo.
6. **Mismo ejercicio dos veces:** avisa, pero deja.
7. **Ejercicio recién añadido:** vacío, y se abre sola la hoja «+ Series».
8. **Valores de partida** de verticales y lanzamientos, sin preguntar:
   - altura: 1,70 m, de 5 en 5 cm;
   - pértiga: 3,40 m, de 10 en 10 cm;
   - lanzamientos: el paso del atajo elegido o, si no hay, 250 g;
   - al partir de otro ejercicio, los suyos.
9. **Renombrar y archivar:** después. Fuera la frase «Puedes renombrarlo después». Archivar los propios queda pendiente antes de cerrar la v1 (`ESTADO.md`, sección 2).

---

## 7. Pruebas

### 7.1 Automáticas

Se hacen con `pruebas/ejemplo_v1.json`.

Lo que el archivo no trae (día de test, transición, calistenia, ejercicios propios) se prueba **cambiando en la propia prueba una serie o un ejercicio del archivo**, sin inventar datos aparte. Por ejemplo: marcar como test la primera serie de sentadilla del 1 dic.

- **Nombres:**
  - «longitud» choca con «Salto de longitud»;
  - «Press  BANCA» choca con «Press banca»;
  - «Press banca inclinado» se parece a «Press banca»;
  - con menos de 3 letras, no hay aviso.
- **Crear ejercicio, uno de cada tipo:**
  - campos del contrato y valores por defecto;
  - `base_id` (el principal de la familia, también al partir de una variante) y `rm_de_id`;
  - que pase `validarDatos`;
  - pesos: «7,26» → 7260 g; menos de 100 g o más de 30 kg no valen.
- **Lista:**
  - los grupos, en orden, y las familias;
  - una variante cuya familia está cerrada sale al buscarla;
  - el filtro;
  - la búsqueda sin acentos;
  - los archivados, fuera;
  - «En la sesión», por `id`.
- **Añadir al entreno:**
  - la sección nueva va al final;
  - el nombre se copia;
  - el descanso sale del catálogo;
  - `rm_de_id` se copia resuelto;
  - un ejercicio puede salir dos veces.
- **Peso planeado**, con el RM del archivo:
  - sentadilla: 80 % de 120 = 96 → **95 kg**;
  - press banca: 80 % de 80 = 64 → **65 kg**;
  - con el RM de otro ejercicio (`rm_de_id`);
  - sin RM: «—».
- **Columna «anterior»:** la sentadilla del 1 dic (Carga 2) enseña la del 24 nov (Carga 1): 5 × 90 en la serie 1.
- **Cifras del 1 dic:** volumen 2.325 + 1.920 = **4.245 kg**; 8 de 8 series hechas.
- **Color:**
  - 5 × 95 con plan 5 × 95 → verde;
  - 5 × 92,5 y 5 × 90 → ámbar.
- **Series:**
  - confirmar con el plan o con lo escrito, y deshacer;
  - siguiente pendiente, aunque esté en otro ejercicio;
  - insertar una serie debajo;
  - aplicar el plan a las siguientes pendientes;
  - pasar de % a kg y al revés;
  - valores de partida de «+ Series».
- **Teclado:**
  - coma solo en kg, y una sola;
  - 6 caracteres como mucho;
  - ⌫, + y −;
  - mínimos: 0 kg y 1 rep;
  - reps enteras y kg redondeados a 0,25.
- **Tests:**
  - Epley de 5 × 95 = 110,83 → **110,75 kg**; con 1 rep, los kg;
  - al terminar, la marca se escribe con `serie_id` y entra en el PR, todo en una sola transacción;
  - una marca nueva no cambia los pesos de ese mismo entreno (4.6).
- **Temporizador:**
  - arrancar, −15, +15, omitir y terminar;
  - nunca baja de 0;
  - tras «dormir» 60 s, marca 60 s menos.
- **«Atrás»:** `volverA(capa)` y el teclado como capa.

### 7.2 A mano (en el ordenador y en el móvil)

- Que se parezca al boceto a 390 px. Las tarjetas, el teclado y la barra de descanso no tapan la última serie.
- **Un entreno de gimnasio completo:**
  - crear un ejercicio y añadirlo;
  - «+ Series»;
  - confirmar series con el teclado y con ✓;
  - corregir una serie hecha;
  - terminar.
- **El descanso:**
  - sigue contando al ir de Gimnasio a Sesión y volver;
  - con el móvil bloqueado un minuto, marca bien al volver.
- La vibración y la pantalla encendida (solo se prueban en el móvil).
- El gesto «atrás» con el teclado, las hojas y «Volver a la sesión».
- **Día de test:** marcar un test, terminar, elegir real o estimada y ver el PR.
- **Modo edición y entreno a posteriori:**
  - no hay temporizador;
  - «Guardar cambios» también guarda los tests.

---

## 8. Qué no entra en este bloque

- **Las pantallas de Carrera, Saltos y Lanzamientos.** Sus tarjetas siguen «En construcción».
- **La pantalla de Marcas.** La marca del test se guarda, pero aún no hay dónde verla ni dónde escribir tu RM a mano. Es el bloque siguiente (`ESTADO.md`, sección 2).
- **Renombrar, archivar o editar ejercicios.**
- **El catálogo nuevo de gimnasio:** llega en otro mensaje. La lista y crear ejercicio funcionan con cualquier catálogo.
- **Una nota por serie en gimnasio.** El contrato tiene el campo `nota`, pero el boceto de Gimnasio no la pide.
