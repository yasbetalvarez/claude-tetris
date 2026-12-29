# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Classic Tetris in vanilla JavaScript, HTML5 Canvas and CSS. It deliberately has no dependencies, `package.json`, bundler or transpiler. The README and UI text are mostly in Spanish (`lang="es"`); code identifiers and comments are in English.

## Running

```bash
python3 -m http.server 8000   # then open http://localhost:8000
xdg-open index.html           # or open the file directly
```

There is no build step, linter or test suite; check changes by playing in the browser. `node --check` on each `.js` file catches syntax errors.

## Architecture

Game logic is in `game.js`, a classic (non-module) script loaded at the end of `index.html`. It looks up DOM elements by id at load time and calls `init()` immediately, so it cannot be imported outside a browser as is. Game state lives in module-level `let` variables, which `init()` resets for both first start and restart. `skins.js`, another classic script, is loaded first, in `<head>`, so the saved skin applies before the first paint.

- **Piece type = color index = cell value.** Numbers 1–8 index `PIECES` and the `colors` list of every palette in `SKINS` (`skins.js`; index 0 is `null`), fill the piece matrices, and are what `merge()` writes into `board`; `0` means empty. Adding a piece means updating `PIECES` and all of those `colors` lists, and using its index as the matrix value; `randomPiece()` picks from `PIECES.length`. Piece 8 is the nut, a 3×3 ring whose center is a real empty cell.
- **Movement** always goes through `collide(shape, x, y)` before mutating `current`. `tryRotate()` adds simple horizontal kicks (0, ±1, ±2), not SRS.
- **Locking**: gravity (`loop`), `softDrop()` and `hardDrop()` all end in `lockPiece()` → `merge()` → `clearLines()` → `spawn()`. `spawn()` calls `endGame()` if the new piece already collides.
- **Loop control**: `loop()` draws and reschedules itself through `animId`; pause and game over stop it with `cancelAnimationFrame(animId)`. `lockPiece()` can run inside `loop()`, where cancelling has no effect on the reschedule that follows, so `loop()` checks `gameOver` before rescheduling itself.
- **Rendering**: `loop()` redraws the whole board every frame. The next-piece canvas is redrawn only in `spawn()`, and the HUD only through `updateHUD()`, so call it after changing score, lines or level.
- **Skins**: `drawBlock()` in `game.js` sets the alpha and delegates to the active skin's `drawBlock` in `SKINS`. Skins with costly effects paint through `drawSprite()`, which caches each block off screen; don't use `shadowBlur` directly on the game canvases. `setSkin()` saves the choice in localStorage `tetris.skin`.
- **Theme**: `currentTheme` is the user's choice; use `activeTheme()`/`activePalette()` to read what is shown, because a skin without a `light` palette (Neon) is always dark. After changing skin or theme call `applyTheme()` and `repaint()`.
- **Overlay**: pause and game over share one `#overlay` element, shown or hidden with the `hidden` class.

## Coupled values

- Changing `COLS`, `ROWS` or `BLOCK` requires updating `width`/`height` of `<canvas id="board">` in `index.html` (`COLS × BLOCK` by `ROWS × BLOCK`).
- The starting drop interval (1000 ms) is set in `init()` and repeated in the speed formula in `clearLines()`.
- A skin is an entry in `SKINS` plus its CSS variables in `style.css`: dark in `[data-skin="x"]`, light in `[data-skin="x"][data-theme="light"]`. The light block must redefine every color the dark one sets. The selector options are built from `SKINS`.
- Controls are listed in the `keydown` handler, the `index.html` side panel and the README table.
