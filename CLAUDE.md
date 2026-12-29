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

All logic is in `game.js`, a classic (non-module) script loaded at the end of `index.html`. It looks up DOM elements by id at load time and calls `init()` and shows the start screen immediately, so it cannot be imported outside a browser as is. Game state lives in module-level `let` variables, which `init()` resets. `startGame()` (the overlay button) starts the loop, calling `init()` first except for the first game, which uses the state prepared at load.

- **Piece type = color index = cell value.** Numbers 1–8 index `PIECES` and every `COLORS*` palette (index 0 is `null`), fill the piece matrices, and are what `merge()` writes into `board`; `0` means empty. Adding a piece means updating `PIECES` and all the palettes and using its index as the matrix value; `randomPiece()` picks from `PIECES.length`. Piece 8 is the nut, a 3×3 ring whose center is a real empty cell.
- **Movement** always goes through `collide(shape, x, y)` before mutating `current`. `tryRotate()` adds simple horizontal kicks (0, ±1, ±2), not SRS.
- **Locking**: gravity (`loop`), `softDrop()` and `hardDrop()` all end in `lockPiece()` → `merge()` → `clearLines()` → `spawn()`. `spawn()` calls `endGame()` if the new piece already collides.
- **Loop control**: `loop()` draws and reschedules itself through `animId`; pause and game over stop it with `cancelAnimationFrame(animId)`. `lockPiece()` can run inside `loop()`, where cancelling has no effect on the reschedule that follows, so `loop()` checks `gameOver` before rescheduling itself.
- **Rendering**: `loop()` redraws the whole board every frame. The next-piece canvas is redrawn only in `spawn()`, and the HUD only through `updateHUD()`, so call it after changing score, lines or level.
- **Skins**: `SKINS` maps each skin to its block draw function, ghost alpha and `dark`/`light` canvas variants; `skinVariant()` picks one from `currentSkin` and `currentTheme`. Neon has no `light` variant, so the theme toggle is disabled there. Page colors are CSS variables under `:root[data-skin=…]`. `applySkin()` does not redraw; callers must call `draw()` and `drawNext()`. The choice is saved in `localStorage` (`tetris-skin`).
- **Overlay**: start screen, pause and game over share one `#overlay` menu, shown only through `showOverlay(mode, …)` and hidden with the `hidden` class. `data-mode` drives CSS differences, such as no records while paused; Resume is shown only on pause. `startLevel` is picked there, applied by `applyStartLevel()` when a game starts and kept across restarts. Keys pressed while the menu is open go into `menuKeys`, so their auto-repeat does not move the piece on return.
- **Records**: `endGame()` saves the top 5, best combo and max lines to `localStorage` (`tetris-records`) at once with a default name; submitting the form only renames `currentRecord`. Restarting from pause saves nothing. Player names must be rendered with `textContent`.

## Coupled values

- Changing `COLS`, `ROWS` or `BLOCK` requires updating `width`/`height` of `<canvas id="board">` in `index.html` (`COLS × BLOCK` by `ROWS × BLOCK`).
- `level` is `startLevel` plus one per 10 lines; the drop speed for a level comes only from `dropIntervalFor()`.
- Skin names must match between `SKINS`, the `data-skin` buttons in `index.html` and the `[data-skin]` rules in `style.css`.
- `MAX_NAME_LENGTH` in `game.js` matches `maxlength` of `#player-name` in `index.html`.
- Controls are listed in the `keydown` handler, the `index.html` side panel and pause menu, and the README table.
