import { particleBudget, prefersReducedMotion } from './postfx';

export function squash(scene, target, { x = 1.12, y = 0.88, duration = 110 } = {}) {
  if (!target || prefersReducedMotion()) return;
  const baseX = target.scaleX;
  const baseY = target.scaleY;
  scene.tweens.add({
    targets: target,
    scaleX: baseX * x,
    scaleY: baseY * y,
    duration,
    yoyo: true,
    ease: 'Quad.easeOut',
    onComplete: () => target.setScale(baseX, baseY),
  });
}

export function pop(scene, target, { from = 0.6, duration = 220 } = {}) {
  if (!target) return;
  target.setScale(from);
  scene.tweens.add({
    targets: target,
    scale: 1,
    duration,
    ease: 'Back.easeOut',
  });
}

export function floatingText(scene, layer, x, y, text, options = {}) {
  const {
    color = '#ffffff',
    size = 22,
    rise = 48,
    duration = 720,
    stroke = '#17324d',
    strokeThickness = 4,
    fontSize,
  } = options;
  const label = scene.add
    .text(x, y, text, {
      fontFamily: 'sans-serif',
      fontSize: `${fontSize || size}px`,
      color,
      fontStyle: 'bold',
      stroke,
      strokeThickness,
    })
    .setOrigin(0.5);
  layer?.add(label);
  scene.tweens.add({
    targets: label,
    y: y - rise,
    alpha: 0,
    duration,
    ease: 'Cubic.easeOut',
    onComplete: () => label.destroy(),
  });
  return label;
}

export function shockwave(scene, layer, x, y, color = 0xffffff, options = {}) {
  const { radius = 90, duration = 420, width = 5, alpha = 0.9 } = options;
  if (prefersReducedMotion()) return null;
  const ring = scene.add.circle(x, y, 12, 0xffffff, 0);
  ring.setStrokeStyle(width, color, alpha);
  layer?.add(ring);
  scene.tweens.add({
    targets: ring,
    scale: radius / 12,
    alpha: 0,
    duration,
    ease: 'Cubic.easeOut',
    onComplete: () => ring.destroy(),
  });
  return ring;
}

export function burst(emitter, x, y, count = 14) {
  if (!emitter) return;
  const amount = Math.max(2, Math.round(count * particleBudget()));
  emitter.explode(amount, x, y);
}

export function cameraPunch(scene, intensity = 0.008, duration = 180) {
  if (prefersReducedMotion()) return;
  scene.cameras.main.shake(duration, intensity);
}

export function cameraFlash(scene, r, g, b, duration = 140) {
  if (prefersReducedMotion()) return;
  scene.cameras.main.flash(duration, r, g, b);
}

export function countUp(target, from, to, onUpdate, duration = 500) {
  if (prefersReducedMotion()) {
    onUpdate(to);
    return null;
  }
  const counter = { value: from };
  return target.tweens.add({
    targets: counter,
    value: to,
    duration,
    ease: 'Cubic.easeOut',
    onUpdate: () => onUpdate(Math.round(counter.value)),
  });
}
