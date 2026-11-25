import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTermData, glossaryStats } from '../server/services/terms.js';

test('buildTermData fills noun fields from glossary', () => {
  const data = buildTermData({ ru: 'баг' });
  assert.equal(data.pos, 'noun');
  assert.equal(data.en, 'bug');
  assert.equal(data.zh, '漏洞');
  assert.equal(data.pinyin, 'lòu dòng');
  assert.equal(data.stress, 'баг');
  assert.equal(data.gender, 'm');
  assert.ok(data.case_forms?.sg?.gen);
  assert.equal(data.status, 'published');
  assert.ok(data.example_ru);
});

test('buildTermData detects verb and aspect pair', () => {
  const data = buildTermData({ ru: 'коммитить' });
  assert.equal(data.pos, 'verb');
  assert.equal(data.en, 'to commit');
  assert.equal(data.aspect, 'imperfective');
  assert.equal(data.aspect_pair?.perfective, 'закоммитить');
  assert.equal(data.gender, null);
});

test('buildTermData marks unknown words for review', () => {
  const data = buildTermData({ ru: 'неизвестноеслово' });
  assert.equal(data.zh, null);
  assert.equal(data.en, null);
  assert.equal(data.status, 'needs_review');
  assert.ok(data.stress);
});

test('buildTermData preserves manual example', () => {
  const data = buildTermData({ ru: 'баг', example_ru: 'Мой пример.' });
  assert.equal(data.example_ru, 'Мой пример.');
});

test('glossaryStats reports dictionary size', () => {
  const stats = glossaryStats();
  assert.ok(stats.terms >= 100);
  assert.equal(stats.englishTerms, stats.terms);
  assert.equal(stats.topics.length, 3);
});
