# Contrato de datos · App de entrenamiento de atletismo

**Versión del contrato:** 6 (`version_esquema = 6`) · **Idioma de la app:** español · **Estado:** v2 en construcción (día de test, RIR y Marcas); lo hecho y lo pendiente están en `ESTADO.md` y las decisiones abiertas, en la sección 16

> **Quién manda.** Este documento manda sobre el boceto. El boceto (`boceto/*.dc.html` y, para la versión 2, `boceto/v2/` y `boceto/dia-y-mes/`) enseña cómo se ve y se comporta cada pantalla, pero sus nombres de campo son cortos y no coinciden entre pantallas (`e`, `d`, `cl`, `r`…). Si el boceto y este contrato se contradicen en datos, gana el contrato. Si falta algo, no lo inventes: apúntalo en la sección 16 y pregunta.

---

## 1. Principios (las reglas que no se negocian)

1. **Todo se guarda en enteros y en unidades base** (tabla de la sección 2). Los decimales con coma (`7,42 s`, `6,52 m`) son solo cosa de la pantalla. Se guarda `742` y `652`. **Únicas excepciones con decimales:** `kg` de gimnasio, `valor` de una `Referencia` de gimnasio y `valor_plan` (múltiplos de 0,25, que JavaScript representa exactos), y `agarre`.
2. **Un nulo no es un cero.** Un salto nulo guarda `distancia_cm: null` y `estado: "nulo"`. Una serie sin hacer guarda sus resultados en `null`, nunca en `0`.
3. **Cada registro tiene `id`** (UUID generado en el dispositivo con `crypto.randomUUID()`), `creado_en` y `actualizado_en` (milisegundos desde 1970, UTC). Así importar, fusionar y, más adelante, sincronizar no chocan.
4. **Las fechas son texto `AAAA-MM-DD` en hora local**, sin zona horaria (`"2026-12-02"`). Los instantes (inicio y fin del entreno) son milisegundos UTC. La semana empieza en lunes.
5. **Una sesión es un documento anidado:** sesión → secciones → ejercicios → series. Se guarda y se lee entera. Las demás entidades (catálogo, semanas, ajustes) van aparte.
6. **Lo que se puede calcular no se guarda**, salvo `pr` (sección 7), que es histórico: depende de cuándo se consiguió la marca.
7. **El historial es inmutable en lo importante:** si renombras un ejercicio, las sesiones viejas siguen enseñando el nombre con el que se hicieron (`nombre` es una copia dentro de la sesión), pero las comparaciones usan `ejercicio_id`.
8. **Los campos desconocidos se conservan** al importar y exportar. Una app más vieja no debe borrar lo que una más nueva escribió.
9. **Los ejercicios predefinidos tienen id fijo** (`pre:sentadilla`), para que dos dispositivos y una copia de seguridad hablen del mismo ejercicio.
10. **Los identificadores de datos van en español, sin acentos ni eñes, en `snake_case`** (`tiempo_cs`, `no_realizada`). Los textos que ve el usuario sí llevan acentos.

---

## 2. Unidades y formatos

| Qué | Se guarda como | Ejemplo guardado | Se muestra |
|---|---|---|---|
| Tiempo de carrera | entero, **centésimas** (`_cs`) | `742` | `7,42 s` · `2013` → `20,13 s` · `5800` → `58,00 s` · `10823` → `1:48,23` |
| Distancia de carrera | entero, metros (`_m`) | `150` | `150 m` |
| Marca de salto o lanzamiento | entero, **centímetros** (`_cm`) | `652` | `6,52 m` |
| Altura del listón (altura, pértiga) | entero, cm (`altura_cm`) | `185` | `1,85 m` |
| Peso del artefacto (lanzamientos) | entero, **gramos** (`_g`) | `7260` | `7,26 kg` · `800` → `800 g` |
| Peso en gimnasio | número en kg, múltiplo de 0,25 (excepción al principio 1) | `97.5` | `97,5 kg` · `0` = peso corporal |
| Repeticiones | entero | `5` | `5` |
| Intensidad, porcentaje | entero 1–150 (`_pct`) | `85` | `85 %` |
| RPE | entero 1–10 o `null` | `7` | `7` |
| Recuperación entre series y bloques | entero, **segundos** (`_s`) | `150` | `2:30` |
| Descanso de gimnasio y saltos | entero, **segundos** (`descanso_s`) | `180` | `3:00` |
| Altura de valla | entero, **milímetros** (`altura_mm`) | `914` | `91,4 cm` |
| Separación entre vallas | entero, cm (`separacion_cm`) | `850` | `8,50 m` |
| Viento (solo competición) | entero, décimas de m/s (`viento_dms`) | `18` | `+1,8 m/s` |
| Agarre de pértiga | número tal cual lo anota el atleta | `14.5` | `14,5 puños` o `14 cm` según `unidad_agarre` |
| Clavos | booleano `clavos` | `true` | «con clavos» |
| Gesto en lanzamientos | texto: `"completo"` o `"parado"` | `"completo"` | «completo» / «parado» |

Ejemplo de por qué enteros: `7,40` y `7,4` son lo mismo para un humano y dos textos distintos para un ordenador. Como `740`, no hay duda posible, y comparar o ordenar es exacto.

---

## 3. Mapa de entidades

```
Ajustes (uno solo)
Ejercicio (catálogo)            ← predefinidos + creados por el usuario
Ciclo ──< SemanaCarga           ← definidas a mano por el usuario
SemanaCarga ──< Sesion          ← la semana de una sesión se deduce de su fecha
Sesion ──< Seccion ──< EjercicioEnSesion ──< Serie
Referencia                      ← RM, tests y marcas previas escritas a mano (para comparar y calcular %)
Competicion                     ← reservada (v1.2)
```

Las secciones son cinco y sus ids no cambian: `gym`, `carrera`, `horiz` (saltos horizontales), `vert` (saltos verticales) y `lanz` (lanzamientos). Aunque más adelante horizontales y verticales compartan pantalla, **en los datos siguen siendo dos secciones** distintas.

---

## 4. Entidades

Todas llevan además `id`, `creado_en` y `actualizado_en`.

### 4.1 Ajustes (un único registro)

| Campo | Tipo | Notas |
|---|---|---|
| `version_esquema` | entero | Ahora `6`. Sube con cualquier cambio de estructura (sección 13). |
| `nombre_atleta` | texto o `null` | Solo para la cabecera de la copia de seguridad. |
| `objetivo` | objeto o `null` | `{ prueba: "100 m", distancia_m: 100, inicio_cs: 1180, meta_cs: 1110, fecha_limite: "2027-06-30" }`. «Ahora» se calcula con la mejor marca de esa distancia. |
| `tipos_semana` | lista de textos | Por defecto `["Carga 1","Carga 2","Carga 3","Descarga"]`. |
| `pertigas` | lista de textos | `["4,40 m · 140 lb"]`. El usuario las añade y las quita al elegir la de un intento. Quitar una no cambia los intentos ya apuntados: cada uno lleva su propio texto (5.4). |
| `unidad_agarre` | `"puños"` o `"cm"` | Global. En la v1 siempre es `puños`: no hay pantalla para cambiarla (decisión 18). |
| `temporada_mes_inicio` | entero 1–12 | `9`: la temporada va de septiembre a agosto (decidido). Se llama por los dos años: «2026-27». Editable. |

### 4.2 Ejercicio (catálogo)

| Campo | Tipo | Notas |
|---|---|---|
| `nombre` | texto | Único sin tener en cuenta mayúsculas, acentos ni signos. |
| `tipo` | enumerado | `gym`, `carrera`, `salto_carrera`, `salto_sin_carrera`, `multisaltos`, `salto_altura`, `pertiga`, `lanzamiento`. |
| `seccion` | enumerado | **Derivado** del tipo, no se guarda: `gym→gym`, `carrera→carrera`, `salto_carrera/salto_sin_carrera/multisaltos→horiz`, `salto_altura/pertiga→vert`, `lanzamiento→lanz`. |
| `descanso_s` | entero | Descanso sugerido. En gimnasio, el de cada predefinido está en el anexo A: `180` en los multiarticulares con barra y `120` en los demás. Al crear uno, `120` de partida. |
| `predefinido` | booleano | `true` si viene con la app. Los predefinidos no se borran, se archivan. |
| `archivado` | booleano | Oculto en la lista, pero el historial lo conserva. Su nombre sigue ocupado. El usuario archiva y recupera los que ha creado; uno que nunca se ha usado (ni en un entreno, ni en una marca, ni como base) se borra del todo. |
| `base_id` | id o `null` | Si es una variante («Salto de longitud con plataforma 10 cm»), el `id` de la **base de su familia**. **Cada variante es un ejercicio distinto**, con sus propios PR. |

Campos según el tipo:

- **`gym`:** `tipo_gym` (`carga`, `transicion`), `modalidad` (`peso_libre`, `maquina`, `calistenia`) y `rm_propio` (abajo). En pantalla, `tipo_gym` se llama «Con carga o transición»; en los datos no puede llamarse `tipo`, porque ese campo ya dice si es de gimnasio, carrera… Los de transición no se miden: se registran, pero sin peso, sin PR y sin `rm_propio`. El catálogo no dice qué ejercicio es principal: eso se decide en cada entreno.
- **`carrera`:** hay **un único** ejercicio, «Series y rodajes» (`pre:series-rodajes`). La distancia no es un ejercicio: es un dato de cada serie.
- **`salto_carrera`, `salto_sin_carrera`, `multisaltos`:** `apoyos_defecto` (entero).
- **`salto_altura`, `pertiga`:** `apoyos_defecto`, `altura_inicial_cm`, `paso_cm` (5 en altura, 10 en pértiga). Al crear uno, la altura inicial es 170 en altura y 340 en pértiga.
- **`lanzamiento`:** `pesos_g` (lista de pesos que ofrece, incluidos los que añade el usuario), `peso_defecto_g`, `gesto_defecto`, `paso_g`. Al crear uno, el paso es el del artefacto elegido (peso, disco y martillo, 250; jabalina, 50; balón, 500) o, si no es ninguno, 250.

**Familias, de un solo nivel.** Una familia es una base (`base_id: null`) y sus variantes. `base_id` solo puede apuntar a una base: una variante nunca cuelga de otra variante. «Partir de un ejercicio existente» copia sus datos, también `rm_propio`, y cuelga el nuevo de la base de esa familia. Ejemplo: si partes de «Sentadilla profunda», que es variante de «Sentadilla a 90°», la nueva también cuelga de «Sentadilla a 90°». Si al crearlo le cambias el tipo, deja de ser variante (`base_id: null`).

**`rm_propio` («% sobre el RM de»).** Booleano. De qué ejercicio sale el RM para los %. Solo en `gym` con `tipo_gym: "carga"`.

- `false` (de partida): del RM de su **base**. Ejemplo: sentadilla profunda al 60 % del RM de la sentadilla a 90°.
- `true`: del suyo. Ejemplo: la sentadilla en multipower, porque en una máquina los kg no se parecen.
- Un ejercicio sin `base_id` va siempre sobre sí mismo: el campo no se usa y se guarda `false`. Tampoco se usa si la base es de transición, que no tiene RM.
- No hay cadenas: una base no cuelga de nadie.
- El PR sigue siendo de cada ejercicio (sección 7).

### 4.3 Ciclo y SemanaCarga

- **Ciclo:** `nombre` («Mesociclo invierno»), `fecha_inicio`, `fecha_fin` o `null`.
- **SemanaCarga:** `ciclo_id` o `null`, `fecha_inicio` (siempre un lunes), `tipo` (uno de `ajustes.tipos_semana`), `nota`.
- Las semanas **las define el usuario a mano**. No hay cálculo automático del tipo.
- **La semana de una sesión no se guarda: se deduce de su `fecha`.** Se toma el lunes de esa fecha y se busca la `SemanaCarga` con ese `fecha_inicio`, que **debe ser única**. Si cambias la fecha de una sesión, cambia de semana sola.
- Si esa semana aún no existe, la sesión es válida pero no entra en el Resumen hasta que se cree (la pantalla de Inicio ya pregunta al empezar la semana). Excepción: al guardar un entreno **añadido a posteriori** o **editado** (4.4.1) cuya semana no existe, la app la crea en la misma transacción con el **tipo sugerido** (el siguiente al de la semana anterior, como en Inicio). El usuario lo cambia desde la etiqueta del calendario.

**Ciclos deducidos.** Ninguna pantalla crea un `Ciclo`: la app los deduce de las semanas, en orden, y no los guarda.

- Empieza un ciclo al **volver al primer tipo** de `tipos_semana` (Carga 1) después de haber pasado por otro, o tras **cuatro semanas seguidas sin definir**.
- Nada más lo corta, porque las semanas cambian según las competiciones: Carga 1, Carga 2, Descarga, Carga 3 y Descarga son un solo ciclo. Dos Carga 1 seguidas, también.
- **Nombre:** el mes en que cae la mayor parte de sus días; si empatan, el primero. Mientras es más corto que la lista de tipos, se cuenta como si fuera a durar tantas semanas como tipos hay. Así el nombre no cambia a mitad. Ejemplo: uno que empieza el 23 nov se llama «Diciembre» desde el primer día (20 días contra 8).
- **Un `Ciclo` guardado manda** sobre los deducidos en las semanas que abarca. Si no tiene `fecha_fin`, termina con esa misma regla y ya no vuelve; si no, duraría para siempre.
- Las semanas que aún no han empezado no cuentan, aunque ya tengan tipo.

### 4.4 Sesion

| Campo | Tipo | Notas |
|---|---|---|
| `fecha` | `AAAA-MM-DD` | |
| `titulo` | texto | Obligatorio al guardar. Es la **clave de comparación** entre semanas («Pierna + saltos»). En un día de test sin título se guarda «Test». |
| `estado` | `"borrador"` o `"guardada"` | Solo puede haber **un borrador**. |
| `inicio_ms`, `fin_ms` | enteros | `fin_ms` es `null` mientras es borrador. |
| `duracion_s` | entero o `null` | Se calcula y se guarda al terminar (`fin − inicio`). En un entreno añadido a posteriori la escribe el usuario y puede quedar en `null` (4.4.1). |
| `es_dia_test` | booleano | Etiqueta de la sesión. En carrera, saltos y lanzamientos, con la etiqueta activa, el usuario marca cada test **después de confirmar la serie**; las series nacen con `es_test = false`, porque las de calentamiento no son test. En carrera, una serie con vallas no se puede marcar (7, regla 6); en saltos y lanzamientos, un nulo, un fallo o una altura pasada, tampoco. **En gimnasio, el test se activa por ejercicio** (`es_test`, 4.5) y solo cuenta en un día de test. **Para PR y Marcas cuenta el `es_test` de cada serie.** |
| `comentario` | texto | Libre. |
| `rpe` | entero 1–10 o `null` | RPE de la sesión, opcional. |
| `secciones` | lista ordenada | El orden de la lista es el orden en que las añadió el usuario. Cada elemento: `{ tipo, ejercicios: [EjercicioEnSesion] }`. Una sección solo existe si tiene algún ejercicio. |

El temporizador de descanso es **de la sesión**, no de cada pantalla. Es estado de ejecución: no se guarda (solo se guarda el `descanso_s` de cada ejercicio).

### 4.4.1 Editar, añadir a posteriori y borrar entrenos

**Editar un entreno guardado.** Un entreno guardado, tocado en Inicio o en el Resumen, se abre primero para **verlo** (sección 8, «Ver un entreno»). Con «Editar», arriba a la derecha, pasa a la pantalla Sesión en **modo edición**; al guardar o salir se vuelve a verlo y, si se borra, a donde se estaba antes. «Corregir en el entreno», en Marcas, va directo a la edición. Se trabaja sobre una **copia de trabajo** en memoria:

- La copia **no se autoguarda** y la sesión sigue `guardada` mientras tanto: no es un borrador ni cuenta como «entreno en curso». Puede haber a la vez un entreno en curso y una edición.
- Se puede cambiar lo mismo que en un entreno en curso (título, ejercicios, series, día de test, comentario, RPE) y además la **fecha, la hora de inicio y la duración**. Nunca a un día futuro ni a una hora posterior a ahora.
- Cambiar la fecha o la hora mueve `inicio_ms` y `fin_ms` juntos (la duración no cambia). Cambiar la duración mueve `fin_ms`.
- **«Guardar cambios»** aplica las reglas de terminar: título obligatorio, lo `pendiente` pasa a `no_realizada` (con el mismo aviso) y las secciones vacías desaparecen. Sube `actualizado_en`. La sesión, los `pr` recalculados, las referencias que cambien (4.6) y la semana nueva, si hace falta (4.3), se escriben en **una sola transacción** (sección 7, regla 5).
- **«Descartar cambios»** tira la copia y deja la sesión como estaba. Salir con cambios sin guardar (flecha atrás, otra pestaña) pide confirmación.
- Si la app se cierra durante la edición, los cambios se pierden; la versión guardada queda intacta.

**Añadir un entreno a posteriori.** En la lista de un día (hoy o anterior; nunca futuro) hay un botón «Añadir entreno este día». Pide una **hora de inicio aproximada**, que se puede cambiar: por defecto las 18:00 o, si el día es hoy y aún no son las 18:00, la hora actual redondeada al cuarto de hora anterior. Crea un **borrador** con esa `fecha` y ese `inicio_ms` (y `creado_en` = ahora):

- Es el entreno en curso: se autoguarda y **solo puede haber uno** (4.4). Si ya hay otro en curso, la app pide terminarlo o descartarlo antes de empezar este.
- Un borrador con `inicio_ms` anterior a su `creado_en` es **a posteriori** (en uno en directo son iguales). No lleva cronómetro de duración; al terminarlo, el usuario escribe la duración si la sabe. `fin_ms = inicio_ms + duracion_s`; si la deja vacía, `duracion_s` es `null` y `fin_ms = inicio_ms`.
- Referencias vigentes, columna «anterior» y PR se calculan con su fecha y su hora, como en cualquier sesión: un entreno del 2 de diciembre usa el RM que había el 2 de diciembre.

**Borrar un entreno guardado.** En modo edición hay un enlace rojo «Borrar entreno». Pide confirmación diciendo cuál y que no se puede deshacer (por ejemplo: «Se borrará «Velocidad» del miércoles, 2 dic. No se puede deshacer.»). Se borra la sesión, las referencias que venían de sus series se quedan como marcas sueltas (4.6) y se recalculan los PR, todo en una transacción. Como en 11.2, una fusión posterior con una copia antigua lo hace reaparecer.

### 4.5 EjercicioEnSesion

Campos comunes: `ejercicio_id`, `nombre` (copia), `descanso_s`, `series` (o `bloques` en carrera). Campos propios en la sección 5.

**`rm_de_id` en gimnasio.** Al añadir el ejercicio al entreno se guarda **ya resuelto** de qué ejercicio sale el RM: el `base_id` si sus % van sobre su base (`rm_propio: false`, 4.2) y, si no, su propio `ejercicio_id`. Nunca es `null`, tampoco en transición (donde no se usa). De ese ejercicio salen el peso planeado (5.1), la intensidad media (sección 8) y todo lo que Gimnasio enseña con %. Así, cambiar el ajuste en el catálogo después no altera los entrenos ya hechos.

**`es_test` en gimnasio.** Booleano: el usuario dice que ese ejercicio es un test en este entreno. Nace en `false`, y en los de transición lo es siempre. Solo cuenta si la sesión es un día de test. Al terminar, `es_test` pasa a la **única serie** de la que sale el estimado (4.6).

- **Apagar el test no borra nada.** Al apagar el interruptor o el día de test, los `rir` apuntados se conservan sin enseñarse y vuelven al encenderlo. Mientras está apagado no se crea marca. Si el entreno ya tenía la suya, queda suelta, con el aviso de siempre (4.6).
- Si el mismo ejercicio sale dos veces en el entreno, es **un solo test**: el interruptor vale para las dos.

Un mismo ejercicio puede aparecer dos veces en una sección (Salto de longitud con 12 apoyos y luego con 8): son dos `EjercicioEnSesion` con el mismo `ejercicio_id`.

### 4.6 Referencia

Una `Referencia` es un valor con el que la app **compara** (el PR y la diferencia con tu mejor marca, en todas las secciones) o **calcula** (los pesos por %, solo en gimnasio). Sale de un test o la escribe el usuario a mano.

| Campo | Notas |
|---|---|
| `seccion` | `gym`, `carrera`, `horiz`, `vert` o `lanz`. |
| `clave` | La clave de la sección 7 (gimnasio: `ejercicio_id`; carrera: `distancia_m|clavos`). |
| `valor` | En la unidad base de la sección: kg (gimnasio), centésimas (carrera), cm (saltos y lanzamientos). |
| `metodo` | `real`, `epley`, `epley_rir` o `manual`. En un test de gimnasio, cuál de los tres RM se usa (ver abajo). En los tests de las demás secciones, siempre `real`. **`manual` es una marca escrita a mano.** También lo es cualquier marca sin enlace desde que el usuario cambia a mano su valor, su fecha o su clave. |
| `test_gym` | Lo hecho en un test de gimnasio: `{ real: {kg, reps}, estimado: {kg, reps, rir} }`. `real` es la serie más pesada y `estimado`, la elegida; en calistenia, `estimado` es `null`. Todo el campo es `null` en las demás secciones, en las `manual` y si no se sabe de qué serie salió. |
| `elecciones` | Lista de `{metodo, desde_ms}`: con qué RM se calculan los % y desde cuándo. La primera lleva `desde_ms: null` («desde el test»). `valor` y `metodo` son los de la última. Vacía si `test_gym` es `null`. |
| `reps_test` | Repeticiones de la serie enlazada (gimnasio). `null` si `metodo` es `manual`. |
| `serie_id` | La serie de la que viene. `null` si se escribió a mano o si perdió su serie (marca suelta). |
| `origen` | `entreno`, `test` o `competicion`. En las manuales, `entreno` por defecto; el usuario puede elegir `test` o `competicion`. |
| `fecha` | Fecha de la marca. `null` si no la recuerda: entonces cuenta como anterior a todo. |
| `nota` | Texto libre o `null`. |

**Marcas previas (a mano).** El usuario puede escribir su mejor marca actual de cualquier clave (por ejemplo, 7,48 s en 60 m con clavos) en una pantalla de marcas, y editarla o borrarla. Esa marca **cuenta como la mejor hasta que un registro la mejore**; es la «marca anterior» para el PR (sección 7), pero **nunca se marca como PR** ella misma. Si no dice otra cosa, se registra como `entreno`. También se escriben a mano las marcas **con vallas**: hasta la v1.2 es la única forma de apuntar una de competición.

**Los tres RM de un test de gimnasio.** Se redondean a 0,25. Ejemplo con 3 × 110 kg y RIR 1:

| RM | `metodo` | Cálculo | Ejemplo |
|---|---|---|---|
| Real | `real` | los kg de la serie más pesada | 110 kg |
| Estimado sin RIR | `epley` | `kg × (1 + reps / 30)` | 121 kg |
| Estimado con RIR | `epley_rir` | `kg × (1 + (reps + rir) / 30)` | 124,75 kg |

- Si las repeticiones que cuentan son 1, el estimado son los kg (Epley daría un 3 % de más). Con 1 repetición y RIR 2 sí se estima: 1 × 100 kg → 110 kg.
- Con RIR 0 los dos estimados coinciden: se enseña uno solo.
- **En calistenia solo hay RM real:** `kg` es el lastre y Epley no cuenta el peso corporal. Tampoco se enseñan ahí «+ RIR», «mi 80 %» ni la tabla de porcentajes.

El PR de gimnasio **sale del test** (sección 7). **Al terminar el entreno** (o al guardar los cambios de una edición), por cada **ejercicio** de gimnasio en test que aún no tenga su `Referencia` ni la recupere (ver más abajo), la app propone crear **una sola**, ya decidida:

- **De qué serie sale el estimado:** la más pesada; si empatan, la de más repeticiones; si siguen empatadas, la que tiene RIR y, si no, la última. Esa serie lleva `es_test` y es la de `serie_id`.
- **Qué RM se usa:** lo último que eligió el usuario en ese ejercicio; la primera vez, el estimado (con RIR si lo hay). Solo cuenta como elección si había algo que elegir.
- El usuario puede cambiar las dos cosas o no guardar el test.

Se escribe en la misma transacción que el entreno y los `pr`. Si no la crea, ese ejercicio no cuenta para el PR. En carrera es por serie, sin nada que estimar: una serie `hecha` con `es_test = true` propone crear la `Referencia` de esa distancia y calzado, con `metodo: "real"` y `reps_test: null`. Y en saltos horizontales, la de ese ejercicio, esos apoyos y ese calzado, con el `valor` en cm; en verticales, la de ese ejercicio, esos apoyos y ese calzado, con la altura salvada; en lanzamientos, la de ese ejercicio, ese peso y ese gesto.

**Referencia vigente.** Todo cálculo que use una referencia (peso planeado e intensidad media, en gimnasio) usa la **vigente para esa sesión**: la más reciente de las que cuentan para ella.

*Cuentan para una sesión:*

- las de `fecha` anterior a la suya, y las de `fecha: null`, que son anteriores a todo;
- las **escritas a mano** (`metodo: "manual"`) con su misma `fecha`, a cualquier hora: una marca escrita a mano cuenta en **todos** los entrenos de su día, también en el que está en curso, y en los posteriores;
- las demás de su misma `fecha` (las que vienen de un test), si su **momento** es anterior al inicio de la sesión (ver abajo).

*La más reciente* es la de `fecha` posterior. Si hay varias de la misma fecha: entre las de test, la de momento posterior; entre las escritas a mano, la de `creado_en` posterior; y si queda una de cada, la que se escribió después (`creado_en`).

Ejemplo: llegas sin RM, a mitad del entreno escribes 120 kg y luego haces un test de 125. Ese entreno se calcula con 120, también si lo abres meses después; el del día siguiente, con 125.

Otro ejemplo: si en enero subes la sentadilla de 120 a 130 kg, las sesiones de diciembre siguen calculándose con 120 y el Resumen de diciembre no cambia. Para saber si hay **PR** se compara con la mejor de las referencias que cuentan para esa sesión, sea cual sea su fecha.

**Momento de una referencia el mismo día.** Solo hace falta para las que no están escritas a mano. Si viene de una serie, su momento es el `inicio_ms` de la sesión de esa serie: es anterior a las sesiones de ese día que empezaron después. Si ha perdido su serie (marca suelta), es su `creado_en`. Motivo: en un entreno añadido a posteriori, `creado_en` es de hoy aunque el test fuera hace días; con `creado_en`, un test del 2 de diciembre a las 10:00 no contaría para otro entreno de ese día a las 18:00. Si un entreno tiene varias marcas del mismo ejercicio (de antes del esquema 6), tienen el mismo momento: la vigente es la mejor, con el RM que cada una tuviera elegido entonces.

**Cambiar de RM vale desde ese momento.** Al cambiar en Marcas entre real y estimado se añade una elección:

- Cada sesión usa la última elección con `desde_ms` anterior o igual a su `inicio_ms`. Los entrenos **guardados** siguen con el RM que tenían, aunque se abran o se editen después.
- `desde_ms` es el `inicio_ms` del entreno en curso o, si no hay, ahora. Así el entreno en curso sí cambia, como con una marca escrita a mano (ver más abajo).
- Si el entreno en curso es **a posteriori**, `desde_ms` es ahora: contar desde su inicio cambiaría entrenos ya guardados. Ese entreno sigue con el RM que valía en su fecha.
- **Solo queda una elección por cada RM que usó algún entreno.** Si se cambia otra vez sin haber entrenado entre medias, la última sustituye a la anterior; volver al RM de antes no deja rastro.
- **Corregir cuándo empezó un entreno guardado no le cambia el RM.** Al mover su hora o su día, se ajustan los `desde_ms` para que él y todos los demás conserven el que tenían. Si queda antes del test, esa marca ya no cuenta para él.
- **Corregir un error es otra cosa:** cambiar los kg, las reps o el RIR del test, o de qué serie sale el estimado, recalcula **todas** las elecciones y, con ellas, los entrenos posteriores, con el aviso de siempre (7, regla 5).

Ejemplo: test del 10 dic de 3 × 110 con RIR 1, con el estimado con RIR (124,75 kg). El 22 dic, a mitad de un entreno, se cambia a real. El del 12 dic sigue con 124,75; el del 22 y los siguientes, con 110. Si luego se corrige a 112,5 kg, el del 12 pasa a 127,5 y el del 22, a 112,5. Si el del 22 empezó en realidad 10 minutos antes, sigue con su RM: el cambio a real se mueve con él.

**Referencias que vienen de una serie (`serie_id`).** Siguen a su serie y, en gimnasio, a **todo su ejercicio**:

- **En gimnasio,** cambiar cualquier serie del ejercicio puede cambiar el RM real, y cambiar la elegida, los estimados. Si la elegida desaparece y quedan otras hechas con kg, la marca pasa a la que tocaría de partida. Solo queda suelta si no queda ninguna o si el ejercicio deja de ser un test. Si ya no hay RIR, `epley_rir` pasa a `epley`.
- **Varios tests del mismo ejercicio en un entreno** (de antes del esquema 6): cada marca sigue solo a su serie.
- Si se edita la serie y sigue siendo un test válido (`es_test`, `hecha`, con valor), la referencia se recalcula (carrera: el tiempo; saltos horizontales y lanzamientos: la distancia; saltos verticales: la altura) y toma la clave de la serie: si cambias la distancia que se corre, los apoyos, el calzado, el peso o el gesto, cambia su clave.
- Su `fecha` es siempre la de su sesión: si mueves la sesión de día, la referencia se mueve con ella.
- Si la serie deja de existir (se borra la serie, su ejercicio o la sesión) o deja de ser un test válido, la referencia **pierde el enlace** (`serie_id: null`) y se queda como **marca suelta**, con su valor, fecha, origen y método. La app lo dice al guardar (por ejemplo: «Tu marca de sentadilla de 125 kg ya no viene de ningún entreno. Sigue en Marcas, donde puedes corregirla o borrarla.»). Así un cambio nunca se lleva una marca sin avisar.
- **Si se vuelve a encender el test, recupera su marca suelta,** con su `nota` y sus `elecciones`, y no se crea otra. Vale para todas las secciones. Una suelta no guarda de qué entreno era: se reconoce por ser del mismo día y de la misma clave, y por valer justo lo que da el test. Si entretanto se corrigió la serie, ya no se reconoce y se propone una nueva.
- Una marca suelta **no es una marca escrita a mano**: conserva su `metodo`, su `test_gym` y sus `elecciones`, así que perder su serie no la hace contar en el entreno del que salió. Pasa a `manual` si el usuario la corrige.
- **En Marcas,** de una referencia enlazada se puede cambiar el RM con el que se calculan los % (gimnasio), de qué serie sale el estimado (gimnasio, como corrección) y la `nota`, y se puede borrar. El valor, la fecha y la clave se corrigen en su entreno, y la referencia los sigue: así el entreno y la marca no se separan.
- **En Marcas sale también la mejor marca de cada clave hecha en un entreno** (menos en gimnasio, donde solo cuentan los tests), con su fecha y un enlace al entreno y a la serie de la que sale, para corregirla allí si se apuntó mal. Sale aunque no haya ninguna `Referencia` de esa clave. Se calcula: no se guarda.
- Lo que depende de ella en sesiones posteriores (pesos planeados, intensidad media, PR) cambia con ella: es lo que se busca al corregir un error. La app lo avisa antes de guardar (sección 7, regla 5).

**Un test no cambia su propia sesión.** Si en un entreno haces un test de sentadilla que sube el RM de 120 a 125 kg, los pesos planeados de ese mismo entreno siguen calculándose con 120. La marca del test se aplica desde la sesión siguiente, aunque sea del mismo día.

**Una marca escrita a mano sí cambia la sesión en curso,** si cuenta para ella y pasa a ser la vigente. Como el peso planeado no se guarda (5.1), se recalcula en todas las series del entreno que van en %: las `pendiente` proponen el peso nuevo, y las `hecha` conservan sus `kg` y sus `reps`, pero se comparan con el peso nuevo (color, diferencia e intensidad media).

### 4.7 Competicion (reservada, v1.2)

`fecha`, `prueba` (`ejercicio_id`), `resultado` (con la misma forma que una serie de ese tipo, o `null`), `viento_dms` (solo 100, 200, longitud y triple; no lanzamientos), `calentamiento`, `sensaciones`, `comentario`. Su semana se deduce de la fecha, como en las sesiones.

Tiene que servir para dos cosas:

1. **Marcarla antes en el calendario:** solo `fecha` (puede ser futura) y `prueba`, sin resultado (`null`).
2. **Completar después el resultado.** Entonces crea una marca con `origen: "competicion"`.

No se implementa en la v1 ni cambia sus datos, pero el modelo de series ya la admite.

---

## 5. Series por sección

Campos comunes a **todas** las series: `id`, `estado`, `es_test` (booleano), `nota` (texto o `null`), `pr` (booleano, sección 7).

### 5.1 Gimnasio (`gym`)

| Campo | Notas |
|---|---|
| `reps_plan` | Repeticiones planeadas. |
| `modo_plan` | `"pct"` (porcentaje del RM) o `"kg"`. |
| `valor_plan` | Un porcentaje o unos kg, según el modo. |
| `reps`, `kg`, `rpe` | Lo realmente hecho. `null` hasta confirmar la serie. En ejercicios de transición, `kg` es `null`. En calistenia, `kg = 0` es peso corporal y un número mayor son los kg de lastre. **Con mancuernas, `kg` es el peso de cada una**, no el del par: con dos de 20 kg se guarda `20`. |
| `rir` | Cuántas repeticiones más podría haber hecho, de 0 a 4. `null`: no lo apuntó, que no es lo mismo que 0. Solo en series `hecha`, y se apunta en los ejercicios en test (4.5). No se mezcla con el `rpe`: son dos datos distintos. |

Peso planeado: si `modo_plan = "kg"`, es `valor_plan`. Si `modo_plan = "pct"` y hay `Referencia` vigente (4.6) del ejercicio de `rm_de_id` (4.5), es `redondear_a_2.5(RM × valor_plan / 100)`. Si `modo_plan = "pct"` y **no** hay referencia vigente, **no se propone peso** y la pantalla muestra «—»: un 80 % no son 80 kg. Se calcula, no se guarda. Los borradores de edición de la fila del boceto (`dReps`, `dKg`) son estado de pantalla y **no se guardan**.

### 5.2 Carrera (`carrera`)

Estructura del ejercicio: `superficie` (`"pista"` o `"calle"`) y `bloques`, cada uno con `intensidad_pct`, `recuperacion_bloque_s` y `series`.

`intensidad_pct` es la **sensación de esfuerzo** que el usuario le pone al bloque. Es un dato: no entra en ningún cálculo. Solo decide si la diferencia entre dos semanas lleva color (8). Un 85 % no es «tu marca ÷ 0,85».

| Campo de la serie | Notas |
|---|---|
| `distancia_m` | La escribe el usuario; no hay lista fija. |
| `tiempo_cs` | `null` hasta hacerla. En una serie `hecha`, `null` es «hecha sin apuntar el tiempo» (6). |
| `objetivo_cs` | Lo pone el usuario, si quiere. `null`: la serie no tiene objetivo. La app no lo calcula nunca. |
| `recuperacion_s` | 0–1200. |
| `rpe` | Entero 1–10 o `null`. Opcional. No sale en el boceto de Carrera; está en el menú de la serie, como en gimnasio. |
| `clavos` | |
| `vallas` | `null` o `{ n, altura_mm, separacion_cm }`. |

**Objetivo.** Se pone en el bloque, uno por distancia («las de 150 m, a 21,00 s») y, con vallas, uno por distancia y vallas («las de 60 m vallas, a 9,10 s»), y se guarda en el `objetivo_cs` de cada serie: el bloque no tiene campo propio. Se puede cambiar en una sola serie. Como vive en la serie, ponerle hoy otro objetivo a un bloque no cambia los entrenos pasados.

**Color de una serie hecha.** Solo si tiene objetivo y tiempo y no es un test, y en los dos sentidos: ir mucho más rápido también es salirse. Un test se corre a tope: no lleva color, y su resultado es el PR.

| Diferencia con el objetivo | Color | Con 21,00 s |
|---|---|---|
| hasta un 2 %, incluido | verde | de 20,58 a 21,42 s |
| más de un 2 % y hasta un 5 %, incluido | ámbar | de 19,95 a 20,57 s y de 21,43 a 22,05 s |
| más de un 5 % | rojo | hasta 19,94 s y desde 22,06 s |

Se calcula con enteros, sin redondear el porcentaje: verde si `|tiempo_cs − objetivo_cs| × 100 ≤ 2 × objetivo_cs`; ámbar si `≤ 5 ×`. El color va siempre con la diferencia escrita, para no depender solo de él.

### 5.3 Saltos horizontales (`horiz`)

| Campo | Notas |
|---|---|
| `apoyos` | Apoyos de la carrera de aproximación. En multisaltos, nº de saltos. `0` si es sin carrera. |
| `distancia_cm` | `null` si es nulo o aún pendiente. |
| `clavos` | |

Estructura del ejercicio: `objetivo_cm` (o `null`). Sin viento y sin RPE por intento.

**Objetivo.** Lo pone el usuario, si quiere; la app no lo calcula ni lo rellena sola. Es de todo el ejercicio: para 12 y 8 apoyos, dos `EjercicioEnSesion`.

**Color de un intento.** Solo si está `hecha`, tiene objetivo y no es un test. Pasarse nunca es malo, al revés que en carrera:

| Distancia frente al objetivo | Color | Con 6,45 m |
|---|---|---|
| Igual o más | verde | desde 6,45 |
| Hasta un 3 % menos | ámbar | de 6,26 a 6,44 |
| Menos que eso | rojo | hasta 6,25 |

Se calcula con enteros: ámbar si `(objetivo_cm − distancia_cm) × 100 ≤ 3 × objetivo_cm`. El color va siempre con la diferencia escrita.

### 5.4 Saltos verticales (`vert`)

| Campo | Notas |
|---|---|
| `altura_cm` | Altura del listón. No es una marca hasta que el intento es `salvado`: un intento pendiente, fallado o pasado también la lleva. |
| `apoyos`, `clavos` | |
| `pertiga` | Texto copiado de `ajustes.pertigas`, o `null`. Solo en pértiga. |
| `agarre` | Número o `null`. Solo en pértiga, de medio en medio. La unidad es `ajustes.unidad_agarre`. |

Estructura del ejercicio: `objetivo_cm` (o `null`) y `paso_cm`, lo que sube el listón. El objetivo lo pone el usuario, si quiere, y se cumple al salvar esa altura o una mayor. Sin colores de acierto: cada intento ya dice si se salvó (verde) o no (rojo).

**Con qué se empieza.** La app propone los apoyos de la última vez (la primera, los del catálogo) y la altura en la que se empezó la última vez **ese ejercicio con esos apoyos**, con su paso, su calzado, su pértiga y su agarre, porque con otra carrera se salta otra altura. Si nunca se ha hecho así, la altura y el paso del catálogo y el calzado de la última vez (con clavos, si no hay ninguna). El usuario puede cambiarlo todo.

**Qué intento toca.** Tras salvar o pasar, la altura sube `paso_cm`; tras un fallo, se repite; tras 3 fallos seguidos en la misma altura, se acaba el ejercicio. La pantalla lo avisa y deja seguir: «+ Intento» añade otro a esa altura, y al salvar alguno vuelve a proponer.

El intento que toca **no se guarda hasta que el usuario lo toca**: se calcula con los anteriores, del último copia los apoyos, el calzado, la pértiga y el agarre, y sale solo en el último ejercicio en el que se ha saltado. Así, al corregir un resultado cambia solo, y al terminar no quedan intentos que nadie pensaba hacer. Al editar un entreno guardado no se propone ninguno.

### 5.5 Lanzamientos (`lanz`)

| Campo | Notas |
|---|---|
| `peso_g` | Peso del artefacto **de este intento** (puede cambiar dentro de un mismo ejercicio). |
| `gesto` | `"completo"` o `"parado"`, también por intento. |
| `distancia_cm` | `null` si es nulo o pendiente. |

Estructura del ejercicio: `objetivo_cm` y `objetivo_peso_g`, que la app pone y quita a la vez. **El objetivo solo vale para ese peso**; con otro peso no se compara. Lo pone el usuario, si quiere, y los colores son los de saltos horizontales (5.3).

**Con qué se empieza.** La app propone el peso y el gesto con los que se empezó la última vez ese ejercicio; si nunca se ha hecho, los del catálogo. Dentro de un ejercicio se pueden mezclar: en una pirámide de pesos, cada lanzamiento lleva el suyo.

**La lista de pesos** (`pesos_g`, 4.2) se amplía al elegir un peso (en un lanzamiento, en el objetivo o en una marca a mano) con «+ Otro peso», y se guarda en el ejercicio del catálogo. Se recorta en el lanzamiento. Quitar uno no cambia los lanzamientos ya apuntados; si era el de partida, pasa a serlo el más cercano. El último no se puede quitar. Se escribe en kg; un entero de 100 o más son gramos («800»).

### Ejemplo: una serie de cada tipo

```json
{ "id": "…", "estado": "hecha", "es_test": false, "nota": null, "pr": false,
  "reps_plan": 5, "modo_plan": "pct", "valor_plan": 80, "reps": 5, "kg": 95, "rpe": 7, "rir": null }

{ "id": "…", "estado": "hecha", "es_test": false, "nota": null, "pr": true,
  "distancia_m": 60, "tiempo_cs": 742, "objetivo_cs": null, "recuperacion_s": 180, "rpe": null, "clavos": true, "vallas": null }

{ "id": "…", "estado": "nulo", "es_test": false, "nota": "Pisé la tabla", "pr": false,
  "apoyos": 12, "distancia_cm": null, "clavos": true }

{ "id": "…", "estado": "salvado", "es_test": false, "nota": null, "pr": false,
  "altura_cm": 180, "apoyos": 9, "clavos": true, "pertiga": null, "agarre": null }

{ "id": "…", "estado": "hecha", "es_test": true, "nota": null, "pr": true,
  "peso_g": 6000, "gesto": "completo", "distancia_cm": 1481 }
```

---

## 6. Estados

El campo se llama **`estado` en todas las series** (en el boceto cada pantalla lo llamaba distinto: `e`, `r`).

| Sección | Valores válidos |
|---|---|
| `gym`, `carrera` | `pendiente`, `hecha`, `no_realizada` |
| `horiz`, `lanz` | `pendiente`, `hecha`, `nulo`, `no_realizada` |
| `vert` | `pendiente`, `salvado`, `fallo`, `pasado`, `no_realizada` (en pantalla: O, X, –) |

Reglas:

- **Al guardar el entreno**, todo lo `pendiente` pasa a `no_realizada` (la app avisa antes de hacerlo).
- `nulo` exige `distancia_cm: null`. `hecha` y `salvado` exigen su valor, salvo en carrera: `distancia_cm > 0` en saltos y lanzamientos, `altura_cm > 0` en verticales, y en gimnasio `reps ≥ 1` con `kg ≥ 0` (o `kg = null` en transición).
- Lo `no_realizada` no cuenta en ningún cálculo: ni volumen, ni medias, ni PR, ni comparaciones.
- **En carrera, una serie puede estar `hecha` sin tiempo** (`tiempo_cs: null`): cuenta como serie hecha y suma sus metros, pero no da ninguna marca. No entra en medias, PR ni comparaciones (en el Resumen, sus metros van en el contexto en gris), y no puede ser un test. Se le puede apuntar el tiempo después.
- `pasado` (altura que el atleta decide no saltar) no cuenta como intento.

---

## 7. Claves de comparación y PR

Una marca solo se compara con marcas de **su misma clave**. La clave es un texto que se construye con ids, no con nombres.

| Sección | Clave | Mejor es… | Ejemplo |
|---|---|---|---|
| `carrera` | `distancia_m|clavos` (`1`/`0`); con vallas: `distancia_m|clavos|n|altura_mm|separacion_cm` | menor tiempo | `60|1` |
| `horiz` | `ejercicio_id|apoyos|clavos` (`1`/`0`) | mayor distancia | `pre:salto-longitud|12|1` |
| `vert` | `ejercicio_id|apoyos|clavos` (`1`/`0`) | mayor altura con `salvado` | `pre:salto-altura|9|1` |
| `lanz` | `ejercicio_id|peso_g|gesto` (`c`/`p`) | mayor distancia | `pre:lanz-peso|6000|c` |
| `gym` | `ejercicio_id` (solo tests) | mayor RM, comparando real con real y estimado con estimado (regla 7) | `pre:sentadilla` |

Reglas del PR:

0. La **superficie** (pista o calle) se guarda pero **no forma parte de la clave**: un 150 m en pista y otro en calle con clavos se comparan entre sí. La intensidad tampoco: un 150 m al 85 % y otro al 95 % con el mismo calzado se comparan entre sí.
1. **El PR se calcula al guardar** el entreno, sobre series `hecha` o `salvado` con valor válido. **En gimnasio solo pueden ser PR las series de test** (`es_test = true`): una serie normal, por pesada que sea, no lo es. El «posible nuevo PR» en series normales es una mejora futura (sección 14).
2. Una serie es PR si **mejora estrictamente** la mejor marca anterior de su clave (en sesiones guardadas anteriores o en las `Referencia` de esa clave, incluidas las escritas a mano). La **primera** marca de una clave **no** es PR: no hay con qué compararla. «Anterior» se ordena por `fecha` y, dentro del mismo día, por `inicio_ms`; entre las `Referencia`, son anteriores las que cuentan para esa sesión (4.6). Por eso una marca escrita a mano es anterior a todos los entrenos de su día: si llegas, escribes un RM de 120 y haces un test de 125, es PR.
3. Si varias series de la sesión mejoran el PR, solo se marca la mejor.
4. Test, entreno y competición **comparten el mismo PR**; solo cambia la etiqueta de origen. `origen` se deduce: `es_test → "test"`, si no `"entreno"`, y `"competicion"` para las que vengan de una competición.
5. Al terminar, editar, añadir a posteriori o borrar una sesión, o al cambiar una referencia, **se recalculan los `pr` de todas las sesiones** (todas las claves: es barato y no se escapa ninguna) y se escriben junto con el cambio en **una sola transacción**: o se guarda todo o nada. Si el cambio altera algo fuera de la sesión editada (los PR o los pesos de otros entrenos, o una marca que viene de sus series), la app lo enseña antes de guardar y pide confirmación (por ejemplo: «Al guardar: el 60 m del 9 dic pasa a ser PR (7,45 s). Tu marca de sentadilla baja de 125 a 120 kg; 2 entrenos posteriores calcularán sus pesos con 120.»). Si no altera nada fuera, guarda sin preguntar. Al escribir, corregir o borrar una marca en Marcas es igual, y los entrenos afectados se cuentan todos: pueden ser de ese mismo día o, si la marca no tiene fecha, de cualquiera.
6. Vallas: en entrenos, las series con vallas **no se marcan como PR** (el PR de vallas se mide solo en competición). Sí se comparan en el Resumen, con su clave completa. Una marca de vallas de competición se escribe a mano (4.6).
7. **Gimnasio: se compara lo mismo con lo mismo,** nunca según el RM que el usuario eligió para los %. Un test es PR si supera a **todos** los anteriores de ese ejercicio, uno a uno:
   - **«PR real»:** su RM real es mayor que el de todos.
   - **«PR estimado»:** si no es PR real, su estimado es mayor que el de todos. Con cada uno se compara con RIR solo si los dos lo tienen; si no, sin RIR en los dos.
   - Una marca `manual`, o una sin `test_gym`, cuenta como anterior en las dos comparaciones con su `valor`. Contra un test sin estimado (calistenia), solo se compara el real.
   - Hay una sola insignia por ejercicio. `pr` va en la serie con `es_test`; cuál de las dos es se calcula, no se guarda.
   - Las referencias `manual` nunca se marcan como PR (sección 4.6). **El PR es de cada ejercicio**, aunque sus % salgan del RM de otro (`rm_de_id`): un test de sentadilla profunda crea la marca de la sentadilla profunda, no la de la sentadilla a 90°.

---

## 8. Cálculos derivados (no se guardan)

Todos usan solo series `hecha` o `salvado`.

- **Volumen de gimnasio:** suma de `reps × kg` (sin ejercicios de transición). Con mancuernas cuenta el peso de una, que es lo que se guarda (5.1).
- **Intensidad media (gimnasio):** media de `kg / RM × 100` de las series que tienen `Referencia` vigente en la fecha de su sesión (sección 4.6). El RM es el del ejercicio de `rm_de_id` (4.5). Si ninguna la tiene: `null` y la pantalla muestra «—».
- **Distancia total de carrera:** suma de `distancia_m`, también de las series sin tiempo.
- **Diferencia con tu mejor marca (carrera):** `tiempo_cs` menos la mejor marca anterior a esa sesión con la misma clave, que es la misma con la que se compara el PR (7, regla 2). Sin marca anterior no se enseña. Es información: no da color.
- **Mejor y media de una serie comparable:** mejor = mínimo (tiempos) o máximo (marcas); media = media aritmética de las series de esa clave. Con una sola serie, mejor y media coinciden. **La media se muestra siempre.**
- **Media de saltos y lanzamientos:** solo sobre intentos válidos (los `nulo` no entran, pero se cuentan aparte) y de la misma clave: 12 apoyos con clavos y 8 sin ellos no se mezclan.
- **Alturas salvadas (%):** `salvado / (salvado + fallo)`. Los `pasado` no cuentan.
- **Notación de saltos verticales:** los resultados seguidos a una misma altura, como en una competición: «1,75 XO · 1,80 XXO · 1,85 –».
- **Ritmo por km:** `tiempo_cs / distancia_m × 10`, en segundos, junto al tiempo desde 1000 m («46:50 · 4:41 /km»). **El ritmo medio de varias series es el tiempo total entre la distancia total,** no la media de los ritmos. Las series sin tiempo no entran en el ritmo; la distancia total sí las cuenta, y la pantalla lo dice.

### Ver un entreno

Solo enseña: no guarda nada ni cambia ningún dato.

- **Cabecera:** título, fecha y tipo de semana. Debajo, lo que tenga dato: duración, distancia (si solo hay carrera) o volumen (si solo hay gimnasio), series y RPE. En un día de test, cuántos tests, sin distancia ni volumen. En un entreno mixto, sin distancia ni volumen. Después, el comentario.
- **Series:** las hechas, con los nulos y los fallos. No cuentan las `no_realizada`, las alturas `pasado` ni las transiciones.
- **Una tarjeta por cada clave de comparación** (sección 7), en el orden en que aparecen: en carrera, distancia, calzado y vallas; en gimnasio, el ejercicio. Las transiciones, en una línea al final de su sección.
- **Media y mejor:** como arriba. Una serie sin tiempo no entra en la media ni en el gráfico; un nulo ocupa su sitio. La mejor, en verde, salvo en gimnasio, donde no se marca ninguna. Con una sola serie no hay gráfico.
- **Saltos verticales:** una fila por altura con todos sus saltos y cuántos se salvaron: «1,80 m · O X O O · 3 de 4». En un entreno se puede repetir una altura ya salvada. Una altura `pasado` no cuenta como salto. En pértiga, encima va con qué pértiga y agarre se saltó («4,40 m · 140 lb · agarre 14,5 puños»), y la misma altura con otros va en otra fila.
- **Con qué se compara:** con el entreno del **mismo título** (sin mirar mayúsculas ni acentos) en la **misma carga del ciclo anterior**, la misma pareja que en los periodos. Con varios de ese título en la semana, por orden: el segundo con el segundo.
- **Un día de test** ni se compara ni sirve para comparar. Sin pareja, o sin esa clave en el otro entreno, no hay comparación ni aviso.
- **Qué se compara:** en carrera, saltos horizontales y lanzamientos, la media; en saltos verticales, la mejor altura; en gimnasio, las series escritas, sin juicio. Las medias se redondean antes de restar, como en el Resumen.
- **Color:** verde si mejora, ámbar si empeora. En carrera, solo si todas las series de las dos llevan la misma `intensidad_pct`; si no, gris.

### Detalle de una marca: periodos

| Periodo | Filas | Diferencia con… |
|---|---|---|
| **Ciclo** | Una por semana de carga del ciclo (4.3) | La misma carga del ciclo anterior. Si hay dos del mismo tipo, por orden; sin pareja, sin diferencia |
| **Último mes** | Las últimas 4 semanas, contando la actual | Sin diferencia |
| **Temporada** | Una por mes, de septiembre a agosto | El mes anterior; septiembre, con ninguno |

- **Se abre en Ciclo.** Último mes solo sale si no hay ninguno, en su lugar. Con las flechas ‹ › se va a ciclos y temporadas anteriores, hasta el primero que tiene algo de esa marca.
- **Cómo se llama un ciclo deducido:** como su mes. Si otro anterior ya se llama igual, con un 2 («Diciembre 2»); en pantalla, los de hace un año o más llevan el año.
- **Semanas sin tipo:** sus entrenos no salen en Ciclo; en los otros dos, sí.
- **Qué cifra enseña y compara cada fila:** la media; en carrera desde 1000 m y en Rodajes, el ritmo; en saltos verticales, la mejor altura.
- **Una semana o un mes sin series de esa marca no tiene fila.** Si solo tiene tests, sí: «Test · 18,10 s», en gris, sin media y sin diferencia. Con varios, el mejor (en Rodajes, el más largo). La diferencia es siempre con la semana o el mes que toca: si ahí no hubo series, no hay diferencia. Tampoco se busca más atrás.
- **Las cifras de todo el periodo** (ritmo, distancia y tiempo) suman lo mismo que las filas, sin los tests.
- **Los tests no entran en las cuentas de las filas ni en la línea del gráfico,** porque se hacen descansado, y tampoco las demás series de su misma clave en ese entreno. Sí cuentan en la mejor marca de arriba.
- **El gráfico va día a día** (2026-12-26): un punto por cada día con la cifra de la vista (media, ritmo o mejor altura), sobre un eje de calendario. Lo mejor, arriba.
  - Las series de ese día salen en puntos claros; en saltos verticales, no. Los nulos no salen, y un día sin ninguna marca tampoco. Dos entrenos del mismo día son un solo punto.
  - Otra línea, más fina, une lo mejor de cada día (2026-12-27). No sale en saltos verticales, donde el punto ya es lo mejor, ni en Rodajes, que juntan distancias; tampoco si ningún día tiene más de una serie.
  - Los tests van en morado y huecos, sin unirse a la línea. Si esa clave nunca se ha hecho fuera de un test, se unen entre sí.
  - Al tocar un día, debajo salen su fecha, la carga, la intensidad, la cifra y todas sus series (en pértiga, por pértiga y agarre), y «Ver el entreno». Se abre con el último.
- **La diferencia de una fila** es la que hay entre las dos cifras ya redondeadas, como se ven.
- **Color:** verde si mejora, ámbar si empeora, nunca rojo. En carrera, solo si todas las series de las dos semanas llevan la misma `intensidad_pct`; si no, gris. En Temporada, carrera va siempre en gris.
- **Rodajes:** una vista, no una clave. Junta las series de 3000 m o más sin vallas, de cualquier distancia y calzado. Arriba, el más largo de todos; si empatan, el último. Diferencias siempre en gris. En la lista de Marcas, una distancia de 3000 m o más tiene línea propia si tiene una `Referencia` o si se ha corrido 3 veces o más, con cualquier calzado y al menos un tiempo; las demás solo salen en la línea «Rodajes». El detalle es de una sola distancia: a otra se va desde la lista. Dentro se cambia el calzado, los apoyos, el peso, el gesto o, en vallas, la altura y la separación.
- **Saltos verticales:** sin media. La mejor altura salvada y cuántos saltos válidos de cuántos; y, por altura, el porcentaje y los intentos («45 % · 5/11») de **todos** los saltos del periodo, también los de un test. En pértiga, la mejor altura con cada pértiga y el agarre de ese salto (si se repite, el de la última vez): de siempre y también en los tests, como la mejor marca. No cambia con el periodo.

---

## 9. Comparación semanal (pantalla Resumen)

1. La semana mostrada se compara con la **semana de carga inmediatamente anterior** que tenga entrenos guardados (por `fecha_inicio`), sea del tipo que sea. Se rotula «Carga 2 vs Carga 1».
2. Dentro de cada sección se comparan **series iguales**: misma clave (sección 7). En gimnasio la clave es el `ejercicio_id`: «mejor» es la serie con mayor **1RM estimado** (`kg × (1 + reps / 30)`; con 1 repetición, los kg) y se muestra como `kg × reps` real (por ejemplo, «62 kg × 10»); «media» es la intensidad media, que va en gris. Así 62 × 10 y 60 × 3 se comparan en igualdad. Para cada clave presente en las dos semanas se enseña mejor y media, cada una con su diferencia y el valor anterior.
3. Una clave que **no existe** la semana anterior sale como «Nuevo», solo con su resumen de mejores marcas. Una clave que ya no se hace esta semana simplemente no aparece.
4. En la primera semana todo sale como «Mejores marcas», sin diferencias.
5. **Volumen, distancia, intensidad media y número de intentos son contexto**: se muestran en gris y nunca como mejor o peor, porque una semana de carga distinta los cambia a propósito.
6. Color de la diferencia en el Resumen: verde si mejora, ámbar si empeora (nunca rojo), gris si no hay juicio. Mejor = menos tiempo, o más marca/altura/aciertos.
7. Solo cuentan sesiones `guardada` cuya semana existe (sección 4.3). Una semana con entrenos pero sin tipo se ve en el Resumen con sus entrenos y un botón para elegir el tipo en Inicio; no se compara.
8. Las diferencias se calculan con las cifras redondeadas que se enseñan: 7,53 s frente a 7,57 s es −0,04 s. La de gimnasio es la del 1RM estimado y lo dice («+5,8 kg de 1RM»), porque la serie se enseña como `kg × reps`.

### Columna «anterior» dentro de una sesión

En gimnasio, saltos horizontales y lanzamientos, cada serie enseña lo que hiciste en la **semana de carga anterior** (la misma del punto 1). Dentro de esa semana se busca el mismo ejercicio: si lo hiciste en varias sesiones, se usa la de **mismo título** que la actual y, si no hay, la más reciente. Se compara serie a serie por posición (la serie 2 con la serie 2). Si el mismo ejercicio aparece varias veces en la sesión (Salto de longitud con 12 apoyos y luego con 8), se empareja por **orden de aparición**: la segunda aparición con la segunda de aquella sesión; si allí no hubo segunda, no se enseña nada. Si ese ejercicio no se hizo esa semana, no se enseña nada (no se busca más atrás); en la primera semana tampoco. En saltos, si aquel intento fue con otros apoyos u otro calzado, se dice junto a la marca, porque no son comparables.

En saltos verticales no se compara intento a intento, porque el quinto de hoy puede ser a 1,80 m y el de aquella semana, a 1,70 m. Hay una sola línea por ejercicio, buscada igual: «Carga 1: mejor 1,80 m en 11 intentos», con los apoyos y el calzado de hoy. Si aquel día no se saltó así, con los mismos apoyos y el otro calzado o, si tampoco, con lo primero que se hizo; entonces se dice con cuáles.

---

## 10. Persistencia

- **Almacén:** IndexedDB. Un almacén por entidad (`ajustes`, `ejercicios`, `ciclos`, `semanas`, `sesiones`, `referencias`, `competiciones`). La sesión se guarda entera como un documento.
- **Almacenes auxiliares** (no son entidades: no van en la copia de seguridad ni en el Excel, y no tienen `version_esquema` propio):
  - `meta`: tres instantes para el aviso de copia: `ultima_copia_ms` (cuándo salió de la app la última copia; `null` si nunca), `cambios_sin_copia_desde_ms` (primer cambio de datos posterior a esa copia; `null` si no hay datos nuevos) y `aviso_copia_pospuesto_hasta_ms` (hasta cuándo está oculto el aviso tras pulsar «Ahora no»; `null` si no lo está). Crear los datos iniciales y migrar no cuentan como cambio.
  - `copias_automaticas`: copias que la app guarda sola antes de una operación arriesgada: **antes de migrar** (sección 13), **antes de importar**, tanto al «Reemplazar todo» como al «Fusionar» (11.2), y **antes de juntar un ejercicio tuyo con uno nuevo de la app que se llama igual** (11.2, punto 5). Cada una lleva `id`, `creado_en`, `motivo` (por ejemplo «antes de migrar del esquema 1 al 2» o «antes de reemplazar todo con una copia importada») y `texto`, la copia de 11.1 entera. **Se guardan solo las cinco últimas**: al guardar la sexta se borra la más antigua. Son cinco y no tres para que importar dos o tres veces seguidas no expulse la de antes de migrar. En la pantalla «Tus datos» se ven todas, cada una con un botón para descargarla.
- **Autoguardado obligatorio:** cada cambio en una sesión en curso se escribe en IndexedDB (máximo 1 s de retraso). Si el navegador se cierra o Android mata la pestaña, al abrir la app se ofrece **continuar el entreno**. Un entreno añadido a posteriori también es un borrador y se autoguarda. La **edición** de un entreno guardado no: es una copia en memoria que solo se escribe con «Guardar cambios» (4.4.1).
- Al instalar y al guardar el primer entreno se pide `navigator.storage.persist()` (que el navegador no borre los datos por falta de espacio). «Al instalar» es cuando el navegador avisa de que se ha instalado la app y cada vez que se abre ya instalada (a pantalla completa) sin tener aún el permiso. Si el navegador no lo concede, la app sigue igual: el aviso de copia es la red de seguridad.
- **Aviso de copia de seguridad:** el navegador puede borrar datos locales. La app recuerda exportar si hay datos nuevos sin copiar y han pasado más de 14 días desde la última copia (si nunca se hizo, desde el primer cambio). El aviso tiene «Guardar copia» y «Ahora no»: «Ahora no» lo oculta **hasta mañana** (hasta las 0:00 del día siguiente, hora del dispositivo), no solo hasta volver a abrir la app.
- **Cuándo cuenta la copia como hecha:** cuando el archivo sale de la app. Si se guarda con el menú de compartir del móvil (Drive, correo…), cuenta al terminar de compartir; **si se cancela el menú, no cuenta**. Si el dispositivo no tiene menú de compartir, el archivo se descarga y cuenta al empezar la descarga (la app no puede saber si terminó). Exportar a Excel y descargar una copia automática no cuentan: no son una copia del estado actual que sirva para recuperarlo.
- No hay servidor, ni cuentas, ni red. Todo funciona sin conexión.

---

## 11. Copia de seguridad, importar y exportar a Excel

### 11.1 Copia de seguridad (un único archivo)

`entreno-copia-AAAA-MM-DD.json`:

```json
{
  "formato": "entreno-atletismo",
  "version_esquema": 6,
  "exportado_en": 1796814327000,
  "ajustes": { },
  "ejercicios": [ ], "ciclos": [ ], "semanas": [ ],
  "sesiones": [ ], "referencias": [ ], "competiciones": [ ]
}
```

### 11.2 Importar

1. Validar `formato` y `version_esquema`. Si la versión del archivo es **mayor** que la de la app: rechazar con un mensaje claro. Si es **menor**: migrar (sección 13).
2. Validar cada registro contra este contrato (enumerados, unidades, nulos). Si hay errores, listar los primeros y no importar nada (todo o nada).
3. Dos modos: **Reemplazar todo** (borra lo actual) o **Fusionar** (por `id`; gana el `actualizado_en` más reciente; si empatan, se queda el que ya estaba en el dispositivo). La fusión no propaga borrados: en v1 lo borrado en un dispositivo reaparece si estaba en el otro.

   **Choques al fusionar.** Dos registros con `id` distinto pueden chocar con una regla de unicidad (sección 12). La fusión los resuelve en vez de rechazar el archivo, y gana el de `actualizado_en` más reciente (con empate, el que ya estaba en el dispositivo):
   - **Dos `SemanaCarga` con el mismo `fecha_inicio`:** se queda una. Las sesiones no cambian, porque su semana se deduce de la fecha.
   - **Dos ejercicios con el mismo nombre** (sin tener en cuenta mayúsculas, acentos ni signos): se queda uno, y todo lo que apuntaba al descartado pasa al que queda: el `ejercicio_id` de las sesiones, la `clave` de las referencias (entera en gimnasio; su primera parte en saltos y lanzamientos), el `base_id` de sus variantes y los `rm_de_id` de las sesiones. El `nombre` copiado dentro de las sesiones no cambia (principio 7). Si uno de los dos es predefinido, se queda siempre el predefinido, porque su `id` es fijo (principio 9).
     - Después se aplanan las familias: una variante que quede colgando de otra variante pasa a la base.
     - **Si no son del mismo tipo no se juntan**, porque las series de uno no valen para el otro (en gimnasio, tampoco uno con peso y uno de transición). Se quedan los dos, y el que habría perdido cambia de nombre: «Comba» pasa a «Comba (2)». La app lo dice en el informe.
   - **Dos borradores:** se queda el más reciente y el otro se descarta.

   Ejemplo: el móvil crea la semana del 7 de diciembre (`sem_a`, actualizada el día 7) y la tableta también (`sem_b`, actualizada el día 8). Tras fusionar solo queda `sem_b`.

   **Copia automática antes de importar.** Con el archivo ya validado (y, si hace falta, con la confirmación de abajo), y justo antes de escribir, la app guarda una copia automática de lo que hay en el dispositivo (sección 10), tanto al reemplazar como al fusionar. Si algo sale mal, se puede volver atrás descargando esa copia e importándola con «Reemplazar todo». Un archivo con errores no llega a crearla.

   **Reemplazar todo pide confirmación siempre.** Borra todo lo del dispositivo, así que la app avisa con lo que se va a perder (por ejemplo: «Se borrarán los 12 entrenos de este móvil y se pondrán los 4 de la copia. Antes se guarda una copia automática de lo que hay.») y no escribe nada sin la confirmación.

   **Reemplazar todo con un entreno en curso.** Reemplazar borra también el borrador. Si hay un entreno en curso, la app no reemplaza sin antes avisar y pedir confirmación expresa (por ejemplo: «Tienes un entreno en curso (Velocidad + pesas, empezado a las 17:30). Si reemplazas todo, se perderá. ¿Reemplazar igualmente?»). Sin esa confirmación no se escribe nada. Fusionar no lo necesita: el borrador del dispositivo se conserva (salvo choque con otro borrador más reciente, arriba).
4. Tras importar, recalcular los `pr`.
5. Los ejercicios predefinidos (anexo A) que no vengan en el archivo se vuelven a crear. Si uno se llama igual que un ejercicio propio, se resuelve como los choques de arriba: se queda el predefinido, con los entrenos y las marcas del otro. Esto vale para los dos modos de importar y también al abrir una versión de la app que traiga ejercicios nuevos.

### 11.3 Exportar a Excel (para ver, filtrar y hacer gráficos)

Un único archivo `entreno-AAAA-MM-DD.xlsx`, que se abre igual en Excel, Google Sheets y LibreOffice. **No es una copia de seguridad** (esa es el JSON de 11.1) y **no se importa**: es solo para mirar y analizar los datos. Se genera dentro de la app, sin servidor.

Reglas para que sea cómodo en una hoja de cálculo:

- **Números como números y fechas como fechas**, nunca como texto. Se escriben con el valor y el formato de celda (`0,00`), no con la coma metida en un texto. Así funcionan las sumas, los filtros y los gráficos, sea cual sea la configuración regional del usuario.
- **Unidades legibles:** tiempos en segundos (`7,42`), marcas en metros (`6,52`), pesos de artefacto en kg (`7,26`). Las unidades base del contrato (centésimas, cm, gramos) son solo del almacén, no del Excel.
- **Cabeceras en español con acentos** y la unidad entre paréntesis. Primera fila fija y con filtros activados.
- **Booleanos como «Sí» / «No»** y celda vacía cuando no hay dato (nunca `0`, ni `null`).

**Una hoja por tema.** Siete hojas, en este orden: `Sesiones`, `Gimnasio`, `Carrera`, `Saltos horizontales`, `Saltos verticales`, `Lanzamientos` y `Marcas`. Cada una lleva solo las columnas que le aplican. Las cinco hojas de series salen siempre, aunque esa sección no tenga ninguna serie (entonces solo llevan la cabecera).

**Hoja `Sesiones`** (una fila por sesión guardada; es la única con temporada, ciclo y semana: para cruzarla con las series se usan `Fecha` y `Sesión (título)`):

`Fecha · Temporada · Ciclo · Semana (tipo) · Título · Duración (min) · Día de test · RPE · Comentario`

`Ciclo` es el guardado o el deducido (4.3), con el nombre que lleva en Marcas, sin el año.

**Hojas de series:** una fila por serie con estado `hecha`, `nulo`, `salvado`, `fallo` o `pasado` (sin `pendiente` ni `no_realizada`; los fallos hacen falta para el % de alturas salvadas), en el orden de las sesiones. Todas llevan `Fecha` y `Sesión (título)` en cada fila.

**Hoja `Gimnasio`** (sin `Estado`: en gimnasio solo sale `hecha`):

`Fecha · Sesión (título) · Ejercicio · Orden · Test · PR · Reps previstas · Reps · Peso (kg) · RPE · RIR · Nota`

**Hoja `Carrera`** (sin `Ejercicio`: en carrera solo existe «Series y rodajes»; sin `Estado`: en carrera solo sale `hecha`; una serie sin tiempo lleva `Tiempo (s)` y `Ritmo (s/km)` en blanco):

`Fecha · Sesión (título) · Bloque · Orden · Test · PR · Distancia (m) · Tiempo (s) · Objetivo (s) · Ritmo (s/km) · Intensidad (%) · Recuperación (s) · Superficie · Clavos · Vallas (nº) · Vallas altura (cm) · Vallas separación (m) · RPE · Nota`

**Hoja `Saltos horizontales`**:

`Fecha · Sesión (título) · Ejercicio · Orden · Estado · Test · PR · Marca (m) · Objetivo (m) · Apoyos · Clavos · Nota`

**Hoja `Saltos verticales`**:

`Fecha · Sesión (título) · Ejercicio · Orden · Estado · Test · PR · Altura (m) · Objetivo (m) · Apoyos · Clavos · Pértiga · Agarre · Nota`

**Hoja `Lanzamientos`**:

`Fecha · Sesión (título) · Ejercicio · Orden · Estado · Test · PR · Marca (m) · Objetivo (m) · Peso artefacto (kg) · Gesto · Nota`. El objetivo sale solo en los lanzamientos del peso para el que se puso (5.5).

- `Orden`: posición de la serie dentro de su sección en esa sesión (1, 2, 3…), así que en cada hoja vuelve a empezar en 1 con cada sesión. Si un ejercicio se repite en la sesión, sus series siguen contando y no se confunden con las del primero. Cuenta también las series que no salen (pendientes o no realizadas): si la tercera no se hizo, se ve 1, 2, 4. `Bloque`: número del bloque de carrera (1, 2…).
- Sin columna `Origen` en las hojas de series: `Test` ya dice si la serie es de test o de entreno (sección 7, punto 4).
- **Sombreado por sesión:** las filas de una misma sesión comparten fondo, y el fondo alterna (blanco y gris muy claro) de una sesión a la siguiente, para ver dónde empieza cada una. Es solo formato, no un dato.
- En carrera, `Ritmo (s/km)` se calcula como `tiempo / distancia × 1000`. Es una columna de la hoja, no cambia los datos guardados.
- Los nombres de ejercicio son los que tenía la sesión cuando se hizo (principio 7).

**Hoja `Marcas`** (antes `Referencias`; una fila por `Referencia`: marcas escritas a mano y las creadas desde un test):

`Fecha · Sección · Ejercicio · Distancia (m) · Clavos · Vallas (nº) · Vallas altura (cm) · Vallas separación (m) · Apoyos · Peso artefacto (kg) · Gesto · Valor · Unidad · Método · Reps test · RIR · RM real (kg) · RM estimado sin RIR (kg) · RM estimado con RIR (kg) · Origen · Nota`

- `Valor` va en la unidad legible de la sección y `Unidad` dice cuál es (`s`, `kg` o `m`), igual que en las hojas de series. `Fecha` vacía si la marca no tiene fecha (esas van primero). Como esta hoja mezcla secciones, las columnas de la clave que no aplican a una sección van vacías. `Ejercicio` es el nombre actual del ejercicio (vacío en carrera).
- `RIR` y los tres RM salen solo en los tests de gimnasio. `RIR` es el de la serie del estimado. Cuál se usa para los % lo dice `Método` («Real», «Epley» o «Epley con RIR»), y su valor es `Valor`.
- Las tres columnas de vallas tienen los mismos nombres y unidades que en `Carrera` y salen de la clave de carrera (`distancia|clavos|n|altura_mm|separacion_cm`, sección 7). Una marca sin vallas las deja vacías: así un 60 m vallas no se confunde con un 60 m liso.
- `Origen` sí va en `Marcas`: es un dato guardado de la referencia (entreno, test o competición) y es lo único que distingue una marca de competición.

**Mejora futura (no v1):** botón «Exportar CSV» para quien lo prefiera. Si se hace: UTF-8 con BOM, separador `;` y coma decimal, porque es lo que espera el Excel en español.

---

## 12. Reglas de validación (para importar y para escribir)

- Todo `id` es un texto no vacío y único dentro de su entidad.
- `tiempo_cs`, `distancia_*`, `altura_cm`, `peso_g` son enteros positivos o `null`.
- `apoyos` es un entero ≥ 0. En gimnasio, `reps` es un entero ≥ 0 o `null`, y `kg` es ≥ 0 y múltiplo de 0,25, o `null`.
- `rpe` es un entero de 1 a 10 o `null`. `rir`, de 0 a 4 o `null`, y solo en una serie `hecha`. `intensidad_pct` está entre 1 y 150.
- `recuperacion_s` y `recuperacion_bloque_s` están entre 0 y 1200.
- `estado` pertenece a los valores de su sección (sección 6).
- En `gym`, `pr = true` exige `es_test = true`, y una serie con `es_test = true` exige que su ejercicio también lo sea (4.5).
- `test_gym` solo puede estar en una `Referencia` de gimnasio que no sea `manual`. Con él, `elecciones` tiene al menos una: la primera con `desde_ms: null` y las demás en orden, cada una con un RM que se pueda calcular. `valor` y `metodo` son los de la última. Sin él, `elecciones` está vacía y `metodo` no puede ser `epley_rir`.
- `estado = "hecha"` o `"salvado"` implica valor presente, salvo el tiempo en carrera (6); `"nulo"` implica `distancia_cm = null`.
- Una sesión `guardada` no tiene series `pendiente`, y tiene `titulo` no vacío y `fin_ms`.
- Una `Referencia` no tiene campo `ejercicio_id`: el ejercicio va dentro de su `clave`. En una referencia de **gimnasio**, la `clave` es un `ejercicio_id` que debe existir en el catálogo. En saltos y lanzamientos, la primera parte de la clave (`ejercicio_id|…`) también debe existir. `serie_id` es `null` o apunta a una serie que existe.
- `SemanaCarga.fecha_inicio` es lunes y no se repite.
- `base_id` es `null` o el `id` de otro ejercicio que tenga `base_id: null` (4.2).
- `rm_propio` es obligatorio en los de gimnasio con carga y no puede estar en los de transición (4.2). El `rm_de_id` de una sesión es un `id` de gimnasio, nunca `null` (4.5).

---

## 13. Versionado y migraciones

- `version_esquema` es un entero. **Sube con cualquier cambio de estructura o de significado** de un campo. Añadir un campo opcional con valor por defecto `null` también sube la versión, para poder reconstruir cualquier archivo antiguo.
- Cada subida lleva una función `migrar_N_a_N+1` pura (recibe el objeto, devuelve el objeto) y un archivo de ejemplo de esa versión en `pruebas/`.
- Al abrir la app: si la base local tiene una versión menor, se migra **y antes se guarda una copia automática** de lo anterior.
- Las copias de una versión anterior se migran igual al importarlas (11.2).
- Migrar **no cambia `actualizado_en`**: no es un cambio del usuario. Si lo cambiara, al fusionar, una copia vieja recién migrada ganaría a los datos de ahora.
- **Regla para Claude Code:** no cambies el nombre, el tipo ni el significado de un campo sin (1) actualizar este documento, (2) subir `version_esquema` y (3) escribir la migración con su prueba.

**De la 1 a la 2:**

- Quita `patron` y `zona` de los ejercicios.
- Cambia `rol` por `tipo_gym`: `transicion` sigue igual; `principal` y `complementario` pasan a `carga`.
- Pone `rm_propio` en los de gimnasio con carga: `true` en los creados por el usuario que ya tienen `base_id` (hasta ahora calculaban sobre sí mismos) y `false` en los demás.
- Pone `base_id: "pre:peso-muerto"` en `pre:peso-muerto-rumano`.
- Pone `rm_de_id` (su propio `ejercicio_id`) en los ejercicios de gimnasio de todas las sesiones, también en el borrador.
- Deja las familias en un solo nivel: una variante de una variante pasa a colgar de la base.
- Cambia el descanso de `pre:peso-muerto-rumano` (de 120 a 180), de `pre:dominadas` y `pre:remo-sentado` (de 90 a 120) y de `pre:saltos-cajon` (de 60 a 120), solo si siguen con el valor antiguo.
- Renombra `pre:sentadilla` a «Sentadilla a 90°», solo si se sigue llamando «Sentadilla» y ningún otro ejercicio se llama así.
- Quita `objetivos_distancia_cs` de los ajustes. Sus valores (60 m en 7,50 s, 150 m en 20,00 s y 200 m en 27,00 s) eran ejemplos del boceto y ninguna pantalla dejaba cambiarlos.

Las series de carrera no cambian: un `objetivo_cs: null`, que antes quería decir «calcúlalo», ahora es «sin objetivo».

El esquema 2 tuvo un borrador, nunca publicado, con `rol` y `rm_de_id` en el catálogo. Si la app encuentra datos así, les pasa esta misma migración; las sesiones conservan su `rm_de_id`.

**De la 2 a la 3:** los datos no cambian, solo sube la versión. Una serie de carrera `hecha` puede tener `tiempo_cs: null`, que en la 2 no valía. Con la versión subida, una app anterior dice que hay que actualizarla en vez de dar la copia por mala.

**De la 3 a la 4:** la clave de las `Referencia` de saltos verticales pasa de `ejercicio_id|clavos` a `ejercicio_id|apoyos|clavos` (7). Los apoyos salen de la serie de la que viene la marca. Las escritas a mano o sueltas no los decían: llevan los del catálogo (`apoyos_defecto`) y el usuario los corrige en Marcas. Al abrir la app, después de migrar se recalculan los `pr` de todas las sesiones, igual que al importar.

**De la 4 a la 5:** los lanzamientos predefinidos suman los pesos oficiales que faltaban en `pesos_g` (anexo A): 2 y 3 kg en peso y martillo; 600, 750 y 800 g en disco; 300, 400 y 500 g en jabalina. Se hace una sola vez, así que lo que el usuario quite después no vuelve. Los que quitó o añadió antes, el peso de partida y sus propios lanzamientos no cambian.

**De la 5 a la 6:**

- Pone `rir: null` en todas las series de gimnasio.
- Pone `es_test` en cada ejercicio de gimnasio de las sesiones: `true` si alguna de sus series lo era. Esas sesiones pasan a `es_dia_test: true`, porque fuera de un día de test los de gimnasio ya no cuentan.
- Pone `test_gym` y `elecciones` en las `Referencia`. **Su `valor` y su `metodo` no cambian:** la elección que tenían cuenta desde el test.
  - Los kg y las repeticiones salen de su serie. Si la perdió, de su valor y sus repeticiones: Epley se puede deshacer, porque dos pesos distintos nunca dan el mismo estimado.
  - Si nada de eso da el `valor` guardado, `test_gym` queda en `null`: la marca conserva solo su valor.
  - En calistenia, `estimado` es `null`, salvo en las marcas que ya se guardaron con Epley.
- Varios tests del mismo ejercicio en un entreno se quedan como están, cada marca con su serie.

---

## 14. Capas de construcción

| Capa | Qué entra |
|---|---|
| **v1** | Inicio (calendario de semanas, objetivo, iniciar entreno). Editar, añadir a posteriori y borrar entrenos (4.4.1). Sesión (hub, descanso común, guardar, autoguardado). Gimnasio, Carrera (con vallas), Saltos horizontales, Saltos verticales, Lanzamientos. Lista de ejercicios (con buscador, filtros por sección y, en gimnasio, familias desplegables) y crear ejercicio. Archivar ejercicios propios. Resumen semanal. **Pantalla mínima de marcas** (lista por sección y alta a mano de marcas previas; no está en el boceto). Copia de seguridad e importar (JSON). Exportar a Excel (.xlsx). |
| **v2** (en construcción, decisión 20) | Día de test al iniciar el entreno y test por ejercicio en gimnasio, con RIR y los tres RM. Marcas: una línea por ejercicio o distancia y su detalle, con evolución, gráficos por ciclo y temporada, comparar la misma carga entre ciclos, ritmo por km y rodajes. Ver un entreno guardado, comparado con la misma carga del ciclo anterior (8). |
| **Después** (sin orden decidido) | Historial de sesiones. Repetir una sesión anterior. Rediseño del Resumen. Competición: marcarla antes en el calendario y completar después el resultado (4.7), con viento y etiquetas de origen. Vallas avanzadas. Series de arrastre en carrera. Saltos horizontales y verticales en una sola pantalla (solo interfaz). Aviso de «posible nuevo PR» en gimnasio. Pierna de batida. Sincronización en la nube. |
| **Idea a largo plazo** | Posible red social para atletas, entrenadores y opositores, con servidor y cuentas. Es solo una idea: no cambia nada de la v1 ni se construye nada para ella. Lo único que se mantiene es lo que ya facilita sincronizar: el `id` generado en el dispositivo, `actualizado_en` y la fusión por `id` (11.2). |

---

## 15. Equivalencias boceto → contrato

El boceto usa nombres cortos y distintos en cada pantalla. Al leerlo como referencia, traduce así:

| Boceto | Contrato |
|---|---|
| `e` (`'pend'`, `'hecha'`, `'no'`, `'nulo'`) | `estado` (`pendiente`, `hecha`, `no_realizada`, `nulo`) |
| vertical `r` (`'pend'`, `'o'`, `'x'`, `'p'`, `'no'`) | `estado` (`pendiente`, `salvado`, `fallo`, `pasado`, `no_realizada`) |
| carrera `d`, `t`, `obj`, `rec`, `recB`, `int`, `cl`, `va` | `distancia_m`, `tiempo_cs`, `objetivo_cs`, `recuperacion_s`, `recuperacion_bloque_s` (en el boceto son minutos: multiplica por 60), `intensidad_pct`, `clavos`, `vallas {n, altura_mm, separacion_cm}` (en el boceto `va.h`, `va.s`, `va.n`) |
| carrera `objs` | No existe desde la versión 2: el objetivo es de cada serie (5.2) |
| saltos `ap`, `d`, `cl`, `note`, `test` | `apoyos`, `distancia_cm`, `clavos`, `nota`, `es_test` |
| vertical `h`, `ag`, `pole` | `altura_cm`, `agarre`, `pertiga` |
| lanzamientos `w`, `g` (`'c'`/`'p'`), `d` | `peso_g`, `gesto` (`completo`/`parado`), `distancia_cm` |
| gimnasio `p`, `m`, `v`, `reps`, `kg`, `rpe`, `role`, `rest` | `reps_plan`, `modo_plan`, `valor_plan`, `reps`, `kg`, `rpe`, `descanso_s`. `role` ya no existe: `tipo_gym`, en el catálogo |
| gimnasio `pr`, `prev`, `weekPrev` | Se calculan: el RM vigente del ejercicio de `rm_de_id`, la columna «anterior» y el tipo de la semana anterior (sección 9) |
| ejercicio `name`, `rest`, `rol`, `modal`, `ap` | `nombre`, `descanso_s`, `tipo_gym` (solo `carga` o `transicion`), `modalidad`, `apoyos_defecto` |
| ejercicio `type` (`run`, `carrera`, `sin`, `multi`, `altura`; los demás, igual) | `tipo` (`carrera`, `salto_carrera`, `salto_sin_carrera`, `multisaltos`, `salto_altura`) |
| ejercicio `ws`, `w`, `g` (`'c'`/`'p'`) | `pesos_g`, `peso_defecto_g`, `gesto_defecto` (`completo`/`parado`) |
| ejercicio `dupOf` (un nombre) | `base_id` (el `id` de la base de la familia) |
| ejercicio `mine` | `predefinido: false` |
| ejercicio `patron`, `zona` | No existen desde la versión 2 |
| `dReps`, `dKg`, `dD` | No se guardan (borrador de edición en pantalla) |
| `pr: { 'Salto de longitud|12|1': 652 }` | Se calcula; las claves usan `ejercicio_id`, no el nombre |
| `exs` | `ejercicios` de una `Seccion` |
| `t0` | `inicio_ms` |
| `testDay` | `es_dia_test` |
| `weekTipo` (Inicio) | `SemanaCarga.tipo` |

**Boceto de la versión 2** (`boceto/v2/`): sus equivalencias se añaden aquí cuando se lea, antes de construir sus pantallas.

El boceto también tiene datos de ejemplo **que no son coherentes entre pantallas** (por ejemplo, el Resumen enseña «Sentadilla 62 kg» y «74 % del PR» cuando el PR del Gimnasio es 120 kg, y la pantalla Sesión enseña «62 kg × 10» como PR de gimnasio, lo que contradice la regla de la sección 7). Son decorativos: no los uses como casos de prueba ni como reglas.

---

## 16. Decisiones

**Cerradas antes de empezar:**

1. PR de gimnasio solo por test (sección 7). Temporada de septiembre a agosto (sección 4.1).
2. **Marcas previas:** se escriben a mano en una pantalla de marcas; cuentan desde el día de su fecha, también en el entreno en curso; son la mejor marca hasta que un registro la mejore y nunca salen como PR; si el usuario no dice otra cosa, se registran como `entreno` (sección 4.6).
3. **Carrera:** la clave es distancia y calzado (`distancia_m|clavos`). Pista o calle y la intensidad no entran en la clave (sección 7).
4. **Semana:** no se guarda en la sesión, se deduce de la fecha (sección 4.3).
5. **Recuperaciones** en segundos (sección 2).
6. **RPE por serie en carrera:** opcional (sección 5.2).
7. **Columna «anterior»:** de la semana de carga anterior (sección 9).
8. **Mejor serie de gimnasio** en el Resumen: por 1RM estimado, mostrando `kg × reps` (sección 9).
9. **Editar una sesión guardada** (incluida la fecha) y **añadir entrenos a posteriori:** entran en la v1, decidido por el usuario el 2026-12-13 (4.4.1).
10. **Borrar una sesión:** en la v1, con confirmación, recalculando PR (4.4.1).

**Pendientes de diseño:** la pantalla mínima de marcas no está en el boceto: se construyó el 2026-12-19 a partir de una propuesta aprobada por el usuario. El boceto del Resumen compara carrera solo por distancia y gimnasio por kg: la pantalla sigue este contrato (9).

**Aplazadas por el usuario (se deciden después de la v1; la 12, la 14 y la 15 ya están cerradas):** las propuestas de abajo son solo ideas, no decisiones. Hasta que el usuario las cierre, en la v1 **se construye lo que el boceto ya dibuja y nada más** (más lo cerrado arriba). Si una pantalla necesita una de estas decisiones y no está en el boceto, pregunta.

11. **Títulos casi iguales.** El boceto avisa de títulos parecidos (minúsculas, sin acentos ni signos). Falta decidir cuánto parecido basta; mientras tanto, usa la normalización del boceto.
12. **Lista, crear ejercicio y Gimnasio: cerrada** por el usuario el 2026-12-19. Como el boceto, y además:
    - **Lista:** buscador y filtros por sección ya en la v1, sin filtros de tren superior o inferior. La de gimnasio va por familias desplegables, y el buscador encuentra las variantes aunque su familia esté cerrada. Los predefinidos van en el orden del anexo A y los propios, detrás y por nombre.
    - **Añadir:** ejercicios de todas las secciones. El de carrera entra una sola vez por entreno: dentro van todos sus bloques. Si ya está en el entreno, avisa pero deja. El recién añadido entra vacío y se abre sola la hoja «+ Series».
    - **Fin del descanso:** el móvil vibra. Mantener la pantalla encendida es una opción de cada entreno, apagada de partida; es estado de ejecución y no se guarda.
    - **Colores de las series de gimnasio:** verde si cumple el plan y ámbar si no; sin rojo, como el Resumen (9, punto 6). Los de carrera son otros (5.2).
    - **Archivar ejercicios:** los propios, hecho el 2026-12-20 (4.2). **Renombrar,** y archivar los predefinidos, queda para después.
13. **Filas del Resumen: cerrada** el 2026-12-20. Llevan a un detalle que llega en v1.1; hasta entonces van sin flecha y no se tocan. Los entrenos de la semana sí: se abren en modo edición, como en Inicio. **Cada sección es un desplegable,** plegado al abrir la pantalla, pedido por el usuario el mismo día: cerrado enseña su contexto (9, punto 5) y abierto, lo mejor de cada ejercicio, con la media en gris debajo.
14. **Pila de interfaz: cerrada.** Preact + TypeScript + Vite, aprobada el 2026-12-12; el Excel, con `write-excel-file` (2026-12-13). Detalle en `CLAUDE.md`.
15. **Publicación: cerrada.** GitHub Pages, con HTTPS y gratis, decidida por el usuario el 2026-12-15: repositorio público y, de momento, la dirección de GitHub (`https://USUARIO.github.io/NOMBRE-DEL-REPOSITORIO/`). Se publica sola al subir a la rama `main` (`.github/workflows/publicar.yml`), después de comprobar los tipos y pasar las pruebas. Pasos en `ESTADO.md`.
    - **Objetivo a largo plazo:** publicar en Google Play como Trusted Web Activity (TWA), empaquetada con Bubblewrap.
    - **Por eso, antes de compartir la app con nadie, hace falta un dominio propio.** Por dos motivos: Google Play comprueba que la app es tuya con `/.well-known/assetlinks.json`, que tiene que estar en la raíz del dominio; y la dirección no debe cambiar nunca, porque cada dirección tiene su propia base de datos y, al cambiarla, los datos de cada usuario se quedan en la vieja.
    - **Dominio: pendiente.** Mientras solo la use el dueño del proyecto, basta la dirección de GitHub; al pasar al dominio, sus datos se mueven con una copia de seguridad (11.1).
16. **Carrera: cerrada** por el usuario el 2026-12-19, y construida el mismo día:
    - **Intensidad:** es una sensación y no calcula nada. **Objetivo:** lo pone el usuario, en el bloque o en una serie (5.2).
    - **Vallas:** también pueden llevar objetivo, en su propia línea del bloque. **Sin objetivos de partida en los ajustes:** la pantalla ofrece el último que se puso en esa distancia con esa intensidad.
    - **Colores:** verde, ámbar y rojo, también si se va más rápido; los tests, sin color (5.2).
    - **Excel:** columna «Objetivo (s)» en la hoja `Carrera` (11.3).
    - **Tests:** como en gimnasio, los marca el usuario (4.4).
    - **Recuperación:** de 30 en 30 s, de 0:00 a 20:00.
    - **Límites de la pantalla:** 10.000 m y 99:59,99. Suben con la decisión 20.
    - **Superficie:** una por entreno.
17. **Saltos horizontales: cerrada** por el usuario el 2026-12-20:
    - **Tests:** como en carrera, los marca el usuario (4.4). Al terminar, la app propone guardarlos en Marcas.
    - **Colores:** verde, ámbar hasta un 3 % por debajo y rojo más abajo; los tests, sin color (5.3).
    - **En Inicio,** «Saltos horizontales» y «Saltos verticales» van por separado (desde la v2; antes, juntos en «Saltos»).
    - **Excel:** columna «Objetivo (m)» en la hoja `Saltos horizontales` (11.3).
    - **Marcas:** fecha y enlace al entreno también en las que no vienen de un test, en carrera, saltos y lanzamientos (4.6).
    - **Límites de la pantalla:** de 1 a 12 intentos de una vez, de 1 a 60 apoyos (al menos 2 en multisaltos) y 99,99 m.
18. **Saltos verticales: cerrada** por el usuario el 2026-12-20:
    - **Semana anterior:** una línea por ejercicio, no intento a intento (9).
    - **Pértiga:** desde el principio. **El agarre, en puños**; en cm, más adelante. El cambio de unidad del boceto convertía lo ya apuntado con un cálculo aproximado: no se hace.
    - **Altura inicial:** la de la última vez con ese ejercicio y esos apoyos (5.4).
    - **Marcas y PR por apoyos,** también en pértiga, pedido por el usuario después de probarlo: con otra carrera es otra marca, como en longitud (7). Antes solo las separaba el calzado.
    - **Tests y Excel:** como en saltos horizontales. Los tests importan menos aquí: solo se ven en un día de test.
    - **Límites de la pantalla:** de 0,30 a 9,99 m; el listón sube 2, 3, 5 o 10 cm.
19. **Lanzamientos: construida el 2026-12-20 sin preguntar cada detalle,** porque el usuario pidió los bloques seguidos. Sigue lo aprobado en saltos horizontales (17). **Por revisar con él:**
    - **Colores:** los de saltos horizontales, con el margen ámbar del 3 %. El boceto ponía el 1 %.
    - **El objetivo** no distingue el gesto: vale para ese peso, completo o parado.
    - **El peso se elige de la lista del ejercicio** o se escribe otro. Sin los botones − y + del boceto, para no acabar con un peso que no existe (6,25 kg) y que tendría sus propios PR. `paso_g` (4.2) no se usa en la v1.
    - **Los lanzamientos de balón que se miden por distancia** siguen a la espera de que el usuario diga cuáles y con qué pesos. Hoy está el «Balón medicinal (atrás)».
20. **Versión 2, día de test, RIR y Marcas: cerrada** por el usuario el 2026-12-23. Las reglas están en 4.3, 4.5, 4.6, 7 y 8. Además:
    - **Iniciar entreno** lleva arriba «Normal | Test», con Normal de partida. Dentro se puede seguir cambiando. Un entreno normal no gana ni un toque.
    - **Un día de test sin título se llama «Test»,** y se puede cambiar. Se escribe al guardar: si antes se apaga el día de test, vuelve a faltar el título.
    - **Al terminar:** título, comentario y RPE → «Siguiente» → «Tus tests de hoy» → «Guardar entreno». Sin tests por decidir, ese paso no sale.
    - **El Resumen no se toca,** salvo el texto de los PR de gimnasio («PR real · 120 kg»): la serie marcada puede no ser la del RM real.
    - **La lista de Marcas:** en saltos y lanzamientos, una línea por ejercicio, con lo usado más recientemente; en carrera, una por distancia con el calzado más reciente, y las de vallas aparte. El cambio compara, en gimnasio, con el test anterior y el mismo tipo de RM; en lo demás, con la mejor marca que había antes. Desde 1000 m, el ritmo va junto al calzado y la fecha. Un solo filtro, «Saltos», para horizontales y verticales.
    - **El detalle de gimnasio:** «Tus porcentajes salen de» (vale desde ahora), la tabla, la evolución (los seis últimos tests) y todos los tests. Con un RM escrito a mano, sin selector ni gráfico; con un solo test, sin gráfico; en calistenia, solo el lastre.
    - **Tabla de porcentajes:** 70, 75, 80, 85, 90 y 95 %, redondeados a 2,5 kg. Si los % salen de otro ejercicio, usa ese RM y lo dice.
    - **Límites de Carrera:** 50 km y 9:59:59,99. Los tiempos van sin «,00» desde 1000 m y con horas desde 60 minutos.
    - **Gráficos** en SVG propio, sin librería.
    - **Ver un entreno** (pedido el 2026-12-26): tocar un entreno guardado lo enseña; editarlo es un paso más. Las reglas, en 4.4.1 y 8. El boceto está en `boceto/dia-y-mes/`.

---

## 17. Historial de cambios del contrato

| Versión | Fecha | Cambio |
|---|---|---|
| 1 | 2026-12-09 | Primera versión, a partir del boceto de 9 pantallas. |
| 1 | 2026-12-09 | Decisiones cerradas: PR de gimnasio solo por test; temporada de septiembre a agosto. Sin cambio de estructura, no sube `version_esquema`. |
| 1 | 2026-12-09 | Revisión: excepciones a los enteros, referencia vigente por fecha, Epley solo con más de 1 repetición, peso corporal en calistenia, día de test frente a serie de test, orden para el PR, CSV completo (fallos, bloque, intensidad, comillas), catálogo predefinido (anexo A). Aún sin datos reales: no sube `version_esquema`. |
| 1 | 2026-12-12 | La exportación para análisis pasa de CSV para RStudio a un Excel (.xlsx) con unidades legibles y cabeceras en español; el CSV queda como mejora futura. No cambia los datos guardados. |
| 1 | 2026-12-12 | La exportación a Excel añade la hoja `Referencias` (marcas a mano y de test). No cambia los datos guardados. |
| 1 | 2026-12-12 | Decisiones previas cerradas: marcas previas a mano (`Referencia` generalizada con `seccion`, `origen`, `nota`), clave de carrera `distancia|clavos`, semana deducida de la fecha (se elimina `semana_id`), recuperaciones en segundos, `rpe` por serie en carrera, columna «anterior» de la semana previa, 1RM estimado en el Resumen. Aún sin datos reales: no sube `version_esquema`. |
| 1 | 2026-12-12 | La fusión resuelve los choques de unicidad (semanas, ejercicios, borradores) y gana el `actualizado_en` más reciente; un ejercicio descartado reasigna sus sesiones, referencias y variantes al que queda (11.2). Sección 12 corregida: la referencia no tiene `ejercicio_id`; en gimnasio su `clave` es un `ejercicio_id` que debe existir. Una referencia creada durante una sesión en curso no cambia los pesos planeados de esa sesión: se aplica desde la siguiente (4.6). No cambia la estructura: no sube `version_esquema`. |
| 1 | 2026-12-12 | Peso planeado en % sin referencia vigente: no se propone peso (5.1). Columna «anterior»: un ejercicio repetido en la sesión se empareja por orden de aparición (9). No cambia la estructura: no sube `version_esquema`. |
| 1 | 2026-12-12 | Persistencia: se documentan los almacenes auxiliares `meta` y `copias_automaticas` (solo las tres últimas copias) y se precisa el aviso de copia (10). «Reemplazar todo» con un entreno en curso exige aviso y confirmación (11.2). No cambia los datos guardados ni la copia: no sube `version_esquema`. |
| 1 | 2026-12-13 | Excel, hoja `Referencias`: tres columnas de vallas (nº, altura en cm, separación en m), como en `Series`, para distinguir una marca con vallas de una sin vallas (11.3). No cambia los datos guardados: no sube `version_esquema`. |
| 1 | 2026-12-13 | Excel en una hoja por tema: `Sesiones`, `Gimnasio`, `Carrera`, `Saltos horizontales`, `Saltos verticales`, `Lanzamientos` y `Marcas` (antes `Referencias`), cada una solo con sus columnas. Temporada, ciclo y semana solo en `Sesiones`; `Fecha` y `Sesión (título)` en cada fila de series, con sombreado alterno por sesión; sin `Origen` en las series; `Orden` cuenta dentro de la sección y no de la sesión entera; `Estado` sale de `Gimnasio` y `Carrera`, donde siempre era «Hecha» (11.3). No cambia los datos guardados: no sube `version_esquema`. |
| 1 | 2026-12-13 | Copia de seguridad: cuenta como hecha cuando el archivo sale de la app (cancelar el menú de compartir no cuenta). Aviso de 14 días con «Ahora no» hasta el día siguiente (`meta.aviso_copia_pospuesto_hasta_ms`). Copia automática también antes de importar (reemplazar y fusionar); se guardan las cinco últimas. «Reemplazar todo» pide confirmación siempre. `navigator.storage.persist()` también al abrir la app instalada (10 y 11.2). Solo cambian almacenes auxiliares, no los datos: no sube `version_esquema`. |
| 1 | 2026-12-13 | Editar, añadir a posteriori y borrar entrenos entran en la v1 (4.4.1; decisiones 9 y 10 cerradas). Las referencias que vienen de una serie la siguen (valor, clave y fecha) y, si la serie desaparece, quedan como marcas a mano. El momento de una referencia del mismo día es el `inicio_ms` de su sesión, no su `creado_en` (4.6). Los PR se recalculan enteros en la misma transacción y la app avisa si cambian fuera de la sesión (7.5). Semana creada sola con el tipo sugerido al guardar un entreno añadido o editado (4.3). No cambia ningún campo: no sube `version_esquema`. |
| 1 | 2026-12-14 | Decisión 14 cerrada (pila aprobada) y cabecera de estado al día, con remisión a `ESTADO.md`. No cambia los datos: no sube `version_esquema`. |
| 1 | 2026-12-15 | Decisión 15 cerrada: publicación en GitHub Pages. No cambia los datos: no sube `version_esquema`. |
| 1 | 2026-12-15 | Decisión 15: repositorio público y dirección de GitHub de momento; objetivo a largo plazo, Google Play como TWA (Bubblewrap), con dominio propio antes de compartir la app (pendiente). Sección 14: red social con servidor y cuentas, como idea para v2 o posterior, sin efecto en la v1. No cambia los datos: no sube `version_esquema`. |
| **2** | 2026-12-19 | **Sube `version_esquema` a 2.** Ejercicio de gimnasio sin `patron` ni `zona` y con `rm_de_id` («% sobre el RM de»), que se copia ya resuelto en cada entreno: de él salen el peso planeado y la intensidad media; el PR sigue siendo de cada ejercicio (4.2, 4.5, 5.1, 7 y 8). Familias de un solo nivel (4.2). La fusión reasigna los `rm_de_id`, arregla los vínculos y no junta ejercicios de distinto tipo (11.2). Descansos de partida de 3:00 y 2:00, y «Sentadilla a 90°» (anexo A). Mancuernas: `kg` es el peso de cada una (5.1). Migración 1 → 2 (13). Sin cambio de datos: el usuario marca cada test en gimnasio (4.4) y elige real o estimada al terminar (4.6); competición en dos pasos (4.7); buscador, filtros y familias en la v1 (14); decisión 12 cerrada (16). |
| 2 | 2026-12-19 | Respuestas del usuario a las propuestas de Marcas y Carrera. **Escrito antes de construir: el código aún no lo cumple** (`ESTADO.md`). Una marca escrita a mano cuenta en todos los entrenos de su día, también en el que está en curso, y la de un test, desde el siguiente; cuál manda si hay varias del mismo día; las que pierden su serie quedan sueltas y no pasan a ser «a mano»; qué se corrige en Marcas (4.6 y 7). La intensidad de carrera es una sensación: fuera la fórmula del objetivo, que pone el usuario, y colores en los dos sentidos (5.2). Diferencia con la mejor marca (8). Fuera `ajustes.objetivos_distancia_cs` (4.1), dentro de la migración 1 → 2, que sigue abierta: no sube `version_esquema`. Decisión 16 (16). |
| 2 | 2026-12-19 | Catálogo de gimnasio definitivo: 107 ejercicios en 49 familias, en el orden de la lista (anexo A). `rol` pasa a `tipo_gym` (`carga` o `transicion`) y, en el catálogo, `rm_de_id` pasa a `rm_propio`: los % salen de la base salvo que se diga lo contrario (4.2). La sesión sigue guardando `rm_de_id` resuelto (4.5). El peso muerto rumano cuelga del peso muerto y descansa 3:00. Dentro de la migración 1 → 2 (13): no sube `version_esquema`. |
| 2 | 2026-12-19 | Las 4 respuestas que faltaban de Carrera: sin objetivos en los ajustes (ya decía el contrato), objetivo también con vallas, tests sin color (5.2) y columna «Objetivo (s)» en el Excel (11.3). Decisión 16 cerrada (16). Los datos no cambian. |
| 2 | 2026-12-19 | Pantalla de Carrera construida: el código ya cumple 5.2 y la decisión 16. «Series y rodajes» entra una sola vez en cada entreno (16). Los datos no cambian. |
| 2 | 2026-12-20 | Rótulos de bloque en la lista de gimnasio, pedidos por el usuario (anexo A). Los datos no cambian. |
| 2 | 2026-12-20 | Saltos horizontales, decisión 17: tests marcados por el usuario (4.4 y 4.6), color frente al objetivo (5.3), media por clave (8), columna «anterior» que avisa si no es comparable (9) y «Objetivo (m)» en el Excel (11.3). Marcas enseña la mejor de los entrenos con su fecha y un enlace a su serie (4.6). Los datos no cambian. |
| 2 | 2026-12-20 | Saltos verticales, decisión 18: con qué se empieza y qué intento toca, que no se guarda hasta que se toca (5.4); tests marcados por el usuario (4.4 y 4.6); una sola línea de la semana anterior (9) y «Objetivo (m)» en el Excel (11.3). Las pértigas se añaden y se quitan al elegirlas (4.1). Los datos no cambian. |
| 2 | 2026-12-20 | Lanzamientos, decisión 19: con qué peso y gesto se empieza, colores y lista de pesos (5.5); tests marcados por el usuario (4.4 y 4.6) y «Objetivo (m)» en el Excel (11.3). Los datos no cambian. |
| 2 | 2026-12-20 | Pantalla Resumen, decisión 13: filas sin flecha hasta la v1.1, semanas sin tipo y diferencias con las cifras que se ven (9). Los datos no cambian. |
| 2 | 2026-12-20 | Archivar, recuperar y borrar ejercicios propios (4.2 y decisión 12). El campo `archivado` ya existía: los datos no cambian. |
| **3** | 2026-12-20 | **Sube `version_esquema` a 3.** Una serie de carrera puede estar `hecha` sin tiempo (5.2, 6, 8, 11.3 y 12), pedido por el usuario. La migración no toca los datos (13). |
| **4** | 2026-12-20 | **Sube `version_esquema` a 4.** Las marcas y los PR de saltos verticales se separan también por apoyos (5.4, 7, 9 y decisión 18), pedido por el usuario. La migración pone los apoyos en las marcas guardadas y recalcula los PR (13). |
| 4 | 2026-12-20 | Resumen con una sección por desplegable (decisión 13). Los datos no cambian. |
| 5 | 2026-12-20 | Pesos oficiales de todas las categorías en los lanzamientos predefinidos (anexo A y 13) y «+ Otro peso» en las tres pantallas donde se elige (5.5). |
| **6** | 2026-12-23 | **Sube `version_esquema` a 6.** Versión 2 (decisión 20): `rir` en las series de gimnasio (5.1), `es_test` por ejercicio (4.5), `test_gym` y `elecciones` en las `Referencia` y `metodo: "epley_rir"` (4.6), con su validación (12), su migración (13) y sus columnas del Excel (11.3). **Escrito antes de construir:** faltan las pantallas (`ESTADO.md`). |
| 6 | 2026-12-23 | Precisiones al construir los cálculos, con el boceto v2 delante: qué cifra compara cada fila, las filas vacías, lo que suma el periodo, los empates y los tests en pértiga (8), y cuándo acaba un ciclo guardado sin fecha de fin (4.3). No cambia los datos: no sube `version_esquema`. |
| 6 | 2026-12-23 | Tras la revisión del usuario: un ciclo empieza solo al volver al primer tipo (4.3); mover un entreno no le cambia el RM y un test que se vuelve a encender recupera su marca (4.6); qué distancias largas tienen línea propia, filas que solo tienen un test y saltos por altura con los de los tests (8). No cambia los datos: no sube `version_esquema`. |
| 6 | 2026-12-25 | Bloque 4: título «Test» de un día de test, detalle de gimnasio y lista de Marcas (decisión 20), y elecciones de RM que ningún entreno usó (4.6). No cambia los datos: no sube `version_esquema`. |
| 2026-12-26 | 6 | Ver un entreno guardado (4.4.1, 8, 14, 16): al tocarlo se enseña, y «Editar» abre la edición. Se compara con el del mismo título en la misma carga del ciclo anterior. No cambia la estructura de los datos. |
| 2026-12-27 | 6 | El detalle de carrera, saltos y lanzamientos (8): el gráfico va día a día y los tests salen en él, aparte; una segunda línea con lo mejor de cada día; el agarre de pértiga, en el día elegido y al ver un entreno; Último mes, solo sin ciclos; cómo se llama un ciclo deducido, también en el Excel (11.3). No cambia la estructura de los datos. |

---

## Anexo A · Catálogo predefinido

Estos `id` son fijos desde el primer día (principio 9). No los cambies ni inventes otros para estos ejercicios. Los pesos y valores son sugerencias editables. Los de esta primera tabla tienen `base_id: null`.

| id | nombre | tipo | datos propios | descanso_s |
|---|---|---|---|---|
| `pre:series-rodajes` | Series y rodajes | `carrera` | — | 120 |
| `pre:salto-longitud` | Salto de longitud | `salto_carrera` | apoyos 12 | 180 |
| `pre:triple-salto` | Triple salto | `salto_carrera` | apoyos 12 | 180 |
| `pre:pies-juntos` | Pies juntos | `salto_sin_carrera` | apoyos 0 | 120 |
| `pre:multisaltos` | Multisaltos | `multisaltos` | 5 saltos | 180 |
| `pre:salto-altura` | Salto de altura | `salto_altura` | apoyos 9 · inicio 170 · paso 5 | 180 |
| `pre:altura-carrera-corta` | Altura con carrera corta | `salto_altura` | apoyos 5 · inicio 160 · paso 5 | 150 |
| `pre:pertiga` | Pértiga | `pertiga` | apoyos 14 · inicio 340 · paso 10 | 240 |
| `pre:pertiga-carrera-corta` | Pértiga con carrera corta | `pertiga` | apoyos 8 · inicio 300 · paso 10 | 240 |
| `pre:lanz-peso` | Lanzamiento de peso | `lanzamiento` | pesos 2000/3000/4000/5000/6000/7260 · defecto 6000 · completo · paso 250 | 120 |
| `pre:disco` | Disco | `lanzamiento` | pesos 600/750/800/1000/1500/1750/2000 · defecto 1750 · completo · paso 250 | 120 |
| `pre:martillo` | Martillo | `lanzamiento` | pesos 2000/3000/4000/5000/6000/7260 · defecto 6000 · completo · paso 250 | 120 |
| `pre:jabalina` | Jabalina | `lanzamiento` | pesos 300/400/500/600/700/800 · defecto 700 · completo · paso 50 | 120 |
| `pre:balon-medicinal-atras` | Balón medicinal (atrás) | `lanzamiento` | pesos 3000/4000/5000/6000 · defecto 4000 · parado · paso 500 | 90 |

Los pesos de peso, disco, martillo y jabalina son los oficiales de todas las categorías, de sub-12 a máster (tablas de la Federación Catalana, 2025, y de máster de la RFEA, 2026, y USATF). El usuario añade los suyos (5.5).

### Gimnasio: 107 ejercicios en 49 familias

- **El orden de las filas es el de la lista** en la app. Los bloques (Tren inferior, Olímpicos…) salen como rótulos en la lista, pero no son un dato: no se guardan. Los ejercicios del usuario que no cuelgan de otro van al final, en «Tuyos».
- **Sin `base_id`** («—»), es la base de su familia. Las variantes (↳) van detrás de su base.
- **% sobre el RM de:** «su base» es `rm_propio: false`; «él mismo», `rm_propio: true` en una variante y `false` en una base, donde el campo no se usa (4.2); «—», transición, sin el campo.
- **Gomas:** `kg = 0`, sin RM.

#### Tren inferior (30 ejercicios, 11 familias)

| `id` | nombre | `base_id` | `tipo_gym` | `modalidad` | % sobre el RM de | `descanso_s` |
|---|---|---|---|---|---|---|
| `pre:sentadilla` | Sentadilla a 90° | — | carga | peso_libre | él mismo | 180 |
| `pre:sentadilla-profunda` | ↳ Sentadilla profunda | `pre:sentadilla` | carga | peso_libre | su base | 180 |
| `pre:media-sentadilla` | ↳ Media sentadilla | `pre:sentadilla` | carga | peso_libre | su base | 180 |
| `pre:sentadilla-frontal` | ↳ Sentadilla frontal | `pre:sentadilla` | carga | peso_libre | su base | 180 |
| `pre:sentadilla-salto` | ↳ Sentadilla con salto | `pre:sentadilla` | carga | peso_libre | su base | 180 |
| `pre:sentadilla-multipower` | ↳ Sentadilla en multipower | `pre:sentadilla` | carga | maquina | él mismo | 120 |
| `pre:sentadilla-unipodal` | ↳ Sentadilla unipodal (con barra) | `pre:sentadilla` | carga | peso_libre | su base | 180 |
| `pre:peso-muerto` | Peso muerto | — | carga | peso_libre | él mismo | 180 |
| `pre:peso-muerto-rumano` | ↳ Peso muerto rumano | `pre:peso-muerto` | carga | peso_libre | su base | 180 |
| `pre:peso-muerto-sumo` | ↳ Peso muerto sumo | `pre:peso-muerto` | carga | peso_libre | su base | 180 |
| `pre:peso-muerto-hexagonal` | ↳ Peso muerto con barra hexagonal | `pre:peso-muerto` | carga | peso_libre | su base | 180 |
| `pre:buenos-dias` | ↳ Buenos días | `pre:peso-muerto` | carga | peso_libre | su base | 180 |
| `pre:hip-thrust` | Hip thrust | — | carga | peso_libre | él mismo | 180 |
| `pre:hip-thrust-una-pierna` | ↳ Hip thrust a una pierna | `pre:hip-thrust` | carga | peso_libre | su base | 180 |
| `pre:puente-gluteo` | ↳ Puente de glúteo | `pre:hip-thrust` | carga | peso_libre | su base | 180 |
| `pre:curl-femoral` | Curl femoral tumbado | — | carga | maquina | él mismo | 120 |
| `pre:curl-femoral-sentado` | ↳ Curl femoral sentado | `pre:curl-femoral` | carga | maquina | él mismo | 120 |
| `pre:curl-femoral-pie` | ↳ Curl femoral de pie | `pre:curl-femoral` | carga | maquina | él mismo | 120 |
| `pre:curl-nordico` | Curl nórdico | — | carga | calistenia | él mismo | 120 |
| `pre:ghr` | ↳ Elevación glúteo-isquio (GHR) | `pre:curl-nordico` | carga | calistenia | su base | 120 |
| `pre:extension-cuadriceps` | Extensión de cuádriceps | — | carga | maquina | él mismo | 120 |
| `pre:prensa` | Prensa de piernas | — | carga | maquina | él mismo | 120 |
| `pre:sentadilla-hack` | ↳ Sentadilla hack (hack squat) | `pre:prensa` | carga | maquina | él mismo | 120 |
| `pre:talones-pie` | Elevación de talones de pie | — | carga | maquina | él mismo | 120 |
| `pre:talones-sentado` | ↳ Elevación de talones sentado (máquina de sóleo) | `pre:talones-pie` | carga | maquina | él mismo | 120 |
| `pre:tibial` | Elevación de puntas (tibial) | — | carga | calistenia | él mismo | 120 |
| `pre:aductor-maquina` | Aductor en máquina | — | carga | maquina | él mismo | 120 |
| `pre:aduccion-goma` | ↳ Aducción con goma | `pre:aductor-maquina` | carga | calistenia | él mismo | 120 |
| `pre:abductor-maquina` | Abductor en máquina | — | carga | maquina | él mismo | 120 |
| `pre:abduccion-goma` | ↳ Abducción con goma | `pre:abductor-maquina` | carga | calistenia | él mismo | 120 |

#### Olímpicos y derivados (9 ejercicios, 3 familias)

| `id` | nombre | `base_id` | `tipo_gym` | `modalidad` | % sobre el RM de | `descanso_s` |
|---|---|---|---|---|---|---|
| `pre:cargada` | Cargada (de fuerza, sin bajar a sentadilla) | — | carga | peso_libre | él mismo | 180 |
| `pre:cargada-colgante` | ↳ Cargada colgante | `pre:cargada` | carga | peso_libre | su base | 180 |
| `pre:cargada-bloques` | ↳ Cargada desde bloques | `pre:cargada` | carga | peso_libre | su base | 180 |
| `pre:cargada-completa` | ↳ Cargada completa (recibiendo en sentadilla) | `pre:cargada` | carga | peso_libre | su base | 180 |
| `pre:tiron-cargada` | ↳ Tirón de cargada | `pre:cargada` | carga | peso_libre | su base | 180 |
| `pre:cargada-envion` | Cargada y envión (clean and jerk) | — | carga | peso_libre | él mismo | 180 |
| `pre:arrancada` | Arrancada | — | carga | peso_libre | él mismo | 180 |
| `pre:arrancada-colgante` | ↳ Arrancada colgante | `pre:arrancada` | carga | peso_libre | su base | 180 |
| `pre:tiron-arrancada` | ↳ Tirón de arrancada | `pre:arrancada` | carga | peso_libre | su base | 180 |

#### Tren superior (14 ejercicios, 8 familias)

| `id` | nombre | `base_id` | `tipo_gym` | `modalidad` | % sobre el RM de | `descanso_s` |
|---|---|---|---|---|---|---|
| `pre:press-militar` | Press militar | — | carga | peso_libre | él mismo | 180 |
| `pre:push-press` | ↳ Push press | `pre:press-militar` | carga | peso_libre | su base | 180 |
| `pre:push-jerk` | ↳ Push jerk | `pre:press-militar` | carga | peso_libre | su base | 180 |
| `pre:envion-tijera` | ↳ Envión en tijera | `pre:press-militar` | carga | peso_libre | su base | 180 |
| `pre:press-banca` | Press banca | — | carga | peso_libre | él mismo | 180 |
| `pre:press-inclinado` | ↳ Press inclinado | `pre:press-banca` | carga | peso_libre | su base | 180 |
| `pre:press-agarre-estrecho` | ↳ Press banca agarre estrecho | `pre:press-banca` | carga | peso_libre | su base | 180 |
| `pre:remo-sentado` | Remo sentado | — | carga | maquina | él mismo | 120 |
| `pre:remo-barra` | Remo con barra | — | carga | peso_libre | él mismo | 180 |
| `pre:triceps-polea` | Extensión de tríceps en polea | — | carga | maquina | él mismo | 120 |
| `pre:press-frances` | Press francés | — | carga | peso_libre | él mismo | 120 |
| `pre:curl-biceps` | Curl de bíceps con barra | — | carga | peso_libre | él mismo | 120 |
| `pre:curl-barra-z` | ↳ Curl con barra Z | `pre:curl-biceps` | carga | peso_libre | su base | 120 |
| `pre:face-pull` | Face pull | — | carga | maquina | él mismo | 120 |

#### Mancuernas (kg de cada mancuerna) (18 ejercicios, 10 familias)

| `id` | nombre | `base_id` | `tipo_gym` | `modalidad` | % sobre el RM de | `descanso_s` |
|---|---|---|---|---|---|---|
| `pre:zancada` | Zancada | — | carga | peso_libre | él mismo | 120 |
| `pre:zancada-atras` | ↳ Zancada atrás | `pre:zancada` | carga | peso_libre | su base | 120 |
| `pre:zancada-caminando` | ↳ Zancada caminando | `pre:zancada` | carga | peso_libre | su base | 120 |
| `pre:sentadilla-bulgara` | ↳ Sentadilla búlgara | `pre:zancada` | carga | peso_libre | su base | 120 |
| `pre:subida-cajon` | Subida al cajón | — | carga | peso_libre | él mismo | 120 |
| `pre:subida-cajon-lateral` | ↳ Subida al cajón lateral | `pre:subida-cajon` | carga | peso_libre | su base | 120 |
| `pre:subida-cajon-rodilla` | ↳ Subida al cajón con elevación de rodilla | `pre:subida-cajon` | carga | peso_libre | su base | 120 |
| `pre:talones-mancuernas` | Elevación de talones con mancuernas | — | carga | peso_libre | él mismo | 120 |
| `pre:talones-una-pierna` | ↳ Elevación de talones a una pierna | `pre:talones-mancuernas` | carga | peso_libre | su base | 120 |
| `pre:rumano-una-pierna` | Peso muerto rumano a una pierna | — | carga | peso_libre | él mismo | 120 |
| `pre:arrancada-mancuerna` | Arrancada con mancuerna | — | carga | peso_libre | él mismo | 120 |
| `pre:press-mancuernas` | Press con mancuernas | — | carga | peso_libre | él mismo | 120 |
| `pre:press-inclinado-mancuernas` | ↳ Press inclinado con mancuernas | `pre:press-mancuernas` | carga | peso_libre | su base | 120 |
| `pre:press-hombro-mancuernas` | Press de hombro con mancuernas | — | carga | peso_libre | él mismo | 120 |
| `pre:remo-mancuerna` | Remo con mancuerna | — | carga | peso_libre | él mismo | 120 |
| `pre:curl-mancuernas` | Curl con mancuernas | — | carga | peso_libre | él mismo | 120 |
| `pre:curl-inclinado` | ↳ Curl inclinado con mancuernas | `pre:curl-mancuernas` | carga | peso_libre | su base | 120 |
| `pre:elevaciones-laterales` | Elevaciones laterales | — | carga | peso_libre | él mismo | 120 |

#### Core y peso corporal (17 ejercicios, 11 familias)

| `id` | nombre | `base_id` | `tipo_gym` | `modalidad` | % sobre el RM de | `descanso_s` |
|---|---|---|---|---|---|---|
| `pre:flexiones` | Flexiones | — | carga | calistenia | él mismo | 120 |
| `pre:flexiones-pica` | ↳ Flexiones en pica | `pre:flexiones` | carga | calistenia | su base | 120 |
| `pre:flexiones-palmada` | ↳ Flexiones con palmada | `pre:flexiones` | transicion | calistenia | — | 120 |
| `pre:fondos` | Fondos en paralelas | — | carga | calistenia | él mismo | 120 |
| `pre:dominadas` | Dominadas | — | carga | calistenia | él mismo | 120 |
| `pre:dominadas-supinas` | ↳ Dominadas supinas | `pre:dominadas` | carga | calistenia | su base | 120 |
| `pre:jalon-pecho` | ↳ Jalón al pecho | `pre:dominadas` | carga | maquina | él mismo | 120 |
| `pre:remo-invertido` | Remo invertido | — | carga | calistenia | él mismo | 120 |
| `pre:rueda-abdominal` | Rueda abdominal | — | carga | calistenia | él mismo | 120 |
| `pre:elevacion-piernas` | Elevación de piernas colgado | — | carga | calistenia | él mismo | 120 |
| `pre:elevacion-rodillas` | ↳ Elevación de rodillas colgado | `pre:elevacion-piernas` | carga | calistenia | su base | 120 |
| `pre:elevacion-piernas-l` | ↳ Elevación de piernas en L | `pre:elevacion-piernas` | carga | calistenia | su base | 120 |
| `pre:pallof` | Pallof press | — | carga | maquina | él mismo | 120 |
| `pre:lenador` | Leñador en polea | — | carga | maquina | él mismo | 120 |
| `pre:crunch-polea` | Crunch en polea | — | carga | maquina | él mismo | 120 |
| `pre:hiperextension` | Hiperextensión lumbar | — | carga | calistenia | él mismo | 120 |
| `pre:giros-rusos` | Giros rusos | — | carga | calistenia | él mismo | 120 |

#### Pliometría y transición (8 ejercicios, 3 familias)

| `id` | nombre | `base_id` | `tipo_gym` | `modalidad` | % sobre el RM de | `descanso_s` |
|---|---|---|---|---|---|---|
| `pre:saltos-cajon` | Saltos al cajón | — | transicion | calistenia | — | 120 |
| `pre:saltos-cajon-una-pierna` | ↳ Saltos al cajón a una pierna | `pre:saltos-cajon` | transicion | calistenia | — | 120 |
| `pre:drop-jump` | ↳ Salto en profundidad (drop jump) | `pre:saltos-cajon` | transicion | calistenia | — | 120 |
| `pre:saltos-vallas` | Saltos de vallas (pies juntos) | — | transicion | calistenia | — | 120 |
| `pre:saltos-vallas-una-pierna` | ↳ Saltos de vallas a una pierna | `pre:saltos-vallas` | transicion | calistenia | — | 120 |
| `pre:salto-vertical` | Salto vertical | — | transicion | calistenia | — | 120 |
| `pre:saltos-rodillas-pecho` | ↳ Saltos con rodillas al pecho | `pre:salto-vertical` | transicion | calistenia | — | 120 |
| `pre:pogos` | ↳ Saltos de tobillo (pogos) | `pre:salto-vertical` | transicion | calistenia | — | 120 |

#### Multilanzamientos (balón medicinal) (11 ejercicios, 3 familias)

| `id` | nombre | `base_id` | `tipo_gym` | `modalidad` | % sobre el RM de | `descanso_s` |
|---|---|---|---|---|---|---|
| `pre:balon-pase-pecho` | Pase de pecho a la pared, dos brazos | — | transicion | peso_libre | — | 120 |
| `pre:balon-pecho-pared-uno` | ↳ Pase de pecho a la pared, un brazo | `pre:balon-pase-pecho` | transicion | peso_libre | — | 120 |
| `pre:balon-cabeza-pared` | ↳ Lanzamiento por encima de la cabeza a la pared, dos brazos | `pre:balon-pase-pecho` | transicion | peso_libre | — | 120 |
| `pre:balon-cabeza-pared-uno` | ↳ Lanzamiento por encima de la cabeza a la pared, un brazo | `pre:balon-pase-pecho` | transicion | peso_libre | — | 120 |
| `pre:balon-lateral-pared` | ↳ Lanzamiento lateral a la pared | `pre:balon-pase-pecho` | transicion | peso_libre | — | 120 |
| `pre:balon-slam` | Lanzamiento al suelo de frente | — | transicion | peso_libre | — | 120 |
| `pre:balon-suelo-lado` | ↳ Lanzamiento al suelo de lado a lado | `pre:balon-slam` | transicion | peso_libre | — | 120 |
| `pre:balon-banco-pecho` | Lanzamiento en banco hacia arriba, de pecho | — | transicion | peso_libre | — | 120 |
| `pre:balon-banco-cabeza` | ↳ Lanzamiento en banco hacia arriba, por encima de la cabeza | `pre:balon-banco-pecho` | transicion | peso_libre | — | 120 |
| `pre:balon-banco-pecho-uno` | ↳ Lanzamiento en banco hacia arriba, de pecho a un brazo | `pre:balon-banco-pecho` | transicion | peso_libre | — | 120 |
| `pre:balon-banco-cabeza-uno` | ↳ Lanzamiento en banco hacia arriba, por encima de la cabeza a un brazo | `pre:balon-banco-pecho` | transicion | peso_libre | — | 120 |

Las variantes que aparecen en el boceto como «Variante tuya» (por ejemplo, con plataforma de 10 cm) **no** son predefinidas: las crea el usuario.
