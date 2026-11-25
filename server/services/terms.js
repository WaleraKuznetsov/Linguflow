import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { buildMorphology, detectGender } from './morphology.js';
import { glossary, lookupGlossary, resolveStress, stripStress } from './stress.js';
import { toPinyin } from './pinyin.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const EN_GLOSSARY = JSON.parse(
  readFileSync(join(__dirname, '..', 'data', 'en-glossary.json'), 'utf-8'),
);
const EN_NORMALIZED = Object.fromEntries(
  Object.entries(EN_GLOSSARY).map(([key, value]) => [
    key.trim().toLowerCase().replace(/ё/g, 'е'),
    value,
  ]),
);

function lookupEnglish(ru) {
  const key = String(ru || '').trim().toLowerCase();
  return EN_GLOSSARY[key] || EN_NORMALIZED[key.replace(/ё/g, 'е')] || null;
}

function buildExampleZh(zh) {
  if (!zh) return null;
  return `「${zh}」是常见的 IT 术语。`;
}

function buildExampleRu(ru, pos) {
  if (!ru) return null;
  if (pos === 'verb') return `Разработчик может ${ru} код.`;
  if (pos === 'adj') return `Это ${ru} интерфейс.`;
  if (pos === 'phrase') return `В проекте используется ${ru}.`;
  return `«${ru}» — это важный IT-термин.`;
}

export function normalizeStatus(value) {
  const raw = String(value || '').trim().toLowerCase();
  if (['published', 'draft', 'needs_review'].includes(raw)) return raw;
  if (['опубликован', 'готов', 'ok'].includes(raw)) return 'published';
  if (['черновик', 'draft'].includes(raw)) return 'draft';
  if (['проверить', 'review', 'needs review'].includes(raw)) return 'needs_review';
  return null;
}

const POS_VALUES = new Set(['noun', 'verb', 'adj', 'phrase']);

export function normalizePos(value) {
  if (!value) return 'noun';
  const raw = String(value).trim().toLowerCase();
  if (POS_VALUES.has(raw)) return raw;
  if (['сущ', 'существительное', 'noun'].includes(raw)) return 'noun';
  if (['глагол', 'verb'].includes(raw)) return 'verb';
  if (['прил', 'прилагательное', 'adj'].includes(raw)) return 'adj';
  if (['фраза', 'словосочетание', 'phrase'].includes(raw)) return 'phrase';
  return 'noun';
}

export function normalizeGender(value) {
  if (!value) return null;
  const raw = String(value).trim().toLowerCase();
  if (['m', 'м', 'муж', 'мужской', 'masculine'].includes(raw)) return 'm';
  if (['f', 'ж', 'жен', 'женский', 'feminine'].includes(raw)) return 'f';
  if (['n', 'с', 'ср', 'средний', 'neuter'].includes(raw)) return 'n';
  return null;
}

function normalizeFlags(value) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value === 'boolean') return value;
  const raw = String(value).trim().toLowerCase();
  if (['1', 'true', 'да', 'yes', 'y'].includes(raw)) return true;
  if (['0', 'false', 'нет', 'no', 'n'].includes(raw)) return false;
  return null;
}

export function buildTermData(input) {
  const ru = stripStress(String(input.ru || '').trim()).replace(/\s+/g, ' ');
  if (!ru) throw new Error('Русский термин обязателен');

  const glossaryEntry = lookupGlossary(ru) || {};
  const pos = normalizePos(input.pos || glossaryEntry.pos);
  const indeclinable =
    normalizeFlags(input.indeclinable) ?? Boolean(glossaryEntry.indeclinable);
  const pluraleTantum =
    normalizeFlags(input.plurale_tantum) ?? Boolean(glossaryEntry.plurale_tantum);

  let gender = normalizeGender(input.gender) || glossaryEntry.gender || null;
  if (!gender && (pos === 'noun' || pos === 'phrase')) {
    gender = detectGender(ru);
  }
  if (pos !== 'noun' && pos !== 'phrase') gender = null;

  const en = String(input.en || '').trim() || lookupEnglish(ru) || null;
  const zh = String(input.zh || glossaryEntry.zh || '').trim() || null;
  const pinyinValue =
    String(input.pinyin || '').trim() || toPinyin(zh) || null;
  const stress =
    resolveStress(ru, input.stress || glossaryEntry.stress) || null;
  const status =
    normalizeStatus(input.status) || (zh ? 'published' : 'needs_review');

  const aspect =
    input.aspect || glossaryEntry.aspect || (input.aspect_pair ? 'imperfective' : null);
  const aspectPair = input.aspect_pair || glossaryEntry.aspect_pair || null;
  const exampleRu = String(input.example_ru || glossaryEntry.example_ru || '').trim()
    || buildExampleRu(ru, pos);
  const exampleZh =
    String(input.example_zh || glossaryEntry.example_zh || '').trim()
    || buildExampleZh(zh);

  const morphology = buildMorphology({
    ru,
    pos,
    gender,
    indeclinable,
    plurale_tantum: pluraleTantum,
  });

  return {
    ru,
    en,
    pos,
    gender,
    indeclinable,
    plurale_tantum: pluraleTantum,
    zh,
    pinyin: pinyinValue,
    stress,
    case_forms: input.case_forms || morphology.case_forms,
    plural: input.plural || morphology.plural,
    aspect,
    aspect_pair: aspectPair,
    example_ru: exampleRu,
    example_zh: exampleZh,
    tags: Array.isArray(input.tags) ? input.tags : [],
    status,
    source: input.source || 'manual',
  };
}

const INSERT_FIELDS = [
  'ru',
  'en',
  'pos',
  'gender',
  'indeclinable',
  'plurale_tantum',
  'zh',
  'pinyin',
  'stress',
  'case_forms',
  'plural',
  'aspect',
  'aspect_pair',
  'example_ru',
  'example_zh',
  'tags',
  'status',
  'source',
];

export async function insertTerm(client, deckId, input) {
  const data = buildTermData(input);
  const values = INSERT_FIELDS.map((field) => data[field]);
  const placeholders = INSERT_FIELDS.map((_, index) => `$${index + 2}`);
  const result = await client.query(
    `INSERT INTO terms (deck_id, ${INSERT_FIELDS.join(', ')})
     VALUES ($1, ${placeholders.join(', ')})
     ON CONFLICT (deck_id, ru) DO NOTHING
     RETURNING *`,
    [deckId, ...values],
  );
  return result.rows[0] || null;
}

export function glossaryStats() {
  return {
    terms: Object.keys(glossary).length,
    englishTerms: Object.keys(EN_GLOSSARY).length,
    topics: ['Основы IT', 'Разработка и DevOps', 'Процессы и безопасность'],
    source: 'server/data/it-glossary.json',
  };
}

export function termToJson(row) {
  if (!row) return null;
  return {
    ...row,
    tags: row.tags || [],
  };
}
