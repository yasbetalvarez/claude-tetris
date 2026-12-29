# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Classic Tetris in vanilla JavaScript, HTML5 Canvas and CSS. It deliberately has no dependencies, `package.json`, bundler or transpiler. The README and UI text are mostly in Spanish (`lang="es"`); code identifiers and comments are in English.

## Running

```bash
python3 -m http.server 8000   # then open http://localhost:8000
xdg-open index.html           # or open the file directly
```

There is no build step, linter or test suite; check changes by playing in the browser. `node --check <file>.js` catches syntax errors.

## Architecture

Game logic is in `game.js`, a classic (non-module) script loaded at the end of `index.html`, after `stats.js` and `records.js`. It looks up DOM elements by id at load time and calls `showStartScreen()` immediately, so it cannot be imported outside a browser as is. Game state lives in module-level `let` variables, which `init()` resets for both first start (the Jugar button) and restart. Until the first `init()`, `started` is `false` and `current`/`next` are undefined: input, pause and drawing code must check it. `skins.js`, another classic script, is loaded first, in `<head>`, so the saved skin applies before the first paint.

- **Piece type = color index = cell value.** Numbers 1–8 index `PIECES` and the `colors` list of every palette in `SKINS` (`skins.js`; index 0 is `null`), fill the piece matrices, and are what `merge()` writes into `board`; `0` means empty. Adding a piece means updating `PIECES` and all of those `colors` lists, and using its index as the matrix value; `randomPiece()` picks from `PIECES.length`. Piece 8 is the nut, a 3×3 ring whose center is a real empty cell.
- **Movement** always goes through `collide(shape, x, y)` before mutating `current`. `tryRotate()` adds simple horizontal kicks (0, ±1, ±2), not SRS.
- **Locking**: gravity (`loop`), `softDrop()` and `hardDrop()` all end in `lockPiece()` → `merge()` → `clearLines()` → `spawn()`. `spawn()` calls `endGame()` if the new piece already collides.
- **Loop control**: `loop()` draws and reschedules itself through `animId`; pause and game over stop it with `cancelAnimationFrame(animId)`. `lockPiece()` can run inside `loop()`, where cancelling has no effect on the reschedule that follows, so `loop()` checks `gameOver` before rescheduling itself.
- **Rendering**: `loop()` redraws the whole board every frame. The next-piece canvas is redrawn only in `spawn()`, and the HUD only through `updateHUD()`, so call it after changing score, lines or level.
- **Skins**: `drawBlock()` in `game.js` sets the alpha and delegates to the active skin's `drawBlock` in `SKINS`. Skins with costly effects paint through `drawSprite()`, which caches each block off screen; don't use `shadowBlur` directly on the game canvases. `setSkin()` saves the choice in localStorage `tetris.skin`.
- **Theme**: `currentTheme` is the user's choice; use `activeTheme()`/`activePalette()` to read what is shown, because a skin without a `light` palette (Neon) is always dark. After changing skin or theme call `applyTheme()` and `repaint()`.
- **Overlay**: all screens share one `#overlay` element. Use `showOverlay(view)` and `hideOverlay()`, not direct class changes; children with `data-views` are visible only in the views they list. Views: `start`, `pause`, `controls` (key list, a subview of the pause menu) and `gameover`.
- **Starting level**: the overlay selector sets `startLevel`, which `init()` copies to `baseLevel`. `clearLines()` computes `level` from `baseLevel`, so changing the selector never affects the game in progress.
- **Input**: game keys are ignored before the first game and while `paused` or `gameOver`. `activeKeys` holds the keys pressed during play; `resetInput()` clears it when the overlay closes, so the auto-repeat of a key still held does nothing until a new press.
- **All-time highs**: `stats.js` owns the `localStorage` key `tetris.stats` and `#best-stats`. `endGame()` reports each game through `bestStats.record()`, and `recordAbandonedGame()` does so for a game left midway, by restarting or leaving the page. The `tetris:records-reset` document event clears them. Storage may be missing or corrupt, so keep access in `try/catch` and validate what is read.
- **Records**: `records.js`, a classic script loaded before `game.js`, owns the top 5 table (`#records`, `localStorage` key `tetris.records`). `init()` calls `Records.startGame()`, which drops an unsaved score, and `endGame()` calls `Records.endGame()` after `showOverlay()`, because the name field needs to be visible to take focus. Clearing the table dispatches `tetris:records-reset` on `document`. `keydown` events inside `#records` do not reach the game handler.

## Coupled values

- Changing `COLS`, `ROWS` or `BLOCK` requires updating `width`/`height` of `<canvas id="board">` in `index.html` (`COLS × BLOCK` by `ROWS × BLOCK`).
- `dropIntervalFor(level)` is the only place with the speed formula; `init()` and `clearLines()` both use it.
- The starting level options (1–10) are listed in `<select id="start-level">` in `index.html`; its first option must match the initial `startLevel` in `game.js`.
- A skin is an entry in `SKINS` plus its CSS variables in `style.css`: dark in `[data-skin="x"]`, light in `[data-skin="x"][data-theme="light"]`. The light block must redefine every color the dark one sets. The selector options are built from `SKINS`.
- Controls are listed in the `keydown` handler, the `index.html` side panel, the pause menu's key list (also `index.html`) and the README table.
