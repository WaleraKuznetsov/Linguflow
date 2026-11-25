import { Router } from 'express';
import { query } from '../db/pool.js';
import { getDeckWithAccess } from '../services/access.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT d.*, u.name AS owner_name, u.role AS owner_role,
              COUNT(t.id)::int AS terms_count,
              COALESCE(SUM(CASE WHEN p.repetitions >= 2 THEN 1 ELSE 0 END), 0)::int AS learned,
              COALESCE(SUM(CASE WHEN t.id IS NOT NULL AND (p.next_review IS NULL OR p.next_review <= now()) THEN 1 ELSE 0 END), 0)::int AS due_today
       FROM decks d
       JOIN users u ON u.id = d.owner_id
       LEFT JOIN terms t ON t.deck_id = d.id
       LEFT JOIN progress p ON p.term_id = t.id AND p.user_id = $1
       WHERE d.owner_id = $1
          OR ($2 = 'student' AND d.is_public = true AND u.role = 'teacher')
       GROUP BY d.id, u.name, u.role
       ORDER BY d.created_at ASC`,
      [req.user.id, req.user.role],
    );
    return res.json(result.rows);
  } catch (error) {
    return next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const title = String(req.body.title || '').trim();
    if (!title) return res.status(400).json({ error: 'Название словаря обязательно' });

    const description = String(req.body.description || '').trim() || null;
    const level = String(req.body.level || '').trim() || null;
    const isPublic =
      req.user.role === 'teacher' ? req.body.is_public !== false : false;

    const result = await query(
      `INSERT INTO decks (owner_id, title, description, level, is_public)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [req.user.id, title, description, level, isPublic],
    );
    return res.status(201).json({ ...result.rows[0], terms_count: 0 });
  } catch (error) {
    return next(error);
  }
});

router.get('/:deckId', async (req, res, next) => {
  try {
    const { deck, allowed } = await getDeckWithAccess(req.params.deckId, req.user.id, req.user.role);
    if (!deck || !allowed) return res.status(404).json({ error: 'Словарь не найден' });
    return res.json(deck);
  } catch (error) {
    return next(error);
  }
});

router.patch('/:deckId', async (req, res, next) => {
  try {
    const { deck, owner } = await getDeckWithAccess(req.params.deckId, req.user.id, req.user.role);
    if (!deck) return res.status(404).json({ error: 'Словарь не найден' });
    if (!owner) return res.status(403).json({ error: 'Можно менять только свой словарь' });

    const result = await query(
      `UPDATE decks SET
         title = COALESCE($2, title),
         description = COALESCE($3, description),
         level = COALESCE($4, level),
         is_public = COALESCE($5, is_public),
         updated_at = now()
       WHERE id = $1
       RETURNING *`,
      [
        req.params.deckId,
        req.body.title !== undefined ? String(req.body.title).trim() : null,
        req.body.description !== undefined
          ? String(req.body.description).trim() || null
          : null,
        req.body.level !== undefined ? String(req.body.level).trim() || null : null,
        typeof req.body.is_public === 'boolean' ? req.body.is_public : null,
      ],
    );
    return res.json(result.rows[0]);
  } catch (error) {
    return next(error);
  }
});

router.delete('/:deckId', async (req, res, next) => {
  try {
    const { deck, owner } = await getDeckWithAccess(req.params.deckId, req.user.id, req.user.role);
    if (!deck) return res.status(404).json({ error: 'Словарь не найден' });
    if (!owner) return res.status(403).json({ error: 'Можно удалять только свой словарь' });

    await query('DELETE FROM decks WHERE id = $1', [req.params.deckId]);
    return res.json({ success: true });
  } catch (error) {
    return next(error);
  }
});

export default router;
