import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/lib/games/random.js';
import {
  NINJA,
  ninjaTerms,
  canPlayNinja,
  ninjaLevelPlan,
  buildNinjaWave,
  ninjaMultiplier,
  ninjaPoints,
} from '../src/lib/games/ninja.js';

const WORDS = [
  ['баг', '漏洞'],
  ['ветка', '分支'],
  ['коммит', '提交'],
  ['деплой', '部署'],
  ['сервер', '服务器'],
  ['кэш', '缓存'],
  ['файл', '文件'],
  ['пароль', '密码'],
];
const TERMS = WORDS.map(([ru, zh], index) => ({ id: index + 1, ru, zh }));

test('ninjaTerms dedupes by zh and requires ru+zh', () => {
  const terms = [
    { id: 1, ru: 'a', zh: '同' },
    { id: 2, ru: 'b', zh: '同' },
    { id: 3, ru: 'c', zh: '' },
    { id: 4, ru: '', zh: '异' },
    { id: 5, ru: 'd', zh: '异' },
  ];
  assert.deepEqual(ninjaTerms(terms).map((term) => term.id), [1, 5]);
});

test('canPlayNinja requires enough terms', () => {
  assert.equal(canPlayNinja(TERMS), true);
  assert.equal(canPlayNinja(TERMS.slice(0, NINJA.minTerms - 1)), false);
});

test('level plan scales difficulty', () => {
  const first = ninjaLevelPlan(1);
  const last = ninjaLevelPlan(NINJA.levels);
  assert.equal(first.orbCount, NINJA.orbCountMin);
  assert.equal(last.orbCount, NINJA.orbCountMax);
  assert.ok(last.bossHp > first.bossHp);
  assert.ok(last.flightMs < first.flightMs);
  assert.ok(last.flightMs >= NINJA.minFlightMs);
  assert.equal(ninjaLevelPlan(99).level, NINJA.levels);
  assert.equal(ninjaLevelPlan(0).level, 1);
});

test('wave has exactly one correct orb with unique texts', () => {
  const wave = buildNinjaWave(TERMS, 2, { rng: () => 0.42 });
  const plan = ninjaLevelPlan(2);
  assert.equal(wave.orbs.length, plan.orbCount);
  assert.equal(wave.orbs.filter((orb) => orb.correct).length, 1);
  assert.equal(new Set(wave.orbs.map((orb) => orb.text)).size, wave.orbs.length);
  const correct = wave.orbs.find((orb) => orb.correct);
  assert.equal(correct.text, wave.task.zh);
  assert.equal(wave.bombs, plan.bombs);
});

test('wave is deterministic for the same rng', () => {
  const a = buildNinjaWave(TERMS, 1, { rng: makeRng(7) });
  const b = buildNinjaWave(TERMS, 1, { rng: makeRng(7) });
  assert.deepEqual(a, b);
});

test('wave avoids repeating the previous task', () => {
  for (let i = 0; i < 20; i += 1) {
    const first = buildNinjaWave(TERMS, 1, { rng: makeRng(i) });
    const second = buildNinjaWave(TERMS, 1, {
      rng: makeRng(i + 100),
      lastTaskId: first.task.id,
    });
    assert.notEqual(second.task.id, first.task.id);
  }
});

test('buildNinjaWave returns null when the pool is too small', () => {
  assert.equal(buildNinjaWave(TERMS.slice(0, 2), 1), null);
  assert.equal(buildNinjaWave(TERMS.slice(0, 3), NINJA.levels), null);
  assert.ok(buildNinjaWave(TERMS.slice(0, 3), 1));
});

test('combo multiplier grows and caps', () => {
  assert.equal(ninjaMultiplier(0), 1);
  assert.equal(ninjaMultiplier(2), 1);
  assert.equal(ninjaMultiplier(3), 2);
  assert.equal(ninjaMultiplier(6), 3);
  assert.equal(ninjaMultiplier(NINJA.comboStep * NINJA.maxMultiplier), NINJA.maxMultiplier);
  assert.equal(ninjaMultiplier(999), NINJA.maxMultiplier);
});

test('points scale with combo and boss bonus', () => {
  assert.equal(ninjaPoints(0), NINJA.basePoints);
  assert.equal(ninjaPoints(3), NINJA.basePoints * 2);
  assert.equal(ninjaPoints(0, { boss: true }), NINJA.bossPoints);
});