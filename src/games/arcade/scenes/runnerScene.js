import {
  RUNNER,
  VIRTUAL,
  createRunnerState,
  speedScaleFor,
  stepRunner,
} from '@/lib/games/runner';

const TEXT_FONT = '"Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif';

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

function makeDotTexture(scene) {
  if (scene.textures.exists('lf-dot')) return;
  const graphics = scene.make.graphics({ add: false });
  graphics.fillStyle(0xffffff, 1);
  graphics.fillCircle(5, 5, 5);
  graphics.generateTexture('lf-dot', 10, 10);
  graphics.destroy();
}

export function createRunnerScene(Phaser, bridge) {
  return class RunnerScene extends Phaser.Scene {
    constructor() {
      super('linguflow-runner');
    }

    create() {
      const params = bridge.getParams();
      this.terms = params.terms || [];
      this.jumpQueued = false;
      this.running = true;
      this.obstacles = new Map();

      makeDotTexture(this);
      this.m = metrics(this.scale.width, this.scale.height);

      this.bg = this.add.graphics();
      this.obstacleLayer = this.add.container(0, 0);
      this.fxLayer = this.add.container(0, 0);

      this.collectFx = this.add.particles(0, 0, 'lf-dot', {
        speed: { min: 60, max: 220 },
        lifespan: 520,
        scale: { start: 0.9, end: 0 },
        tint: 0x34d399,
        blendMode: 'ADD',
        emitting: false,
      });
      this.crashFx = this.add.particles(0, 0, 'lf-dot', {
        speed: { min: 80, max: 240 },
        lifespan: 480,
        scale: { start: 0.9, end: 0 },
        tint: 0xf87171,
        blendMode: 'ADD',
        emitting: false,
      });

      this.stars = Array.from({ length: 34 }, (_, index) => ({
        x: (index * 137) % 1000,
        y: 0.05 + ((index * 59) % 60) / 100,
        radius: index % 4 === 0 ? 2 : 1.4,
        layer: 0.15 + (index % 3) * 0.12,
        alpha: 0.35 + ((index * 7) % 5) / 10,
      }));

      this.buildPlayer();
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
      if (!state) {
        this.running = false;
        bridge.emit({ type: 'notReady' });
        return;
      }
      this.state = state;
      bridge.register(this);
      bridge.emit({ type: 'wave', task: state.task });
    }

    queueJump() {
      this.jumpQueued = true;
    }

    buildPlayer() {
      const s = this.m.scale;
      const h = RUNNER.playerHeight * s;
      const w = RUNNER.playerWidth * s;
      const graphics = this.make.graphics({ add: false });

      const legLen = h * 0.3;
      const legW = w * 0.2;
      const bodyH = h * 0.4;
      const bodyW = w * 0.62;
      const bodyTop = -legLen - bodyH;

      graphics.fillStyle(0x1e293b, 1);
      graphics.fillRect(-w * 0.15 - legW / 2, -legLen, legW, legLen);
      graphics.fillRect(w * 0.15 - legW / 2, -legLen, legW, legLen);
      graphics.fillStyle(0xf1f5f9, 1);
      graphics.fillRect(-w * 0.15 - legW / 2 - s, -3 * s, legW + 3 * s, 3 * s);
      graphics.fillRect(w * 0.15 - legW / 2 - s, -3 * s, legW + 3 * s, 3 * s);

      graphics.fillStyle(0xf59e0b, 1);
      graphics.fillRoundedRect(-w * 0.78, bodyTop + bodyH * 0.12, w * 0.4, bodyH * 0.85, 4 * s);
      graphics.fillStyle(0xd97706, 1);
      graphics.fillRect(-w * 0.72, bodyTop + bodyH * 0.38, w * 0.28, Math.max(2, 3 * s));

      graphics.fillStyle(0x6366f1, 1);
      graphics.fillRoundedRect(-bodyW / 2, bodyTop, bodyW, bodyH, 5 * s);

      graphics.lineStyle(Math.max(2, w * 0.14), 0x4f46e5, 1);
      graphics.lineBetween(bodyW * 0.3, bodyTop + bodyH * 0.25, bodyW * 0.62, bodyTop + bodyH * 0.8);

      const headR = h * 0.2;
      const headY = bodyTop - headR * 0.75;
      graphics.fillStyle(0xfde68a, 1);
      graphics.fillCircle(0, headY, headR);
      graphics.fillStyle(0x0f172a, 1);
      graphics.slice(0, headY - headR * 0.35, headR * 1.02, Phaser.Math.DegToRad(180), Phaser.Math.DegToRad(360), false);
      graphics.fillPath();
      graphics.lineStyle(Math.max(1.5, 2 * s), 0x0f172a, 1);
      graphics.strokeRect(headR * 0.05, headY - headR * 0.2, headR * 0.5, headR * 0.45);
      graphics.strokeRect(headR * 0.62, headY - headR * 0.2, headR * 0.45, headR * 0.45);

      const shadow = this.make.graphics({ add: false });
      shadow.fillStyle(0x000000, 0.28);
      shadow.fillEllipse(0, 2 * s, w * 0.9, 6 * s);

      const container = this.add.container(0, 0, [shadow, graphics]);
      return container;
    }

    layout() {
      this.m = metrics(this.scale.width, this.scale.height);
      if (this.player) {
        this.player.destroy();
        this.player = null;
      }
      this.player = this.buildPlayer();
      for (const node of this.obstacles.values()) node.destroy();
      this.obstacles.clear();
    }

    createObstacle(item) {
      const s = this.m.scale;
      const w = RUNNER.obstacleWidth * s;
      const h = RUNNER.obstacleHeight * s;
      const graphics = this.make.graphics({ add: false });
      graphics.fillStyle(0x7c3aed, 1);
      graphics.fillRoundedRect(-w / 2, -h / 2, w, h, 7 * s);
      graphics.fillStyle(0x4338ca, 1);
      graphics.fillRoundedRect(-w / 2, -h / 2 + h * 0.55, w, h * 0.45, 7 * s);
      graphics.lineStyle(Math.max(2, 3 * s), 0xc4b5fd, 1);
      graphics.strokeRoundedRect(-w / 2, -h / 2, w, h, 7 * s);

      const chars = [...item.text].length;
      const size = Math.max(11, Math.min(h * 0.52, (w * 0.84) / Math.max(1, chars * 0.95)));
      const label = this.add
        .text(0, 0, item.text, {
          fontFamily: TEXT_FONT,
          fontSize: `${Math.round(size)}px`,
          color: '#ffffff',
          fontStyle: 'bold',
        })
        .setOrigin(0.5);

      return this.add.container(0, 0, [graphics, label]);
    }

    syncObstacles() {
      const m = this.m;
      const s = m.scale;
      const h = RUNNER.obstacleHeight * s;
      const seen = new Set();
      for (const item of this.state.obstacles) {
        seen.add(item.id);
        let node = this.obstacles.get(item.id);
        if (!node) {
          node = this.createObstacle(item);
          this.obstacleLayer.add(node);
          this.obstacles.set(item.id, node);
        }
        node.x = item.x * s;
        node.y = m.groundY - h / 2;
        node.setAlpha(item.resolved ? 0.35 : 1);
      }
      for (const [id, node] of this.obstacles) {
        if (!seen.has(id)) {
          node.destroy();
          this.obstacles.delete(id);
        }
      }
    }

    drawBackground() {
      const { width, height, scale, groundY } = this.m;
      const g = this.bg;
      g.clear();

      g.fillStyle(0x0b1020, 1);
      g.fillRect(0, 0, width, height);
      g.fillStyle(0x1e1b4b, 1);
      g.fillRect(0, height * 0.32, width, height * 0.34);
      g.fillStyle(0x312e81, 1);
      g.fillRect(0, height * 0.6, width, height * 0.4);

      const distance = this.state?.distance || 0;
      for (const star of this.stars) {
        const x = ((star.x - distance * star.layer * 0.4 * scale) % width + width) % width;
        g.fillStyle(0xffffff, star.alpha);
        g.fillCircle(x, star.y * groundY, Math.max(1, star.radius * scale * 0.8));
      }

      const scroll = distance * scale;
      const hillStep = 160 * scale;
      const shift = (scroll * 0.25) % hillStep;
      g.fillStyle(0x6366f1, 0.18);
      for (let i = -1; i < width / hillStep + 2; i += 1) {
        const bx = i * hillStep - shift;
        g.fillTriangle(bx, groundY, bx + 55 * scale, groundY - 22 * scale, bx + 110 * scale, groundY);
      }

      g.fillStyle(0x1e1b4b, 1);
      g.fillRect(0, groundY, width, height - groundY);
      g.fillStyle(0x818cf8, 1);
      g.fillRect(0, groundY, width, Math.max(2, 3 * scale));

      const tile = 46 * scale;
      const offset = ((scroll % tile) + tile) % tile;
      g.fillStyle(0xa5b4fc, 0.35);
      for (let x = -offset; x < width; x += tile) {
        g.fillRect(x, groundY + 12 * scale, 22 * scale, Math.max(2, 3 * scale));
      }
    }

    burst(x, y, label, color, kind) {
      const text = this.add
        .text(x, y, label, {
          fontFamily: 'sans-serif',
          fontSize: `${Math.round(24 * this.m.scale)}px`,
          color,
          fontStyle: 'bold',
        })
        .setOrigin(0.5);
      this.fxLayer.add(text);
      this.tweens.add({
        targets: text,
        y: y - 40 * this.m.scale,
        alpha: 0,
        duration: 600,
        onComplete: () => text.destroy(),
      });
      if (kind === 'collect') this.collectFx.explode(14, x, y);
      else this.crashFx.explode(16, x, y);
    }

    handleEvent(event) {
      const s = this.m.scale;
      const groundY = this.m.groundY;
      if (event.type === 'collect') {
        const term = this.state.pool.find((item) => item.id === event.obstacle.termId);
        bridge.emit({ type: 'collect', term });
        this.burst(
          event.obstacle.x * s,
          groundY - RUNNER.obstacleHeight * s * 0.9,
          `+${RUNNER.pointsPerCollect}`,
          '#34d399',
          'collect',
        );
      } else if (event.type === 'crash') {
        bridge.emit({ type: 'crash' });
        this.cameras.main.shake(180, 0.008);
        this.burst(
          event.obstacle.x * s,
          groundY - RUNNER.obstacleHeight * s,
          '✕',
          '#f87171',
          'crash',
        );
      } else if (event.type === 'miss') {
        bridge.emit({ type: 'miss' });
        this.cameras.main.flash(140, 239, 68, 68);
      } else if (event.type === 'wave') {
        bridge.emit({ type: 'wave', task: event.task });
      } else if (event.type === 'over') {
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

      this.drawBackground();
      this.syncObstacles();

      const s = this.m.scale;
      const airborne = this.state.y > 4;
      const phase = (this.state.distance * 0.02) % (Math.PI * 2);
      const bob = airborne ? 0 : Math.abs(Math.sin(phase)) * 2 * s;
      this.player.x = RUNNER.playerX * s + (RUNNER.playerWidth * s) / 2;
      this.player.y = this.m.groundY - this.state.y * s - bob;
      this.player.setRotation(airborne ? -0.12 : Math.sin(phase) * 0.03);

      if (this.state.status === 'over') {
        this.running = false;
      }
    }
  };
}
