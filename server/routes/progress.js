import { Router } from 'express';
import { query } from '../db/pool.js';

const router = Router();

function calculateSM2(easeFactor, intervalDays, repetitions, rating) {
  if (rating === 0) {
    return {
      ease_factor: Math.max(1.3, easeFactor - 0.2),
      interval_days: 1,
      repetitions: 0,
    };
  }
  if (rating === 1) {
    return {
      ease_factor: Math.max(1.3, easeFactor - 0.15),
      interval_days: Math.max(1, Math.ceil(intervalDays * easeFactor * 0.7)),
      repetitions: repetitions + 1,
    };
  }
  if (rating === 2) {
    let newInterval;
    if (repetitions === 0) newInterval = 1;
    else if (repetitions === 1) newInterval = 6;
    else newInterval = Math.ceil(intervalDays * easeFactor);
    return {
      ease_factor: easeFactor,
      interval_days: newInterval,
      repetitions: repetitions + 1,
    };
  }
  return {
    ease_factor: easeFactor + 0.15,
    interval_days: Math.max(1, Math.ceil(intervalDays * easeFactor * 1.3)),
    repetitions: repetitions + 1,
  };
}

router.get('/progress', async (req, res, next) => {
  try {
    const { deckId } = req.query;
    const params = [req.user.id];
    let where = 'p.user_id = $1';
    if (deckId) {
      params.push(deckId);
      where += ' AND t.deck_id = $2';
    }
    const result = await query(
      `SELECT p.* FROM progress p JOIN terms t ON t.id = p.term_id WHERE ${where}`,
      params,
    );
    return res.json(result.rows);
  } catch (error) {
    return next(error);
  }
});

router.post('/progress', async (req, res, next) => {
  try {
    const termId = Number(req.body.termId);
    const rating = Number(req.body.rating);
    if (!termId || ![0, 1, 2, 3].includes(rating)) {
      return res.status(400).json({ error: 'Некорректный термин или оценка' });
    }

    const term = await query('SELECT id FROM terms WHERE id = $1', [termId]);
    if (term.rowCount === 0) return res.status(404).json({ error: 'Термин не найден' });

    const existing = await query(
      'SELECT * FROM progress WHERE user_id = $1 AND term_id = $2',
      [req.user.id, termId],
    );
    const current = existing.rows[0] || {
      ease_factor: 2.5,
      interval_days: 0,
      repetitions: 0,
    };
    const next = calculateSM2(
      current.ease_factor,
      current.interval_days,
      current.repetitions,
      rating,
    );
    const now = new Date();
    const nextReview = new Date(
      now.getTime() + next.interval_days * 24 * 60 * 60 * 1000,
    );

    const result = await query(
      `INSERT INTO progress
         (user_id, term_id, ease_factor, interval_days, repetitions, last_reviewed, next_review)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (user_id, term_id) DO UPDATE SET
         ease_factor = EXCLUDED.ease_factor,
         interval_days = EXCLUDED.interval_days,
         repetitions = EXCLUDED.repetitions,
         last_reviewed = EXCLUDED.last_reviewed,
         next_review = EXCLUDED.next_review
       RETURNING *`,
      [
        req.user.id,
        termId,
        next.ease_factor,
        next.interval_days,
        next.repetitions,
        now.toISOString(),
        nextReview.toISOString(),
      ],
    );

    const learned = rating >= 2 ? 1 : 0;
    const reviewed = rating >= 2 ? 0 : 1;
    await query(
      `INSERT INTO statistics (user_id, date, cards_learned, cards_reviewed)
       VALUES ($1, CURRENT_DATE, $2, $3)
       ON CONFLICT (user_id, date) DO UPDATE SET
         cards_learned = statistics.cards_learned + EXCLUDED.cards_learned,
         cards_reviewed = statistics.cards_reviewed + EXCLUDED.cards_reviewed`,
      [req.user.id, learned, reviewed],
    );

    return res.json(result.rows[0]);
  } catch (error) {
    return next(error);
  }
});

export default router;
