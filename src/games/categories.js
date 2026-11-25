export const CATEGORY_LABELS = {
  'case:nom': { ru: 'Именительный падеж', zh: '主格' },
  'case:gen': { ru: 'Родительный падеж', zh: '属格' },
  'case:dat': { ru: 'Дательный падеж', zh: '与格' },
  'case:acc': { ru: 'Винительный падеж', zh: '宾格' },
  'case:ins': { ru: 'Творительный падеж', zh: '工具格' },
  'case:prep': { ru: 'Предложный падеж', zh: '前置格' },
  'sentence:nom': { ru: 'Порядок слов: именительный', zh: '语序：主格' },
  'sentence:gen': { ru: 'Порядок слов: родительный', zh: '语序：属格' },
  'sentence:dat': { ru: 'Порядок слов: дательный', zh: '语序：与格' },
  'sentence:acc': { ru: 'Порядок слов: винительный', zh: '语序：宾格' },
  'sentence:ins': { ru: 'Порядок слов: творительный', zh: '语序：工具格' },
  'sentence:prep': { ru: 'Порядок слов: предложный', zh: '语序：前置格' },
  'errorfind:nom': { ru: 'Поиск ошибки: именительный', zh: '找错：主格' },
  'errorfind:gen': { ru: 'Поиск ошибки: родительный', zh: '找错：属格' },
  'errorfind:dat': { ru: 'Поиск ошибки: дательный', zh: '找错：与格' },
  'errorfind:acc': { ru: 'Поиск ошибки: винительный', zh: '找错：宾格' },
  'errorfind:ins': { ru: 'Поиск ошибки: творительный', zh: '找错：工具格' },
  'errorfind:prep': { ru: 'Поиск ошибки: предложный', zh: '找错：前置格' },
  stress: { ru: 'Ударение', zh: '重音' },
  hanzi: { ru: 'Иероглифы', zh: '汉字' },
  aspect: { ru: 'Вид глагола', zh: '动词体' },
  ortho: { ru: 'Орфография', zh: '拼写' },
  numeral: { ru: 'Числительные', zh: '数词' },
  listening: { ru: 'Аудирование', zh: '听力' },
  pairs: { ru: 'Минимальные пары', zh: '最小对立对' },
};

export function categoryLabel(category, lang = 'ru') {
  if (!category) return '';
  return CATEGORY_LABELS[category]?.[lang] || category;
}

export const CASE_HINTS = {
  nom: { ru: 'Именительный (кто? что?)', zh: '主格（谁？什么？）' },
  gen: { ru: 'Родительный (кого? чего?)', zh: '属格（谁的？什么的？）' },
  dat: { ru: 'Дательный (кому? чему?)', zh: '与格（给谁？给什么？）' },
  acc: { ru: 'Винительный (кого? что?)', zh: '宾格（谁？什么？）' },
  ins: { ru: 'Творительный (кем? чем?)', zh: '工具格（用谁？用什么？）' },
  prep: { ru: 'Предложный (о ком? о чём?)', zh: '前置格（关于谁？关于什么？）' },
};

export function caseHint(caseKey, lang = 'ru') {
  return CASE_HINTS[caseKey]?.[lang] || '';
}

export function caseHintBilingual(caseKey, lang = 'ru') {
  const item = CASE_HINTS[caseKey];
  if (!item) return '';
  return lang === 'zh' ? `${item.zh} · ${item.ru}` : `${item.ru} · ${item.zh}`;
}
