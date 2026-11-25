# Отчёт по настройке ИИ-агента в проекте LinguFlow

## 1. Задание

Нужно было:

- установить и попробовать ИИ-агента;
- дать агенту небольшое задание по теме работы;
- подготовить `AGENTS.md` с правилами для агента;
- описать установку и тесты, приложить скриншоты;
- подключить агента к git и настроить коммиты по команде;
- разместить проект в публичном репозитории.

## 2. Что использовано

- **Агент:** opencode 1.19.5.
- **Модель:** DeepSeek V4 Pro, идентификатор `routerai/deepseek/deepseek-v4-pro-0813`.
- **Провайдер:** RouterAI, OpenAI-совместимый API.
- **Node.js:** 20.20.2, npm 10.8.2.
- **Репозиторий:** `https://github.com/WaleraKuznetsov/Linguflow.git`, ветка `main`.

Проект использует локальный Express API и PostgreSQL, поэтому агент проверяет не только
код, но и окружение: переменные, глоссарии и подключение к базе.

## 3. Установка агента

### 3.1. Установка opencode

Linux/macOS:

```bash
curl -fsSL https://opencode.ai/install | bash
```

Альтернативный вариант через npm:

```bash
npm install -g opencode-ai
```

Проверка:

```bash
opencode --version
```

Ожидаемый результат: `1.19.5` или более новая версия.

### 3.2. Подключение модели DeepSeek V4 Pro

Провайдер настраивается в глобальном конфиге opencode
(`~/.config/opencode/opencode.jsonc`). Ключ хранится в переменной окружения
`ROUTERAI_API_KEY` и не попадает в репозиторий.

Пример конфигурации:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "provider": {
    "routerai": {
      "name": "RouterAI",
      "npm": "@ai-sdk/openai-compatible",
      "options": {
        "baseURL": "https://routerai.ru/api/v1",
        "apiKey": "{env:ROUTERAI_API_KEY}"
      },
      "models": {
        "deepseek/deepseek-v4-pro-0813": {
          "name": "DeepSeek V4 Pro",
          "tool_call": true
        }
      }
    }
  },
  "model": "routerai/deepseek/deepseek-v4-pro-0813"
}
```

После изменения конфигурации нужно перезапустить opencode: конфиг читается при старте.

### 3.3. Запуск в проекте

```bash
cd /root/projects/pr2
opencode
```

Агент читает `AGENTS.md` и правила из `opencode.json`, после чего может выполнять
команды, проверять код и готовить коммиты.

## 4. Файл AGENTS.md

````markdown
# AGENTS.md — LinguFlow

Инструкции для ИИ-агентов, работающих с репозиторием LinguFlow. Файл обязателен для
opencode и совместимых агентов. Если правило противоречит прямой просьбе пользователя,
уточните действие, а не выполняйте его молча.

## О проекте

LinguFlow — веб-приложение для игровой адаптации китайских студентов IT-направления
к русской профессиональной терминологии на основе словарей преподавателя.

Основные сценарии:

- преподаватель создаёт словарь, добавляет термины, публикует его и выдаёт задания группе;
- студент проходит диагностику, играет в мини-игры, получает двуязычные подсказки и статистику;
- автозаполнение подставляет китайский перевод из локального глоссария, падежи и род,
  пиньинь и ударение;
- сервер проверяет роли и владельца словаря, результаты и задания хранятся в PostgreSQL.

## Стек

- Frontend: React 19, Vite 7, Tailwind CSS 4, shadcn/base-ui, Recharts.
- Backend: Node.js, Express 5, JWT, bcryptjs, zod, multer.
- Database: PostgreSQL 16, драйвер `pg`.
- Языковые данные: `russian-nouns-js`, `pinyin-pro`, локальные JSON-глоссарии.
- Импорт/экспорт: `csv-parse`, `exceljs`.
- Аудио: загруженные файлы и Web Speech API.
- Тесты: встроенный `node --test` (`tests/`).
- Документация главы ВКР: `diploma/`, генератор `diploma/generate_v2.js`.

## Структура

- `src/` — React-приложение, страницы, компоненты, игры, i18n.
- `server/` — Express API, маршруты, middleware, сервисы, миграции и seed.
- `server/data/` — русско-китайский и англо-русский глоссарии.
- `tests/` — серверные тесты.
- `diploma/` — DOCX-глава и скрипт её генерации.
- `docs/ai-agent/` — отчёт по настройке ИИ-агента и скриншоты.
- `.opencode/` — команды и навыки opencode.
- `backups/`, `server/uploads/`, `dist/`, `node_modules/` — локальные артефакты, не коммитить.

## Команды

```bash
npm install
npm start            # API + Vite
npm run api          # только Express на :3001
npm run dev          # только Vite на :5173
npm run db:reset     # пересоздать схему и демо-данные (разрушительно)
npm run check:env    # проверить Node, .env, глоссарии и подключение к PostgreSQL
npm run lint
npm test
npm run build
```

Перед коммитом, если изменения затрагивают код, выполните `npm run lint` и `npm test`.
Для изменений только в документации достаточно проверить `git diff` и корректность Markdown.

## Правила кода

- Соблюдайте существующий стиль: ES-модули, функциональные компоненты, хуки.
- Не добавляйте комментарии, если об этом не просили.
- Не меняйте схему БД без миграции в `server/db/`.
- Не удаляйте пользовательские данные и не выполняйте `npm run db:reset` без явного разрешения.
- Не добавляйте новые зависимости без необходимости; сначала проверьте `package.json`.
- Тексты интерфейса и документации — на русском; имена переменных и функций — на английском.
- Для китайского интерфейса используйте существующий `src/i18n/translations.js`,
  не дублируйте строки в компонентах.

## Безопасность

- Никогда не читайте, не изменяйте и не коммитьте `.env`, `.env.local` и другие файлы с секретами.
- В примерах используйте только заглушки: `change-me`, `<token>`, `postgres:postgres@localhost`.
- Не выводите JWT, пароли, API-ключи и строки подключения в чат или логи.
- Пароли хранятся только в виде хешей; права проверяются на сервере, не только в UI.
- Перед коммитом проверьте `git status` и убедитесь, что в индекс не попали
  `node_modules/`, `dist/`, `backups/`, `server/uploads/`, `.env` и локальные БД.

## Git и коммиты

- Основная ветка: `main`. Удалённый репозиторий: `origin`
  (`https://github.com/WaleraKuznetsov/Linguflow.git`).
- Коммитьте только по явной просьбе пользователя.
- Не выполняйте `git push` без отдельной явной команды.
- Сообщения коммитов — Conventional Commits на английском:
  `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`.
- Сначала посмотрите `git status --short`, `git diff` и `git log --oneline -5`.
- Добавляйте файлы явными путями (`git add src/... server/...`), а не `git add .` вслепую.
- Не переписывайте историю (`rebase`, `amend`, `push --force`) без разрешения.
- Не создавайте пустые коммиты и не коммитьте сгенерированные артефакты.

## Автоматический коммит по команде

В проекте настроены:

- `opencode.json` — разрешает агенту `git status/diff/log/show/branch/add/commit`
  и проверки `npm run lint`, `npm test`, `npm run build`, `npm run check:env`;
  `git push` требует подтверждения; `git reset` и `git clean` запрещены.
- `.opencode/command/commit.md` — команда `/commit`: агент сам смотрит изменения,
  проверяет отсутствие секретов, группирует файлы и создаёт коммит.

Порядок работы агента при `/commit`:

1. `git status --short`, `git diff`, `git log --oneline -5`.
2. Исключить секреты и артефакты.
3. При необходимости выполнить проверки.
4. `git add` только нужных файлов.
5. `git commit` с осмысленным сообщением.
6. Показать `git log --oneline -5` и `git status --short`.
7. Не пушить без команды пользователя.

## Definition of done

- Изменения соответствуют задаче и не затрагивают лишние файлы.
- `npm run lint` и `npm test` проходят, если менялся код.
- Секреты и локальные артефакты не попали в git.
- Документация обновлена, если изменилось поведение или команды.
- Пользователь получил краткий отчёт: что изменено, как проверено, что осталось сделать.
````

## 5. Подключение к git

```bash
git remote -v
# origin  https://github.com/WaleraKuznetsov/Linguflow.git (fetch)
# origin  https://github.com/WaleraKuznetsov/Linguflow.git (push)

git branch -M main
git config user.name "WaleraKuznetsov"
git config user.email "WaleraKuznetsov@users.noreply.github.com"
```

Коммиты, созданные при выполнении задания:

- `7685990` — `feat: migrate to local Express and PostgreSQL backend`;
- `4795f08` — `docs: add diploma chapter generator and documents`;
- `7f4915e` — `docs: add AI agent instructions and commit automation`;
- `46c6fcc` — слияние с удалённой веткой `origin/main`.

Для отправки изменений:

```bash
git push -u origin main
```

Пуш выполнен: ветка `main` отправлена в `origin/main`, HEAD — `46c6fcc`.
Репозиторий публичный: <https://github.com/WaleraKuznetsov/Linguflow>.

При HTTPS GitHub попросит не пароль, а **personal access token**. Токен не хранится
в репозитории и не должен попадать в код.

## 6. Настройка автоматического коммита

### 6.1. Разрешения агента

Файл `opencode.json` в корне проекта:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "instructions": ["AGENTS.md"],
  "permission": {
    "bash": {
      "*": "ask",
      "git status*": "allow",
      "git diff*": "allow",
      "git log*": "allow",
      "git show*": "allow",
      "git branch*": "allow",
      "git add*": "allow",
      "git commit*": "allow",
      "git push*": "ask",
      "git reset*": "deny",
      "git clean*": "deny",
      "npm run lint*": "allow",
      "npm test*": "allow",
      "npm run build*": "allow",
      "npm run check:env*": "allow"
    }
  }
}
```

Правила применяются по принципу «последнее совпадение важнее»: `push` требует
подтверждения, `reset` и `clean` запрещены.

### 6.2. Команда `/commit`

Файл `.opencode/command/commit.md`:

```markdown
---
description: Подготовить и создать git-коммит по текущим изменениям
agent: build
---

Ты — агент проекта LinguFlow. Пользователь просит закоммитить изменения.

1. Выполни `git status --short`, `git diff` (для изменённых файлов) и `git log --oneline -5`.
2. Проверь, что в коммит не попадут секреты и артефакты: `.env`, `.env.local`,
   `node_modules/`, `dist/`, `backups/`, `server/uploads/`, локальные БД.
3. Если менялся код, выполни `npm run lint` и `npm test`. Если менялась только
   документация, проверь `git diff` и корректность Markdown.
4. Сгруппируй изменения по смыслу. При необходимости сделай несколько коммитов.
5. Сообщения — Conventional Commits на английском: `feat:`, `fix:`, `docs:`,
   `test:`, `refactor:`, `chore:`.
6. Добавляй файлы явными путями (`git add <paths>`), не используй `git add .` вслепую.
7. Создай коммит. Не выполняй `git push` без явной команды пользователя.
8. Покажи `git log --oneline -5` и итоговый `git status --short`.
```

После сохранения конфигурации и команды нужно перезапустить opencode.

## 7. Тестовое задание агента

**Задание:** добавить проверку окружения проекта и документировать её.

Агент выполнил:

1. Создал `scripts/check-env.js`.
2. Добавил команду `npm run check:env` в `package.json`.
3. Обновил `README.md`.
4. Создал `AGENTS.md`, `opencode.json` и команду `/commit`.
5. Подготовил отчёт и скриншоты.

Результаты проверок:

```text
npm run check:env  -> 11 проверок, ошибок нет
npm run lint       -> 0 ошибок
npm test           -> 25 тестов, 25 прошли
npm run build      -> сборка успешна
```

## 8. Скриншоты

![Версии opencode и модели](screenshots/01-opencode-version.svg)

![Подключение к git](screenshots/02-git-remote.svg)

![Проверка окружения](screenshots/03-check-env.svg)

![История коммитов](screenshots/04-git-log.svg)

![Команда /commit и разрешения](screenshots/05-commit-command.svg)

## 9. Ограничения

- Для `git push` нужен personal access token или настроенный SSH-ключ. В репозитории
  нет токенов и ключей.
- Скриншоты подготовлены как SVG-снимки терминала из реального вывода команд.
  Если требуется растровый PNG, откройте SVG и экспортируйте в PNG либо сделайте
  снимок окна терминала.
- Конфигурация провайдера и модели хранится в глобальном конфиге opencode, а не в
  репозитории. В проекте зафиксированы только правила агента и разрешения.
- После изменения `opencode.json`, `AGENTS.md` или команды `/commit` нужно
  перезапустить opencode.
