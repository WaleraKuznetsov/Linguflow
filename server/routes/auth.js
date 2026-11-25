import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../db/pool.js';
import { signToken, authRequired } from '../middleware/auth.js';

const router = Router();

function publicUser(row) {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    avatar_style: row.avatar_style,
    created_at: row.created_at,
  };
}

router.post('/register', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const name = String(req.body.name || '').trim();
    const requestedRole = req.body.role === 'teacher' ? 'teacher' : 'student';

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Неверный формат email' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Пароль должен быть не короче 6 символов' });
    }
    if (name.length < 2) {
      return res.status(400).json({ error: 'Имя должно быть не короче 2 символов' });
    }
    if (requestedRole === 'teacher') {
      const inviteCode = process.env.TEACHER_INVITE_CODE || 'LINGUFLOW-TEACHER';
      if (String(req.body.inviteCode || '').trim() !== inviteCode) {
        return res.status(403).json({ error: 'Неверный код преподавателя' });
      }
    }

    const existing = await query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rowCount > 0) {
      return res.status(409).json({ error: 'Пользователь с таким email уже существует' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await query(
      `INSERT INTO users (email, password_hash, name, role)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [email, passwordHash, name, requestedRole],
    );

    const user = publicUser(created.rows[0]);
    return res.status(201).json({ user, token: signToken(created.rows[0]) });
  } catch (error) {
    return next(error);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    const result = await query('SELECT * FROM users WHERE email = $1', [email]);
    const row = result.rows[0];
    if (!row) return res.status(401).json({ error: 'Неверный email или пароль' });

    const valid = await bcrypt.compare(password, row.password_hash);
    if (!valid) return res.status(401).json({ error: 'Неверный email или пароль' });

    await query('UPDATE users SET last_login = now() WHERE id = $1', [row.id]);
    return res.json({ user: publicUser(row), token: signToken(row) });
  } catch (error) {
    return next(error);
  }
});

router.get('/me', authRequired, async (req, res, next) => {
  try {
    const result = await query('SELECT * FROM users WHERE id = $1', [req.user.id]);
    if (!result.rows[0]) return res.status(401).json({ error: 'Пользователь не найден' });
    return res.json({ user: publicUser(result.rows[0]) });
  } catch (error) {
    return next(error);
  }
});

router.patch('/me', authRequired, async (req, res, next) => {
  try {
    const name = req.body.name !== undefined ? String(req.body.name).trim() : null;
    const avatarStyle = req.body.avatar_style
      ? String(req.body.avatar_style)
      : null;

    const result = await query(
      `UPDATE users
       SET name = COALESCE($2, name),
           avatar_style = COALESCE($3, avatar_style)
       WHERE id = $1
       RETURNING *`,
      [req.user.id, name, avatarStyle],
    );
    return res.json({ user: publicUser(result.rows[0]) });
  } catch (error) {
    return next(error);
  }
});

export default router;
