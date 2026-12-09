import {
  NINJA,
  buildNinjaWave,
  ninjaLevelPlan,
  ninjaMultiplier,
  ninjaPoints,
  ninjaTerms,
} from '@/lib/games/ninja';
import { loadImages, ensureAnimations } from '../visuals/assets';
import { PALETTES } from '../visuals/palette';
import { ensureGradientTexture } from '../visuals/textures';
import {
  burst,
  cameraFlash,
  cameraPunch,
  floatingText,
  shockwave,
} from '../visuals/juice';
import { playSfx } from '../sfx';

const TEXT_FONT = '"Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif';
const P = PALETTES.ninja;

function metrics(width, height) {
  const scale = Math.max(0.72, Math.min(1.35, Math.min(width / 460, height / 620)));
  return { width, height, scale, orbR: 46 * scale };
}

function fitTile(scene, key, x, y, width, height, depth) {
  const source = scene.textures.get(key).getSourceImage();
  const tile = scene.add.tileSprite(x, y, width, height, key).setOrigin(0, 0).setDepth(depth);
  const tileScale = height / source.height;
  tile.setTileScale(tileScale, tileScale);
  return tile;
}

function segmentHitsCircle(x1, y1, x2, y2, cx, cy, radius) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq === 0) return Math.hypot(cx - x1, cy - y1) <= radius;
  let t = ((cx - x1) * dx + (cy - y1) * dy) / lengthSq;
  t = Math.max(0, Math.min(1, t));
  const px = x1 + t * dx;
  const py = y1 + t * dy;
  return Math.hypot(cx - px, cy - py) <= radius;
}

export function createNinjaScene(Phaser, bridge) {
  return class NinjaScene extends Phaser.Scene {
    constructor() {
      super('linguflow-ninja');
    }

    preload() {
      loadImages(this, [
        'bgCloud1',
        'bgCloud2',
        'bgHills',
        'bgSun',
        'pLight',
        'pStar',
        'pSmoke',
        'pTrace',
        'pMagic',
        'uiCross',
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
    }

    create() {
      ensureAnimations(this);
      const params = bridge.getParams();
      this.terms = params.terms || [];
      this.pool = ninjaTerms(this.terms);
      this.running = true;
      if (this.pool.length < NINJA.minTerms) {
        this.running = false;
        bridge.emit({ type: 'notReady' });
        return;
      }

      this.lives = NINJA.lives;
      this.score = 0;
      this.combo = 0;
      this.bestCombo = 0;
      this.hits = 0;
      this.wrong = 0;
      this.misses = 0;
      this.level = 1;
      this.wavesDone = 0;
      this.phase = 'waves';
      this.bossHp = 0;
      this.bossMaxHp = 0;
      this.bossNode = null;
      this.bossR = 0;
      this.bossFlash = 0;
      this.objects = [];
      this.waveActive = false;
      this.nextSpawnAt = 600;
      this.lastTaskId = null;
      this.lastTask = null;
      this.nextId = 1;
      this.slicing = false;
      this.trail = [];
      this.bgNodes = [];

      ensureGradientTexture(this, 'ninja-sky', [
        { at: 0, color: P.skyTop },
        { at: 0.55, color: P.skyMid },
        { at: 1, color: P.skyBottom },
      ]);

      this.sky = this.add.image(0, 0, 'ninja-sky').setOrigin(0, 0).setDepth(0);
      this.fxLayer = this.add.container(0, 0).setDepth(24);

      this.sliceFx = this.add.particles(0, 0, 'pStar', {
        speed: { min: 90, max: 280 },
        lifespan: 560,
        scale: { start: 0.09, end: 0 },
        tint: [0xffffff, 0xc7d2fe, 0xfde68a],
        blendMode: 'ADD',
        emitting: false,
      }).setDepth(22);

      this.bombFx = this.add.particles(0, 0, 'pSmoke', {
        speed: { min: 50, max: 200 },
        lifespan: 560,
        scale: { start: 0.12, end: 0.02 },
        alpha: { start: 0.75, end: 0 },
        tint: [0xffb4a2, 0xffe066],
        emitting: false,
      }).setDepth(22);

      this.trailFx = this.add.particles(0, 0, 'pTrace', {
        lifespan: 260,
        scale: { start: 0.09, end: 0 },
        alpha: { start: 0.55, end: 0 },
        tint: P.slash,
        blendMode: 'ADD',
        emitting: false,
      }).setDepth(23);

      this.ambient = this.add.particles(0, 0, 'pMagic', {
        x: { min: 0, max: this.scale.width },
        y: this.scale.height + 20,
        speedY: { min: -60, max: -25 },
        lifespan: 7000,
        scale: { start: 0.03, end: 0.06 },
        alpha: { start: 0.3, end: 0 },
        tint: 0xd8b4fe,
        frequency: 520,
        quantity: 1,
      }).setDepth(2);

      this.trailGfx = this.add.graphics().setDepth(26);

      this.m = metrics(this.scale.width, this.scale.height);
      this.buildBackground();

      this.input.on('pointerdown', (pointer) => {
        this.slicing = true;
        this.trail = [{ x: pointer.x, y: pointer.y, t: this.time.now }];
      });
      this.input.on('pointermove', (pointer) => {
        if (!this.slicing || !this.running) return;
        const last = this.trail[this.trail.length - 1];
        const point = { x: pointer.x, y: pointer.y, t: this.time.now };
        if (!last) {
          this.trail.push(point);
          return;
        }
        if (Math.hypot(point.x - last.x, point.y - last.y) < 4) return;
        this.trail.push(point);
        if (this.trail.length > 14) this.trail.shift();
        this.trailFx.emitParticleAt(point.x, point.y, 1);
        this.checkSlice(last, point);
      });
      const endSlice = () => {
        this.slicing = false;
      };
      this.input.on('pointerup', endSlice);
      this.input.on('pointerupoutside', endSlice);
      this.input.on('pointerout', endSlice);

      this.scale.on('resize', this.onResize, this);
      bridge.register(this);
      bridge.emit({ type: 'ready' });
    }

    onResize() {
      this.m = metrics(this.scale.width, this.scale.height);
      this.buildBackground();
    }

    buildBackground() {
      for (const node of this.bgNodes) node.destroy();
      this.bgNodes = [];
      const { width, height, scale } = this.m;
      this.sky.setDisplaySize(width, height);
      this.bgNodes.push(
        this.add
          .image(width * 0.85, height * 0.1, 'bgSun')
          .setDisplaySize(72 * scale, 72 * scale)
          .setAlpha(0.5)
          .setTint(0xfff3c4)
          .setDepth(1),
      );
      this.bgNodes.push(fitTile(this, 'bgCloud1', 0, height * 0.05, width, height * 0.24, 2));
      this.bgNodes.push(fitTile(this, 'bgCloud2', 0, height * 0.18, width, height * 0.2, 3));
      this.bgNodes.push(
        fitTile(this, 'bgHills', 0, height * 0.8, width, height * 0.2, 4).setTint(P.hill),
      );
    }

    waveFontSize(orbs) {
      let maxChars = 1;
      for (const orb of orbs) maxChars = Math.max(maxChars, [...orb.text].length);
      const r = this.m.orbR;
      return Math.min(r * 0.92, (r * 1.55) / maxChars);
    }

    launchParams(startX, flightMs, radius) {
      const { width, height } = this.m;
      const seconds = Math.max(1.6, flightMs / 1000) * (0.92 + Math.random() * 0.16);
      const rise = height + radius - height * 0.26;
      const gravity = (8 * rise) / (seconds * seconds);
      const vy = -(4 * rise) / seconds;
      const targetX = width * (0.22 + Math.random() * 0.56);
      const maxVx = width * 0.22;
      const vx = Math.max(-maxVx, Math.min(maxVx, (targetX - startX) / (seconds * 0.55)));
      return { gravity, vy, vx };
    }

    createOrbNode(obj, fontSize) {
      const s = this.m.scale;
      const r = obj.r;
      const node = this.add.container(obj.x, obj.y).setDepth(12);

      const glow = this.add
        .image(0, 0, 'pLight')
        .setTint(P.orbGlow)
        .setAlpha(0.5)
        .setScale((r * 2.6) / 512)
        .setBlendMode('ADD');

      const body = this.make.graphics({ add: false });
      body.fillStyle(0xeef2ff, 1);
      body.fillCircle(0, 0, r);
      body.fillStyle(P.orbShade, 0.4);
      body.fillCircle(0, r * 0.28, r * 0.64);
      body.fillStyle(0xffffff, 0.9);
      body.fillCircle(-r * 0.32, -r * 0.36, r * 0.2);
      body.lineStyle(Math.max(2, 3.5 * s), P.orbRing, 0.95);
      body.strokeCircle(0, 0, r);

      const text = this.add
        .text(0, 0, obj.text, {
          fontFamily: TEXT_FONT,
          fontSize: `${Math.round(fontSize)}px`,
          color: '#17324d',
          fontStyle: 'bold',
        })
        .setOrigin(0.5);

      node.add([glow, body, text]);
      return node;
    }

    createBombNode(obj) {
      const s = this.m.scale;
      const r = obj.r;
      const node = this.add.container(obj.x, obj.y).setDepth(12);

      const glow = this.add
        .image(0, 0, 'pLight')
        .setTint(P.bombGlow)
        .setAlpha(0.45)
        .setScale((r * 2.4) / 512)
        .setBlendMode('ADD');

      const body = this.make.graphics({ add: false });
      body.fillStyle(P.bombDark, 1);
      body.fillCircle(0, r * 0.08, r);
      body.fillStyle(P.bomb, 1);
      body.fillCircle(0, 0, r);
      body.fillStyle(0xffffff, 0.14);
      body.fillCircle(-r * 0.3, -r * 0.34, r * 0.24);
      body.lineStyle(Math.max(2, 3 * s), P.bombDark, 1);
      body.strokeCircle(0, 0, r);

      const cross = this.add.image(0, 0, 'uiCross').setDisplaySize(r * 0.95, r * 0.95);

      node.add([glow, body, cross]);
      return node;
    }

    spawnObject({ kind, term, text, correct, startX, fontSize }) {
      const r = kind === 'bomb' ? this.m.orbR * 0.88 : this.m.orbR;
      const { gravity, vy, vx } = this.launchParams(startX, ninjaLevelPlan(this.level).flightMs, r);
      const obj = {
        id: this.nextId++,
        kind,
        term: term || null,
        text: text || '',
        correct: Boolean(correct),
        x: startX,
        y: this.m.height + r + 6,
        vx,
        vy,
        gravity,
        r,
        sliced: false,
        wobble: Math.random() * Math.PI * 2,
        node: null,
      };
      obj.node = kind === 'bomb' ? this.createBombNode(obj) : this.createOrbNode(obj, fontSize);
      this.objects.push(obj);
      return obj;
    }

    spawnWave() {
      const wave = buildNinjaWave(this.terms, this.level, {
        rng: Math.random,
        lastTaskId: this.lastTaskId,
      });
      if (!wave) return;
      this.lastTaskId = wave.task.id;
      this.lastTask = wave.task;
      this.waveActive = true;
      bridge.emit({ type: 'round', task: wave.task });

      const fontSize = this.waveFontSize(wave.orbs);
      const totalSlots = wave.orbs.length + wave.bombs;
      const slots = [];
      for (let i = 0; i < totalSlots; i += 1) {
        const base = this.m.width * (0.16 + (0.68 * (i + 0.5)) / totalSlots);
        slots.push(base + (Math.random() - 0.5) * this.m.width * 0.08);
      }
      for (let i = slots.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [slots[i], slots[j]] = [slots[j], slots[i]];
      }

      let slot = 0;
      for (const entry of wave.orbs) {
        const term = this.pool.find((item) => item.id === entry.termId);
        if (!term) continue;
        this.spawnObject({
          kind: 'orb',
          term,
          text: entry.text,
          correct: entry.correct,
          startX: slots[slot++],
          fontSize,
        });
      }
      for (let i = 0; i < wave.bombs; i += 1) {
        this.spawnObject({
          kind: 'bomb',
          term: null,
          text: '',
          correct: false,
          startX: slots[slot++],
          fontSize,
        });
      }
    }

    destroyObject(obj) {
      this.objects = this.objects.filter((item) => item.id !== obj.id);
      if (obj.node) obj.node.destroy();
    }

    clearWave(fade) {
      for (const obj of this.objects) {
        if (!obj.node) continue;
        if (fade) {
          this.tweens.add({
            targets: obj.node,
            alpha: 0,
            duration: 160,
            onComplete: () => obj.node.destroy(),
          });
        } else {
          obj.node.destroy();
        }
      }
      this.objects = [];
      this.waveActive = false;
    }

    emitState(type, extra = {}) {
      bridge.emit({
        type,
        lives: this.lives,
        score: this.score,
        combo: this.combo,
        hits: this.hits,
        wrong: this.wrong,
        misses: this.misses,
        bestCombo: this.bestCombo,
        task: this.lastTask || null,
        ...extra,
      });
    }

    checkSlice(from, to) {
      if (Math.hypot(to.x - from.x, to.y - from.y) < 6) return;
      const tolerance = 10 * this.m.scale;
      for (const obj of [...this.objects]) {
        if (obj.sliced || !this.objects.includes(obj)) continue;
        if (segmentHitsCircle(from.x, from.y, to.x, to.y, obj.x, obj.y, obj.r + tolerance)) {
          obj.sliced = true;
          if (obj.kind === 'bomb') this.explodeBomb(obj);
          else if (obj.correct) this.handleCorrect(obj);
          else this.handleWrong(obj);
        }
      }
    }

    handleCorrect(obj) {
      const s = this.m.scale;
      this.hits += 1;
      this.combo += 1;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      this.score += ninjaPoints(this.combo);

      burst(this.sliceFx, obj.x, obj.y, 18);
      shockwave(this, this.fxLayer, obj.x, obj.y, P.orbGlow, {
        radius: 64 * s,
        duration: 360,
      });
      floatingText(this, this.fxLayer, obj.x, obj.y - 26 * s, `+${ninjaPoints(this.combo)}`, {
        color: '#4f46e5',
        size: 22 * s,
        stroke: '#ffffff',
        strokeThickness: 4,
      });
      if (this.combo % NINJA.comboStep === 0) {
        floatingText(
          this,
          this.fxLayer,
          obj.x,
          obj.y - 54 * s,
          `×${ninjaMultiplier(this.combo)}`,
          { color: '#f59e0b', size: 20 * s, stroke: '#ffffff', strokeThickness: 4 },
        );
      }
      playSfx('slice');
      this.destroyObject(obj);

      let bossDefeated = false;
      if (this.phase === 'boss' && this.bossHp > 0) {
        this.score += ninjaPoints(this.combo, { boss: true });
        this.bossHp -= 1;
        this.bossFlash = 1;
        this.drawBossBar();
        bridge.emit({ type: 'boss', hp: this.bossHp, maxHp: this.bossMaxHp, level: this.level });
        if (this.bossHp <= 0) bossDefeated = true;
      }

      this.emitState('hit', { correct: true, kind: 'orb', term: obj.term, text: obj.text });

      if (bossDefeated) {
        this.defeatBoss();
        return;
      }

      this.wavesDone += 1;
      const plan = ninjaLevelPlan(this.level);
      const toBoss = this.phase === 'waves' && this.wavesDone >= plan.waves;
      this.clearWave(true);
      if (toBoss) {
        this.startBoss();
        return;
      }
      this.nextSpawnAt = this.time.now + (this.phase === 'boss' ? 420 : 650);
    }

    handleWrong(obj) {
      this.wrong += 1;
      this.combo = 0;
      this.lives = Math.max(0, this.lives - 1);
      burst(this.bombFx, obj.x, obj.y, 12);
      cameraPunch(this, 0.008, 160);
      cameraFlash(this, 244, 63, 94, 110);
      playSfx('crash');
      this.destroyObject(obj);
      this.emitState('hit', { correct: false, kind: 'orb', term: obj.term, text: obj.text });
      if (this.lives <= 0) this.gameOver(false);
    }

    explodeBomb(obj) {
      const s = this.m.scale;
      this.wrong += 1;
      this.combo = 0;
      this.lives = Math.max(0, this.lives - 1);

      const boom = this.add.sprite(obj.x, obj.y, 'boom0').setDepth(25);
      if (this.anims.exists('explosion')) boom.play('explosion');
      boom.on('animationcomplete', () => boom.destroy());
      this.time.delayedCall(600, () => {
        if (boom.active) boom.destroy();
      });

      burst(this.bombFx, obj.x, obj.y, 22);
      shockwave(this, this.fxLayer, obj.x, obj.y, P.bombGlow, {
        radius: 92 * s,
        duration: 420,
      });
      cameraPunch(this, 0.012, 220);
      cameraFlash(this, 255, 140, 90, 140);
      playSfx('explosion');
      this.destroyObject(obj);
      this.emitState('hit', { correct: false, kind: 'bomb', term: null, text: null });
      if (this.lives <= 0) this.gameOver(false);
    }

    handleMiss(obj) {
      this.misses += 1;
      this.combo = 0;
      this.lives = Math.max(0, this.lives - 1);
      playSfx('miss');
      cameraFlash(this, 239, 68, 68, 150);
      this.emitState('miss', { term: obj.term });
      this.clearWave(true);
      this.nextSpawnAt = this.time.now + 650;
      if (this.lives <= 0) this.gameOver(false);
    }

    startBoss() {
      this.phase = 'boss';
      const plan = ninjaLevelPlan(this.level);
      this.bossMaxHp = plan.bossHp;
      this.bossHp = plan.bossHp;
      this.buildBoss();
      bridge.emit({ type: 'boss', hp: this.bossHp, maxHp: this.bossMaxHp, level: this.level });
      this.nextSpawnAt = this.time.now + 800;
    }

    buildBoss() {
      const s = this.m.scale;
      const r = this.m.orbR * 1.85;
      this.bossR = r;
      const container = this.add
        .container(this.m.width / 2, this.m.height * 0.24)
        .setDepth(10);

      const glow = this.add
        .image(0, 0, 'pLight')
        .setTint(P.bossGlow)
        .setAlpha(0.55)
        .setScale((r * 3.2) / 512)
        .setBlendMode('ADD');

      const body = this.make.graphics({ add: false });
      body.fillStyle(P.bossDark, 1);
      body.fillCircle(0, r * 0.07, r);
      body.fillStyle(P.boss, 1);
      body.fillCircle(0, 0, r);
      body.lineStyle(Math.max(2, 4 * s), P.bossDark, 0.9);
      body.strokeCircle(0, 0, r);
      body.fillStyle(0xffffff, 0.16);
      body.fillCircle(-r * 0.3, -r * 0.34, r * 0.28);

      const eyeY = -r * 0.08;
      body.fillStyle(0xffffff, 1);
      body.fillCircle(-r * 0.32, eyeY, r * 0.17);
      body.fillCircle(r * 0.32, eyeY, r * 0.17);
      body.fillStyle(0x1e1b4b, 1);
      body.fillCircle(-r * 0.27, eyeY + r * 0.02, r * 0.08);
      body.fillCircle(r * 0.37, eyeY + r * 0.02, r * 0.08);
      body.lineStyle(Math.max(2, 3.5 * s), 0x1e1b4b, 1);
      body.lineBetween(-r * 0.52, eyeY - r * 0.28, -r * 0.14, eyeY - r * 0.12);
      body.lineBetween(r * 0.52, eyeY - r * 0.28, r * 0.14, eyeY - r * 0.12);
      body.lineStyle(Math.max(2, 3 * s), 0x1e1b4b, 0.9);
      body.beginPath();
      body.moveTo(-r * 0.24, r * 0.36);
      body.lineTo(-r * 0.08, r * 0.26);
      body.lineTo(r * 0.08, r * 0.36);
      body.lineTo(r * 0.24, r * 0.26);
      body.strokePath();

      this.bossBarGfx = this.add.graphics();
      container.add([glow, body, this.bossBarGfx]);
      this.bossNode = container;
      this.drawBossBar();
    }

    drawBossBar() {
      const gfx = this.bossBarGfx;
      if (!gfx || !this.bossNode) return;
      const s = this.m.scale;
      const w = this.bossR * 1.7;
      const h = 9 * s;
      const y = -this.bossR - 26 * s;
      gfx.clear();
      gfx.fillStyle(0x1e1b4b, 0.35);
      gfx.fillRoundedRect(-w / 2, y, w, h, h / 2);
      const frac = this.bossMaxHp > 0 ? Math.max(0, this.bossHp / this.bossMaxHp) : 0;
      if (frac > 0) {
        gfx.fillStyle(P.bossBar, 1);
        gfx.fillRoundedRect(-w / 2, y, w * frac, h, h / 2);
      }
      gfx.lineStyle(2, 0xffffff, 0.75);
      gfx.strokeRoundedRect(-w / 2, y, w, h, h / 2);
    }

    defeatBoss() {
      const s = this.m.scale;
      const x = this.bossNode.x;
      const y = this.bossNode.y;
      this.phase = 'clear';
      this.clearWave(false);

      const boom = this.add.sprite(x, y, 'boom0').setDepth(25).setScale((this.bossR * 2.4) / 96);
      if (this.anims.exists('explosion')) boom.play('explosion');
      boom.on('animationcomplete', () => boom.destroy());
      this.time.delayedCall(700, () => {
        if (boom.active) boom.destroy();
      });

      burst(this.sliceFx, x, y, 30);
      burst(this.bombFx, x, y, 20);
      shockwave(this, this.fxLayer, x, y, P.bossGlow, { radius: 170 * s, duration: 520 });
      cameraFlash(this, 255, 255, 255, 180);
      cameraPunch(this, 0.014, 300);
      playSfx('explosion');
      this.time.delayedCall(300, () => playSfx('win'));

      this.bossNode.destroy();
      this.bossNode = null;
      this.bossBarGfx = null;
      bridge.emit({ type: 'boss', hp: 0, maxHp: this.bossMaxHp, level: this.level });

      this.time.delayedCall(1600, () => {
        if (!this.running) return;
        if (this.level >= NINJA.levels) {
          this.gameOver(true);
          return;
        }
        this.level += 1;
        this.wavesDone = 0;
        this.phase = 'waves';
        bridge.emit({ type: 'level', level: this.level, totalLevels: NINJA.levels });
        this.nextSpawnAt = this.time.now + 500;
      });
    }

    gameOver(won) {
      if (this.phase === 'over') return;
      this.phase = 'over';
      this.running = false;
      this.clearWave(false);
      if (this.bossNode) {
        this.bossNode.destroy();
        this.bossNode = null;
      }
      if (won) {
        playSfx('win');
      } else {
        playSfx('lose');
        cameraFlash(this, 148, 163, 184, 200);
      }
      bridge.emit({
        type: 'over',
        won,
        score: this.score,
        hits: this.hits,
        wrong: this.wrong,
        misses: this.misses,
        bestCombo: this.bestCombo,
        level: this.level,
      });
    }

    updateTrail(time) {
      const gfx = this.trailGfx;
      gfx.clear();
      this.trail = this.trail.filter((point) => time - point.t < 220);
      if (this.trail.length < 2) return;
      for (let i = 1; i < this.trail.length; i += 1) {
        const a = this.trail[i - 1];
        const b = this.trail[i];
        const age = (time - b.t) / 220;
        const alpha = Math.max(0, 1 - age);
        gfx.lineStyle(Math.max(1.5, 1.5 + i * 0.55) * this.m.scale, P.slash, alpha * 0.9);
        gfx.lineBetween(a.x, a.y, b.x, b.y);
      }
      const tip = this.trail[this.trail.length - 1];
      gfx.fillStyle(0xffffff, 0.85);
      gfx.fillCircle(tip.x, tip.y, 3.5 * this.m.scale);
    }

    update(time, delta) {
      this.updateTrail(time);
      if (!this.running) return;
      const dt = Math.min(0.05, delta / 1000);

      if (this.bgNodes[1]) this.bgNodes[1].tilePositionX += delta * 0.008;
      if (this.bgNodes[2]) this.bgNodes[2].tilePositionX += delta * 0.014;

      if (
        (this.phase === 'waves' || this.phase === 'boss') &&
        !this.waveActive &&
        time >= this.nextSpawnAt
      ) {
        this.spawnWave();
      }

      for (const obj of this.objects) {
        obj.vy += obj.gravity * dt;
        obj.x += obj.vx * dt;
        obj.y += obj.vy * dt;
        const minX = obj.r + 4;
        const maxX = this.m.width - obj.r - 4;
        if (obj.x < minX) {
          obj.x = minX;
          obj.vx = Math.abs(obj.vx);
        } else if (obj.x > maxX) {
          obj.x = maxX;
          obj.vx = -Math.abs(obj.vx);
        }
        obj.node.setPosition(obj.x, obj.y);
        obj.node.setRotation(Math.sin(time * 0.004 + obj.wobble) * 0.12);
      }

      const missedCorrect = this.objects.find(
        (obj) => obj.correct && obj.kind === 'orb' && obj.vy > 0 && obj.y - obj.r > this.m.height + 30,
      );
      if (missedCorrect) {
        this.handleMiss(missedCorrect);
      } else {
        for (const obj of [...this.objects]) {
          if (obj.vy > 0 && obj.y - obj.r > this.m.height + 30) this.destroyObject(obj);
        }
      }

      if (this.bossNode) {
        const t = time * 0.001;
        this.bossNode.x = this.m.width / 2 + Math.sin(t * 1.1) * this.m.width * 0.1;
        this.bossNode.y = this.m.height * 0.24 + Math.sin(t * 1.7) * 9 * this.m.scale;
        const pulse = 1 + Math.sin(time * 0.004) * 0.03 + this.bossFlash * 0.12;
        this.bossNode.setScale(pulse);
        this.bossFlash = Math.max(0, this.bossFlash - dt * 3.5);
      }
    }
  };
}