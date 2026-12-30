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

const PASTEL_DARK = [
  null,
  '#a8e6ef', // I
  '#fdeaa8', // O
  '#d9b8ec', // T
  '#b9e6c0', // S
  '#f7b5bd', // Z
  '#b5cdf7', // J
  '#fbcfa4', // L
  '#cfd3e0', // Nut
];

// Un poco más intensos para distinguirse sobre fondo claro
const PASTEL_LIGHT = [
  null,
  '#86d3e0', // I
  '#f3d676', // O
  '#c79be0', // T
  '#96d3a1', // S
  '#f09aa6', // Z
  '#98b6ee', // J
  '#f5b67c', // L
  '#aeb4c8', // Nut
];

const NEON_COLORS = [
  null,
  '#00f0ff', // I
  '#fff200', // O
  '#c800ff', // T
  '#00ff66', // S
  '#ff1744', // Z
  '#3d7bff', // J
  '#ff8800', // L
  '#e0e8ff', // Nut
];

const PIXEL_COLORS = [
  null,
  '#00a8c8', // I
  '#e8b000', // O
  '#9848c8', // T
  '#38a038', // S
  '#d83030', // Z
  '#3860d8', // J
  '#e07018', // L
  '#788898', // Nut
];

// Textura de 7×7 "píxeles" por bloque: + claro, - oscuro, . color base
const PIXEL_TEXTURE = [
  '++++++-',
  '+.....-',
  '+.++.--',
  '+.+.-.-',
  '+..-.--',
  '+.-.-.-',
  '-------',
];

const NEON_CANVAS = { grid: '#16162c', colors: NEON_COLORS };

// Cada skin aporta sus paletas (modo oscuro y claro) y su función de dibujo.
// Las variables CSS equivalentes están en style.css, en [data-skin="..."].
const SKINS = {
  retro: {
    dark:  { grid: '#22222e', highlight: 'rgba(255,255,255,0.12)', colors: COLORS },
    light: { grid: '#e1e4ef', highlight: 'rgba(255,255,255,0.35)', colors: COLORS_LIGHT },
    ghostAlpha: 0.2,
    paintBlock: paintRetroBlock,
  },
  neon: {
    // Siempre sobre negro: ignora el modo claro
    dark: NEON_CANVAS,
    light: NEON_CANVAS,
    darkOnly: true,
    ghostAlpha: 0.3,
    paintBlock: paintNeonBlock,
  },
  pastel: {
    dark:  { grid: '#38344a', highlight: 'rgba(255,255,255,0.35)', colors: PASTEL_DARK },
    light: { grid: '#f0e6ee', highlight: 'rgba(255,255,255,0.45)', colors: PASTEL_LIGHT },
    ghostAlpha: 0.35,
    paintBlock: paintPastelBlock,
  },
  pixel: {
    dark:  { grid: '#20283c', colors: PIXEL_COLORS },
    light: { grid: '#d4d8b8', colors: PIXEL_COLORS },
    ghostAlpha: 0.3,
    paintBlock: paintPixelBlock,
  },
};

const DEFAULT_SKIN = 'retro';
const SKIN_STORAGE_KEY = 'tetris-skin';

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
const MAX_START_LEVEL = 10;

const RECORDS_KEY = 'tetris-records';
const MAX_RECORDS = 5;
const DEFAULT_NAME = 'Jugador';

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
const resumeBtn = document.getElementById('resume-btn');
const controlsBtn = document.getElementById('controls-btn');
const backBtn = document.getElementById('back-btn');
const menuMain = document.getElementById('menu-main');
const menuControls = document.getElementById('menu-controls');
const startLevelField = document.getElementById('start-level');
const levelOptions = document.getElementById('level-options');
const nameForm = document.getElementById('name-form');
const nameInput = document.getElementById('name-input');
const recordMessage = document.getElementById('record-message');
const recordsList = document.getElementById('records-list');
const bestComboEl = document.getElementById('best-combo');
const maxLinesEl = document.getElementById('max-lines');
const resetRecordsBtn = document.getElementById('reset-records');

// `current` stays undefined until the first game starts
let board, current, next, score, lines, level, combo, bestCombo, paused, gameOver, lastTime, dropAccum, dropInterval, animId;
let startLevel = 1; // chosen in the pause menu, read by init(); survives restarts
let baseLevel;      // level the current game started at

// Keys pressed while the overlay is open. Their auto-repeat is ignored once the
// game is running again, until they are released and pressed anew.
const overlayKeys = new Set();

let records = loadRecords() ?? emptyRecords();
let newRecord = null; // entry of `records.scores` earned by the last game
let lastName = '';
let resetTimer = null; // set while the reset button waits for confirmation

function emptyRecords() {
  return { scores: [], bestCombo: 0, maxLines: 0 };
}

// Returns null when storage is unavailable or its content is not valid JSON
function loadRecords() {
  const count = v => (Number.isSafeInteger(v) && v > 0 ? v : 0);
  try {
    const data = JSON.parse(localStorage.getItem(RECORDS_KEY)) ?? {};
    const scores = (Array.isArray(data.scores) ? data.scores : [])
      .filter(e => e && count(e.score))
      .map(e => ({ name: String(e.name || DEFAULT_NAME).slice(0, nameInput.maxLength), score: e.score }))
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_RECORDS);
    return { scores, bestCombo: count(data.bestCombo), maxLines: count(data.maxLines) };
  } catch {
    return null;
  }
}

function saveRecords() {
  try {
    localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
  } catch {
    // Storage blocked or full: records last only until the page is closed
  }
}

// Stores the finished game right away, so the score survives even if the
// player never submits a name; the name form only renames the entry.
function recordGame() {
  records = loadRecords() ?? records; // another tab may have updated them
  records.bestCombo = Math.max(records.bestCombo, bestCombo);
  records.maxLines = Math.max(records.maxLines, lines);
  newRecord = null;
  if (score > 0) {
    const better = records.scores.filter(e => e.score >= score).length;
    if (better < MAX_RECORDS) {
      newRecord = { name: lastName || DEFAULT_NAME, score };
      records.scores.splice(better, 0, newRecord);
      records.scores.length = Math.min(records.scores.length, MAX_RECORDS);
    }
  }
  saveRecords();
}

function renderRecords() {
  recordsList.replaceChildren(...Array.from({ length: MAX_RECORDS }, (_, i) => {
    const entry = records.scores[i];
    const li = document.createElement('li');
    const name = document.createElement('span');
    const points = document.createElement('span');
    name.className = 'record-name';
    name.textContent = entry ? entry.name : '—';
    points.className = 'record-score';
    points.textContent = entry ? entry.score.toLocaleString() : '';
    li.classList.toggle('empty', !entry);
    if (entry && entry === newRecord) {
      li.classList.add('current');
      li.setAttribute('aria-current', 'true');
    }
    li.append(name, points);
    return li;
  }));
  bestComboEl.textContent = records.bestCombo;
  maxLinesEl.textContent = records.maxLines;
  resetRecordsBtn.disabled = !records.scores.length && !records.bestCombo && !records.maxLines;
  disarmReset();
}

function submitName() {
  if (nameForm.classList.contains('hidden')) return;
  lastName = nameInput.value.trim();
  newRecord.name = lastName || DEFAULT_NAME;
  saveRecords();
  nameForm.classList.add('hidden');
  renderRecords();
}

function disarmReset() {
  clearTimeout(resetTimer);
  resetTimer = null;
  resetRecordsBtn.textContent = 'Resetear récords';
}

function showOverlay(mode, title, text, buttonText) {
  overlay.dataset.mode = mode; // the CSS hides the records while paused
  overlayTitle.textContent = title;
  overlayScore.textContent = text;
  restartBtn.textContent = buttonText;
  nameForm.classList.add('hidden');
  showMainMenu();
  overlay.classList.remove('hidden');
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

function dropIntervalFor(lvl) {
  return Math.max(100, 1000 - (lvl - 1) * 90);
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
  // Combo: consecutive locked pieces that clear at least one line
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

function canvasTheme() {
  return SKINS[currentSkin][currentTheme];
}

// Block painters: (px, py) is the top-left pixel of the cell. drawBlock() saves
// and restores the context, so they can change its state freely.
function paintRetroBlock(context, px, py, size, color, theme) {
  context.fillStyle = color;
  context.fillRect(px + 1, py + 1, size - 2, size - 2);
  context.fillStyle = theme.highlight;
  context.fillRect(px + 1, py + 1, size - 2, 4);
}

function paintNeonBlock(context, px, py, size, color) {
  context.fillStyle = color;
  context.strokeStyle = color;
  context.lineWidth = 2;
  context.shadowColor = color;
  context.shadowBlur = 12;
  context.strokeRect(px + 4, py + 4, size - 8, size - 8);
  context.shadowBlur = 0;
  context.globalAlpha *= 0.35;
  context.fillRect(px + 5, py + 5, size - 10, size - 10);
}

function roundedRectPath(context, x, y, w, h, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + w, y, x + w, y + h, radius);
  context.arcTo(x + w, y + h, x, y + h, radius);
  context.arcTo(x, y + h, x, y, radius);
  context.arcTo(x, y, x + w, y, radius);
  context.closePath();
}

function paintPastelBlock(context, px, py, size, color, theme) {
  context.fillStyle = color;
  roundedRectPath(context, px + 1, py + 1, size - 2, size - 2, 8);
  context.fill();
  context.fillStyle = theme.highlight;
  roundedRectPath(context, px + 6, py + 5, size - 12, 5, 2.5);
  context.fill();
}

function paintPixelBlock(context, px, py, size, color) {
  const texel = (size - 2) / PIXEL_TEXTURE.length;
  context.fillStyle = color;
  context.fillRect(px + 1, py + 1, size - 2, size - 2);
  for (let r = 0; r < PIXEL_TEXTURE.length; r++) {
    for (let c = 0; c < PIXEL_TEXTURE[r].length; c++) {
      const tone = PIXEL_TEXTURE[r][c];
      if (tone === '.') continue;
      context.fillStyle = tone === '+' ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.35)';
      context.fillRect(px + 1 + c * texel, py + 1 + r * texel, texel, texel);
    }
  }
}

function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  const theme = canvasTheme();
  context.save();
  context.globalAlpha = alpha ?? 1;
  SKINS[currentSkin].paintBlock(context, x * size, y * size, size, theme.colors[colorIndex], theme);
  context.restore();
}

function drawGrid() {
  ctx.strokeStyle = canvasTheme().grid;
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

  // On game over the spawned piece overlaps the stack: show only the board.
  // Before the first game there is no piece yet.
  if (gameOver || !current) return;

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
  if (!next) return; // start screen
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
  recordGame();
  renderRecords();
  showOverlay('over', 'GAME OVER', `Puntuación: ${score.toLocaleString()}`, 'Reiniciar');
  if (newRecord) {
    recordMessage.textContent = `¡Nuevo récord! Puesto n.º ${records.scores.indexOf(newRecord) + 1}`;
    nameInput.value = lastName;
    nameForm.classList.remove('hidden');
    nameInput.focus();
    nameInput.select();
  }
}

// Main overlay view: every option when paused, only the start/restart button
// on the start screen and on game over
function showMainMenu() {
  resumeBtn.hidden = controlsBtn.hidden = startLevelField.hidden = !paused;
  menuMain.hidden = false;
  menuControls.hidden = true;
}

function showControls() {
  overlayTitle.textContent = 'CONTROLES';
  menuMain.hidden = true;
  menuControls.hidden = false;
  backBtn.focus();
}

function hideControls() {
  overlayTitle.textContent = 'PAUSA';
  showMainMenu();
  controlsBtn.focus();
}

function hideOverlay() {
  if (overlay.contains(document.activeElement)) document.activeElement.blur();
  overlay.classList.add('hidden');
}

function togglePause() {
  if (gameOver || !current) return;
  paused = !paused;
  if (!paused) {
    hideOverlay();
    lastTime = performance.now();
    loop(lastTime);
  } else {
    cancelAnimationFrame(animId);
    showOverlay('pause', 'PAUSA', '', 'Reiniciar');
    resumeBtn.focus();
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

function init() {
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
  hideOverlay();
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (e.repeat) return;
    // Escape steps back from the controls list before closing the menu
    if (e.code === 'Escape' && paused && !menuControls.hidden) hideControls();
    else togglePause();
    return;
  }
  if (paused || gameOver || !current) {
    overlayKeys.add(e.code);
    // A held Enter would click whichever button gets focus next
    if (e.repeat && e.code === 'Enter') e.preventDefault();
    return;
  }
  if (!e.repeat) overlayKeys.delete(e.code);
  else if (overlayKeys.has(e.code)) return;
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

resumeBtn.addEventListener('click', togglePause);
controlsBtn.addEventListener('click', showControls);
backBtn.addEventListener('click', hideControls);

menuControls.prepend(document.querySelector('.panel .controls ul').cloneNode(true));

for (let lvl = 1; lvl <= MAX_START_LEVEL; lvl++) {
  const input = document.createElement('input');
  input.type = 'radio';
  input.name = 'start-level';
  input.value = lvl;
  input.checked = lvl === startLevel;
  input.addEventListener('change', () => { startLevel = lvl; });
  const text = document.createElement('span');
  text.textContent = lvl;
  const label = document.createElement('label');
  label.append(input, text);
  levelOptions.append(label);
}

restartBtn.addEventListener('click', () => {
  submitName(); // keep a name typed but not submitted
  init();
});

nameForm.addEventListener('submit', e => {
  e.preventDefault();
  submitName();
  restartBtn.focus();
});

// A player still hitting hard drop when the game ends must not wipe the
// suggested name (it is selected) or type leading spaces.
nameInput.addEventListener('keydown', e => {
  if (e.code === 'Space' && nameInput.selectionStart === 0) e.preventDefault();
});

// The first click asks for confirmation; the second one, within 3 s, resets
resetRecordsBtn.addEventListener('click', () => {
  if (resetTimer === null) {
    resetRecordsBtn.textContent = '¿Seguro? Pulsa otra vez';
    resetTimer = setTimeout(disarmReset, 3000);
    return;
  }
  records = emptyRecords();
  newRecord = null;
  saveRecords();
  nameForm.classList.add('hidden');
  renderRecords();
});

// Repintar aunque el juego esté en pausa o terminado
function repaint() {
  draw();
  drawNext();
}

const themeToggle = document.getElementById('theme-toggle');

themeToggle.addEventListener('click', () => {
  currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
  const isLight = currentTheme === 'light';
  document.documentElement.dataset.theme = currentTheme;
  themeToggle.setAttribute('aria-pressed', String(isLight));
  themeToggle.setAttribute('aria-label', isLight ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro');
  themeToggle.textContent = isLight ? '☾ Modo oscuro' : '☀ Modo claro';
  repaint();
  // Evitar que Space/Enter vuelvan a activar el botón
  themeToggle.blur();
});

const skinButtons = document.querySelectorAll('[data-skin-option]');

// localStorage puede lanzar una excepción si el navegador lo bloquea
function loadSkin() {
  try {
    const saved = localStorage.getItem(SKIN_STORAGE_KEY);
    return Object.keys(SKINS).includes(saved) ? saved : DEFAULT_SKIN;
  } catch {
    return DEFAULT_SKIN;
  }
}

function saveSkin(name) {
  try {
    localStorage.setItem(SKIN_STORAGE_KEY, name);
  } catch {
    // Sin almacenamiento, el skin solo dura esta sesión
  }
}

function applySkin(name) {
  currentSkin = name;
  document.documentElement.dataset.skin = name;
  themeToggle.disabled = Boolean(SKINS[name].darkOnly);
  themeToggle.title = themeToggle.disabled ? 'Este skin siempre usa fondo negro' : '';
  skinButtons.forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.skinOption === name));
  });
}

skinButtons.forEach(button => {
  button.addEventListener('click', () => {
    applySkin(button.dataset.skinOption);
    saveSkin(currentSkin);
    repaint();
    // Evitar que Space/Enter vuelvan a activar el botón
    button.blur();
  });
});

applySkin(loadSkin());

// Start screen: empty board under the overlay until the player starts
board = createBoard();
draw();
renderRecords();
showMainMenu();
restartBtn.focus();
