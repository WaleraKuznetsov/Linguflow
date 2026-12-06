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
