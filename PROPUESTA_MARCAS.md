# Propuesta · Pantalla mínima de Marcas

**Estado:** pendiente de tu respuesta (19 dic 2026). No hay nada construido. Cuando esté aprobada y hecha, este archivo se borra.

**Fuentes:**
- el contrato: 4.2, 4.5, 4.6, 5.1, 7, 12, 14 y 16;
- el código que ya existe: guardar y borrar una marca recalculando los PR (`almacen/entreno.ts`), sin pantalla que lo use.

**No hay boceto de Marcas.** Solo dibuja la pestaña de abajo y el texto «en Marcas ›» de los tests.

**Se construye en un bloque, con dos commits:** primero la lógica con sus pruebas y luego la pantalla.

---

## 1. Pantallas y cómo se llega a ellas

```
Inicio ─ pestaña «Marcas» ──► Marcas ─ «+ Añadir marca» ──► Nueva marca
                              Marcas ─ tocar una marca a mano ──► Editar marca
                              Marcas ─ tocar la marca de un test ──► hoja «Marca de un test»
Gimnasio ─ «sin RM · Escribir RM» ──► Nueva marca, con el ejercicio ya puesto (pregunta 6)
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
- **Si el mejor RM no es el vigente,** su fila lleva la etiqueta «Mejor»: con ese se comparan los PR.
- **Si otros ejercicios usan ese RM,** la tarjeta lo dice: «Da los % de: Sentadilla profunda».
- **Orden:** en gimnasio, el mismo que la lista de ejercicios (si el catálogo nuevo trae otro, lo hereda). En carrera, por distancia.
- **Ejercicios archivados:** sus marcas siguen saliendo.
- **Sin marcas:** «Aún no hay marcas. Escribe tu RM o tu mejor tiempo para que la app calcule pesos, objetivos y PR.».

### 1.2 Nueva marca y Editar marca

Primero se elige la sección. Cada una pide solo lo que forma su clave:

| Sección | Qué identifica la marca | Valor |
|---|---|---|
| Gimnasio | ejercicio (sin los de transición, que no se miden) | RM en kg |
| Carrera | distancia en metros, zapatillas o clavos, y vallas (pregunta 4) | tiempo |
| Saltos horizontales | ejercicio, apoyos (en multisaltos, nº de saltos; sin carrera no se pide) y clavos | metros |
| Saltos verticales | ejercicio y clavos | metros |
| Lanzamientos | ejercicio, peso del artefacto y gesto | metros |

**Y en todas:**
- **Fecha:** hoy de partida, con la opción «No la recuerdo». Nunca futura.
- **Origen:** «Entreno» (de partida), «Test» o «Competición».
- **Nota:** texto libre, opcional.

**Valores de partida:** los apoyos, el peso y el gesto, los del ejercicio en el catálogo; el calzado, «con clavos».

**Los kg** se redondean a 0,25, como en Gimnasio: 97,3 pasa a 97,25.

**El tiempo** se escribe como en el boceto de Carrera: los números entran por la derecha. `742` es 7,42 s y `14823` es 1:48,23. El teclado numérico del móvil no tiene «:».

**Un aviso para no equivocarse de ejercicio.** Si eliges uno cuyos % salen del RM de otro, el formulario lo dice:

> Los % de Sentadilla profunda salen del RM de Sentadilla a 90°. Esta marca cuenta para sus PR, pero no cambia sus pesos.
> [ Escribir el RM de Sentadilla a 90° ]

**Al editar,** además, «Borrar marca» en rojo. Se puede cambiar todo menos la sección.

### 1.3 Marca de un test (hoja)

Una marca que viene de una serie la sigue (4.6): si editas ese entreno, se recalcula. Si aquí se pudieran cambiar los kg, la próxima edición del entreno los pisaría. Por eso la hoja deja corregir solo lo que no sale de la serie:

```
Sentadilla a 90° · 110,75 kg
De «Fuerza + saltos», 9 dic · 5 × 95 kg
[ Real 95 kg ]  [ Estimada 110,75 kg ]
Nota  ____________________
Editar ese entreno ›          (si los kg, las reps o la fecha están mal)
Borrar marca
```

- **Real o estimada:** por si elegiste mal al terminar. Con 1 repetición no sale.
- **«Editar ese entreno»** abre el modo edición que ya existe.
- **Borrar** quita la marca, no la serie. La serie sigue marcada como test: si luego editas ese entreno, la app vuelve a preguntar si la guardas.

### 1.4 Antes de guardar o borrar

El contrato (7, regla 5) pide avisar cuando un cambio altera otros entrenos. Se usa la hoja «Esto cambia otros datos» que ya sale al editar un entreno. Ejemplos con `ejemplo_v1.json`:
- escribir 7,40 s en 60 m con clavos, del 20 jun → «Deja de ser PR: Series y rodajes del 30 nov (7,42 s · 60 m · con clavos).»;
- escribir un RM de 125 kg en sentadilla, del 25 nov → «1 entreno posterior calculará sus pesos con 125 kg.»;
- borrar el RM de sentadilla → «2 entrenos se quedan sin RM: sus series en % no tendrán peso planeado.».

Si no altera nada, guarda sin preguntar. **Borrar pregunta siempre:** dice qué marca es y que no se puede deshacer.

---

## 2. Qué lee y qué escribe (con los nombres del contrato)

**Lee:**
- `referencias`: todas;
- `ejercicios`: `nombre`, `tipo`, `rol`, `rm_de_id`, `apoyos_defecto`, `pesos_g`, `peso_defecto_g` y `gesto_defecto`;
- `sesiones`: la serie de cada `serie_id`, y la mejor marca hecha en un entreno (pregunta 3).

**Escribe** una `Referencia` y, en la misma transacción, los `pr` que cambien:

| Campo | Marca nueva, a mano | Al editar una marca a mano |
|---|---|---|
| `seccion` | la elegida | no cambia |
| `clave` | según la sección 7: `pre:sentadilla`, `60\|1`, `pre:salto-longitud\|12\|1`, `pre:salto-altura\|1`, `pre:lanz-peso\|6000\|c` | la que salga de los campos |
| `valor` | kg (múltiplo de 0,25), centésimas o cm | el escrito |
| `metodo` | `"manual"` | si cambias el valor, `"manual"`; si no, el que tenía |
| `reps_test` | `null` | si cambias el valor, `null`; si no, las que tenía |
| `serie_id` | `null` | `null` |
| `origen` | `"entreno"`, `"test"` o `"competicion"` | el elegido |
| `fecha` | la elegida o `null` («No la recuerdo») | la elegida o `null` |
| `nota` | el texto o `null` | el texto o `null` |

**En la marca de un test** solo cambian `metodo`, `valor` (recalculado desde la serie) y `nota`.

**Se calcula, sin guardarlo:** el RM vigente, la mejor marca, la mejor en un entreno y qué ejercicios usan cada RM.

**No toca los ajustes.** Pero una marca de la distancia de tu objetivo sí mueve el «Ahora» de la tarjeta de Inicio, que ya lee las marcas.

**No cambia el esquema:** los campos son los que ya existen. La exportación a Excel tampoco cambia.

---

## 3. Piezas

| Pieza | Estado |
|---|---|
| Guardar y borrar una marca recalculando los PR | Hecha y probada. Le falta devolver lo que cambia fuera, para poder avisar antes. |
| Contar los entrenos afectados y los PR que cambian | Hecha para editar entrenos. Hay que poder usarla sin un entreno de por medio. |
| Frase para un RM que desaparece | Nueva. Las de hoy siempre dicen «con X kg». |
| Nombre de una clave («Salto de longitud · 12 apoyos · con clavos») | A medias: el nombre que usan los avisos no distingue apoyos, peso ni vallas. Un 60 m vallas saldría como «60 m con clavos». |
| Elegir un ejercicio en una hoja con buscador | Hecha (la de «% sobre el RM de»). |
| Escribir un tiempo | Nueva. **La reutiliza Carrera.** |
| Campos de vallas (nº, altura y separación) | Nuevos. **Los reutiliza Carrera.** |

---

## 4. Cómo encaja con el «atrás»

| Pantalla u hoja | Entradas | «Atrás» |
|---|---|---|
| Marcas | la de las pestañas, como hoy | Va a Inicio. |
| Nueva marca, Editar marca | +1 | Vuelve a Marcas (o a Gimnasio, si se abrió desde allí). Lo escrito sin guardar se pierde, sin preguntar: son pocos campos. |
| Elegir ejercicio | +1 | La cierra. |
| Marca de un test | +1 | La cierra. |
| «Editar ese entreno» | ocupa la de la hoja | Vuelve a Marcas. Hoy la edición siempre vuelve a Inicio: hay que decirle de dónde viene. Al guardar, va a Inicio, como ahora. |
| «Esto cambia otros datos», «¿Borrar la marca?» | +1 | La cierra, sin guardar ni borrar. |
| Al guardar o borrar | vuelve de una vez | A Marcas (o a Gimnasio), con la lista al día. |

---

## 5. Cambios respecto al boceto

1. **La pestaña «Marcas» ya existe** y hoy dice «En construcción». Pasa a abrir esta pantalla.
2. **El «en Marcas ›» de los tests sigue fuera.** En el boceto es un enlace que sale al marcar el test, pero la marca no existe hasta que terminas el entreno: no llevaría a ningún sitio.

**Textos del contrato que habría que precisar si lo apruebas** (sin subir el esquema):
- **4.6:** si una marca a mano cuenta para el entreno en curso (pregunta 1).
- **4.6:** qué se puede corregir en una marca que viene de un test (pregunta 2), y que cambiar a mano el valor de una marca la deja en `manual`.
- **4.6 y 7, regla 6:** marcas de vallas escritas a mano (pregunta 4).
- **16:** cerrar «pantalla mínima de marcas» en «Pendientes de diseño».

---

## 6. Preguntas para ti

1. **RM escrito en mitad de un entreno: ¿cuenta en ese entreno?** Aquí el contrato se contradice. Dice que «una referencia nueva no cambia la sesión en curso», pero también que una marca sin fecha o de un día anterior es vigente. Lo he comprobado con el código de hoy:

   | Escribes el RM a mitad de entreno con fecha… | ¿Da pesos en ese entreno? |
   |---|---|
   | de hoy | no, sigue «—» |
   | de ayer o antes | sí |
   | «No la recuerdo» | sí |

   **Recomiendo** dejarlo así y aclarar el contrato: lo de «no cambia la sesión en curso» vale para los tests y las marcas de hoy. Un RM que ya tenías antes de empezar sí debe servir: es justo el caso de llegar al gimnasio y ver «—».
   - Para que no falle en silencio, si hay un entreno en curso y la fecha es de hoy, el formulario avisa: «No cuenta en el entreno en curso».
   - Una marca sin fecha cuenta como anterior a todo: también da pesos a los entrenos pasados que no tenían RM. La hoja de aviso lo dice.

2. **Marca de un test: ¿basta con corregir el método, la nota o borrarla,** y lo demás en el entreno (1.3)? **Recomiendo** que sí. La alternativa es poder cambiar los kg aquí, soltando la marca de su serie: quedaría un entreno que dice 5 × 95 y una marca que dice otra cosa.

3. **¿Enseño también «Mejor en un entreno»?** En carrera, saltos y lanzamientos, un PR sale de cualquier serie y no crea una marca. Sin esa línea, Marcas diría «60 m · 7,48 s» cuando tu PR es 7,42 s, y parecería un error. **Recomiendo** que sí, solo en las tarjetas que ya existen. Las pruebas que solo has hecho entrenando no salen: eso es la pestaña completa de la v1.1.

4. **¿Marcas de vallas a mano?** El contrato mide el PR de vallas solo en competición, y hasta la v1.2 el único sitio para una marca de competición es este. **Recomiendo** que sí. Solo se ven aquí y en el Excel: no dan objetivos ni PR.

5. **¿Ayuda para estimar el RM?** Mucha gente sabe «5 × 95» y no su RM. Un «¿No sabes tu RM?» pediría reps y kg, calcularía Epley (110,75 kg) y rellenaría el campo. Solo rellena: no guarda de dónde salió. **Recomiendo** que sí; el cálculo ya está hecho.

6. **¿Atajo desde Gimnasio?** Donde hoy pone «sin RM», un botón «Escribir RM» que abre Nueva marca con el ejercicio correcto (el de `rm_de_id`, si sale de otro) y la fecha en «No la recuerdo», para que cuente ya. **Recomiendo** que sí: sin él hay que salir hasta Inicio en mitad del entreno. Depende de la pregunta 1.

7. **¿«Test» entre los orígenes de una marca a mano?** El contrato solo nombra entreno y competición, pero tu copia de ejemplo ya trae dos RM escritos a mano con origen `test`. **Recomiendo** ofrecer los tres.

---

## 7. Pruebas

### 7.1 Automáticas

Con `ejemplo_v1.json` y `demo_corta.json`. Lo que no traen (una variante con `rm_de_id`, una marca con vallas, un test a 5 reps) se cambia dentro de la propia prueba.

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
  - ida y vuelta: abrir una marca y guardarla sin tocar nada no cambia nada.
- **Tiempo:** `742` → 7,42 s; `2013` → 20,13 s; `14823` → 1:48,23; ⌫.
- **Editar:** cambiar la fecha de un RM `real` lo deja `real`; cambiar los kg lo pasa a `manual`.
- **Marca de un test:** de estimada a real con 5 × 95 → de 110,75 a 95 kg, con su `serie_id`.
- **Lo que cambia fuera** (`ejemplo_v1.json`):
  - 60 m con clavos, 7,40 s del 20 jun: el 7,42 del 30 nov deja de ser PR;
  - con 7,45 s, lo sigue siendo;
  - borrar la marca de 7,48 s: el 7,42 sigue siendo PR, porque el 23 nov ya hizo 7,48;
  - RM de sentadilla de 125 kg del 25 nov: el 80 % del 1 dic pasa de 95 a 100 kg y el del 24 nov sigue en 95;
  - borrar el RM de sentadilla: 2 entrenos sin RM;
  - longitud con 12 apoyos y clavos, 6,60 m del 4 jul: el 6,52 del 1 dic deja de ser PR.
- **Entreno en curso:** los tres casos de la pregunta 1.
- **Almacén:** la marca y los `pr` van en una transacción; si algo no es válido, no se escribe nada.
- **«Atrás»:** editar un entreno desde Marcas y volver.

### 7.2 A mano (ordenador y móvil)

- Escribir un RM y ver los pesos por % en Gimnasio.
- El RM de un ejercicio que otro usa, con el aviso de la variante.
- Una marca de competición de 60 m, y ver si cambia algún PR.
- Corregir la marca de un test y borrarla.
- A 390 px, con el teclado del móvil abierto: el campo y «Guardar» se ven.

---

## 8. Qué no entra en este bloque

- **Gráficos, evolución y la pestaña Marcas completa** (v1.1 y v1.2).
- **Competiciones** como tales, con prueba, viento y sensaciones (v1.2, contrato 4.7). Aquí solo se apunta la marca, con origen «competición».
- **Editar los ajustes:** el objetivo de Inicio y los tiempos por distancia (estos, en `PROPUESTA_CARRERA.md`).
