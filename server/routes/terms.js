import { Router } from 'express';
import multer from 'multer';
import { existsSync, mkdirSync, unlinkSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { randomBytes } from 'crypto';
import { query } from '../db/pool.js';
import { getDeckWithAccess } from '../services/access.js';
import { buildTermData, glossaryStats, insertTerm } from '../services/terms.js';
import { lookupGlossary, stressVariants } from '../services/stress.js';

const router = Router();
const __dirname = dirname(fileURLToPath(import.meta.url));
const uploadsDir = join(__dirname, '..', 'uploads');
if (!existsSync(uploadsDir)) mkdirSync(uploadsDir, { recursive: true });

const audioUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadsDir),
    filename: (_req, file, cb) => {
      const ext = (file.originalname.split('.').pop() || 'mp3').toLowerCase();
      cb(null, `term-${Date.now()}-${randomBytes(4).toString('hex')}.${ext}`);
    },
  }),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (/^audio\//.test(file.mimetype) || /\.(mp3|ogg|wav|m4a|webm)$/i.test(file.originalname)) {
      return cb(null, true);
    }
    return cb(new Error('Допустимы только аудиофайлы'));
  },
});

function withProgress(row) {
  const { ease_factor, interval_days, repetitions, last_reviewed, next_review, ...term } =
    row;
  return {
    ...term,
    tags: term.tags || [],
    progress:
      repetitions === null || repetitions === undefined
        ? null
        : {
            ease_factor,
            interval_days,
            repetitions,
            last_reviewed,
            next_review,
          },
  };
}

router.get('/glossary/meta', (_req, res) => {
  return res.json(glossaryStats());
});

router.get('/decks/:deckId/terms', async (req, res, next) => {
  try {
    const { deck, allowed } = await getDeckWithAccess(req.params.deckId, req.user.id, req.user.role);
    if (!deck || !allowed) return res.status(404).json({ error: 'Словарь не найден' });

    const result = await query(
      `SELECT t.*,
              p.ease_factor, p.interval_days, p.repetitions,
              p.last_reviewed, p.next_review
       FROM terms t
       LEFT JOIN progress p ON p.term_id = t.id AND p.user_id = $2
       WHERE t.deck_id = $1
       ORDER BY t.ru ASC`,
      [req.params.deckId, req.user.id],
    );
    return res.json(result.rows.map(withProgress));
  } catch (error) {
    return next(error);
  }
});

router.post('/decks/:deckId/terms', async (req, res, next) => {
  try {
    const { deck, owner } = await getDeckWithAccess(req.params.deckId, req.user.id, req.user.role);
    if (!deck) return res.status(404).json({ error: 'Словарь не найден' });
    if (!owner) return res.status(403).json({ error: 'Добавлять термины может владелец словаря' });

    if (!String(req.body.ru || '').trim()) {
      return res.status(400).json({ error: 'Русский термин обязателен' });
    }

    const term = await insertTerm({ query }, req.params.deckId, req.body);
    if (!term) {
      return res.status(409).json({ error: 'Такой термин уже есть в словаре' });
    }
    return res.status(201).json({ ...term, tags: term.tags || [], progress: null });
  } catch (error) {
    return next(error);
  }
});

router.patch('/terms/:termId', async (req, res, next) => {
  try {
    const found = await query(
      `SELECT t.*, d.owner_id
       FROM terms t JOIN decks d ON d.id = t.deck_id
       WHERE t.id = $1`,
      [req.params.termId],
    );
    const term = found.rows[0];
    if (!term) return res.status(404).json({ error: 'Термин не найден' });
    if (Number(term.owner_id) !== Number(req.user.id)) {
      return res.status(403).json({ error: 'Можно менять только свои термины' });
    }

    const body = req.body || {};
    const ruChanged =
      body.ru !== undefined && String(body.ru).trim() !== String(term.ru || '').trim();
    const zhChanged =
      body.zh !== undefined && String(body.zh).trim() !== String(term.zh || '').trim();

    const merged = {
      ru: body.ru !== undefined ? body.ru : term.ru,
      pos: body.pos !== undefined ? body.pos : ruChanged ? undefined : term.pos,
      gender: body.gender !== undefined ? body.gender : ruChanged ? undefined : term.gender,
      indeclinable:
        body.indeclinable !== undefined
          ? body.indeclinable
          : ruChanged
            ? undefined
            : term.indeclinable,
      plurale_tantum:
        body.plurale_tantum !== undefined
          ? body.plurale_tantum
          : ruChanged
            ? undefined
            : term.plurale_tantum,
      // Если меняется русский термин, производные поля пересчитываются
      // из глоссария/морфологии, а не остаются от старого слова.
      en: body.en !== undefined ? body.en : ruChanged ? undefined : term.en,
      zh: body.zh !== undefined ? body.zh : ruChanged ? undefined : term.zh,
      pinyin:
        body.pinyin !== undefined
          ? body.pinyin
          : ruChanged || zhChanged
            ? undefined
            : term.pinyin,
      stress: body.stress !== undefined ? body.stress : ruChanged ? undefined : term.stress,
      aspect: body.aspect !== undefined ? body.aspect : ruChanged ? undefined : term.aspect,
      aspect_pair:
        body.aspect_pair !== undefined
          ? body.aspect_pair
          : ruChanged
            ? undefined
            : term.aspect_pair,
      example_ru:
        body.example_ru !== undefined
          ? body.example_ru
          : ruChanged
            ? undefined
            : term.example_ru || undefined,
      example_zh:
        body.example_zh !== undefined
          ? body.example_zh
          : ruChanged
            ? undefined
            : term.example_zh || undefined,
      tags: body.tags !== undefined ? body.tags : term.tags,
      status: body.status !== undefined ? body.status : term.status,
      source: term.source,
    };
    if (body.case_forms !== undefined) merged.case_forms = body.case_forms;
    if (body.plural !== undefined) merged.plural = body.plural;

    const data = buildTermData(merged);
    const result = await query(
      `UPDATE terms SET
         ru = $2, en = $3, pos = $4, gender = $5, indeclinable = $6,
         plurale_tantum = $7, zh = $8, pinyin = $9, stress = $10,
         case_forms = $11, plural = $12, aspect = $13, aspect_pair = $14,
         example_ru = $15, example_zh = $16, tags = $17, status = $18,
         updated_at = now()
       WHERE id = $1
       RETURNING *`,
      [
        req.params.termId,
        data.ru,
        data.en,
        data.pos,
        data.gender,
        data.indeclinable,
        data.plurale_tantum,
        data.zh,
        data.pinyin,
        data.stress,
        data.case_forms,
        data.plural,
        data.aspect,
        data.aspect_pair,
        data.example_ru,
        data.example_zh,
        data.tags,
        data.status,
      ],
    );
    return res.json({ ...result.rows[0], progress: null });
  } catch (error) {
    return next(error);
  }
});

router.delete('/terms/:termId', async (req, res, next) => {
  try {
    const found = await query(
      `SELECT t.id, d.owner_id
       FROM terms t JOIN decks d ON d.id = t.deck_id
       WHERE t.id = $1`,
      [req.params.termId],
    );
    const term = found.rows[0];
    if (!term) return res.status(404).json({ error: 'Термин не найден' });
    if (Number(term.owner_id) !== Number(req.user.id)) {
      return res.status(403).json({ error: 'Можно удалять только свои термины' });
    }
    await query('DELETE FROM terms WHERE id = $1', [req.params.termId]);
    return res.json({ success: true });
  } catch (error) {
    return next(error);
  }
});

router.post('/terms/:termId/audio', audioUpload.single('audio'), async (req, res, next) => {
  try {
    const found = await query(
      `SELECT t.id, t.audio_url, d.owner_id
       FROM terms t JOIN decks d ON d.id = t.deck_id
       WHERE t.id = $1`,
      [req.params.termId],
    );
    const term = found.rows[0];
    if (!term) return res.status(404).json({ error: 'Термин не найден' });
    if (Number(term.owner_id) !== Number(req.user.id)) {
      return res.status(403).json({ error: 'Нет прав на изменение термина' });
    }
    if (!req.file) return res.status(400).json({ error: 'Загрузите аудиофайл' });

    if (term.audio_url?.startsWith('/uploads/')) {
      const oldPath = join(uploadsDir, term.audio_url.replace('/uploads/', ''));
      try {
        if (existsSync(oldPath)) unlinkSync(oldPath);
      } catch {
        // старый файл мог быть уже удалён
      }
    }

    const audioUrl = `/uploads/${req.file.filename}`;
    const updated = await query(
      'UPDATE terms SET audio_url = $2, updated_at = now() WHERE id = $1 RETURNING *',
      [req.params.termId, audioUrl],
    );
    return res.json(updated.rows[0]);
  } catch (error) {
    return next(error);
  }
});

router.delete('/terms/:termId/audio', async (req, res, next) => {
  try {
    const found = await query(
      `SELECT t.id, t.audio_url, d.owner_id
       FROM terms t JOIN decks d ON d.id = t.deck_id
       WHERE t.id = $1`,
      [req.params.termId],
    );
    const term = found.rows[0];
    if (!term) return res.status(404).json({ error: 'Термин не найден' });
    if (Number(term.owner_id) !== Number(req.user.id)) {
      return res.status(403).json({ error: 'Нет прав на изменение термина' });
    }
    if (term.audio_url?.startsWith('/uploads/')) {
      const oldPath = join(uploadsDir, term.audio_url.replace('/uploads/', ''));
      try {
        if (existsSync(oldPath)) unlinkSync(oldPath);
      } catch {
        // файл уже удалён
      }
    }
    await query('UPDATE terms SET audio_url = NULL, updated_at = now() WHERE id = $1', [
      req.params.termId,
    ]);
    return res.json({ success: true });
  } catch (error) {
    return next(error);
  }
});

router.post('/terms/autofill', async (req, res, next) => {
  try {
    const ru = String(req.body.ru || '').trim();
    if (!ru) return res.status(400).json({ error: 'Введите русский термин' });

    const data = buildTermData({
      ru,
      en: req.body.en,
      zh: req.body.zh,
      pinyin: req.body.pinyin,
      stress: req.body.stress,
      pos: req.body.pos,
      gender: req.body.gender,
      indeclinable: req.body.indeclinable,
      plurale_tantum: req.body.plurale_tantum,
      aspect: req.body.aspect,
      aspect_pair: req.body.aspect_pair,
      example_ru: req.body.example_ru,
      example_zh: req.body.example_zh,
      tags: req.body.tags,
      status: req.body.status,
    });
    const entry = lookupGlossary(ru);
    const filledFields = [
      ['en', data.en],
      ['zh', data.zh],
      ['pinyin', data.pinyin],
      ['stress', data.stress],
      ['pos', data.pos],
      ['gender', data.gender],
      ['case_forms', data.case_forms],
      ['aspect', data.aspect],
      ['aspect_pair', data.aspect_pair],
      ['example_ru', data.example_ru],
      ['example_zh', data.example_zh],
    ]
      .filter(([, value]) => value !== null && value !== undefined && value !== '')
      .map(([field]) => field);

    return res.json({
      term: data,
      glossaryMatch: Boolean(entry),
      filledFields,
      missingFields: [
        ['zh', data.zh],
        ['en', data.en],
        ['example_zh', data.example_zh],
      ]
        .filter(([, value]) => !value)
        .map(([field]) => field),
      stressVariants: stressVariants(data.stress),
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
