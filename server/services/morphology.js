import RussianNouns from 'russian-nouns-js';

const engine = new RussianNouns.Engine();
const Gender = RussianNouns.Gender;
const CASE_KEYS = ['nom', 'gen', 'dat', 'acc', 'ins', 'prep'];

const GENDER_MAP = {
  m: Gender.MASCULINE,
  f: Gender.FEMININE,
  n: Gender.NEUTER,
};

export function detectGender(ru) {
  const word = String(ru || '').trim().toLowerCase();
  if (!word) return null;
  const last = word.split(/\s+/).pop();
  if (/(а|я)$/.test(last) && !/(мя|ия)$/.test(last)) return 'f';
  if (/(ия|ья)$/.test(last)) return 'f';
  if (/(о|е|ё)$/.test(last)) return 'n';
  if (/(ь)$/.test(last)) return 'f';
  return 'm';
}

function toLemmaOptions({ ru, gender, indeclinable, plurale_tantum }) {
  return {
    text: ru,
    gender: GENDER_MAP[gender] || undefined,
    indeclinable,
    pluraleTantum: plurale_tantum,
  };
}

function declineWord(word, options, plural = false) {
  const lemma = RussianNouns.Lemma.create({ ...options, text: word });
  if (plural) {
    const pluralNom = engine.pluralize(lemma)[0];
    if (!pluralNom) return null;
    const forms = {};
    CASE_KEYS.forEach((key, index) => {
      forms[key] = engine.decline(lemma, RussianNouns.CASES[index], pluralNom)[0];
    });
    return { nom: pluralNom, ...forms };
  }
  const forms = {};
  CASE_KEYS.forEach((key, index) => {
    forms[key] = engine.decline(lemma, RussianNouns.CASES[index])[0];
  });
  return forms;
}

/**
 * Строит падежные формы для термина. Для словосочетаний склоняет первое
 * (главное) слово, остальные оставляет без изменений — этого достаточно для
 * «база данных», «pull request» и подобных конструкций.
 */
export function buildMorphology({
  ru,
  pos = 'noun',
  gender,
  indeclinable = false,
  plurale_tantum = false,
}) {
  if (pos !== 'noun' && pos !== 'phrase') {
    return { case_forms: null, plural: null, gender: gender || null };
  }
  if (!ru) return { case_forms: null, plural: null, gender: gender || null };

  const chunks = String(ru).trim().split(/\s+/);
  const head = chunks[0];
  const tail = chunks.slice(1).join(' ');
  const options = toLemmaOptions({ ru: head, gender, indeclinable, plurale_tantum });

  try {
    if (plurale_tantum) {
      const plural = declineWord(head, options, true);
      return { case_forms: null, plural, gender: gender || null };
    }

    const singular = declineWord(head, options, false);
    const plural = declineWord(head, options, true);

    if (!singular) return { case_forms: null, plural, gender: gender || null };

    const withTail = (forms) => {
      if (!forms) return null;
      const result = {};
      for (const key of Object.keys(forms)) {
        result[key] = tail ? `${forms[key]} ${tail}` : forms[key];
      }
      return result;
    };

    return {
      case_forms: { sg: withTail(singular), pl: withTail(plural) },
      plural: plural ? { nom: plural.nom, gen: plural.gen } : null,
      gender: gender || null,
    };
  } catch (error) {
    console.warn('Morphology error for', ru, error.message);
    return { case_forms: null, plural: null, gender: gender || null };
  }
}
