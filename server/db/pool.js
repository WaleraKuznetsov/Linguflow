import 'dotenv/config';
import pg from 'pg';

const { Pool } = pg;

// BIGSERIAL из PostgreSQL приходит строкой — приводим id к числу.
pg.types.setTypeParser(20, (value) => Number.parseInt(value, 10));
// DATE должен приходить строкой YYYY-MM-DD, а не объектом Date.
pg.types.setTypeParser(1082, (value) => value);

export const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    'postgresql://postgres:postgres@localhost:5432/linguflow',
});

pool.on('error', (error) => {
  console.error('Unexpected PostgreSQL pool error:', error);
});

export function query(text, params) {
  return pool.query(text, params);
}
