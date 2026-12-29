'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const COLORS = [
  null,
  '#4dd0e1', // I - cyan
  '#ffd54f', // O - yellow
  '#ba68c8', // T - purple
  '#81c784', // S - green
  '#e57373', // Z - red
  '#90caf9', // J - pale blue
  '#ffb74d', // L - orange
  '#b0bec5', // Nut - steel gray
];

// Paleta más saturada/oscura para fondo claro
const COLORS_LIGHT = [
  null,
  '#00acc1', // I
  '#f9a825', // O
  '#8e24aa', // T
  '#43a047', // S
  '#e53935', // Z
  '#1e88e5', // J
  '#fb8c00', // L
  '#607d8b', // Nut
];

const COLORS_NEON = [
  null,
  '#00f0ff', // I
  '#fff200', // O
  '#d400ff', // T
  '#39ff14', // S
  '#ff2052', // Z
  '#3d7bff', // J
  '#ff8c00', // L
  '#e6f1ff', // Nut
];

const COLORS_PASTEL = [
  null,
  '#a8e6ef', // I
  '#fdf0a6', // O
  '#d9bdf0', // T
  '#b9e8bd', // S
  '#f8b6bd', // Z
  '#b3c7f7', // J
  '#fbd0a5', // L
  '#ccd3dd', // Nut
];

// Slightly deeper pastels so blocks stay visible on a light board
const COLORS_PASTEL_LIGHT = [
  null,
  '#7fd0de', // I
  '#f0d264', // O
  '#c39be3', // T
  '#8fd098', // S
  '#f0919c', // Z
  '#8faaf0', // J
  '#f5b276', // L
  '#a7b1c0', // Nut
];

const COLORS_PIXEL = [
  null,
  '#3cbcfc', // I
  '#f8b800', // O
  '#9878f8', // T
  '#00a844', // S
  '#e4403c', // Z
  '#3f6cf0', // J
  '#e47018', // L
  '#8c8c9c', // Nut
];

// Each skin has a dark and an optional light variant (without one, dark is
// always used) and a draw(context, px, py, size, color, variant) function,
// where px, py is the top-left corner of the cell in pixels.
const SKINS = {
  retro: {
    draw: drawRetroBlock,
    ghostAlpha: 0.2,
    dark:  { grid: '#22222e', highlight: 'rgba(255,255,255,0.12)', colors: COLORS },
    light: { grid: '#e1e4ef', highlight: 'rgba(255,255,255,0.35)', colors: COLORS_LIGHT },
  },
  neon: {
    draw: drawNeonBlock,
    ghostAlpha: 0.35,
    dark: { grid: '#15152a', colors: COLORS_NEON },
  },
  pastel: {
    draw: drawPastelBlock,
    ghostAlpha: 0.35,
    dark:  { grid: '#3a3648', highlight: 'rgba(255,255,255,0.45)', colors: COLORS_PASTEL },
    light: { grid: '#f1e6ee', highlight: 'rgba(255,255,255,0.45)', colors: COLORS_PASTEL_LIGHT },
  },
  pixel: {
    draw: drawPixelBlock,
    ghostAlpha: 0.3,
    dark:  { grid: '#23263c', colors: COLORS_PIXEL },
    light: { grid: '#d8d3bd', colors: COLORS_PIXEL },
  },
};

const DEFAULT_SKIN = 'retro';
const SKIN_STORAGE_KEY = 'tetris-skin';

// 7x7 texture for the pixel skin: L = light, D = dark, . = base color
const PIXEL_PATTERN = [
  'LLLLLLD',
  'L.....D',
  'L.LL..D',
  'L.L..DD',
  'L....DD',
  'L..DD.D',
  'DDDDDDD',
];

let currentSkin = DEFAULT_SKIN;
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

const RECORDS_KEY = 'tetris-records';
const MAX_RECORDS = 5;
const MAX_NAME_LENGTH = 12; // same as maxlength of #player-name
const DEFAULT_NAME = 'Anónimo';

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
const resumeBtn = document.getElementById('resume-btn');
const restartBtn = document.getElementById('restart-btn');
const controlsBtn = document.getElementById('controls-btn');
const menuControls = document.getElementById('menu-controls');
const startLevelEl = document.getElementById('start-level');
const levelDownBtn = document.getElementById('level-down');
const levelUpBtn = document.getElementById('level-up');
const recordForm = document.getElementById('record-form');
const playerNameInput = document.getElementById('player-name');
const recordsList = document.getElementById('records-list');
const recordsEmpty = document.getElementById('records-empty');
const bestComboEl = document.getElementById('best-combo');
const maxLinesEl = document.getElementById('max-lines');
const resetRecordsBtn = document.getElementById('reset-records-btn');

const MAX_START_LEVEL = 10;
let startLevel = 1; // chosen in the menu, applied by applyStartLevel(); survives restarts

// Keys pressed while the menu was open: their auto-repeat is ignored on return
const menuKeys = new Set();

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;
let combo, maxCombo; // consecutive pieces that cleared lines: running and best of this game
let started = false; // false only while the start screen is shown
let records = loadRecords();
let currentRecord = null; // entry of `records.scores` set by the game that just ended
let lastPlayerName = '';

function toCount(value) {
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

// Stored data may be missing, corrupt or edited by hand: keep only what is valid
function loadRecords() {
  let data = null;
  try {
    data = JSON.parse(localStorage.getItem(RECORDS_KEY));
  } catch {
    // storage blocked or invalid JSON: start with empty records
  }
  const scores = Array.isArray(data?.scores) ? data.scores : [];
  return {
    scores: scores
      .map(e => ({ name: cleanName(e?.name), score: toCount(e?.score) }))
      .filter(e => e.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_RECORDS),
    bestCombo: toCount(data?.bestCombo),
    maxLines: toCount(data?.maxLines),
  };
}

function saveRecords() {
  try {
    localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
  } catch {
    // storage blocked or full: records last until the page is closed
  }
}

function cleanName(name) {
  return String(name ?? '').trim().slice(0, MAX_NAME_LENGTH) || DEFAULT_NAME;
}

// Returns the new entry, or null if the score is not in the top. Ties rank below older scores.
function addScore(value) {
  if (value <= 0) return null;
  const entry = { name: cleanName(lastPlayerName), score: value };
  const found = records.scores.findIndex(e => value > e.score);
  const position = found === -1 ? records.scores.length : found;
  if (position >= MAX_RECORDS) return null;
  records.scores.splice(position, 0, entry);
  records.scores.length = Math.min(records.scores.length, MAX_RECORDS);
  return entry;
}

function renderRecords() {
  recordsList.replaceChildren(...records.scores.map(entry => {
    const li = document.createElement('li');
    const name = document.createElement('span');
    const points = document.createElement('span');
    name.className = 'record-name';
    name.textContent = entry.name;
    points.textContent = entry.score.toLocaleString();
    li.append(name, points);
    li.classList.toggle('current', entry === currentRecord);
    return li;
  }));
  recordsEmpty.hidden = records.scores.length > 0;
  bestComboEl.textContent = records.bestCombo;
  maxLinesEl.textContent = records.maxLines;
  resetRecordsBtn.hidden = !records.scores.length && !records.bestCombo && !records.maxLines;
}

// mode: 'start' | 'pause' | 'gameover'. The CSS hides the records while paused.
function showOverlay(mode, title, text) {
  overlay.dataset.mode = mode;
  overlayTitle.textContent = title;
  overlayScore.textContent = text;
  restartBtn.textContent = mode === 'start' ? 'Jugar' : 'Reiniciar';
  recordForm.hidden = mode !== 'gameover' || !currentRecord;
  resumeBtn.hidden = mode !== 'pause';
  showControls(false);
  renderRecords();
  overlay.classList.remove('hidden');
  // Not on game over: a late Space press would restart the game
  if (mode === 'pause') resumeBtn.focus();
}

function dropIntervalFor(lvl) {
  return Math.max(100, 1000 - (lvl - 1) * 90);
}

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
  maxCombo = Math.max(maxCombo, combo);
  if (cleared) {
    lines += cleared;
    score += (LINE_SCORES[cleared] || 0) * level;
    level = startLevel + Math.floor(lines / 10);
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

function skinVariant() {
  const skin = SKINS[currentSkin];
  return skin[currentTheme] ?? skin.dark;
}

function drawRetroBlock(context, px, py, size, color, variant) {
  context.fillStyle = color;
  context.fillRect(px + 1, py + 1, size - 2, size - 2);
  context.fillStyle = variant.highlight;
  context.fillRect(px + 1, py + 1, size - 2, 4);
}

// shadowBlur is expensive, so each glowing block is rendered once and reused
const NEON_GLOW = 12;
const neonSprites = new Map();

function neonSprite(color, size) {
  const key = `${color}:${size}`;
  let sprite = neonSprites.get(key);
  if (!sprite) {
    sprite = document.createElement('canvas');
    sprite.width = sprite.height = size + NEON_GLOW * 2;
    const c = sprite.getContext('2d');
    const start = NEON_GLOW + 4;
    const side = size - 8;
    c.shadowColor = color;
    c.shadowBlur = NEON_GLOW;
    c.strokeStyle = color;
    c.lineWidth = 3;
    c.strokeRect(start, start, side, side);
    c.shadowBlur = 0;
    c.globalAlpha = 0.3;
    c.fillStyle = color;
    c.fillRect(start, start, side, side);
    // bright core of the tube
    c.globalAlpha = 0.7;
    c.strokeStyle = '#ffffff';
    c.lineWidth = 1;
    c.strokeRect(start, start, side, side);
    neonSprites.set(key, sprite);
  }
  return sprite;
}

function drawNeonBlock(context, px, py, size, color) {
  context.drawImage(neonSprite(color, size), px - NEON_GLOW, py - NEON_GLOW);
}

function drawPastelBlock(context, px, py, size, color, variant) {
  context.fillStyle = color;
  context.beginPath();
  context.roundRect(px + 1, py + 1, size - 2, size - 2, 8);
  context.fill();
  context.fillStyle = variant.highlight;
  context.beginPath();
  context.roundRect(px + 6, py + 5, size - 12, 5, 2.5);
  context.fill();
}

function drawPixelBlock(context, px, py, size, color) {
  const dot = (size - 2) / PIXEL_PATTERN.length;
  context.fillStyle = color;
  context.fillRect(px + 1, py + 1, size - 2, size - 2);
  PIXEL_PATTERN.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      if (row[c] === '.') continue;
      context.fillStyle = row[c] === 'L' ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.35)';
      context.fillRect(px + 1 + c * dot, py + 1 + r * dot, dot, dot);
    }
  });
}

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  const variant = skinVariant();
  context.globalAlpha = alpha ?? 1;
  SKINS[currentSkin].draw(context, x * size, y * size, size, variant.colors[colorIndex], variant);
  context.globalAlpha = 1;
}

function drawGrid() {
  ctx.strokeStyle = skinVariant().grid;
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

  // On game over the spawned piece overlaps the stack: show only the board
  if (gameOver) return;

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
  const shape = next.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB);
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  draw(); // final board, also when the game ends from a key press
  records = loadRecords(); // another tab may have saved since
  // Saved right away, so the record survives if the player never submits a name
  currentRecord = addScore(score);
  records.bestCombo = Math.max(records.bestCombo, maxCombo);
  records.maxLines = Math.max(records.maxLines, lines);
  saveRecords();
  showOverlay('gameover', 'GAME OVER', `Puntuación: ${score.toLocaleString()}`);
  if (currentRecord) {
    playerNameInput.value = lastPlayerName;
    playerNameInput.focus();
  }
}

function showControls(visible) {
  menuControls.hidden = !visible;
  controlsBtn.setAttribute('aria-expanded', String(visible));
  controlsBtn.textContent = visible ? 'Ocultar controles' : 'Ver controles';
}

function setStartLevel(value) {
  startLevel = Math.min(MAX_START_LEVEL, Math.max(1, value));
  startLevelEl.textContent = startLevel;
  // aria-disabled instead of disabled, so the button keeps keyboard focus
  levelDownBtn.setAttribute('aria-disabled', String(startLevel === 1));
  levelUpBtn.setAttribute('aria-disabled', String(startLevel === MAX_START_LEVEL));
}

function togglePause() {
  if (!started || gameOver) return;
  paused = !paused;
  if (!paused) {
    overlay.classList.add('hidden');
    lastTime = performance.now();
    loop(lastTime);
  } else {
    cancelAnimationFrame(animId);
    showOverlay('pause', 'PAUSA', '');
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

function applyStartLevel() {
  level = startLevel;
  dropInterval = dropIntervalFor(level);
}

// Resets the game state without starting the loop
function init() {
  board = createBoard();
  score = 0;
  lines = 0;
  combo = 0;
  maxCombo = 0;
  currentRecord = null;
  paused = false;
  gameOver = false;
  applyStartLevel();
  dropAccum = 0;
  next = randomPiece();
  spawn();
  updateHUD();
}

function startGame() {
  if (started) {
    init();
  } else {
    // The first game uses the state prepared at load, with the level picked since
    applyStartLevel();
    updateHUD();
  }
  started = true;
  overlay.classList.add('hidden');
  cancelAnimationFrame(animId);
  lastTime = performance.now();
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (!e.repeat) togglePause();
    return;
  }
  if (!started || paused || gameOver) {
    menuKeys.add(e.code);
    return;
  }
  if (e.repeat && menuKeys.has(e.code)) return;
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

document.addEventListener('keyup', e => menuKeys.delete(e.code));

resumeBtn.addEventListener('click', togglePause);
controlsBtn.addEventListener('click', () => showControls(menuControls.hidden));
levelDownBtn.addEventListener('click', () => setStartLevel(startLevel - 1));
levelUpBtn.addEventListener('click', () => setStartLevel(startLevel + 1));
restartBtn.addEventListener('click', startGame);

recordForm.addEventListener('submit', e => {
  e.preventDefault();
  if (!currentRecord) return;
  lastPlayerName = playerNameInput.value.trim();
  currentRecord.name = cleanName(lastPlayerName);
  saveRecords();
  renderRecords();
  recordForm.hidden = true;
  restartBtn.focus();
});

resetRecordsBtn.addEventListener('click', () => {
  if (!confirm('¿Borrar todos los récords?')) return;
  records = { scores: [], bestCombo: 0, maxLines: 0 };
  currentRecord = null;
  saveRecords();
  recordForm.hidden = true;
  renderRecords();
  restartBtn.focus();
});

const themeToggle = document.getElementById('theme-toggle');

themeToggle.addEventListener('click', () => {
  currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
  const isLight = currentTheme === 'light';
  document.documentElement.dataset.theme = currentTheme;
  themeToggle.setAttribute('aria-pressed', String(isLight));
  themeToggle.setAttribute('aria-label', isLight ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro');
  themeToggle.textContent = isLight ? '☾ Modo oscuro' : '☀ Modo claro';
  // Repintar aunque el juego esté en pausa o terminado
  draw();
  drawNext();
  // Evitar que Space/Enter vuelvan a activar el botón
  themeToggle.blur();
});

const skinButtons = document.querySelectorAll('.skin-btn');

// localStorage can throw (blocked storage, some file:// contexts); the skin
// then simply lasts until the page is closed.
function loadSkin() {
  try {
    const saved = localStorage.getItem(SKIN_STORAGE_KEY);
    return Object.hasOwn(SKINS, saved) ? saved : DEFAULT_SKIN;
  } catch {
    return DEFAULT_SKIN;
  }
}

function saveSkin(name) {
  try {
    localStorage.setItem(SKIN_STORAGE_KEY, name);
  } catch {
    // not persisted
  }
}

function applySkin(name) {
  currentSkin = name;
  document.documentElement.dataset.skin = name;
  skinButtons.forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.skin === name)));
  // Skins without a light variant ignore the light/dark mode
  themeToggle.disabled = !SKINS[name].light;
}

skinButtons.forEach(btn => btn.addEventListener('click', () => {
  applySkin(btn.dataset.skin);
  saveSkin(btn.dataset.skin);
  // Repaint even if the game is paused or over
  draw();
  drawNext();
  // Keep Space/Enter from activating the button again
  btn.blur();
}));

applySkin(loadSkin());
setStartLevel(startLevel);
init();
draw();
showOverlay('start', 'TETRIS', '');
restartBtn.focus();
