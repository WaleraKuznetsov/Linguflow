import { makeRng, shuffleWithRng } from './random.js';
import { translationOf } from './arcade.js';

export const ASTEROID = {
  lives: 3,
  pointsPerHit: 15,
  startFallMs: 9500,
  minFallMs: 3400,
  fallSpeedup: 260,
  spawnDelayMs: 1600,
  buttons: 4,
  shuffleEveryMs: 2600,
  shuffleStepMs: 200,
};

export function asteroidTerms(terms) {
  const seen = new Set();
  const result = [];
  for (const term of terms || []) {
    if (!translationOf(term) || !term.ru) continue;
    if (seen.has(term.zh)) continue;
    seen.add(term.zh);
    result.push(term);
  }
  return result;
}

export function canPlayAsteroid(terms) {
  return asteroidTerms(terms).length >= 4;
}

export function asteroidFallMs(hits) {
  const safe = Math.max(0, Number(hits) || 0);
  return Math.max(ASTEROID.minFallMs, ASTEROID.startFallMs - safe * ASTEROID.fallSpeedup);
}

export function buildAsteroidRound(terms, { seed } = {}) {
  const pool = asteroidTerms(terms);
  if (pool.length < 4) return null;
  const rng = makeRng(seed);
  const target = pool[Math.floor(rng() * pool.length)];
  const distractors = shuffleWithRng(
    pool.filter((term) => term.id !== target.id),
    rng,
  ).slice(0, ASTEROID.buttons - 1);

  const buttons = shuffleWithRng([target, ...distractors], rng).map((term) => ({
    id: term.id,
    text: term.ru,
    correct: term.id === target.id,
  }));

  return { target, buttons };
}

export function shuffleButtons(buttons, { seed } = {}) {
  const rng = makeRng(seed);
  return shuffleWithRng(buttons, rng);
}

export function correctButtonIndex(buttons) {
  return buttons.findIndex((button) => button.correct);
}
