import { Router } from 'express';
import { randomBytes } from 'crypto';
import { query } from '../db/pool.js';
import { requireRole } from '../middleware/auth.js';

const router = Router();

const ASSIGNABLE_GAMES = [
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
];

function normalizeGameTypes(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map(String))].filter((id) => ASSIGNABLE_GAMES.includes(id));
}

function makeJoinCode() {
  return randomBytes(4).toString('hex').toUpperCase().slice(0, 6);
}

async function getGroupAccess(groupId, userId, role) {
  const result = await query('SELECT * FROM groups WHERE id = $1', [groupId]);
  const group = result.rows[0];
  if (!group) return { group: null, owner: false, member: false };
  const owner = Number(group.teacher_id) === Number(userId);
  let member = false;
  if (role === 'student') {
    const check = await query(
      'SELECT 1 FROM group_members WHERE group_id = $1 AND student_id = $2',
      [groupId, userId],
    );
    member = check.rowCount > 0;
  }
  return { group, owner, member };
}

router.get('/groups', async (req, res, next) => {
  try {
    if (req.user.role === 'teacher') {
      const result = await query(
        `SELECT g.*,
                (SELECT COUNT(*)::int FROM group_members gm WHERE gm.group_id = g.id) AS members_count,
                (SELECT COUNT(*)::int FROM assignments a WHERE a.group_id = g.id) AS assignments_count
         FROM groups g
         WHERE g.teacher_id = $1
         ORDER BY g.created_at DESC`,
        [req.user.id],
      );
      return res.json(result.rows);
    }

    const result = await query(
      `SELECT g.*, u.name AS teacher_name,
              (SELECT COUNT(*)::int FROM group_members gm WHERE gm.group_id = g.id) AS members_count,
              (SELECT COUNT(*)::int FROM assignments a WHERE a.group_id = g.id) AS assignments_count
       FROM groups g
       JOIN group_members gm ON gm.group_id = g.id AND gm.student_id = $1
       JOIN users u ON u.id = g.teacher_id
       ORDER BY g.created_at DESC`,
      [req.user.id],
    );
    return res.json(result.rows);
  } catch (error) {
    return next(error);
  }
});

router.post('/groups', requireRole('teacher'), async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Название группы обязательно' });

    let joinCode = makeJoinCode();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const exists = await query('SELECT 1 FROM groups WHERE join_code = $1', [joinCode]);
      if (exists.rowCount === 0) break;
      joinCode = makeJoinCode();
    }

    const result = await query(
      `INSERT INTO groups (teacher_id, name, join_code)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [req.user.id, name, joinCode],
    );
    return res.status(201).json(result.rows[0]);
  } catch (error) {
    return next(error);
  }
});

router.delete('/groups/:groupId', requireRole('teacher'), async (req, res, next) => {
  try {
    const { group, owner } = await getGroupAccess(
      req.params.groupId,
      req.user.id,
      req.user.role,
    );
    if (!group) return res.status(404).json({ error: 'Группа не найдена' });
    if (!owner) return res.status(403).json({ error: 'Это не ваша группа' });
    await query('DELETE FROM groups WHERE id = $1', [req.params.groupId]);
    return res.json({ success: true });
  } catch (error) {
    return next(error);
  }
});

router.post('/groups/join', async (req, res, next) => {
  try {
    if (req.user.role !== 'student') {
      return res.status(403).json({ error: 'Присоединяться к группам могут студенты' });
    }
    const code = String(req.body.code || '').trim().toUpperCase();
    if (!code) return res.status(400).json({ error: 'Введите код группы' });

    const found = await query(
      `SELECT g.*, u.name AS teacher_name FROM groups g
       JOIN users u ON u.id = g.teacher_id
       WHERE g.join_code = $1`,
      [code],
    );
    const group = found.rows[0];
    if (!group) return res.status(404).json({ error: 'Группа с таким кодом не найдена' });

    await query(
      `INSERT INTO group_members (group_id, student_id)
       VALUES ($1, $2)
       ON CONFLICT (group_id, student_id) DO NOTHING`,
      [group.id, req.user.id],
    );
    return res.json(group);
  } catch (error) {
    return next(error);
  }
});

router.get('/groups/:groupId', async (req, res, next) => {
  try {
    const { group, owner, member } = await getGroupAccess(
      req.params.groupId,
      req.user.id,
      req.user.role,
    );
    if (!group) return res.status(404).json({ error: 'Группа не найдена' });
    if (!owner && !member) return res.status(403).json({ error: 'Нет доступа к группе' });

    const members = await query(
      `SELECT u.id, u.name, u.email, gm.joined_at,
              COALESCE(SUM(s.games_played), 0)::int AS games,
              COALESCE(SUM(s.game_points), 0)::int AS points
       FROM group_members gm
       JOIN users u ON u.id = gm.student_id
       LEFT JOIN statistics s ON s.user_id = u.id
       WHERE gm.group_id = $1
       GROUP BY u.id, u.name, u.email, gm.joined_at
       ORDER BY points DESC, u.name`,
      [req.params.groupId],
    );

    const assignmentsResult = await query(
      `SELECT a.*, d.title AS deck_title
       FROM assignments a
       JOIN decks d ON d.id = a.deck_id
       WHERE a.group_id = $1
       ORDER BY a.created_at DESC`,
      [req.params.groupId],
    );

    let assignments = assignmentsResult.rows;
    if (owner) {
      const completions = await query(
        `SELECT a.id AS assignment_id, gm.student_id,
                COUNT(g.id)::int AS games
         FROM assignments a
         JOIN group_members gm ON gm.group_id = a.group_id
         LEFT JOIN game_results g
           ON g.user_id = gm.student_id
          AND g.deck_id = a.deck_id
          AND g.created_at >= a.created_at
          AND g.game_type <> 'diagnostic'
          AND (cardinality(a.game_types) = 0 OR g.game_type = ANY(a.game_types))
         WHERE a.group_id = $1
         GROUP BY a.id, gm.student_id`,
        [req.params.groupId],
      );
      const map = new Map();
      for (const row of completions.rows) {
        if (!map.has(row.assignment_id)) map.set(row.assignment_id, {});
        map.get(row.assignment_id)[row.student_id] = row.games;
      }
      assignments = assignments.map((assignment) => ({
        ...assignment,
        completions: members.rows.map((member) => ({
          student_id: member.id,
          games: map.get(assignment.id)?.[member.id] || 0,
          completed:
            (map.get(assignment.id)?.[member.id] || 0) >= assignment.required_games,
        })),
      }));
    } else {
      const progress = await query(
        `SELECT a.id AS assignment_id, COUNT(g.id)::int AS games
         FROM assignments a
         LEFT JOIN game_results g
           ON g.user_id = $2
          AND g.deck_id = a.deck_id
          AND g.created_at >= a.created_at
          AND g.game_type <> 'diagnostic'
          AND (cardinality(a.game_types) = 0 OR g.game_type = ANY(a.game_types))
         WHERE a.group_id = $1
         GROUP BY a.id`,
        [req.params.groupId, req.user.id],
      );
      const map = new Map(progress.rows.map((row) => [row.assignment_id, row.games]));
      assignments = assignments.map((assignment) => {
        const games = map.get(assignment.id) || 0;
        return {
          ...assignment,
          games,
          completed: games >= assignment.required_games,
        };
      });
    }

    return res.json({
      group: {
        ...group,
        members_count: members.rowCount,
      },
      members: members.rows,
      assignments,
      isOwner: owner,
    });
  } catch (error) {
    return next(error);
  }
});

router.post('/groups/:groupId/assignments', requireRole('teacher'), async (req, res, next) => {
  try {
    const { group, owner } = await getGroupAccess(
      req.params.groupId,
      req.user.id,
      req.user.role,
    );
    if (!group) return res.status(404).json({ error: 'Группа не найдена' });
    if (!owner) return res.status(403).json({ error: 'Это не ваша группа' });

    const deckId = Number(req.body.deckId);
    const title = String(req.body.title || '').trim();
    if (!deckId || !title) {
      return res.status(400).json({ error: 'Укажите словарь и название задания' });
    }
    const deck = await query('SELECT id, owner_id FROM decks WHERE id = $1', [deckId]);
    if (deck.rowCount === 0 || Number(deck.rows[0].owner_id) !== Number(req.user.id)) {
      return res.status(403).json({ error: 'Можно назначать только свои словари' });
    }

    const requiredGames = Math.max(1, Math.min(20, Number(req.body.requiredGames) || 1));
    const selectedGames = normalizeGameTypes(req.body.gameTypes);
    const gameTypes = selectedGames.length > 0 ? selectedGames : ASSIGNABLE_GAMES;
    const dueAt = req.body.dueAt ? new Date(req.body.dueAt) : null;

    const result = await query(
      `INSERT INTO assignments
         (group_id, deck_id, title, description, required_games, game_types, due_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        req.params.groupId,
        deckId,
        title,
        String(req.body.description || '').trim() || null,
        requiredGames,
        gameTypes,
        dueAt,
      ],
    );
    return res.status(201).json(result.rows[0]);
  } catch (error) {
    return next(error);
  }
});

router.delete(
  '/groups/:groupId/assignments/:assignmentId',
  requireRole('teacher'),
  async (req, res, next) => {
    try {
      const { group, owner } = await getGroupAccess(
        req.params.groupId,
        req.user.id,
        req.user.role,
      );
      if (!group) return res.status(404).json({ error: 'Группа не найдена' });
      if (!owner) return res.status(403).json({ error: 'Это не ваша группа' });
      await query(
        'DELETE FROM assignments WHERE id = $1 AND group_id = $2',
        [req.params.assignmentId, req.params.groupId],
      );
      return res.json({ success: true });
    } catch (error) {
      return next(error);
    }
  },
);

router.get('/assignments', async (req, res, next) => {
  try {
    const result = await query(
      `SELECT a.*, d.title AS deck_title, d.level AS deck_level,
              g.name AS group_name, u.name AS teacher_name,
              (SELECT COUNT(*)::int
                 FROM game_results gr
                WHERE gr.user_id = $1
                  AND gr.deck_id = a.deck_id
                  AND gr.created_at >= a.created_at
                  AND gr.game_type <> 'diagnostic'
                  AND (cardinality(a.game_types) = 0 OR gr.game_type = ANY(a.game_types))) AS games
       FROM assignments a
       JOIN groups g ON g.id = a.group_id
       JOIN group_members gm ON gm.group_id = g.id AND gm.student_id = $1
       JOIN decks d ON d.id = a.deck_id
       JOIN users u ON u.id = g.teacher_id
       ORDER BY (a.due_at IS NULL), a.due_at ASC, a.created_at DESC`,
      [req.user.id],
    );

    return res.json(
      result.rows.map((row) => ({
        ...row,
        completed: row.games >= row.required_games,
      })),
    );
  } catch (error) {
    return next(error);
  }
});

export default router;
