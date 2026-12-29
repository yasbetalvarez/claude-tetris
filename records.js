'use strict';

// Top 5 records: storage and rendering. Loaded before game.js, which reports
// games through Records.startGame() and Records.endGame().
const Records = (() => {
  const KEY = 'tetris.records';
  const MAX_ENTRIES = 5;
  const MAX_NAME = 12;
  const DEFAULT_NAME = 'Jugador';

  const table = document.getElementById('records-table');
  const tbody = document.getElementById('records-body');
  const emptyEl = document.getElementById('records-empty');
  const form = document.getElementById('records-form');
  const nameInput = document.getElementById('records-name');
  const resetBtn = document.getElementById('records-reset');
  const confirmBox = document.getElementById('records-confirm');
  const confirmBtn = document.getElementById('records-confirm-yes');
  const cancelBtn = document.getElementById('records-confirm-no');

  let entries = [];
  let useStorage = true; // false once a write fails: keep records in memory
  let pending = null;    // finished game not saved yet: { score, lines, level }
  let saved = null;      // entry saved for the finished game, to highlight it
  const freshKeys = new Set(); // keys pressed while the name field had focus

  function cleanName(name) {
    return Array.from(name.trim()).slice(0, MAX_NAME).join('').trim() || DEFAULT_NAME;
  }

  function isValid(entry) {
    return entry !== null && typeof entry === 'object' &&
      typeof entry.name === 'string' &&
      Number.isSafeInteger(entry.score) && entry.score > 0 &&
      Number.isSafeInteger(entry.lines) && entry.lines >= 0 &&
      Number.isSafeInteger(entry.level) && entry.level >= 1;
  }

  // Refresh entries from storage, which another tab may have changed.
  function load() {
    if (!useStorage) return;
    let raw;
    try {
      raw = localStorage.getItem(KEY);
    } catch {
      useStorage = false;
      return;
    }
    let data = null;
    try {
      data = JSON.parse(raw);
    } catch { /* corrupt data counts as no records */ }
    entries = (Array.isArray(data) ? data : [])
      .filter(isValid)
      .map(({ name, score, lines, level }) => ({ name: cleanName(name), score, lines, level }))
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_ENTRIES);
  }

  // Copy of the table with entry added; ties go below the older entries.
  function withEntry(entry) {
    const below = entries.findIndex(e => e.score < entry.score);
    const list = [...entries];
    list.splice(below === -1 ? list.length : below, 0, entry);
    return list.slice(0, MAX_ENTRIES);
  }

  function render() {
    const draft = pending && { ...pending, name: cleanName(nameInput.value) };
    const list = draft ? withEntry(draft) : entries;
    const qualifies = draft !== null && list.includes(draft);
    const highlighted = draft || saved;

    tbody.replaceChildren(...list.map((entry, i) => {
      const row = document.createElement('tr');
      row.classList.toggle('current', entry === highlighted);
      const cells = [i + 1, entry.name, entry.score.toLocaleString(), entry.lines, entry.level];
      row.append(...cells.map(value => {
        const cell = document.createElement('td');
        cell.textContent = value;
        return cell;
      }));
      return row;
    }));
    table.classList.toggle('hidden', list.length === 0);
    emptyEl.classList.toggle('hidden', list.length > 0);
    form.classList.toggle('hidden', !qualifies);
  }

  function showConfirm(show) {
    confirmBox.classList.toggle('hidden', !show);
    resetBtn.classList.toggle('hidden', show);
  }

  // Forget the previous game; an unsaved score is lost.
  function startGame() {
    pending = null;
    saved = null;
    nameInput.value = '';
    nameInput.blur();
    showConfirm(false);
    render();
  }

  // Call it with the overlay already visible, so the name field can take focus.
  function endGame({ score, lines, level }) {
    startGame();
    load();
    if (score > 0) pending = { score, lines, level };
    render();
    freshKeys.clear();
    if (!form.classList.contains('hidden')) nameInput.focus();
  }

  function save() {
    if (!pending) return;
    load();
    saved = { ...pending, name: cleanName(nameInput.value) };
    pending = null;
    entries = withEntry(saved);
    if (useStorage) {
      try {
        localStorage.setItem(KEY, JSON.stringify(entries));
      } catch {
        useStorage = false;
      }
    }
    render();
  }

  // An unsaved score stays pending, so it can still enter the empty table.
  function reset() {
    entries = [];
    saved = null;
    try {
      localStorage.removeItem(KEY);
    } catch {
      useStorage = false;
    }
    showConfirm(false);
    render();
    document.dispatchEvent(new Event('tetris:records-reset'));
  }

  // Keys used in this block must not reach the game's document handlers.
  document.getElementById('records').addEventListener('keydown', e => e.stopPropagation());

  // A key held since before the field got focus only sends repeats: ignore it.
  nameInput.addEventListener('keydown', e => {
    if (!e.repeat) freshKeys.add(e.code);
    else if (!freshKeys.has(e.code)) e.preventDefault();
  });
  nameInput.addEventListener('input', render);

  form.addEventListener('submit', e => {
    e.preventDefault();
    document.activeElement.blur();
    save();
  });
  resetBtn.addEventListener('click', () => {
    resetBtn.blur();
    showConfirm(true);
  });
  // detail > 1 is the second click of a double click on resetBtn, not an answer
  cancelBtn.addEventListener('click', e => {
    cancelBtn.blur();
    if (e.detail <= 1) showConfirm(false);
  });
  confirmBtn.addEventListener('click', e => {
    confirmBtn.blur();
    if (e.detail <= 1) reset();
  });

  load();
  render();

  return { startGame, endGame };
})();
