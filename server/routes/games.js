import { Router } from 'express';
import { pool, query } from '../db/pool.js';
import { getDeckWithAccess } from '../services/access.js';
import { requireRole } from '../middleware/auth.js';

const router = Router();

const GAME_TYPES = new Set([
  'case',
  'stress',
  'hanzi',
  'aspect',
  'ortho',
  'sentence',
  'numeral',
  'listening',
  'pairs',
  'errorfind',
  'sorting',
  'matchMadness',
  'catcher',
  'asteroid',
  'runner',
  'ninja',
  'race',
  'surfer',
  'diagnostic',
]);

const DAILY_GOAL = 2;

router.post('/games/results', async (req, res, next) => {
  const client = await pool.connect();
  try {
    const gameType = String(req.body.gameType || '');
    if (!GAME_TYPES.has(gameType)) {
      return res.status(400).json({ error: 'Неизвестный тип игры' });
    }
    const score = Math.max(0, Number(req.body.score) || 0);
    const total = Math.max(0, Number(req.body.total) || 0);
    const durationSec = Math.max(0, Number(req.body.durationSec) || 0);
    const deckId = req.body.deckId ? Number(req.body.deckId) : null;

    if (deckId) {
      const { deck, allowed } = await getDeckWithAccess(deckId, req.user.id, req.user.role);
      if (!deck || !allowed) return res.status(404).json({ error: 'Словарь не найден' });
    }

    await client.query('BEGIN');
    const result = await client.query(
      `INSERT INTO game_results
         (user_id, deck_id, game_type, score, total, duration_sec, details)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        req.user.id,
        deckId,
        gameType,
        score,
        total,
        durationSec,
        req.body.details ? JSON.stringify(req.body.details) : null,
      ],
    );
    const gameResultId = result.rows[0].id;

    const answers = Array.isArray(req.body.answers) ? req.body.answers.slice(0, 200) : [];
    for (const answer of answers) {
      await client.query(
        `INSERT INTO game_answers
           (user_id, game_result_id, term_id, game_type, category, is_correct,
            chosen, correct, duration_ms)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          req.user.id,
          gameResultId,
          answer.termId || null,
          gameType,
          answer.category || null,
          Boolean(answer.isCorrect),
          answer.chosen != null ? String(answer.chosen) : null,
          answer.correct != null ? String(answer.correct) : null,
          Number(answer.durationMs) || null,
        ],
      );
    }

    await client.query(
      `INSERT INTO statistics (user_id, date, games_played, game_points, time_spent_minutes)
       VALUES ($1, CURRENT_DATE, 1, $2, $3)
       ON CONFLICT (user_id, date) DO UPDATE SET
         games_played = statistics.games_played + 1,
         game_points = statistics.game_points + EXCLUDED.game_points,
         time_spent_minutes = statistics.time_spent_minutes + EXCLUDED.time_spent_minutes`,
      [req.user.id, score * 10, Math.round(durationSec / 60)],
    );
    await client.query('COMMIT');

    return res.status(201).json(result.rows[0]);
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    return next(error);
  } finally {
    client.release();
  }
});

router.get('/games/results', async (req, res, next) => {
  try {
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
    const result = await query(
      `SELECT g.*, d.title AS deck_title
       FROM game_results g
       LEFT JOIN decks d ON d.id = g.deck_id
       WHERE g.user_id = $1
       ORDER BY g.created_at DESC
       LIMIT $2`,
      [req.user.id, limit],
    );
    return res.json(result.rows);
  } catch (error) {
    return next(error);
  }
});

router.get('/games/profile', async (req, res, next) => {
  try {
    const deckId = req.query.deckId ? Number(req.query.deckId) : null;
    const params = [req.user.id];
    let deckFilter = '';
    if (deckId) {
      params.push(deckId);
      deckFilter = ' AND t.deck_id = $2';
    }

    const categories = await query(
      `SELECT a.category,
              COUNT(*)::int AS total,
              SUM(CASE WHEN a.is_correct THEN 1 ELSE 0 END)::int AS correct
       FROM game_answers a
       LEFT JOIN terms t ON t.id = a.term_id
       WHERE a.user_id = $1
         AND a.category IS NOT NULL
         ${deckFilter}
       GROUP BY a.category`,
      params,
    );

    const terms = await query(
      `SELECT a.term_id,
              COUNT(*)::int AS total,
              SUM(CASE WHEN a.is_correct THEN 0 ELSE 1 END)::int AS wrong
       FROM game_answers a
       JOIN terms t ON t.id = a.term_id
       WHERE a.user_id = $1
         ${deckFilter}
       GROUP BY a.term_id
       HAVING SUM(CASE WHEN a.is_correct THEN 0 ELSE 1 END) > 0
       ORDER BY wrong DESC, total DESC
       LIMIT 100`,
      params,
    );

    const due = await query(
      `SELECT p.term_id
       FROM progress p
       JOIN terms t ON t.id = p.term_id
       WHERE p.user_id = $1
         AND (p.next_review IS NULL OR p.next_review <= now())
         ${deckFilter}`,
      params,
    );

    return res.json({
      categories: categories.rows,
      weakTerms: terms.rows,
      dueTermIds: due.rows.map((row) => row.term_id),
    });
  } catch (error) {
    return next(error);
  }
});

function computeStreak(rows) {
  const active = new Set(
    rows
      .filter((row) => row.games_played > 0 || row.cards_learned > 0 || row.cards_reviewed > 0)
      .map((row) => String(row.date).slice(0, 10)),
  );
  if (active.size === 0) return 0;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const key = (date) => date.toISOString().slice(0, 10);
  const check = new Date(today);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  if (!active.has(key(today)) && !active.has(key(yesterday))) return 0;
  if (!active.has(key(today))) check.setDate(check.getDate() - 1);

  let streak = 0;
  while (active.has(key(check))) {
    streak += 1;
    check.setDate(check.getDate() - 1);
  }
  return streak;
}

router.get('/player/summary', async (req, res, next) => {
  try {
    const [totals, daily, today, diagnostic] = await Promise.all([
      query(
        `SELECT COALESCE(SUM(game_points), 0)::int AS points,
                COALESCE(SUM(games_played), 0)::int AS games
         FROM statistics WHERE user_id = $1`,
        [req.user.id],
      ),
      query(
        `SELECT date, games_played, cards_learned, cards_reviewed
         FROM statistics WHERE user_id = $1
         ORDER BY date DESC LIMIT 400`,
        [req.user.id],
      ),
      query(
        `SELECT COALESCE(games_played, 0)::int AS games,
                COALESCE(game_points, 0)::int AS points
         FROM statistics WHERE user_id = $1 AND date = CURRENT_DATE`,
        [req.user.id],
      ),
      query(
        `SELECT EXISTS(
           SELECT 1 FROM game_results WHERE user_id = $1 AND game_type = 'diagnostic'
         ) AS done`,
        [req.user.id],
      ),
    ]);

    const points = totals.rows[0]?.points || 0;
    const level = Math.floor(points / 500) + 1;
    const levelFloor = (level - 1) * 500;
    const todayGames = today.rows[0]?.games || 0;

    return res.json({
      points,
      games: totals.rows[0]?.games || 0,
      level,
      levelFloor,
      nextLevelPoints: level * 500,
      streak: computeStreak(daily.rows),
      todayGames,
      todayPoints: today.rows[0]?.points || 0,
      dailyGoal: DAILY_GOAL,
      questCompleted: todayGames >= DAILY_GOAL,
      diagnosticDone: Boolean(diagnostic.rows[0]?.done),
    });
  } catch (error) {
    return next(error);
  }
});

router.get('/teacher/results', requireRole('teacher'), async (req, res, next) => {
  try {
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
    const result = await query(
      `SELECT g.*, d.title AS deck_title, u.name AS student_name, u.email AS student_email
       FROM game_results g
       JOIN decks d ON d.id = g.deck_id
       JOIN users u ON u.id = g.user_id
       WHERE d.owner_id = $1
       ORDER BY g.created_at DESC
       LIMIT $2`,
      [req.user.id, limit],
    );
    return res.json(result.rows);
  } catch (error) {
    return next(error);
  }
});

router.get('/teacher/heatmap', requireRole('teacher'), async (req, res, next) => {
  try {
    const deckId = req.query.deckId ? Number(req.query.deckId) : null;
    const params = [req.user.id];
    let deckFilter = '';
    if (deckId) {
      params.push(deckId);
      deckFilter = ' AND d.id = $2';
    }

    const categories = await query(
      `SELECT a.category,
              COUNT(*)::int AS total,
              SUM(CASE WHEN a.is_correct THEN 1 ELSE 0 END)::int AS correct
       FROM game_answers a
       JOIN terms t ON t.id = a.term_id
       JOIN decks d ON d.id = t.deck_id
       WHERE d.owner_id = $1
         ${deckFilter}
       GROUP BY a.category
       ORDER BY total DESC`,
      params,
    );

    const terms = await query(
      `SELECT t.id, t.ru, t.zh, d.title AS deck_title,
              COUNT(a.id)::int AS total,
              SUM(CASE WHEN a.is_correct THEN 0 ELSE 1 END)::int AS wrong
       FROM game_answers a
       JOIN terms t ON t.id = a.term_id
       JOIN decks d ON d.id = t.deck_id
       WHERE d.owner_id = $1
         ${deckFilter}
       GROUP BY t.id, t.ru, t.zh, d.title
       HAVING SUM(CASE WHEN a.is_correct THEN 0 ELSE 1 END) > 0
       ORDER BY wrong DESC, total DESC
       LIMIT 25`,
      params,
    );

    return res.json({ categories: categories.rows, terms: terms.rows });
  } catch (error) {
    return next(error);
  }
});

export default router;
