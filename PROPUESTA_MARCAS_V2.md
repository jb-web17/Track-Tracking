# Propuesta · Versión 2: día de test, RIR y Marcas

**Estado:** propuesta del 22 dic 2026, **aprobada entera el 23 dic**. Por dónde va está en `ESTADO.md`. Cuando esté todo hecho, este archivo se borra y lo decidido queda en el contrato.

**Fuentes:** tu mensaje del 22 dic, el contrato entero y el código de tests, marcas, PR, semanas, Resumen y Excel.

> **Falta el boceto.** La carpeta `boceto/v2/` no está en el proyecto: solo están las 9 pantallas de la v1. Todo esto sale de tu mensaje. Cuando la copies a `boceto/v2/`, reviso las 11 capturas antes de empezar el bloque 3, que es el primero con pantallas. Los bloques 1 y 2 no la necesitan.

**En corto:**
- Tu idea funciona. Los cálculos de tus ejemplos cuadran con el código (121, 124,75, 110 y 4:41 /km).
- El esquema 6 añade dos campos al gimnasio y dos a la `Referencia`.
- Deducir los ciclos de las semanas me parece mejor que crearlos a mano, con dos arreglos (apartado 5).
- Hay 11 preguntas al final. Cada una lleva mi recomendación: si te valen todas, basta con «sí a todo».

---

## 1. Los datos: esquema 6

### Campos nuevos

| Dónde | Campo | Qué guarda |
|---|---|---|
| Serie de gimnasio | `rir` | De 0 a 4, o `null` si no lo apuntaste. Solo en series `hecha`. |
| Ejercicio de gimnasio en la sesión | `es_test` | Si el interruptor está encendido. Siempre `false` en los de transición. |
| `Referencia` | `test_gym` | Las dos series del test: la más pesada y la del estimado (en calistenia, solo la primera). `null` en las demás secciones y en las escritas a mano. |
| `Referencia` | `elecciones` | Con qué RM se calculan los %, y desde cuándo. Vacía si `test_gym` es `null`. |

`metodo` gana un valor: `epley_rir`. Quedan `real`, `epley` (sin RIR), `epley_rir` y `manual`.

### Ejemplo

Test del 10 dic: 3 × 110 kg con RIR 1. Eliges el estimado con RIR. El 22 dic, a mitad de un entreno, cambias a real.

```json
{
  "seccion": "gym",
  "clave": "pre:sentadilla",
  "valor": 110,
  "metodo": "real",
  "reps_test": 3,
  "serie_id": "ser_1",
  "test_gym": {
    "real": { "kg": 110, "reps": 3 },
    "estimado": { "kg": 110, "reps": 3, "rir": 1 }
  },
  "elecciones": [
    { "metodo": "epley_rir", "desde_ms": null },
    { "metodo": "real", "desde_ms": 1797958800000 }
  ]
}
```

- `desde_ms: null` significa «desde el test».
- `valor` y `metodo` son siempre los de la última elección. Los otros dos RM se calculan, no se guardan.

| Entreno | RM que usa |
|---|---|
| 12 dic, guardado | 124,75 kg, aunque lo abras o lo edites después |
| 22 dic, en curso | 110 kg en las pendientes; las hechas conservan sus kg |
| Los siguientes | 110 kg |

**Si corriges un error** (eran 112,5 kg y no 110), se recalculan todas las elecciones: el 12 dic pasa a 127,5 kg y el 22 dic, a 112,5. Con el aviso de siempre.

### Tu idea de `es_test` en una sola serie

Aguanta, con un cambio: hoy la marca sigue solo a **su serie** y tiene que seguir a **todo el ejercicio**.

| Editas el entreno y… | Qué pasa con la marca |
|---|---|
| cambias los kg de otra serie | se recalcula el RM real |
| cambias la serie elegida | se recalculan los estimados |
| borras la serie elegida, pero quedan otras | pasa a la más pesada de las que quedan |
| no queda ninguna serie hecha con kg | queda suelta, como hoy, con sus tres RM |

Si el mismo ejercicio sale dos veces en un entreno, es un solo test: el interruptor vale para las dos.

### Migración 5 → 6

| Dato | Cómo queda |
|---|---|
| `rir` | `null` |
| `es_test` del ejercicio | `true` si alguna de sus series lo era |
| `valor` y `metodo` | no cambian |
| `elecciones` | una, la que tenías, desde el test |
| `test_gym` | sale de la serie de la marca |

- **Marcas estimadas que perdieron su serie:** solo guardan el RM y las repeticiones, pero los kg se pueden recuperar. Lo he probado con 98.000 combinaciones y siempre sale el peso exacto.
- **Si algo no cuadra** (una copia tocada a mano), `test_gym` queda en `null` y se enseña solo el valor.
- **Varios tests del mismo ejercicio en un entreno:** cada marca sigue a su serie, como hoy.
- **El RM real de un test antiguo** es el de su serie, no el de la más pesada. Solo pasa a la regla nueva si corriges ese ejercicio, y te avisa.

### Validación nueva

- `rir` entre 0 y 4, y solo en series `hecha`.
- Una serie de gimnasio con `es_test` exige que su ejercicio también lo sea.
- `elecciones` en orden, y la última igual a `valor` y `metodo`.

### Excel

- `Gimnasio`: columna «RIR».
- `Marcas`: «RM real», «RM estimado sin RIR», «RM estimado con RIR» y «RIR». Cuál se usa para los % lo dice la columna `Método` que ya existe, con el valor nuevo «Epley con RIR».

---

## 2. Apagar el test con RIR apuntados

**Recomiendo no borrar nada y no preguntar:** el RIR se guarda, se esconde y vuelve al encenderlo.

| Qué apagas | Qué pasa |
|---|---|
| El interruptor de un ejercicio | Debajo pone «3 RIR apuntados. Vuelven si lo enciendes». Al terminar no se crea marca. |
| El día de test | Lo mismo en todos los ejercicios. Cada interruptor recuerda cómo estaba. |
| Cualquiera de los dos, en un entreno guardado con su marca | La marca queda suelta, con el aviso de hoy antes de guardar. |

El RIR solo se pierde si la serie vuelve a pendiente o a no realizada, igual que el RPE.

**Un caso escondido:** hoy se puede tener un test de gimnasio en un entreno sin «Día de test». Con la regla nueva, ese test dejaría de contar. Propongo que la migración ponga `es_dia_test = true` en esos entrenos (pregunta 1).

---

## 3. PR de gimnasio

Tu regla arregla un fallo de hoy, que he comprobado con el código:

| Test | RM guardado | PR hoy | PR con tu regla |
|---|---|---|---|
| 5 × 105 kg, guardado como real | 105 | — | — |
| 5 × 100 kg, guardado como estimado | 116,75 | **sí (falso)** | no: ni real ni estimado mejoran |

**Hay que comparar con los tests anteriores uno a uno,** no solo con el mejor. Ejemplo:

| Test | Sin RIR | Con RIR |
|---|---|---|
| A: 8 × 105, sin RIR | 133 | — |
| B: 5 × 100, RIR 2 | 116,75 | 123,25 |
| C: 5 × 102,5, RIR 2 | 119,5 | 126,5 |

C gana a B (los dos con RIR), pero no a A (sin RIR en los dos). No es PR.

- **La insignia** («PR real» o «PR estimado») se calcula al enseñarla. No hace falta otro campo.
- **Al actualizar la app** se recalculan los PR: alguna insignia antigua puede cambiar. En los archivos de ejemplo no cambia ninguna: solo hay un test, el de 125 kg, y supera a los 120 de antes.
- **Toca un texto del Resumen.** Hoy los PR de la semana enseñan la serie marcada. Si el PR real viene de otra, diría un peso equivocado. Propongo cambiar solo ese texto a «PR real · 120 kg» (pregunta 2).

---

## 4. Efectos que quizá no ves

1. **Entreno en curso añadido a posteriori.** Si hoy añades el del 10 dic y cambias de RM, contar desde su inicio cambiaría también los guardados del 11 al 22. Contradice tu regla. Propongo que ahí el cambio cuente desde ahora, y que ese entreno siga con el RM que valía el 10 dic (pregunta 3).
2. **Cambiar la serie del estimado después de guardar.** Tu mensaje solo lo permite al terminar. Propongo poder hacerlo también en la hoja de la marca, tratado como corrección: recalcula desde el test, con aviso (pregunta 4).
3. **Calistenia.** El problema de Epley lo tienen también los porcentajes. Ejemplo, 75 kg de peso corporal y dominadas con +20: el 80 % del lastre son +15 kg, que en realidad es el 95 % de lo que mueves. Propongo no enseñar ahí ni «+ RIR», ni «mi 80 %», ni la tabla. Planear en % sigue como hoy (pregunta 5).
4. **Los demás intentos de un test.** Si haces tres saltos descansado y marcas uno como test, los otros dos entrarían en la media. Propongo que, si una serie es test, tampoco cuenten las demás de lo mismo ese día (pregunta 6).
5. **Rodajes de más de 10 km.** La pantalla de Carrera no deja apuntar más de 10.000 m ni de 99:59,99. Sin subirlo, «Rodajes» se queda corto. Propongo 50 km y 9:59:59 (pregunta 7).
6. **Rodajes de distancias sueltas.** Con una línea por distancia, 7.450, 8.300 y 9.100 m serían tres líneas. Propongo una sola línea «Rodajes» para las de 3.000 m o más que no tengan una marca guardada. Un 5.000 con su marca tendría la suya (pregunta 8).
7. **Series sin tiempo.** Suman en la distancia total, pero no en el ritmo, y las tres cifras no cuadrarían entre sí. Pondría debajo «2 series sin tiempo: no cuentan en el ritmo».
8. **El Resumen puede no coincidir con Marcas.** Su «mejor» de gimnasio sigue siendo Epley sin RIR. Lo dejo así hasta que lo diseñemos.

---

## 5. Ciclos deducidos de las semanas

**Sí, mejor que a mano:** la app ya sugiere el tipo de cada semana, no hace falta otra pantalla y, si corriges una semana, el ciclo se corrige solo. Se calcula al vuelo: no se guarda nada nuevo.

| Caso | Regla |
|---|---|
| El tipo vuelve atrás (Descarga → Carga 1, también Carga 3 → Carga 2) | Empieza un ciclo |
| El mismo tipo dos veces | Sigue el mismo ciclo |
| Un tipo que ya no está en tu lista | No corta |
| Cuatro semanas seguidas sin definir (verano, lesión) | Empieza otro |
| Entrenos en una semana sin tipo | No salen en Ciclo; sí en Último mes y Temporada |

**Dos arreglos:**

- **El nombre cambiaría a mitad de ciclo.** Uno que empieza el 23 nov se llamaría «noviembre» la primera semana y «diciembre» después. Para evitarlo, cuento desde el principio las semanas de tu lista (cuatro). Así sale «diciembre» desde el primer día: 20 días contra 8.
- **Un `Ciclo` guardado y abierto se lo tragaría todo.** Los de los archivos de prueba no tienen fecha de fin. Si importaste `demo_corta.json`, «Ciclo de ejemplo» duraría para siempre. Propongo que uno abierto termine cuando el tipo vuelva atrás (pregunta 9).

Tampoco dices si se pueden ver ciclos y temporadas anteriores. Propongo flechas ‹ › para ir hacia atrás (pregunta 10).

---

## 6. Decisiones pequeñas

Si no dices nada, lo hago así:

**Al terminar**
- **Empate a kg y reps:** gana la serie con RIR; si no, la última.
- **«Lo último que elegí»** solo cuenta si había algo que elegir. Un test de 1 × 120 sin RIR no cambia tu preferencia, y «sin RIR» solo se recuerda si también podías elegir «con RIR».

**Lista**
- **El cambio, en gimnasio:** contra el test anterior, con el mismo tipo de RM en los dos.
- **El cambio, en lo demás:** cuánto mejoró la marca a la mejor que había antes («6,52 m · +0,08»).
- **Vallas:** una línea por distancia, con la altura y separación más recientes. Las otras, dentro.
- **Una variante sin marcas propias** no tiene línea. Con ellas, enseña las suyas y dentro dice «% sobre Sentadilla a 90°», sin el selector de RM.

**Detalle**
- **Marcas guardadas:** de acuerdo con tu idea. Tocar una abre la hoja de hoy. «+ Añadir» está en la lista y también en el detalle, ya relleno.
- **La mejor de un entreno sin guardar como marca** conserva su línea, con el enlace al entreno.
- **Bloques sin intensidad apuntada:** la diferencia, en gris.
- **Septiembre** no se compara con agosto: es otra temporada.
- **Tiempos largos:** sin «,00» desde 1000 m («46:50») y con horas desde 60 minutos («1:12:30»).

---

## 7. Qué cambia en los documentos

- **Contrato:** 4.1, 4.3 (ciclos deducidos), 4.4, 4.5, 4.6 (la marca sigue al ejercicio, elecciones), 5.1, 7 (PR), 8 (RM, ritmo desde 1000 m, periodos), 11.3, 12, 13, 14 (lo que entra ahora), 15 (nombres del boceto v2), 16 y 17.
- **De paso,** corrijo dos números viejos del contrato: 4.1 dice que el esquema es el `4` y el ejemplo de 11.1, el `2`.
- **`CLAUDE.md`:** la línea del boceto y la de «por capas», en el bloque 1.
- **`ESTADO.md`:** ya he apuntado tu lista de «no se construye ahora».

---

## 8. Bloques

Propongo partir el 2 y el 5, que son grandes, en commits más fáciles de revisar (pregunta 11):

| Bloque | Qué entra |
|---|---|
| **1** | Contrato, esquema 6 y migración. La app sigue funcionando como hoy. |
| **2a** | Los tres RM, las elecciones y los PR |
| **2b** | Ciclos, periodos, ritmo, rodajes y porcentaje por altura |
| **3** | Iniciar entreno, test en gimnasio y Al terminar |
| **4** | Lista y detalle de gimnasio. El detalle de lo demás sale ya con sus marcas guardadas, para no perder nada entre bloques. |
| **5a** | Detalle con gráfico: saltos horizontales y lanzamientos |
| **5b** | Carrera: ritmo, rodajes y límites nuevos |
| **5c** | Saltos verticales y pértiga |

---

## 9. Preguntas

| Nº | Pregunta | Recomiendo |
|---|---|---|
| 1 | ¿La migración marca como día de test los entrenos que ya tenían un test de gimnasio? | Sí |
| 2 | ¿Cambio en el Resumen solo el texto de los PR de gimnasio? | Sí |
| 3 | En un entreno a posteriori, ¿el cambio de RM cuenta desde ahora? | Sí |
| 4 | ¿Se puede cambiar la serie del estimado después, como corrección? | Sí |
| 5 | En calistenia, ¿fuera «+ RIR», «mi 80 %» y la tabla? | Sí |
| 6 | Si una serie es test, ¿las demás de lo mismo ese día tampoco entran en el gráfico? | Sí |
| 7 | ¿Subo los límites de Carrera a 50 km y 9:59:59? | Sí |
| 8 | ¿Una sola línea «Rodajes» para las distancias largas sin marca guardada? | Sí |
| 9 | ¿Ciclos deducidos, con las reglas y los dos arreglos del apartado 5? | Sí |
| 10 | ¿Flechas para ver ciclos y temporadas anteriores? | Sí |
| 11 | ¿Ocho bloques en vez de cinco? | Sí |

**Por mirar en las capturas:** si la diferencia de cada fila es la del mejor o la de la media, cómo se abre «Cambiar» y el orden de la lista.
