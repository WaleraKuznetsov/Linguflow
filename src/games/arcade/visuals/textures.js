import { hexNumberToCss } from './palette';

export function ensureGradientTexture(scene, key, stops, size = 256) {
  if (scene.textures.exists(key)) return key;
  const texture = scene.textures.createCanvas(key, size, size);
  const ctx = texture.getContext();
  const gradient = ctx.createLinearGradient(0, 0, 0, size);
  for (const stop of stops) {
    gradient.addColorStop(stop.at, hexNumberToCss(stop.color));
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  texture.refresh();
  return key;
}

export function ensureRadialTexture(scene, key, inner, outer, size = 128) {
  if (scene.textures.exists(key)) return key;
  const texture = scene.textures.createCanvas(key, size, size);
  const ctx = texture.getContext();
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, hexNumberToCss(inner));
  gradient.addColorStop(1, hexNumberToCss(outer));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  texture.refresh();
  return key;
}

export function ensureStarTexture(scene, key, size = 256, count = 90) {
  if (scene.textures.exists(key)) return key;
  const texture = scene.textures.createCanvas(key, size, size);
  const ctx = texture.getContext();
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < count; i += 1) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const radius = Math.random() * 1.6 + 0.4;
    ctx.globalAlpha = 0.3 + Math.random() * 0.7;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  texture.refresh();
  return key;
}

// Векторный корабль в grayscale: рантайм-тинт окрашивает его в цвет гонщика.
export function ensureShipTexture(scene, key, size = 128) {
  if (scene.textures.exists(key)) return key;
  const texture = scene.textures.createCanvas(key, size, size);
  const ctx = texture.getContext();
  const c = size / 2;
  ctx.clearRect(0, 0, size, size);

  ctx.fillStyle = '#c3cedd';
  ctx.beginPath();
  ctx.moveTo(c - 6, c - 16);
  ctx.lineTo(c - 46, c + 32);
  ctx.lineTo(c - 32, c + 40);
  ctx.lineTo(c - 8, c + 16);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(c + 6, c - 16);
  ctx.lineTo(c + 46, c + 32);
  ctx.lineTo(c + 32, c + 40);
  ctx.lineTo(c + 8, c + 16);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(c, c - 54);
  ctx.quadraticCurveTo(c + 15, c - 18, c + 12, c + 26);
  ctx.lineTo(c + 8, c + 40);
  ctx.lineTo(c - 8, c + 40);
  ctx.lineTo(c - 12, c + 26);
  ctx.quadraticCurveTo(c - 15, c - 18, c, c - 54);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#aebccb';
  ctx.beginPath();
  ctx.moveTo(c + 3, c - 40);
  ctx.quadraticCurveTo(c + 12, c - 10, c + 10, c + 26);
  ctx.lineTo(c + 8, c + 40);
  ctx.lineTo(c + 2, c + 40);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#48607d';
  ctx.beginPath();
  ctx.ellipse(c, c - 12, 7, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#dce9f7';
  ctx.beginPath();
  ctx.ellipse(c - 2, c - 17, 3, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#7c8ba1';
  ctx.fillRect(c - 11, c + 38, 8, 9);
  ctx.fillRect(c + 3, c + 38, 8, 9);

  texture.refresh();
  return key;
}

// Силуэт города для горизонта: дома со светящимися окнами.
export function ensureSkylineTexture(scene, key, options = {}) {
  const {
    width = 1024,
    height = 200,
    color = '#322659',
    windowColor = '#ffe9a8',
    litChance = 0.4,
  } = options;
  if (scene.textures.exists(key)) return key;
  const texture = scene.textures.createCanvas(key, width, height);
  const ctx = texture.getContext();
  ctx.clearRect(0, 0, width, height);
  let x = -12;
  while (x < width + 12) {
    const bw = 30 + Math.random() * 54;
    const bh = height * (0.26 + Math.random() * 0.68);
    const top = height - bh;
    ctx.fillStyle = color;
    ctx.fillRect(x, top, bw - 6, bh);
    if (Math.random() < 0.3) ctx.fillRect(x + bw * 0.4, top - 15, 4, 15);
    ctx.fillStyle = windowColor;
    const cols = Math.max(1, Math.floor((bw - 16) / 13));
    const rows = Math.max(1, Math.floor((bh - 14) / 17));
    for (let cx = 0; cx < cols; cx += 1) {
      for (let cy = 0; cy < rows; cy += 1) {
        if (Math.random() > litChance) continue;
        ctx.globalAlpha = 0.3 + Math.random() * 0.55;
        ctx.fillRect(x + 9 + cx * 13, top + 9 + cy * 17, 5, 8);
      }
    }
    ctx.globalAlpha = 1;
    x += bw;
  }
  texture.refresh();
  return key;
}

// Векторный астероид: неровный корпус, кратеры и блик.
export function ensureMeteorTexture(scene, key, size = 96) {
  if (scene.textures.exists(key)) return key;
  const texture = scene.textures.createCanvas(key, size, size);
  const ctx = texture.getContext();
  const c = size / 2;
  ctx.clearRect(0, 0, size, size);

  const points = 12;
  ctx.beginPath();
  for (let i = 0; i <= points; i += 1) {
    const angle = (i / points) * Math.PI * 2;
    const radius = c * (0.7 + 0.14 * Math.sin(i * 2.7) + 0.08 * Math.cos(i * 5.1));
    const x = c + Math.cos(angle) * radius;
    const y = c + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = '#8a6a4f';
  ctx.fill();
  ctx.strokeStyle = '#5d4433';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#6e523d';
  const craters = [
    [0.36, 0.4, 0.15],
    [0.63, 0.3, 0.1],
    [0.5, 0.66, 0.12],
    [0.72, 0.58, 0.07],
  ];
  for (const [fx, fy, fr] of craters) {
    ctx.beginPath();
    ctx.arc(size * fx, size * fy, size * fr, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(255, 240, 210, 0.45)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(c, c, c * 0.62, Math.PI * 1.05, Math.PI * 1.6);
  ctx.stroke();

  texture.refresh();
  return key;
}
