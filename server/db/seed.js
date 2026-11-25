import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { pool } from './pool.js';
import { migrate } from './migrate.js';
import { insertTerm } from '../services/terms.js';
import { glossary } from '../services/stress.js';

const DECKS = [
  {
    title: 'Основы IT',
    description: 'Базовые компьютерные и программные термины',
    level: 'A1–A2',
    terms: [
      'баг', 'ошибка', 'дефект', 'программа', 'приложение', 'система',
      'сервер', 'клиент', 'интерфейс', 'запрос', 'ответ', 'база данных',
      'таблица', 'поле', 'запись', 'ссылка', 'страница', 'форма', 'кнопка',
      'меню', 'окно', 'файл', 'код', 'проект', 'команда', 'функция', 'метод',
      'класс', 'объект', 'массив', 'строка', 'число', 'значение',
      'переменная', 'условие', 'цикл', 'алгоритм', 'структура', 'поток',
      'канал', 'сеть', 'память', 'процессор', 'устройство', 'пользователь',
      'разработчик', 'тестировщик', 'стек', 'дерево', 'граф',
    ],
  },
  {
    title: 'Разработка и DevOps',
    description: 'Инструменты разработки, репозитории, сборка и развёртывание',
    level: 'B1',
    terms: [
      'репозиторий', 'ветка', 'коммит', 'деплой', 'релиз', 'тест',
      'тестирование', 'документация', 'индекс', 'ключ', 'сборка', 'версия',
      'шаблон', 'библиотека', 'фреймворк', 'плагин', 'модуль', 'компонент',
      'сервис', 'контейнер', 'образ', 'кластер', 'облако', 'хранилище',
      'очередь', 'соединение', 'протокол', 'адрес', 'порт', 'домен', 'хост',
      'шлюз', 'маршрут', 'трафик', 'нагрузка', 'кэш', 'буфер', 'лог',
      'журнал', 'конфигурация', 'установка', 'обновление', 'удаление',
      'создание', 'исправление', 'багфикс', 'хотфикс', 'фича', 'тикет',
      'спринт', 'бэклог', 'дедлайн', 'митинг', 'ревью', 'мерж', 'конфликт',
      'форк', 'клон', 'пуш', 'пулл', 'апдейт', 'даунтайм', 'аптайм',
      'логин', 'логаут', 'коммитить', 'деплоить', 'тестировать',
      'исправлять', 'обновлять', 'удалять', 'создавать', 'добавлять',
      'сливать', 'устанавливать', 'запускать', 'останавливать', 'проверять',
      'сохранять', 'загружать', 'скачивать', 'подключать', 'настраивать',
      'документировать', 'рефакторить', 'логировать', 'обрабатывать',
      'собирать', 'разворачивать', 'откатывать', 'мёржить',
    ],
  },
  {
    title: 'Процессы и безопасность',
    description: 'Архитектура, тестирование, безопасность и работа в команде',
    level: 'B2',
    terms: [
      'исключение', 'предупреждение', 'уязвимость', 'атака', 'защита',
      'шифрование', 'доступ', 'права', 'роль', 'аккаунт', 'пароль', 'токен',
      'сессия', 'авторизация', 'аутентификация', 'регистрация', 'задача',
      'требование', 'спецификация', 'архитектура', 'микросервис', 'парсер',
      'компилятор', 'интерпретатор', 'отладчик', 'сниппет', 'фрагмент',
      'рефакторинг', 'хеш', 'сертификат', 'брандмауэр', 'прокси', 'бэкенд',
      'фронтенд', 'виртуализация', 'зависимость', 'пакет', 'менеджер',
      'сборщик', 'линтер', 'покрытие', 'отчёт', 'метрика', 'мониторинг',
      'инцидент',
    ],
  },
];

async function upsertUser(email, password, name, role) {
  const passwordHash = await bcrypt.hash(password, 10);
  const result = await pool.query(
    `INSERT INTO users (email, password_hash, name, role)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (email) DO UPDATE SET
       password_hash = EXCLUDED.password_hash,
       name = EXCLUDED.name,
       role = EXCLUDED.role
     RETURNING *`,
    [email.toLowerCase(), passwordHash, name, role],
  );
  return result.rows[0];
}

async function seedDemoActivity(teacherId, studentId, deckIds) {
  const existing = await pool.query(
    'SELECT COUNT(*)::int AS count FROM game_results WHERE user_id = $1',
    [studentId],
  );
  const hasActivity = existing.rows[0].count > 0;
  if (hasActivity) {
    console.log('↷ Демо-результаты студента уже есть');
  }

  const samples = [
    { deckIndex: 0, game: 'case', score: 8, total: 10, duration: 95, daysAgo: 3 },
    { deckIndex: 0, game: 'hanzi', score: 10, total: 10, duration: 70, daysAgo: 2 },
    { deckIndex: 1, game: 'stress', score: 7, total: 10, duration: 110, daysAgo: 2 },
    { deckIndex: 2, game: 'ortho', score: 9, total: 10, duration: 85, daysAgo: 1 },
    { deckIndex: 1, game: 'sentence', score: 6, total: 10, duration: 150, daysAgo: 1 },
    { deckIndex: 2, game: 'numeral', score: 8, total: 10, duration: 90, daysAgo: 0 },
  ];

  if (!hasActivity) for (const sample of samples) {
    const deckId = deckIds[sample.deckIndex];
    if (!deckId) continue;
    const inserted = await pool.query(
      `INSERT INTO game_results
         (user_id, deck_id, game_type, score, total, duration_sec, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, now() - ($7 || ' days')::interval)
       RETURNING id`,
      [
        studentId,
        deckId,
        sample.game,
        sample.score,
        sample.total,
        sample.duration,
        sample.daysAgo,
      ],
    );
    const gameResultId = inserted.rows[0].id;

    const deckTerms = await pool.query(
      'SELECT id, ru FROM terms WHERE deck_id = $1 ORDER BY random() LIMIT 10',
      [deckId],
    );
    const categoriesByGame = {
      case: ['case:gen', 'case:acc', 'case:dat', 'case:prep', 'case:ins'],
      stress: ['stress'],
      hanzi: ['hanzi'],
      ortho: ['ortho'],
      sentence: ['sentence:acc', 'sentence:prep'],
      numeral: ['numeral'],
    };
    const categories = categoriesByGame[sample.game] || [sample.game];
    for (let index = 0; index < deckTerms.rows.length; index += 1) {
      const term = deckTerms.rows[index];
      const isCorrect = index < sample.score;
      await pool.query(
        `INSERT INTO game_answers
           (user_id, game_result_id, term_id, game_type, category, is_correct,
            chosen, correct, duration_ms, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, now() - ($10 || ' days')::interval)`,
        [
          studentId,
          gameResultId,
          term.id,
          sample.game,
          categories[index % categories.length],
          isCorrect,
          isCorrect ? term.ru : 'неверный вариант',
          term.ru,
          4000 + index * 350,
          sample.daysAgo,
        ],
      );
    }
    await pool.query(
      `INSERT INTO statistics
         (user_id, date, games_played, game_points, time_spent_minutes)
       VALUES ($1, CURRENT_DATE - $2::int, 1, $3, $4)
       ON CONFLICT (user_id, date) DO UPDATE SET
         games_played = statistics.games_played + 1,
         game_points = statistics.game_points + EXCLUDED.game_points,
         time_spent_minutes = statistics.time_spent_minutes + EXCLUDED.time_spent_minutes`,
      [studentId, sample.daysAgo, sample.score * 10, Math.round(sample.duration / 60)],
    );
  }

  let termCount = 0;
  if (!hasActivity) {
    const terms = await pool.query(
      `SELECT id FROM terms
       WHERE deck_id = ANY($1::bigint[])
       ORDER BY id ASC
       LIMIT 24`,
      [deckIds],
    );
    termCount = terms.rowCount;
    for (const term of terms.rows) {
      await pool.query(
        `INSERT INTO progress
           (user_id, term_id, ease_factor, interval_days, repetitions, last_reviewed, next_review)
         VALUES ($1, $2, 2.5, 6, 2, now() - interval '2 days', now() + interval '4 days')
         ON CONFLICT (user_id, term_id) DO NOTHING`,
        [studentId, term.id],
      );
    }
  }

  const groupResult = await pool.query(
    `INSERT INTO groups (teacher_id, name, join_code)
     VALUES ($1, 'Демо-группа ИТ-1', 'DEMO01')
     ON CONFLICT (join_code) DO NOTHING
     RETURNING id`,
    [teacherId],
  );
  const groupId =
    groupResult.rows[0]?.id ||
    (
      await pool.query('SELECT id FROM groups WHERE join_code = $1', ['DEMO01'])
    ).rows[0].id;

  await pool.query(
    `INSERT INTO group_members (group_id, student_id)
     VALUES ($1, $2)
     ON CONFLICT (group_id, student_id) DO NOTHING`,
    [groupId, studentId],
  );

  const hasAssignment = await pool.query(
    'SELECT 1 FROM assignments WHERE group_id = $1 AND title = $2 LIMIT 1',
    [groupId, 'Спринт: основы IT'],
  );
  if (deckIds[0]) {
    const games = ['case', 'hanzi', 'stress'];
    if (hasAssignment.rowCount === 0) {
      await pool.query(
        `INSERT INTO assignments
           (group_id, deck_id, title, description, required_games, game_types, due_at, created_at)
         VALUES ($1, $2, $3, $4, 2, $5, now() + interval '7 days', now() - interval '5 days')`,
        [
          groupId,
          deckIds[0],
          'Спринт: основы IT',
          'Пройдите минимум 2 игры по словарю «Основы IT»',
          games,
        ],
      );
    } else {
      await pool.query(
        `UPDATE assignments SET game_types = $3
         WHERE group_id = $1 AND title = $2`,
        [groupId, 'Спринт: основы IT', games],
      );
    }
  }

  console.log(`✓ Демо-активность студента: ${samples.length} игровых сессий, ${termCount} повторённых терминов`);
  console.log('✓ Демо-группа: DEMO01, задание «Спринт: основы IT»');
}

async function seedDeck(teacherId, deckData) {
  const existing = await pool.query(
    'SELECT id FROM decks WHERE owner_id = $1 AND title = $2',
    [teacherId, deckData.title],
  );
  if (existing.rowCount > 0) {
    const count = await pool.query(
      'SELECT COUNT(*)::int AS count FROM terms WHERE deck_id = $1',
      [existing.rows[0].id],
    );
    console.log(`↷ Словарь «${deckData.title}» уже есть (${count.rows[0].count} терминов)`);
    return existing.rows[0].id;
  }

  const deckResult = await pool.query(
    `INSERT INTO decks (owner_id, title, description, level, is_public)
     VALUES ($1, $2, $3, $4, true)
     RETURNING *`,
    [teacherId, deckData.title, deckData.description, deckData.level],
  );
  const deck = deckResult.rows[0];

  let imported = 0;
  for (const ru of deckData.terms) {
    if (!glossary[ru]) {
      console.warn(`  ! Нет термина в глоссарии: ${ru}`);
      continue;
    }
    const term = await insertTerm(pool, deck.id, { ru, source: 'seed' });
    if (term) imported += 1;
  }
  console.log(`✓ Словарь «${deck.title}»: ${imported} терминов`);
  return deck.id;
}

export async function seed() {
  await migrate();

  const teacher = await upsertUser(
    'teacher@linguflow.local',
    'teacher123',
    'Преподаватель',
    'teacher',
  );
  const student = await upsertUser(
    'student@linguflow.local',
    'student123',
    'Студент',
    'student',
  );

  console.log(`✓ Преподаватель: ${teacher.email} / teacher123`);
  console.log(`✓ Студент: ${student.email} / student123`);

  const deckIds = [];
  for (const deck of DECKS) {
    deckIds.push(await seedDeck(teacher.id, deck));
  }

  await seedDemoActivity(teacher.id, student.id, deckIds);

  const totals = await pool.query('SELECT COUNT(*)::int AS count FROM terms');
  console.log(`\n✅ Готово. Всего терминов в базе: ${totals.rows[0].count}`);
}

if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  seed()
    .then(() => pool.end())
    .catch((error) => {
      console.error('❌ Ошибка seed:', error);
      pool.end();
      process.exit(1);
    });
}
