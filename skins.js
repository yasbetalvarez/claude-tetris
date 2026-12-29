'use strict';

// Visual skins. Loaded in <head>, before the page is painted, so the saved skin
// never flashes the default one. The matching CSS variables are in style.css
// under [data-skin="..."].
//
// Each skin has:
//   label       name shown in the selector
//   ghostAlpha  opacity of the ghost piece
//   dark/light  canvas palettes; `colors` is indexed by piece type (0 is null).
//               A skin without `light` is always dark.
//   drawBlock   paints one block with its top-left corner at (px, py), in pixels

const SKIN_KEY = 'tetris.skin';
const DEFAULT_SKIN = 'retro';

const SKINS = {
  retro: {
    label: 'Retro',
    ghostAlpha: 0.2,
    dark: {
      grid: '#22222e',
      highlight: 'rgba(255,255,255,0.12)',
      colors: [
        null,
        '#4dd0e1', // I - cyan
        '#ffd54f', // O - yellow
        '#ba68c8', // T - purple
        '#81c784', // S - green
        '#e57373', // Z - red
        '#90caf9', // J - pale blue
        '#ffb74d', // L - orange
        '#b0bec5', // Nut - steel gray
      ],
    },
    // More saturated/darker palette for the light background
    light: {
      grid: '#e1e4ef',
      highlight: 'rgba(255,255,255,0.35)',
      colors: [null, '#00acc1', '#f9a825', '#8e24aa', '#43a047', '#e53935', '#1e88e5', '#fb8c00', '#607d8b'],
    },
    drawBlock(context, px, py, size, color, palette) {
      context.fillStyle = color;
      context.fillRect(px + 1, py + 1, size - 2, size - 2);
      context.fillStyle = palette.highlight;
      context.fillRect(px + 1, py + 1, size - 2, 4);
    },
  },

  neon: {
    label: 'Neon',
    ghostAlpha: 0.5,
    dark: {
      grid: '#22223d',
      highlight: 'rgba(255,255,255,0.75)',
      colors: [null, '#00f0ff', '#fff200', '#d64dff', '#39ff14', '#ff3355', '#4d7dff', '#ff9100', '#c8d6e5'],
    },
    drawBlock(context, px, py, size, color, palette) {
      drawSprite(context, px, py, size, color, palette, paintNeonBlock);
    },
  },

  pastel: {
    label: 'Pastel',
    ghostAlpha: 0.35,
    dark: {
      grid: '#3a3648',
      highlight: 'rgba(255,255,255,0.35)',
      colors: [null, '#a0e1e6', '#f7e3a1', '#d3b5ec', '#b2e0b4', '#f4b0b5', '#adc6f2', '#f8cba4', '#cfd0da'],
    },
    light: {
      grid: '#f0e6ee',
      highlight: 'rgba(255,255,255,0.55)',
      colors: [null, '#7fcfd6', '#efcf6b', '#c09ae0', '#8fcf95', '#ee949c', '#8fb0ea', '#f3b07a', '#aeb0c0'],
    },
    drawBlock(context, px, py, size, color, palette) {
      drawSprite(context, px, py, size, color, palette, paintPastelBlock);
    },
  },

  pixel: {
    label: 'Pixel art',
    ghostAlpha: 0.3,
    dark: {
      grid: '#2b3350',
      highlight: 'rgba(255,255,255,0.45)',
      shade: 'rgba(0,0,0,0.25)',
      outline: 'rgba(0,0,0,0.6)',
      colors: [null, '#29adff', '#ffec27', '#b45bcf', '#00e436', '#ff004d', '#5b7cf0', '#ffa300', '#c2c3c7'],
    },
    light: {
      grid: '#e0d5b4',
      highlight: 'rgba(255,255,255,0.5)',
      shade: 'rgba(0,0,0,0.2)',
      outline: 'rgba(0,0,0,0.65)',
      colors: [null, '#0f9bd8', '#e8b800', '#8f3fb0', '#1fa040', '#d8213f', '#3558c8', '#e87a00', '#7d8494'],
    },
    drawBlock(context, px, py, size, color, palette) {
      drawSprite(context, px, py, size, color, palette, paintPixelBlock);
    },
  },
};

// Space around a sprite for effects that spill out of the cell (neon glow)
const SPRITE_PAD = 6;
const spriteCache = new Map(); // palette -> { "color/size": canvas }

// Paints the block once off screen and then only copies it: shadowBlur is too
// slow to run for up to 200 blocks per frame. `paint` works on its own context,
// so its shadow and fill settings never reach the game canvases.
function drawSprite(context, px, py, size, color, palette, paint) {
  if (!spriteCache.has(palette)) spriteCache.set(palette, {});
  const sprites = spriteCache.get(palette);
  const key = `${color}/${size}`;
  if (!sprites[key]) {
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = size + SPRITE_PAD * 2;
    const spriteCtx = sprite.getContext('2d');
    spriteCtx.translate(SPRITE_PAD, SPRITE_PAD);
    paint(spriteCtx, size, color, palette);
    sprites[key] = sprite;
  }
  context.drawImage(sprites[key], px - SPRITE_PAD, py - SPRITE_PAD);
}

function roundedPath(context, x, y, w, h, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + w, y, x + w, y + h, radius);
  context.arcTo(x + w, y + h, x, y + h, radius);
  context.arcTo(x, y + h, x, y, radius);
  context.arcTo(x, y, x + w, y, radius);
  context.closePath();
}

function paintNeonBlock(context, size, color, palette) {
  roundedPath(context, 4, 4, size - 8, size - 8, 3);
  context.globalAlpha = 0.3;
  context.fillStyle = color;
  context.fill();
  context.globalAlpha = 1;
  // glowing tube
  context.shadowColor = color;
  context.shadowBlur = 8;
  context.strokeStyle = color;
  context.lineWidth = 3;
  context.stroke();
  // bright core of the tube
  context.shadowBlur = 0;
  context.strokeStyle = palette.highlight;
  context.lineWidth = 1;
  context.stroke();
}

function paintPastelBlock(context, size, color, palette) {
  roundedPath(context, 1, 1, size - 2, size - 2, 8);
  context.fillStyle = color;
  context.fill();
  roundedPath(context, 6, 4, size - 12, 5, 2.5);
  context.fillStyle = palette.highlight;
  context.fill();
}

// o: outline, h: highlight, s: shade, .: plain color
const PIXEL_TEXTURE = [
  'oooooooooo',
  'ohhhhhhh.o',
  'ohh.....so',
  'oh..s.s.so',
  'oh.s.s..so',
  'oh..s.s.so',
  'oh.s.s..so',
  'oh......so',
  'o.ssssssso',
  'oooooooooo',
];

function paintPixelBlock(context, size, color, palette) {
  const fills = { o: palette.outline, h: palette.highlight, s: palette.shade };
  const cells = PIXEL_TEXTURE.length;
  const edge = i => Math.round(i * size / cells); // whole pixels at any size
  context.fillStyle = color;
  context.fillRect(0, 0, size, size);
  PIXEL_TEXTURE.forEach((row, r) => {
    [...row].forEach((cell, c) => {
      if (!fills[cell]) return;
      context.fillStyle = fills[cell];
      context.fillRect(edge(c), edge(r), edge(c + 1) - edge(c), edge(r + 1) - edge(r));
    });
  });
}

function loadSkin() {
  try {
    const saved = localStorage.getItem(SKIN_KEY);
    if (saved && Object.hasOwn(SKINS, saved)) return saved;
  } catch { /* storage unavailable: use the default */ }
  return DEFAULT_SKIN;
}

function setSkin(name) {
  currentSkin = name;
  document.documentElement.dataset.skin = name;
  try {
    localStorage.setItem(SKIN_KEY, name);
  } catch { /* storage unavailable: the skin lasts until the page closes */ }
}

let currentSkin = loadSkin();
document.documentElement.dataset.skin = currentSkin;
