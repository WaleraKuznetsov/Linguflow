import { shuffle, pickRandom } from './text.js';

export const SORTING_CATEGORIES = [
  { id: 'data', ru: 'Данные и БД', zh: '数据与数据库', icon: 'Database' },
  { id: 'network', ru: 'Сети', zh: '网络', icon: 'Network' },
  { id: 'code', ru: 'Код и разработка', zh: '编程与开发', icon: 'Code2' },
  { id: 'security', ru: 'Безопасность', zh: '安全', icon: 'ShieldCheck' },
];

const KEYWORDS = {
  data: [
    'база данных', 'таблица', 'запись', 'индекс', 'строка', 'массив',
    'дерево', 'граф', 'структура', 'число', 'значение', 'хранилище',
    'очередь', 'кэш', 'буфер', 'файл',
  ],
  network: [
    'сервер', 'клиент', 'сеть', 'канал', 'протокол', 'адрес', 'порт',
    'домен', 'хост', 'шлюз', 'маршрут', 'трафик', 'соединение', 'нагрузка',
  ],
  code: [
    'программа', 'приложение', 'код', 'функция', 'метод', 'класс', 'объект',
    'переменная', 'условие', 'цикл', 'алгоритм', 'интерфейс', 'модуль',
    'компонент', 'библиотека', 'фреймворк', 'плагин', 'шаблон', 'сборка',
    'версия', 'компилятор', 'интерпретатор', 'отладчик', 'рефакторинг',
    'пакет', 'зависимость', 'парсер', 'сниппет', 'фрагмент',
  ],
  security: [
    'уязвимость', 'атака', 'защита', 'шифрование', 'доступ', 'права',
    'роль', 'аккаунт', 'пароль', 'токен', 'сессия', 'авторизация',
    'аутентификация', 'сертификат',
  ],
};

const LOOKUP = new Map();
for (const [category, words] of Object.entries(KEYWORDS)) {
  for (const word of words) LOOKUP.set(word, category);
}

function normalize(text) {
  return String(text ?? '')
    .replace(/\u0301/g, '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/\s+/g, ' ')
    .trim();
}

export function classifyTerm(term) {
  if (!term) return null;
  const ru = normalize(term.ru);
  return LOOKUP.get(ru) || null;
}

export function sortingCategories(terms) {
  const buckets = new Map();
  for (const term of terms || []) {
    if (!String(term.zh || '').trim()) continue;
    const category = classifyTerm(term);
    if (!category) continue;
    if (!buckets.has(category)) buckets.set(category, []);
    buckets.get(category).push(term);
  }
  return SORTING_CATEGORIES.map((meta) => ({
    ...meta,
    terms: buckets.get(meta.id) || [],
  })).filter((meta) => meta.terms.length > 0);
}

export function canPlaySorting(terms, perCategory = 2) {
  const ready = sortingCategories(terms).filter((meta) => meta.terms.length >= perCategory);
  return ready.length >= 2 && ready.length * perCategory >= 4;
}

export function buildSortingRound(terms, { perCategory = 2, seed } = {}) {
  void seed;
  const available = sortingCategories(terms);
  const usable = available.filter((meta) => meta.terms.length >= perCategory);
  if (usable.length < 2) {
    return { categories: [], cards: [] };
  }

  const chosen = [];
  const cards = [];
  for (const meta of usable) {
    const picks = shuffle(meta.terms).slice(0, perCategory);
    chosen.push({ id: meta.id, ru: meta.ru, zh: meta.zh, icon: meta.icon });
    for (const term of picks) {
      cards.push({
        id: `card:${term.id}`,
        termId: term.id,
        term,
        category: meta.id,
        zh: term.zh,
        ru: term.ru,
        en: term.en || '',
      });
    }
  }

  return { categories: chosen, cards: shuffle(cards) };
}

export function filterSortingTerms(terms) {
  const ready = sortingCategories(terms);
  if (!ready.length) return [];
  return ready.flatMap((meta) => meta.terms);
}

export { pickRandom };
