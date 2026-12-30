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

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;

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
  if (cleared) {
    lines += cleared;
    score += (LINE_SCORES[cleared] || 0) * level;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(100, 1000 - (level - 1) * 90);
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
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`;
  overlay.classList.remove('hidden');
}

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  if (!paused) {
    lastTime = performance.now();
    loop(lastTime);
  } else {
    cancelAnimationFrame(animId);
    overlayTitle.textContent = 'PAUSA';
    overlayScore.textContent = '';
    overlay.classList.remove('hidden');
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
  level = 1;
  paused = false;
  gameOver = false;
  dropInterval = 1000;
  dropAccum = 0;
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  updateHUD();
  overlay.classList.add('hidden');
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  if (e.code === 'KeyP') { togglePause(); return; }
  if (paused || gameOver) return;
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

restartBtn.addEventListener('click', init);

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
init();
