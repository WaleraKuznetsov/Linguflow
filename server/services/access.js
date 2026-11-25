import { query } from '../db/pool.js';

export async function getDeckWithAccess(deckId, userId, role = 'student') {
  const result = await query(
    `SELECT d.*, u.role AS owner_role
     FROM decks d
     JOIN users u ON u.id = d.owner_id
     WHERE d.id = $1`,
    [deckId],
  );
  const deck = result.rows[0];
  if (!deck) return { deck: null, allowed: false, owner: false };

  const owner = Number(deck.owner_id) === Number(userId);
  // Преподаватель работает только со своими словарями.
  // Студент видит свои словари и опубликованные словари преподавателей.
  const allowed =
    owner || (role === 'student' && deck.is_public && deck.owner_role === 'teacher');
  return { deck, allowed, owner };
}
