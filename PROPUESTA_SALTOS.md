# Propuesta · Saltos horizontales

**Estado:** pendiente de tu respuesta (20 dic 2026). **No hay nada construido.** Cuando esté hecha, este archivo se borra.

**Fuentes:**
- `boceto/Saltos.dc.html`;
- el contrato: 4.4, 4.6, 5.3, 6, 7, 8, 9 y 11.3;
- lo ya construido en Gimnasio y Carrera.

Donde el boceto y el contrato chocan, manda el contrato.

**Lo que necesito de ti son las 4 preguntas del apartado 6.** Lo demás es el detalle, por si quieres revisarlo.

Son dos commits: primero la lógica con sus pruebas y luego la pantalla. **El esquema de datos no cambia.**

---

## 1. Pantalla y cómo se llega

```
Inicio ─ «Iniciar entreno» ─ «Saltos» ──► Sesión ──► Lista de ejercicios, en horizontales ──► Saltos, con «Añadir intentos» abierta
Sesión ─ tarjeta «Saltos horizontales» ──► Saltos
Saltos ─ tocar una distancia ──► teclado
Saltos ─ tocar el nº o la línea de abajo ──► menú del intento
```

### 1.1 Saltos horizontales

El 9 dic de `demo_corta.json` a mitad de ejercicio, si te hubieras puesto 6,45 m de objetivo:

```
‹  Saltos horizontales                      [Carga 2]
   Miércoles, 9 dic · [Día de test]
Duración 18 min     Intentos 3 / 4     Nulos 1

┌ Salto de longitud                           ✕ ┐
│ PR 6,31 m · 12 apoyos · clavos                │
│ [Objetivo 6,45 m]                 [⏱ 3:00]    │
│ Nº   CARGA 1    DISTANCIA (m)                 │
│ 1     6,25         6,38                       │  ámbar
│      12 apoyos · clavos · −7 cm               │
│ 2     nulo         6,33                       │  ámbar
│      12 apoyos · clavos · −12 cm              │
│ 3     6,31         Nulo                       │
│      12 apoyos · clavos · Pisé la tabla       │
│ ▶ 4   6,19          —              [ Nulo ]   │
│      12 apoyos · clavos                       │
│ + Intentos                                    │
│ 12 apoyos · clavos: mejor 6,38 · media 6,36 · │
│ 1 nulo                                        │
└───────────────────────────────────────────────┘
[ + Añadir salto ]             [ Terminar entreno ]
```

- **Un ejercicio por tarjeta.** El mismo puede salir dos veces: longitud con 12 apoyos y luego con 8.
- **Columna de la semana anterior:** tu mismo intento en la última semana de carga con entrenos. Es la de Gimnasio.
- **PR:** tu mejor marca anterior con los apoyos y el calzado del siguiente intento.
- **El color va siempre con la diferencia escrita.**
- **Intentos:** los nulos cuentan como hechos; los «no realizados» salen de la cuenta, como en las otras secciones.

### 1.2 Apuntar un intento

- **Tocar la distancia** abre el teclado de Carrera. Los números entran por la derecha: `645` es 6,45 m.
- **✓** guarda, cierra el teclado y empieza el descanso del ejercicio.
- **«Nulo»** está a un toque en los intentos pendientes, y también empieza el descanso.
- **Un intento hecho** se corrige igual. Corregir no reinicia el descanso y, hasta que pulses ✓, la marca anterior sigue ahí.

### 1.3 Menú del intento

- Apoyos (en multisaltos, nº de saltos; en pies juntos no sale).
- Con o sin clavos.
- «Aplicar a los siguientes pendientes», para los apoyos y para el calzado.
- Comentario.
- «Marcar como test», en día de test y con el intento válido.
- «Marcar nulo», «+ Insertar intento debajo», «No realizado», «Dejar pendiente» y «Eliminar».

### 1.4 Hojas

- **Añadir intentos:** cuántos (de 1 a 12) y apoyos. Se abre sola con un ejercicio recién añadido, con 3 intentos.
- **Objetivo:** se escribe con el teclado y se puede quitar. Debajo, dos atajos: «Último: 6,40 m · 2 dic» y tu mejor marca. **Nunca se rellena solo.**

---

## 2. Qué lee y qué escribe (con los nombres del contrato)

**Lee:** la sesión, los entrenos guardados, las `referencias` de saltos, las semanas y el catálogo.

**Escribe** en el borrador, que se autoguarda, o en la copia de edición:

| Boceto (`Saltos.dc.html`) | Contrato |
|---|---|
| `exs[].obj` | `objetivo_cm` (`null` si no hay) |
| `exs[].rest` | `descanso_s` |
| `exs[].ap` | — (no existe: ver 5, punto 3) |
| `series[].ap` | `apoyos` (`0` sin carrera; en multisaltos, nº de saltos) |
| `series[].d` | `distancia_cm` |
| `series[].cl` | `clavos` |
| `series[].note`, `test` | `nota`, `es_test` |
| `e`: `pend`, `hecha`, `nulo`, `no` | `estado`: `pendiente`, `hecha`, `nulo`, `no_realizada` |

**Se calcula, sin guardarlo:** el color, la diferencia, la media, los nulos y la columna anterior. El `pr`, como siempre, al guardar el entreno.

**Cambios en el contrato, si dices que sí:** 4.4 y 4.6 (tests), 5.3 (color) y 11.3 (columna del Excel). Ningún campo cambia, así que `version_esquema` sigue en 2.

---

## 3. Qué se reutiliza

| Pieza | En Saltos |
|---|---|
| Cabecera, menú, descanso, hojas y «atrás» | Tal cual. |
| Columna de la semana anterior | Hecha y probada, también para saltos. |
| PR, validación y Excel | Hechos y probados. |
| Teclado de Carrera | Se le añade el modo «distancia». |
| Tests al terminar | Se les añade saltos. |
| Mejor marca anterior | Hoy se pide con una serie hecha; aquí hace falta también para una pendiente. |
| Añadir desde la lista | Se activan los ejercicios de saltos horizontales. |

**Un fallo que arreglo de paso:** la pantalla final, si haces PR en multisaltos, diría «5 apoyos» en vez de «5 saltos», y en pies juntos, «0 apoyos». Aún no se puede ver, porque no hay pantalla para apuntarlos.

Lanzamientos aprovechará casi todo esto: también son intentos con distancia y nulo.

---

## 4. Cómo encaja con el «atrás»

Igual que Gimnasio: Saltos añade una entrada y vuelve a Sesión. El teclado, el menú y las hojas comparten otra, y «atrás» los cierra.

---

## 5. Cambios respecto al boceto

### Choques con el contrato (manda el contrato)

1. **La media no mezcla.** El boceto hace una sola media por ejercicio, aunque cambies de apoyos o de calzado. Aquí sale una línea por cada combinación, porque 12 apoyos con clavos y 8 sin ellos no son comparables (7).
2. **«Terminar entreno»** usa las hojas de Sesión. Fuera «Terminar saltos», su hoja de pendientes y «Ver resumen».
3. **No hay «apoyos por defecto» del ejercicio** dentro de un entreno: los apoyos están en cada intento (5.3). Se cambian al añadir intentos o en el menú, con «Aplicar a los siguientes pendientes».

### Lo que propongo

4. **«Nulo» a un toque solo en los pendientes.** En el boceto también está en los hechos: un toque sin querer borra la distancia, y al deshacerlo no vuelve. En los hechos, va en el menú.
5. **Cambiar el calzado no toca los intentos hechos ni los otros ejercicios.** En el boceto, «este y los siguientes» cambia toda la sesión, también marcas ya apuntadas y, con ellas, sus PR.
6. **Fuera «+1» y «−1» del teclado.** Parten de la marca de la semana anterior, así que un toque deja escrita una distancia que no has saltado.
7. **El teclado no salta al intento siguiente** tras ✓: ahora toca descansar. Igual que en Carrera.
8. **El objetivo se escribe.** En el boceto va de 5 en 5 cm: de 6,45 a 5,00 m serían 29 toques.
9. **El calzado de partida es el de la última vez que hiciste ese ejercicio;** si no hay, sin clavos. En el boceto, un ejercicio nuevo empieza siempre sin clavos. Importa porque el calzado forma parte del PR.
10. **La columna anterior avisa si no es comparable.** Si la semana pasada ese intento fue con 12 apoyos y hoy es con 8, pone «6,25 · 12 ap.».
11. **Quitar un ejercicio con intentos hechos pide confirmación.**

**Un riesgo que debes conocer:** en saltos, cualquier intento válido puede ser PR, no solo los tests (7, regla 1). Si escribes 7,45 en vez de 6,45, será tu PR hasta que lo corrijas. La pantalla final enseña los PR antes de guardar, y ahí se ve. Además, el teclado no pasa de 99,99 m.

---

## 6. Preguntas para ti

1. **¿Los tests funcionan como en Carrera?** El contrato lo dejó sin decidir. En día de test, confirmas el intento, abres su menú y lo marcas; al terminar, la app propone guardarlo en Marcas. Un nulo no se puede marcar. **Recomiendo** que sí: es lo que dibuja el boceto y ya lo conoces.

2. **¿Qué colores quieres frente al objetivo?** El boceto usa centímetros fijos: verde si llegas, ámbar si te faltan menos de 5 cm y rojo desde ahí. Me parece un error, por dos motivos:
   - casi todo sale rojo. El 1 dic, con objetivo de 6,45 m, saltarías 6,52 en verde, y tus otros cinco saltos válidos, de 6,30 a 6,40, en rojo;
   - 5 cm no son lo mismo en pies juntos (2,95 m) que en multisaltos (14,80 m).

   **Recomiendo** un porcentaje, como en Carrera: **verde si llegas o te pasas, ámbar hasta un 3 % por debajo y rojo más abajo.** Con 6,45 m, ámbar es de 6,26 a 6,44, y aquellos cinco saltos saldrían en ámbar. Pasarse nunca es malo, al revés que en Carrera. Un test va sin color, también como en Carrera. El 3 % es mi estimación: tú sabes mejor cuánto es un mal salto.

3. **¿Qué abre «Saltos» en Inicio?** Es una sola opción para dos secciones, y la de verticales aún no existe. **Recomiendo** que abra la lista en horizontales. Cuando haga verticales, la lista enseñará las dos.

4. **¿Añado la columna «Objetivo (m)» al Excel?** Iría después de «Marca (m)», como hicimos en Carrera. **Recomiendo** que sí: si no, ese dato solo se ve en la app.

---

## 7. Pruebas

### 7.1 Automáticas

Con `ejemplo_v2.json` (20 intentos de longitud: 16 válidos y 4 nulos) y `demo_corta.json` (8: 6 válidos y 2 nulos). Ninguno trae objetivos ni tests: lo que falta se cambia dentro de la propia prueba.

- **Medias:**
  - 24 nov, 12 apoyos: mejor 6,41, media 6,30 y 3 nulos;
  - 1 dic, 12 apoyos: mejor 6,52, media 6,38 y 1 nulo;
  - 1 dic, 8 apoyos: mejor 6,18 y media 6,06, aparte.
- **Color, con 6,45 m:** 6,52 y 6,45 verdes · 6,44 y 6,26 ámbar · 6,25 rojo. Sin objetivo, sin color.
- **Columna anterior, 1 dic:** 6,41 · 6,28 · nulo… La segunda aparición, con 8 apoyos, no enseña nada.
- **PR:** el 6,52 del 1 dic y el 6,40 del 9 dic siguen siendo PR.
- **Intentos:** apuntar, corregir, nulo, deshacer, insertar, eliminar y «No realizado». Un nulo nunca guarda distancia.
- **«Aplicar a los siguientes»** no toca los hechos ni otros ejercicios.
- **Teclado:** `645` → 6,45; `1480` → 14,80; 4 cifras como mucho; con 0 no se puede guardar.
- **Tests:** crean la marca `pre:salto-longitud|12|1`. Si al editar cambias los apoyos, la marca cambia con ellos. Si pasa a nulo, se queda suelta.
- **Validación:** todo lo que escribe la pantalla pasa `validarDatos`.

### 7.2 A mano (ordenador y móvil)

- Un entreno completo: longitud con 12 y con 8 apoyos, pies juntos y multisaltos.
- Un test: guardarlo, verlo en Marcas y «Corregir en el entreno».
- Editar un entreno guardado y añadir uno a posteriori: sin descanso.
- A 390 × 844 y a 360 × 640.

---

## 8. Qué no entra en este bloque

- **Viento y RPE por intento:** el contrato los deja fuera (5.3).
- **Pierna de batida** y **horizontales y verticales en una sola pantalla** (v1.2 o v2).
- **Saltos verticales:** tienen su propio bloque.
