export function prefersReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function qualityTier() {
  if (prefersReducedMotion()) return 'low';
  if (typeof window === 'undefined') return 'medium';
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 4;
  const dpr = window.devicePixelRatio || 1;
  if (cores <= 4 || memory <= 3 || dpr > 2.5) return 'low';
  if (cores <= 6) return 'medium';
  return 'high';
}

export function hasWebGL(scene) {
  return Boolean(scene?.game?.renderer?.gl);
}

export function applyPostFx(scene, options = {}) {
  const { bloomColor = 0xffffff, bloomStrength = 0.45, vignette = true } = options;
  if (!hasWebGL(scene)) return false;
  if (qualityTier() === 'low') return false;
  const camera = scene.cameras.main;
  if (!camera?.postFX) return false;
  try {
    camera.postFX.addBloom(bloomColor, 1, 1, 1, bloomStrength, 5);
    if (vignette) camera.postFX.addVignette(0.5, 0.5, 1.05, 0.28, 0x000000);
    return true;
  } catch {
    return false;
  }
}

export function particleBudget() {
  const tier = qualityTier();
  if (tier === 'low') return 0.5;
  if (tier === 'medium') return 0.75;
  return 1;
}
