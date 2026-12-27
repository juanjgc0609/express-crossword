const test = require('node:test');
const assert = require('node:assert/strict');

const app = require('../server');
const { generateCrossword, canPlace } = require('../routes/crossword');

function emptyGrid(size) {
  return Array.from({ length: size }, () => Array(size).fill(null));
}

async function withServer(fn) {
  const server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}/api/crossword`;
  try {
    await fn(base);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

async function post(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

test('canPlace rejects a word laid over a parallel word', () => {
  const grid = emptyGrid(10);
  'RED'.split('').forEach((ch, i) => { grid[5][3 + i] = ch; });
  assert.equal(canPlace(grid, 'XRED', 5, 2, 'across', 10), false);
  assert.equal(canPlace(grid, 'RED', 5, 3, 'across', 10), false);
});

test('canPlace accepts a perpendicular crossing', () => {
  const grid = emptyGrid(10);
  'RED'.split('').forEach((ch, i) => { grid[5][3 + i] = ch; });
  assert.equal(canPlace(grid, 'DATO', 5, 5, 'down', 10), true);
});

test('every generated word reads correctly from the grid and is numbered', () => {
  for (let run = 0; run < 200; run++) {
    const puzzle = generateCrossword(12, 21);
    const letters = new Map();
    for (const w of puzzle.numberedWords) {
      assert.ok(Number.isInteger(w.number));
      for (let i = 0; i < w.word.length; i++) {
        const r = w.direction === 'down' ? w.row + i : w.row;
        const c = w.direction === 'across' ? w.col + i : w.col;
        const cell = puzzle.gridStructure[r][c];
        assert.equal(cell.blocked, false);
        assert.equal(w.direction === 'across' ? cell.acrossRef : cell.downRef, w.number);
        const key = `${r},${c}`;
        if (letters.has(key)) assert.equal(letters.get(key), w.word[i]);
        letters.set(key, w.word[i]);
      }
    }
    const open = puzzle.gridStructure.flat().filter(cell => !cell.blocked).length;
    assert.equal(open, letters.size, 'no open cell outside a word');
    const total = puzzle.clues.across.length + puzzle.clues.down.length;
    assert.equal(total, puzzle.numberedWords.length);
  }
});

test('the puzzle never exposes its answers', async () => {
  await withServer(async base => {
    const { body } = await post(`${base}/generate`, { wordCount: 10 });
    const res = await fetch(`${base}?id=${body.id}`);
    const text = await res.text();
    for (const w of generateCrossword(5, 21).numberedWords) {
      assert.ok(!text.includes(`"${w.word}"`));
    }
    assert.ok(!text.includes('"word"'));
  });
});

test('two games stay independent and answers validate by id', async () => {
  await withServer(async base => {
    const first = await post(`${base}/generate`, { wordCount: 8 });
    const second = await post(`${base}/generate`, { wordCount: 8 });
    assert.equal(first.status, 200);
    assert.notEqual(first.body.id, second.body.id);

    const puzzle = await (await fetch(`${base}?id=${first.body.id}`)).json();
    assert.equal(puzzle.id, first.body.id);
    const clue = puzzle.clues.across[0];

    const wrong = await post(`${base}/validate`, {
      id: first.body.id, word: 'x'.repeat(clue.length), direction: 'across', number: clue.number,
    });
    assert.equal(wrong.status, 200);
    assert.equal(wrong.body.correct, false);
    assert.equal(wrong.body.length, clue.length);
  });
});

test('answers with accents are accepted', async () => {
  await withServer(async base => {
    const { body } = await post(`${base}/generate`, { wordCount: 20 });
    const { lookupAnswer } = require('../routes/crossword');
    const target = lookupAnswer(body.id).find(w => /[AEIOU]/.test(w.word));
    const accented = target.word.replace(/[AEIOU]/, ch => ({ A: 'á', E: 'é', I: 'í', O: 'ó', U: 'ú' })[ch]);
    const res = await post(`${base}/validate`, {
      id: body.id, word: accented, direction: target.direction, number: target.number,
    });
    assert.equal(res.body.correct, true);
  });
});

test('invalid requests get 400 or 404 instead of a crash', async () => {
  await withServer(async base => {
    const { body } = await post(`${base}/generate`, {});
    assert.equal((await post(`${base}/validate`, { id: body.id, word: 42, direction: 'across', number: 1 })).status, 400);
    assert.equal((await post(`${base}/validate`, { id: body.id, word: 'A', direction: 'diagonal', number: 1 })).status, 400);
    assert.equal((await post(`${base}/validate`, { id: 'missing', word: 'A', direction: 'across', number: 1 })).status, 404);
    assert.equal((await fetch(`${base}?id=missing`)).status, 404);
  });
});
