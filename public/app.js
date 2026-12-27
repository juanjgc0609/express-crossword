let crossword   = null;         
let currentWord = null;         
let validated   = {};

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('btn-new-game').addEventListener('click', init);
  init();
});

async function init() {
  const wordCount = parseInt(document.getElementById('difficulty').value) || 12;

  showLoading(true);

  try {
    const genRes = await fetch('/api/crossword/generate', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ size: 21, wordCount }),
    });
    if (!genRes.ok) throw new Error('Error al generar');
    const { id } = await genRes.json();

    const dataRes = await fetch(`/api/crossword?id=${encodeURIComponent(id)}`);
    if (!dataRes.ok) throw new Error('Error al cargar');
    crossword = await dataRes.json();

    currentWord  = null;
    validated    = {};

    renderBoard();
    renderClues();
    updateScoreBar();

    showLoading(false);

    const first = crossword.clues.across[0];
    if (first) activateWord(first.number, 'across', true);

  } catch (err) {
    console.error(err);
    showLoading(false);
    showFeedback('⚠ No se pudo conectar con el servidor. ¿Está corriendo Node.js?', 'err', 4000);
  }
}

function renderBoard() {
  const board = document.getElementById('board');
  board.innerHTML = '';
  board.style.gridTemplateColumns = `repeat(${crossword.cols}, var(--cell-size))`;
  board.style.gridTemplateRows    = `repeat(${crossword.rows}, var(--cell-size))`;

  for (let r = 0; r < crossword.rows; r++) {
    for (let c = 0; c < crossword.cols; c++) {
      const cellData = crossword.grid[r][c];
      const div = document.createElement('div');
      div.classList.add('cell');
      div.dataset.row = r;
      div.dataset.col = c;

      if (cellData.blocked) {
      } else {
        div.classList.add('open');
        div.dataset.acrossRef = cellData.acrossRef ?? '';
        div.dataset.downRef   = cellData.downRef   ?? '';

        if (cellData.number) {
          const numEl = document.createElement('span');
          numEl.className   = 'cell-number';
          numEl.textContent = cellData.number;
          div.appendChild(numEl);
        }

        const input = document.createElement('input');
        input.type      = 'text';
        input.maxLength = 1;
        input.autocomplete = 'off';
        input.autocorrect  = 'off';
        input.autocapitalize = 'characters';
        input.spellcheck   = false;
        input.dataset.row  = r;
        input.dataset.col  = c;

        input.addEventListener('keydown', handleKeydown);
        input.addEventListener('input',   handleInput);
        input.addEventListener('focus',   handleFocus);
        input.addEventListener('click',   handleCellClick);

        div.appendChild(input);
      }

      board.appendChild(div);
    }
  }

  document.getElementById('game-area').classList.remove('hidden');
  document.getElementById('score-bar').classList.remove('hidden');
}

function renderClues() {
  renderClueList('clues-across', crossword.clues.across, 'across');
  renderClueList('clues-down',   crossword.clues.down,   'down');
}

function renderClueList(elId, clues, dir) {
  const ul = document.getElementById(elId);
  ul.innerHTML = '';
  clues.forEach(({ number, clue, length }) => {
    const li = document.createElement('li');
    li.className = 'clue-item';
    li.dataset.number = number;
    li.dataset.dir    = dir;

    li.innerHTML = `
      <span class="clue-num">${number}</span>
      <span class="clue-text">${clue}</span>
      <span class="clue-len">(${length})</span>
    `;

    li.addEventListener('click', () => activateWord(number, dir, true));
    ul.appendChild(li);
  });
}

function activateWord(number, direction, focusFirst = false) {
  currentWord = { number, direction };
  updateHighlights(null, null);
  updateActiveClueBar();

  if (focusFirst) {
    const cells = getWordCells(number, direction);
    const target = cells.find(({ r, c }) => {
      const inp = getInput(r, c);
      return inp && !inp.value;
    }) || cells[0];

    if (target) {
      const inp = getInput(target.r, target.c);
      if (inp) {
        inp.focus();
        updateHighlights(target.r, target.c);
      }
    }
  }
}

function handleFocus(e) {
  const r = parseInt(e.target.dataset.row);
  const c = parseInt(e.target.dataset.col);
  const cell = crossword.grid[r][c];

  const hasAcross = !!cell.acrossRef;
  const hasDown   = !!cell.downRef;

  if (hasAcross && hasDown) {
    if (currentWord?.direction === 'across' && currentWord.number === cell.acrossRef) {
    } else if (currentWord?.direction === 'down' && currentWord.number === cell.downRef) {
    } else {
      currentWord = { number: cell.acrossRef, direction: 'across' };
    }
  } else if (hasAcross) {
    currentWord = { number: cell.acrossRef, direction: 'across' };
  } else if (hasDown) {
    currentWord = { number: cell.downRef, direction: 'down' };
  } else {
    currentWord = null;
  }

  updateHighlights(r, c);
  updateActiveClueBar();
}

function handleCellClick(e) {
  const r = parseInt(e.target.dataset.row);
  const c = parseInt(e.target.dataset.col);
  const cell = crossword.grid[r][c];

  if (document.activeElement === e.target && cell.acrossRef && cell.downRef) {
    const next = currentWord?.direction === 'across' ? 'down' : 'across';
    const num  = next === 'across' ? cell.acrossRef : cell.downRef;
    currentWord = { number: num, direction: next };
    updateHighlights(r, c);
    updateActiveClueBar();
  }
}

function handleKeydown(e) {
  const r = parseInt(e.target.dataset.row);
  const c = parseInt(e.target.dataset.col);

  switch (e.key) {
    case 'Backspace':
      if (e.target.value) {
        e.target.value = '';
        removeCellState(r, c, ['correct', 'incorrect', 'pop']);
      } else {
        e.preventDefault();
        movePrev(r, c);
      }
      break;
    case 'Delete':
      e.target.value = '';
      removeCellState(r, c, ['correct', 'incorrect', 'pop']);
      break;
    case 'Tab':
      e.preventDefault();
      cycleWord(e.shiftKey ? -1 : 1);
      break;
    case 'ArrowRight': e.preventDefault(); navigateDirect(r, c,  0, +1); break;
    case 'ArrowLeft':  e.preventDefault(); navigateDirect(r, c,  0, -1); break;
    case 'ArrowDown':  e.preventDefault(); navigateDirect(r, c, +1,  0); break;
    case 'ArrowUp':    e.preventDefault(); navigateDirect(r, c, -1,  0); break;
    case 'Enter':
      e.preventDefault();
      if (currentWord) {
        const answer = getWordAnswer(currentWord.number, currentWord.direction);
        if (answer.length > 0) validateWord(currentWord.number, currentWord.direction, answer);
      }
      break;
  }
}

function handleInput(e) {
  const raw   = e.target.value;
  const clean = raw.replace(/[^a-zA-ZáéíóúüñÁÉÍÓÚÜÑ]/g, '').toUpperCase();
  e.target.value = clean ? clean[clean.length - 1] : '';

  const r = parseInt(e.target.dataset.row);
  const c = parseInt(e.target.dataset.col);

  // La letra cambiada pertenece a la palabra horizontal y a la vertical que cruzan la celda:
  // las dos dejan de estar validadas.
  const cell = crossword.grid[r][c];
  [['across', cell.acrossRef], ['down', cell.downRef]].forEach(([direction, number]) => {
    if (!number) return;
    getWordCells(number, direction).forEach(({ r: wr, c: wc }) => {
      removeCellState(wr, wc, ['correct', 'incorrect']);
    });
    const key = wordKey(number, direction);
    if (validated[key] !== undefined) {
      delete validated[key];
      updateClueItem(number, direction, null);
    }
  });
  updateScoreBar();

  if (e.target.value) moveNext(r, c);
  checkWordComplete();
}

function moveNext(r, c) {
  if (!currentWord) return;
  const { direction, number } = currentWord;
  const nr = direction === 'down'   ? r + 1 : r;
  const nc = direction === 'across' ? c + 1 : c;
  if (!isValidCell(nr, nc)) return;
  const next = crossword.grid[nr][nc];
  if (!next || next.blocked) return;
  const ref = direction === 'across' ? next.acrossRef : next.downRef;
  if (ref !== number) return;
  const inp = getInput(nr, nc);
  if (inp) { inp.focus(); updateHighlights(nr, nc); }
}

function movePrev(r, c) {
  if (!currentWord) return;
  const { direction, number } = currentWord;
  const pr = direction === 'down'   ? r - 1 : r;
  const pc = direction === 'across' ? c - 1 : c;
  if (!isValidCell(pr, pc)) return;
  const prev = crossword.grid[pr][pc];
  if (!prev || prev.blocked) return;
  const ref = direction === 'across' ? prev.acrossRef : prev.downRef;
  if (ref !== number) return;
  const inp = getInput(pr, pc);
  if (inp) { inp.focus(); updateHighlights(pr, pc); }
}

function navigateDirect(r, c, dr, dc) {
  const nr = r + dr;
  const nc = c + dc;
  if (!isValidCell(nr, nc)) return;
  const cell = crossword.grid[nr][nc];
  if (!cell || cell.blocked) return;
  const inp = getInput(nr, nc);
  if (!inp) return;
  if (dc !== 0 && cell.acrossRef) currentWord = { number: cell.acrossRef, direction: 'across' };
  if (dr !== 0 && cell.downRef)   currentWord = { number: cell.downRef,   direction: 'down' };
  inp.focus();
  updateHighlights(nr, nc);
  updateActiveClueBar();
}

function cycleWord(step) {
  const allClues = [
    ...crossword.clues.across.map(cl => ({ ...cl, dir: 'across' })),
    ...crossword.clues.down.map(cl   => ({ ...cl, dir: 'down'   })),
  ];
  if (!allClues.length) return;
  let idx = allClues.findIndex(cl =>
    cl.number === currentWord?.number && cl.dir === currentWord?.direction
  );
  idx = (idx + step + allClues.length) % allClues.length;
  const next = allClues[idx];
  activateWord(next.number, next.dir, true);
}

function checkWordComplete() {
  if (!currentWord) return;
  const { number, direction } = currentWord;
  const clue = getClue(number, direction);
  if (!clue) return;

  const answer = getWordAnswer(number, direction);
  // Las celdas vacías no aportan letras, así que la palabra está completa cuando su largo coincide.
  if (answer.length === clue.length) {
    validateWord(number, direction, answer);
  }
}

async function validateWord(number, direction, answer) {
  const key = wordKey(number, direction);
  if (validated[key] !== undefined) return; // Ya validada

  try {
    const res = await fetch('/api/crossword/validate', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ id: crossword.id, word: answer, direction, number }),
    });
    const data = await res.json();

    validated[key] = data.correct;
    applyWordState(number, direction, data.correct);
    updateClueItem(number, direction, data.correct);

    if (data.correct) {
      showFeedback(`✓ ¡Correcto! — ${getClue(number, direction)?.clue || ''}`, 'ok', 2500);
    } else {
      showFeedback(`✗ Incorrecto, intenta de nuevo (${data.length} letras)`, 'err', 2500);
    }

    updateScoreBar();
  } catch (err) {
    console.error('Error validando:', err);
  }
}

function updateHighlights(focusRow, focusCol) {
  document.querySelectorAll('.cell.highlighted, .cell.cursor').forEach(el => {
    el.classList.remove('highlighted', 'cursor');
  });

  if (!currentWord) return;
  const { number, direction } = currentWord;

  getWordCells(number, direction).forEach(({ r, c }) => {
    const el = getCellEl(r, c);
    if (!el) return;

    const key = wordKey(number, direction);
    if (validated[key] !== undefined) return;

    if (r === focusRow && c === focusCol) {
      el.classList.add('cursor');
    } else {
      el.classList.add('highlighted');
    }
  });

  document.querySelectorAll('.clue-item.active').forEach(el => el.classList.remove('active'));
  const clueEl = document.querySelector(
    `.clue-item[data-number="${number}"][data-dir="${direction}"]`
  );
  if (clueEl) {
    clueEl.classList.add('active');
    clueEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

function applyWordState(number, direction, correct) {
  const cls = correct ? 'correct' : 'incorrect';
  getWordCells(number, direction).forEach(({ r, c }) => {
    const el = getCellEl(r, c);
    if (!el) return;
    el.classList.remove('highlighted', 'cursor', 'correct', 'incorrect', 'pop');
    el.classList.add(cls);
    if (correct) setTimeout(() => el.classList.add('pop'), 0);
  });
}

function removeCellState(r, c, states) {
  const el = getCellEl(r, c);
  if (el) el.classList.remove(...states);
}

function updateClueItem(number, direction, correct) {
  const el = document.querySelector(
    `.clue-item[data-number="${number}"][data-dir="${direction}"]`
  );
  if (!el) return;
  el.classList.remove('done-ok', 'done-err');
  if (correct === true)  el.classList.add('done-ok');
  if (correct === false) el.classList.add('done-err');
}

function updateScoreBar() {
  const total = crossword.clues.across.length + crossword.clues.down.length;
  const done  = Object.values(validated).filter(Boolean).length;
  const pct   = total ? (done / total) * 100 : 0;

  document.getElementById('progress-fill').style.width = `${pct}%`;
  document.getElementById('score-text').textContent    = `${done} / ${total} palabras correctas`;
}

function updateActiveClueBar() {
  const numEl  = document.getElementById('active-clue-num');
  const textEl = document.getElementById('active-clue-text');
  if (!currentWord) {
    numEl.textContent  = '';
    textEl.textContent = 'Haz clic en una pista o celda para comenzar.';
    return;
  }
  const { number, direction } = currentWord;
  const cl = getClue(number, direction);
  numEl.textContent  = cl ? `${number}${direction === 'across' ? '→' : '↓'}` : '';
  textEl.textContent = cl ? cl.clue : '';
}

let feedbackTimer = null;
function showFeedback(msg, type, duration = 2500) {
  const el = document.getElementById('feedback');
  el.textContent = msg;
  el.className   = `feedback ${type}`;
  el.classList.remove('hidden');
  clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(() => el.classList.add('hidden'), duration);
}

function showLoading(on) {
  document.getElementById('loading').classList.toggle('hidden', !on);
  document.getElementById('game-area').classList.toggle('hidden', on);
  document.getElementById('score-bar').classList.toggle('hidden', on);
}

function wordKey(number, direction) { return `${number}-${direction}`; }

function isValidCell(r, c) {
  return r >= 0 && r < crossword.rows && c >= 0 && c < crossword.cols;
}

function getCellEl(r, c) {
  return document.querySelector(`.cell[data-row="${r}"][data-col="${c}"]`);
}

function getInput(r, c) {
  const el = getCellEl(r, c);
  return el ? el.querySelector('input') : null;
}

function getWordCells(number, direction) {
  const cells = [];
  for (let r = 0; r < crossword.rows; r++) {
    for (let c = 0; c < crossword.cols; c++) {
      const cell = crossword.grid[r][c];
      if (!cell || cell.blocked) continue;
      const ref = direction === 'across' ? cell.acrossRef : cell.downRef;
      if (ref === number) cells.push({ r, c });
    }
  }
  cells.sort((a, b) => direction === 'across' ? a.c - b.c : a.r - b.r);
  return cells;
}

function getWordAnswer(number, direction) {
  return getWordCells(number, direction)
    .map(({ r, c }) => getInput(r, c)?.value?.toUpperCase() || '')
    .join('');
}

function getClue(number, direction) {
  const list = direction === 'across' ? crossword.clues.across : crossword.clues.down;
  return list.find(cl => cl.number === number) || null;
}