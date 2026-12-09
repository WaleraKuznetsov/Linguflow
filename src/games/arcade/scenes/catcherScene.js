import {
  CATCHER,
  buildCatcherRound,
  canPlayCatcher,
  catcherFallMs,
  catcherPoints,
  clampPlatform,
  platformWidthFor,
} from '@/lib/games/catcher';
import { loadImages } from '../visuals/assets';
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
const P = PALETTES.catcher;

function fitTile(scene, key, x, y, width, height, depth) {
  const source = scene.textures.get(key).getSourceImage();
  const tile = scene.add.tileSprite(x, y, width, height, key).setOrigin(0, 0).setDepth(depth);
  const tileScale = height / source.height;
  tile.setTileScale(tileScale, tileScale);
  return tile;
}

export function createCatcherScene(Phaser, bridge) {
  return class CatcherScene extends Phaser.Scene {
    constructor() {
      super('linguflow-catcher');
    }

    preload() {
      loadImages(this, [
        'bgCloud1',
        'bgCloud2',
        'bgHills',
        'robotIdle',
        'pLight',
        'pStar',
        'pCircle',
        'pSmoke',
        'pMagic',
      ]);
    }

    create() {
      const params = bridge.getParams();
      this.terms = params.terms || [];
      if (!canPlayCatcher(this.terms)) {
        bridge.emit({ type: 'notReady' });
        return;
      }

      this.lives = CATCHER.lives;
      this.caught = 0;
      this.misses = 0;
      this.score = 0;
      this.platformX = 0.5;
      this.prevPlatformX = 0.5;
      this.platformFrac = CATCHER.platformWidth;
      this.wave = [];
      this.plateNodes = new Map();
      this.running = true;
      this.nextWaveAt = 0;
      this.target = null;
      this.bgNodes = [];
      this.width = this.scale.width;
      this.height = this.scale.height;

      ensureGradientTexture(this, 'catcher-sky', [
        { at: 0, color: P.skyTop },
        { at: 0.65, color: 0xeafaff },
        { at: 1, color: P.skyBottom },
      ]);

      this.plateLayer = this.add.container(0, 0).setDepth(12);
      this.fxLayer = this.add.container(0, 0).setDepth(20);
      this.sky = this.add.image(0, 0, 'catcher-sky').setOrigin(0, 0).setDepth(0);

      this.hitFx = this.add.particles(0, 0, 'pStar', {
        speed: { min: 80, max: 240 },
        lifespan: 620,
        scale: { start: 0.08, end: 0 },
        tint: [0xffe27a, 0x5ef2a6, 0xffffff],
        blendMode: 'ADD',
        emitting: false,
      }).setDepth(21);

      this.missFx = this.add.particles(0, 0, 'pSmoke', {
        speed: { min: 40, max: 150 },
        lifespan: 520,
        scale: { start: 0.1, end: 0.02 },
        alpha: { start: 0.7, end: 0 },
        tint: 0xffb4a2,
        emitting: false,
      }).setDepth(21);

      this.thrustFx = this.add.particles(0, 0, 'pCircle', {
        speedY: { min: 40, max: 110 },
        speedX: { min: -30, max: 30 },
        lifespan: 350,
        scale: { start: 0.05, end: 0 },
        alpha: { start: 0.5, end: 0 },
        tint: 0x67e8f9,
        blendMode: 'ADD',
        emitting: false,
      }).setDepth(11);

      this.ambient = this.add.particles(0, 0, 'pMagic', {
        x: { min: 0, max: this.width },
        y: this.height + 20,
        speedY: { min: -70, max: -30 },
        lifespan: 7000,
        scale: { start: 0.03, end: 0.06 },
        alpha: { start: 0.35, end: 0 },
        tint: 0xbfe6ff,
        frequency: 420,
        quantity: 1,
      }).setDepth(2);

      this.cursors = this.input.keyboard?.createCursorKeys();
      this.leftKey = this.input.keyboard?.addKey('A');
      this.rightKey = this.input.keyboard?.addKey('D');

      this.input.on('pointermove', (pointer) => this.moveTo(pointer.x));
      this.input.on('pointerdown', (pointer) => this.moveTo(pointer.x));

      this.scale.on('resize', this.layout, this);
      this.layout();
      bridge.register(this);
      bridge.emit({ type: 'ready' });
      this.nextWaveAt = 300;
    }

    moveTo(pointerX) {
      const width = this.scale.width || 1;
      this.platformX = clampPlatform(pointerX / width, this.platformFrac);
    }

    clearBackground() {
      for (const node of this.bgNodes) node.destroy();
      this.bgNodes = [];
    }

    buildBackground() {
      const { width, height } = this;
      if (this.sky) this.sky.setDisplaySize(width, height);
      this.bgNodes.push(fitTile(this, 'bgCloud1', 0, height * 0.06, width, height * 0.26, 3));
      this.bgNodes.push(fitTile(this, 'bgCloud2', 0, height * 0.24, width, height * 0.22, 4));
      this.bgNodes.push(
        fitTile(this, 'bgHills', 0, height * 0.7, width, height * 0.3, 5).setTint(0x7fcfa8),
      );
    }

    buildPlatform() {
      if (this.platform) this.platform.destroy();
      const width = this.width || 320;
      this.platformFrac = platformWidthFor(width);
      const w = this.platformFrac * width;
      const boardH = Math.max(16, Math.min(30, w * 0.17));

      const glow = this.add
        .image(0, 14, 'pLight')
        .setTint(P.platform)
        .setAlpha(0.5)
        .setScale((w * 2.2) / 512)
        .setBlendMode('ADD');

      const board = this.make.graphics({ add: false });
      board.fillStyle(0x1f4f6b, 0.12);
      board.fillEllipse(0, boardH * 1.25, w * 0.85, boardH * 0.55);
      board.fillStyle(P.platformDark, 1);
      board.fillRoundedRect(-w * 0.36, boardH * 0.25, w * 0.17, boardH * 0.6, 4);
      board.fillRoundedRect(w * 0.19, boardH * 0.25, w * 0.17, boardH * 0.6, 4);
      board.fillStyle(P.platformDark, 1);
      board.fillRoundedRect(-w / 2, -boardH / 2 + 4, w, boardH, boardH / 2);
      board.fillStyle(P.platform, 1);
      board.fillRoundedRect(-w / 2, -boardH / 2, w, boardH * 0.82, boardH * 0.41);
      board.fillStyle(0xffffff, 0.5);
      board.fillRoundedRect(
        -w / 2 + w * 0.07,
        -boardH / 2 + 3,
        w * 0.3,
        boardH * 0.2,
        boardH * 0.1,
      );
      board.lineStyle(2, P.platformDark, 0.9);
      board.strokeRoundedRect(-w / 2, -boardH / 2, w, boardH * 0.82, boardH * 0.41);

      const source = this.textures.get('robotIdle').getSourceImage();
      const robotH = boardH * 2;
      const robotW = (robotH * source.width) / source.height;
      const robot = this.add
        .image(0, -boardH * 0.4 - robotH / 2, 'robotIdle')
        .setDisplaySize(robotW, robotH);

      this.platform = this.add.container(0, 0, [glow, board, robot]).setDepth(12);
    }

    layout() {
      this.width = this.scale.width;
      this.height = this.scale.height;
      this.platformY = this.height - 40;
      this.clearBackground();
      this.buildBackground();
      this.buildPlatform();
      this.clearWave();
      if (this.platform) this.platform.setPosition(this.platformX * this.width, this.platformY);
    }

    createPlateNode(item) {
      const width = this.width || 320;
      const node = this.add.container(0, 0);
      const text = this.add
        .text(0, 0, item.text, {
          fontFamily: TEXT_FONT,
          fontSize: `${Math.round(Math.min(22, Math.max(14, width / 24)))}px`,
          color: '#17324d',
          fontStyle: 'bold',
        })
        .setOrigin(0.5);
      const padX = 16;
      const padY = 10;
      const w = text.width + padX * 2;
      const h = text.height + padY * 2;

      const glow = this.add
        .image(0, 0, 'pLight')
        .setTint(0xbfe6ff)
        .setAlpha(0.4)
        .setScale((Math.max(w, h) * 2) / 512)
        .setBlendMode('ADD');

      const graphics = this.make.graphics({ add: false });
      graphics.fillStyle(0x1f4f6b, 0.12);
      graphics.fillRoundedRect(-w / 2, -h / 2 + 4, w, h, h / 2);
      graphics.fillStyle(0xffffff, 0.94);
      graphics.fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
      graphics.fillStyle(0xffffff, 0.7);
      graphics.fillRoundedRect(-w / 2 + 7, -h / 2 + 4, w - 14, h * 0.32, h * 0.16);
      graphics.lineStyle(2, P.platform, 0.8);
      graphics.strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2);

      node.add([glow, graphics, text]);
      this.plateLayer.add(node);
      return node;
    }

    spawnWave(now) {
      const round = buildCatcherRound(this.terms);
      if (!round) return;
      this.target = round.target;
      bridge.emit({ type: 'round', target: round.target });

      const count = round.options.length;
      const durationMs = catcherFallMs(this.caught);
      this.wave = round.options.map((option, index) => ({
        key: `p-${now}-${index}`,
        term: round.target,
        text: option.text,
        correct: option.correct,
        x: (index + 0.5) / count,
        progress: 0,
        durationMs,
        resolved: false,
        checked: false,
        phase: Math.random() * Math.PI * 2,
      }));
      for (const item of this.wave) {
        this.plateNodes.set(item.key, this.createPlateNode(item));
      }
      this.nextWaveAt = now + 600;
    }

    clearWave() {
      this.wave = [];
      for (const node of this.plateNodes.values()) node.destroy();
      this.plateNodes.clear();
    }

    emitSnapshot(type, extra = {}) {
      bridge.emit({
        type,
        lives: this.lives,
        caught: this.caught,
        misses: this.misses,
        score: this.score,
        ...extra,
      });
    }

    loseLife(type, extra) {
      this.misses += 1;
      this.lives = Math.max(0, this.lives - 1);
      cameraFlash(this, 255, 120, 120, 130);
      this.emitSnapshot(type, extra);
      if (this.lives <= 0) {
        this.running = false;
        this.clearWave();
        playSfx('lose');
        bridge.emit({
          type: 'over',
          lives: 0,
          caught: this.caught,
          misses: this.misses,
          score: this.score,
        });
      }
    }

    catchCorrect(plate) {
      this.caught += 1;
      this.score = catcherPoints(this.caught);
      const x = plate.x * this.width;
      const y = this.platformY - 24;
      burst(this.hitFx, x, y, 18);
      shockwave(this, this.fxLayer, x, y, 0x5ef2a6, { radius: 70, duration: 380 });
      floatingText(this, this.fxLayer, x, y - 18, `+${CATCHER.pointsPerCatch}`, {
        color: '#16a34a',
        size: 24,
        stroke: '#ffffff',
        strokeThickness: 4,
      });
      squash(this, this.platform, { x: 1.16, y: 0.84, duration: 130 });
      playSfx('collect');
      this.emitSnapshot('catch', {
        correct: true,
        term: this.target,
        text: 'caught',
      });
      this.clearWave();
      this.nextWaveAt = this.time.now + 500;
    }

    catchWrong(plate) {
      const x = plate.x * this.width;
      burst(this.missFx, x, this.platformY - 20, 12);
      cameraPunch(this, 0.008, 160);
      playSfx('crash');
      this.wave = this.wave.filter((item) => item.key !== plate.key);
      const node = this.plateNodes.get(plate.key);
      if (node) {
        node.destroy();
        this.plateNodes.delete(plate.key);
      }
      this.loseLife('catch', { correct: false, term: this.target, text: plate.text });
    }

    update(time, delta) {
      if (!this.running) return;
      const dt = Math.min(0.05, delta / 1000);

      if (this.cursors) {
        if (this.cursors.left?.isDown || this.leftKey?.isDown) {
          this.platformX = clampPlatform(this.platformX - 1.6 * dt, this.platformFrac);
        } else if (this.cursors.right?.isDown || this.rightKey?.isDown) {
          this.platformX = clampPlatform(this.platformX + 1.6 * dt, this.platformFrac);
        }
      }

      const dx = this.platformX - this.prevPlatformX;
      this.prevPlatformX = this.platformX;
      if (this.platform) {
        this.platform.x = this.platformX * this.width;
        this.platform.y = this.platformY;
        const tilt = Math.max(-0.18, Math.min(0.18, dx * 9));
        this.platform.setRotation(tilt);
        const ambientBob = Math.sin(time * 0.004) * 3;
        this.platform.y += ambientBob;
        this.thrustFx.emitParticleAt(this.platform.x + (Math.random() - 0.5) * 20, this.platformY + 12);
      }

      if (this.bgNodes[0]) this.bgNodes[0].tilePositionX += delta * 0.02;
      if (this.bgNodes[1]) this.bgNodes[1].tilePositionX += delta * 0.035;

      if (this.wave.length === 0 && time >= this.nextWaveAt) {
        this.spawnWave(time);
      }

      if (this.wave.length === 0) return;

      let caughtCorrect = null;
      let caughtWrong = null;
      let missedCorrect = false;

      for (const plate of this.wave) {
        if (plate.resolved) continue;
        plate.progress = Math.min(1.05, plate.progress + delta / plate.durationMs);

        const atPlatform = plate.progress >= 0.88 && !plate.checked;
        const offset = Math.abs(plate.x - this.platformX);
        const hit = offset <= this.platformFrac / 2 + 0.09;
        if (atPlatform && hit) {
          plate.checked = true;
          plate.resolved = true;
          if (plate.correct) caughtCorrect = plate;
          else caughtWrong = plate;
        } else if (plate.progress >= 1) {
          plate.resolved = true;
          if (plate.correct) missedCorrect = true;
        }
      }

      for (const plate of this.wave) {
        const node = this.plateNodes.get(plate.key);
        if (!node) continue;
        node.setPosition(plate.x * this.width, plate.progress * this.height);
        node.setRotation(Math.sin(plate.progress * 9 + plate.phase) * 0.08);
        node.setAlpha(plate.progress >= 1 ? 0 : 1);
      }

      if (caughtCorrect) {
        this.catchCorrect(caughtCorrect);
      } else if (caughtWrong) {
        this.catchWrong(caughtWrong);
      } else if (missedCorrect) {
        const target = this.target;
        playSfx('miss');
        this.clearWave();
        this.nextWaveAt = time + 500;
        this.loseLife('miss', { correct: false, term: target, text: null });
      }
    }
  };
}
