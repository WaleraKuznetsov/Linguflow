import { shuffleWithRng } from './random.js';

// «Слово-сёрфер»: бесконечный псевдо-3D забег по трём полосам.
// Ряды (плитки с переводами или препятствия) порождает чистый спавнер:
// справедливость (всегда есть проходная полоса, ряды не пересекаются)
// тестируется без Phaser.
export const SURFER = {
  lives: 3,
  lanes: 3,
  minTerms: 5,
  baseSpeed: 250,
  maxSpeed: 430,
  speedRamp: 0.01,
  basePoints: 10,
  comboStep: 3,
  maxMultiplier: 4,
  hopBonus: 5,
  invulnSeconds: 1.6,
  jumpSeconds: 0.66,
  crashSlowSeconds: 0.8,
  crashSlowFactor: 0.55,
  viewDistance: 2400,
  spawnAhead: 3200,
  firstRowAt: 600,
  rowGap: 470,
  minRowGap: 330,
  rowGapShrink: 0.012,
  rowJitter: 0.35,
  trainLength: 380,
  trainClearance: 170,
  doubleBlockAfter: 2600,
  doubleBlockChance: 0.45,
  trainChance: 0.45,
  tileAfterObstacle: 0.7,
  obstacleAfterTile: 0.55,
  metersPerUnit: 0.05,
};

export function surferTerms(terms) {
  const seen = new Set();
  const result = [];
  for (const term of terms || []) {
    if (!term.ru || !term.zh) continue;
    if (seen.has(term.zh)) continue;
    seen.add(term.zh);
    result.push(term);
  }
  return result;
}

export function canPlaySurfer(terms) {
  return surferTerms(terms).length >= SURFER.minTerms;
}

export function surferSpeed(distance) {
  const safe = Math.max(0, Number(distance) || 0);
  return Math.min(SURFER.maxSpeed, SURFER.baseSpeed + safe * SURFER.speedRamp);
}

export function surferMultiplier(combo) {
  const safe = Math.max(0, Number(combo) || 0);
  return Math.min(SURFER.maxMultiplier, 1 + Math.floor(safe / SURFER.comboStep));
}

export function surferPoints(combo) {
  return SURFER.basePoints * surferMultiplier(combo);
}

// Зазор между рядами сжимается с дистанцией, но не ниже minRowGap.
export function surferRowGap(distance) {
  const safe = Math.max(0, Number(distance) || 0);
  return Math.max(SURFER.minRowGap, SURFER.rowGap - safe * SURFER.rowGapShrink);
}

export function createSurferSpawner(terms, { rng = Math.random, direction = 'ru-zh' } = {}) {
  const pool = surferTerms(terms);
  const dir = direction === 'zh-ru' ? 'zh-ru' : 'ru-zh';
  const laneIds = Array.from({ length: SURFER.lanes }, (_, index) => index);
  let cursor = SURFER.firstRowAt;
  let lastTaskId = null;
  let lastKind = null;
  let id = 1;

  const taskText = (term) => (dir === 'ru-zh' ? term.ru : term.zh);
  const tileText = (term) => (dir === 'ru-zh' ? term.zh : term.ru);

  function buildTileRow(distance) {
    const candidates = pool.filter((term) => term.id !== lastTaskId);
    const taskList = candidates.length > 0 ? candidates : pool;
    const task = taskList[Math.floor(rng() * taskList.length) % taskList.length];

    // На рельсах только верный вариант: задача — добраться до его полосы,
    // объезжая составы и перепрыгивая барьеры.
    const correctLane = Math.floor(rng() * SURFER.lanes) % SURFER.lanes;
    lastTaskId = task.id;
    return {
      id: id++,
      kind: 'tiles',
      distance,
      task,
      tiles: [
        {
          lane: correctLane,
          termId: task.id,
          text: tileText(task),
          correct: true,
        },
      ],
    };
  }

  function buildObstacleRow(distance) {
    const lanes = shuffleWithRng(laneIds, rng);
    const canDouble =
      distance >= SURFER.doubleBlockAfter && rng() < SURFER.doubleBlockChance;
    const blockCount = canDouble ? 2 : 1;
    const obstacles = [];
    for (let index = 0; index < blockCount; index += 1) {
      const isTrain = rng() < SURFER.trainChance;
      obstacles.push({
        lane: lanes[index],
        type: isTrain ? 'train' : 'barrier',
        length: isTrain ? SURFER.trainLength : 0,
        resolved: false,
        hit: false,
      });
    }
    return { id: id++, kind: 'obstacle', distance, obstacles };
  }

  function step(distance) {
    const rows = [];
    if (pool.length < SURFER.lanes) return rows;
    let guard = 0;
    while (cursor < distance + SURFER.spawnAhead && guard < 96) {
      guard += 1;
      const roll = rng();
      let row;
      if (lastKind === 'obstacle') {
        row = roll < SURFER.tileAfterObstacle ? buildTileRow(cursor) : buildObstacleRow(cursor);
      } else {
        row = roll < SURFER.obstacleAfterTile ? buildObstacleRow(cursor) : buildTileRow(cursor);
      }
      rows.push(row);
      lastKind = row.kind;
      const gap = surferRowGap(cursor) * (1 - SURFER.rowJitter / 2 + rng() * SURFER.rowJitter);
      const hasTrain =
        row.kind === 'obstacle' && row.obstacles.some((item) => item.type === 'train');
      cursor += gap + (hasTrain ? SURFER.trainLength + SURFER.trainClearance : 0);
    }
    return rows;
  }

  return { pool, direction: dir, taskText, tileText, step };
}