import {
  RUNNER,
  VIRTUAL,
  createRunnerState,
  speedScaleFor,
  stepRunner,
} from '@/lib/games/runner';
import { loadImages, ensureAnimations } from '../visuals/assets';
import { PALETTES } from '../visuals/palette';
import { ensureGradientTexture } from '../visuals/textures';
import {
  burst,
  cameraFlash,
  cameraPunch,
  floatingText,
  shockwave,
  squash,
} from '../visuals/juice';
import { playSfx } from '../sfx';

const TEXT_FONT = '"Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif';
const P = PALETTES.runner;

function metrics(width, height) {
  const fitScale = height / VIRTUAL.height;
  const scale = Math.min(fitScale, width / 520);
  return {
    width,
    height,
    scale,
    groundY: height * VIRTUAL.ground,
    worldWidth: scale > 0 ? width / scale : VIRTUAL.width,
  };
}

function fitTile(scene, key, x, y, width, height, depth) {
  const source = scene.textures.get(key).getSourceImage();
  const tile = scene.add.tileSprite(x, y, width, height, key).setOrigin(0, 0).setDepth(depth);
  const tileScale = height / source.height;
  tile.setTileScale(tileScale, tileScale);
  return tile;
}

export function createRunnerScene(Phaser, bridge) {
  return class RunnerScene extends Phaser.Scene {
    constructor() {
      super('linguflow-runner');
    }

    preload() {
      loadImages(this, [
        'robotRun0',
        'robotRun1',
        'robotRun2',
        'robotJump',
        'robotFall',
        'robotHurt',
        'bgCloud1',
        'bgCloud2',
        'bgHills',
        'bgMountains',
        'bgBush1',
        'bgBush2',
        'bgTree',
        'bgSun',
        'groundMid',
        'pLight',
        'pStar',
        'pCircle',
        'pSmoke',
        'pTrace',
        'uiCheck',
        'uiCross',
      ]);
    }

    create() {
      ensureAnimations(this);
      const params = bridge.getParams();
      this.terms = params.terms || [];
      this.jumpQueued = false;
      this.running = true;
      this.obstacles = new Map();
      this.bgNodes = [];
      this.decor = [];
      this.stepIndex = 0;
      this.m = metrics(this.scale.width, this.scale.height);

      ensureGradientTexture(this, 'runner-sky', [
        { at: 0, color: P.skyTop },
        { at: 0.7, color: 0xd8f4ff },
        { at: 1, color: P.skyBottom },
      ]);

      this.fxLayer = this.add.container(0, 0).setDepth(20);

      this.dustFx = this.add.particles(0, 0, 'pCircle', {
        speed: { min: 30, max: 110 },
        angle: { min: 200, max: 340 },
        lifespan: 420,
        scale: { start: 0.07, end: 0 },
        alpha: { start: 0.6, end: 0 },
        tint: 0xffffff,
        emitting: false,
      }).setDepth(14);

      this.collectFx = this.add.particles(0, 0, 'pStar', {
        speed: { min: 90, max: 260 },
        lifespan: 620,
        scale: { start: 0.09, end: 0 },
        tint: [0x5ef2a6, 0xffe27a, 0xffffff],
        blendMode: 'ADD',
        emitting: false,
      }).setDepth(21);

      this.crashFx = this.add.particles(0, 0, 'pSmoke', {
        speed: { min: 50, max: 180 },
        lifespan: 520,
        scale: { start: 0.12, end: 0.02 },
        alpha: { start: 0.7, end: 0 },
        tint: 0xffb4a2,
        emitting: false,
      }).setDepth(21);

      this.trailFx = this.add.particles(0, 0, 'pTrace', {
        lifespan: 400,
        scale: { start: 0.1, end: 0 },
        alpha: { start: 0.5, end: 0 },
        tint: 0x9cf7c9,
        blendMode: 'ADD',
        emitting: false,
      }).setDepth(13);

      this.layout();
      this.scale.on('resize', this.layout, this);

      this.input.on('pointerdown', () => {
        this.jumpQueued = true;
      });
      if (this.input.keyboard) {
        this.input.keyboard.on('keydown-SPACE', (event) => {
          event?.preventDefault?.();
          this.jumpQueued = true;
        });
        this.input.keyboard.on('keydown-UP', (event) => {
          event?.preventDefault?.();
          this.jumpQueued = true;
        });
      }

      const state = createRunnerState(this.terms, Math.random, this.m.worldWidth);
      this.state = state;
      bridge.register(this);
      bridge.emit({ type: 'ready' });
      if (!state) {
        this.running = false;
        bridge.emit({ type: 'notReady' });
        return;
      }
      bridge.emit({ type: 'wave', task: state.task });
    }

    queueJump() {
      this.jumpQueued = true;
    }

    clearBackground() {
      for (const node of this.bgNodes) node.destroy();
      this.bgNodes = [];
      for (const node of this.decor) node.node.destroy();
      this.decor = [];
    }

    buildBackground() {
      const { width, height, scale, groundY } = this.m;
      this.bgNodes.push(
        this.add.image(0, 0, 'runner-sky').setOrigin(0, 0).setDisplaySize(width, height).setDepth(0),
      );
      this.bgNodes.push(
        this.add
          .image(width * 0.82, height * 0.16, 'bgSun')
          .setDisplaySize(90 * scale, 90 * scale)
          .setAlpha(0.95)
          .setDepth(1),
      );
      this.bgNodes.push(fitTile(this, 'bgCloud1', 0, height * 0.04, width, height * 0.3, 2));
      this.bgNodes.push(fitTile(this, 'bgCloud2', 0, height * 0.2, width, height * 0.26, 3));
      this.bgNodes.push(
        fitTile(this, 'bgMountains', 0, groundY - height * 0.34, width, height * 0.34, 4).setTint(0x8aa9d8),
      );
      this.bgNodes.push(
        fitTile(this, 'bgHills', 0, groundY - height * 0.24, width, height * 0.24, 5).setTint(0x5fb98a),
      );
      this.bgNodes.push(fitTile(this, 'groundMid', 0, groundY, width, height - groundY + 2, 10));

      this.decorSpecs = [
        { key: 'bgTree', size: 92, offset: 0.12, layer: 0.7 },
        { key: 'bgBush1', size: 46, offset: 0.34, layer: 0.85 },
        { key: 'bgBush2', size: 40, offset: 0.55, layer: 0.95 },
        { key: 'bgTree', size: 78, offset: 0.78, layer: 0.7 },
        { key: 'bgBush1', size: 38, offset: 0.93, layer: 0.95 },
      ];
      const span = width + 300;
      this.decorSpan = span;
      for (const spec of this.decorSpecs) {
        const image = this.add.image(0, groundY + 3, spec.key).setOrigin(0.5, 1).setDepth(9);
        const source = this.textures.get(spec.key).getSourceImage();
        image.setScale((spec.size * scale) / source.height);
        this.decor.push({ node: image, base: spec.offset * span, layer: spec.layer });
      }
    }

    buildPlayer() {
      const s = this.m.scale;
      const source = this.textures.get('robotRun0').getSourceImage();
      this.playerScale = (RUNNER.playerHeight * s) / source.height;
      this.shadow = this.add
        .ellipse(0, 0, RUNNER.playerWidth * s * 0.95, 13 * s, 0x17324d, 0.16)
        .setDepth(14);
      this.player = this.add
        .sprite(0, 0, 'robotRun0')
        .setOrigin(0.5, 1)
        .setScale(this.playerScale)
        .setDepth(15);
      this.player.play('robot-run');
    }

    layout() {
      this.m = metrics(this.scale.width, this.scale.height);
      this.clearBackground();
      this.buildBackground();
      if (this.shadow) this.shadow.destroy();
      if (this.player) this.player.destroy();
      this.buildPlayer();
      for (const node of this.obstacles.values()) node.destroy();
      this.obstacles.clear();
      this.placePlayer();
    }

    placePlayer() {
      if (!this.player) return;
      const s = this.m.scale;
      const y = this.state?.y || 0;
      const centerX = RUNNER.playerX * s + (RUNNER.playerWidth * s) / 2;
      this.player.x = centerX;
      this.player.y = this.m.groundY - y * s;
      const shadowScale = Math.max(0.45, 1 - y / 220);
      this.shadow.setPosition(centerX, this.m.groundY);
      this.shadow.setScale(shadowScale, shadowScale);
    }

    createObstacle(item) {
      const s = this.m.scale;
      const w = RUNNER.obstacleWidth * s;
      const h = RUNNER.obstacleHeight * s;
      const isGate = item.kind === 'gate';
      const base = isGate ? P.gate : P.wall;
      const dark = isGate ? 0x1f9d63 : P.wallDark;

      const glow = this.add
        .image(0, 0, 'pLight')
        .setTint(isGate ? P.gateGlow : P.wall)
        .setAlpha(0.5)
        .setScale((w * 3) / 512)
        .setBlendMode('ADD');

      const graphics = this.make.graphics({ add: false });
      graphics.fillStyle(base, 1);
      graphics.fillRoundedRect(-w / 2, -h / 2, w, h, 10 * s);
      graphics.fillStyle(dark, 1);
      graphics.fillRoundedRect(-w / 2, h * 0.02, w, h * 0.48, 8 * s);
      graphics.lineStyle(Math.max(2, 3 * s), 0xffffff, 0.85);
      graphics.strokeRoundedRect(-w / 2, -h / 2, w, h, 10 * s);

      if (isGate) {
        graphics.fillStyle(0xffffff, 0.2);
        graphics.fillRoundedRect(-w / 2 + 4 * s, -h / 2 + 4 * s, w - 8 * s, h * 0.22, 6 * s);
      } else {
        graphics.fillStyle(0xffe066, 0.92);
        for (let i = -1; i < 3; i += 1) {
          graphics.fillRect(-w / 2 + i * w * 0.34, -h * 0.16, w * 0.12, h * 0.52);
        }
      }

      graphics.fillStyle(0xffffff, 0.92);
      graphics.fillCircle(0, -h * 0.3, w * 0.22);

      const icon = this.add
        .image(0, -h * 0.3, isGate ? 'uiCheck' : 'uiCross')
        .setDisplaySize(w * 0.26, w * 0.26);

      const chars = [...item.text].length;
      const size = Math.max(12, Math.min(h * 0.4, (w * 0.82) / Math.max(1, chars * 0.9)));
      const label = this.add
        .text(0, h * 0.1, item.text, {
          fontFamily: TEXT_FONT,
          fontSize: `${Math.round(size)}px`,
          color: '#ffffff',
          fontStyle: 'bold',
          stroke: '#17324d',
          strokeThickness: Math.max(2, 3 * s),
        })
        .setOrigin(0.5);

      const container = this.add.container(0, 0, [glow, graphics, icon, label]).setDepth(12);
      return container;
    }

    syncObstacles() {
      const s = this.m.scale;
      const h = RUNNER.obstacleHeight * s;
      const seen = new Set();
      for (const item of this.state.obstacles) {
        seen.add(item.id);
        let node = this.obstacles.get(item.id);
        if (!node) {
          node = this.createObstacle(item);
          this.obstacles.set(item.id, node);
        }
        node.x = item.x * s + (RUNNER.obstacleWidth * s) / 2;
        node.y = this.m.groundY - h / 2;
        node.setAlpha(item.resolved ? 0.3 : 1);
      }
      for (const [id, node] of this.obstacles) {
        if (!seen.has(id)) {
          node.destroy();
          this.obstacles.delete(id);
        }
      }
    }

    updateBackground() {
      const { width, scale } = this.m;
      const distance = this.state?.distance || 0;
      const [sky, sun, cloud1, cloud2, mountains, hills] = this.bgNodes;
      if (sky) sky.setDisplaySize(width, this.m.height);
      if (sun) sun.setPosition(width * 0.82, this.m.height * 0.16);
      if (cloud1) cloud1.tilePositionX = distance * scale * 0.05;
      if (cloud2) cloud2.tilePositionX = distance * scale * 0.09;
      if (mountains) mountains.tilePositionX = distance * scale * 0.16;
      if (hills) hills.tilePositionX = distance * scale * 0.32;

      const span = this.decorSpan || width + 300;
      for (const entry of this.decor) {
        const shifted = entry.base - distance * scale * entry.layer;
        entry.node.x = ((shifted % span) + span) % span - 130;
      }
    }

    burstAt(x, y, kind) {
      const s = this.m.scale;
      if (kind === 'collect') {
        burst(this.collectFx, x, y, 20);
        shockwave(this, this.fxLayer, x, y, P.gateGlow, { radius: 70 * s, duration: 380 });
        floatingText(this, this.fxLayer, x, y - 20 * s, `+${RUNNER.pointsPerCollect}`, {
          color: '#22c55e',
          size: 24 * s,
          stroke: '#ffffff',
          strokeThickness: 4,
        });
      } else {
        burst(this.crashFx, x, y, 16);
        shockwave(this, this.fxLayer, x, y, P.wall, { radius: 60 * s, duration: 320 });
      }
    }

    handleEvent(event) {
      const s = this.m.scale;
      const groundY = this.m.groundY;
      if (event.type === 'jump') {
        playSfx('jump');
        squash(this, this.player, { x: 0.9, y: 1.14, duration: 120 });
      } else if (event.type === 'collect') {
        const term = this.state.pool.find((item) => item.id === event.obstacle.termId);
        bridge.emit({ type: 'collect', term });
        this.burstAt(
          event.obstacle.x * s + (RUNNER.obstacleWidth * s) / 2,
          groundY - RUNNER.obstacleHeight * s * 0.7,
          'collect',
        );
        playSfx('collect');
      } else if (event.type === 'crash') {
        bridge.emit({ type: 'crash' });
        cameraPunch(this, 0.01, 200);
        this.burstAt(
          event.obstacle.x * s + (RUNNER.obstacleWidth * s) / 2,
          groundY - RUNNER.obstacleHeight * s * 0.5,
          'crash',
        );
        playSfx('crash');
      } else if (event.type === 'miss') {
        bridge.emit({ type: 'miss' });
        cameraFlash(this, 239, 68, 68, 150);
        playSfx('miss');
      } else if (event.type === 'wave') {
        bridge.emit({ type: 'wave', task: event.task });
      } else if (event.type === 'over') {
        playSfx('lose');
        bridge.emit({ type: 'over' });
      }
    }

    update(_time, delta) {
      if (!this.running || !this.state) return;
      const dt = Math.min(0.05, delta / 1000);
      const worldWidth = this.m.worldWidth;
      const jump = this.jumpQueued;
      this.jumpQueued = false;

      const result = stepRunner(this.state, dt, {
        jump,
        worldWidth,
        speedScale: speedScaleFor(worldWidth),
      });
      this.state = result.state;
      for (const event of result.events) this.handleEvent(event);

      this.updateBackground();
      this.syncObstacles();
      this.placePlayer();

      const s = this.m.scale;
      const grounded = this.state.y <= 0.5;
      const hurt = this.state.hurt > 0;

      if (hurt) {
        if (this.player.anims.isPlaying) this.player.stop();
        this.player.setTexture('robotHurt');
      } else if (!grounded) {
        if (this.player.anims.isPlaying) this.player.stop();
        this.player.setTexture(this.state.vy > 0 ? 'robotJump' : 'robotFall');
      } else {
        const playingRun = this.player.anims.isPlaying && this.player.anims.currentAnim?.key === 'robot-run';
        if (!playingRun) this.player.play('robot-run');
        this.player.anims.timeScale = 0.6 + this.state.speed / 140;
      }

      const phase = (this.state.distance * 0.02) / Math.PI;
      const stepIndex = Math.floor(phase);
      if (stepIndex !== this.stepIndex) {
        this.stepIndex = stepIndex;
        if (grounded) {
          const feetX = RUNNER.playerX * s + (RUNNER.playerWidth * s) / 2 - 6 * s;
          burst(this.dustFx, feetX, this.m.groundY, 3);
          playSfx('step');
        }
      }

      if (grounded && this.state.speed > 180) {
        this.trailFx.emitParticleAt(
          RUNNER.playerX * s + (RUNNER.playerWidth * s) / 2 - 18 * s,
          this.m.groundY - 34 * s,
        );
      }

      if (this.state.status === 'over') {
        this.running = false;
      }
    }
  };
}
