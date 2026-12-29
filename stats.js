'use strict';

// All-time highs (best combo, most lines in one game): storage and rendering.
// Loaded before game.js, which reports each game through bestStats.record().
const bestStats = (() => {
  const KEY = 'tetris.stats';

  let stats = { bestCombo: 0, maxLines: 0 };
  // Once storage fails, the copy above is used for the rest of the session
  let storageFailed = false;

  const validCount = n => (Number.isSafeInteger(n) && n >= 0 ? n : 0);

  // Read again before each use: another tab may have saved a higher value
  function load() {
    if (storageFailed) return;
    let raw;
    try {
      raw = localStorage.getItem(KEY);
    } catch {
      storageFailed = true;
      return;
    }
    let data = null;
    try {
      data = JSON.parse(raw);
    } catch {
      // corrupt data counts as no data
    }
    stats = { bestCombo: validCount(data?.bestCombo), maxLines: validCount(data?.maxLines) };
  }

  function renderStat(id, value, isNew) {
    document.getElementById(id).textContent = value;
    document.getElementById(`${id}-new`).classList.toggle('hidden', !isNew);
  }

  function render(newCombo = false, newLines = false) {
    renderStat('best-combo', stats.bestCombo, newCombo);
    renderStat('max-lines', stats.maxLines, newLines);
  }

  // Report a finished or abandoned game; its new highs are saved and marked
  function record(combo, lineCount) {
    load();
    const newCombo = combo > stats.bestCombo;
    const newLines = lineCount > stats.maxLines;
    if (newCombo) stats.bestCombo = combo;
    if (newLines) stats.maxLines = lineCount;
    if ((newCombo || newLines) && !storageFailed) {
      try {
        localStorage.setItem(KEY, JSON.stringify(stats));
      } catch {
        storageFailed = true;
      }
    }
    render(newCombo, newLines);
  }

  document.addEventListener('tetris:records-reset', () => {
    stats = { bestCombo: 0, maxLines: 0 };
    try {
      localStorage.removeItem(KEY);
    } catch {
      storageFailed = true;
    }
    render();
  });

  load();
  render();

  return { record };
})();
