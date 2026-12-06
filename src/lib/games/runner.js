import { translationOf } from './arcade.js';

// Мир игры — фиксированные "виртуальные пиксели" с постоянным масштабом по обеим осям.
// Поэтому персонаж и барьеры никогда не растягиваются: широкий экран показывает больше
// мира по горизонтали, но геометрия и физика одинаковы на телефоне и на ПК.
export const VIRTUAL = { width: 800, height: 480, ground: 0.8 };

export const RUNNER = {
  lives: 3,
  pointsPerCollect: 20,
  // Медленный разгон: игрок успевает прочитать иероглиф и решить, прыгать или нет.
  startSpeed: 120,
  maxSpeed: 260,
  speedStep: 5,
  // Долгий высокий прыжок: персонаж держится над барьером около секунды.
  gravity: 950,
  jumpVelocity: 600,
  playerX: 72,
  playerWidth: 46,
  playerHeight: 80,
  // Узкий хитбокс и компактный барьер дают широкое окно для прыжка.
  hitWidth: 14,
  obstacleWidth: 46,
  obstacleHeight: 50,
  forgive: 10,
  // Нажатие чуть раньше приземления не теряется (буфер), а чуть позже отрыва — прощается (coyote).
  jumpBufferSeconds: 0.22,
  coyoteSeconds: 0.12,
  spacingSeconds: 1.9,
  spawnMargin: 24,
  defaultWorldWidth: VIRTUAL.width,
  hurtSeconds: 0.7,
  wallsAfter: 4,
};

export function runnerTerms(terms) {
  const seen = new Set();
  const result = [];
  for (const term of terms || []) {
    if (!translationOf(term) || !term.ru || !term.zh) continue;
    if (seen.has(term.zh)) continue;
    seen.add(term.zh);
    result.push(term);
  }
  return result;
}

export function canPlayRunner(terms) {
  return runnerTerms(terms).length >= 4;
}

export function runnerSpeed(collected) {
  const safe = Math.max(0, Number(collected) || 0);
  return Math.min(RUNNER.maxSpeed, RUNNER.startSpeed + safe * RUNNER.speedStep);
}

export function jumpApex() {
  return (RUNNER.jumpVelocity * RUNNER.jumpVelocity) / (2 * RUNNER.gravity);
}

export function clearHeight() {
  return RUNNER.obstacleHeight - RUNNER.forgive;
}

export function timeAboveClearHeight() {
  const v = RUNNER.jumpVelocity;
  const g = RUNNER.gravity;
  const h = clearHeight();
  const disc = v * v - 2 * g * h;
  if (disc <= 0) return 0;
  const root = Math.sqrt(disc);
  return (2 * root) / g;
}

export function jumpWindowSeconds(speed) {
  const overlap = (RUNNER.hitWidth + RUNNER.obstacleWidth) / speed;
  return timeAboveClearHeight() - overlap;
}

export function wallCount(collected) {
  return collected >= RUNNER.wallsAfter ? 2 : 1;
}

function pick(list, rng) {
  return list[Math.floor(rng() * list.length) % list.length];
}

function shuffle(list, rng) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function nextTask(pool, current, rng) {
  return pick(pool.filter((term) => term.id !== current.id), rng);
}

export function buildWave(state, rng) {
  const walls = shuffle(
    state.pool.filter((term) => term.id !== state.task.id),
    rng,
  ).slice(0, wallCount(state.collected));
  const order = shuffle(
    [{ kind: 'gate', term: state.task }, ...walls.map((term) => ({ kind: 'wall', term }))],
    rng,
  );
  const worldWidth = state.worldWidth || RUNNER.defaultWorldWidth;
  const startX = worldWidth + RUNNER.spawnMargin;
  const step = RUNNER.obstacleWidth + state.speed * RUNNER.spacingSeconds;
  return order.map((entry, index) => ({
    id: state.nextId + index,
    kind: entry.kind,
    termId: entry.term.id,
    text: entry.term.zh,
    x: startX + index * step,
    resolved: false,
    fate: null,
  }));
}

export function createRunnerState(terms, rng = Math.random, worldWidth = RUNNER.defaultWorldWidth) {
  const pool = runnerTerms(terms);
  if (pool.length < 4) return null;
  const base = {
    pool,
    status: 'running',
    speed: RUNNER.startSpeed,
    distance: 0,
    y: 0,
    vy: 0,
    lives: RUNNER.lives,
    score: 0,
    collected: 0,
    hurt: 0,
    task: pick(pool, rng),
    obstacles: [],
    nextId: 1,
    worldWidth,
  };
  const wave = buildWave(base, rng);
  return { ...base, obstacles: wave, nextId: base.nextId + wave.length };
}

function overlapsHitbox(item) {
  const hitLeft = RUNNER.playerX + (RUNNER.playerWidth - RUNNER.hitWidth) / 2;
  const hitRight = hitLeft + RUNNER.hitWidth;
  return item.x < hitRight && item.x + RUNNER.obstacleWidth > hitLeft;
}

function hasPassed(item) {
  const hitLeft = RUNNER.playerX + (RUNNER.playerWidth - RUNNER.hitWidth) / 2;
  return item.x + RUNNER.obstacleWidth <= hitLeft;
}

export function speedScaleFor(worldWidth) {
  const width = Number(worldWidth) || RUNNER.defaultWorldWidth;
  return Math.max(0.8, Math.min(1.6, width / RUNNER.defaultWorldWidth));
}

export function stepRunner(
  state,
  dtRaw,
  { jump = false, rng = Math.random, worldWidth, speedScale = 1 } = {},
) {
  if (!state || state.status !== 'running') return { state, events: [] };

  const dt = Math.min(0.05, Math.max(0, Number(dtRaw) || 0));
  const events = [];
  const scale = Math.max(0.2, Number(speedScale) || 1);
  const next = { ...state };
  if (worldWidth && worldWidth > 0) next.worldWidth = worldWidth;

  // Буфер нажатия: игрок может нажать чуть раньше приземления — прыжок сработает при касании земли.
  let buffer = state.buffer || 0;
  if (jump) buffer = RUNNER.jumpBufferSeconds;
  buffer = Math.max(0, buffer - dt);

  const grounded = state.y <= 0 && state.vy <= 0;
  // Coyote-time действует только если игрок СОШЁЛ с земли сам, а не прыгнул:
  // иначе получался бы двойной прыжок в воздухе.
  let coyote = Math.max(0, (state.coyote || 0) - dt);
  if (grounded) coyote = RUNNER.coyoteSeconds;

  let vy = state.vy;
  if (buffer > 0 && (grounded || coyote > 0)) {
    vy = RUNNER.jumpVelocity;
    buffer = 0;
    coyote = 0;
    events.push({ type: 'jump' });
  }
  vy -= RUNNER.gravity * dt;
  let y = state.y + vy * dt;
  if (y <= 0) {
    y = 0;
    vy = 0;
  }
  next.buffer = buffer;
  next.coyote = y > 0 ? coyote : RUNNER.coyoteSeconds;
  next.y = y;
  next.vy = vy;
  next.distance = state.distance + state.speed * scale * dt;
  next.hurt = Math.max(0, state.hurt - dt);

  const move = state.speed * scale * dt;
  const obstacles = state.obstacles.map((item) => ({ ...item, x: item.x - move }));
  const onGround = next.y < clearHeight();

  const loseLife = (type, item) => {
    next.lives -= 1;
    next.hurt = RUNNER.hurtSeconds;
    events.push({ type, obstacle: item });
  };

  for (const item of obstacles) {
    if (item.resolved) continue;

    if (overlapsHitbox(item) && onGround) {
      item.resolved = true;
      if (item.kind === 'gate') {
        item.fate = 'collected';
        next.collected += 1;
        next.score += RUNNER.pointsPerCollect;
        next.speed = runnerSpeed(next.collected);
        events.push({ type: 'collect', obstacle: item });
      } else {
        item.fate = 'crashed';
        loseLife('crash', item);
      }
    } else if (hasPassed(item)) {
      item.resolved = true;
      if (item.kind === 'gate') {
        item.fate = 'missed';
        loseLife('miss', item);
      } else {
        item.fate = 'cleared';
        events.push({ type: 'clear', obstacle: item });
      }
    }
  }

  let alive = obstacles.filter((item) => item.x + RUNNER.obstacleWidth > -RUNNER.obstacleWidth);
  next.obstacles = alive;

  if (next.lives <= 0) {
    next.lives = 0;
    next.status = 'over';
    events.push({ type: 'over' });
    return { state: next, events };
  }

  if (alive.every((item) => item.resolved)) {
    next.task = nextTask(next.pool, next.task, rng);
    const wave = buildWave({ ...next, speed: next.speed * scale }, rng);
    next.nextId += wave.length;
    alive = [...alive, ...wave];
    next.obstacles = alive;
    events.push({ type: 'wave', task: next.task });
  }

  return { state: next, events };
}
