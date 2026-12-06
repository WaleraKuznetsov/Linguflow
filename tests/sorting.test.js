import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyTerm,
  sortingCategories,
  canPlaySorting,
  buildSortingRound,
} from '../src/lib/games/sorting.js';

test('classifyTerm maps known vocabulary to a category', () => {
  assert.equal(classifyTerm({ ru: 'таблица' }), 'data');
  assert.equal(classifyTerm({ ru: 'маршрут' }), 'network');
  assert.equal(classifyTerm({ ru: 'алгоритм' }), 'code');
  assert.equal(classifyTerm({ ru: 'пароль' }), 'security');
  assert.equal(classifyTerm({ ru: 'баг' }), null);
  assert.equal(classifyTerm(null), null);
  assert.equal(classifyTerm({ ru: 'Та́блица' }), 'data');
});

test('sortingCategories only keeps categories with translated terms', () => {
  const terms = [
    { id: 1, ru: 'таблица', zh: '表' },
    { id: 2, ru: 'индекс', zh: '索引' },
    { id: 3, ru: 'сервер', zh: '服务器' },
    { id: 4, ru: 'баг', zh: '漏洞' },
    { id: 5, ru: 'файл', zh: '' },
  ];
  const ready = sortingCategories(terms);
  assert.deepEqual(ready.map((meta) => meta.id), ['data', 'network']);
  assert.equal(ready[0].terms.length, 2);
});

test('canPlaySorting requires enough populated categories', () => {
  assert.equal(canPlaySorting([], 2), false);
  assert.equal(
    canPlaySorting(
      [
        { id: 1, ru: 'таблица', zh: '表' },
        { id: 2, ru: 'индекс', zh: '索引' },
      ],
      2,
    ),
    false,
  );
  assert.equal(
    canPlaySorting(
      [
        { id: 1, ru: 'таблица', zh: '表' },
        { id: 2, ru: 'индекс', zh: '索引' },
        { id: 3, ru: 'сервер', zh: '服务器' },
        { id: 4, ru: 'клиент', zh: '客户端' },
      ],
      2,
    ),
    true,
  );
});

test('buildSortingRound creates one card per chosen term with valid categories', () => {
  const terms = [
    { id: 1, ru: 'таблица', zh: '表' },
    { id: 2, ru: 'индекс', zh: '索引' },
    { id: 3, ru: 'сервер', zh: '服务器' },
    { id: 4, ru: 'клиент', zh: '客户端' },
    { id: 5, ru: 'пароль', zh: '密码' },
    { id: 6, ru: 'токен', zh: '令牌' },
  ];
  const round = buildSortingRound(terms, { perCategory: 2 });
  assert.equal(round.categories.length, 3);
  assert.equal(round.cards.length, 6);
  const categoryIds = new Set(round.categories.map((meta) => meta.id));
  for (const card of round.cards) {
    assert.ok(categoryIds.has(card.category), 'card category must exist');
    assert.ok(card.zh);
    assert.ok(card.ru);
  }
  const counts = new Map();
  for (const card of round.cards) {
    counts.set(card.category, (counts.get(card.category) || 0) + 1);
  }
  for (const count of counts.values()) assert.equal(count, 2);
});

test('buildSortingRound returns empty result when categories are insufficient', () => {
  const round = buildSortingRound([{ id: 1, ru: 'таблица', zh: '表' }], { perCategory: 2 });
  assert.deepEqual(round.categories, []);
  assert.deepEqual(round.cards, []);
});
