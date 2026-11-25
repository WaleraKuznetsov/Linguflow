---
name: linguflow-project
description: Основной контекст, стек и структура проекта LinguFlow
---

# LinguFlow

## Tech Stack

- Frontend: React 19, Vite 7, Tailwind CSS 4, shadcn/base-ui, Recharts.
- Backend: Node.js, Express 5, JWT, bcryptjs, zod, multer.
- Database: PostgreSQL 16, драйвер `pg`.
- Языковые данные: `russian-nouns-js`, `pinyin-pro`, локальные JSON-глоссарии.
- Импорт/экспорт: `csv-parse`, `exceljs`.
- Тесты: `node --test` (`tests/`).

## Structure

- `src/App.jsx` — корневой компонент и маршрутизация.
- `src/context/` — Auth, Decks, Language, Confirm, Toast.
- `src/components/` — общие компоненты, карточки, статистика.
- `src/views/` — страницы студента и преподавателя.
- `src/games/` — игровые экраны и локализация подсказок.
- `src/lib/games/` — генераторы заданий.
- `src/i18n/translations.js` — русские и китайские строки интерфейса.
- `server/` — Express API, маршруты, middleware, сервисы, БД.
- `server/data/` — IT-глоссарий и англо-русский глоссарий.
- `tests/` — серверные тесты.
- `diploma/` — генератор DOCX для главы ВКР.

## Commands

- `npm start` — API и Vite одновременно.
- `npm run api` — только Express на `:3001`.
- `npm run dev` — только Vite на `:5173`.
- `npm run check:env` — проверка окружения и PostgreSQL.
- `npm run lint`, `npm test`, `npm run build`.

## Entities

- User — студент или преподаватель, роль и хеш пароля.
- Deck — словарь преподавателя, статус публикации.
- Term — русский термин, китайский иероглиф, пиньинь, морфология, примеры.
- Group — группа студентов с кодом присоединения.
- Assignment — задание с дедлайном и выбранными играми.
- GameResult — результат попытки, ошибка и контекст задания.

## Rules

- Следуйте `AGENTS.md` в корне проекта.
- Не коммитьте `.env`, `node_modules/`, `dist/`, `backups/`, `server/uploads/`.
