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
const P = PALETTES.asteroid;

export function createAsteroidScene(Phaser, bridge) {
  return class AsteroidScene extends Phaser.Scene {
    constructor() {
      super('linguflow-asteroid');
    }

    preload() {
      loadImages(this, [
        'planet3',
        'meteorBig',
        'station',
        'starBig',
        'starMid',
        'effectPurple',
        'effectYellow',
        'exclamation',
        'boom0',
        'boom1',
        'boom2',
        'boom3',
        'boom4',
        'boom5',
        'boom6',
        'boom7',
        'boom8',
        'pLight',
        'pSpark',
        'pSmoke',
        'pFlame2',
      ]);
    }

    create() {
      ensureAnimations(this);
      this.fall = 0;
      this.resolved = false;
      this.targetText = '';
      this.bgNodes = [];
      this.width = this.scale.width;
      this.height = this.scale.height;

      ensureGradientTexture(this, 'asteroid-sky', [
        { at: 0, color: P.skyTop },
        { at: 0.55, color: P.skyMid },
        { at: 1, color: P.skyBottom },
      ]);

      this.sky = this.add.image(0, 0, 'asteroid-sky').setOrigin(0, 0).setDepth(0);
      this.meteor = this.add.container(0, 0).setDepth(15);
      this.meteorGlow = this.add
        .image(0, 0, 'pLight')
        .setTint(0xffb3d9)
        .setAlpha(0.5)
        .setBlendMode('ADD');
      this.meteorSprite = this.add.image(0, 0, 'meteorBig').setTint(P.meteor);
      this.meteorLabel = this.add
        .text(0, 0, '', {
          fontFamily: TEXT_FONT,
          fontSize: '30px',
          color: '#ffffff',
          fontStyle: 'bold',
          stroke: '#3b1f1a',
          strokeThickness: 4,
        })
        .setOrigin(0.5);
      this.meteor.add([this.meteorGlow, this.meteorSprite, this.meteorLabel]);

      this.explosion = this.add.sprite(0, 0, 'boom0').setDepth(16).setVisible(false);
      this.explosion.on('animationcomplete', () => this.explosion.setVisible(false));

      this.base = this.add.container(0, 0).setDepth(10);
      this.shield = this.add.graphics();
      this.baseShip = this.add.image(0, 0, 'station');
      this.base.add([this.shield, this.baseShip]);

      this.warning = this.add.image(0, 0, 'exclamation').setTint(0xffd166).setDepth(14).setVisible(false);

      this.trailFx = this.add.particles(0, 0, 'pFlame2', {
        speed: { min: 20, max: 70 },
        lifespan: 460,
        scale: { start: 0.09, end: 0 },
        alpha: { start: 0.8, end: 0 },
        tint: [0xffb45c, 0xff8fb3, 0xffffff],
        blendMode: 'ADD',
        emitting: false,
      }).setDepth(14);

      this.sparkFx = this.add.particles(0, 0, 'pSpark', {
        speed: { min: 90, max: 300 },
        lifespan: 600,
        scale: { start: 0.07, end: 0 },
        tint: [0x67e8f9, 0xffffff, 0xffe27a],
        blendMode: 'ADD',
        emitting: false,
      }).setDepth(21);

      this.smokeFx = this.add.particles(0, 0, 'pSmoke', {
        speed: { min: 30, max: 130 },
        lifespan: 600,
        scale: { start: 0.1, end: 0.02 },
        alpha: { start: 0.6, end: 0 },
        tint: 0xffb4a2,
        emitting: false,
      }).setDepth(21);

      this.fxLayer = this.add.container(0, 0).setDepth(22);

      this.scale.on('resize', this.layout, this);
      this.layout();
      bridge.register(this);
      bridge.emit({ type: 'ready' });
    }

    clearBackground() {
      for (const node of this.bgNodes) {
        this.tweens.killTweensOf(node);
        node.destroy();
      }
      this.bgNodes = [];
    }

    buildBackground() {
      const { width, height } = this;
      if (this.sky) this.sky.setDisplaySize(width, height);

      const planet = this.add
        .image(width * 0.18, height * 0.2, 'planet3')
        .setDisplaySize(width * 0.34, width * 0.34)
        .setAlpha(0.92)
        .setDepth(1);
      this.bgNodes.push(planet);
      this.tweens.add({ targets: planet, angle: 360, duration: 120000, repeat: -1 });

      const nebulaSpecs = [
        { key: 'effectPurple', x: 0.72, y: 0.28, size: 0.6, alpha: 0.32 },
        { key: 'effectYellow', x: 0.3, y: 0.62, size: 0.42, alpha: 0.22 },
        { key: 'effectPurple', x: 0.58, y: 0.72, size: 0.36, alpha: 0.2 },
      ];
      for (const spec of nebulaSpecs) {
        const node = this.add
          .image(width * spec.x, height * spec.y, spec.key)
          .setDisplaySize(width * spec.size, width * spec.size)
          .setAlpha(spec.alpha)
          .setBlendMode('ADD')
          .setDepth(2);
        this.bgNodes.push(node);
        this.tweens.add({
          targets: node,
          angle: 360,
          scaleX: node.scaleX * 1.15,
          scaleY: node.scaleY * 1.15,
          duration: 16000 + Math.random() * 8000,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }

      for (let i = 0; i < 26; i += 1) {
        const size = (4 + Math.random() * 12) * Math.max(0.6, width / 720);
        const star = this.add
          .image(Math.random() * width, Math.random() * height * 0.75, i % 4 === 0 ? 'starBig' : 'starMid')
          .setDisplaySize(size, size)
          .setAlpha(0.5 + Math.random() * 0.5)
          .setDepth(3);
        this.bgNodes.push(star);
        this.tweens.add({
          targets: star,
          alpha: 0.2,
          duration: 900 + Math.random() * 1800,
          yoyo: true,
          repeat: -1,
          delay: Math.random() * 1200,
        });
      }
    }

    buildBase() {
      const { width, height } = this;
      const baseY = height * 0.82;
      this.baseY = baseY;
      const shipScale = (width * 0.14) / 64;
      this.baseShip.setDisplaySize(64 * shipScale, 64 * shipScale).setTint(0xbfe9ff);
      this.base.setPosition(width / 2, baseY + 18);

      this.shield.clear();
      this.shield.lineStyle(Math.max(4, width * 0.008), P.shield, 0.85);
      this.shield.beginPath();
      this.shield.arc(0, -6, width * 0.3, Math.PI, 0, true);
      this.shield.strokePath();
      this.shield.lineStyle(Math.max(2, width * 0.004), 0xffffff, 0.4);
      this.shield.beginPath();
      this.shield.arc(0, -6, width * 0.3 - 6, Math.PI, 0, true);
      this.shield.strokePath();

      this.warning.setPosition(width / 2, baseY - width * 0.34);
      this.warning.setDisplaySize(width * 0.07, width * 0.07);
    }

    layout() {
      this.width = this.scale.width;
      this.height = this.scale.height;
      this.topY = this.height * 0.14;
      this.radius = Math.max(34, Math.min(64, Math.min(this.width, this.height) * 0.15));
      this.clearBackground();
      this.buildBackground();
      this.buildBase();

      const meteorScale = (this.radius * 2) / 64;
      this.meteorSprite.setScale(meteorScale);
      this.meteorGlow.setScale((this.radius * 4) / 512);
      this.meteorLabel.setFontSize(Math.round(this.radius * 0.72));
      this.explosion.setScale((this.radius * 3.4) / 192);
      this.applyFall();
    }

    applyFall() {
      if (!this.meteor) return;
      const y = this.topY + (this.baseY - this.topY) * this.fall;
      this.meteor.setPosition(this.width / 2, y);
      this.meteor.setAlpha(1 - this.fall * 0.15);
      this.warning.setVisible(this.fall > 0.72 && !this.resolved);
    }

    setTarget(term) {
      this.targetText = term?.zh || '';
      this.meteorLabel.setText(this.targetText || '…');
      this.resolved = false;
      this.meteor.setVisible(true);
      this.explosion.setVisible(false);
      this.fall = 0;
      this.applyFall();
    }

    setFall(progress) {
      const next = Math.max(0, Math.min(1, progress));
      if (next <= 0.01 && this.resolved) {
        this.resolved = false;
        this.meteor.setVisible(true);
        this.explosion.setVisible(false);
      }
      this.fall = next;
      this.applyFall();
      if (!this.resolved && this.fall > 0 && this.fall < 1) {
        const y = this.meteor.y + this.radius * 0.2;
        this.trailFx.emitParticleAt(
          this.meteor.x + (Math.random() - 0.5) * this.radius,
          y,
        );
        if (Math.random() < 0.35) {
          this.trailFx.emitParticleAt(
            this.meteor.x + (Math.random() - 0.5) * this.radius * 1.4,
            y + this.radius * 0.4,
          );
        }
      }
    }

    fire(correct) {
      const x = this.meteor.x;
      const y = this.meteor.y;
      this.resolved = true;
      this.warning.setVisible(false);
      this.meteor.setVisible(false);

      if (correct) {
        const beamHeight = Math.max(30, this.baseY - y + this.radius);
        const beam = this.add
          .rectangle(x, y + beamHeight / 2, Math.max(6, this.width * 0.012), beamHeight, P.laser, 0.95)
          .setDepth(19);
        const glow = this.add
          .rectangle(x, y + beamHeight / 2, Math.max(18, this.width * 0.035), beamHeight, 0x9af4ff, 0.28)
          .setDepth(19)
          .setBlendMode('ADD');
        this.tweens.add({
          targets: [beam, glow],
          alpha: 0,
          duration: 340,
          onComplete: () => {
            beam.destroy();
            glow.destroy();
          },
        });
        this.explosion.setPosition(x, y);
        this.explosion.setVisible(true);
        this.explosion.play('explosion');
        burst(this.sparkFx, x, y, 26);
        shockwave(this, this.fxLayer, x, y, 0xffe27a, { radius: this.radius * 2.4, duration: 460 });
        floatingText(this, this.fxLayer, x, y - this.radius, '+15', {
          color: '#ffe27a',
          size: 26,
          stroke: '#4a2a5e',
          strokeThickness: 5,
        });
        cameraPunch(this, 0.012, 200);
        playSfx('explosion');
      } else {
        burst(this.smokeFx, x, y, 16);
        shockwave(this, this.fxLayer, x, y, 0xff8fa3, { radius: this.radius * 1.6, duration: 360 });
        cameraFlash(this, 239, 68, 68, 160);
        playSfx('miss');
      }
    }

    update(_time, delta) {
      if (this.meteorSprite) this.meteorSprite.rotation += delta * 0.0004;
      if (this.warning.visible) {
        this.warning.setAlpha(0.5 + Math.abs(Math.sin(_time * 0.008)) * 0.5);
      }
      if (this.shield) {
        this.shield.setAlpha(0.65 + Math.abs(Math.sin(_time * 0.003)) * 0.35);
      }
    }
  };
}
