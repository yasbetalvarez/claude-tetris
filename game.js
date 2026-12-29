'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

let currentTheme = 'dark'; // oscuro por defecto

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                  // T
  [[0,4,4],[4,4,0],[0,0,0]],                  // S
  [[5,5,0],[0,5,5],[0,0,0]],                  // Z
  [[6,0,0],[6,6,6],[0,0,0]],                  // J
  [[0,0,7],[7,7,7],[0,0,0]],                  // L
  [[8,8,8],[8,0,8],[8,8,8]],                  // Nut (hollow center)
];

const LINE_SCORES = [0, 100, 300, 500, 800];

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const restartBtn = document.getElementById('restart-btn');
const playBtn = document.getElementById('play-btn');
const startLevelSelect = document.getElementById('start-level');
const resumeBtn = document.getElementById('resume-btn');
const showControlsBtn = document.getElementById('show-controls-btn');
const controlsBackBtn = document.getElementById('controls-back-btn');

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;
let combo, bestCombo; // consecutive clearing pieces: current streak and this game's best
let started = false; // false until the first init(): no current/next piece yet

let startLevel = 1; // selected for the next game
let baseLevel;      // starting level of the game in progress, set by init()

// Game keys whose press started during play. Auto-repeat of any other key is ignored.
const activeKeys = new Set();

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function randomPiece() {
  const type = Math.floor(Math.random() * (PIECES.length - 1)) + 1;
  const shape = PIECES[type].map(row => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

function collide(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function rotateCW(shape) {
  const rows = shape.length, cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function tryRotate() {
  const rotated = rotateCW(current.shape);
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      current.shape = rotated;
      current.x += kick;
      return;
    }
  }
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c];
}

function dropIntervalFor(level) {
  return Math.max(100, 1000 - (level - 1) * 90);
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(v => v !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  combo = cleared ? combo + 1 : 0;
  bestCombo = Math.max(bestCombo, combo);
  if (cleared) {
    lines += cleared;
    score += (LINE_SCORES[cleared] || 0) * level;
    level = baseLevel + Math.floor(lines / 10);
    dropInterval = dropIntervalFor(level);
    updateHUD();
  }
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function lockPiece() {
  merge();
  clearLines();
  spawn();
}

function spawn() {
  current = next;
  next = randomPiece();
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawNext();
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
}

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  const palette = activePalette();
  context.globalAlpha = alpha ?? 1;
  SKINS[currentSkin].drawBlock(context, x * size, y * size, size, palette.colors[colorIndex], palette);
  context.globalAlpha = 1;
}

function drawGrid() {
  ctx.strokeStyle = activePalette().grid;
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK, 0);
    ctx.lineTo(c * BLOCK, ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK);
    ctx.lineTo(COLS * BLOCK, r * BLOCK);
    ctx.stroke();
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      drawBlock(ctx, c, r, board[r][c], BLOCK);

  // Before the first game there is no piece, and on game over the spawned
  // piece overlaps the stack: show only the board
  if (!started || gameOver) return;

  // ghost
  const gy = ghostY();
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, SKINS[currentSkin].ghostAlpha);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);
}

function drawNext() {
  const NB = 30;
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  if (!started) return;
  const shape = next.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB);
}

// Show the shared overlay in one view: 'start', 'pause', 'controls' or 'gameover'.
// Children with data-views are visible only in the views they list.
function showOverlay(view) {
  overlay.dataset.view = view;
  for (const el of overlay.querySelectorAll('[data-views]'))
    el.classList.toggle('hidden', !el.dataset.views.split(' ').includes(view));
  overlay.classList.remove('hidden');
}

function hideOverlay() {
  overlay.classList.add('hidden');
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  draw(); // final board, also when the game ends from a key press
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`;
  bestStats.record(bestCombo, lines);
  showOverlay('gameover');
  Records.endGame({ score, lines, level });
}

function showPauseMenu() {
  overlayTitle.textContent = 'PAUSA';
  overlayScore.textContent = '';
  showOverlay('pause');
  resumeBtn.focus();
}

// Subview of the pause menu; the game stays paused
function showControls() {
  overlayTitle.textContent = 'CONTROLES';
  showOverlay('controls');
  controlsBackBtn.focus();
}

// Give the keyboard back to the game: drop focus from the menu and make keys
// that are still held wait for a new press.
function resetInput() {
  if (overlay.contains(document.activeElement)) document.activeElement.blur();
  activeKeys.clear();
}

function togglePause() {
  if (!started || gameOver) return;
  paused = !paused;
  if (!paused) {
    resetInput();
    hideOverlay();
    lastTime = performance.now();
    loop(lastTime);
  } else {
    cancelAnimationFrame(animId);
    showPauseMenu();
  }
}

function loop(ts) {
  const dt = ts - lastTime;
  lastTime = ts;
  dropAccum += dt;
  if (dropAccum >= dropInterval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
    } else {
      lockPiece();
    }
  }
  draw();
  // endGame() may have run inside lockPiece() above; its cancelAnimationFrame
  // cannot stop this frame, so stop rescheduling here.
  if (gameOver) return;
  animId = requestAnimationFrame(loop);
}

// Shown once, on page load; init() leaves it for the first game
function showStartScreen() {
  board = createBoard();
  draw();
  drawNext();
  overlayTitle.textContent = 'TETRIS';
  showOverlay('start');
  playBtn.focus();
}

// Keep the highs of a game left midway. gameOver is undefined before the first
// game and true once endGame() has already recorded it.
function recordAbandonedGame() {
  if (gameOver === false) bestStats.record(bestCombo, lines);
}

function init() {
  recordAbandonedGame();
  started = true;
  board = createBoard();
  score = 0;
  lines = 0;
  baseLevel = startLevel;
  level = baseLevel;
  combo = 0;
  bestCombo = 0;
  paused = false;
  gameOver = false;
  dropInterval = dropIntervalFor(level);
  dropAccum = 0;
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  updateHUD();
  resetInput();
  hideOverlay();
  Records.startGame();
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (e.repeat) return;
    if (e.code === 'Escape' && paused && overlay.dataset.view === 'controls') showPauseMenu();
    else togglePause();
    return;
  }
  if (!started || paused || gameOver) {
    // A held key must not press the button that has just received focus
    if (e.repeat && e.target instanceof HTMLButtonElement && (e.code === 'Space' || e.key === 'Enter'))
      e.preventDefault();
    return;
  }
  if (!e.repeat) activeKeys.add(e.code);
  else if (!activeKeys.has(e.code)) {
    if (e.code === 'Space') e.preventDefault(); // no page scroll
    return;
  }
  switch (e.code) {
    case 'ArrowLeft':
      if (!collide(current.shape, current.x - 1, current.y)) current.x--;
      break;
    case 'ArrowRight':
      if (!collide(current.shape, current.x + 1, current.y)) current.x++;
      break;
    case 'ArrowDown':
      softDrop();
      break;
    case 'ArrowUp':
    case 'KeyX':
      tryRotate();
      break;
    case 'Space':
      e.preventDefault();
      hardDrop();
      break;
  }
  updateHUD();
});

playBtn.addEventListener('click', init);
restartBtn.addEventListener('click', init);
window.addEventListener('pagehide', recordAbandonedGame);
resumeBtn.addEventListener('click', togglePause);
showControlsBtn.addEventListener('click', showControls);
controlsBackBtn.addEventListener('click', showPauseMenu);

startLevelSelect.addEventListener('change', () => {
  startLevel = Number(startLevelSelect.value);
  startLevelSelect.blur();
});

// Keep keys typed in the select away from the game and pause handler.
// Picking the same value fires no change event and keeps the focus, so P and
// Escape leave the select; the next press reaches the pause handler.
startLevelSelect.addEventListener('keydown', e => {
  e.stopPropagation();
  if (e.code === 'Escape' || e.code === 'KeyP') startLevelSelect.blur();
});

const themeToggle = document.getElementById('theme-toggle');
const skinSelect = document.getElementById('skin-select');

// Skins without a light palette (Neon) force dark mode but keep the user's choice
function activeTheme() {
  return SKINS[currentSkin].light ? currentTheme : 'dark';
}

function activePalette() {
  return SKINS[currentSkin][activeTheme()];
}

function applyTheme() {
  const isLight = activeTheme() === 'light';
  const isFixed = !SKINS[currentSkin].light;
  document.documentElement.dataset.theme = activeTheme();
  themeToggle.disabled = isFixed;
  themeToggle.setAttribute('aria-pressed', String(isLight));
  themeToggle.setAttribute('aria-label', isFixed ? 'Este skin siempre usa el modo oscuro'
    : isLight ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro');
  themeToggle.textContent = isFixed ? '☾ Solo oscuro' : isLight ? '☾ Modo oscuro' : '☀ Modo claro';
}

// Repintar aunque el juego esté en pausa o terminado
function repaint() {
  draw();
  drawNext();
}

themeToggle.addEventListener('click', () => {
  currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
  applyTheme();
  repaint();
  // Evitar que Space/Enter vuelvan a activar el botón
  themeToggle.blur();
});

for (const [name, skin] of Object.entries(SKINS)) skinSelect.add(new Option(skin.label, name));
skinSelect.value = currentSkin;

skinSelect.addEventListener('change', () => {
  setSkin(skinSelect.value);
  applyTheme();
  repaint();
  skinSelect.blur(); // give the arrow keys back to the game
});

// Keys used on the selector must not move pieces or pause the game
skinSelect.addEventListener('keydown', e => {
  e.stopPropagation();
  if (e.code === 'Escape' || (skinOpenedByPointer && !isSkinListOpen())) {
    e.preventDefault();
    skinSelect.blur();
  }
});

// Closing the list without changing the skin fires no event and leaves the
// selector focused. After a click, the next key then only releases the focus.
let skinOpenedByPointer = false;
skinSelect.addEventListener('pointerdown', () => { skinOpenedByPointer = true; });
skinSelect.addEventListener('blur', () => { skinOpenedByPointer = false; });

function isSkinListOpen() {
  try {
    return skinSelect.matches(':open');
  } catch {
    return true; // :open not supported: leave the key to the selector
  }
}

applyTheme();
showStartScreen();
