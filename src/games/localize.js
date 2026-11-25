import { caseHint, caseHintBilingual, categoryLabel } from './categories.js';

const zhCase = (question) => categoryLabel(question.category, 'zh');

function caseKeyOf(question) {
  if (question?.caseKey) return question.caseKey;
  const category = question?.category || '';
  return category.startsWith('case:') ? category.slice(5) : null;
}

export function termHint(term, lang = 'ru') {
  const en = String(term?.en || '').trim();
  const zh = String(term?.zh || '').trim();
  if (lang === 'zh') {
    if (zh && en && zh !== en) return `${zh}（${en}）`;
    return zh || en;
  }
  if (en && zh && en !== zh) return `${en} · ${zh}`;
  return en || zh;
}

function numeralRuleZh(number) {
  const mod100 = number % 100;
  const mod10 = number % 10;
  if (mod10 === 1 && mod100 !== 11) return '1、21、31……后用主格单数。';
  if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) {
    return '2–4、22–24……后用属格单数。';
  }
  return '5–20、25–30……后用属格复数。';
}

export function questionPrompt(question, lang) {
  if (!question) return '';
  if (lang !== 'zh') return question.prompt;
  if (question.promptZh) return question.promptZh;
  if (question.category === 'ortho') return '选择正确拼写';
  if (question.category === 'sentence') return '组成句子';
  if (question.category === 'errorfind') return '选择语法正确的句子';
  if (question.category === 'listening') return '听术语';
  if (question.category === 'pairs') return '你听到了哪个？';
  return question.prompt;
}

export function questionSub(question, lang) {
  if (!question) return null;
  if (question.category === 'ortho' || question.category === 'sentence') {
    const hint = termHint(question.term, lang);
    if (!hint) return null;
    return lang === 'zh' ? `提示：${hint}` : `Подсказка: ${hint}`;
  }
  if (lang !== 'zh') return question.sub;
  if (question.subZh) return question.subZh;
  if (question.category === 'hanzi') {
    return question.direction === 'ru-zh' ? '选择汉字' : '选择俄语术语';
  }
  return null;
}

export function questionCaseLabel(question, lang) {
  if (!question) return '';
  if (question.category) return categoryLabel(question.category, lang);
  return lang === 'zh' ? '' : question.caseLabel || '';
}

export function questionHint(question, lang) {
  if (!question) return '';
  const caseKey = caseKeyOf(question);
  if (caseKey) {
    const hint = caseHintBilingual(caseKey, lang);
    if (hint) return lang === 'zh' ? `格：${hint}` : `Падеж: ${hint}`;
  }
  if (lang !== 'zh') return question.hint;
  if (question.hintZh) return question.hintZh;
  const term = question.term || {};
  switch (question.category) {
    case 'case':
      return `格：${zhCase(question)}`;
    case 'stress':
      return '选择正确重音';
    case 'hanzi':
      return term.pinyin || '选择正确汉字';
    case 'aspect':
      return '完成体还是未完成体？';
    case 'ortho':
      return '语音陷阱：[р]↔[л]、[ы]↔[и]、软音符号';
    case 'sentence':
      return '俄语语序较自由，但仍受语义约束';
    case 'numeral':
      return '汉语中数字后名词不变，俄语会变化';
    case 'listening':
      return '点击“播放”并选择听到的词';
    case 'pairs':
      return '最小对立对：两个词只差一个音';
    case 'errorfind':
      return '检查格、前置词和语序';
    default:
      return question.hint || '';
  }
}

export function questionExplanation(question, lang) {
  if (!question) return '';
  if (lang !== 'zh') return question.explanation;
  if (question.explanationZh) return question.explanationZh;
  const term = question.term || {};
  const correct = question.correct;
  switch (question.category) {
    case 'case':
      return `正确形式是「${correct}」。${caseHint(caseKeyOf(question), 'zh') || zhCase(question)}。汉语没有格变化，所以词形不变。`;
    case 'stress':
      return `正确重音：「${term.stress || correct}」。汉语声调也区分意义，但俄语重音还会移动。`;
    case 'hanzi':
      return question.direction === 'ru-zh'
        ? `「${term.ru}」对应 ${term.zh}${term.pinyin ? `（${term.pinyin}）` : ''}。`
        : `${term.zh} 对应「${term.ru}」。`;
    case 'aspect':
      return question.aspect === 'perfective'
        ? `「${question.prompt}」是完成体，表示动作结果。对应未完成体：${term.aspect_pair?.imperfective || '—'}。汉语用「了」表达。`
        : `「${question.prompt}」是未完成体，表示动作过程。对应完成体：${term.aspect_pair?.perfective || '—'}。汉语用「着」表达。`;
    case 'ortho':
      return `正确写法：「${term.stress || correct}」。汉语语音不区分 [р]/[л]、[ы]/[и] 和软辅音。`;
    case 'sentence':
      return `正确语序：「${correct}」。${caseHint(caseKeyOf(question), 'zh') || zhCase(question)}。汉语语序严格（SVO），俄语较自由但会改变语义重点。`;
    case 'numeral':
      return `正确形式：「${question.number} ${correct}」。${numeralRuleZh(question.number)}`;
    case 'listening':
      return `你听到的是「${term.stress || term.ru}」${term.zh ? `（${term.zh}）` : ''}。`;
    case 'pairs': {
      const trap = question.options?.find((option) => option !== correct);
      return `正确：「${term.stress || correct}」。干扰项「${trap || '—'}」只差一个音，汉语母语者容易混淆。`;
    }
    case 'errorfind':
      return `正确：「${correct}」。${caseHint(caseKeyOf(question), 'zh') || zhCase(question)}。`;
    default:
      return question.explanation || '';
  }
}
