import { makeRng, shuffleWithRng } from './random.js';

// «Нитро-рейс»: конечная гонка по трассе из трёх полос.
// Ворота с переводами и метеориты размечены в мировых пикселях дистанции,
// поэтому трассу можно построить детерминированно и протестировать без Phaser.
export const RACE = {
  lives: 5,
  lanes: 3,
  basePoints: 10,
  comboStep: 3,
  maxMultiplier: 4,
  minTerms: 4,
  raceDistance: 9000,
  startSpeed: 240,
  maxSpeed: 320,
  speedRamp: 0.009,
  slowMultiplier: 0.65,
  slowSeconds: 0.9,
  // Нитро не ускоряет скролл (читабельность), а лишь отрывает игрока от ботов.
  nitroSeconds: 1.2,
  rubberNormal: 0.22,
  rubberNitro: 0.08,
  // Замедление времени у самой линии ворот: финальное перестроение и дочитывание.
  slowmoWindow: 260,
  slowmoFactor: 0.75,
  firstGateAt: 800,
  firstMeteorAt: 1150,
  gateEvery: 780,
  meteorEvery: 1000,
  gateSafeGap: 220,
  finishBonus: [300, 150, 60],
  bots: 2,
};

export function raceTerms(terms) {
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

export function canPlayRace(terms) {
  return raceTerms(terms).length >= RACE.minTerms;
}

export function raceSpeed(distance) {
  const safe = Math.max(0, Number(distance) || 0);
  return Math.min(RACE.maxSpeed, RACE.startSpeed + safe * RACE.speedRamp);
}

// Плавное замедление времени при подходе к воротам: 1 вдали, slowmoFactor у линии.
export function approachDilation(gap) {
  const value = Number(gap);
  if (!Number.isFinite(value) || value >= RACE.slowmoWindow) return 1;
  const t = 1 - Math.max(0, value) / RACE.slowmoWindow;
  return 1 - (1 - RACE.slowmoFactor) * t;
}

export function raceMultiplier(combo) {
  const safe = Math.max(0, Number(combo) || 0);
  return Math.min(RACE.maxMultiplier, 1 + Math.floor(safe / RACE.comboStep));
}

export function racePoints(combo) {
  return RACE.basePoints * raceMultiplier(combo);
}

export function racePosition(distance, botDistances) {
  const me = Number(distance) || 0;
  let position = 1;
  for (const bot of botDistances || []) {
    if ((Number(bot) || 0) > me) position += 1;
  }
  return position;
}

export function buildRaceGate(pool, { rng = Math.random, lastTaskId = null } = {}) {
  if (pool.length < RACE.lanes) return null;
  const candidates = pool.filter((term) => term.id !== lastTaskId);
  const taskList = candidates.length > 0 ? candidates : pool;
  const task = taskList[Math.floor(rng() * taskList.length) % taskList.length];

  const distractors = shuffleWithRng(
    pool.filter((term) => term.id !== task.id),
    rng,
  ).slice(0, RACE.lanes - 1);

  const correctLane = Math.floor(rng() * RACE.lanes) % RACE.lanes;
  const others = shuffleWithRng(
    distractors,
    rng,
  );
  const lanes = new Array(RACE.lanes).fill(null);
  lanes[correctLane] = task;
  let slot = 0;
  for (let lane = 0; lane < RACE.lanes; lane += 1) {
    if (lanes[lane]) continue;
    lanes[lane] = others[slot++];
  }

  return {
    task,
    gates: lanes.map((term, lane) => ({
      lane,
      termId: term.id,
      text: term.zh,
      correct: term.id === task.id,
    })),
  };
}

export function buildRaceTrack(terms, { rng = Math.random } = {}) {
  const pool = raceTerms(terms);
  if (pool.length < RACE.lanes) return null;

  const gates = [];
  const meteors = [];
  const limit = RACE.raceDistance - 500;
  let gateDistance = RACE.firstGateAt;
  let meteorDistance = RACE.firstMeteorAt;
  let lastTaskId = null;
  let id = 1;

  while (gateDistance < limit || meteorDistance < limit) {
    if (gateDistance <= meteorDistance) {
      const gate = buildRaceGate(pool, { rng, lastTaskId });
      if (gate) {
        lastTaskId = gate.task.id;
        gates.push({ id: id++, distance: gateDistance, ...gate });
      }
      gateDistance += RACE.gateEvery * (0.85 + rng() * 0.3);
    } else {
      meteors.push({
        id: id++,
        distance: meteorDistance,
        lane: Math.floor(rng() * RACE.lanes) % RACE.lanes,
      });
      meteorDistance += RACE.meteorEvery * (0.85 + rng() * 0.3);
    }
  }

  for (const meteor of meteors) {
    let guard = 0;
    while (guard < 12 && gates.some((gate) => Math.abs(gate.distance - meteor.distance) < RACE.gateSafeGap)) {
      meteor.distance += 230;
      guard += 1;
    }
  }

  return { gates, meteors };
}

export function createRaceRng(seed) {
  return makeRng(seed);
}