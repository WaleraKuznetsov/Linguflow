import { makeRng, shuffleWithRng } from './random.js';
import { translationOf } from './arcade.js';

export const CATCHER = {
  lives: 3,
  pointsPerCatch: 10,
  startFallMs: 9000,
  minFallMs: 3000,
  fallSpeedup: 300,
  spawnDelayMs: 1500,
  options: 3,
  platformSpeed: 0.9,
  platformWidth: 0.26,
  // На широких экранах доля от ширины даёт слишком большую платформу,
  // поэтому ширина дополнительно ограничивается в пикселях.
  platformMaxPx: 200,
};

export function catcherTerms(terms) {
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

export function canPlayCatcher(terms) {
  return catcherTerms(terms).length >= 4;
}

export function catcherFallMs(caught) {
  const safe = Math.max(0, Number(caught) || 0);
  return Math.max(CATCHER.minFallMs, CATCHER.startFallMs - safe * CATCHER.fallSpeedup);
}

export function buildCatcherRound(terms, { seed } = {}) {
  const pool = catcherTerms(terms);
  if (pool.length < 4) return null;
  const rng = makeRng(seed);
  const target = pool[Math.floor(rng() * pool.length)];
  const distractors = shuffleWithRng(
    pool.filter((term) => term.id !== target.id),
    rng,
  ).slice(0, CATCHER.options - 1);

  return {
    target,
    options: shuffleWithRng([target, ...distractors], rng).map((term) => ({
      id: term.id,
      text: term.ru,
      correct: term.id === target.id,
    })),
  };
}

export function clampPlatform(x, width = CATCHER.platformWidth) {
  const value = Number(x) || 0;
  return Math.min(1 - width / 2, Math.max(width / 2, value));
}

export function platformWidthFor(width) {
  const safe = Math.max(1, Number(width) || 1);
  return Math.min(CATCHER.platformWidth, CATCHER.platformMaxPx / safe);
}

export function platformHits(platformX, platformWidth, wordX, wordWidth) {
  return Math.abs(platformX - wordX) <= platformWidth / 2 + wordWidth / 2;
}

export function catcherPoints(caught) {
  return Math.max(0, Number(caught) || 0) * CATCHER.pointsPerCatch;
}
