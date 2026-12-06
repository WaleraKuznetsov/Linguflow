export const KENNEY_ROOT = '/kenney';

export const ASSETS = {
  robotRun0: 'robot/run0.png',
  robotRun1: 'robot/run1.png',
  robotRun2: 'robot/run2.png',
  robotJump: 'robot/jump.png',
  robotFall: 'robot/fall.png',
  robotHurt: 'robot/hurt.png',
  robotIdle: 'robot/idle.png',
  robotCheer0: 'robot/cheer0.png',
  robotCheer1: 'robot/cheer1.png',
  robotHit: 'robot/hit.png',

  bgGrass: 'bg/colored_grass.png',
  bgBlueGrass: 'bg/blue_grass.png',
  bgCloud1: 'bg/cloudLayer1.png',
  bgCloud2: 'bg/cloudLayer2.png',
  bgHills: 'bg/hillsLarge.png',
  bgMountains: 'bg/mountains.png',
  bgMountain: 'bg/mountainA.png',
  bgGround: 'bg/groundLayer1.png',
  bgBush1: 'bg/bush1.png',
  bgBush2: 'bg/bush2.png',
  bgTree: 'bg/tree1.png',
  bgSun: 'bg/sun.png',

  groundLeft: 'ground/grassLeft.png',
  groundMid: 'ground/grassMid.png',
  groundRight: 'ground/grassRight.png',
  groundCenter: 'ground/grassCenter.png',

  planet0: 'space/planet00.png',
  planet3: 'space/planet03.png',
  meteorBig: 'space/meteor_detailedLarge.png',
  meteor: 'space/meteor_large.png',
  ship: 'space/ship_A.png',
  station: 'space/station_A.png',
  starBig: 'space/star_large.png',
  starMid: 'space/star_medium.png',
  effectPurple: 'space/effect_purple.png',
  effectYellow: 'space/effect_yellow.png',
  exclamation: 'space/exclamation.png',

  boom0: 'explosion/0.png',
  boom1: 'explosion/1.png',
  boom2: 'explosion/2.png',
  boom3: 'explosion/3.png',
  boom4: 'explosion/4.png',
  boom5: 'explosion/5.png',
  boom6: 'explosion/6.png',
  boom7: 'explosion/7.png',
  boom8: 'explosion/8.png',

  pLight: 'particles/light_01.png',
  pLight2: 'particles/light_02.png',
  pSpark: 'particles/spark_01.png',
  pSpark2: 'particles/spark_02.png',
  pStar: 'particles/star_01.png',
  pStar2: 'particles/star_02.png',
  pCircle: 'particles/circle_01.png',
  pCircle2: 'particles/circle_02.png',
  pSmoke: 'particles/smoke_01.png',
  pSmoke2: 'particles/smoke_02.png',
  pFlame: 'particles/flame_01.png',
  pFlame2: 'particles/flame_02.png',
  pTrace: 'particles/trace_01.png',
  pTrace2: 'particles/trace_02.png',
  pTwirl: 'particles/twirl_01.png',
  pMagic: 'particles/magic_01.png',
  pMagic2: 'particles/magic_02.png',
  pFlare: 'particles/flare_01.png',

  uiGreenButton: 'ui/green_button.png',
  uiGreenRound: 'ui/green_round.png',
  uiYellowButton: 'ui/yellow_button.png',
  uiYellowRound: 'ui/yellow_round.png',
  uiBlueButton: 'ui/blue_button.png',
  uiBlueRound: 'ui/blue_round.png',
  uiRedButton: 'ui/red_button.png',
  uiRedRound: 'ui/red_round.png',
  uiGreyButton: 'ui/grey_button.png',
  uiGreyRound: 'ui/grey_round.png',
  uiPlay: 'ui/icon_play.png',
  uiRepeat: 'ui/icon_repeat.png',
  uiCheck: 'ui/icon_check.png',
  uiCross: 'ui/icon_cross.png',
  uiStar: 'ui/star.png',
};

export const BOOM_FRAMES = ['boom0', 'boom1', 'boom2', 'boom3', 'boom4', 'boom5', 'boom6', 'boom7', 'boom8'];
export const RUN_FRAMES = ['robotRun0', 'robotRun1', 'robotRun2'];

export function assetUrl(path) {
  return `${KENNEY_ROOT}/${path}`;
}

export function loadImages(scene, keys) {
  for (const key of keys) {
    if (scene.textures.exists(key)) continue;
    const path = ASSETS[key];
    if (path) scene.load.image(key, assetUrl(path));
  }
}

function hasTextures(scene, keys) {
  return keys.every((key) => scene.textures.exists(key));
}

export function ensureAnimations(scene) {
  if (hasTextures(scene, RUN_FRAMES) && !scene.anims.exists('robot-run')) {
    scene.anims.create({
      key: 'robot-run',
      frames: RUN_FRAMES.map((key) => ({ key })),
      frameRate: 12,
      repeat: -1,
    });
  }
  if (hasTextures(scene, ['robotIdle']) && !scene.anims.exists('robot-idle')) {
    scene.anims.create({
      key: 'robot-idle',
      frames: [{ key: 'robotIdle' }],
      frameRate: 1,
    });
  }
  if (hasTextures(scene, ['robotCheer0', 'robotCheer1']) && !scene.anims.exists('robot-cheer')) {
    scene.anims.create({
      key: 'robot-cheer',
      frames: [{ key: 'robotCheer0' }, { key: 'robotCheer1' }],
      frameRate: 6,
      repeat: -1,
    });
  }
  if (hasTextures(scene, BOOM_FRAMES) && !scene.anims.exists('explosion')) {
    scene.anims.create({
      key: 'explosion',
      frames: BOOM_FRAMES.map((key) => ({ key })),
      frameRate: 22,
      repeat: 0,
    });
  }
}
