import { Router } from 'express';
import { query } from '../db/pool.js';

const router = Router();

router.get('/stats', async (req, res, next) => {
  try {
    const days = Math.min(365, Math.max(1, Number(req.query.days) || 30));
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const result = await query(
      `SELECT * FROM statistics
       WHERE user_id = $1 AND date >= $2::date
       ORDER BY date ASC`,
      [req.user.id, startDate.toISOString().slice(0, 10)],
    );

    const byDate = new Map(result.rows.map((row) => [String(row.date).slice(0, 10), row]));
    const daily = [];
    for (let i = 0; i <= days; i += 1) {
      const date = new Date(startDate);
      date.setDate(date.getDate() + i);
      const key = date.toISOString().slice(0, 10);
      const row = byDate.get(key);
      daily.push({
        date: key,
        day: date.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric' }),
        cards_learned: row?.cards_learned || 0,
        cards_reviewed: row?.cards_reviewed || 0,
        time_spent_minutes: row?.time_spent_minutes || 0,
        games_played: row?.games_played || 0,
        game_points: row?.game_points || 0,
      });
    }

    const termsResult = await query(
      `SELECT t.id, p.repetitions, p.next_review, p.ease_factor
       FROM terms t
       JOIN decks d ON d.id = t.deck_id
       JOIN users u ON u.id = d.owner_id
       LEFT JOIN progress p ON p.term_id = t.id AND p.user_id = $1
       WHERE d.owner_id = $1
          OR ($2 = 'student' AND d.is_public = true AND u.role = 'teacher')`,
      [req.user.id, req.user.role],
    );

    const now = new Date();
    const progressRows = termsResult.rows;
    const learned = progressRows.filter((row) => row.repetitions >= 2).length;
    const dueToday = progressRows.filter((row) => {
      if (row.repetitions === null || row.repetitions === undefined) return true;
      return row.next_review && new Date(row.next_review) <= now;
    }).length;
    const withEase = progressRows.filter((row) => row.ease_factor !== null);
    const avgEase = withEase.length
      ? withEase.reduce((sum, row) => sum + row.ease_factor, 0) / withEase.length
      : 0;

    const gamesResult = await query(
      `SELECT COUNT(*)::int AS games,
              COALESCE(SUM(score), 0)::int AS score,
              COALESCE(SUM(total), 0)::int AS total
       FROM game_results WHERE user_id = $1`,
      [req.user.id],
    );

    return res.json({
      daily,
      progress: {
        total: progressRows.length,
        learned,
        dueToday,
        avgEase,
      },
      games: gamesResult.rows[0],
    });
  } catch (error) {
    return next(error);
  }
});

router.post('/stats/time', async (req, res, next) => {
  try {
    const minutes = Math.max(0, Math.round(Number(req.body.minutes) || 0));
    if (minutes === 0) return res.json({ success: true });
    await query(
      `INSERT INTO statistics (user_id, date, time_spent_minutes)
       VALUES ($1, CURRENT_DATE, $2)
       ON CONFLICT (user_id, date) DO UPDATE SET
         time_spent_minutes = statistics.time_spent_minutes + EXCLUDED.time_spent_minutes`,
      [req.user.id, minutes],
    );
    return res.json({ success: true });
  } catch (error) {
    return next(error);
  }
});

const ACHIEVEMENTS = [
  { id: 'streak_3', title: 'Ученик', desc: '3 дня подряд', icon: 'flame', category: 'streak', threshold: 3 },
  { id: 'streak_7', title: 'Привычка', desc: '7 дней подряд', icon: 'flame', category: 'streak', threshold: 7 },
  { id: 'streak_14', title: 'Настойчивость', desc: '14 дней подряд', icon: 'flame', category: 'streak', threshold: 14 },
  { id: 'streak_30', title: 'Мастер дисциплины', desc: '30 дней подряд', icon: 'flame', category: 'streak', threshold: 30 },
  { id: 'cards_10', title: 'Первые шаги', desc: '10 терминов изучено', icon: 'book', category: 'volume', threshold: 10 },
  { id: 'cards_50', title: 'Полусотня', desc: '50 терминов изучено', icon: 'book', category: 'volume', threshold: 50 },
  { id: 'cards_100', title: 'Сотня', desc: '100 терминов изучено', icon: 'book', category: 'volume', threshold: 100 },
  { id: 'cards_500', title: 'Энциклопедия', desc: '500 терминов изучено', icon: 'book', category: 'volume', threshold: 500 },
  { id: 'mastery_10', title: 'Знаток', desc: '10 слов освоено', icon: 'star', category: 'mastery', threshold: 10 },
  { id: 'mastery_50', title: 'Эксперт', desc: '50 слов освоено', icon: 'star', category: 'mastery', threshold: 50 },
  { id: 'mastery_100', title: 'Мастер', desc: '100 слов освоено', icon: 'star', category: 'mastery', threshold: 100 },
  { id: 'decks_3', title: 'Коллекционер', desc: '3 словаря доступно', icon: 'layers', category: 'collection', threshold: 3 },
  { id: 'decks_5', title: 'Библиотекарь', desc: '5 словарей доступно', icon: 'layers', category: 'collection', threshold: 5 },
  { id: 'games_1', title: 'Первый раунд', desc: '1 мини-игра пройдена', icon: 'game', category: 'games', threshold: 1 },
  { id: 'games_10', title: 'Игрок', desc: '10 мини-игр пройдено', icon: 'game', category: 'games', threshold: 10 },
  { id: 'games_50', title: 'Киберспортсмен', desc: '50 мини-игр пройдено', icon: 'game', category: 'games', threshold: 50 },
  { id: 'perfect_1', title: 'Без ошибок', desc: 'Идеальный раунд', icon: 'star', category: 'perfect', threshold: 1 },
  { id: 'points_1000', title: 'Тысячник', desc: '1000 игровых очков', icon: 'game', category: 'points', threshold: 1000 },
];

function calculateStreak(stats) {
  if (!stats || stats.length === 0) return 0;
  const activeDays = new Set(
    stats
      .filter(
        (row) =>
          row.cards_learned > 0 ||
          row.cards_reviewed > 0 ||
          row.games_played > 0,
      )
      .map((row) => String(row.date).slice(0, 10)),
  );
  if (activeDays.size === 0) return 0;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const checkDate = new Date(today);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  const key = (date) => date.toISOString().slice(0, 10);
  if (!activeDays.has(key(today)) && !activeDays.has(key(yesterday))) return 0;
  if (!activeDays.has(key(today))) checkDate.setDate(checkDate.getDate() - 1);

  let streak = 0;
  while (activeDays.has(key(checkDate))) {
    streak += 1;
    checkDate.setDate(checkDate.getDate() - 1);
  }
  return streak;
}

router.get('/achievements', async (req, res, next) => {
  try {
    const [progressResult, statsResult, deckResult, gamesResult] = await Promise.all([
      query(
        `SELECT p.repetitions FROM progress p
         JOIN terms t ON t.id = p.term_id
         JOIN decks d ON d.id = t.deck_id
         WHERE p.user_id = $1`,
        [req.user.id],
      ),
      query(
        `SELECT date, cards_learned, cards_reviewed, games_played FROM statistics
         WHERE user_id = $1 ORDER BY date DESC`,
        [req.user.id],
      ),
      query(
        `SELECT COUNT(DISTINCT d.id)::int AS count
         FROM decks d JOIN users u ON u.id = d.owner_id
         WHERE d.owner_id = $1
            OR ($2 = 'student' AND d.is_public = true AND u.role = 'teacher')`,
        [req.user.id, req.user.role],
      ),
      query(
        `SELECT COUNT(*)::int AS games,
                COALESCE(SUM(score), 0)::int AS score,
                COUNT(*) FILTER (WHERE total > 0 AND score = total)::int AS perfect
         FROM game_results WHERE user_id = $1`,
        [req.user.id],
      ),
    ]);

    const totalStudied = progressResult.rows.length;
    const learned = progressResult.rows.filter((row) => row.repetitions >= 2).length;
    const games = gamesResult.rows[0];

    const values = {
      streak: calculateStreak(statsResult.rows),
      volume: totalStudied,
      mastery: learned,
      collection: deckResult.rows[0]?.count || 0,
      games: games.games || 0,
      perfect: games.perfect || 0,
      points: (games.score || 0) * 10,
    };

    return res.json(
      ACHIEVEMENTS.map((achievement) => ({
        ...achievement,
        unlocked: values[achievement.category] >= achievement.threshold,
        current: values[achievement.category],
        progress: Math.min(
          100,
          Math.round((values[achievement.category] / achievement.threshold) * 100),
        ),
      })),
    );
  } catch (error) {
    return next(error);
  }
});

export default router;
