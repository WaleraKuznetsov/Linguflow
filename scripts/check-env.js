import 'dotenv/config';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const { Client } = pg;
const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const results = [];

const ok = (message) => {
  results.push(['OK', message]);
  console.log(`[OK]   ${message}`);
};

const fail = (message) => {
  results.push(['FAIL', message]);
  console.log(`[FAIL] ${message}`);
};

const info = (message) => console.log(`[INFO] ${message}`);

const major = Number(process.versions.node.split('.')[0]);
if (major >= 20) {
  ok(`Node.js ${process.versions.node}`);
} else {
  fail(`Node.js ${process.versions.node}: требуется версия 20 или выше`);
}

if (existsSync(join(root, '.env'))) {
  ok('.env найден');
} else {
  info('.env не найден, используются переменные окружения процесса');
}

const required = ['DATABASE_URL', 'PORT', 'JWT_SECRET', 'TEACHER_INVITE_CODE'];
for (const key of required) {
  const value = process.env[key];
  if (value && value.trim()) {
    ok(`${key} задан`);
  } else {
    fail(`${key} не задан`);
  }
}

if (process.env.VITE_API_URL && process.env.VITE_API_URL.trim()) {
  ok('VITE_API_URL задан');
} else {
  info('VITE_API_URL не задан, Vite будет использовать значение по умолчанию');
}

const glossaries = [
  ['IT-глоссарий', 'it-glossary.json'],
  ['Англо-русский глоссарий', 'en-glossary.json'],
];

for (const [name, file] of glossaries) {
  const path = join(root, 'server', 'data', file);
  if (!existsSync(path)) {
    fail(`${name}: файл server/data/${file} не найден`);
    continue;
  }

  try {
    const data = JSON.parse(readFileSync(path, 'utf8'));
    const count = Array.isArray(data) ? data.length : Object.keys(data).length;
    ok(`${name}: ${count} записей`);
  } catch {
    fail(`${name}: некорректный JSON`);
  }
}

if (existsSync(join(root, 'tests')) && existsSync(join(root, 'server', 'index.js'))) {
  ok('Структура проекта: tests/ и server/index.js на месте');
} else {
  fail('Структура проекта: не найдены tests/ или server/index.js');
}

if (process.env.DATABASE_URL && process.env.DATABASE_URL.trim()) {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 3000,
  });

  try {
    await client.connect();
    await client.query('SELECT 1');
    ok('PostgreSQL: подключение установлено');
  } catch (error) {
    fail(`PostgreSQL: ${error.code || 'ошибка подключения'}`);
  } finally {
    try {
      await client.end();
    } catch {
      /* соединение уже закрыто */
    }
  }
} else {
  fail('PostgreSQL: проверка невозможна без DATABASE_URL');
}

const failed = results.filter(([status]) => status === 'FAIL').length;
console.log('');
if (failed === 0) {
  console.log(`Проверка завершена: ${results.length} проверок, ошибок нет.`);
} else {
  console.log(`Проверка завершена: ${failed} из ${results.length} проверок с ошибками.`);
}

process.exit(failed === 0 ? 0 : 1);
