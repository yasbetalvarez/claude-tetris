# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Classic Tetris in vanilla JavaScript, HTML5 Canvas and CSS. It deliberately has no dependencies, `package.json`, bundler or transpiler. The README and UI text are mostly in Spanish (`lang="es"`); code identifiers and comments are in English.

## Running

```bash
python3 -m http.server 8000   # then open http://localhost:8000
xdg-open index.html           # or open the file directly
```

There is no build step, linter or test suite; check changes by playing in the browser. `node --check game.js` catches syntax errors.

## Architecture

All logic is in `game.js`, a classic (non-module) script loaded at the end of `index.html`. It looks up DOM elements by id at load time and calls `init()` immediately, so it cannot be imported outside a browser as is. Game state lives in module-level `let` variables, which `init()` resets for both first start and restart.

- **Piece type = color index = cell value.** Numbers 1–8 index `PIECES`, `COLORS` and `COLORS_LIGHT` (index 0 is `null`), fill the piece matrices, and are what `merge()` writes into `board`; `0` means empty. Adding a piece means updating all three arrays and using its index as the matrix value; `randomPiece()` picks from `PIECES.length`. Piece 8 is the nut, a 3×3 ring whose center is a real empty cell.
- **Movement** always goes through `collide(shape, x, y)` before mutating `current`. `tryRotate()` adds simple horizontal kicks (0, ±1, ±2), not SRS.
- **Locking**: gravity (`loop`), `softDrop()` and `hardDrop()` all end in `lockPiece()` → `merge()` → `clearLines()` → `spawn()`. `spawn()` calls `endGame()` if the new piece already collides.
- **Loop control**: `loop()` draws and reschedules itself through `animId`; pause and game over stop it with `cancelAnimationFrame(animId)`. `lockPiece()` can run inside `loop()`, where cancelling has no effect on the reschedule that follows, so `loop()` checks `gameOver` before rescheduling itself.
- **Rendering**: `loop()` redraws the whole board every frame. The next-piece canvas is redrawn only in `spawn()`, and the HUD only through `updateHUD()`, so call it after changing score, lines or level.
- **Overlay**: the pause menu and game over share one `#overlay` element, shown with the `hidden` class and closed through `hideOverlay()`. `showMainMenu()` hides the pause-only options on game over. While it is open, `keydown` ignores game keys and records them in `overlayKeys`, so a key still held on return does nothing until pressed again.
- **Start level**: `startLevel` is the menu selection for the next game; `init()` copies it to `baseLevel`, which the running game uses to compute `level`. Keep them separate so changing the selector never alters the current game.

## Coupled values

- Changing `COLS`, `ROWS` or `BLOCK` requires updating `width`/`height` of `<canvas id="board">` in `index.html` (`COLS × BLOCK` by `ROWS × BLOCK`).
- Controls are listed in the `keydown` handler, the `index.html` side panel (cloned into the pause menu by `game.js`) and the README table.
