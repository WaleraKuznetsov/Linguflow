import {
  RACE,
  approachDilation,
  buildRaceTrack,
  raceMultiplier,
  racePoints,
  racePosition,
  raceSpeed,
  raceTerms,
} from '@/lib/games/race';
import { loadImages, ensureAnimations } from '../visuals/assets';
import { PALETTES } from '../visuals/palette';
import {
  ensureGradientTexture,
  ensureMeteorTexture,
  ensureShipTexture,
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
const P = PALETTES.race;

function metrics(width, height) {
  const scale = Math.max(0.75, Math.min(1.3, Math.min(width / 480, height / 640)));
  const trackLeft = width * 0.1;
  const trackRight = width * 0.9;
  const laneW = (trackRight - trackLeft) / RACE.lanes;
  return {
    width,
    height,
    scale,
    trackLeft,
    trackRight,
    laneW,
    laneX: (lane) => trackLeft + laneW * (lane + 0.5),
    playerY: height * 0.76,
    shipH: Math.max(46, Math.min(96, laneW * 0.62)),
    panelH: 46 * scale,
    panelW: laneW * 0.88,
  };
}

export function createRaceScene(Phaser, bridge) {
  return class RaceScene extends Phaser.Scene {
    constructor() {
      super('linguflow-race');
    }

    preload() {
      loadImages(this, [
        'planet0',
        'planet3',
        'pLight',
        'pStar',
        'pSmoke',
        'pTrace',
        'pFlame',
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
      this.pool = raceTerms(this.terms);
      this.track = buildRaceTrack(this.terms, { rng: Math.random });
      this.running = true;
      if (!this.track || this.pool.length < RACE.lanes) {
        this.running = false;
        bridge.emit({ type: 'notReady' });
        return;
      }

      this.distance = 0;
      this.lives = RACE.lives;
      this.score = 0;
      this.combo = 0;
      this.bestCombo = 0;
      this.hits = 0;
      this.wrong = 0;
      this.meteorHits = 0;
      this.lane = 1;
      this.shipX = 0;
      this.nitro = 0;
      this.slow = 0;
      this.phase = 'race';
      this.lastTaskId = null;
      this.gateNodes = new Map();
      this.meteorNodes = new Map();
      this.bgNodes = [];

      ensureGradientTexture(this, 'race-sky', [
        { at: 0, color: P.skyTop },
        { at: 0.6, color: P.skyMid },
        { at: 1, color: P.skyBottom },
      ]);
      ensureStarTexture(this, 'race-stars', 256, 110);
      ensureShipTexture(this, 'race-ship');
      ensureMeteorTexture(this, 'race-meteor');

      this.m = metrics(this.scale.width, this.scale.height);
      this.shipX = this.m.laneX(this.lane);

      this.sky = this.add.image(0, 0, 'race-sky').setOrigin(0, 0).setDepth(0);
      this.sky.setDisplaySize(this.m.width, this.m.height);
      this.starsFar = this.add.tileSprite(0, 0, this.m.width, this.m.height, 'race-stars').setOrigin(0, 0).setAlpha(0.5).setDepth(1);
      this.starsNear = this.add.tileSprite(0, 0, this.m.width, this.m.height, 'race-stars').setOrigin(0, 0).setAlpha(0.85).setDepth(2);

      this.planets = [
        {
          fx: 0.16,
          node: this.add.image(this.m.width * 0.16, this.m.height * 0.26, 'planet0').setDepth(1),
          drift: 0.05,
        },
        {
          fx: 0.86,
          node: this.add.image(this.m.width * 0.86, this.m.height * 0.58, 'planet3').setDepth(1),
          drift: 0.03,
        },
      ];
      this.resizePlanets();

      this.fxLayer = this.add.container(0, 0).setDepth(24);

      this.goodFx = this.add.particles(0, 0, 'pStar', {
        speed: { min: 90, max: 260 },
        lifespan: 560,
        scale: { start: 0.09, end: 0 },
        tint: [0x5ef2a6, 0xffffff, 0x9cf7c9],
        blendMode: 'ADD',
        emitting: false,
      }).setDepth(22);

      this.crashFx = this.add.particles(0, 0, 'pSmoke', {
        speed: { min: 50, max: 200 },
        lifespan: 560,
        scale: { start: 0.12, end: 0.02 },
        alpha: { start: 0.75, end: 0 },
        tint: [0xffb4a2, 0xffe066],
        emitting: false,
      }).setDepth(22);

      this.flameFx = this.add.particles(0, 0, 'pFlame', {
        speedY: { min: 120, max: 260 },
        speedX: { min: -20, max: 20 },
        lifespan: 320,
        scale: { start: 0.1, end: 0 },
        alpha: { start: 0.8, end: 0 },
        tint: [0xffe27a, 0xff8f4d],
        blendMode: 'ADD',
        emitting: false,
      }).setDepth(11);

      this.speedFx = this.add.particles(0, 0, 'pTrace', {
        y: -20,
        speedY: { min: 520, max: 860 },
        lifespan: 700,
        scale: { start: 0.06, end: 0 },
        alpha: { start: 0.4, end: 0 },
        tint: 0x93c5fd,
        blendMode: 'ADD',
        emitting: false,
      }).setDepth(4);

      this.rails = this.add.graphics().setDepth(3);
      this.finishNode = null;

      this.buildBots();
      this.buildPlayer();
      this.drawRails();
      this.position = racePosition(0, this.bots.map((bot) => bot.dist));

      this.input.on('pointerdown', (pointer) => {
        if (this.phase !== 'race') return;
        this.setLane(this.lane + (pointer.x < this.scale.width / 2 ? -1 : 1));
      });
      if (this.input.keyboard) {
        this.input.keyboard.on('keydown-LEFT', () => this.setLane(this.lane - 1));
        this.input.keyboard.on('keydown-RIGHT', () => this.setLane(this.lane + 1));
        this.input.keyboard.on('keydown-A', () => this.setLane(this.lane - 1));
        this.input.keyboard.on('keydown-D', () => this.setLane(this.lane + 1));
      }

      this.scale.on('resize', this.onResize, this);
      bridge.register(this);
      bridge.emit({ type: 'ready' });
      bridge.emit({ type: 'position', pos: this.position });
    }

    onResize() {
      this.m = metrics(this.scale.width, this.scale.height);
      this.sky.setDisplaySize(this.m.width, this.m.height);
      this.starsFar.setDisplaySize(this.m.width, this.m.height);
      this.starsNear.setDisplaySize(this.m.width, this.m.height);
      for (const node of this.gateNodes.values()) node.destroy();
      for (const node of this.meteorNodes.values()) node.destroy();
      this.gateNodes.clear();
      this.meteorNodes.clear();
      if (this.finishNode) {
        this.finishNode.destroy();
        this.finishNode = null;
      }
      this.shipX = this.m.laneX(this.lane);
      this.resizePlayer();
      this.resizeBots();
      this.resizePlanets();
      this.drawRails();
    }

    worldY(worldDistance) {
      return this.m.playerY - (worldDistance - this.distance);
    }

    setLane(lane) {
      const next = Math.max(0, Math.min(RACE.lanes - 1, lane));
      if (next === this.lane) return;
      this.lane = next;
      playSfx('shuffle');
    }

    buildPlayer() {
      this.playerGlow = this.add
        .image(this.shipX, this.m.playerY, 'pLight')
        .setTint(P.player)
        .setAlpha(0.28)
        .setBlendMode('ADD')
        .setDepth(11);
      this.player = this.add.sprite(this.shipX, this.m.playerY, 'race-ship').setDepth(12);
      this.player.setTint(P.player);
      this.resizePlayer();
    }

    resizePlayer() {
      if (!this.player) return;
      const h = this.m.shipH;
      this.player.setDisplaySize(h * 0.78, h);
      if (this.playerGlow) this.playerGlow.setScale((h * 2.4) / 512);
    }

    resizePlanets() {
      if (!this.planets) return;
      const s = this.m.scale;
      this.planets[0].node.setPosition(this.m.width * this.planets[0].fx, this.planets[0].node.y);
      this.planets[1].node.setPosition(this.m.width * this.planets[1].fx, this.planets[1].node.y);
      this.planets[0].node.setDisplaySize(150 * s, 150 * s).setAlpha(0.5);
      this.planets[1].node.setDisplaySize(90 * s, 90 * s).setAlpha(0.38);
    }

    buildBots() {
      const tints = [P.botA, P.botB];
      const lanes = [0, 2];
      const skills = [0.97, 1.03];
      this.bots = [];
      for (let i = 0; i < RACE.bots; i += 1) {
        const node = this.add.sprite(this.m.laneX(lanes[i]), this.m.playerY, 'race-ship').setDepth(9);
        node.setTint(tints[i]);
        this.bots.push({ dist: -380 - i * 90, skill: skills[i], lane: lanes[i], node });
      }
      this.resizeBots();
    }

    resizeBots() {
      if (!this.bots) return;
      const h = this.m.shipH * 0.92;
      for (const bot of this.bots) bot.node.setDisplaySize(h * 0.78, h);
    }

    drawRails() {
      const { height, trackLeft, trackRight, laneW } = this.m;
      const gfx = this.rails;
      gfx.clear();
      gfx.fillStyle(P.lane, 0.1);
      gfx.fillRect(trackLeft, 0, trackRight - trackLeft, height);
      gfx.lineStyle(3, P.rail, 0.9);
      gfx.lineBetween(trackLeft, 0, trackLeft, height);
      gfx.lineBetween(trackRight, 0, trackRight, height);
      gfx.lineStyle(2, P.railDim, 0.4);
      for (let lane = 1; lane < RACE.lanes; lane += 1) {
        const x = trackLeft + laneW * lane;
        for (let y = -20; y < height; y += 34) {
          gfx.lineBetween(x, y, x, y + 16);
        }
      }
    }

    createGateNode(gate) {
      const { panelW, panelH, scale } = this.m;
      const container = this.add.container(0, 0).setDepth(10);
      for (const panel of gate.gates) {
        const x = this.m.laneX(panel.lane);
        const glow = this.add
          .image(x, 0, 'pLight')
          .setTint(P.gateGlow)
          .setAlpha(0.35)
          .setScale((panelW * 2.2) / 512)
          .setBlendMode('ADD');
        const body = this.make.graphics({ add: false });
        body.fillStyle(P.gateDark, 0.92);
        body.fillRoundedRect(x - panelW / 2, -panelH / 2 + 3, panelW, panelH, 9 * scale);
        body.fillStyle(P.gate, 0.94);
        body.fillRoundedRect(x - panelW / 2, -panelH / 2, panelW, panelH * 0.85, 9 * scale);
        body.lineStyle(Math.max(2, 2.5 * scale), P.gateGlow, 0.9);
        body.strokeRoundedRect(x - panelW / 2, -panelH / 2, panelW, panelH * 0.85, 9 * scale);
        const chars = [...panel.text].length;
        const size = Math.min(panelH * 0.5, (panelW * 0.8) / Math.max(1, chars));
        const text = this.add
          .text(x, -panelH * 0.08, panel.text, {
            fontFamily: TEXT_FONT,
            fontSize: `${Math.round(size)}px`,
            color: '#ffffff',
            fontStyle: 'bold',
          })
          .setOrigin(0.5);
        container.add([glow, body, text]);
      }
      return container;
    }

    flashGate(gate, node) {
      if (!node) return;
      const { panelW, panelH, scale } = this.m;
      for (const panel of gate.gates) {
        const x = this.m.laneX(panel.lane);
        const overlay = this.make.graphics({ add: false });
        if (panel.correct) {
          overlay.fillStyle(P.good, 0.55);
          overlay.fillRoundedRect(x - panelW / 2, -panelH / 2, panelW, panelH * 0.85, 9 * scale);
          overlay.lineStyle(Math.max(2, 3 * scale), 0xbbf7d0, 0.95);
          overlay.strokeRoundedRect(x - panelW / 2, -panelH / 2, panelW, panelH * 0.85, 9 * scale);
        } else if (panel.lane === this.lane) {
          overlay.fillStyle(P.bad, 0.6);
          overlay.fillRoundedRect(x - panelW / 2, -panelH / 2, panelW, panelH * 0.85, 9 * scale);
        } else {
          overlay.fillStyle(0x0f172a, 0.45);
          overlay.fillRoundedRect(x - panelW / 2, -panelH / 2, panelW, panelH * 0.85, 9 * scale);
        }
        node.add(overlay);
      }
    }

    createMeteorNode(meteor) {
      const size = this.m.laneW * 0.62;
      const node = this.add.image(this.m.laneX(meteor.lane), 0, 'race-meteor').setDepth(11);
      node.setDisplaySize(size, size);
      return node;
    }

    syncWorld() {
      const { height } = this.m;
      for (const gate of this.track.gates) {
        const y = this.worldY(gate.distance);
        let node = this.gateNodes.get(gate.id);
        if (!node && gate.distance - this.distance < height * 1.3 && y > -this.m.panelH) {
          node = this.createGateNode(gate);
          this.gateNodes.set(gate.id, node);
        }
        if (node) {
          node.setPosition(0, y);
          if (y > height + 140) {
            node.destroy();
            this.gateNodes.delete(gate.id);
          }
        }
        if (!gate.resolved && gate.distance <= this.distance) this.resolveGate(gate);
      }

      for (const meteor of this.track.meteors) {
        const y = this.worldY(meteor.distance);
        let node = this.meteorNodes.get(meteor.id);
        if (!node && meteor.distance - this.distance < height * 1.3 && y > -60) {
          node = this.createMeteorNode(meteor);
          this.meteorNodes.set(meteor.id, node);
        }
        if (node) {
          node.setPosition(this.m.laneX(meteor.lane), y);
          node.setRotation(node.rotation + 0.02);
          if (y > height + 90) {
            node.destroy();
            this.meteorNodes.delete(meteor.id);
          }
        }
        if (!meteor.resolved && meteor.distance <= this.distance) this.resolveMeteor(meteor);
      }

      if (!this.finishNode && this.distance > RACE.raceDistance - height * 1.2) {
        this.finishNode = this.createFinishNode();
      }
      if (this.finishNode) {
        this.finishNode.setPosition(0, this.worldY(RACE.raceDistance));
        if (this.worldY(RACE.raceDistance) > this.m.height + 120) {
          this.finishNode.destroy();
          this.finishNode = null;
        }
      }
    }

    createFinishNode() {
      const { trackLeft, trackRight } = this.m;
      const container = this.add.container(0, 0).setDepth(10);
      const gfx = this.make.graphics({ add: false });
      const cell = 14;
      for (let row = 0; row < 2; row += 1) {
        for (let x = trackLeft, i = 0; x < trackRight; x += cell, i += 1) {
          gfx.fillStyle((i + row) % 2 === 0 ? 0xffffff : 0x1e293b, 0.95);
          gfx.fillRect(x, -cell + row * cell, Math.min(cell, trackRight - x), cell);
        }
      }
      const glow = this.add
        .image((trackLeft + trackRight) / 2, 0, 'pLight')
        .setTint(0xffffff)
        .setAlpha(0.4)
        .setScale(((trackRight - trackLeft) * 1.6) / 512)
        .setBlendMode('ADD');
      container.add([glow, gfx]);
      return container;
    }

    emitStats(type, extra = {}) {
      bridge.emit({
        type,
        lives: this.lives,
        score: this.score,
        combo: this.combo,
        hits: this.hits,
        wrong: this.wrong,
        meteorHits: this.meteorHits,
        bestCombo: this.bestCombo,
        ...extra,
      });
    }

    resolveGate(gate) {
      gate.resolved = true;
      const node = this.gateNodes.get(gate.id);
      const task = this.pool.find((item) => item.id === gate.task.id);
      const correctPanel = gate.gates.find((panel) => panel.correct);
      const playerPanel = gate.gates.find((panel) => panel.lane === this.lane);
      this.flashGate(gate, node);

      if (this.lane === correctPanel.lane) {
        this.hits += 1;
        this.combo += 1;
        this.bestCombo = Math.max(this.bestCombo, this.combo);
        this.score += racePoints(this.combo);
        this.nitro = RACE.nitroSeconds;
        const x = this.m.laneX(correctPanel.lane);
        const y = this.worldY(gate.distance);
        burst(this.goodFx, x, y, 18);
        shockwave(this, this.fxLayer, x, y, P.good, { radius: 80, duration: 380 });
        floatingText(this, this.fxLayer, x, y - 30, `+${racePoints(this.combo)}`, {
          color: '#4ade80',
          size: 24,
          stroke: '#0f172a',
          strokeThickness: 4,
        });
        if (this.combo % RACE.comboStep === 0) {
          floatingText(this, this.fxLayer, x, y - 58, `×${raceMultiplier(this.combo)}`, {
            color: '#fbbf24',
            size: 20,
            stroke: '#0f172a',
            strokeThickness: 4,
          });
        }
        playSfx('collect');
        playSfx('jump');
        this.emitStats('hit', { correct: true, kind: 'gate', term: task, text: task?.zh, task });
      } else {
        this.wrong += 1;
        this.combo = 0;
        this.lives = Math.max(0, this.lives - 1);
        this.slow = RACE.slowSeconds;
        const x = this.m.laneX(this.lane);
        const y = this.worldY(gate.distance);
        burst(this.crashFx, x, y, 14);
        cameraPunch(this, 0.01, 200);
        cameraFlash(this, 239, 68, 68, 140);
        playSfx('crash');
        this.emitStats('hit', {
          correct: false,
          kind: 'gate',
          term: task,
          text: playerPanel?.text,
          task,
        });
        if (this.lives <= 0) this.dnf();
      }
    }

    resolveMeteor(meteor) {
      meteor.resolved = true;
      if (meteor.lane !== this.lane) return;
      this.meteorHits += 1;
      this.combo = 0;
      this.lives = Math.max(0, this.lives - 1);
      this.slow = RACE.slowSeconds;
      const x = this.m.laneX(meteor.lane);
      const y = this.worldY(meteor.distance);
      const boom = this.add.sprite(x, y, 'boom0').setDepth(25);
      if (this.anims.exists('explosion')) boom.play('explosion');
      boom.on('animationcomplete', () => boom.destroy());
      this.time.delayedCall(600, () => {
        if (boom.active) boom.destroy();
      });
      burst(this.crashFx, x, y, 20);
      shockwave(this, this.fxLayer, x, y, 0xff8f4d, { radius: 90, duration: 420 });
      cameraPunch(this, 0.012, 220);
      cameraFlash(this, 255, 140, 90, 140);
      playSfx('explosion');
      const node = this.meteorNodes.get(meteor.id);
      if (node) {
        node.destroy();
        this.meteorNodes.delete(meteor.id);
      }
      this.emitStats('crash', { kind: 'meteor' });
      if (this.lives <= 0) this.dnf();
    }

    finish() {
      this.phase = 'finished';
      const position = racePosition(this.distance, this.bots.map((bot) => bot.dist));
      this.position = position;
      const bonus = RACE.finishBonus[Math.min(RACE.finishBonus.length - 1, position - 1)];
      this.score += bonus;
      floatingText(this, this.fxLayer, this.m.width / 2, this.m.playerY - 80, `+${bonus}`, {
        color: '#fde68a',
        size: 28,
        stroke: '#0f172a',
        strokeThickness: 5,
      });
      burst(this.goodFx, this.shipX, this.m.playerY, 24);
      shockwave(this, this.fxLayer, this.shipX, this.m.playerY, 0xffffff, { radius: 120, duration: 480 });
      cameraFlash(this, 255, 255, 255, 160);
      playSfx('win');
      this.tweens.add({
        targets: this.player,
        y: -140,
        duration: 900,
        ease: 'Cubic.easeIn',
      });
      this.time.delayedCall(1000, () => {
        bridge.emit({
          type: 'over',
          finished: true,
          position,
          score: this.score,
          hits: this.hits,
          wrong: this.wrong,
          meteorHits: this.meteorHits,
          bestCombo: this.bestCombo,
        });
      });
    }

    dnf() {
      if (this.phase === 'over') return;
      this.phase = 'over';
      this.running = false;
      playSfx('lose');
      cameraFlash(this, 148, 163, 184, 200);
      bridge.emit({
        type: 'over',
        finished: false,
        position: this.position,
        score: this.score,
        hits: this.hits,
        wrong: this.wrong,
        meteorHits: this.meteorHits,
        bestCombo: this.bestCombo,
      });
    }

    update(time, delta) {
      if (!this.running || this.phase === 'over') return;
      const dt = Math.min(0.05, delta / 1000);
      this.nitro = Math.max(0, this.nitro - dt);
      this.slow = Math.max(0, this.slow - dt);

      const base = raceSpeed(this.distance);
      let nextGap = Infinity;
      for (const gate of this.track.gates) {
        if (gate.resolved || gate.distance <= this.distance) continue;
        nextGap = Math.min(nextGap, gate.distance - this.distance);
      }
      const dilation = approachDilation(nextGap);
      let speed = base * dilation;
      if (this.phase === 'finished') speed = base * 1.3;
      else if (this.slow > 0) speed = base * RACE.slowMultiplier * dilation;
      this.distance += speed * dt;

      const targetX = this.m.laneX(this.lane);
      this.shipX += (targetX - this.shipX) * Math.min(1, dt * 12);
      if (this.phase === 'race') {
        this.player.x = this.shipX;
        this.player.y = this.m.playerY + Math.sin(time * 0.005) * 3;
        this.playerGlow.setPosition(this.shipX, this.player.y + this.m.shipH * 0.35);
        this.playerGlow.setAlpha(this.nitro > 0 ? 0.5 : 0.28);
      }
      this.player.setRotation((targetX - this.shipX) * 0.004);
      if (this.nitro > 0 && this.phase === 'race') {
        this.flameFx.emitParticleAt(this.shipX, this.m.playerY + this.m.shipH * 0.5, 2);
        const span = this.m.trackRight - this.m.trackLeft;
        for (let i = 0; i < 2; i += 1) {
          this.speedFx.emitParticleAt(this.m.trackLeft + Math.random() * span, -10, 1);
        }
      }

      for (const planet of this.planets) {
        planet.node.y += speed * dt * planet.drift;
        if (planet.node.y > this.m.height + 160) planet.node.y = -160;
      }

      this.starsFar.tilePositionY += speed * dt * 0.25;
      this.starsNear.tilePositionY += speed * dt * 0.6;

      for (const bot of this.bots) {
        const rubber = this.nitro > 0 ? RACE.rubberNitro : RACE.rubberNormal;
        const botSpeed = Math.max(
          base * 0.5,
          Math.min(base * 1.6, base * bot.skill * dilation + (this.distance - bot.dist) * rubber),
        );
        bot.dist += botSpeed * dt;
        const y = this.worldY(bot.dist);
        bot.node.setPosition(this.m.laneX(bot.lane), y);
        bot.node.setVisible(y > -90 && y < this.m.height + 90);
      }

      if (this.phase === 'race') {
        const position = racePosition(this.distance, this.bots.map((bot) => bot.dist));
        if (position !== this.position) {
          this.position = position;
          bridge.emit({ type: 'position', pos: position });
        }
      }

      this.syncWorld();

      const nextGate = this.track.gates.find(
        (gate) => !gate.resolved && gate.distance > this.distance,
      );
      const nextTaskId = nextGate ? nextGate.id : null;
      if (nextTaskId !== this.lastTaskId) {
        this.lastTaskId = nextTaskId;
        const term = nextGate ? this.pool.find((item) => item.id === nextGate.task.id) : null;
        if (term) bridge.emit({ type: 'round', task: term });
      }

      if (this.phase === 'race' && this.distance >= RACE.raceDistance) this.finish();
    }
  };
}