import { makeRng, shuffleWithRng } from './random.js';

// «Слово-ниндзя»: конечные уровни. Каждый уровень — волны сфер с переводами,
// в конце уровня — босс-баг, которого ломают верными ответами.
export const NINJA = {
  lives: 3,
  levels: 3,
  wavesPerLevel: 3,
  // HP босса = baseBossHp + номер уровня: 3, 4, 5.
  baseBossHp: 2,
  basePoints: 10,
  bossPoints: 25,
  comboStep: 3,
  maxMultiplier: 4,
  minTerms: 5,
  orbCountMin: 3,
  orbCountMax: 4,
  startFlightMs: 4200,
  minFlightMs: 2800,
  flightStepMs: 600,
};

export function ninjaTerms(terms) {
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

export function canPlayNinja(terms) {
  return ninjaTerms(terms).length >= NINJA.minTerms;
}

export function ninjaLevelPlan(level) {
  const safe = Math.max(1, Math.min(NINJA.levels, Math.round(Number(level) || 1)));
  return {
    level: safe,
    waves: NINJA.wavesPerLevel,
    bossHp: NINJA.baseBossHp + safe,
    orbCount: Math.min(NINJA.orbCountMax, NINJA.orbCountMin + safe - 1),
    bombs: safe >= 2 ? 1 : 0,
    flightMs: Math.max(
      NINJA.minFlightMs,
      NINJA.startFlightMs - (safe - 1) * NINJA.flightStepMs,
    ),
  };
}

export function ninjaMultiplier(combo) {
  const safe = Math.max(0, Number(combo) || 0);
  return Math.min(NINJA.maxMultiplier, 1 + Math.floor(safe / NINJA.comboStep));
}

export function ninjaPoints(combo, { boss = false } = {}) {
  const base = boss ? NINJA.bossPoints : NINJA.basePoints;
  return base * ninjaMultiplier(combo);
}

export function buildNinjaWave(terms, level, { rng = Math.random, lastTaskId = null } = {}) {
  const pool = ninjaTerms(terms);
  const plan = ninjaLevelPlan(level);
  if (pool.length < plan.orbCount) return null;

  const candidates = pool.filter((term) => term.id !== lastTaskId);
  const taskList = candidates.length > 0 ? candidates : pool;
  const task = taskList[Math.floor(rng() * taskList.length) % taskList.length];

  const distractors = shuffleWithRng(
    pool.filter((term) => term.id !== task.id),
    rng,
  ).slice(0, plan.orbCount - 1);

  return {
    task,
    plan,
    orbs: shuffleWithRng([task, ...distractors], rng).map((term) => ({
      termId: term.id,
      text: term.zh,
      correct: term.id === task.id,
    })),
    bombs: plan.bombs,
  };
}

export function createNinjaRng(seed) {
  return makeRng(seed);
}