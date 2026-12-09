import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../src/lib/games/random.js';
import {
  SURFER,
  surferTerms,
  canPlaySurfer,
  surferSpeed,
  surferMultiplier,
  surferPoints,
  surferRowGap,
  createSurferSpawner,
} from '../src/lib/games/surfer.js';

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

test('surferTerms dedupes by zh and requires ru+zh', () => {
  const terms = [
    { id: 1, ru: 'a', zh: '同' },
    { id: 2, ru: 'b', zh: '同' },
    { id: 3, ru: 'c', zh: '' },
    { id: 4, ru: '', zh: '异' },
    { id: 5, ru: 'd', zh: '异' },
  ];
  assert.deepEqual(surferTerms(terms).map((term) => term.id), [1, 5]);
});

test('canPlaySurfer requires enough terms', () => {
  assert.equal(canPlaySurfer(TERMS), true);
  assert.equal(canPlaySurfer(TERMS.slice(0, SURFER.minTerms - 1)), false);
});

test('surfer speed ramps up and is capped', () => {
  assert.equal(surferSpeed(0), SURFER.baseSpeed);
  assert.equal(surferSpeed(1_000_000), SURFER.maxSpeed);
  assert.ok(surferSpeed(2000) > SURFER.baseSpeed);
  assert.ok(surferSpeed(2000) < SURFER.maxSpeed);
});

test('surfer combo multiplier and points', () => {
  assert.equal(surferMultiplier(0), 1);
  assert.equal(surferMultiplier(SURFER.comboStep), 2);
  assert.equal(surferPoints(0), SURFER.basePoints);
  assert.equal(surferPoints(SURFER.comboStep), SURFER.basePoints * 2);
  assert.equal(surferMultiplier(999), SURFER.maxMultiplier);
});

test('row gap shrinks with distance but never below minimum', () => {
  assert.equal(surferRowGap(0), SURFER.rowGap);
  assert.ok(surferRowGap(5000) < SURFER.rowGap);
  assert.equal(surferRowGap(1_000_000), SURFER.minRowGap);
  assert.ok(surferRowGap(1000) > surferRowGap(5000));
});

test('spawner is deterministic for the same seed', () => {
  const a = createSurferSpawner(TERMS, { rng: makeRng(7) });
  const b = createSurferSpawner(TERMS, { rng: makeRng(7) });
  assert.deepEqual(a.step(0), b.step(0));
  assert.deepEqual(a.step(1500), b.step(1500));
});

test('spawner respects direction and first row distance', () => {
  const spawner = createSurferSpawner(TERMS, { rng: makeRng(3), direction: 'zh-ru' });
  const [firstRow] = spawner.step(0);
  assert.ok(firstRow.distance >= SURFER.firstRowAt);
  assert.equal(firstRow.distance < SURFER.spawnAhead, true);
  if (firstRow.kind === 'tiles') {
    const correct = firstRow.tiles.find((tile) => tile.correct);
    assert.equal(correct.text, firstRow.task.ru);
  }
  const ruZh = createSurferSpawner(TERMS, { rng: makeRng(3) });
  const task = ruZh.pool[0];
  assert.equal(ruZh.taskText(task), task.ru);
  assert.equal(ruZh.tileText(task), task.zh);
});

function collectRows(distanceLimit, seed = 11) {
  const spawner = createSurferSpawner(TERMS, { rng: makeRng(seed) });
  const rows = [];
  for (let distance = 0; distance <= distanceLimit; distance += 250) {
    rows.push(...spawner.step(distance));
  }
  return rows;
}

test('tile rows offer exactly one correct tile on a valid lane', () => {
  const rows = collectRows(20000);
  const tileRows = rows.filter((row) => row.kind === 'tiles');
  assert.ok(tileRows.length > 20);
  for (const row of tileRows) {
    assert.equal(row.tiles.length, 1);
    const tile = row.tiles[0];
    assert.equal(tile.correct, true);
    assert.equal(tile.text, row.task.zh);
    assert.equal(tile.termId, row.task.id);
    assert.ok(tile.lane >= 0 && tile.lane < SURFER.lanes);
  }
});

test('obstacle rows never block every lane', () => {
  const rows = collectRows(20000);
  const obstacleRows = rows.filter((row) => row.kind === 'obstacle');
  assert.ok(obstacleRows.length > 15);
  for (const row of obstacleRows) {
    assert.ok(row.obstacles.length >= 1 && row.obstacles.length < SURFER.lanes);
    const lanes = row.obstacles.map((item) => item.lane);
    assert.equal(new Set(lanes).size, lanes.length);
    for (const obstacle of row.obstacles) {
      if (obstacle.type === 'train') assert.equal(obstacle.length, SURFER.trainLength);
      if (obstacle.type === 'barrier') assert.equal(obstacle.length, 0);
    }
  }
});

test('rows never overlap and trains keep clearance for the next row', () => {
  const rows = collectRows(30000);
  const minGap = SURFER.minRowGap * (1 - SURFER.rowJitter / 2);
  for (let i = 1; i < rows.length; i += 1) {
    const prev = rows[i - 1];
    const curr = rows[i];
    assert.ok(curr.distance > prev.distance);
    const hasTrain =
      prev.kind === 'obstacle' && prev.obstacles.some((item) => item.type === 'train');
    const required = minGap + (hasTrain ? SURFER.trainLength + SURFER.trainClearance : 0);
    assert.ok(
      curr.distance - prev.distance >= required - 1e-6,
      `row ${curr.id} too close after row ${prev.id}`,
    );
  }
});

test('gap between rows shrinks as the run progresses', () => {
  const rows = collectRows(40000);
  const early = [];
  const late = [];
  for (let i = 1; i < rows.length; i += 1) {
    const gap = rows[i].distance - rows[i - 1].distance;
    if (rows[i].distance < 6000) early.push(gap);
    if (rows[i].distance > 24000) late.push(gap);
  }
  const avg = (list) => list.reduce((sum, value) => sum + value, 0) / list.length;
  assert.ok(avg(late) < avg(early));
});