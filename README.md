# Express Crossword

Crossword web game. An Express server generates the puzzle and validates the answers, and the page is plain HTML, CSS and JavaScript.

Workshop 3 of Computación en Internet I, Universidad Icesi, 2026-1. Individual work by Juan José Gordillo.

## Run

Requires Node.js 18 or newer.

```bash
npm install
npm start      # or: npm run dev, which restarts on file changes
```

Open http://localhost:3000. The `PORT` variable changes the port.

## Test

```bash
npm test
```

The tests use the built-in `node:test` runner. They check the placement rules (no word laid over a parallel word), that every generated word reads correctly from the grid and has a number, that the answers never leave the server, that two games played at the same time stay independent, and that invalid requests get a 400 or 404.

## How it works

The server shuffles the word pool, places the first word across the middle of the grid and then tries to cross each following word with a word already placed. A word can be placed only if every letter it shares with the grid matches, it does not touch another word side by side and it does not run along a parallel word. The grid is then trimmed, cells are numbered as in a printed crossword and only the structure and the clues are sent to the browser; the answers stay on the server.

Each generated puzzle gets an `id`. The server keeps the last 200 puzzles in memory, so several players can play at the same time. Answers are compared without accents or spaces, so `función` counts as `FUNCION`.

## API

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/crossword/generate` | Generates a puzzle. Body: `{ "wordCount": 5-20, "size": 15-25 }`. Returns its `id` |
| GET | `/api/crossword?id=<id>` | Returns the grid and the clues of that puzzle, without the answers |
| POST | `/api/crossword/validate` | Checks one word. Body: `{ "id", "word", "direction": "across" or "down", "number" }`. Returns `{ "correct", "length" }` |

Without `id`, the last generated puzzle is used.
