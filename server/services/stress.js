import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const COMBINING_ACUTE = '\u0301';
const VOWELS = 'аеёиоуыэюяАЕЁИОУЫЭЮЯ';

export const glossary = JSON.parse(
  readFileSync(join(__dirname, '..', 'data', 'it-glossary.json'), 'utf-8'),
);

const GLOSSARY_NORMALIZED = Object.fromEntries(
  Object.entries(glossary).map(([key, value]) => [
    key.trim().toLowerCase().replace(/ё/g, 'е'),
    value,
  ]),
);

export function lookupGlossary(ru) {
  if (!ru) return null;
  const key = String(ru).trim().toLowerCase();
  return glossary[key] || GLOSSARY_NORMALIZED[key.replace(/ё/g, 'е')] || null;
}

export function stripStress(text) {
  return String(text || '').replace(/\u0301/g, '');
}

export function vowelIndices(word) {
  const indices = [];
  for (let i = 0; i < word.length; i += 1) {
    if (VOWELS.includes(word[i])) indices.push(i);
  }
  return indices;
}

export function markVowel(word, charIndex) {
  if (charIndex < 0 || charIndex >= word.length) return word;
  return `${word.slice(0, charIndex + 1)}${COMBINING_ACUTE}${word.slice(charIndex + 1)}`;
}

export function normalizeStress(input, plain) {
  if (!input) return null;
  const raw = String(input).trim();
  if (raw.includes(COMBINING_ACUTE)) return raw;

  // Если ударение передали цифрой — номер гласной (1-based) или индексом.
  if (/^\d+$/.test(raw)) {
    const index = Number(raw) - 1;
    const vowels = vowelIndices(plain || '');
    if (vowels[index] !== undefined) return markVowel(plain, vowels[index]);
    return null;
  }

  // Если передали «гласная в верхнем регистре» — деплой -> деплОй
  const lower = raw.toLowerCase();
  if (plain && lower === plain.toLowerCase() && raw !== lower) {
    for (let i = 0; i < raw.length; i += 1) {
      if (/[АЕЁИОУЫЭЮЯ]/.test(raw[i])) {
        return markVowel(plain, i);
      }
    }
  }

  return null;
}

/**
 * Автоматическая расстановка ударения, если его нет в словаре.
 * Эвристика: односложные не отмечаем, иначе — предпоследний слог.
 */
export function autoStress(ru) {
  const word = stripStress(ru).trim();
  if (!word) return null;
  if (word.includes(' ')) return null;
  const vowels = vowelIndices(word);
  if (vowels.length <= 1) return word;
  const target = vowels[Math.max(0, vowels.length - 2)];
  return markVowel(word, target);
}

export function resolveStress(ru, providedStress) {
  const normalized = normalizeStress(providedStress, stripStress(ru));
  if (normalized) return normalized;
  const entry = lookupGlossary(ru);
  if (entry?.stress) return entry.stress;
  return autoStress(ru);
}

export function stressVariants(stressed) {
  if (!stressed) return [];
  const plain = stripStress(stressed);
  const vowels = vowelIndices(plain);
  if (vowels.length <= 1) return [plain];
  return vowels.map((index) => markVowel(plain, index));
}
