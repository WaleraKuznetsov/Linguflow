import {
  SURFER,
  createSurferSpawner,
  surferMultiplier,
  surferPoints,
  surferSpeed,
} from '@/lib/games/surfer';
import { createProjection, scrollStripes } from '@/lib/games/projection';
import { loadImages, ensureAnimations } from '../visuals/assets';
import { PALETTES } from '../visuals/palette';
import {
  ensureGradientTexture,
  ensureRadialTexture,
  ensureSkylineTexture,
  ensureStarTexture,
} from '../visuals/textures';
import {
  burst,
  cameraFlash,
  cameraPunch,
  floatingText,
  shockwave,
} from '../visuals/juice';
import { playSfx } from '../sfx';

const TEXT_FONT = '"Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif';
const P = PALETTES.surfer;

function metrics(width, height) {
  const uiScale = Math.max(0.75, Math.min(1.3, Math.min(width / 480, height / 640)));
  const fieldWidth = Math.min(width, height * 0.78, 620);
  const projection = createProjection({
    width,
    height,
    fieldWidth,
    horizon: 0.3,
    ground: 0.86,
    focal: 320,
    lanes: SURFER.lanes,
    laneWidth: 0.27,
  });
  return {
    width,
    height,
    uiScale,
    projection,
    playerY: projection.groundY,
    robotH: Math.max(64, Math.min(120, projection.laneWidthPx)),
    trainH: 92 * uiScale,
    barrierH: 42 * uiScale,
    panelW: projection.laneWidthPx * 0.84,
    panelH: 50 * uiScale,
    tileHover: 88 * uiScale,
    jumpPeak: 118 * uiScale,
    barrierClear: 24 * uiScale,
  };
}

export function createSurferScene(Phaser, bridge) {
  return class SurferScene extends Phaser.Scene {
    constructor() {
      super('linguflow-surfer');
    }

    preload() {
      loadImages(this, [
        'robotIdle',
        'pLight',
        'pStar',
        'pSmoke',
        'pTrace',
        'pCircle',
        'boom0',
        'boom1',
        'boom2',
        'boom3',
        'boom4',
        'boom5',
        'boom6',
        'boom7',
        'boom8',
      ]);
      if (!this.textures.exists('surfer-runner-a')) {
        this.load.svg('surfer-runner-a', '/surfer/runner-a.svg', { width: 220, height: 286 });
        this.load.svg('surfer-runner-b', '/surfer/runner-b.svg', { width: 220, height: 286 });
      }
      if (!this.textures.exists('surfer-train')) {
        this.load.svg('surfer-train', '/surfer/train-rear.svg', { width: 480, height: 400 });
      }
    }

    create() {
      ensureAnimations(this);
      const params = bridge.getParams();
      this.terms = params.terms || [];
      this.direction = params.direction === 'zh-ru' ? 'zh-ru' : 'ru-zh';
      this.spawner = createSurferSpawner(this.terms, {
        rng: Math.random,
        direction: this.direction,
      });
      this.running = true;
      if (this.spawner.pool.length < SURFER.lanes) {
        this.running = false;
        bridge.emit({ type: 'notReady' });
        return;
      }

      this.distance = 0;
      this.lives = SURFER.lives;
      this.wordPoints = 0;
      this.combo = 0;
      this.bestCombo = 0;
      this.hits = 0;
      this.wrong = 0;
      this.crashes = 0;
      this.lane = 1;
      this.robotX = 0;
      this.jumpT = 0;
      this.jumpHeight = 0;
      this.airborne = false;
      this.invuln = 0;
      this.slow = 0;
      this.phase = 'run';
      this.stepTimer = 0;
      this.statsTimer = 0;
      this.rows = [];
      this.rowNodes = new Map();
      this.lastRoundId = null;
      this.pointerStart = null;

      this.m = metrics(this.scale.width, this.scale.height);
      this.robotX = this.m.projection.xAt(this.lane, 0);

      this.buildBackground();
      this.buildTrack();
      this.buildPlayer();
      this.buildParticles();
      this.bindInput();

      this.scale.on('resize', this.onResize, this);
      bridge.register(this);
      bridge.emit({ type: 'ready' });
      this.emitStats('stats');
    }

    buildBackground() {
      const { width, height, uiScale } = this.m;
      const pr = this.m.projection;

      ensureGradientTexture(this, 'surfer-sky', [
        { at: 0, color: P.skyTop },
        { at: 0.55, color: P.skyMid },
        { at: 1, color: P.skyBottom },
      ]);
      ensureStarTexture(this, 'surfer-stars', 256, 70);
      ensureRadialTexture(this, 'surfer-sun', P.sun, 0xf97316, 128);
      ensureSkylineTexture(this, 'surfer-skyline-far', {
        color: '#4c3a82',
        windowColor: '#ffe9a8',
        litChance: 0.3,
      });
      ensureSkylineTexture(this, 'surfer-skyline-near', {
        color: '#322659',
        windowColor: '#ffd98a',
        litChance: 0.5,
      });

      this.sky = this.add.image(0, 0, 'surfer-sky').setOrigin(0, 0).setDepth(0);
      this.stars = this.add
        .tileSprite(0, 0, width, height * 0.42, 'surfer-stars')
        .setOrigin(0, 0)
        .setAlpha(0.28)
        .setDepth(1);
      this.sun = this.add
        .image(width * 0.72, pr.horizonY - 26 * uiScale, 'surfer-sun')
        .setDepth(1)
        .setBlendMode('ADD')
        .setAlpha(0.85);
      this.sunGlow = this.add
        .image(width * 0.72, pr.horizonY - 26 * uiScale, 'pLight')
        .setTint(P.sun)
        .setBlendMode('ADD')
        .setAlpha(0.3)
        .setDepth(1);
      const nearH = 195 * uiScale;
      const farH = 150 * uiScale;
      this.skylineFar = this.add
        .tileSprite(width / 2, pr.horizonY + 4, width, farH, 'surfer-skyline-far')
        .setOrigin(0.5, 1)
        .setAlpha(0.5)
        .setDepth(2);
      this.skylineNear = this.add
        .tileSprite(width / 2, pr.horizonY + 8, width, nearH, 'surfer-skyline-near')
        .setOrigin(0.5, 1)
        .setAlpha(0.92)
        .setDepth(3);
      this.resizeBackground();
    }

    resizeBackground() {
      const { width, height, uiScale } = this.m;
      const pr = this.m.projection;
      const farH = 150 * uiScale;
      const nearH = 195 * uiScale;
      this.sky.setDisplaySize(width, height);
      this.stars.setDisplaySize(width, height * 0.42);
      const sunX = Math.min(width - 70 * uiScale, pr.centerX + pr.fieldWidth * 0.42);
      this.sun.setScale((190 * uiScale) / 128).setPosition(sunX, pr.horizonY - 26 * uiScale);
      this.sunGlow
        .setScale((430 * uiScale) / 512)
        .setPosition(sunX, pr.horizonY - 26 * uiScale);
      this.skylineFar
        .setPosition(pr.centerX, pr.horizonY + 4)
        .setSize(width, farH)
        .setTileScale(farH / 200, farH / 200);
      this.skylineNear
        .setPosition(pr.centerX, pr.horizonY + 8)
        .setSize(width, nearH)
        .setTileScale(nearH / 200, nearH / 200);
    }

    buildTrack() {
      this.trackBase = this.add.graphics().setDepth(4);
      this.trackDynamic = this.add.graphics().setDepth(5);
      this.drawTrackBase();
      this.drawTrackDynamic();
    }

    drawTrackBase() {
      const gfx = this.trackBase;
      const pr = this.m.projection;
      const { width, height, uiScale } = this.m;
      gfx.clear();

      gfx.fillStyle(P.groundDark, 1);
      gfx.fillRect(0, pr.horizonY, width, height - pr.horizonY);

      const sFar = pr.scaleAt(SURFER.viewDistance);
      const sMax = (height - pr.horizonY) / Math.max(1, pr.groundY - pr.horizonY);
      const edge = pr.laneWidthPx * 1.52;
      const edgeFar = pr.laneWidthPx * 1.86;
      const yFar = pr.yAt(SURFER.viewDistance);

      gfx.fillStyle(P.ground, 1);
      gfx.fillPoints(
        [
          { x: pr.centerX - edgeFar * sFar, y: yFar },
          { x: pr.centerX + edgeFar * sFar, y: yFar },
          { x: pr.centerX + edgeFar * sMax, y: height },
          { x: pr.centerX - edgeFar * sMax, y: height },
        ],
        true,
      );

      gfx.fillStyle(P.ballast, 1);
      gfx.fillPoints(
        [
          { x: pr.centerX - edge * sFar, y: yFar },
          { x: pr.centerX + edge * sFar, y: yFar },
          { x: pr.centerX + edge * sMax, y: height },
          { x: pr.centerX - edge * sMax, y: height },
        ],
        true,
      );

      for (const side of [-1, 1]) {
        const wallH = 34 * uiScale;
        const xFar = pr.centerX + side * edgeFar * sFar;
        const xNear = pr.centerX + side * edgeFar * sMax;
        gfx.fillStyle(P.wall, 0.95);
        gfx.fillPoints(
          [
            { x: xFar, y: yFar },
            { x: xFar, y: yFar - wallH * sFar },
            { x: xNear, y: height - wallH * sMax },
            { x: xNear, y: height },
          ],
          true,
        );
        gfx.lineStyle(3, P.wallTop, 0.8);
        gfx.lineBetween(xFar, yFar - wallH * sFar, xNear, height - wallH * sMax);
      }

      for (let lane = 0; lane < SURFER.lanes; lane += 1) {
        for (const side of [-1, 1]) {
          const offset = (lane - (SURFER.lanes - 1) / 2) * pr.laneWidthPx + side * pr.laneWidthPx * 0.28;
          const xFarRail = pr.centerX + offset * sFar;
          const xNearRail = pr.centerX + offset * sMax;
          gfx.lineStyle(3.5, P.rail, 0.8);
          gfx.lineBetween(xFarRail, yFar, xNearRail, height);
          gfx.lineStyle(1.5, 0xffffff, 0.35);
          gfx.lineBetween(xFarRail - 1, yFar, xNearRail - 1, height);
        }
      }

      gfx.fillStyle(P.roadEdge, 0.18);
      gfx.fillRect(pr.centerX - edge * sFar, yFar - 2, edge * 2 * sFar, 4);
    }

    drawTrackDynamic() {
      const gfx = this.trackDynamic;
      const pr = this.m.projection;
      const { uiScale } = this.m;
      gfx.clear();

      const sleepers = scrollStripes(this.distance, {
        spacing: 120,
        count: 18,
        maxZ: SURFER.viewDistance,
      });
      for (const z of sleepers) {
        const z2 = Math.min(z + 24, SURFER.viewDistance);
        const s1 = pr.scaleAt(z);
        const s2 = pr.scaleAt(z2);
        const y1 = pr.yAt(z);
        const y2 = pr.yAt(z2);
        const half1 = pr.laneWidthPx * 0.36 * s1;
        const half2 = pr.laneWidthPx * 0.36 * s2;
        const alpha = 0.8 * pr.fogAt(z, { far: SURFER.viewDistance, min: 0.12 });
        gfx.fillStyle(P.sleeper, alpha);
        for (let lane = 0; lane < SURFER.lanes; lane += 1) {
          const cx1 = pr.xAt(lane, z);
          const cx2 = pr.xAt(lane, z2);
          gfx.fillPoints(
            [
              { x: cx1 - half1, y: y1 },
              { x: cx1 + half1, y: y1 },
              { x: cx2 + half2, y: y2 },
              { x: cx2 - half2, y: y2 },
            ],
            true,
          );
        }
      }

      const posts = scrollStripes(this.distance + 240, {
        spacing: 470,
        count: 7,
        maxZ: SURFER.viewDistance,
      });
      for (const z of posts) {
        const s = pr.scaleAt(z);
        const y = pr.yAt(z);
        const offset = pr.laneWidthPx * 1.66 * s;
        const postH = 158 * uiScale * s;
        const arm = pr.laneWidthPx * 0.42 * s;
        const alpha = pr.fogAt(z, { far: SURFER.viewDistance, min: 0.2 });
        for (const side of [-1, 1]) {
          const x = pr.centerX + side * offset;
          gfx.lineStyle(Math.max(2, 4 * s), P.wallTop, 0.85 * alpha);
          gfx.lineBetween(x, y, x, y - postH);
          gfx.lineStyle(Math.max(1.5, 3 * s), P.wallTop, 0.7 * alpha);
          gfx.lineBetween(x, y - postH, x - side * arm, y - postH);
          gfx.fillStyle(P.lamp, 0.9 * alpha);
          gfx.fillCircle(x - side * arm, y - postH + 2 * s, Math.max(1.5, 4.5 * s));
          gfx.fillStyle(P.lamp, 0.18 * alpha);
          gfx.fillCircle(x - side * arm, y - postH + 2 * s, Math.max(3, 11 * s));
        }
      }

      const gantries = scrollStripes(this.distance + 900, {
        spacing: 1600,
        count: 3,
        maxZ: SURFER.viewDistance,
      });
      for (const z of gantries) {
        const s = pr.scaleAt(z);
        const y = pr.yAt(z);
        const half = pr.laneWidthPx * 1.72 * s;
        const top = 235 * uiScale * s;
        const beam = 18 * uiScale * s;
        const alpha = pr.fogAt(z, { far: SURFER.viewDistance, min: 0.22 });
        gfx.fillStyle(P.gantry, 0.92 * alpha);
        gfx.fillRect(pr.centerX - half - 7 * s, y - top, 14 * s, top);
        gfx.fillRect(pr.centerX + half - 7 * s, y - top, 14 * s, top);
        gfx.fillRect(pr.centerX - half, y - top - beam, half * 2, beam);
        gfx.fillStyle(P.pylonGlow, 0.65 * alpha);
        gfx.fillRect(pr.centerX - half, y - top, half * 2, Math.max(1.5, 3 * s));
        gfx.fillStyle(0x0f172a, 0.9 * alpha);
        gfx.fillRoundedRect(pr.centerX - 42 * s, y - top + beam * 0.6, 84 * s, 30 * s, 6 * s);
        gfx.fillStyle(P.tileGlow, 0.85 * alpha);
        gfx.fillRect(pr.centerX - 28 * s, y - top + beam * 0.6 + 12 * s, 56 * s, 5 * s);
      }

      const blocks = scrollStripes(this.distance + 320, {
        spacing: 540,
        count: 4,
        maxZ: SURFER.viewDistance,
      });
      for (const z of blocks) {
        const s = pr.scaleAt(z);
        const y = pr.yAt(z);
        const alpha = pr.fogAt(z, { far: SURFER.viewDistance, min: 0.2 });
        const seed = Math.sin((z + this.distance) * 0.017);
        const bh = (128 + 64 * (0.5 + 0.5 * seed)) * uiScale * s;
        const bw = (88 + 22 * Math.cos(seed * 3)) * uiScale * s;
        const windowW = Math.max(2, 8 * uiScale * s);
        const windowH = Math.max(2, 10 * uiScale * s);
        const gapY = Math.max(5, 26 * uiScale * s);
        const rows = Math.max(2, Math.min(5, Math.floor(bh / gapY)));
        const offset = pr.laneWidthPx * 1.95 * s;
        for (const side of [-1, 1]) {
          const x0 = side > 0 ? pr.centerX + offset : pr.centerX - offset - bw;
          gfx.fillStyle(P.wall, 0.92 * alpha);
          gfx.fillRect(x0, y - bh, bw, bh);
          gfx.fillStyle(P.wallTop, 0.35 * alpha);
          gfx.fillRect(x0, y - bh, bw, Math.max(1.5, 3 * s));
          gfx.fillStyle(P.window, 0.42 * alpha);
          for (let row = 0; row < rows; row += 1) {
            for (let col = 0; col < 2; col += 1) {
              if ((row * 2 + col + Math.round(seed * 9)) % 3 === 0) continue;
              gfx.fillRect(
                x0 + bw * 0.22 + col * bw * 0.34,
                y - bh + gapY * 0.55 + row * gapY,
                windowW,
                windowH,
              );
            }
          }
        }
      }
    }

    buildPlayer() {
      this.heroKeyA = this.textures.exists('surfer-runner-a') ? 'surfer-runner-a' : 'robotIdle';
      this.heroKeyB = this.textures.exists('surfer-runner-b') ? 'surfer-runner-b' : this.heroKeyA;
      this.shadow = this.add
        .image(this.robotX, this.m.playerY + 4, 'pCircle')
        .setTint(0x0a0a14)
        .setAlpha(0.25)
        .setDepth(1190);
      this.heroGlow = this.add
        .image(this.robotX, this.m.playerY - this.m.robotH * 0.5, 'pLight')
        .setTint(0xfbbf24)
        .setBlendMode('ADD')
        .setDepth(1195)
        .setAlpha(0);
      this.hero = this.add
        .sprite(this.robotX, this.m.playerY - this.m.robotH * 0.5, this.heroKeyA)
        .setDepth(1200);
      this.heroFrame = 0;
      this.heroTimer = 0;
      this.dustTimer = 0;
      this.resizePlayer();
    }

    resizePlayer() {
      const h = this.m.robotH;
      this.hero.setDisplaySize(h * 0.78, h);
      this.shadow.setDisplaySize(h * 0.7, h * 0.19);
      if (this.heroGlow) this.heroGlow.setScale((h * 2.4) / 512);
    }

    buildParticles() {
      this.fxLayer = this.add.container(0, 0).setDepth(3000);

      this.goodFx = this.add
        .particles(0, 0, 'pStar', {
          speed: { min: 90, max: 260 },
          lifespan: 520,
          scale: { start: 0.09, end: 0 },
          tint: [0x5ef2a6, 0xffffff, 0x9cf7c9],
          blendMode: 'ADD',
          emitting: false,
        })
        .setDepth(2400);

      this.crashFx = this.add
        .particles(0, 0, 'pSmoke', {
          speed: { min: 50, max: 220 },
          lifespan: 560,
          scale: { start: 0.12, end: 0.02 },
          alpha: { start: 0.75, end: 0 },
          tint: [0xffb4a2, 0xffe066],
          emitting: false,
        })
        .setDepth(2400);

      this.dustFx = this.add
        .particles(0, 0, 'pSmoke', {
          speedY: { min: -30, max: 10 },
          speedX: { min: -60, max: 60 },
          lifespan: 320,
          scale: { start: 0.07, end: 0 },
          alpha: { start: 0.5, end: 0 },
          tint: [0xd6c9f5, 0xffffff],
          emitting: false,
        })
        .setDepth(1180);

      this.speedFx = this.add
        .particles(0, 0, 'pTrace', {
          y: -20,
          speedY: { min: 520, max: 880 },
          lifespan: 700,
          scale: { start: 0.06, end: 0 },
          alpha: { start: 0.4, end: 0 },
          tint: 0xc4b5fd,
          blendMode: 'ADD',
          emitting: false,
        })
        .setDepth(8);
    }

    bindInput() {
      this.input.on('pointerdown', (pointer) => {
        this.pointerStart = { x: pointer.x, y: pointer.y };
      });
      this.input.on('pointerup', (pointer) => {
        const start = this.pointerStart;
        this.pointerStart = null;
        if (!start || this.phase !== 'run') return;
        const dx = pointer.x - start.x;
        const dy = pointer.y - start.y;
        const absX = Math.abs(dx);
        const absY = Math.abs(dy);
        if (absX > 30 && absX > absY) {
          this.setLane(this.lane + (dx > 0 ? 1 : -1));
          return;
        }
        if (dy < -30) {
          this.jump();
          return;
        }
        if (dy > 30) {
          this.fastFall();
          return;
        }
        if (absX < 16 && absY < 16) this.jump();
      });
      if (this.input.keyboard) {
        this.input.keyboard.on('keydown-LEFT', () => this.setLane(this.lane - 1));
        this.input.keyboard.on('keydown-RIGHT', () => this.setLane(this.lane + 1));
        this.input.keyboard.on('keydown-A', () => this.setLane(this.lane - 1));
        this.input.keyboard.on('keydown-D', () => this.setLane(this.lane + 1));
        this.input.keyboard.on('keydown-UP', () => this.jump());
        this.input.keyboard.on('keydown-W', () => this.jump());
        this.input.keyboard.on('keydown-SPACE', () => this.jump());
        this.input.keyboard.on('keydown-DOWN', () => this.fastFall());
        this.input.keyboard.on('keydown-S', () => this.fastFall());
      }
    }

    onResize() {
      this.m = metrics(this.scale.width, this.scale.height);
      this.destroyAllRowNodes();
      this.robotX = this.m.projection.xAt(this.lane, 0);
      this.resizeBackground();
      this.resizePlayer();
      this.drawTrackBase();
      this.drawTrackDynamic();
    }

    setLane(lane) {
      const next = Math.max(0, Math.min(SURFER.lanes - 1, lane));
      if (next === this.lane) return;
      this.lane = next;
      playSfx('shuffle');
    }

    jump() {
      if (this.phase !== 'run' || this.jumpT > 0) return;
      this.jumpT = SURFER.jumpSeconds;
      playSfx('jump');
    }

    fastFall() {
      if (this.jumpT > 0.12) this.jumpT = 0.12;
    }

    onLand() {
      burst(this.dustFx, this.robotX, this.m.playerY, 6);
    }

    meters() {
      return Math.floor(this.distance * SURFER.metersPerUnit);
    }

    totalScore() {
      return this.meters() + this.wordPoints;
    }

    emitStats(type, extra = {}) {
      bridge.emit({
        type,
        lives: this.lives,
        score: this.totalScore(),
        distance: this.meters(),
        combo: this.combo,
        hits: this.hits,
        wrong: this.wrong,
        crashes: this.crashes,
        bestCombo: this.bestCombo,
        ...extra,
      });
    }

    createTileRowNode(row) {
      const container = this.add.container(0, 0);
      const pr = this.m.projection;
      const { panelW, panelH, tileHover, uiScale } = this.m;
      for (const tile of row.tiles) {
        const x = (tile.lane - (SURFER.lanes - 1) / 2) * pr.laneWidthPx;
        const y = -tileHover;
        const beam = this.make.graphics({ add: false });
        beam.fillStyle(P.tileGlow, 0.16);
        beam.fillPoints(
          [
            { x: x - panelW * 0.34, y: 0 },
            { x: x + panelW * 0.34, y: 0 },
            { x: x + panelW * 0.5, y: y + panelH * 0.42 },
            { x: x - panelW * 0.5, y: y + panelH * 0.42 },
          ],
          true,
        );
        const glow = this.add
          .image(x, y, 'pLight')
          .setTint(P.tileGlow)
          .setAlpha(0.3)
          .setScale((panelW * 2.4) / 512)
          .setBlendMode('ADD');
        glow.baseGlowScale = (panelW * 2.4) / 512;
        container.tileGlows = container.tileGlows || [];
        container.tileGlows.push(glow);
        const body = this.make.graphics({ add: false });
        body.fillStyle(P.tileDark, 0.95);
        body.fillRoundedRect(x - panelW / 2, y - panelH / 2 + 4, panelW, panelH, 10 * uiScale);
        body.fillStyle(P.tile, 0.96);
        body.fillRoundedRect(x - panelW / 2, y - panelH / 2, panelW, panelH * 0.86, 10 * uiScale);
        body.fillStyle(0xffffff, 0.22);
        body.fillRoundedRect(
          x - panelW / 2 + 5 * uiScale,
          y - panelH / 2 + 4 * uiScale,
          panelW - 10 * uiScale,
          panelH * 0.18,
          6 * uiScale,
        );
        body.lineStyle(Math.max(2, 2.4 * uiScale), P.tileGlow, 0.9);
        body.strokeRoundedRect(x - panelW / 2, y - panelH / 2, panelW, panelH * 0.86, 10 * uiScale);
        const chars = [...tile.text].length;
        const size = Math.min(panelH * 0.52, (panelW * 0.82) / Math.max(1, chars));
        const text = this.add
          .text(x, y - panelH * 0.06, tile.text, {
            fontFamily: TEXT_FONT,
            fontSize: `${Math.round(size)}px`,
            color: '#ffffff',
            fontStyle: 'bold',
          })
          .setOrigin(0.5);
        container.add([beam, glow, body, text]);
      }
      return container;
    }

    createBarrierNode() {
      const container = this.add.container(0, 0);
      const pr = this.m.projection;
      const w = pr.laneWidthPx * 0.8;
      const h = this.m.barrierH;
      const gfx = this.make.graphics({ add: false });
      gfx.fillStyle(P.barrierDark, 0.95);
      gfx.fillRect(-w / 2 + 3, -h, 7, h);
      gfx.fillRect(w / 2 - 10, -h, 7, h);
      gfx.fillStyle(P.barrier, 0.96);
      gfx.fillRoundedRect(-w / 2, -h - 2, w, h * 0.46, 5);
      gfx.fillStyle(0xffffff, 0.85);
      const stripes = 5;
      for (let index = 0; index < stripes; index += 1) {
        const sx = -w / 2 + 6 + index * ((w - 12) / stripes);
        gfx.fillRect(sx, -h + 1, (w - 12) / stripes / 2, h * 0.46 - 6);
      }
      gfx.lineStyle(2, 0xfde68a, 0.8);
      gfx.strokeRoundedRect(-w / 2, -h - 2, w, h * 0.46, 5);
      const glow = this.add
        .image(0, -h * 0.7, 'pLight')
        .setTint(P.barrier)
        .setAlpha(0.25)
        .setScale((w * 2) / 512)
        .setBlendMode('ADD');
      container.add([glow, gfx]);
      return container;
    }

    updateTrainNode(container, obstacle, zNear) {
      const pr = this.m.projection;
      const gfx = container.trainGfx;
      const face = container.trainFace;
      const zA = Math.max(zNear, 0);
      const zB = Math.min(zNear + obstacle.length, SURFER.viewDistance);
      if (zB <= zA + 10) {
        container.setVisible(false);
        return;
      }
      container.setVisible(true);
      container.setDepth(pr.depthAt(zA, 10));
      const sA = pr.scaleAt(zA);
      const sB = pr.scaleAt(zB);
      const yA = pr.yAt(zA);
      const yB = pr.yAt(zB);
      const xA = pr.xAt(obstacle.lane, zA);
      const xB = pr.xAt(obstacle.lane, zB);
      const wA = pr.laneWidthPx * 0.44 * sA;
      const wB = pr.laneWidthPx * 0.44 * sB;
      const hA = this.m.trainH * sA;
      const hB = this.m.trainH * sB;
      const alpha = pr.fogAt((zA + zB) / 2, { far: SURFER.viewDistance * 1.15, min: 0.3 });
      gfx.clear();
      gfx.setAlpha(alpha);

      gfx.fillStyle(P.trainDark, 1);
      gfx.fillPoints(
        [
          { x: xA - wA, y: yA },
          { x: xB - wB, y: yB },
          { x: xB - wB, y: yB - hB },
          { x: xA - wA, y: yA - hA },
        ],
        true,
      );
      gfx.fillPoints(
        [
          { x: xA + wA, y: yA },
          { x: xB + wB, y: yB },
          { x: xB + wB, y: yB - hB },
          { x: xA + wA, y: yA - hA },
        ],
        true,
      );

      gfx.fillStyle(P.window, 0.55);
      for (const side of [-1, 1]) {
        gfx.fillPoints(
          [
            { x: xA + side * wA, y: yA - hA * 0.62 },
            { x: xA + side * wA, y: yA - hA * 0.36 },
            { x: xB + side * wB, y: yB - hB * 0.36 },
            { x: xB + side * wB, y: yB - hB * 0.62 },
          ],
          true,
        );
      }

      gfx.lineStyle(Math.max(1, 2 * sA), P.trainDark, 1);
      for (let zz = zA + 70; zz < zB - 20; zz += 70) {
        const sz = pr.scaleAt(zz);
        const yz = pr.yAt(zz);
        const xz = pr.xAt(obstacle.lane, zz);
        const wz = pr.laneWidthPx * 0.44 * sz;
        const hz = this.m.trainH * sz;
        gfx.lineBetween(xz - wz, yz - hz * 0.62, xz - wz, yz - hz * 0.36);
        gfx.lineBetween(xz + wz, yz - hz * 0.62, xz + wz, yz - hz * 0.36);
      }

      gfx.fillStyle(P.train, 1);
      gfx.fillPoints(
        [
          { x: xA - wA, y: yA - hA },
          { x: xA + wA, y: yA - hA },
          { x: xB + wB, y: yB - hB },
          { x: xB - wB, y: yB - hB },
        ],
        true,
      );
      gfx.fillStyle(P.trainLight, 0.35);
      gfx.fillPoints(
        [
          { x: xA - wA * 0.5, y: yA - hA },
          { x: xA + wA * 0.5, y: yA - hA },
          { x: xB + wB * 0.5, y: yB - hB },
          { x: xB - wB * 0.5, y: yB - hB },
        ],
        true,
      );

      if (face) {
        const showFace = zNear > 40;
        face.setVisible(showFace);
        if (showFace) {
          face.setDisplaySize(Math.max(2, wA * 2), Math.max(2, hA));
          face.setPosition(xA, yA - hA / 2);
          face.setAlpha(alpha);
        }
      }
    }

    createRowNode(row) {
      const nodes = [];
      if (row.kind === 'tiles') {
        nodes.push(this.createTileRowNode(row));
      } else {
        for (const obstacle of row.obstacles) {
          if (obstacle.type === 'train') {
            const container = this.add.container(0, 0);
            const gfx = this.add.graphics();
            container.add(gfx);
            let face = null;
            if (this.textures.exists('surfer-train')) {
              face = this.add.image(0, 0, 'surfer-train').setOrigin(0.5, 0.5);
              container.add(face);
            }
            container.trainGfx = gfx;
            container.trainFace = face;
            nodes.push(container);
          } else {
            nodes.push(this.createBarrierNode());
          }
        }
      }
      return nodes;
    }

    updateRowNode(row, nodes, z) {
      const pr = this.m.projection;
      if (row.kind === 'tiles') {
        const container = nodes[0];
        const s = pr.scaleAt(z);
        const bob = Math.sin(this.time.now * 0.004 + row.id * 1.7) * 4 * s;
        container.setPosition(pr.centerX, pr.yAt(z) + bob);
        container.setScale(s);
        container.setAlpha(pr.fogAt(z, { far: SURFER.viewDistance, min: 0.25 }));
        container.setDepth(pr.depthAt(z, 10));
        if (container.tileGlows) {
          const pulse = 1 + 0.1 * Math.sin(this.time.now * 0.006 + row.id);
          for (const glow of container.tileGlows) glow.setScale(glow.baseGlowScale * pulse);
        }
        return;
      }
      let index = 0;
      for (const obstacle of row.obstacles) {
        const node = nodes[index];
        index += 1;
        if (obstacle.type === 'train') {
          this.updateTrainNode(node, obstacle, z);
          continue;
        }
        const s = pr.scaleAt(z);
        node.setPosition(pr.xAt(obstacle.lane, z), pr.yAt(z));
        node.setScale(s);
        node.setAlpha(pr.fogAt(z, { far: SURFER.viewDistance, min: 0.25 }));
        node.setDepth(pr.depthAt(z, 10));
        node.setVisible(!obstacle.resolved);
      }
    }

    syncRows() {
      const fresh = this.spawner.step(this.distance);
      if (fresh.length) this.rows.push(...fresh);
      this.rows = this.rows.filter((row) => {
        if (row.distance >= this.distance - 700) return true;
        this.destroyRowNodes(row);
        return false;
      });

      for (const row of this.rows) {
        if (row.resolved) continue;
        const z = row.distance - this.distance;
        if (z > SURFER.viewDistance + 300) continue;
        let nodes = this.rowNodes.get(row.id);
        if (!nodes) {
          nodes = this.createRowNode(row);
          this.rowNodes.set(row.id, nodes);
        }
        this.updateRowNode(row, nodes, Math.max(z, -40));
        if (row.kind === 'tiles' && z <= 0) this.resolveTileRow(row);
        if (row.kind === 'obstacle') this.resolveObstacles(row);
      }
    }

    destroyRowNodes(row) {
      const nodes = this.rowNodes.get(row.id);
      if (!nodes) return;
      for (const node of nodes) this.destroyNode(node);
      this.rowNodes.delete(row.id);
    }

    destroyNode(node) {
      if (node.trainGfx) {
        node.trainGfx.destroy();
        if (node.trainFace) node.trainFace.destroy();
        node.destroy();
        return;
      }
      node.destroy();
    }

    destroyAllRowNodes() {
      for (const nodes of this.rowNodes.values()) {
        for (const node of nodes) this.destroyNode(node);
      }
      this.rowNodes.clear();
    }

    resolveTileRow(row) {
      row.resolved = true;
      const pr = this.m.projection;
      const tile = row.tiles[0];
      const x = pr.xAt(tile.lane, 0);
      const y = this.m.playerY - this.m.tileHover;
      const correctText = this.spawner.tileText(row.task);
      const hit = this.lane === tile.lane;

      if (hit) {
        this.hits += 1;
        this.combo += 1;
        this.bestCombo = Math.max(this.bestCombo, this.combo);
        const points = surferPoints(this.combo);
        this.wordPoints += points;
        burst(this.goodFx, x, y, 18);
        shockwave(this, this.fxLayer, x, y, P.good, { radius: 74, duration: 380 });
        floatingText(this, this.fxLayer, x, y - 26, `+${points}`, {
          color: '#4ade80',
          size: 24,
          stroke: '#0f172a',
          strokeThickness: 4,
        });
        if (this.combo % SURFER.comboStep === 0) {
          floatingText(this, this.fxLayer, x, y - 52, `×${surferMultiplier(this.combo)}`, {
            color: '#fbbf24',
            size: 20,
            stroke: '#0f172a',
            strokeThickness: 4,
          });
        }
        playSfx('collect');
        this.destroyRowNodes(row);
        this.emitStats('hit', {
          correct: true,
          term: row.task,
          text: tile.text,
          correctText,
          task: row.task,
        });
        return;
      }

      this.wrong += 1;
      this.combo = 0;
      burst(this.crashFx, x, y, 8);
      floatingText(this, this.fxLayer, x, y - 24, '!', {
        color: '#f87171',
        size: 26,
        stroke: '#0f172a',
        strokeThickness: 4,
      });
      playSfx('miss');
      this.destroyRowNodes(row);
      this.emitStats('hit', {
        correct: false,
        term: row.task,
        text: '',
        correctText,
        task: row.task,
      });
    }

    resolveObstacles(row) {
      for (const obstacle of row.obstacles) {
        if (obstacle.type === 'train') {
          if (
            !obstacle.hit &&
            this.phase === 'run' &&
            this.lane === obstacle.lane &&
            this.distance >= row.distance &&
            this.distance <= row.distance + obstacle.length &&
            this.invuln <= 0
          ) {
            obstacle.hit = true;
            this.crash('train');
          }
          continue;
        }
        if (obstacle.resolved || this.distance < row.distance) continue;
        obstacle.resolved = true;
        if (this.lane !== obstacle.lane) continue;
        if (this.jumpHeight > this.m.barrierClear) {
          this.wordPoints += SURFER.hopBonus;
          floatingText(
            this,
            this.fxLayer,
            this.m.projection.xAt(this.lane, 0),
            this.m.playerY - this.m.robotH,
            `+${SURFER.hopBonus}`,
            {
              color: '#fbbf24',
              size: 20,
              stroke: '#0f172a',
              strokeThickness: 4,
            },
          );
          playSfx('collect');
          continue;
        }
        if (this.invuln <= 0) {
          obstacle.hit = true;
          this.crash('barrier');
        }
      }
    }

    crash(kind) {
      if (this.phase !== 'run' || this.invuln > 0) return;
      this.lives = Math.max(0, this.lives - 1);
      this.crashes += 1;
      this.combo = 0;
      this.invuln = SURFER.invulnSeconds;
      this.slow = SURFER.crashSlowSeconds;
      const x = this.robotX;
      const y = this.m.playerY - this.m.robotH * 0.45;
      burst(this.crashFx, x, y, 20);
      const boom = this.add.sprite(x, y, 'boom0').setDepth(2500);
      if (this.anims.exists('explosion')) boom.play('explosion');
      boom.on('animationcomplete', () => boom.destroy());
      this.time.delayedCall(700, () => {
        if (boom.active) boom.destroy();
      });
      cameraPunch(this, 0.014, 240);
      cameraFlash(this, 239, 68, 68, 150);
      playSfx('crash');
      this.emitStats('crash', { kind });
      if (this.lives <= 0) this.time.delayedCall(500, () => this.gameOver());
    }

    gameOver() {
      if (this.phase === 'over') return;
      this.phase = 'over';
      this.running = false;
      playSfx('lose');
      this.hero.setAlpha(1);
      this.hero.setTexture(this.heroKeyA);
      this.hero.setTint(0xffb4b4);
      this.tweens.add({
        targets: this.hero,
        angle: 96,
        y: this.hero.y + 26,
        duration: 420,
        ease: 'Cubic.easeIn',
      });
      cameraFlash(this, 148, 163, 184, 220);
      this.time.delayedCall(800, () => {
        bridge.emit({
          type: 'over',
          score: this.totalScore(),
          distance: this.meters(),
          hits: this.hits,
          wrong: this.wrong,
          crashes: this.crashes,
          bestCombo: this.bestCombo,
          lives: 0,
        });
      });
    }

    update(time, delta) {
      if (!this.running || this.phase === 'over') return;
      const dt = Math.min(0.05, delta / 1000);
      this.invuln = Math.max(0, this.invuln - dt);
      this.slow = Math.max(0, this.slow - dt);

      const base = surferSpeed(this.distance);
      const speed = this.slow > 0 ? base * SURFER.crashSlowFactor : base;
      this.distance += speed * dt;

      if (this.jumpT > 0) {
        this.jumpT = Math.max(0, this.jumpT - dt);
        const p = 1 - this.jumpT / SURFER.jumpSeconds;
        this.jumpHeight = Math.sin(Math.PI * p) * this.m.jumpPeak;
        if (this.jumpT === 0) {
          this.jumpHeight = 0;
          this.onLand();
        }
      }

      const pr = this.m.projection;
      const targetX = pr.xAt(this.lane, 0);
      this.robotX += (targetX - this.robotX) * Math.min(1, dt * 13);
      const airborne = this.jumpT > 0;
      const bob = airborne ? 0 : Math.sin(time * 0.02) * 1.5;
      this.hero.setPosition(
        this.robotX,
        this.m.playerY - this.jumpHeight - this.m.robotH * 0.5 + bob,
      );
      this.hero.setRotation((targetX - this.robotX) * 0.0045 + (airborne ? -0.07 : 0));
      this.hero.setAlpha(
        this.invuln > 0 && this.phase === 'run'
          ? Math.floor(time / 90) % 2 === 0
            ? 0.35
            : 0.95
          : 1,
      );

      if (airborne) {
        this.hero.setTexture(this.heroKeyA);
      } else if (this.phase === 'run') {
        this.heroTimer += dt;
        if (this.heroTimer >= 0.15) {
          this.heroTimer = 0;
          this.heroFrame = 1 - this.heroFrame;
          this.hero.setTexture(this.heroFrame ? this.heroKeyB : this.heroKeyA);
        }
      }
      this.airborne = airborne;
      this.heroGlow
        .setPosition(this.hero.x, this.hero.y)
        .setAlpha(this.combo >= SURFER.comboStep ? 0.2 + 0.09 * Math.sin(time * 0.01) : 0);

      const shrink = 1 - Math.min(0.55, this.jumpHeight / (this.m.jumpPeak * 1.7));
      this.shadow.setPosition(this.robotX, this.m.playerY + 4);
      this.shadow.setDisplaySize(this.m.robotH * 0.72 * shrink, this.m.robotH * 0.2 * shrink);
      this.shadow.setAlpha(0.08 + 0.18 * shrink);

      if (!airborne && this.phase === 'run') {
        this.stepTimer += dt * (speed / SURFER.baseSpeed);
        if (this.stepTimer >= 0.26) {
          this.stepTimer = 0;
          playSfx('step');
        }
        this.dustTimer += dt;
        if (this.dustTimer >= 0.12) {
          this.dustTimer = 0;
          this.dustFx.emitParticleAt(this.robotX - 4, this.m.playerY + 2, 1);
        }
      }

      if (speed > SURFER.baseSpeed + 40) {
        this.speedFx.emitParticleAt(
          pr.centerX + (Math.random() - 0.5) * pr.laneWidthPx * 2.8,
          -10,
          1,
        );
      }

      this.syncRows();
      this.drawTrackDynamic();

      const nextRow = this.rows.find(
        (row) => row.kind === 'tiles' && !row.resolved && row.distance > this.distance - 40,
      );
      const nextId = nextRow ? nextRow.id : null;
      if (nextId !== this.lastRoundId) {
        this.lastRoundId = nextId;
        if (nextRow) {
          bridge.emit({
            type: 'round',
            task: nextRow.task,
            text: this.spawner.taskText(nextRow.task),
            direction: this.spawner.direction,
          });
        }
      }

      this.statsTimer += dt;
      if (this.statsTimer >= 0.2) {
        this.statsTimer = 0;
        this.emitStats('stats');
      }
    }
  };
}