import 'dotenv/config';
import { pool } from './pool.js';
import { seed } from './seed.js';

async function reset() {
  console.log('⚠️  Удаляем таблицы LinguFlow...');
  await pool.query(`
    DROP TABLE IF EXISTS game_answers, assignments, group_members, groups,
      game_results, statistics, progress, terms, decks, users CASCADE;
  `);
  await seed();
}

reset()
  .then(() => pool.end())
  .catch((error) => {
    console.error('❌ Ошибка сброса БД:', error);
    pool.end();
    process.exit(1);
  });
