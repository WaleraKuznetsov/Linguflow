import { makeRng, shuffleWithRng } from './random.js';
import { translationOf } from './arcade.js';

export const MATCH = {
  seconds: 60,
  pairs: 6,
  penaltyMs: 2000,
  basePoints: 10,
  comboStep: 3,
  maxMultiplier: 3,
  refillDelayMs: 180,
};

function cardFor(term, lang) {
  const translation = translationOf(term);
  const text = lang === 'ru' ? term.ru : translation?.text;
  return {
    id: `${lang}:${term.id}`,
    pairId: term.id,
    term,
    lang,
    text,
  };
}

export function buildMatchDeck(terms, { pairs = MATCH.pairs, seed } = {}) {
  const pool = (terms || []).filter((term) => translationOf(term) && term.ru);
  const unique = [];
  const seen = new Set();
  for (const term of pool) {
    if (seen.has(term.id)) continue;
    seen.add(term.id);
    unique.push(term);
  }

  const rng = makeRng(seed);
  const chosen = shuffleWithRng(unique, rng).slice(0, Math.min(pairs, unique.length));
  const cards = [];
  for (const term of chosen) {
    cards.push(cardFor(term, 'ru'));
    cards.push(cardFor(term, 'zh'));
  }
  return { cards: shuffleWithRng(cards, rng) };
}

export function pairCards(term) {
  return [cardFor(term, 'ru'), cardFor(term, 'zh')];
}

export function removePair(cards, pairId) {
  return cards.filter((card) => card.pairId !== pairId);
}

export function appendPair(cards, term) {
  return [...cards, ...pairCards(term)];
}

export function comboMultiplier(combo) {
  const safe = Math.max(0, Number(combo) || 0);
  return Math.min(MATCH.maxMultiplier, 1 + Math.floor(safe / MATCH.comboStep));
}

export function matchPoints(combo) {
  return MATCH.basePoints * comboMultiplier(combo);
}

export function timeAfterMiss(msLeft) {
  return Math.max(0, (Number(msLeft) || 0) - MATCH.penaltyMs);
}

export function matchRank(score) {
  const value = Number(score) || 0;
  if (value >= 900) return 's';
  if (value >= 600) return 'a';
  if (value >= 350) return 'b';
  return 'c';
}

export function canPlayMatch(terms) {
  const seen = new Set();
  for (const term of terms || []) {
    if (!translationOf(term) || !term.ru) continue;
    seen.add(term.id);
  }
  return seen.size >= MATCH.pairs;
}
