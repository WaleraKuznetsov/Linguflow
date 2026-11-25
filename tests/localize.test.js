import test from 'node:test';
import assert from 'node:assert/strict';
import {
  questionHint,
  questionSub,
  termHint,
} from '../src/games/localize.js';

const HASH = { id: 1, ru: 'хеш', en: 'hash', zh: '哈希', pinyin: 'hā xī' };

test('termHint gives English and Chinese in RU mode', () => {
  const hint = termHint(HASH, 'ru');
  assert.match(hint, /hash/);
  assert.match(hint, /哈希/);
});

test('termHint gives Chinese with English bridge in ZH mode', () => {
  const hint = termHint(HASH, 'zh');
  assert.match(hint, /哈希/);
  assert.match(hint, /hash/);
});

test('termHint falls back to available translation', () => {
  assert.equal(termHint({ zh: '哈希' }, 'ru'), '哈希');
  assert.equal(termHint({ en: 'hash' }, 'zh'), 'hash');
  assert.equal(termHint({}, 'ru'), '');
});

test('case hint is bilingual in RU mode', () => {
  const hint = questionHint(
    { category: 'case:ins', caseKey: 'ins', hint: 'old text' },
    'ru',
  );
  assert.match(hint, /Творительный/);
  assert.match(hint, /工具格/);
});

test('case hint is bilingual in ZH mode', () => {
  const hint = questionHint(
    { category: 'case:ins', caseKey: 'ins', hint: 'old text' },
    'zh',
  );
  assert.match(hint, /工具格/);
  assert.match(hint, /Творительный/);
});

test('ortho and sentence sub use term translation', () => {
  const question = { category: 'ortho', term: HASH, sub: 'Подсказка: 哈希' };
  assert.match(questionSub(question, 'ru'), /hash/);
  assert.match(questionSub(question, 'ru'), /哈希/);
  assert.match(questionSub(question, 'zh'), /哈希/);
  assert.match(questionSub(question, 'zh'), /hash/);
});
