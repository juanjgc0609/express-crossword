const express = require('express');
const path    = require('path');

const crosswordRoutes = require('./routes/crossword');

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/crossword', crosswordRoutes);

app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`\n  ✦ Crossword server running → http://localhost:${PORT}\n`);
  });
}

module.exports = app;