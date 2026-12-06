import { RUNNER, VIRTUAL } from '@/lib/games/runner';

const TEXT_FONT = '"Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif';

function roundRectPath(ctx, x, y, w, h, r) {
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

// Один масштаб на обе оси: пропорции спрайта не зависят от пропорций экрана.
// На узком телефоне масштаб чуть уменьшаем, чтобы вперёд было видно больше мира —
// иначе барьеры выныривают почти вплотную и на реакцию не остаётся времени.
export function getMetrics(width, height) {
  const fitScale = height / VIRTUAL.height;
  const minWorld = 520;
  const scale = Math.min(fitScale, width / minWorld);
  const groundY = height * VIRTUAL.ground;
  const worldWidth = scale > 0 ? width / scale : VIRTUAL.width;
  return { width, height, scale, groundY, worldWidth };
}

export function worldWidthFor(width, height) {
  return getMetrics(width, height).worldWidth;
}

function drawBackground(ctx, m, distance) {
  const sky = ctx.createLinearGradient(0, 0, 0, m.height);
  sky.addColorStop(0, '#0b1020');
  sky.addColorStop(0.7, '#1e1b4b');
  sky.addColorStop(1, '#312e81');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, m.width, m.height);

  const scroll = distance * m.scale;
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 28; i += 1) {
    const layer = 0.15 + (i % 3) * 0.1;
    let x = ((i * 173) % m.width) - scroll * layer * 0.4;
    x = ((x % m.width) + m.width) % m.width;
    const y = (i * 59) % (m.groundY * 0.7) + 8;
    const size = i % 4 === 0 ? 3 : 2;
    ctx.fillRect(x, y, size, size);
  }

  ctx.fillStyle = 'rgba(99,102,241,0.18)';
  const hillStep = 160;
  const shift = (scroll * 0.25) % hillStep;
  for (let i = -1; i < m.width / hillStep + 2; i += 1) {
    const bx = i * hillStep - shift;
    ctx.beginPath();
    ctx.moveTo(bx, m.groundY);
    ctx.lineTo(bx + 55, m.groundY - 22 * m.scale);
    ctx.lineTo(bx + 110, m.groundY);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#1e1b4b';
  ctx.fillRect(0, m.groundY, m.width, m.height - m.groundY);
  ctx.fillStyle = '#818cf8';
  ctx.fillRect(0, m.groundY, m.width, Math.max(2, 3 * m.scale));

  ctx.fillStyle = 'rgba(165,180,252,0.35)';
  const tile = 46;
  const offset = (scroll % tile + tile) % tile;
  for (let x = -offset; x < m.width; x += tile) {
    ctx.fillRect(x, m.groundY + 12 * m.scale, 22, Math.max(2, 3 * m.scale));
  }
}

function drawStudent(ctx, m, state, flashOn) {
  const s = m.scale;
  const w = RUNNER.playerWidth * s;
  const h = RUNNER.playerHeight * s;
  const x = RUNNER.playerX * s;
  const baseY = m.groundY - state.y * s;
  const airborne = state.y > 4;
  const phase = (state.distance * 0.02) % (Math.PI * 2);
  const swing = airborne ? 0 : Math.sin(phase);
  const bob = airborne ? 0 : Math.abs(Math.sin(phase)) * 2 * s;

  ctx.save();
  ctx.translate(x + w / 2, baseY - bob);

  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  const shadowScale = Math.max(0.4, 1 - state.y / 260);
  ctx.beginPath();
  ctx.ellipse(0, bob + 2 * s, w * 0.45 * shadowScale, 3 * s * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  const legLen = h * 0.3;
  const legW = w * 0.2;
  const legOffsets = airborne ? [-0.18, 0.18] : [swing, -swing];
  legOffsets.forEach((offset, index) => {
    ctx.save();
    ctx.translate((index === 0 ? -1 : 1) * w * 0.15, -legLen);
    ctx.rotate(airborne ? (index === 0 ? 0.7 : -0.5) : offset * 0.8);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-legW / 2, 0, legW, legLen);
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(-legW / 2 - s, legLen - 3 * s, legW + 3 * s, 3 * s);
    ctx.restore();
  });

  const bodyH = h * 0.4;
  const bodyW = w * 0.62;
  const bodyTop = -legLen - bodyH;

  ctx.fillStyle = flashOn ? '#ef4444' : '#f59e0b';
  roundRectPath(ctx, -w * 0.78, bodyTop + bodyH * 0.12, w * 0.4, bodyH * 0.85, 4 * s);
  ctx.fill();
  ctx.fillStyle = flashOn ? '#fca5a5' : '#d97706';
  ctx.fillRect(-w * 0.72, bodyTop + bodyH * 0.38, w * 0.28, Math.max(2, 3 * s));

  ctx.fillStyle = flashOn ? '#f87171' : '#6366f1';
  roundRectPath(ctx, -bodyW / 2, bodyTop, bodyW, bodyH, 5 * s);
  ctx.fill();

  ctx.strokeStyle = flashOn ? '#f87171' : '#4f46e5';
  ctx.lineWidth = Math.max(2, w * 0.14);
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (airborne) {
    ctx.moveTo(bodyW * 0.3, bodyTop + bodyH * 0.25);
    ctx.lineTo(bodyW * 0.62, bodyTop - bodyH * 0.25);
  } else {
    ctx.moveTo(bodyW * 0.3, bodyTop + bodyH * 0.25);
    ctx.lineTo(bodyW * 0.3 + swing * w * 0.3, bodyTop + bodyH * 0.8);
  }
  ctx.stroke();

  const headR = h * 0.2;
  const headY = bodyTop - headR * 0.75;
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(0, headY, headR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(0, headY - headR * 0.35, headR * 1.02, Math.PI, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(1.5, 2 * s);
  ctx.strokeRect(headR * 0.05, headY - headR * 0.2, headR * 0.5, headR * 0.45);
  ctx.strokeRect(headR * 0.62, headY - headR * 0.2, headR * 0.45, headR * 0.45);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(headR * 0.3, headY, 2.5 * s, 2.5 * s);
  ctx.fillRect(headR * 0.78, headY, 2.5 * s, 2.5 * s);

  if (flashOn) {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(headR * 0.4, headY + headR * 0.55, headR * 0.18, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = Math.max(1.5, 2 * s);
    ctx.beginPath();
    ctx.arc(headR * 0.4, headY + headR * 0.4, headR * 0.28, 0.1, Math.PI - 0.1);
    ctx.stroke();
  }

  ctx.restore();
}

function drawBarrier(ctx, m, item) {
  const s = m.scale;
  const w = RUNNER.obstacleWidth * s;
  const h = RUNNER.obstacleHeight * s;
  const x = item.x * s;
  const y = m.groundY - h;
  if (x > m.width + w || x + w < -w) return;

  ctx.save();
  ctx.globalAlpha = item.resolved ? 0.4 : 1;

  const gradient = ctx.createLinearGradient(0, y, 0, y + h);
  gradient.addColorStop(0, '#7c3aed');
  gradient.addColorStop(1, '#4338ca');
  ctx.fillStyle = gradient;
  roundRectPath(ctx, x, y, w, h, 7 * s);
  ctx.fill();
  ctx.strokeStyle = '#c4b5fd';
  ctx.lineWidth = Math.max(2, 3 * s);
  ctx.stroke();

  const chars = [...item.text].length;
  const size = Math.max(11, Math.min(h * 0.52, (w * 0.84) / Math.max(1, chars * 0.95)));
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.round(size)}px ${TEXT_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(item.text, x + w / 2, y + h / 2 + 1);

  ctx.restore();
}

function drawBurst(ctx, m, burst, now) {
  const age = (now - burst.at) / 600;
  if (age >= 1) return false;
  const s = m.scale;
  const x = burst.x * s;
  const y = m.groundY - burst.y * s;
  const radius = (20 + age * 70) * s;
  ctx.save();
  ctx.globalAlpha = 1 - age;
  ctx.strokeStyle = burst.color;
  ctx.lineWidth = Math.max(2, 5 * s * (1 - age));
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = burst.color;
  ctx.font = `900 ${Math.round((26 - age * 6) * s)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(burst.label, x, y - radius - 8 * s * age);
  ctx.restore();
  return true;
}

export function drawScene(ctx, state, bursts, width, height, now) {
  const m = getMetrics(width, height);
  const shakeBase = state.hurt > 0 ? 10 * (state.hurt / RUNNER.hurtSeconds) : 0;

  ctx.save();
  ctx.translate((Math.random() - 0.5) * shakeBase, (Math.random() - 0.5) * shakeBase * 0.6);
  drawBackground(ctx, m, state.distance);
  for (const item of state.obstacles) drawBarrier(ctx, m, item);

  const flashOn = state.hurt > 0 && Math.floor(now / 90) % 2 === 0;
  drawStudent(ctx, m, state, flashOn);

  let alive = 0;
  for (const burst of bursts) {
    if (drawBurst(ctx, m, burst, now)) alive += 1;
  }
  ctx.restore();

  if (state.hurt > 0) {
    ctx.save();
    const strength = state.hurt / RUNNER.hurtSeconds;
    const vignette = ctx.createRadialGradient(
      width / 2,
      height / 2,
      height * 0.25,
      width / 2,
      height / 2,
      height * 0.85,
    );
    vignette.addColorStop(0, 'rgba(239,68,68,0)');
    vignette.addColorStop(1, `rgba(239,68,68,${0.55 * strength})`);
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  return alive;
}
