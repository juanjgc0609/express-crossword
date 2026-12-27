const crypto  = require('crypto');
const express = require('express');
const router  = express.Router();

const WORD_POOL = [
  { word: 'JAVASCRIPT', clue: 'Lenguaje de programación del navegador web' },
  { word: 'EXPRESS',    clue: 'Framework minimalista para Node.js' },
  { word: 'SERVIDOR',   clue: 'Equipo que atiende peticiones en la red' },
  { word: 'ENDPOINT',   clue: 'URL específica expuesta por una API' },
  { word: 'FETCH',      clue: 'Función del navegador para llamadas HTTP' },
  { word: 'PROMESA',    clue: 'Objeto JS que representa un valor futuro' },
  { word: 'ARREGLO',    clue: 'Lista ordenada de elementos en programación' },
  { word: 'OBJETO',     clue: 'Estructura de datos con propiedades y métodos' },
  { word: 'PUERTO',     clue: 'Número que identifica un servicio de red' },
  { word: 'VARIABLE',   clue: 'Contenedor con nombre para almacenar un valor' },
  { word: 'FUNCION',    clue: 'Bloque de código reutilizable con nombre propio' },
  { word: 'CLASE',      clue: 'Plantilla para crear objetos en POO' },
  { word: 'MODULO',     clue: 'Unidad de código independiente y reutilizable' },
  { word: 'METODO',     clue: 'Función asociada a un objeto o clase' },
  { word: 'ERROR',      clue: 'Fallo o excepción en la ejecución del programa' },
  { word: 'NODO',       clue: 'Entorno de ejecución de JavaScript en servidor' },
  { word: 'API',        clue: 'Interfaz de programación de aplicaciones' },
  { word: 'JSON',       clue: 'Formato ligero de intercambio de datos' },
  { word: 'RED',        clue: 'Conjunto de dispositivos interconectados' },
  { word: 'DOM',        clue: 'Modelo de objeto del documento HTML' },
  { word: 'EVENTO',     clue: 'Acción detectada por el navegador o Node.js' },
  { word: 'RUTA',       clue: 'Camino definido para una petición en Express' },
  { word: 'TOKEN',      clue: 'Identificador para autenticación en APIs' },
  { word: 'DATO',       clue: 'Unidad básica de información' },
  { word: 'BUCLE',      clue: 'Estructura de repetición en programación' },
  { word: 'CONSULTA',   clue: 'Petición de información a una base de datos' },
  { word: 'SESION',     clue: 'Período de interacción de un usuario con el servidor' },
  { word: 'CORS',       clue: 'Política de seguridad para recursos entre dominios' },
  { word: 'ESTADO',     clue: 'Conjunto de valores que describen la app en un momento' },
  { word: 'ENTORNO',    clue: 'Contexto de ejecución (development, production)' },
];


function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function createGrid(size) {
  return Array.from({ length: size }, () => Array(size).fill(null));
}

function canPlace(grid, word, row, col, dir, size) {
  const len = word.length;

  if (dir === 'across') {
    if (row < 0 || row >= size || col < 0 || col + len > size) return false;
    if (col > 0 && grid[row][col - 1] !== null) return false;
    if (col + len < size && grid[row][col + len] !== null) return false;

    for (let i = 0; i < len; i++) {
      const cell = grid[row][col + i];
      if (cell !== null) {
        if (cell !== word[i]) return false; // conflicto de letra
        // dos letras seguidas ya ocupadas son otra palabra horizontal: no se puede superponer
        if (i + 1 < len && grid[row][col + i + 1] !== null) return false;
      } else {
        if (row > 0       && grid[row - 1][col + i] !== null) return false;
        if (row < size - 1 && grid[row + 1][col + i] !== null) return false;
      }
    }
  } else {                                    // 'down'
    if (col < 0 || col >= size || row < 0 || row + len > size) return false;
    if (row > 0 && grid[row - 1][col] !== null) return false;
    if (row + len < size && grid[row + len][col] !== null) return false;

    for (let i = 0; i < len; i++) {
      const cell = grid[row + i][col];
      if (cell !== null) {
        if (cell !== word[i]) return false;
        if (i + 1 < len && grid[row + i + 1][col] !== null) return false;
      } else {
        if (col > 0       && grid[row + i][col - 1] !== null) return false;
        if (col < size - 1 && grid[row + i][col + 1] !== null) return false;
      }
    }
  }
  return true;
}

function placeOnGrid(grid, word, row, col, dir) {
  for (let i = 0; i < word.length; i++) {
    if (dir === 'across') grid[row][col + i] = word[i];
    else                  grid[row + i][col] = word[i];
  }
}

 
function trimGrid(grid, size, words) {
  let minR = size, maxR = 0, minC = size, maxC = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c] !== null) {
        if (r < minR) minR = r;  if (r > maxR) maxR = r;
        if (c < minC) minC = c;  if (c > maxC) maxC = c;
      }
    }
  }
  minR = Math.max(0, minR - 1);
  minC = Math.max(0, minC - 1);
  maxR = Math.min(size - 1, maxR + 1);
  maxC = Math.min(size - 1, maxC + 1);

  const rows = maxR - minR + 1;
  const cols = maxC - minC + 1;

  const newGrid  = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => grid[minR + r][minC + c])
  );
  const newWords = words.map(w => ({ ...w, row: w.row - minR, col: w.col - minC }));

  return { grid: newGrid, rows, cols, words: newWords };
}


function generateCrossword(wordCount = 10, gridSize = 21) {
  const shuffled = shuffle(WORD_POOL);
  const pool     = shuffled.slice(0, Math.min(wordCount + 15, shuffled.length));

  const grid   = createGrid(gridSize);
  const placed = [];

  const first = pool[0];
  const r0    = Math.floor(gridSize / 2);
  const c0    = Math.floor((gridSize - first.word.length) / 2);
  placeOnGrid(grid, first.word, r0, c0, 'across');
  placed.push({ ...first, row: r0, col: c0, direction: 'across' });

  for (let i = 1; i < pool.length && placed.length < wordCount; i++) {
    const wordObj = pool[i];
    const word    = wordObj.word;
    let   done    = false;

    const candidates = shuffle(placed);

    outer:
    for (const pw of candidates) {
      const perpDir = pw.direction === 'across' ? 'down' : 'across';

      for (let wi = 0; wi < word.length && !done; wi++) {
        for (let pwi = 0; pwi < pw.word.length && !done; pwi++) {
          if (word[wi] !== pw.word[pwi]) continue;

          let r, c;
          if (perpDir === 'down') {
            r = pw.row - wi;
            c = pw.col + pwi;
          } else {
            r = pw.row + pwi;
            c = pw.col - wi;
          }

          if (canPlace(grid, word, r, c, perpDir, gridSize)) {
            placeOnGrid(grid, word, r, c, perpDir);
            placed.push({ ...wordObj, row: r, col: c, direction: perpDir });
            done = true;
            break outer;
          }
        }
      }
    }
  }

  const { grid: tGrid, rows, cols, words: tWords } = trimGrid(grid, gridSize, placed);

  const cellNumbers = {};
  let   num         = 1;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (tGrid[r][c] === null) continue;
      const startsAcross = (c === 0 || tGrid[r][c - 1] === null) &&
                           (c + 1 < cols && tGrid[r][c + 1] !== null);
      const startsDown   = (r === 0 || tGrid[r - 1][c] === null) &&
                           (r + 1 < rows && tGrid[r + 1][c] !== null);
      if (startsAcross || startsDown) cellNumbers[`${r},${c}`] = num++;
    }
  }

  const numberedWords = tWords
    .map(w => ({ ...w, number: cellNumbers[`${w.row},${w.col}`] || null }))
    .filter(w => w.number !== null);

  const acrossRefs = {};
  const downRefs   = {};
  for (const w of numberedWords) {
    for (let i = 0; i < w.word.length; i++) {
      if (w.direction === 'across') acrossRefs[`${w.row},${w.col + i}`] = w.number;
      else                          downRefs[`${w.row + i},${w.col}`]   = w.number;
    }
  }

  const gridStructure = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => {
      if (tGrid[r][c] === null) return { blocked: true };
      const key = `${r},${c}`;
      return {
        blocked:    false,
        number:     cellNumbers[key] || null,
        acrossRef:  acrossRefs[key]  || null,
        downRef:    downRefs[key]    || null,
      };
    })
  );

  const clues = {
    across: numberedWords
      .filter(w => w.direction === 'across')
      .sort((a, b) => a.number - b.number)
      .map(w => ({ number: w.number, clue: w.clue, length: w.word.length })),
    down: numberedWords
      .filter(w => w.direction === 'down')
      .sort((a, b) => a.number - b.number)
      .map(w => ({ number: w.number, clue: w.clue, length: w.word.length })),
  };

  return { rows, cols, gridStructure, clues, numberedWords };
}

const MAX_STORED_PUZZLES = 200;
const puzzles = new Map();
let latestId = null;

function storePuzzle(puzzle) {
  const id = crypto.randomUUID();
  puzzles.set(id, puzzle);
  latestId = id;
  while (puzzles.size > MAX_STORED_PUZZLES) {
    puzzles.delete(puzzles.keys().next().value);
  }
  return id;
}

// Sin id se usa el último crucigrama generado, como en la versión original de la API.
function findPuzzle(id) {
  const key = id === undefined || id === null || id === '' ? latestId : String(id);
  return key !== null && puzzles.has(key) ? { id: key, puzzle: puzzles.get(key) } : null;
}

function normaliseAnswer(word) {
  return word
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/\s+/g, '');
}


router.post('/generate', (req, res) => {
  try {
    const { size = 21, wordCount = 10 } = req.body || {};
    const safeSize  = Math.max(15, Math.min(25, parseInt(size)      || 21));
    const safeCount = Math.max(5,  Math.min(20, parseInt(wordCount) || 10));

    const puzzle = generateCrossword(safeCount, safeSize);
    const id     = storePuzzle(puzzle);

    const total = puzzle.clues.across.length + puzzle.clues.down.length;
    res.json({
      success: true,
      id,
      message: `Crucigrama generado con ${total} palabras ` +
               `(${puzzle.clues.across.length} horizontales, ${puzzle.clues.down.length} verticales)`,
      dimensions: { rows: puzzle.rows, cols: puzzle.cols },
    });
  } catch (err) {
    console.error('Error generating crossword:', err);
    res.status(500).json({ error: 'Error interno al generar el crucigrama.' });
  }
});


router.get('/', (req, res) => {
  const found = findPuzzle(req.query.id);
  if (!found) {
    return res.status(404).json({ error: 'No hay crucigrama generado con ese id. Llame primero a POST /generate.' });
  }
  const { rows, cols, gridStructure, clues } = found.puzzle;
  res.json({ id: found.id, rows, cols, grid: gridStructure, clues });
});

router.post('/validate', (req, res) => {
  const { id, word, direction, number } = req.body || {};

  const found = findPuzzle(id);
  if (!found) {
    return res.status(404).json({ error: 'No hay crucigrama generado con ese id.' });
  }

  if (typeof word !== 'string' || !word.trim() || !direction || number === undefined) {
    return res.status(400).json({ error: 'Se requieren los campos: word (texto), direction, number.' });
  }
  if (!['across', 'down'].includes(direction)) {
    return res.status(400).json({ error: 'direction debe ser "across" o "down".' });
  }

  const target = found.puzzle.numberedWords.find(
    w => w.number === parseInt(number) && w.direction === direction
  );

  if (!target) {
    return res.status(404).json({ error: `Palabra ${number} (${direction}) no encontrada en el crucigrama.` });
  }

  const correct = target.word === normaliseAnswer(word);

  res.json({ correct, length: target.word.length });
});

// Solo para pruebas: respuestas de un crucigrama guardado.
function lookupAnswer(id) {
  const found = findPuzzle(id);
  return found ? found.puzzle.numberedWords.map(({ word, direction, number }) => ({ word, direction, number })) : [];
}

module.exports = router;
module.exports.generateCrossword = generateCrossword;
module.exports.canPlace = canPlace;
module.exports.lookupAnswer = lookupAnswer;
