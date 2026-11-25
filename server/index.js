import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

import authRouter from './routes/auth.js';
import decksRouter from './routes/decks.js';
import termsRouter from './routes/terms.js';
import importExportRouter from './routes/importExport.js';
import progressRouter from './routes/progress.js';
import gamesRouter from './routes/games.js';
import statsRouter from './routes/stats.js';
import groupsRouter from './routes/groups.js';
import { authRequired } from './middleware/auth.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use('/uploads', express.static(join(__dirname, 'uploads')));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'linguflow-api' });
});

app.use('/api/auth', authRouter);

app.use('/api', authRequired);
app.use('/api/decks', decksRouter);
app.use('/api', termsRouter);
app.use('/api', importExportRouter);
app.use('/api', progressRouter);
app.use('/api', gamesRouter);
app.use('/api', statsRouter);
app.use('/api', groupsRouter);

const distPath = join(__dirname, '..', 'dist');
if (existsSync(distPath)) {
  app.use(express.static(distPath));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
    return res.sendFile(join(distPath, 'index.html'));
  });
}

app.use((req, res) => {
  res.status(404).json({ error: 'Маршрут не найден' });
});

app.use((error, _req, res, _next) => {
  console.error('API error:', error);
  if (res.headersSent) return;
  res.status(error.status || 500).json({
    error: error.message || 'Внутренняя ошибка сервера',
  });
});

app.listen(PORT, () => {
  console.log(`LinguFlow API запущен на http://localhost:${PORT}`);
});
