-- LinguFlow / PostgreSQL schema
-- Локальная база для приложения адаптации китайских студентов к русской IT-терминологии

CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'teacher')),
  avatar_style TEXT NOT NULL DEFAULT 'initials',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_login TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS decks (
  id BIGSERIAL PRIMARY KEY,
  owner_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  level TEXT,
  is_public BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS terms (
  id BIGSERIAL PRIMARY KEY,
  deck_id BIGINT NOT NULL REFERENCES decks(id) ON DELETE CASCADE,
  ru TEXT NOT NULL,
  en TEXT,
  pos TEXT NOT NULL DEFAULT 'noun' CHECK (pos IN ('noun', 'verb', 'adj', 'phrase')),
  gender TEXT CHECK (gender IN ('m', 'f', 'n')),
  indeclinable BOOLEAN NOT NULL DEFAULT false,
  plurale_tantum BOOLEAN NOT NULL DEFAULT false,
  zh TEXT,
  pinyin TEXT,
  stress TEXT,
  case_forms JSONB,
  plural JSONB,
  aspect TEXT CHECK (aspect IN ('perfective', 'imperfective')),
  aspect_pair JSONB,
  example_ru TEXT,
  example_zh TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  audio_url TEXT,
  status TEXT NOT NULL DEFAULT 'published'
    CHECK (status IN ('published', 'draft', 'needs_review')),
  source TEXT NOT NULL DEFAULT 'manual',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (deck_id, ru)
);

-- Миграции для баз, созданных до расширения схемы
ALTER TABLE terms ADD COLUMN IF NOT EXISTS en TEXT;
ALTER TABLE terms ADD COLUMN IF NOT EXISTS audio_url TEXT;
ALTER TABLE terms ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'published';

CREATE TABLE IF NOT EXISTS progress (
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  term_id BIGINT NOT NULL REFERENCES terms(id) ON DELETE CASCADE,
  ease_factor REAL NOT NULL DEFAULT 2.5,
  interval_days INTEGER NOT NULL DEFAULT 0,
  repetitions INTEGER NOT NULL DEFAULT 0,
  last_reviewed TIMESTAMPTZ,
  next_review TIMESTAMPTZ,
  PRIMARY KEY (user_id, term_id)
);

CREATE TABLE IF NOT EXISTS statistics (
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  cards_learned INTEGER NOT NULL DEFAULT 0,
  cards_reviewed INTEGER NOT NULL DEFAULT 0,
  time_spent_minutes INTEGER NOT NULL DEFAULT 0,
  games_played INTEGER NOT NULL DEFAULT 0,
  game_points INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, date)
);

CREATE TABLE IF NOT EXISTS game_results (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  deck_id BIGINT REFERENCES decks(id) ON DELETE SET NULL,
  game_type TEXT NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL DEFAULT 0,
  duration_sec INTEGER NOT NULL DEFAULT 0,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS game_answers (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_result_id BIGINT REFERENCES game_results(id) ON DELETE CASCADE,
  term_id BIGINT REFERENCES terms(id) ON DELETE SET NULL,
  game_type TEXT NOT NULL,
  category TEXT,
  is_correct BOOLEAN NOT NULL,
  chosen TEXT,
  correct TEXT,
  duration_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS groups (
  id BIGSERIAL PRIMARY KEY,
  teacher_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  join_code TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS group_members (
  group_id BIGINT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  student_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, student_id)
);

CREATE TABLE IF NOT EXISTS assignments (
  id BIGSERIAL PRIMARY KEY,
  group_id BIGINT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  deck_id BIGINT NOT NULL REFERENCES decks(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  required_games INTEGER NOT NULL DEFAULT 1,
  game_types TEXT[] NOT NULL DEFAULT '{}',
  due_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_decks_owner_id ON decks(owner_id);
CREATE INDEX IF NOT EXISTS idx_terms_deck_id ON terms(deck_id);
CREATE INDEX IF NOT EXISTS idx_terms_status ON terms(status);
CREATE INDEX IF NOT EXISTS idx_progress_user_id ON progress(user_id);
CREATE INDEX IF NOT EXISTS idx_progress_next_review ON progress(next_review);
CREATE INDEX IF NOT EXISTS idx_statistics_user_id ON statistics(user_id);
CREATE INDEX IF NOT EXISTS idx_game_results_user_id ON game_results(user_id);
CREATE INDEX IF NOT EXISTS idx_game_results_deck_id ON game_results(deck_id);
CREATE INDEX IF NOT EXISTS idx_game_answers_user_id ON game_answers(user_id);
CREATE INDEX IF NOT EXISTS idx_game_answers_term_id ON game_answers(term_id);
CREATE INDEX IF NOT EXISTS idx_game_answers_category ON game_answers(category);
CREATE INDEX IF NOT EXISTS idx_group_members_student ON group_members(student_id);
CREATE INDEX IF NOT EXISTS idx_assignments_group ON assignments(group_id);

-- Миграции для заданий, созданных до выбора конкретных игр
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS game_types TEXT[] NOT NULL DEFAULT '{}';
UPDATE assignments
SET game_types = ARRAY[
  'case', 'stress', 'hanzi', 'aspect', 'ortho',
  'sentence', 'numeral', 'listening', 'pairs', 'errorfind'
]
WHERE cardinality(game_types) = 0;
