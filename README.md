# Express Crossword

Crossword web game. An Express server generates the puzzle and validates the answers, and the page is plain HTML, CSS and JavaScript.

Workshop 3 of Computación en Internet I, Universidad Icesi, 2026-1. Individual work by Juan José Gordillo.

## Run

Requires Node.js.

```bash
npm install
npm start
```

Open http://localhost:3000. The `PORT` variable changes the port.

## API

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/crossword/generate` | Generates a puzzle |
| GET | `/api/crossword` | Returns the current puzzle; one must be generated first |
| POST | `/api/crossword/validate` | Checks the answers |
