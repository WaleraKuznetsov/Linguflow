import {
  shuffle,
  pickRandom,
  unique,
  stripStress,
  stressVariants,
  replaceFirst,
} from './text.js';

export const CASE_LABELS = {
  nom: 'Именительный (кто? что?)',
  gen: 'Родительный (кого? чего?)',
  dat: 'Дательный (кому? чему?)',
  acc: 'Винительный (кого? что?)',
  ins: 'Творительный (кем? чем?)',
  prep: 'Предложный (о ком? о чём?)',
};

const CASE_TEMPLATES = {
  nom: { before: '___', after: ' — это важный IT-термин.' },
  gen: { before: 'У ___', after: ' нет документации.' },
  dat: { before: 'Разработчик добавил комментарий к ___', after: '.' },
  acc: { before: 'Разработчик исправил ___', after: '.' },
  ins: { before: 'Разработчик работает с ___', after: '.' },
  prep: { before: 'Ошибка находится в ___', after: '.' },
};

const CASE_KEYS = Object.keys(CASE_LABELS);

function termForms(term) {
  const sg = term.case_forms?.sg || {};
  const pl = term.case_forms?.pl || {};
  return {
    sg: Object.values(sg).filter(Boolean),
    pl: Object.values(pl).filter(Boolean),
  };
}

function weakTermMap(profile) {
  const map = new Map();
  for (const item of profile?.weakTerms || []) {
    map.set(String(item.term_id), Number(item.wrong) || 0);
  }
  return map;
}

function orderTerms(terms, profile) {
  const weak = weakTermMap(profile);
  const due = new Set((profile?.dueTermIds || []).map((id) => String(id)));
  return [...terms]
    .map((term) => ({
      term,
      score:
        (weak.get(String(term.id)) || 0) * 2 +
        (due.has(String(term.id)) ? 1.5 : 0) +
        Math.random() * 1.6,
    }))
    .sort((a, b) => b.score - a.score)
    .map((item) => item.term);
}

function categoryAccuracy(profile) {
  const map = new Map();
  for (const item of profile?.categories || []) {
    const total = Number(item.total) || 0;
    const correct = Number(item.correct) || 0;
    map.set(item.category, total > 0 ? correct / total : 0);
  }
  return map;
}

function orderCases(keys, profile, prefix) {
  const accuracy = categoryAccuracy(profile);
  return [...keys]
    .map((key) => ({
      key,
      score: accuracy.get(`${prefix}${key}`) ?? 0.5,
    }))
    .sort((a, b) => a.score - b.score)
    .map((item) => item.key);
}

export function generateCaseQuestions(terms, count = 10, profile = null) {
  const candidates = orderTerms(
    terms.filter(
      (term) =>
        term.case_forms?.sg &&
        term.pos !== 'verb' &&
        !term.plurale_tantum &&
        !term.indeclinable,
    ),
    profile,
  );

  const pairs = [];
  for (const term of candidates) {
    for (const caseKey of orderCases(CASE_KEYS, profile, 'case:')) {
      pairs.push({ term, caseKey });
    }
  }

  const questions = [];
  const used = new Set();
  for (const { term, caseKey } of shuffle(pairs)) {
    if (questions.length >= count) break;
    const key = `${term.id}:${caseKey}`;
    if (used.has(key)) continue;
    used.add(key);

    const correct = term.case_forms.sg[caseKey];
    if (!correct) continue;

    const template = CASE_TEMPLATES[caseKey];
    const forms = termForms(term);
    const optionsPool = unique(forms.sg).filter((form) => form !== correct);
    const options = shuffle([correct, ...shuffle(optionsPool).slice(0, 3)]);
    if (options.length < 2) continue;

    questions.push({
      id: key,
      prompt: `${template.before}${template.after}`,
      question: `${template.before}${template.after}`,
      options,
      correctIndex: options.indexOf(correct),
      correct,
      term,
      caseKey,
      category: `case:${caseKey}`,
      caseLabel: CASE_LABELS[caseKey],
      hint: `Падеж: ${CASE_LABELS[caseKey]}`,
      explanation: `Правильная форма — «${correct}». ${CASE_LABELS[caseKey]}.`,
    });
  }
  return questions;
}

export function generateStressQuestions(terms, count = 10, profile = null) {
  const candidates = orderTerms(terms.filter((term) => term.stress), profile);

  const questions = [];
  for (const term of candidates) {
    if (questions.length >= count) break;
    const variants = stressVariants(term.stress);
    if (variants.length < 2) continue;
    const correct = term.stress;
    const options = shuffle(variants);
    questions.push({
      id: `stress:${term.id}`,
      prompt: term.ru,
      options,
      correctIndex: options.indexOf(correct),
      correct,
      term,
      category: 'stress',
      hint: 'Выберите правильный вариант ударения',
      explanation: `Правильно: «${term.stress}». В китайском тон тоже меняет смысл, но русское ударение ещё и подвижное.`,
    });
  }
  return questions;
}

export function generateHanziQuestions(terms, count = 10, profile = null) {
  const withHanzi = orderTerms(terms.filter((term) => term.zh), profile);
  if (withHanzi.length < 4) return [];

  const questions = [];
  for (const term of withHanzi) {
    if (questions.length >= count) break;
    const direction = Math.random() > 0.5 ? 'ru-zh' : 'zh-ru';
    const pool = unique(
      withHanzi
        .filter((item) => item.id !== term.id)
        .map((item) => (direction === 'ru-zh' ? item.zh : item.ru)),
    ).filter((value) => value !== (direction === 'ru-zh' ? term.zh : term.ru));

    if (pool.length < 3) continue;
    const correct = direction === 'ru-zh' ? term.zh : term.ru;
    const options = shuffle([correct, ...shuffle(pool).slice(0, 3)]);

    questions.push({
      id: `hanzi:${direction}:${term.id}`,
      prompt: direction === 'ru-zh' ? term.ru : term.zh,
      sub: direction === 'ru-zh' ? 'Выберите китайский иероглиф' : 'Выберите русский термин',
      options,
      correctIndex: options.indexOf(correct),
      correct,
      term,
      category: 'hanzi',
      direction,
      hint: term.pinyin,
      explanation:
        direction === 'ru-zh'
          ? `«${term.ru}» — это ${term.zh} (${term.pinyin || 'без пиньиня'}).`
          : `${term.zh} — это «${term.ru}».`,
    });
  }
  return questions;
}

export function generateAspectQuestions(terms, count = 10, profile = null) {
  const pairs = orderTerms(
    terms.filter(
      (term) => term.aspect_pair?.perfective && term.aspect_pair?.imperfective,
    ),
    profile,
  );

  const forms = [];
  for (const term of pairs) {
    const pair = term.aspect_pair;
    const variants = [
      { word: pair.past_perfective, aspect: 'perfective' },
      { word: pair.past_imperfective, aspect: 'imperfective' },
      { word: pair.perfective, aspect: 'perfective' },
      { word: pair.imperfective, aspect: 'imperfective' },
    ];
    for (const variant of shuffle(variants)) {
      if (variant.word) forms.push({ term, ...variant });
    }
  }

  const questions = [];
  const used = new Set();
  for (const { term, word, aspect } of shuffle(forms)) {
    if (questions.length >= count) break;
    const key = `${term.id}:${word}`;
    if (used.has(key)) continue;
    used.add(key);

    questions.push({
      id: `aspect:${key}`,
      prompt: word,
      options: ['perfective', 'imperfective'],
      correctIndex: aspect === 'perfective' ? 0 : 1,
      correct: aspect,
      term,
      aspect,
      category: 'aspect',
      hint: 'Совершенный или несовершенный вид?',
      hintZh: '完成体还是未完成体？',
      explanation:
        aspect === 'perfective'
          ? `«${word}» — совершенный вид: результат действия. Пара: ${term.aspect_pair.imperfective}. В китайском это передаётся частицей 了.`
          : `«${word}» — несовершенный вид: процесс действия. Пара: ${term.aspect_pair.perfective}. В китайском это передаётся частицей 着.`,
      explanationZh:
        aspect === 'perfective'
          ? `「${word}」是完成体，表示动作结果。对应未完成体：${term.aspect_pair.imperfective}。汉语用「了」表达。`
          : `「${word}」是未完成体，表示动作过程。对应完成体：${term.aspect_pair.perfective}。汉语用「着」表达。`,
    });
  }
  return questions;
}

function phoneticVariants(word) {
  const variants = new Set();
  if (word.includes('р')) variants.add(replaceFirst(word, 'р', 'л'));
  if (word.includes('л')) variants.add(replaceFirst(word, 'л', 'р'));
  if (word.includes('ы')) variants.add(word.replace('ы', 'и'));
  if (word.includes('и')) variants.add(word.replace('и', 'ы'));
  if (word.endsWith('ь')) variants.add(word.slice(0, -1));
  else if (/[бвгджзклмнпрстфхцчшщ]$/.test(word)) variants.add(`${word}ь`);
  if (word.includes('е')) variants.add(replaceFirst(word, 'е', 'э'));
  if (word.includes('э')) variants.add(replaceFirst(word, 'э', 'е'));
  if (word.includes('нн')) variants.add(word.replace('нн', 'н'));
  if (word.includes('сс')) variants.add(word.replace('сс', 'с'));
  return [...variants].filter((variant) => variant !== word && variant.length > 2);
}

export function generateOrthoQuestions(terms, count = 10, profile = null) {
  const candidates = orderTerms(
    terms.filter(
      (term) => /^[а-яё-]+$/i.test(term.ru) && stripStress(term.ru).length >= 5,
    ),
    profile,
  );

  const questions = [];
  for (const term of candidates) {
    if (questions.length >= count) break;
    const variants = unique(phoneticVariants(stripStress(term.ru)));
    if (variants.length < 2) continue;

    const correct = stripStress(term.ru);
    const options = shuffle([correct, ...shuffle(variants).slice(0, 3)]);

    questions.push({
      id: `ortho:${term.id}`,
      prompt: 'Выберите правильное написание',
      sub: term.zh ? `Подсказка: ${term.zh}` : null,
      options,
      correctIndex: options.indexOf(correct),
      correct,
      term,
      category: 'ortho',
      hint: 'Фонетические ловушки: [р]↔[л], [ы]↔[и], мягкий знак',
      explanation: `Правильно: «${term.stress || correct}». В китайской фонетике нет различия [р]/[л], [ы]/[и] и мягких согласных — поэтому эти места особенно важны.`,
    });
  }
  return questions;
}

const SENTENCE_TEMPLATES = {
  nom: (form) => [form, '—', 'это', 'важный', 'IT-термин'],
  gen: (form) => ['У', form, 'пока', 'нет', 'документации'],
  dat: (form) => ['Разработчик', 'сегодня', 'добавил', 'комментарий', 'к', form],
  acc: (form) => ['Разработчик', 'вчера', 'исправил', form],
  ins: (form) => ['Разработчик', 'обычно', 'работает', 'с', form],
  prep: (form) => ['Ошибка', 'обычно', 'находится', 'в', form],
};

export function generateSentenceQuestions(terms, count = 10, profile = null) {
  const candidates = orderTerms(
    terms.filter(
      (term) =>
        term.case_forms?.sg &&
        term.pos !== 'verb' &&
        !term.plurale_tantum &&
        !term.indeclinable,
    ),
    profile,
  );

  const pairs = [];
  for (const term of candidates) {
    for (const caseKey of orderCases(Object.keys(SENTENCE_TEMPLATES), profile, 'sentence:')) {
      pairs.push({ term, caseKey });
    }
  }

  const questions = [];
  const used = new Set();
  for (const { term, caseKey } of shuffle(pairs)) {
    if (questions.length >= count) break;
    const key = `${term.id}:${caseKey}`;
    if (used.has(key)) continue;
    used.add(key);

    const form = term.case_forms.sg[caseKey];
    if (!form) continue;
    const tokens = SENTENCE_TEMPLATES[caseKey](form).flatMap((token) => token.split(' '));
    if (tokens.length < 3) continue;

    questions.push({
      id: `sentence:${key}`,
      prompt: 'Соберите предложение',
      sub: term.zh ? `Подсказка: ${term.zh}` : null,
      tokens: shuffle(tokens),
      correctTokens: tokens,
      correct: tokens.join(' '),
      term,
      caseKey,
      category: `sentence:${caseKey}`,
      caseLabel: CASE_LABELS[caseKey],
      hint: 'Свободный порядок слов по-русски всё равно подчиняется смыслу',
      explanation: `Правильный порядок: «${tokens.join(' ')}». ${CASE_LABELS[caseKey]}.`,
    });
  }
  return questions;
}

function numeralForm(term, number) {
  const mod100 = number % 100;
  const mod10 = number % 10;
  if (mod10 === 1 && mod100 !== 11) return term.case_forms?.sg?.nom;
  if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) {
    return term.case_forms?.sg?.gen;
  }
  return term.plural?.gen;
}

const NUMBERS = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12, 14, 15, 20, 21, 22, 25, 30, 100, 101, 102, 105];

export function generateNumeralQuestions(terms, count = 10, profile = null) {
  const candidates = orderTerms(
    terms.filter(
      (term) =>
        term.case_forms?.sg?.nom &&
        term.case_forms?.sg?.gen &&
        term.plural?.gen &&
        !term.plurale_tantum,
    ),
    profile,
  );

  const questions = [];
  const used = new Set();
  for (let i = 0; i < count * 4 && questions.length < count; i += 1) {
    const term = pickRandom(candidates);
    if (!term) break;
    const number = pickRandom(NUMBERS);
    const key = `${term.id}:${number}`;
    if (used.has(key)) continue;
    used.add(key);

    const correct = numeralForm(term, number);
    if (!correct) continue;

    const pool = unique([
      term.case_forms.sg.nom,
      term.case_forms.sg.gen,
      term.plural.gen,
      term.plural.nom,
    ]).filter((form) => form && form !== correct);
    const options = shuffle([correct, ...shuffle(pool).slice(0, 3)]);
    if (options.length < 2) continue;

    const mod100 = number % 100;
    const mod10 = number % 10;
    let rule;
    if (mod10 === 1 && mod100 !== 11) rule = '1, 21, 31… → именительный падеж, единственное число';
    else if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) {
      rule = '2–4, 22–24… → родительный падеж, единственное число';
    } else rule = '5–20, 25–30… → родительный падеж, множественное число';

    questions.push({
      id: `numeral:${key}`,
      prompt: `${number} (${term.ru}) ___`,
      options,
      correctIndex: options.indexOf(correct),
      correct,
      term,
      number,
      category: 'numeral',
      hint: 'В китайском после числа слово не меняется, а в русском — меняется',
      explanation: `Правильно: «${number} ${correct}». ${rule}.`,
    });
  }
  return questions;
}

export function generateListeningQuestions(terms, count = 10, profile = null) {
  const candidates = orderTerms(terms.filter((term) => term.ru), profile);
  if (candidates.length < 4) return [];

  const questions = [];
  for (const term of candidates) {
    if (questions.length >= count) break;
    const pool = unique(
      candidates.filter((item) => item.id !== term.id).map((item) => item.ru),
    ).filter((value) => value !== term.ru);
    if (pool.length < 3) continue;

    const correct = term.ru;
    const options = shuffle([correct, ...shuffle(pool).slice(0, 3)]);

    questions.push({
      id: `listening:${term.id}`,
      prompt: 'Прослушайте термин',
      hidePrompt: true,
      audioText: term.ru,
      options,
      correctIndex: options.indexOf(correct),
      correct,
      term,
      category: 'listening',
      hint: 'Нажмите «Прослушать» и выберите услышанное слово',
      explanation: `Вы услышали «${term.stress || term.ru}»${term.zh ? ` — ${term.zh}` : ''}.`,
    });
  }
  return questions;
}

export function generatePairsQuestions(terms, count = 10, profile = null) {
  const candidates = orderTerms(
    terms.filter(
      (term) => /^[а-яё-]+$/i.test(term.ru) && stripStress(term.ru).length >= 3,
    ),
    profile,
  );

  const questions = [];
  for (const term of candidates) {
    if (questions.length >= count) break;
    const correct = stripStress(term.ru);
    const variants = unique(phoneticVariants(correct));
    if (variants.length === 0) continue;
    const trap = pickRandom(variants);
    const options = shuffle([correct, trap]);

    questions.push({
      id: `pairs:${term.id}`,
      prompt: 'Что вы услышали?',
      hidePrompt: true,
      audioText: term.ru,
      options,
      correctIndex: options.indexOf(correct),
      correct,
      term,
      category: 'pairs',
      hint: 'Минимальная пара: слова отличаются одним звуком',
      explanation: `Правильно: «${term.stress || correct}». Ловушка «${trap}» отличается одним звуком — именно такие пары трудны для китайских студентов.`,
    });
  }
  return questions;
}

export function generateFindErrorQuestions(terms, count = 10, profile = null) {
  const candidates = orderTerms(
    terms.filter(
      (term) =>
        term.case_forms?.sg &&
        term.pos !== 'verb' &&
        !term.plurale_tantum &&
        !term.indeclinable,
    ),
    profile,
  );

  const pairs = [];
  for (const term of candidates) {
    for (const caseKey of orderCases(Object.keys(SENTENCE_TEMPLATES), profile, 'errorfind:')) {
      pairs.push({ term, caseKey });
    }
  }

  const questions = [];
  const used = new Set();
  for (const { term, caseKey } of shuffle(pairs)) {
    if (questions.length >= count) break;
    const key = `${term.id}:${caseKey}`;
    if (used.has(key)) continue;
    used.add(key);

    const correctForm = term.case_forms.sg[caseKey];
    if (!correctForm) continue;
    const correctTokens = SENTENCE_TEMPLATES[caseKey](correctForm).flatMap((token) =>
      token.split(' '),
    );
    if (correctTokens.length < 3) continue;
    const correct = correctTokens.join(' ');

    const wrongForms = unique([
      ...Object.entries(term.case_forms.sg)
        .filter(([key2]) => key2 !== caseKey)
        .map(([, value]) => value),
      ...Object.values(term.case_forms.pl || {}),
    ]).filter((form) => form && form !== correctForm);

    const wrongSentences = new Set();
    for (const form of wrongForms) {
      const tokens = SENTENCE_TEMPLATES[caseKey](form).flatMap((token) => token.split(' '));
      wrongSentences.add(tokens.join(' '));
      if (wrongSentences.size >= 3) break;
    }
    if (wrongSentences.size < 2 && correctTokens.length >= 3) {
      const swapped = [...correctTokens];
      [swapped[0], swapped[1]] = [swapped[1], swapped[0]];
      wrongSentences.add(swapped.join(' '));
    }

    const options = shuffle([correct, ...shuffle([...wrongSentences]).slice(0, 3)]);
    if (options.length < 2) continue;

    questions.push({
      id: `errorfind:${key}`,
      prompt: 'Выберите грамматически правильное предложение',
      options,
      correctIndex: options.indexOf(correct),
      correct,
      term,
      caseKey,
      category: `errorfind:${caseKey}`,
      hint: 'Проверьте падеж, предлог и порядок слов',
      explanation: `Правильно: «${correct}». ${CASE_LABELS[caseKey]}.`,
    });
  }
  return questions;
}

export const QUESTION_GENERATORS = {
  case: generateCaseQuestions,
  stress: generateStressQuestions,
  hanzi: generateHanziQuestions,
  aspect: generateAspectQuestions,
  ortho: generateOrthoQuestions,
  sentence: generateSentenceQuestions,
  numeral: generateNumeralQuestions,
  listening: generateListeningQuestions,
  pairs: generatePairsQuestions,
  errorfind: generateFindErrorQuestions,
};

export function generateQuestions(gameId, terms, count = 10, profile = null) {
  if (gameId === 'diagnostic') {
    return generateDiagnosticQuestions(terms, 12, profile);
  }
  const generator = QUESTION_GENERATORS[gameId];
  if (!generator) return [];
  return generator(terms, count, profile);
}

export function generateDiagnosticQuestions(terms, count = 12, profile = null) {
  const specs = [
    ['case', 3],
    ['stress', 2],
    ['hanzi', 2],
    ['aspect', 2],
    ['numeral', 2],
    ['ortho', 1],
  ];

  const collected = [];
  for (const [gameId, amount] of specs) {
    const pool = QUESTION_GENERATORS[gameId](terms, amount * 3, profile);
    collected.push(...pool.slice(0, amount));
  }

  return shuffle(collected)
    .slice(0, count)
    .map((question) => {
      let options = question.options;
      let correctIndex = question.correctIndex;
      if (question.options?.[0] === 'perfective' || question.options?.[0] === 'imperfective') {
        options = ['Совершенный вид (результат)', 'Несовершенный вид (процесс)'];
        correctIndex = question.correct === 'perfective' ? 0 : 1;
      }
      return { ...question, options, correctIndex, diagnostic: true };
    });
}
