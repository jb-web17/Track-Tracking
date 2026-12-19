# Propuesta · Carrera

**Estado:** actualizada con tus respuestas del 19 dic 2026. No hay nada construido: faltan tus respuestas a las 4 preguntas del apartado 6. Cuando esté hecha, este archivo se borra.

**Fuentes:**
- `boceto/Carrera.dc.html`;
- el contrato, ya actualizado: 4.1, 4.4, 4.6, 5.2, 6, 7, 8, 9, 13 y 16;
- lo ya construido en Gimnasio.

Donde el boceto y el contrato chocan, manda el contrato.

**Se construye después de Marcas,** que deja hechos dos trozos que hacen falta aquí: escribir un tiempo y los campos de vallas. Lleva dos commits: la lógica con sus pruebas y luego la pantalla. Lo que afecta a los datos (fuera la fórmula y los tiempos de partida) va antes, en el primer commit de Marcas, porque entra en la migración 1 → 2.

---

## 0. Qué cambia con tus respuestas

| | Antes | Ahora |
|---|---|---|
| **Intensidad del bloque** | Calculaba el objetivo: marca ÷ 0,85 | Es tu sensación. Se guarda y no calcula nada. |
| **Objetivo** | Automático, con opción a mano | Solo a mano, si quieres. En el bloque, por distancia, o en una serie (1.2). |
| **Sin objetivo** | Salía uno de los ajustes | Sin color. |
| **Colores** | Verde y ámbar | Verde hasta un 2 %, ámbar hasta un 5 %, rojo más de un 5 %, por encima y por debajo. |
| **Tus marcas** | Fijaban el objetivo | Dan el PR y la diferencia con tu mejor marca, en gris. |
| **Tarjeta «Tu tiempo al 100 %»** | Arriba de la pantalla | Desaparece. |
| **Tiempos de partida** (7,50, 20,00 y 27,00) | En los ajustes de todos | Fuera, también de tu móvil al migrar. |

**Los límites de color con 21,00 s:** 20,58 y 21,42 son verdes; 20,57 y 21,43, ámbar; 19,95 y 22,05, ámbar; 19,94 y 22,06, rojos. En tu mensaje, 20,58 y 21,42 caían en dos colores a la vez: justo en el límite, gana el mejor.

**Tu pregunta 3, confirmada: el pasado ya no cambia.** El objetivo vive en cada serie (`objetivo_cs`). Cambiarlo hoy en un bloque no toca los entrenos guardados. Lo único que sí puede moverse es la diferencia con tu mejor marca, si añades después una marca con fecha anterior: pasa lo mismo con los PR, y es correcto.

**Los entrenos antiguos quedan sin objetivo ni color.** Ninguno lo tenía guardado. No se pierde nada que hayas visto, porque esta pantalla no ha existido nunca.

---

## 1. Pantallas y cómo se llega a ellas

```
Inicio ─ «Iniciar entreno» ─ «Carrera» ──► Sesión ──► Carrera, con «Nuevo bloque» abierta
Sesión ─ tarjeta «Carrera» ──► Carrera
Sesión ─ «+ Añadir ejercicio» ─ «Series y rodajes» ──► Sesión ──► Carrera
Carrera ─ tocar un tiempo ──► teclado
Carrera ─ tocar una distancia ──► menú de la serie
Carrera ─ «Objetivo» del bloque ──► hoja «Objetivo del bloque»
```

Desde Inicio no pasa por la lista de ejercicios: en carrera solo hay uno (4.2).

### 1.1 Carrera

Las 3 × 150 m del 30 nov de `ejemplo_v1.json`, si les hubieras puesto 17,80 s:

```
‹  Carrera                                  [Carga 2]
   Lunes, 30 nov · [Pista ▾] [Día de test]
Duración 18 min     Distancia 300 m     Series 2 / 3

┌ Bloque 1   [Intensidad 90 %]                ✕ ┐
│ Objetivo · 150 m 17,80 s              Cambiar │
│ ✓ 150 m  clavos                       18,00 s │  verde
│   obj 17,80 s                         +0,20 s │
│   +0,10 s de tu mejor marca                   │  gris
│   ↓ rec 3:00                                  │
│ ✓ 150 m  clavos                       18,30 s │  ámbar
│   obj 17,80 s                         +0,50 s │
│   +0,40 s de tu mejor marca                   │
│   ↓ rec 3:00                                  │
│ ▶ 150 m  clavos                             — │
│   obj 17,80 s                       siguiente │
│ + Serie    Rec. tras bloque − 5:00 +  Repetir │
└───────────────────────────────────────────────┘
[ + Añadir bloque ]            [ Terminar entreno ]
```

La tercera se hizo en 18,75 s: saldría en rojo, +0,95 s.

- **Cabecera:** como la de Gimnasio, más la superficie (pista o calle), que cambia al tocarla.
- **Cifras:** duración, distancia de las series hechas («1,11 km» desde 1.000 m) y series hechas / total.
- **Un bloque por tarjeta:**
  - la intensidad, que al tocarla pasa por 70, 75, 80, 85, 90, 95 y 100 %;
  - el objetivo de cada distancia, o «+ Objetivo» si no tiene;
  - sus series, con la recuperación entre una y otra;
  - abajo, «+ Serie», la recuperación tras el bloque (en el último no sale) y «Repetir bloque», que copia las series y sus objetivos, sin los tiempos.
- **Cada serie:** distancia, etiquetas «clavos», «vallas 5 × 91,4 cm» y «TEST», el tiempo, el objetivo con la diferencia y, hecha la serie, cuánto le falta o le sobra a tu mejor marca.
- **El color va siempre con la diferencia escrita,** para no depender solo de él.
- **La siguiente por hacer** va marcada.
- **Resumen al pie,** cuando hay series hechas: una línea por distancia y calzado. Ejemplo: «150 m · clavos · 3 series · media 18,35 s · en objetivo 1 de 3».

### 1.2 Cómo se pone un objetivo

**En el bloque, uno por distancia.** Un bloque puede mezclar distancias (3 × 60 m y 1 × 150 m), y un solo tiempo no serviría para las dos:

```
Objetivo del bloque 1
60 m     [  7,90 s ]   Último: 7,85 s · 23 nov
150 m    [    —    ]
[ Solo las pendientes ]  [ También las 2 hechas ]
[ Guardar ]
```

- Se escribe con el teclado de tiempos, o tocando «Último», que trae el que pusiste la última vez en esa distancia con esa misma intensidad. **Nunca se rellena solo.**
- **Las series hechas conservan el objetivo con el que las corriste.** Si quieres cambiarlo también en ellas, hay un botón. Si ya están todas hechas, va a todas.
- **En una sola serie:** en su menú, con «Quitar objetivo». Si en un bloque no son todos iguales, arriba dice «150 m varios».
- **Al crear el bloque** también se puede poner, en la misma hoja.
- **Una serie añadida o insertada** toma el objetivo de las de su misma distancia en el bloque. Si cambias la distancia de una serie, el objetivo se quita: el de 150 m no sirve para 60.

### 1.3 Apuntar un tiempo

- **Tocar el tiempo** abre el teclado propio de Gimnasio, sin coma y sin + ni −. Los números entran por la derecha, como en el boceto: `742` es 7,42 s y `14823` es 1:48,23.
- **✓** guarda el tiempo, cierra el teclado y empieza el descanso. No salta a la serie siguiente: ahora toca recuperar.
- **Una serie hecha** se corrige igual. Corregir no reinicia el descanso.
- **No hay ✓ sin teclado,** como en Gimnasio: el objetivo no es un tiempo hecho.

### 1.4 Menú de la serie

Se abre tocando la distancia:
- distancia;
- objetivo, con «Quitar objetivo». Con vallas no sale (pregunta 2);
- recuperación tras la serie;
- calzado, y vallas (nº, altura y separación);
- «Aplicar a las siguientes pendientes», para el calzado y para las vallas;
- RPE de 1 a 10, con la serie hecha;
- «Marcar como test», en día de test, con la serie hecha y sin vallas;
- «+ Insertar serie debajo», «No realizada», «Dejar pendiente» y «Eliminar serie».

### 1.5 «Nuevo bloque» y «+ Serie»

- **Nuevo bloque:**
  - las series se forman a trozos: «3 × 60 m», «1 × 150 m»…;
  - atajos con las distancias ya usadas;
  - el objetivo de cada distancia, opcional;
  - calzado y vallas de las que se añadan a continuación;
  - recuperación entre series y tras el bloque;
  - intensidad;
  - el botón dice cuántas: «Crear bloque · 4 series».
- **De partida,** como el boceto: 85 %, 3:00 entre series y 5:00 tras el bloque.
- **«+ Serie» e «Insertar debajo»:** distancia, cuántas y vallas. La recuperación y el calzado salen de la serie anterior.
- **La recuperación** va de 30 en 30 s, de 0:00 a 20:00, con atajos: 1:00, 1:30, 2:00, 3:00, 4:00, 5:00 y 8:00 entre series; 3:00, 5:00, 8:00 y 10:00 tras el bloque.

### 1.6 Descanso común

El temporizador es el mismo que el de Gimnasio. En Carrera empieza al guardar un tiempo, con:
- la recuperación de esa serie;
- si es la última del bloque, la recuperación tras el bloque;
- si es la última del entreno, ninguna.

Si apuntas el tiempo tarde, el descanso también empieza tarde: para eso está «−15». No sale a posteriori ni al editar.

### 1.7 Tests al terminar

La hoja «Guardar tus tests en Marcas» vale para las dos secciones. En carrera no hay nada que estimar, así que solo ofrece «Guardar» o «No guardar»:

```
60 m · con clavos
[ Guardar 7,42 s ]   [ No guardar ]
```

---

## 2. Qué lee y qué escribe (con los nombres del contrato)

**Lee:**
- de la sesión: `fecha`, `inicio_ms`, `es_dia_test` y la sección `carrera`;
- los entrenos guardados y las `referencias` de carrera, para tu mejor marca anterior con la misma clave;
- los entrenos guardados, para las distancias ya usadas y el último objetivo;
- las semanas, para la etiqueta.

**Escribe** en el borrador, que se autoguarda, o en la copia de edición:

| Boceto (`Carrera.dc.html`) | Contrato |
|---|---|
| `surface` (`Pista`/`Calle`) | `superficie` (`pista`/`calle`) |
| `blocks[].int`, `recB` (minutos) | `intensidad_pct`, `recuperacion_bloque_s` (segundos) |
| `series[].d`, `t`, `obj` | `distancia_m`, `tiempo_cs`, `objetivo_cs` (`null` si no hay) |
| `rec` (minutos) | `recuperacion_s` (segundos) |
| `cl` | `clavos` |
| `va.n`, `va.h`, `va.s` | `vallas.n`, `vallas.altura_mm`, `vallas.separacion_cm` |
| `e`: `pend`, `hecha`, `no` | `estado`: `pendiente`, `hecha`, `no_realizada` |
| — (no está en el boceto) | `rpe`, `es_test` |
| — | el `id` de cada bloque y serie, `nota: null` y `pr: false` (se calcula al guardar) |
| — | `descanso_s` se copia del catálogo, pero aquí no se usa: mandan las recuperaciones |

**El objetivo del bloque no tiene campo propio:** se escribe en el `objetivo_cs` de sus series.

**Los ajustes no se tocan.** `objs`, del boceto, desaparece.

**Al terminar,** una `Referencia` por cada test que guardes: `seccion: "carrera"`, `clave` `60|1`, `valor` el tiempo en centésimas, `metodo: "real"`, `reps_test: null`, `serie_id`, `origen: "test"` y la `fecha` de la sesión.

**Se calcula, sin guardarlo:** las dos diferencias, el color, la distancia total, el resumen y el último objetivo.

**No se guarda,** porque es estado de pantalla: `sheet`, `sel`, `kp`, `nb`, `as`, `addTo` y `finished`. El `tests` del boceto son las marcas.

### Qué cambia en el esquema (dentro de la migración 1 → 2)

- **Sale** `ajustes.objetivos_distancia_cs`.
- **No cambia de forma, pero sí de significado:** `objetivo_cs: null` era «calcúlalo» y ahora es «sin objetivo».
- `pruebas/ejemplo_v2.json` se regenera sin ese campo.
- **Un navegador ya migrado** (`localhost:5173`) se queda con el campo viejo. No molesta: la app no lo lee.

---

## 3. Qué se reutiliza

| Pieza | En Carrera |
|---|---|
| Barra de descanso, vibración y pantalla encendida | Tal cual. |
| Hojas, contador − valor +, cifras y «atrás» | Tal cual. |
| Cabecera con fecha, día de test y etiqueta de la semana | Hoy está dentro de Gimnasio: se saca a una pieza común. |
| Teclado propio | Se le añade el modo «tiempo». Sirve también para el objetivo. |
| Hoja de tests al terminar | Se le añade carrera. Hoy solo busca tests de gimnasio. |
| Mejor marca anterior | Hecha dentro del cálculo del PR: se saca para usar la misma en los dos sitios. |
| Fórmula del objetivo (`objetivoCarrera`) | **Se borra,** con sus tres pruebas. |
| Aviso «entrenos posteriores calcularán sus objetivos» | **Se borra:** una marca de carrera ya no calcula nada. |
| PR y Excel | Hechos y probados. |
| Escribir un tiempo y campos de vallas | De Marcas. |
| Añadir, confirmar y deshacer series | **No se reutiliza:** la de Gimnasio trabaja con reps y kg, y aquí hay bloques. Va en un archivo propio, `dominio/carrera.ts`. |

Al construir se corrige también una línea de `CLAUDE.md`, que aún dice que los objetivos se calculan con referencias.

---

## 4. Cómo encaja con el «atrás»

| Pantalla u hoja | Entradas | «Atrás» |
|---|---|---|
| Carrera | +1 | Vuelve a Sesión. |
| Teclado, menú de la serie, «Objetivo del bloque», «Nuevo bloque», «+ Serie», «¿Eliminar el bloque?» | una entre todas, como en Gimnasio | La cierra. Pasar de una a otra no añade entradas. |
| Inicio → «Iniciar entreno» → «Carrera» | Sesión ocupa la de la hoja; Carrera y «Nuevo bloque» añaden 1 cada una | De la hoja a Carrera, de Carrera a Sesión y de Sesión a Inicio. |
| «Terminar entreno» desde Carrera | las de Sesión | Como en Gimnasio: antes de guardar, vuelve a Carrera; después, a Inicio. |
| Barra de descanso | 0 | No es una capa. |

---

## 5. Cambios respecto al boceto

### Choques con el contrato (manda el contrato)

1. **El objetivo no sale de ningún test ni de los ajustes** (5.2). Fuera la tarjeta «Objetivos por distancia».
2. **Colores en los dos sentidos** (5.2). El boceto da por bueno todo lo que sea más rápido.
3. **Recuperaciones en segundos** (2 y 5.2). El boceto usa minutos enteros: no se podría poner 1:30.
4. **Una serie con vallas no tiene objetivo** (5.2). El boceto deja poner uno (pregunta 2).
5. **El resumen separa clavos y zapatillas** (7 y 8). El boceto los mezcla en una media.
6. **RPE en cada serie** (5.2). El boceto no lo tiene.
7. **«Terminar entreno»** usa las hojas de Sesión (título, pendientes, tests y PR). Fuera «Terminar carrera», su hoja de pendientes y «Ver resumen».

### Lo que propuse y queda como estaba

8. **El tiempo y el menú, por separado.** En el boceto, tocar una serie abre una sola hoja con todo y el teclado al fondo.
9. **«Aplicar a las siguientes» no toca las series hechas:** cambiaría el calzado de tiempos ya apuntados y, con él, sus PR.
10. **Cambiar la distancia de una serie.** En el boceto hay que borrarla y crear otra.
11. **Calzado al crear el bloque.** De partida, el de la última serie del entreno.
12. **Escribir el objetivo con el teclado.** En el boceto solo hay − y + de 0,05 s: bajar de 20,00 a 18,00 serían 40 toques.
13. **Eliminar un bloque con series hechas pide confirmación.**
14. **«Ya usadas» incluye los últimos entrenos.** En el boceto solo salen las de hoy.
15. **Separación de 35 m** entre los atajos de vallas, para el 400 m vallas. Los del boceto son 8,50 y 9,14 m, y van de 10 en 10 cm.
16. **«Series y rodajes» entra una sola vez.** Si ya está, la lista dice «En la sesión» y no deja marcarlo. Si una copia trae dos, se ven los bloques de los dos.

---

## 6. Preguntas para ti

1. **¿Quito del todo «Objetivos por distancia» de los ajustes?** **Recomiendo** que sí, y ya está así en el contrato. Un objetivo por defecto por distancia no encaja: el de un 150 m suave no es el de uno a tope. En su lugar, «Último» ofrece el que pusiste la última vez en esa distancia **con esa misma intensidad**, sin nada que mantener. Además de los tres de fábrica, se iría cualquier otro valor; en tu móvil no puede haber ninguno, porque ninguna pantalla deja escribirlos.

2. **¿Dejo poner objetivo a las series con vallas?** El contrato lo prohíbe porque la fórmula usaba tu marca sin vallas. Sin fórmula, ese motivo desaparece: el tiempo lo pones tú. **Recomiendo** permitirlo, como línea aparte en el bloque («60 m vallas»). Hasta que me digas, el contrato sigue diciendo que no.

3. **¿Un test lleva color?** En un test vas a tope, y con tu regla ir más de un 5 % más rápido es rojo. Ejemplo: objetivo 7,90 s en 60 m, haces 7,42 s: sería **rojo y PR a la vez**. **Recomiendo** que una serie marcada como test no lleve color: su resultado es el PR. En las series normales se queda tu regla, aunque alguna salga roja y PR.

4. **¿Añado la columna «Objetivo (s)» a la hoja Carrera del Excel?** Antes no hacía falta, porque se calculaba. Ahora es un dato tuyo que solo está en la app. **Recomiendo** que sí, después de «Tiempo (s)».

**Un efecto de los porcentajes:** en 60 m, un 2 % son 0,15 s (con 7,50 s, verde de 7,35 a 7,65). Si cronometras a mano, tu propio error puede cambiar el color. Lo dejaría así; en distancias largas no se nota.

---

## 7. Pruebas

### 7.1 Automáticas

Con `ejemplo_v1.json`, que trae 22 series de carrera en 3 entrenos: todas hechas y con clavos, sin vallas, tests ni objetivos. Lo que falta se cambia dentro de la propia prueba.

- **Sin objetivo:** las 22 series salen sin color, sea cual sea la intensidad.
- **Color, con 21,00 s:** 19,94 rojo · 19,95 ámbar · 20,57 ámbar · 20,58 verde · 21,42 verde · 21,43 ámbar · 22,05 ámbar · 22,06 rojo.
- **30 nov, 3 × 150 m a 17,80 s:** 18,00 verde, 18,30 ámbar y 18,75 rojo.
- **Objetivo del bloque:**
  - va a las pendientes de esa distancia, y no a las hechas si no se pide;
  - 60 y 150 m en el mismo bloque, cada uno con el suyo;
  - cambiarlo en una serie no cambia las demás;
  - «Último»: la misma distancia con la misma intensidad, del entreno más reciente;
  - un entreno guardado no cambia al poner otro objetivo en el de hoy.
- **Diferencia con tu mejor marca:**
  - 30 nov, 60 m: 7,42 s → -0,06 s de 7,48;
  - 30 nov, 150 m: 18,00 s → +0,10 s de 17,90, del 28 nov;
  - 300 m: sin marca anterior, no sale.
- **Migración 1 → 2:** los ajustes pierden `objetivos_distancia_cs`, y una instalación nueva no lo trae.
- **Cifras:** 760 m el 23 nov, 600 m el 28 nov y 1,11 km el 30 nov.
- **Resumen del 30 nov:** 60 m, 6 series, media 7,53 s; 150 m, 3 series, media 18,35 s. Si una pasa a zapatillas, sale en otra línea.
- **Bloques:**
  - crear uno con «3 × 60» y «1 × 150»: 4 series en orden, con `id` distintos;
  - repetir: con los objetivos, sin tiempos, estados, RPE ni tests, y con `id` nuevos;
  - eliminar; al quitar la última serie desaparece el bloque y, con el último bloque, la sección.
- **Series:**
  - guardar un tiempo, corregirlo, «No realizada» y «Dejar pendiente»;
  - insertar debajo, con la recuperación, el calzado y el objetivo que le tocan;
  - cambiar la distancia quita el objetivo;
  - «Aplicar a las siguientes» no toca las hechas;
  - la siguiente pendiente, aunque esté en otro bloque.
- **Teclado de tiempo:**
  - `7` → 0,07; `742` → 7,42; `2013` → 20,13; `14823` → 1:48,23;
  - 6 cifras como mucho; un 0 delante no cuenta;
  - `17500` no se puede guardar: 1 min y 75 s no es un tiempo.
- **Descanso:** el de la serie, el del bloque tras la última, y ninguno tras la última del entreno. Corregir no lo reinicia.
- **Tests:**
  - el 7,42 del 30 nov como test crea la marca `60|1` de 742, enlazada a su serie;
  - al editarla a zapatillas, la marca pasa a `60|0`;
  - con vallas no se puede marcar.
- **Validación:** todo lo que escribe la pantalla pasa `validarDatos`.
- **«Atrás»:** Inicio → Carrera con la hoja abierta, y volver paso a paso.

### 7.2 A mano (ordenador y móvil)

- Un entreno completo: dos bloques, objetivo en uno, apuntar, corregir, repetir un bloque y terminar.
- El descanso, al ir de Carrera a Gimnasio y volver.
- Una serie con vallas y otra sin, en el mismo bloque.
- Un test: guardarlo y verlo en Marcas. «Corregir en el entreno» abre Carrera en esa serie.
- Editar un entreno guardado y añadir uno a posteriori: sin descanso.
- A 390 × 844 y a 360 × 640: el teclado y el descanso no tapan la serie que toca.
- **En la pista:** ¿se apunta un tiempo sin equivocarse con el dedo cansado y al sol?

---

## 8. Qué no entra en este bloque

- **Calcular tu «85 %» real** con tus datos: idea para la v1.1, apuntada en `ESTADO.md`.
- **Columna «anterior»:** el contrato (9) la pide en gimnasio, saltos y lanzamientos, no en carrera.
- **Ritmo por km** (v1.2) y **repetir una sesión anterior** (v1.1).
- **Cronómetro:** los tiempos se escriben, como en el boceto.
- **Vallas avanzadas** (v1.2).
- **Una nota por serie:** el contrato tiene el campo, pero el boceto no la pide, igual que en Gimnasio.
