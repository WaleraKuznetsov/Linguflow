export function translationOf(term) {
  if (!term) return null;
  const zh = String(term.zh || '').trim();
  if (zh) return { text: zh, lang: 'zh' };
  const en = String(term.en || '').trim();
  if (en) return { text: en, lang: 'en' };
  return null;
}

export function playableTerms(terms) {
  const seen = new Set();
  const result = [];
  for (const term of terms || []) {
    const translation = translationOf(term);
    if (!translation || !term.ru) continue;
    if (seen.has(translation.text)) continue;
    seen.add(translation.text);
    result.push(term);
  }
  return result;
}
