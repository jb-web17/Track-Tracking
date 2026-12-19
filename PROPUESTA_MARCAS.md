# Propuesta · Pantalla mínima de Marcas

**Estado:** actualizada con tus respuestas del 19 dic 2026. No hay nada construido: falta tu visto bueno al apartado 6. Cuando esté hecha, este archivo se borra.

**Fuentes:**
- el contrato, ya actualizado: 4.2, 4.5, 4.6, 5.1, 7, 12, 14 y 16;
- el código que ya existe: guardar y borrar una marca recalculando los PR (`almacen/entreno.ts`), sin pantalla que lo use.

**No hay boceto de Marcas.** Solo dibuja la pestaña de abajo y el texto «en Marcas ›» de los tests.

**Se construye en tres commits:**
1. Los datos: la regla del RM a mano y la parte de Carrera que va en la migración 1 → 2.
2. La lógica de Marcas, con sus pruebas.
3. La pantalla.

---

## 0. Qué cambia con tus respuestas

### La regla del RM escrito a mano

He probado tu regla con la lógica real de la app. Funciona con tres precisiones, que ya están en el contrato (4.6):

| | Regla |
|---|---|
| **Cuándo cuenta** | Escrita a mano: en todos los entrenos de su día y en los posteriores, también en el que está en curso. De un test: desde el entreno siguiente, como hoy. |
| **Si el mismo día hay un test y una a mano** | Manda la que se escribió después. |
| **Si un test pierde su serie** | Queda «suelta», pero no pasa a ser «a mano». |

**Ejemplo.** Ayer llegas sin RM a las 18:00, a las 18:20 escribes 120 kg y luego haces un test de 125:

| | Con el código de hoy | Con la regla nueva |
|---|---|---|
| Pesos de ese entreno | «—» | con 120 |
| Si lo abres meses después | «—» | con 120 |
| ¿El test es PR? | no | sí, 125 > 120 |
| Entreno del día siguiente | **con 120** (fallo) | con 125 |

### Los choques que pedías revisar

- **El «momento» (4.6).** Para una marca a mano ya no hace falta: basta con su fecha. Así es estable, porque no depende de la hora a la que la escribiste. `creado_en` solo desempata dentro del mismo día.
- **Las marcas que pierden su serie.** Si contaran como escritas a mano, quitarle el test a una serie cambiaría los pesos de su propio entreno (de 120 a 125 en el ejemplo). Por eso «a mano» es `metodo: "manual"`, y no «sin serie». Una marca suelta conserva `real` o `epley` y sigue como hoy. Pasa a `manual` si la corriges.
- **El aviso de entrenos posteriores.** Los afectados ya no son siempre posteriores: puede ser el de esa misma mañana. En Marcas, la frase dice «1 entreno calculará sus pesos con 125 kg.», sin «posterior».
- **Con los archivos de ejemplo no cambia nada:** mismos RM y mismos PR en todas las series de `ejemplo_v1.json` y `demo_corta.json`.

### Qué pasa con el color de las series ya hechas

**Se recalcula.** El peso planeado no se guarda: se calcula cada vez, así que todo el entreno se compara con el RM nuevo. Serie al 80 %, plan de 5 reps:

| Serie hecha | Sin RM | Escribes 120 (plan 95 kg) | Escribes 125 (plan 100 kg) |
|---|---|---|---|
| 5 × 90 | sin color | ámbar | ámbar |
| 5 × 95 | sin color | verde | ámbar |

- Una serie verde puede pasar a ámbar, aunque hicieras lo que la pantalla pedía entonces.
- **Recomiendo dejarlo así.** Es lo que hace que el entreno salga igual al reabrirlo y que, si corriges un RM mal escrito, se arregle todo a la vez.
- La alternativa es guardar en cada serie los kg que proponía al confirmarla: un campo más, y los colores de un RM equivocado se quedarían mal para siempre.

### Lo demás

- **Corregir la marca de un test:** real o estimada, nota, borrar y «Corregir en el entreno» (1.3).
- **Aprobado como estaba:** «Mejor en un entreno», vallas a mano, ayuda con Epley y los tres orígenes.
- **Atajo «Escribir RM» desde Gimnasio:** sí, con una precisión sobre la fecha (1.5).

---

## 1. Pantallas y cómo se llega a ellas

```
Inicio ─ pestaña «Marcas» ──► Marcas ─ «+ Añadir marca» ──► Nueva marca
                              Marcas ─ tocar una marca a mano o suelta ──► Editar marca
                              Marcas ─ tocar la marca de un test ──► hoja «Marca de un test»
                                         └─ «Corregir en el entreno» ──► ese entreno, en esa serie
Gimnasio ─ «sin RM · Escribir RM» ──► Nueva marca, con el ejercicio ya puesto
```

### 1.1 Marcas (la lista)

Con los datos de `demo_corta.json` se vería así:

```
Marcas
[Todas] [Gimnasio] [Carrera] [Saltos horizontales] …

GIMNASIO · 2
┌─────────────────────────────────────────┐
│ Press banca                    RM 80 kg │
│   80 kg    10 nov · test                │
├─────────────────────────────────────────┤
│ Sentadilla a 90°              RM 125 kg │
│   125 kg   9 dic · test · de un entreno │
│   120 kg   10 nov · test                │
└─────────────────────────────────────────┘
CARRERA · 1
┌─────────────────────────────────────────┐
│ 60 m · con clavos                7,48 s │
│   7,48 s   14 feb · competición         │
│   Mejor en un entreno: 7,42 s · 7 dic   │
└─────────────────────────────────────────┘
[ + Añadir marca ]
```

- **Filtros por sección,** los mismos de la lista de ejercicios. Cada grupo lleva su número.
- **Una tarjeta por clave** (contrato, 7): lo que se compara entre sí va junto. Ejemplo: «60 m con clavos» y «60 m con zapatillas» son dos tarjetas.
- **Arriba a la derecha, el número que importa:**
  - gimnasio: el RM vigente hoy, el que da los pesos por %. Es el más reciente, no el mejor (4.6);
  - lo demás: la mejor marca escrita.
- **Debajo, todas sus marcas,** la más reciente primero: valor, fecha, origen y, si tiene, la nota. Las que no llevan fecha van al final, con «sin fecha».
- **«Mejor en un entreno»** sale en carrera, saltos y lanzamientos, en las tarjetas que ya existen. No se toca.
- **Si el mejor RM no es el vigente,** su fila lleva la etiqueta «Mejor»: con ese se comparan los PR.
- **Si otros ejercicios usan ese RM,** la tarjeta lo dice: «Da los % de: Sentadilla profunda».
- **Orden:** en gimnasio, el mismo que la lista de ejercicios (si el catálogo nuevo trae otro, lo hereda). En carrera, por distancia.
- **Ejercicios archivados:** sus marcas siguen saliendo.
- **Sin marcas:** «Aún no hay marcas. Escribe tu RM para calcular los pesos, o tu mejor tiempo para saber cuándo haces un PR.».

### 1.2 Nueva marca y Editar marca

Primero se elige la sección. Cada una pide solo lo que forma su clave:

| Sección | Qué identifica la marca | Valor |
|---|---|---|
| Gimnasio | ejercicio (sin los de transición, que no se miden) | RM en kg |
| Carrera | distancia en metros, zapatillas o clavos, y vallas (nº, altura y separación) | tiempo |
| Saltos horizontales | ejercicio, apoyos (en multisaltos, nº de saltos; sin carrera no se pide) y clavos | metros |
| Saltos verticales | ejercicio y clavos | metros |
| Lanzamientos | ejercicio, peso del artefacto y gesto | metros |

**Y en todas:**
- **Fecha:** hoy de partida, con la opción «No la recuerdo». Nunca futura.
- **Origen:** «Entreno» (de partida), «Test» o «Competición».
- **Nota:** texto libre, opcional.

**Valores de partida:** los apoyos, el peso y el gesto, los del ejercicio en el catálogo; el calzado, «con clavos».

**Los kg** se redondean a 0,25, como en Gimnasio: 97,3 pasa a 97,25.

**«¿No sabes tu RM?»** Pide reps y kg, calcula la estimada con Epley (5 × 95 → 110,75 kg) y rellena el campo. Solo rellena: se guarda como escrita a mano.

**El tiempo** se escribe como en el boceto de Carrera: los números entran por la derecha. `742` es 7,42 s y `14823` es 1:48,23. El teclado numérico del móvil no tiene «:».

**En gimnasio, el formulario dice antes de guardar qué va a pasar,** para que nada falle en silencio:

| Caso | Lo que dice |
|---|---|
| Cuenta en el entreno en curso | «En el entreno en curso, 1 serie pendiente pasa a 95 kg. Las 2 hechas conservan sus kg y se comparan con el peso nuevo.» |
| El entreno en curso es de antes | «No cuenta en el entreno en curso, que es del 2 dic.» |
| Hay otra marca más reciente | «Tu RM seguirá siendo 125 kg, del 9 dic.» |

**Un aviso para no equivocarse de ejercicio.** Si eliges uno cuyos % salen del RM de otro:

> Los % de Sentadilla profunda salen del RM de Sentadilla a 90°. Esta marca cuenta para sus PR, pero no cambia sus pesos.
> [ Escribir el RM de Sentadilla a 90° ]

**Al editar,** además, «Borrar marca» en rojo. Se puede cambiar todo menos la sección.

### 1.3 Marca de un test (hoja)

Una marca que viene de una serie la sigue (4.6): si cambias la serie, se recalcula. Por eso los kg se corrigen en el entreno, y aquí lo demás:

```
Sentadilla a 90° · 110,75 kg
De «Fuerza + saltos», 9 dic · 5 × 95 kg
[ Real 95 kg ]  [ Estimada 110,75 kg ]
Nota  ____________________
[ Corregir en el entreno ]    (kg, reps o fecha)
Borrar marca
```

- **Real o estimada:** por si elegiste mal al terminar. Con 1 repetición no sale.
- **«Corregir en el entreno»** abre ese entreno en edición, en Gimnasio, con la serie a la vista y marcada:
  1. Tocas los kg o las reps, escribes y ✓.
  2. «Terminar edición» y «Guardar cambios», como en cualquier edición.
  3. La app enseña el efecto antes de guardar: «Tu marca de sentadilla a 90° pasa de 110,75 kg a 116,75 kg.».
  4. Al acabar, vuelves a Marcas, con la marca ya recalculada.
- **No abre el teclado sola.** Tocar los kg de una serie hecha la devuelve a pendiente; si la app lo hiciera al entrar y salieras sin confirmar, la marca se quedaría suelta.
- **Tests de otras secciones:** hasta que exista su pantalla, abre el entreno en Sesión.
- **Borrar** quita la marca, no la serie. La serie sigue marcada como test: si luego editas ese entreno, la app vuelve a preguntar si la guardas.

### 1.4 Antes de guardar o borrar

El contrato (7, regla 5) pide avisar cuando un cambio altera otros entrenos. Se usa la hoja «Esto cambia otros datos» que ya sale al editar un entreno. Ejemplos con `ejemplo_v1.json`:
- escribir 7,40 s en 60 m con clavos, del 20 jun → «Deja de ser PR: Series y rodajes del 30 nov (7,42 s · 60 m · con clavos).»;
- escribir un RM de 125 kg en sentadilla, del 25 nov → «1 entreno calculará sus pesos con 125 kg.»;
- borrar el RM de sentadilla → «2 entrenos se quedan sin RM: sus series en % no tendrán peso planeado.».

Si no altera nada, guarda sin preguntar. **Borrar pregunta siempre:** dice qué marca es y que no se puede deshacer.

### 1.5 Atajo «Escribir RM» en Gimnasio

- **Dónde:** en la tarjeta del ejercicio, donde hoy pone «sin RM».
- **Qué abre:** Nueva marca con el ejercicio correcto. Si los % salen de otro, el de ese otro.
- **Fecha:** la **del entreno**. En directo es hoy, como pediste. Hay dos casos en que «hoy» no valdría:
  - un entreno a posteriori del 2 dic: con fecha de hoy, el RM no contaría en él;
  - un entreno que empieza a las 23:30: pasada la medianoche, «hoy» ya es el día siguiente.
- **Al guardar,** vuelves a Gimnasio con los pesos puestos. Lo que tuvieras escrito sin confirmar se queda.
- **Al editar un entreno guardado no sale.** La marca se guarda al momento y «Descartar cambios» no la desharía. Ahí, el RM se escribe en Marcas.

---

## 2. Qué lee y qué escribe (con los nombres del contrato)

**Lee:**
- `referencias`: todas;
- `ejercicios`: `nombre`, `tipo`, `rol`, `rm_de_id`, `apoyos_defecto`, `pesos_g`, `peso_defecto_g` y `gesto_defecto`;
- `sesiones`: la serie de cada `serie_id`, la mejor marca hecha en un entreno y el entreno en curso.

**Escribe** una `Referencia` y, en la misma transacción, los `pr` que cambien:

| Campo | Marca nueva, a mano | Al editar una marca a mano o suelta |
|---|---|---|
| `seccion` | la elegida | no cambia |
| `clave` | según la sección 7: `pre:sentadilla`, `60\|1`, `pre:salto-longitud\|12\|1`, `pre:salto-altura\|1`, `pre:lanz-peso\|6000\|c` | la que salga de los campos |
| `valor` | kg (múltiplo de 0,25), centésimas o cm | el escrito |
| `metodo` | `"manual"` | si cambias el valor, la fecha o la clave, `"manual"`; si no, el que tenía |
| `reps_test` | `null` | igual: `null` si pasa a `"manual"` |
| `serie_id` | `null` | `null` |
| `origen` | `"entreno"`, `"test"` o `"competicion"` | el elegido |
| `fecha` | la elegida o `null` («No la recuerdo») | la elegida o `null` |
| `nota` | el texto o `null` | el texto o `null` |

**En la marca de un test** solo cambian `metodo`, `valor` (recalculado desde la serie) y `nota`.

**El entreno en curso no se escribe:** sus pesos planeados se calculan.

**Se calcula, sin guardarlo:** el RM vigente, la mejor marca, la mejor en un entreno y qué ejercicios usan cada RM.

**No toca los ajustes.** Pero una marca de la distancia de tu objetivo sí mueve el «Ahora» de la tarjeta de Inicio, que ya lee las marcas.

**No añade campos:** la regla nueva usa `metodo`, que ya existe. La exportación a Excel tampoco cambia.

---

## 3. Piezas

| Pieza | Estado |
|---|---|
| Qué marca es la vigente | Hecha con la regla vieja. Se cambia, con las pruebas que la fijan. |
| Guardar y borrar una marca recalculando los PR | Hecha y probada. Le falta devolver lo que cambia fuera, para poder avisar antes. |
| Contar los entrenos afectados y los PR que cambian | Hecha para editar entrenos. Hay que poder usarla sin un entreno de por medio. |
| Frase para un RM que desaparece | Nueva. Las de hoy siempre dicen «con X kg». |
| Aviso de marca suelta | Cambia el texto: hoy dice «queda como marca a mano». |
| Nombre de una clave («Salto de longitud · 12 apoyos · con clavos») | A medias: el nombre que usan los avisos no distingue apoyos, peso ni vallas. Un 60 m vallas saldría como «60 m con clavos». |
| Elegir un ejercicio en una hoja con buscador | Hecha (la de «% sobre el RM de»). |
| Abrir una edición en una serie concreta, y volver a Marcas | Nueva. Hoy la edición siempre sale de Inicio y vuelve a Inicio. |
| Escribir un tiempo | Nueva. **La reutiliza Carrera.** |
| Campos de vallas (nº, altura y separación) | Nuevos. **Los reutiliza Carrera.** |

---

## 4. Cómo encaja con el «atrás»

| Pantalla u hoja | Entradas | «Atrás» |
|---|---|---|
| Marcas | la de las pestañas, como hoy | Va a Inicio. |
| Nueva marca, Editar marca | +1 | Vuelve a Marcas (o a Gimnasio, si se abrió desde allí). Lo escrito sin guardar se pierde, sin preguntar: son pocos campos. |
| Elegir ejercicio, «¿No sabes tu RM?» | +1 | La cierra. |
| Marca de un test | +1 | La cierra. |
| «Corregir en el entreno» | el entreno ocupa la de la hoja; Gimnasio añade 1 | De Gimnasio al entreno, y del entreno a Marcas. Con cambios, pregunta «¿Salir sin guardar?». |
| «Esto cambia otros datos», «¿Borrar la marca?» | +1 | La cierra, sin guardar ni borrar. |
| Al guardar o borrar | vuelve de una vez | A Marcas (o a Gimnasio), con la lista al día. |

---

## 5. Cambios respecto al boceto

1. **La pestaña «Marcas» ya existe** y hoy dice «En construcción». Pasa a abrir esta pantalla.
2. **El «en Marcas ›» de los tests sigue fuera.** En el boceto es un enlace que sale al marcar el test, pero la marca no existe hasta que terminas el entreno: no llevaría a ningún sitio.

---

## 6. Efectos que quizá no veías

Ninguno impide construir. Salen de tus respuestas y los dejo así si no dices otra cosa:

1. **Escribir a mano una marca de un entreno de ese mismo día le quita el PR.** Cuenta como anterior a todo su día. Si el 30 nov corres 7,42 en un entreno y luego lo escribes también en Marcas con esa fecha, el 7,42 del entreno deja de ser PR. Antes de guardar, la app avisa: «Deja de ser PR: …». Esa marca no hace falta escribirla: ya sale como «Mejor en un entreno».
2. **Un RM escrito por la tarde cambia también el entreno de esa mañana,** aunque ya estuviera guardado. Es tu regla («todos los entrenos de su fecha»). La app avisa.
3. **Los colores de las series hechas se recalculan** (apartado 0).
4. **El atajo pone la fecha del entreno,** no siempre la de hoy (1.5).
5. **«Corregir en el entreno» no abre el teclado solo** (1.3).

---

## 7. Pruebas

### 7.1 Automáticas

Con `ejemplo_v1.json` y `demo_corta.json`. Lo que no traen (una variante con `rm_de_id`, una marca con vallas, un test a 5 reps, dos marcas el mismo día) se cambia dentro de la propia prueba.

- **La regla del RM:**
  - el ejemplo del apartado 0: ese entreno con 120, reabierto con 120, el siguiente con 125, y el test es PR;
  - test de 125 por la mañana y 130 a mano por la tarde: manda 130 ese día y el siguiente;
  - dos a mano el mismo día: la última escrita;
  - entreno a posteriori del 2 dic: con fecha de hoy no cuenta; con la del 2, sí;
  - una marca que pierde su serie no cambia los pesos de su entreno;
  - en las dos copias de ejemplo, los mismos RM y los mismos PR que hoy;
  - se cambia la prueba de hoy que fija lo contrario («una marca a mano… usa su `creado_en`»).
- **Entreno en curso:** con RM 120, la pendiente al 80 % propone 95 kg; la hecha de 5 × 90 sale en ámbar y la de 5 × 95, en verde, con sus kg intactos.
- **Lista:**
  - una tarjeta por clave, en orden, con su número por sección;
  - `demo_corta.json`: sentadilla, RM 125 kg, con 125 y 120 debajo;
  - con un test posterior de 115 kg: el RM es 115 y la fila de 125 lleva «Mejor»;
  - `demo_corta.json`: 60 m con clavos, 7,48 s, y mejor en un entreno 7,42 s del 7 dic;
  - marcas sin fecha, al final;
  - «Da los % de…», con una variante que apunte a la sentadilla.
- **Formulario → `Referencia`,** una de cada sección:
  - la clave, el valor y los campos de la tabla del apartado 2;
  - pasa `validarDatos`;
  - no deja guardar: sin ejercicio, con valor 0 o con fecha futura;
  - 97,3 kg se guarda como 97,25;
  - «¿No sabes tu RM?»: 5 × 95 → 110,75;
  - ida y vuelta: abrir una marca y guardarla sin tocar nada no cambia nada.
- **Lo que dice antes de guardar:** los tres casos de la tabla de 1.2.
- **Tiempo:** `742` → 7,42 s; `2013` → 20,13 s; `14823` → 1:48,23; ⌫.
- **Editar:** cambiar la nota de un RM `real` lo deja `real`; cambiar los kg o la fecha lo pasa a `manual`.
- **Marca de un test:**
  - de estimada a real con 5 × 95 → de 110,75 a 95 kg, con su `serie_id`;
  - corregir la serie a 5 × 100 en el entreno → 116,75 kg, y sigue enlazada.
- **Lo que cambia fuera** (`ejemplo_v1.json`):
  - 60 m con clavos, 7,40 s del 20 jun: el 7,42 del 30 nov deja de ser PR;
  - con 7,45 s, lo sigue siendo;
  - 7,42 s a mano del mismo 30 nov: deja de serlo, y avisa;
  - borrar la marca de 7,48 s: el 7,42 sigue siendo PR, porque el 23 nov ya hizo 7,48;
  - RM de sentadilla de 125 kg del 25 nov: el 80 % del 1 dic pasa de 95 a 100 kg y el del 24 nov sigue en 95;
  - borrar el RM de sentadilla: 2 entrenos sin RM;
  - longitud con 12 apoyos y clavos, 6,60 m del 4 jul: el 6,52 del 1 dic deja de ser PR.
- **Almacén:** la marca y los `pr` van en una transacción; si algo no es válido, no se escribe nada.
- **«Atrás»:** «Corregir en el entreno», y volver a Marcas guardando y sin guardar.

### 7.2 A mano (ordenador y móvil)

- Empezar un entreno sin RM, hacer una serie, «Escribir RM» y ver cambiar los pesos y el color. Terminarlo y reabrirlo: sale igual.
- El RM de un ejercicio que otro usa, con el aviso de la variante.
- Una marca de competición de 60 m, y ver si cambia algún PR.
- La marca de un test: corregirla en el entreno, cambiarla a real y borrarla.
- A 390 px, con el teclado del móvil abierto: el campo y «Guardar» se ven.

---

## 8. Qué no entra en este bloque

- **Gráficos, evolución y la pestaña Marcas completa** (v1.1 y v1.2).
- **Competiciones** como tales, con prueba, viento y sensaciones (v1.2, contrato 4.7). Aquí solo se apunta la marca, con origen «competición».
- **Editar los ajustes:** el objetivo de Inicio.
