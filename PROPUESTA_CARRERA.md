# Propuesta · Carrera

**Estado:** pendiente de tu respuesta (19 dic 2026). No hay nada construido. Cuando esté aprobada y hecha, este archivo se borra.

**Fuentes:**
- `boceto/Carrera.dc.html`;
- el contrato: 4.1, 4.4, 4.6, 5.2, 6, 7, 8, 9 y 16;
- lo ya construido en Gimnasio.

Donde el boceto y el contrato chocan, manda el contrato.

**Se construye después de Marcas,** que deja hechos dos trozos que hacen falta aquí: escribir un tiempo y los campos de vallas. Lleva dos commits: la lógica con sus pruebas y luego la pantalla.

---

## 1. Pantallas y cómo se llega a ellas

```
Inicio ─ «Iniciar entreno» ─ «Carrera» ──► Sesión ──► Carrera, con «Nuevo bloque» abierta
Sesión ─ tarjeta «Carrera» ──► Carrera
Sesión ─ «+ Añadir ejercicio» ─ «Series y rodajes» ──► Sesión ──► Carrera
Carrera ─ tocar un tiempo ──► teclado
Carrera ─ tocar una distancia ──► menú de la serie
```

Desde Inicio no pasa por la lista de ejercicios: en carrera solo hay uno (4.2).

### 1.1 Carrera

```
‹  Carrera                                  [Carga 2]
   Lunes, 30 nov · [Pista ▾] [Día de test]
Duración 12 min     Distancia 60 m      Series 1 / 10

┌ Tu tiempo al 100 % ─────────────────── Editar ┐
│ 60 m clavos 7,48 s · tu marca   150 m 20,00 s │
└───────────────────────────────────────────────┘
┌ Bloque 1   [Intensidad 85 %]                ✕ ┐
│ ✓  60 m  clavos                        7,42 s │
│    obj 8,80 s · de tu marca           -1,38 s │
│    ↓ rec 3:00                                 │
│ ▶  60 m  clavos                             — │
│    obj 8,80 s · de tu marca         siguiente │
│ + Serie    Rec. tras bloque − 5:00 +  Repetir │
└───────────────────────────────────────────────┘
        Recuperación entre bloques · 5:00
[ + Añadir bloque ]            [ Terminar entreno ]
```

- **Cabecera:** como la de Gimnasio, más la superficie (pista o calle), que cambia al tocarla.
- **Cifras:** duración, distancia de las series hechas («1,11 km» desde 1.000 m) y series hechas / total.
- **«Tu tiempo al 100 %»:** de dónde sale el objetivo de cada distancia del entreno (preguntas 1 a 3). Si hay marca, manda la marca, que se cambia en Marcas. Si no, el tiempo lo escribes tú aquí.
- **Un bloque por tarjeta:**
  - la intensidad, que al tocarla pasa por 70, 75, 80, 85, 90, 95 y 100 %;
  - sus series, con la recuperación entre una y otra;
  - abajo, «+ Serie», la recuperación tras el bloque (en el último no sale) y «Repetir bloque», que lo copia sin los tiempos.
- **Cada serie:** distancia, etiquetas «clavos», «vallas 5 × 91,4 cm» y «TEST», el objetivo y de dónde sale, el tiempo y la diferencia.
- **Color de una serie hecha:** verde si llega al objetivo y ámbar si no. Sin color si no hay objetivo.
- **La siguiente por hacer** va marcada.
- **Resumen al pie,** cuando hay series hechas: una línea por distancia y calzado. Ejemplo: «150 m · clavos · 3 series · media 18,35 s · 3 de 3 cumplen».

### 1.2 Apuntar un tiempo

- **Tocar el tiempo** abre el teclado propio de Gimnasio, sin coma y sin + ni −. Los números entran por la derecha, como en el boceto: `742` es 7,42 s y `14823` es 1:48,23.
- **✓** guarda el tiempo, cierra el teclado y empieza el descanso. No salta a la serie siguiente: ahora toca recuperar.
- **Una serie hecha** se corrige igual. Corregir no reinicia el descanso.
- **No hay ✓ sin teclado,** como en Gimnasio: el objetivo no es un tiempo hecho.

### 1.3 Menú de la serie

Se abre tocando la distancia:
- distancia;
- objetivo: el automático o uno tuyo, con «Volver al objetivo automático». Con vallas no sale;
- recuperación tras la serie;
- calzado, y vallas (nº, altura y separación);
- «Aplicar a las siguientes pendientes», para el calzado y para las vallas;
- RPE de 1 a 10, con la serie hecha;
- «Marcar como test», en día de test y con la serie hecha (pregunta 5);
- «+ Insertar serie debajo», «No realizada», «Dejar pendiente» y «Eliminar serie».

### 1.4 «Nuevo bloque» y «+ Serie»

- **Nuevo bloque:**
  - las series se forman a trozos: «3 × 60 m», «1 × 150 m»…;
  - atajos con las distancias ya usadas;
  - calzado y vallas de las que se añadan a continuación;
  - recuperación entre series y tras el bloque;
  - intensidad;
  - el botón dice cuántas: «Crear bloque · 4 series».
- **De partida,** como el boceto: 85 %, 3:00 entre series y 5:00 tras el bloque.
- **«+ Serie» e «Insertar debajo»:** distancia, cuántas y vallas. La recuperación y el calzado salen de la serie anterior.

### 1.5 Descanso común

El temporizador es el mismo que el de Gimnasio. En Carrera empieza al guardar un tiempo, con:
- la recuperación de esa serie;
- si es la última del bloque, la recuperación tras el bloque;
- si es la última del entreno, ninguna.

Si apuntas el tiempo tarde, el descanso también empieza tarde: para eso está «−15». No sale a posteriori ni al editar.

### 1.6 Tests al terminar

La hoja «Guardar tus tests en Marcas» vale para las dos secciones. En carrera no hay nada que estimar, así que solo ofrece «Guardar» o «No guardar»:

```
60 m · con clavos
[ Guardar 7,42 s ]   [ No guardar ]
```

---

## 2. Qué lee y qué escribe (con los nombres del contrato)

**Lee:**
- de la sesión: `fecha`, `inicio_ms`, `es_dia_test` y la sección `carrera`;
- las `referencias` de carrera con la misma distancia y calzado, para la vigente (4.6);
- `ajustes.objetivos_distancia_cs`;
- las semanas, para la etiqueta, y los entrenos guardados, para las distancias ya usadas.

**Escribe** en el borrador, que se autoguarda, o en la copia de edición:

| Boceto (`Carrera.dc.html`) | Contrato |
|---|---|
| `surface` (`Pista`/`Calle`) | `superficie` (`pista`/`calle`) |
| `blocks[].int`, `recB` (minutos) | `intensidad_pct`, `recuperacion_bloque_s` (segundos) |
| `series[].d`, `t`, `obj` | `distancia_m`, `tiempo_cs`, `objetivo_cs` (solo si lo pones tú) |
| `rec` (minutos) | `recuperacion_s` (segundos) |
| `cl` | `clavos` |
| `va.n`, `va.h`, `va.s` | `vallas.n`, `vallas.altura_mm`, `vallas.separacion_cm` |
| `e`: `pend`, `hecha`, `no` | `estado`: `pendiente`, `hecha`, `no_realizada` |
| — (no está en el boceto) | `rpe`, `es_test` |
| — | el `id` de cada bloque y serie, `nota: null` y `pr: false` (se calcula al guardar) |
| — | `descanso_s` se copia del catálogo, pero aquí no se usa: mandan las recuperaciones |

**Escribe aparte, en los ajustes** y al momento: `objetivos_distancia_cs`, si editas «Tu tiempo al 100 %» (es `objs` en el boceto). No es del entreno: descartarlo no lo deshace.

**Al terminar,** una `Referencia` por cada test que guardes: `seccion: "carrera"`, `clave` `60|1`, `valor` el tiempo en centésimas, `metodo: "real"`, `reps_test: null`, `serie_id`, `origen: "test"` y la `fecha` de la sesión.

**Se calcula, sin guardarlo:** el objetivo automático, la diferencia, el color, la distancia total y el resumen.

**No se guarda,** porque es estado de pantalla: `sheet`, `sel`, `kp`, `nb`, `as`, `addTo`, `editObjs` y `finished`. El `tests` del boceto son las marcas.

**No cambia el esquema.**

---

## 3. Qué se reutiliza

| Pieza | En Carrera |
|---|---|
| Barra de descanso, vibración y pantalla encendida | Tal cual. |
| Hojas, contador − valor +, cifras y «atrás» | Tal cual. |
| Cabecera con fecha, día de test y etiqueta de la semana | Hoy está dentro de Gimnasio: se saca a una pieza común. |
| Teclado propio | Se le añade el modo «tiempo». |
| Hoja de tests al terminar | Se le añade carrera. Hoy solo busca tests de gimnasio. |
| Marca vigente, sin contar las de este mismo entreno | Hecha para el RM: se generaliza a tiempos. |
| Fórmula del objetivo, PR, avisos al editar y Excel | Hechos y probados. Un arreglo: el aviso de una marca nueva de test dice siempre «pesos»; en carrera son «objetivos». |
| Escribir un tiempo y campos de vallas | De Marcas. |
| Añadir, confirmar y deshacer series | **No se reutiliza:** la de Gimnasio trabaja con reps y kg, y aquí hay bloques. Va en un archivo propio, `dominio/carrera.ts`. |

---

## 4. Cómo encaja con el «atrás»

| Pantalla u hoja | Entradas | «Atrás» |
|---|---|---|
| Carrera | +1 | Vuelve a Sesión. |
| Teclado, menú de la serie, «Nuevo bloque», «+ Serie», «¿Eliminar el bloque?» | una entre todas, como en Gimnasio | La cierra. Pasar de una a otra no añade entradas. |
| Inicio → «Iniciar entreno» → «Carrera» | Sesión ocupa la de la hoja; Carrera y «Nuevo bloque» añaden 1 cada una | De la hoja a Carrera, de Carrera a Sesión y de Sesión a Inicio. |
| «Terminar entreno» desde Carrera | las de Sesión | Como en Gimnasio: antes de guardar, vuelve a Carrera; después, a Inicio. |
| Barra de descanso | 0 | No es una capa. |

---

## 5. Cambios respecto al boceto

### Choques con el contrato (manda el contrato)

1. **Recuperaciones en segundos** (2 y 5.2). El boceto usa minutos enteros: no se podría poner 1:30.
2. **Una serie con vallas no tiene objetivo** (5.2). El boceto deja poner uno a mano.
3. **El objetivo depende del calzado** (5.2). El boceto usa el mismo test para clavos y zapatillas.
4. **«De tu marca» en vez de «test».** El objetivo sale de la marca vigente, que también puede ser de competición o escrita a mano.
5. **Un test de hoy no cambia los objetivos de hoy** (4.6), solo los de los entrenos siguientes.
6. **El resumen separa clavos y zapatillas** (7 y 8). El boceto los mezcla en una media.
7. **RPE en cada serie** (5.2). El boceto no lo tiene.
8. **Sin rojo.** El boceto va de ámbar a rojo según cuánto te pases. Aplico lo que decidiste para Gimnasio y el Resumen: verde o ámbar.
9. **«Terminar entreno»** usa las hojas de Sesión (título, pendientes, tests y PR). Fuera «Terminar carrera», su hoja de pendientes y «Ver resumen».

### Lo que propongo yo

10. **El tiempo y el menú, por separado.** En el boceto, tocar una serie abre una sola hoja con objetivo, recuperación, calzado, vallas y, debajo, el teclado. Recién acabada una serie, los números quedarían al fondo. Con dos zonas, apuntar un tiempo son dos toques y los números.
11. **«Aplicar a las siguientes» no toca las series hechas.** En el boceto, sí: cambiaría el calzado de tiempos ya apuntados y, con él, sus PR.
12. **Cambiar la distancia de una serie.** En el boceto hay que borrarla y crear otra.
13. **Calzado al crear el bloque.** En el boceto, un bloque nuevo sale siempre con zapatillas. De partida, el de la última serie del entreno.
14. **Escribir el objetivo con el teclado.** En el boceto solo hay − y + de 0,05 s: bajar de 20,00 a 18,00 serían 40 toques.
15. **Eliminar un bloque con series hechas pide confirmación.** En el boceto se borra al tocar ✕.
16. **«Ya usadas» incluye los últimos entrenos.** En el boceto solo salen las de hoy, así que al empezar no hay ninguna.
17. **Separación de 35 m** entre los atajos de vallas, para el 400 m vallas. Los del boceto son 8,50 y 9,14 m, y van de 10 en 10 cm.
18. **«Series y rodajes» entra una sola vez.** Si ya está, la lista dice «En la sesión» y no deja marcarlo: para añadir más están los bloques. Si una copia trae dos, se ven los bloques de los dos.

**Textos del contrato que habría que precisar si lo apruebas** (sin subir el esquema):
- **4.1 y 5.2:** qué significa `objetivos_distancia_cs` (pregunta 1) y que empieza vacío (pregunta 2).
- **4.4:** cómo se marcan los tests en carrera (pregunta 5).
- **5.2:** quitar la nota de que al boceto le falta el RPE, cuando la pantalla lo tenga.
- **16:** colores de las series de carrera, sin rojo.

---

## 6. Preguntas para ti

1. **Sin marca en una distancia, ¿cómo se calcula el objetivo?** Es el choque importante. Los ajustes guardan un tiempo por distancia (150 m: 20,00 s), y cada documento lo usa de una manera:

   | 150 m, 20,00 s en los ajustes | Bloque al 85 % | Bloque al 95 % |
   |---|---|---|
   | **Contrato** (y código de hoy): es tu tiempo al 100 % y se divide entre la intensidad | 23,53 s | 21,05 s |
   | **Boceto:** es el objetivo tal cual | 20,00 s | 20,00 s |

   **Recomiendo** el contrato: con el boceto, el mismo objetivo vale para ir al 85 % y al 95 %. Pero entonces «Objetivos por distancia» engaña, y por eso la tarjeta se llama «Tu tiempo al 100 %».

2. **¿Quito los tiempos que trae la app de partida?** Una instalación nueva empieza con 60 m en 7,50 s, 150 m en 20,00 s y 200 m en 27,00 s. Son del boceto, no de quien la instala, y aun así dirían en verde o ámbar si cumple. **Recomiendo** empezar sin ninguno: «sin objetivo» hasta que escribas tu marca o tu tiempo. En tu móvil ya están guardados: no los tocaría, pero la tarjeta permite cambiarlos y quitarlos.

3. **Cambiar ese tiempo cambia también el pasado.** Las marcas tienen fecha; los ajustes, no. Si pasas el 150 m de 20,00 a 19,50, los entrenos antiguos sin marca recalculan su objetivo. **Recomiendo** aceptarlo: solo cambian el objetivo y el color al abrir ese entreno, no los tiempos, los PR ni el Resumen. Para un dato con fecha está Marcas. Al editar un entreno guardado, la tarjeta se ve pero no se toca, porque «Descartar cambios» no lo desharía.

4. **¿Ir mucho más rápido que el objetivo es cumplir?** Con tus datos de ejemplo, **las 22 series de carrera salen verdes**, porque van muy por debajo de su objetivo: 60 m al 85 %, objetivo 8,80 s, hechos entre 7,42 y 7,61 s. O los bloques del ejemplo no iban al 85 %, o tú entiendes ese 85 % de otra manera. Dime cuál de las dos.
   - Si es solo el ejemplo, **recomiendo** dejarlo como el boceto: verde si llegas o bajas, con la diferencia a la vista («-1,38 s»).
   - Si para ti el 85 % no es «tiempo ÷ 0,85», hay que cambiar la fórmula del contrato antes de construir.

5. **Tests en carrera (4.4 lo deja para ahora).** **Recomiendo** hacerlo como en Gimnasio: con «Día de test» activo, marcas tú cada test en el menú de una serie hecha. Las series con vallas no se pueden marcar, porque su PR solo se mide en competición. Un PR que no sea test no crea marca, así que no mueve los objetivos: es lo que dice el contrato.

6. **Pasos de la recuperación.** **Recomiendo** de 30 en 30 s, de 0:00 a 20:00, con atajos de 1:00, 1:30, 2:00, 3:00, 4:00, 5:00 y 8:00 entre series, y de 3:00, 5:00, 8:00 y 10:00 tras el bloque.

7. **Límites.** El boceto llega a 10.000 m y 99:59,99. ¿Haces rodajes más largos? Si no, **recomiendo** dejarlo así.

8. **Una superficie por entreno,** como el boceto. Si calientas en calle y haces las series en pista, se apunta una sola. **Recomiendo** dejarlo: la superficie no cuenta para los PR (contrato, 7).

---

## 7. Pruebas

### 7.1 Automáticas

Con `ejemplo_v1.json`, que trae 22 series de carrera en 3 entrenos: todas hechas y con clavos, sin vallas, tests ni objetivos a mano. Lo que falta se cambia dentro de la propia prueba.

- **Objetivo:**
  - 60 m con clavos al 85 %, con la marca de 7,48 s → 8,80 s; el 7,42 del 30 nov, -1,38 s;
  - el mismo 60 m con zapatillas no usa esa marca;
  - 150 m al 90 % sin marca → 22,22 s (si apruebas la pregunta 1);
  - a mano, el tuyo; con vallas, ninguno;
  - con la marca de un test de ese mismo entreno, no cambia.
- **Color:** en el objetivo o por debajo, verde; una centésima más, ámbar; sin objetivo, sin color.
- **Cifras:** 760 m el 23 nov, 600 m el 28 nov y 1,11 km el 30 nov.
- **Resumen del 30 nov:** 60 m, 6 series, media 7,53 s; 150 m, 3 series, media 18,35 s. Si una pasa a zapatillas, sale en otra línea.
- **Bloques:**
  - crear uno con «3 × 60» y «1 × 150»: 4 series en orden, con `id` distintos;
  - repetir: sin tiempos, estados, RPE ni tests, y con `id` nuevos;
  - eliminar; al quitar la última serie desaparece el bloque y, con el último bloque, la sección.
- **Series:**
  - guardar un tiempo, corregirlo, «No realizada» y «Dejar pendiente»;
  - insertar debajo, con la recuperación y el calzado de la anterior;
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
  - el aviso habla de «objetivos», no de «pesos».
- **Validación:** todo lo que escribe la pantalla pasa `validarDatos`.
- **«Atrás»:** Inicio → Carrera con la hoja abierta, y volver paso a paso.

### 7.2 A mano (ordenador y móvil)

- Un entreno completo: dos bloques, apuntar, corregir, repetir un bloque y terminar.
- El descanso, al ir de Carrera a Gimnasio y volver.
- Una serie con vallas y otra sin, en el mismo bloque.
- Un test: guardarlo y ver el objetivo del entreno siguiente.
- Editar un entreno guardado y añadir uno a posteriori: sin descanso.
- A 390 × 844 y a 360 × 640: el teclado y el descanso no tapan la serie que toca.
- **En la pista:** ¿se apunta un tiempo sin equivocarse con el dedo cansado y al sol?

---

## 8. Qué no entra en este bloque

- **Columna «anterior»:** el contrato (9) la pide en gimnasio, saltos y lanzamientos, no en carrera.
- **Ritmo por km** (v1.2) y **repetir una sesión anterior** (v1.1).
- **Cronómetro:** los tiempos se escriben, como en el boceto.
- **Vallas avanzadas** (v1.2).
- **Una nota por serie:** el contrato tiene el campo, pero el boceto no la pide, igual que en Gimnasio.
