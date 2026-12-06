import {
  CATCHER,
  buildCatcherRound,
  canPlayCatcher,
  catcherFallMs,
  catcherPoints,
  clampPlatform,
} from '@/lib/games/catcher';

const TEXT_FONT = '"Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif';

function makeDotTexture(scene) {
  if (scene.textures.exists('lf-dot')) return;
  const graphics = scene.make.graphics({ add: false });
  graphics.fillStyle(0xffffff, 1);
  graphics.fillCircle(5, 5, 5);
  graphics.generateTexture('lf-dot', 10, 10);
  graphics.destroy();
}

export function createCatcherScene(Phaser, bridge) {
  return class CatcherScene extends Phaser.Scene {
    constructor() {
      super('linguflow-catcher');
    }

    create() {
      const params = bridge.getParams();
      this.terms = params.terms || [];
      if (!canPlayCatcher(this.terms)) {
        bridge.emit({ type: 'notReady' });
        return;
      }

      makeDotTexture(this);
      this.lives = CATCHER.lives;
      this.caught = 0;
      this.misses = 0;
      this.score = 0;
      this.platformX = 0.5;
      this.wave = [];
      this.plateNodes = new Map();
      this.running = true;
      this.nextWaveAt = 0;
      this.target = null;

      this.bg = this.add.graphics();
      this.plateLayer = this.add.container(0, 0);
      this.platform = this.add.container(0, 0);
      this.buildPlatform();

      this.hitFx = this.add.particles(0, 0, 'lf-dot', {
        speed: { min: 50, max: 180 },
        lifespan: 480,
        scale: { start: 0.8, end: 0 },
        tint: 0x34d399,
        blendMode: 'ADD',
        emitting: false,
      });
      this.missFx = this.add.particles(0, 0, 'lf-dot', {
        speed: { min: 50, max: 180 },
        lifespan: 480,
        scale: { start: 0.8, end: 0 },
        tint: 0xf87171,
        blendMode: 'ADD',
        emitting: false,
      });

      this.cursors = this.input.keyboard?.createCursorKeys();
      this.leftKey = this.input.keyboard?.addKey('A');
      this.rightKey = this.input.keyboard?.addKey('D');

      this.input.on('pointermove', (pointer) => this.moveTo(pointer.x));
      this.input.on('pointerdown', (pointer) => this.moveTo(pointer.x));

      this.scale.on('resize', this.layout, this);
      this.layout();
      bridge.register(this);
      this.nextWaveAt = 250;
    }

    moveTo(pointerX) {
      const width = this.scale.width || 1;
      this.platformX = clampPlatform(pointerX / width);
    }

    buildPlatform() {
      const graphics = this.make.graphics({ add: false });
      const width = this.scale.width || 320;
      const w = CATCHER.platformWidth * width;
      const h = 16;
      graphics.fillStyle(0x22d3ee, 0.35);
      graphics.fillRoundedRect(-w / 2 - 6, -h / 2 - 4, w + 12, h + 8, 12);
      graphics.fillStyle(0x67e8f9, 1);
      graphics.fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
      graphics.fillStyle(0xffffff, 0.5);
      graphics.fillRoundedRect(-w / 2 + 8, -h / 2 + 2, w - 16, 3, 2);
      this.platform.removeAll(true);
      this.platform.add(graphics);
    }

    layout() {
      this.width = this.scale.width;
      this.height = this.scale.height;
      this.platformY = this.height - 34;
      this.platform.setPosition(this.platformX * this.width, this.platformY);
      this.buildPlatform();
      this.clearWave();
    }

    createPlateNode(item) {
      const width = this.width || 320;
      const node = this.add.container(0, 0);
      const graphics = this.make.graphics({ add: false });
      const text = this.add
        .text(0, 0, item.text, {
          fontFamily: TEXT_FONT,
          fontSize: `${Math.round(Math.min(20, Math.max(13, width / 26)))}px`,
          color: '#ffffff',
          fontStyle: 'bold',
        })
        .setOrigin(0.5);
      const padX = 14;
      const padY = 9;
      const w = text.width + padX * 2;
      const h = text.height + padY * 2;
      graphics.fillStyle(0xffffff, 0.12);
      graphics.fillRoundedRect(-w / 2, -h / 2, w, h, 12);
      graphics.lineStyle(1.5, 0x67e8f9, 0.45);
      graphics.strokeRoundedRect(-w / 2, -h / 2, w, h, 12);
      node.add([graphics, text]);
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

    burst(x, y, label, good) {
      const text = this.add
        .text(x, y, label, {
          fontFamily: 'sans-serif',
          fontSize: '22px',
          color: good ? '#34d399' : '#fb7185',
          fontStyle: 'bold',
        })
        .setOrigin(0.5);
      this.plateLayer.add(text);
      this.tweens.add({
        targets: text,
        y: y - 40,
        alpha: 0,
        duration: 600,
        onComplete: () => text.destroy(),
      });
      (good ? this.hitFx : this.missFx).explode(14, x, y);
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
      this.cameras.main.flash(140, 239, 68, 68);
      this.emitSnapshot(type, extra);
      if (this.lives <= 0) {
        this.running = false;
        this.clearWave();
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
      this.burst(plate.x * this.width, this.platformY - 24, `+${CATCHER.pointsPerCatch}`, true);
      this.emitSnapshot('catch', {
        correct: true,
        term: this.target,
        text: 'caught',
      });
      this.clearWave();
      this.nextWaveAt = this.time.now + 500;
    }

    catchWrong(plate) {
      this.burst(plate.x * this.width, this.platformY - 24, '✕', false);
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
          this.platformX = clampPlatform(this.platformX - 1.6 * dt);
        } else if (this.cursors.right?.isDown || this.rightKey?.isDown) {
          this.platformX = clampPlatform(this.platformX + 1.6 * dt);
        }
      }
      this.platform.setPosition(this.platformX * this.width, this.platformY);

      this.drawBackground();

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
        const dx = Math.abs(plate.x - this.platformX);
        const hit = dx <= CATCHER.platformWidth / 2 + 0.09;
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
        node.setAlpha(plate.progress >= 1 ? 0 : 1);
      }

      if (caughtCorrect) {
        this.catchCorrect(caughtCorrect);
      } else if (caughtWrong) {
        this.catchWrong(caughtWrong);
      } else if (missedCorrect) {
        const target = this.target;
        this.clearWave();
        this.nextWaveAt = time + 500;
        this.loseLife('miss', { correct: false, term: target, text: null });
      }
    }

    drawBackground() {
      const width = this.width;
      const height = this.height;
      if (!width || !height) return;
      const g = this.bg;
      g.clear();
      g.fillStyle(0x020617, 1);
      g.fillRect(0, 0, width, height);
      g.fillStyle(0x0f172a, 1);
      g.fillRect(0, height * 0.25, width, height * 0.4);
      g.fillStyle(0x1e1b4b, 1);
      g.fillRect(0, height * 0.65, width, height * 0.35);

      g.fillStyle(0x67e8f9, 0.16);
      g.fillRect(0, this.platformY - 2, width, Math.max(40, height * 0.12));

      for (let i = 0; i < 26; i += 1) {
        const x = (i * 149) % width;
        const y = ((i * 71) % Math.max(1, Math.round(height * 0.7))) + 6;
        g.fillStyle(0xffffff, i % 4 === 0 ? 0.5 : 0.22);
        g.fillCircle(x, y, i % 5 === 0 ? 1.6 : 1);
      }
    }
  };
}
