// Псевдо-3D проекция для аркад: мировая глубина z (мировые единицы,
// 0 — плоскость камеры/игрока) проецируется в экранные координаты.
// Чем дальше z, тем меньше масштаб, тем выше y и тем ближе полосы
// сходятся к точке схода у горизонта. Чистая математика без зависимостей.
export function createProjection(options = {}) {
  const {
    width = 480,
    height = 640,
    horizon = 0.3,
    ground = 0.86,
    focal = 320,
    lanes = 3,
    laneWidth = 0.24,
  } = options;

  // Ширина «коридора» игры: на широком десктопе трасса не растягивается
  // на весь экран, а занимает центральную полосу со сценографией по бокам.
  const fieldWidth = Math.max(120, Math.min(width, Number(options.fieldWidth) || width));
  const horizonY = height * horizon;
  const groundY = height * ground;
  const centerX = width / 2;
  const laneWidthPx = fieldWidth * laneWidth;
  const laneCount = Math.max(1, Math.round(lanes));

  const scaleAt = (z) => {
    const safe = Math.max(0, Number(z) || 0);
    return focal / (focal + safe);
  };

  const yAt = (z) => horizonY + (groundY - horizonY) * scaleAt(z);

  const xAt = (lane, z) =>
    centerX + (lane - (laneCount - 1) / 2) * laneWidthPx * scaleAt(z);

  const fogAt = (z, { near = 0, far = 2600, min = 0.12 } = {}) => {
    const safe = Math.max(0, Number(z) || 0);
    const span = Math.max(1, far - near);
    const t = Math.min(1, Math.max(0, (safe - near) / span));
    return 1 - (1 - min) * t;
  };

  // Depth для Phaser: дальние объекты рисуются ниже по слоям (меньше depth).
  const depthAt = (z, base = 0) =>
    base + Math.round(1000 / (1 + Math.max(0, Number(z) || 0) * 0.02));

  return {
    width,
    height,
    lanes: laneCount,
    focal,
    fieldWidth,
    horizonY,
    groundY,
    centerX,
    laneWidthPx,
    scaleAt,
    yAt,
    xAt,
    fogAt,
    depthAt,
  };
}

// Полосы evenly spaced объектов (разметка, опоры), бегущих на камеру:
// мировые позиции k*spacing проецируются в z = k*spacing - scroll.
// Возвращает возрастающий список z в диапазоне [0, maxZ].
export function scrollStripes(scroll, { spacing = 200, count = 12, maxZ = 2400 } = {}) {
  const distance = Math.max(0, Number(scroll) || 0);
  const step = Math.max(1, Number(spacing) || 200);
  const limit = Math.max(step, Number(maxZ) || 2400);
  const maxCount = Math.max(1, Number(count) || 12);
  const first = Math.floor(distance / step);
  const result = [];
  for (let index = first; result.length < maxCount; index += 1) {
    const z = index * step - distance;
    if (z < 0) continue;
    if (z > limit) break;
    result.push(z);
  }
  return result;
}