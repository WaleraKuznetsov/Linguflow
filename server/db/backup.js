import 'dotenv/config';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { mkdirSync } from 'fs';
import { join } from 'path';

const execFileAsync = promisify(execFile);
const url =
  process.env.DATABASE_URL ||
  'postgresql://postgres:postgres@localhost:5432/linguflow';

mkdirSync('backups', { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const file = join('backups', `linguflow-${stamp}.sql`);

try {
  await execFileAsync('pg_dump', [url, '-f', file]);
  console.log(`✅ Резервная копия: ${file}`);
} catch (error) {
  console.error('❌ Не удалось сделать backup:', error.message);
  process.exit(1);
}
