import test from 'node:test';
import assert from 'node:assert/strict';
import { translationOf, playableTerms } from '../src/lib/games/arcade.js';
import {
  MATCH,
  buildMatchDeck,
  pairCards,
  removePair,
  appendPair,
  comboMultiplier,
  matchPoints,
  timeAfterMiss,
  matchRank,
  canPlayMatch,
} from '../src/lib/games/matchMadness.js';
import {
  CATCHER,
  catcherTerms,
  canPlayCatcher,
  catcherFallMs,
  buildCatcherRound,
  clampPlatform,
  platformWidthFor,
  platformHits,
  catcherPoints,
} from '../src/lib/games/catcher.js';
import {
  ASTEROID,
  canPlayAsteroid,
  asteroidFallMs,
  buildAsteroidRound,
  shuffleButtons,
  correctButtonIndex,
} from '../src/lib/games/asteroid.js';
import {
  RUNNER,
  canPlayRunner,
  runnerSpeed,
  jumpApex,
  clearHeight,
  speedScaleFor,
  jumpWindowSeconds,
  wallCount,
  buildWave,
  createRunnerState,
  stepRunner,
} from '../src/lib/games/runner.js';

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

test('translationOf prefers Chinese and falls back to English', () => {
  assert.deepEqual(translationOf({ zh: '漏洞' }), { text: '漏洞', lang: 'zh' });
  assert.deepEqual(translationOf({ en: 'bug' }), { text: 'bug', lang: 'en' });
  assert.equal(translationOf({}), null);
  assert.equal(translationOf(null), null);
});

test('playableTerms dedupes by translation', () => {
  const terms = [
    { id: 1, ru: 'a', zh: '同' },
    { id: 2, ru: 'b', zh: '同' },
    { id: 3, ru: 'c', zh: '异' },
  ];
  assert.equal(playableTerms(terms).length, 2);
  assert.equal(playableTerms(TERMS).length, TERMS.length);
});

test('buildMatchDeck makes a shuffled deck of RU/ZH pairs', () => {
  const { cards } = buildMatchDeck(TERMS, { pairs: 6, seed: 1 });
  assert.equal(cards.length, 12);
  const byPair = new Map();
  for (const card of cards) byPair.set(card.pairId, [...(byPair.get(card.pairId) || []), card]);
  assert.equal(byPair.size, 6);
  for (const pair of byPair.values()) {
    assert.deepEqual(pair.map((card) => card.lang).sort(), ['ru', 'zh']);
  }
  assert.equal(new Set(cards.map((card) => card.id)).size, 12);
});

test('buildMatchDeck is deterministic for a seed', () => {
  const a = buildMatchDeck(TERMS, { seed: 9 }).cards.map((card) => card.id);
  const b = buildMatchDeck(TERMS, { seed: 9 }).cards.map((card) => card.id);
  assert.deepEqual(a, b);
});

test('match deck refill helpers keep pair integrity', () => {
  const { cards } = buildMatchDeck(TERMS, { pairs: 6, seed: 3 });
  const removed = removePair(cards, cards[0].pairId);
  assert.equal(removed.length, 10);
  const spare = TERMS.find((term) => !cards.some((card) => card.pairId === term.id));
  const refilled = appendPair(removed, spare);
  assert.equal(refilled.length, 12);
  assert.equal(pairCards(spare).length, 2);
});

test('comboMultiplier grows every 3 and caps', () => {
  assert.equal(comboMultiplier(0), 1);
  assert.equal(comboMultiplier(2), 1);
  assert.equal(comboMultiplier(3), 2);
  assert.equal(comboMultiplier(6), 3);
  assert.equal(comboMultiplier(60), MATCH.maxMultiplier);
  assert.equal(matchPoints(3), MATCH.basePoints * 2);
});

test('timeAfterMiss subtracts the penalty and never goes negative', () => {
  assert.equal(timeAfterMiss(10000), 10000 - MATCH.penaltyMs);
  assert.equal(timeAfterMiss(500), 0);
});

test('matchRank and canPlayMatch', () => {
  assert.equal(matchRank(0), 'c');
  assert.equal(matchRank(400), 'b');
  assert.equal(matchRank(700), 'a');
  assert.equal(matchRank(1000), 's');
  assert.equal(canPlayMatch(TERMS), true);
  assert.equal(canPlayMatch(TERMS.slice(0, 5)), false);
});

test('catcher round has exactly one correct option', () => {
  const round = buildCatcherRound(TERMS, { seed: 4 });
  assert.equal(round.options.length, CATCHER.options);
  assert.equal(round.options.filter((option) => option.correct).length, 1);
  const correct = round.options.find((option) => option.correct);
  assert.equal(correct.text, round.target.ru);
  assert.equal(new Set(round.options.map((option) => option.text)).size, CATCHER.options);
});

test('catcher difficulty, platform and scoring', () => {
  assert.equal(catcherFallMs(0), CATCHER.startFallMs);
  assert.equal(catcherFallMs(999), CATCHER.minFallMs);
  assert.equal(clampPlatform(-1), CATCHER.platformWidth / 2);
  assert.equal(clampPlatform(2), 1 - CATCHER.platformWidth / 2);
  assert.equal(platformHits(0.5, 0.26, 0.6, 0.2), true);
  assert.equal(platformHits(0.1, 0.26, 0.9, 0.2), false);
  assert.equal(catcherPoints(3), 30);
  assert.equal(canPlayCatcher(TERMS), true);
  assert.equal(catcherTerms([{ id: 1, ru: 'a', zh: '' }]).length, 0);
  assert.equal(buildCatcherRound(TERMS.slice(0, 3), { seed: 1 }), null);
});

test('catcher platform width is capped on wide screens', () => {
  assert.equal(platformWidthFor(400), CATCHER.platformWidth);
  assert.ok(platformWidthFor(1600) < CATCHER.platformWidth);
  assert.ok(Math.abs(platformWidthFor(1600) * 1600 - CATCHER.platformMaxPx) < 1e-9);
  assert.equal(platformWidthFor(0), CATCHER.platformWidth);
});

test('asteroid round has 4 buttons with one correct', () => {
  const round = buildAsteroidRound(TERMS, { seed: 2 });
  assert.equal(round.buttons.length, ASTEROID.buttons);
  assert.equal(round.buttons.filter((button) => button.correct).length, 1);
  assert.equal(round.buttons[correctButtonIndex(round.buttons)].text, round.target.ru);
});

test('shuffleButtons permutes but keeps the correct answer', () => {
  const round = buildAsteroidRound(TERMS, { seed: 2 });
  const shuffled = shuffleButtons(round.buttons, { seed: 77 });
  assert.equal(shuffled.length, round.buttons.length);
  assert.deepEqual(
    shuffled.map((button) => button.id).sort(),
    round.buttons.map((button) => button.id).sort(),
  );
  assert.equal(shuffled.find((button) => button.correct).text, round.target.ru);
});

test('asteroid difficulty and readiness', () => {
  assert.equal(asteroidFallMs(0), ASTEROID.startFallMs);
  assert.equal(asteroidFallMs(999), ASTEROID.minFallMs);
  assert.equal(canPlayAsteroid(TERMS), true);
  assert.equal(canPlayAsteroid(TERMS.slice(0, 3)), false);
});

const hitCenter = RUNNER.playerX + RUNNER.playerWidth / 2;

function runnerState() {
  return createRunnerState(TERMS, () => 0.1);
}

function oneBarrier(state, kind, termId, { y = 0, vy = 0 } = {}) {
  return {
    ...state,
    y,
    vy,
    obstacles: [
      {
        id: 99,
        kind,
        termId,
        text: 'x',
        x: hitCenter - RUNNER.obstacleWidth / 2,
        resolved: false,
        fate: null,
      },
    ],
  };
}

function otherTerm(state) {
  return TERMS.find((term) => term.id !== state.task.id);
}

test('speed scale keeps jump windows playable on any screen width', () => {
  for (const worldWidth of [200, 300, 480, 800, 1024, 2000]) {
    const scale = speedScaleFor(worldWidth);
    assert.ok(scale >= 0.8 && scale <= 1.6);
    assert.ok(
      jumpWindowSeconds(RUNNER.maxSpeed * scale) > 0.15,
      `window too small at world ${worldWidth} (scale ${scale})`,
    );
  }
});

test('runner speed ramps up and is capped', () => {
  assert.equal(runnerSpeed(0), RUNNER.startSpeed);
  assert.equal(runnerSpeed(999), RUNNER.maxSpeed);
  assert.equal(canPlayRunner(TERMS), true);
  assert.equal(createRunnerState(TERMS.slice(0, 3)), null);
});

test('a jump clears a barrier with a real margin', () => {
  assert.ok(jumpApex() > RUNNER.obstacleHeight * 1.4);
  assert.ok(clearHeight() < RUNNER.obstacleHeight);
});

test('there is always a usable jump window, even at top speed', () => {
  assert.ok(jumpWindowSeconds(RUNNER.startSpeed) > 0.15);
  assert.ok(jumpWindowSeconds(RUNNER.maxSpeed) > 0.15);
});

test('runner jump follows gravity and lands back', () => {
  let state = { ...runnerState(), obstacles: [] };
  let result = stepRunner(state, 0.016, { jump: true, rng: () => 0.1 });
  assert.ok(result.events.some((event) => event.type === 'jump'));
  assert.ok(result.state.y > 0);

  let peak = 0;
  state = result.state;
  for (let i = 0; i < 200; i += 1) {
    result = stepRunner(state, 0.016, { rng: () => 0.1 });
    state = { ...result.state, obstacles: [{ id: 1, kind: 'wall', termId: 0, x: 999, resolved: false }] };
    peak = Math.max(peak, state.y);
  }
  assert.equal(state.y, 0);
  assert.ok(peak <= jumpApex() + 0.5);
  assert.ok(peak > RUNNER.obstacleHeight);
});

test('runner cannot double jump in the air', () => {
  let state = { ...runnerState(), obstacles: [] };
  state = stepRunner(state, 0.016, { jump: true }).state;
  const before = state.vy;
  const result = stepRunner(state, 0.016, { jump: true });
  assert.ok(!result.events.some((event) => event.type === 'jump'));
  assert.ok(result.state.vy < before);
});

test('running through the correct gate collects it', () => {
  const state = oneBarrier(runnerState(), 'gate', runnerState().task.id);
  const { state: next, events } = stepRunner(state, 0.016);
  assert.ok(events.some((event) => event.type === 'collect'));
  assert.equal(next.score, RUNNER.pointsPerCollect);
  assert.equal(next.lives, RUNNER.lives);
  assert.ok(next.speed > RUNNER.startSpeed);
});

test('jumping over the correct gate costs a life', () => {
  const base = runnerState();
  let state = oneBarrier(base, 'gate', base.task.id, { y: RUNNER.obstacleHeight + 20, vy: 0 });
  state.obstacles[0].x = RUNNER.playerX - RUNNER.obstacleWidth;
  const { state: next, events } = stepRunner({ ...state, y: RUNNER.obstacleHeight + 20 }, 0.016);
  assert.ok(events.some((event) => event.type === 'miss'));
  assert.equal(next.lives, RUNNER.lives - 1);
  assert.equal(next.score, 0);
});

test('running into a wall costs a life', () => {
  const base = runnerState();
  const state = oneBarrier(base, 'wall', otherTerm(base).id);
  const { state: next, events } = stepRunner(state, 0.016);
  assert.ok(events.some((event) => event.type === 'crash'));
  assert.equal(next.lives, RUNNER.lives - 1);
  assert.ok(next.hurt > 0);
});

test('jumping over a wall is safe', () => {
  const base = runnerState();
  const state = oneBarrier(base, 'wall', otherTerm(base).id, { y: RUNNER.obstacleHeight + 20, vy: 0 });
  const { state: next, events } = stepRunner(state, 0.016);
  assert.ok(!events.some((event) => event.type === 'crash'));
  assert.equal(next.lives, RUNNER.lives);
});

test('a wave has exactly one gate and keeps the task until it passes', () => {
  const base = runnerState();
  const wave = buildWave({ ...base, nextId: 1 }, () => 0.3);
  assert.equal(wave.filter((item) => item.kind === 'gate').length, 1);
  assert.equal(wave.find((item) => item.kind === 'gate').termId, base.task.id);
  assert.equal(wave.length, 1 + wallCount(base.collected));
  assert.equal(new Set(wave.map((item) => item.termId)).size, wave.length);

  const gap = wave[1].x - wave[0].x;
  assert.ok(gap >= RUNNER.obstacleWidth + base.speed);

  const task = base.task.id;
  let state = base;
  for (let i = 0; i < 30; i += 1) {
    state = stepRunner(state, 0.016, { rng: () => 0.2 }).state;
    if (state.obstacles.some((item) => !item.resolved)) {
      assert.equal(state.task.id, task);
    }
  }
});

test('a jump pressed just before landing is buffered and fires on touchdown', () => {
  let state = { ...runnerState(), obstacles: [] };
  state = stepRunner(state, 0.016, { jump: true }).state;
  // descend until just above the ground, then press slightly early
  for (let i = 0; i < 200; i += 1) {
    state = stepRunner(state, 0.016).state;
    if (state.vy < 0 && state.y < 30) break;
  }
  assert.ok(state.y > 0, 'still airborne');
  assert.ok(state.vy < 0, 'descending');
  const buffered = stepRunner(state, 0.016, { jump: true });
  assert.ok(buffered.state.buffer > 0, 'jump request must be remembered');
  let result = buffered.state;
  let jumped = false;
  for (let i = 0; i < 40; i += 1) {
    const step = stepRunner(result, 0.016);
    result = step.state;
    if (step.events.some((event) => event.type === 'jump')) jumped = true;
    if (jumped) break;
  }
  assert.ok(jumped, 'buffered jump should fire after landing');
});

test('holding the button does not chain jumps forever', () => {
  let state = { ...runnerState(), obstacles: [] };
  let jumps = 0;
  for (let i = 0; i < 240; i += 1) {
    const step = stepRunner(state, 0.016, { jump: true });
    state = step.state;
    if (step.events.some((event) => event.type === 'jump')) jumps += 1;
  }
  assert.ok(jumps >= 2, 'buffering makes repeated presses work');
  assert.ok(jumps <= 12, 'but cannot machine-gun jumps');
});

test('barriers are far enough apart to land between jumps', () => {
  const base = runnerState();
  for (const speed of [RUNNER.startSpeed, RUNNER.maxSpeed]) {
    const wave = buildWave({ ...base, collected: 8, speed, nextId: 1 }, () => 0.5);
    const xs = wave.map((item) => item.x).sort((a, b) => a - b);
    const minGap = Math.min(...xs.slice(1).map((x, i) => x - xs[i]));
    const jumpSpan = (2 * RUNNER.jumpVelocity / RUNNER.gravity) * speed;
    assert.ok(minGap > jumpSpan * 0.8, `gap ${minGap} too small at speed ${speed}`);
  }
});

test('resolved barriers are removed and do not pile up', () => {
  let state = runnerState();
  let peak = 0;
  for (let i = 0; i < 1500 && state.status === 'running'; i += 1) {
    state = stepRunner(state, 1 / 60, { rng: () => 0.4 }).state;
    peak = Math.max(peak, state.obstacles.length);
  }
  assert.ok(peak <= 6, `obstacles piled up to ${peak}`);
  assert.ok(state.obstacles.length <= 6);
});

test('a new wave and task appear after the old wave is resolved', () => {
  const base = runnerState();
  const state = {
    ...base,
    obstacles: [
      {
        id: 50,
        kind: 'gate',
        termId: base.task.id,
        text: 'x',
        x: hitCenter - RUNNER.obstacleWidth / 2,
        resolved: false,
        fate: null,
      },
    ],
  };
  const { state: next, events } = stepRunner(state, 0.016, { rng: () => 0.7 });
  assert.ok(events.some((event) => event.type === 'wave'));
  assert.notEqual(next.task.id, base.task.id);
  assert.ok(next.obstacles.some((item) => !item.resolved));
});

test('runner ends the game at zero lives and then freezes', () => {
  const base = runnerState();
  const state = oneBarrier({ ...base, lives: 1 }, 'wall', otherTerm(base).id);
  const { state: next, events } = stepRunner(state, 0.016);
  assert.equal(next.status, 'over');
  assert.ok(events.some((event) => event.type === 'over'));
  assert.equal(stepRunner(next, 0.016).events.length, 0);
});

test('a player who jumps only walls and runs gates can play forever', () => {
  let state = runnerState();
  const rng = () => 0.37;
  for (let i = 0; i < 12000 && state.status === 'running'; i += 1) {
    const hitLeft = RUNNER.playerX + (RUNNER.playerWidth - RUNNER.hitWidth) / 2;
    const target = state.obstacles.find((item) => !item.resolved);
    let jump = false;
    if (target && target.kind === 'wall' && state.y === 0) {
      const lead = (target.x - (hitLeft + RUNNER.hitWidth)) / state.speed;
      const airtime = (2 * RUNNER.jumpVelocity) / RUNNER.gravity;
      const needed = (RUNNER.hitWidth + RUNNER.obstacleWidth) / state.speed;
      if (lead <= (airtime - needed) / 2 + 0.05 && lead > 0) jump = true;
    }
    state = stepRunner(state, 1 / 60, { jump, rng }).state;
  }
  assert.equal(state.status, 'running');
  assert.equal(state.lives, RUNNER.lives);
  assert.ok(state.collected > 10);
});
