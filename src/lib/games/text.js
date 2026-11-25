const COMBINING_ACUTE = '\u0301';
const VOWELS = 'аеёиоуыэюяАЕЁИОУЫЭЮЯ';

export function shuffle(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function pickRandom(array) {
  if (!array?.length) return null;
  return array[Math.floor(Math.random() * array.length)];
}

export function unique(array) {
  return [...new Set(array)];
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

export function stressVariants(stressed) {
  if (!stressed) return [];
  const plain = stripStress(stressed);
  const vowels = vowelIndices(plain);
  if (vowels.length <= 1) return [];
  return unique(vowels.map((index) => markVowel(plain, index)));
}

export function replaceFirst(word, search, replacement) {
  const index = word.indexOf(search);
  if (index === -1) return word;
  return `${word.slice(0, index)}${replacement}${word.slice(index + search.length)}`;
}
