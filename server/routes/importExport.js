import { Router } from 'express';
import multer from 'multer';
import { pool, query } from '../db/pool.js';
import { getDeckWithAccess } from '../services/access.js';
import { buildTermData, insertTerm } from '../services/terms.js';
import {
  parseFile,
  buildCsv,
  buildXlsx,
  buildTemplateCsv,
  buildTemplateXlsx,
} from '../services/importExport.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

async function requireOwner(req, res) {
  const { deck, owner } = await getDeckWithAccess(req.params.deckId, req.user.id, req.user.role);
  if (!deck) {
    res.status(404).json({ error: 'Словарь не найден' });
    return null;
  }
  if (!owner) {
    res.status(403).json({ error: 'Импорт доступен только владельцу словаря' });
    return null;
  }
  return deck;
}

router.post(
  '/decks/:deckId/import/preview',
  upload.single('file'),
  async (req, res, next) => {
    try {
      const deck = await requireOwner(req, res);
      if (!deck) return;

      if (!req.file) return res.status(400).json({ error: 'Загрузите CSV или Excel-файл' });

      let parsed;
      try {
        parsed = await parseFile(req.file.buffer, req.file.originalname);
      } catch (error) {
        return res.status(400).json({ error: `Не удалось прочитать файл: ${error.message}` });
      }

      const existing = await query('SELECT ru FROM terms WHERE deck_id = $1', [
        req.params.deckId,
      ]);
      const existingSet = new Set(existing.rows.map((row) => row.ru.toLowerCase()));
      const seen = new Set();

      const rows = parsed.map(({ rowNumber, input }) => {
        try {
          const term = buildTermData({ ...input, source: 'import' });
          const key = term.ru.toLowerCase();
          const duplicate = existingSet.has(key) || seen.has(key);
          seen.add(key);
          return { rowNumber, input, term, duplicate, error: null };
        } catch (error) {
          return { rowNumber, input, term: null, duplicate: false, error: error.message };
        }
      });

      return res.json({
        rows,
        validCount: rows.filter((row) => !row.error && !row.duplicate).length,
        duplicateCount: rows.filter((row) => row.duplicate).length,
        errorCount: rows.filter((row) => row.error).length,
      });
    } catch (error) {
      return next(error);
    }
  },
);

router.post('/decks/:deckId/import', async (req, res, next) => {
  const client = await pool.connect();
  try {
    const deck = await requireOwner(req, res);
    if (!deck) return;

    const rows = Array.isArray(req.body.rows) ? req.body.rows : [];
    if (rows.length === 0) return res.status(400).json({ error: 'Нет строк для импорта' });

    await client.query('BEGIN');
    let imported = 0;
    let skipped = 0;
    for (const row of rows) {
      const input = row.input || row;
      try {
        const term = await insertTerm(client, req.params.deckId, {
          ...input,
          source: 'import',
        });
        if (term) imported += 1;
        else skipped += 1;
      } catch {
        skipped += 1;
      }
    }
    await client.query('COMMIT');
    return res.json({ imported, skipped });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    return next(error);
  } finally {
    client.release();
  }
});

router.get('/decks/:deckId/import/template', async (req, res, next) => {
  try {
    const deck = await requireOwner(req, res);
    if (!deck) return;
    const format = req.query.format === 'xlsx' ? 'xlsx' : 'csv';
    if (format === 'xlsx') {
      const buffer = await buildTemplateXlsx();
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader('Content-Disposition', 'attachment; filename="linguflow-template.xlsx"');
      return res.send(Buffer.from(buffer));
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="linguflow-template.csv"');
    return res.send(buildTemplateCsv());
  } catch (error) {
    return next(error);
  }
});

router.get('/decks/:deckId/export', async (req, res, next) => {
  try {
    const { deck, allowed } = await getDeckWithAccess(req.params.deckId, req.user.id, req.user.role);
    if (!deck || !allowed) return res.status(404).json({ error: 'Словарь не найден' });

    const termsResult = await query(
      'SELECT * FROM terms WHERE deck_id = $1 ORDER BY ru',
      [req.params.deckId],
    );
    const format = req.query.format === 'xlsx' ? 'xlsx' : 'csv';
    const safeName = `linguflow-deck-${deck.id}`;

    if (format === 'xlsx') {
      const buffer = await buildXlsx(termsResult.rows);
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}.xlsx"`);
      return res.send(Buffer.from(buffer));
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}.csv"`);
    return res.send(buildCsv(termsResult.rows));
  } catch (error) {
    return next(error);
  }
});

export default router;
