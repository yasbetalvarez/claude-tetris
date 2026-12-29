# Tetris

Implementación del clásico **Tetris** en JavaScript vanilla, usando HTML5 Canvas y CSS. Sin dependencias externas, sin frameworks, sin proceso de build: solo abrir y jugar.

![Tech](https://img.shields.io/badge/HTML5-Canvas-orange)
![Tech](https://img.shields.io/badge/CSS3-blueviolet)
![Tech](https://img.shields.io/badge/JavaScript-Vanilla-yellow)

---

## Tabla de contenidos

- [Tetris](#tetris)
  - [Tabla de contenidos](#tabla-de-contenidos)
  - [Qué hace el proyecto](#qué-hace-el-proyecto)
  - [Cómo ejecutar el juego](#cómo-ejecutar-el-juego)
    - [Opción 1: abrir el archivo directamente](#opción-1-abrir-el-archivo-directamente)
    - [Opción 2: servidor local (recomendado)](#opción-2-servidor-local-recomendado)
  - [Controles](#controles)
  - [Cómo funciona](#cómo-funciona)
    - [1. `index.html`](#1-indexhtml)
    - [2. `style.css`](#2-stylecss)
    - [3. `skins.js`](#3-skinsjs)
    - [4. `game.js`](#4-gamejs)
    - [5. `stats.js`](#5-statsjs)
    - [6. `records.js`](#6-recordsjs)
    - [Flujo del juego](#flujo-del-juego)
  - [Tecnologías](#tecnologías)
  - [Estructura del proyecto](#estructura-del-proyecto)
  - [Personalización](#personalización)
  - [Licencia](#licencia)

---

## Qué hace el proyecto

Es una versión jugable del Tetris clásico con todas las mecánicas que esperarías:

- Tablero de **10 × 20** celdas.
- Las **7 piezas estándar** (I, O, T, S, Z, J, L) con colores diferenciados.
- Una pieza extra de reto, la **tuerca**: un bloque de 3 × 3 con el centro vacío. Para rellenar el hueco hay que limpiar antes la fila que lo tapa.
- **Rotación** con _wall kicks_ básicos (pequeños desplazamientos para que la pieza pueda rotar pegada a la pared).
- **Soft drop** (bajada acelerada) y **hard drop** (caída instantánea).
- **Pieza fantasma** (_ghost piece_): muestra dónde aterrizará la pieza actual.
- **Vista previa** de la siguiente pieza.
- **Sistema de puntuación** clásico de Tetris (100 / 300 / 500 / 800 multiplicado por nivel).
- **Niveles** que aumentan cada 10 líneas y aceleran la caída.
- **Pantalla de inicio** con botón **Jugar**: la partida no empieza hasta pulsarlo.
- **Nivel inicial** seleccionable (1–10) en la pantalla de inicio y en el menú de pausa. Se aplica a la próxima partida, no a la que está en curso, y no se guarda al recargar la página.
- **Menú de pausa** con las opciones Reanudar, Reiniciar y Ver controles.
- **Game Over** con opción de reinicio.
- **Mejor combo y líneas máximas**: en la pantalla de inicio y al terminar la partida se muestran tus mejores marcas históricas, guardadas en el navegador (`localStorage`). Un combo son piezas consecutivas que limpian al menos una línea cada una; no da puntos extra.
- **Récords**: tabla con las 5 mejores puntuaciones (nombre, puntos, líneas y nivel), guardada en el navegador. Aparece en la pantalla de inicio y al terminar la partida; si tu puntuación entra en ella, puedes guardarla con tu nombre. **Borrar récords** la vacía, previa confirmación, junto con el mejor combo y las líneas máximas.
- **Modo oscuro / claro**: inicia en oscuro; el botón de la esquina superior derecha cambia el tema (no se guarda entre sesiones).
- **Skins**: el selector **SKIN**, bajo el botón de tema, cambia el aspecto completo al instante, también en pausa. La elección se guarda en el navegador (`localStorage`, clave `tetris.skin`).
  - **Retro** (por defecto): bloques cuadrados y colores planos.
  - **Neon**: fondo negro y bloques con brillo. Siempre es oscuro, así que desactiva el botón de tema; al salir se recupera el modo que tenías.
  - **Pastel**: colores suaves y esquinas redondeadas.
  - **Pixel art**: bloques con textura de píxeles.

---

## Cómo ejecutar el juego

No hay nada que instalar ni compilar. Tienes dos opciones:

### Opción 1: abrir el archivo directamente

```bash
open index.html        # macOS
xdg-open index.html    # Linux
start index.html       # Windows
```

### Opción 2: servidor local (recomendado)

Cualquier servidor estático funciona. Algunos ejemplos:

```bash
# Con Python 3
python3 -m http.server 8000

# Con Node.js (npx)
npx serve .

# Con PHP
php -S localhost:8000
```

Después abre `http://localhost:8000` en el navegador.

---

## Controles

| Tecla     | Acción                            |
| --------- | --------------------------------- |
| `←` / `→` | Mover la pieza horizontalmente    |
| `↑` o `X` | Rotar la pieza en sentido horario |
| `↓`       | Soft drop (bajar más rápido)      |
| `Espacio` | Hard drop (caída instantánea)     |
| `P`/`Esc` | Pausar / reanudar                 |

---

## Cómo funciona

El juego se compone de seis archivos que cooperan:

### 1. `index.html`

Define la estructura visual:

- Un `<canvas id="board">` de **300 × 600** píxeles donde se renderiza el tablero.
- Un panel lateral con `SCORE`, `LINES`, `LEVEL`, vista de la siguiente pieza y la lista de controles.
- Los controles de aspecto (tema y skin), fijos en la esquina superior derecha.
- Un overlay para la **pantalla de inicio**, el menú de **PAUSA** (con la lista de controles) y el **GAME OVER**. La tabla de récords y las mejores marcas aparecen en el inicio y en el Game Over. Los elementos con `data-views` solo se ven en las vistas que indican (`start`, `pause`, `controls`, `gameover`).

### 2. `style.css`

Aporta el aspecto visual con estética _dark / retro arcade_: fondo oscuro, tipografía monoespaciada para los marcadores y _backdrop blur_ en los overlays. Cada skin redefine las variables CSS en `[data-skin="..."]`, y su variante clara en `[data-skin="..."][data-theme="light"]`.

### 3. `skins.js`

Define los skins en el objeto `SKINS`: paletas del canvas (oscura y clara), opacidad de la pieza fantasma y una función `drawBlock` propia. Neon, Pastel y Pixel art dibujan cada bloque una sola vez en un canvas auxiliar y después lo copian, para no recalcular el brillo en cada frame. Se carga en el `<head>` para aplicar el skin guardado antes de pintar la página.

### 4. `game.js`

Contiene toda la lógica del juego. A grandes rasgos:

- **Modelo del tablero**: una matriz `ROWS × COLS` donde cada celda guarda `0` (vacía) o un índice de color (1–8) que identifica la pieza.
- **Piezas**: definidas como matrices cuadradas. Para rotar se calcula la transposición + reverso de filas (`rotateCW`).
- **Detección de colisiones** (`collide`): comprueba que ninguna celda de la pieza salga del tablero ni se solape con bloques ya fijados.
- **Wall kicks** (`tryRotate`): si la rotación choca, intenta desplazar la pieza ±1 y ±2 columnas antes de descartar el giro.
- **Game loop** (`loop`): basado en `requestAnimationFrame`, acumula el tiempo transcurrido y baja la pieza una fila cuando se supera `dropInterval`.
- **Limpieza de líneas** (`clearLines`): recorre el tablero de abajo hacia arriba; cada fila completa se elimina y se inserta una vacía en la cima.
- **Puntuación**: usa la tabla clásica `[0, 100, 300, 500, 800]` multiplicada por el nivel actual; el hard drop suma 2 puntos por celda recorrida y el soft drop 1 punto por fila.
- **Nivel y velocidad**: el nivel parte del nivel inicial elegido y sube cada 10 líneas; la velocidad de caída se calcula en `dropIntervalFor` como `max(100, 1000 − (level − 1) × 90)` milisegundos.
- **Ghost piece** (`ghostY`): proyecta la posición final de la pieza actual hacia abajo y la dibuja semitransparente (`ghostAlpha` de cada skin).

### 5. `stats.js`

Guarda y muestra las mejores marcas históricas (`bestCombo` y `maxLines`) en la clave `tetris.stats` de `localStorage`. Se actualizan al terminar la partida y también al reiniciarla a medias o cerrar la página. Si el almacenamiento no está disponible, las marcas solo duran hasta cerrar o recargar la página.

### 6. `records.js`

Guarda y muestra los récords. Se carga antes que `game.js`, que le avisa al empezar y al terminar cada partida.

- Los datos están en `localStorage`, en la clave `tetris.records`. Si están dañados se ignoran, y si el navegador no permite guardar, los récords duran hasta cerrar la página.
- En caso de empate, el récord más antiguo queda por encima. Una puntuación de 0 nunca entra en la tabla.
- Si reinicias sin guardar, la puntuación se pierde.

### Flujo del juego

```
carga de la página
  └─ showStartScreen()              → tablero vacío y overlay con el botón Jugar
        ↓ clic en Jugar (o Reiniciar tras pausa / Game Over)
init()
  ├─ createBoard()                  → matriz vacía
  ├─ next = randomPiece()
  ├─ spawn()                        → mueve next a current y genera nueva next
  └─ requestAnimationFrame(loop)
        ↓
   loop(timestamp)
     ├─ acumula dt
     ├─ si dt ≥ dropInterval → baja la pieza o llama a lockPiece()
     ├─ draw()  (grid + tablero + ghost + pieza actual)
     └─ requestAnimationFrame(loop)

   keydown → mover / rotar / soft-drop / hard-drop / pausa
```

Cuando una pieza recién generada ya colisiona al aparecer (`spawn`), se dispara `endGame()` y se muestra el overlay de **Game Over** con los récords. **Reiniciar** empieza otra partida directamente, sin volver a la pantalla de inicio.

---

## Tecnologías

- **HTML5** — marcado y dos elementos `<canvas>` (tablero y vista previa).
- **CSS3** — _flexbox_, variables de color, `backdrop-filter` y `box-shadow`.
- **JavaScript (ES6+) vanilla** — `const`/`let`, _arrow functions_, _spread operator_, `Array.from`, _template literals_…
- **Canvas 2D API** — para todo el renderizado del juego.
- **`requestAnimationFrame`** — para el bucle de juego sincronizado con el navegador.

**Sin dependencias.** No hay `package.json`, ni bundler, ni transpilador.

---

## Estructura del proyecto

```
03-tetris/
├── index.html      # Estructura del DOM y canvas
├── style.css       # Estilos del juego, temas y skins
├── skins.js        # Paletas y dibujo de bloques de cada skin
├── game.js         # Toda la lógica del Tetris (~300 líneas)
├── stats.js        # Mejor combo y líneas máximas (localStorage)
├── records.js      # Tabla de récords (localStorage)
└── README.md
```

---

## Personalización

Algunos parámetros fáciles de tunear en `game.js`:

| Constante      | Significado                              | Por defecto           |
| -------------- | ---------------------------------------- | --------------------- |
| `COLS`         | Columnas del tablero                     | `10`                  |
| `ROWS`         | Filas del tablero                        | `20`                  |
| `BLOCK`        | Tamaño en píxeles de cada celda          | `30`                  |
| `LINE_SCORES`  | Puntos por 1, 2, 3 o 4 líneas eliminadas | `[0,100,300,500,800]` |

La velocidad de caída de cada nivel se ajusta en la función `dropIntervalFor(level)` (1000 ms en el nivel 1).

> Si cambias `COLS`, `ROWS` o `BLOCK`, recuerda ajustar también `width` y `height` del `<canvas id="board">` en `index.html` para que coincida (`COLS × BLOCK` × `ROWS × BLOCK`).

Los colores de las piezas están en `skins.js`, en las listas `colors` de cada skin (8 colores, uno por tipo de pieza).

---

## Licencia

Proyecto de uso libre con fines educativos y de práctica.
