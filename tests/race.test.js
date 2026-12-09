import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/lib/games/random.js';
import {
  RACE,
  raceTerms,
  canPlayRace,
  raceSpeed,
  raceMultiplier,
  racePoints,
  racePosition,
  buildRaceTrack,
  approachDilation,
} from '../src/lib/games/race.js';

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

test('raceTerms dedupes by zh and requires ru+zh', () => {
  const terms = [
    { id: 1, ru: 'a', zh: '同' },
    { id: 2, ru: 'b', zh: '同' },
    { id: 3, ru: 'c', zh: '' },
    { id: 4, ru: '', zh: '异' },
    { id: 5, ru: 'd', zh: '异' },
  ];
  assert.deepEqual(raceTerms(terms).map((term) => term.id), [1, 5]);
});

test('canPlayRace requires enough terms', () => {
  assert.equal(canPlayRace(TERMS), true);
  assert.equal(canPlayRace(TERMS.slice(0, RACE.minTerms - 1)), false);
});

test('race speed ramps up and is capped', () => {
  assert.equal(raceSpeed(0), RACE.startSpeed);
  assert.equal(raceSpeed(1_000_000), RACE.maxSpeed);
  assert.ok(raceSpeed(1000) > RACE.startSpeed);
  assert.ok(raceSpeed(1000) < RACE.maxSpeed);
});

test('approach dilation slows only the final approach to gates', () => {
  assert.equal(approachDilation(RACE.slowmoWindow + 100), 1);
  assert.equal(approachDilation(Infinity), 1);
  assert.equal(approachDilation(Number.NaN), 1);
  assert.equal(approachDilation(0), RACE.slowmoFactor);
  const mid = approachDilation(RACE.slowmoWindow / 2);
  assert.ok(mid > RACE.slowmoFactor && mid < 1);
  assert.ok(approachDilation(100) < approachDilation(200));
});

test('combo multiplier and points', () => {
  assert.equal(raceMultiplier(0), 1);
  assert.equal(raceMultiplier(2), 1);
  assert.equal(raceMultiplier(3), 2);
  assert.equal(raceMultiplier(RACE.comboStep * RACE.maxMultiplier), RACE.maxMultiplier);
  assert.equal(racePoints(0), RACE.basePoints);
  assert.equal(racePoints(3), RACE.basePoints * 2);
});

test('racePosition counts bots ahead of the player', () => {
  assert.equal(racePosition(100, [120, 90]), 2);
  assert.equal(racePosition(100, [90, 80]), 1);
  assert.equal(racePosition(100, []), 1);
});

test('track gates cover all lanes with exactly one correct', () => {
  for (let seed = 1; seed <= 6; seed += 1) {
    const track = buildRaceTrack(TERMS, { rng: makeRng(seed) });
    assert.ok(track.gates.length > 0);
    for (const gate of track.gates) {
      assert.equal(gate.gates.length, RACE.lanes);
      assert.deepEqual(
        gate.gates.map((panel) => panel.lane).sort(),
        [0, 1, 2],
      );
      assert.equal(gate.gates.filter((panel) => panel.correct).length, 1);
      assert.equal(new Set(gate.gates.map((panel) => panel.text)).size, RACE.lanes);
      const correct = gate.gates.find((panel) => panel.correct);
      assert.equal(correct.text, gate.task.zh);
    }
    for (const meteor of track.meteors) {
      assert.ok(meteor.lane >= 0 && meteor.lane < RACE.lanes);
    }
  }
});

test('track meteors are kept away from gates', () => {
  const track = buildRaceTrack(TERMS, { rng: makeRng(11) });
  for (const meteor of track.meteors) {
    const tooClose = track.gates.some(
      (gate) => Math.abs(gate.distance - meteor.distance) < RACE.gateSafeGap,
    );
    assert.equal(tooClose, false);
  }
});

test('track is deterministic and tasks do not repeat in a row', () => {
  const a = buildRaceTrack(TERMS, { rng: makeRng(21) });
  const b = buildRaceTrack(TERMS, { rng: makeRng(21) });
  assert.deepEqual(a, b);
  for (let i = 1; i < a.gates.length; i += 1) {
    assert.notEqual(a.gates[i].task.id, a.gates[i - 1].task.id);
  }
});

test('buildRaceTrack returns null when the pool is too small', () => {
  assert.equal(buildRaceTrack(TERMS.slice(0, 2)), null);
  assert.ok(buildRaceTrack(TERMS.slice(0, RACE.lanes)));
});