const TEXT_FONT = '"Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif';

function makeDotTexture(scene) {
  if (scene.textures.exists('lf-dot')) return;
  const graphics = scene.make.graphics({ add: false });
  graphics.fillStyle(0xffffff, 1);
  graphics.fillCircle(5, 5, 5);
  graphics.generateTexture('lf-dot', 10, 10);
  graphics.destroy();
}

export function createAsteroidScene(Phaser, bridge) {
  return class AsteroidScene extends Phaser.Scene {
    constructor() {
      super('linguflow-asteroid');
    }

    create() {
      makeDotTexture(this);
      this.fall = 0;
      this.targetText = '';

      this.bg = this.add.graphics();
      this.meteor = this.add.container(0, 0);
      this.meteorGraphics = this.make.graphics({ add: false });
      this.meteorLabel = this.add
        .text(0, 0, '', {
          fontFamily: TEXT_FONT,
          fontSize: '30px',
          color: '#ffffff',
          fontStyle: 'bold',
        })
        .setOrigin(0.5);
      this.meteor.add([this.meteorGraphics, this.meteorLabel]);

      this.laserFx = this.add.particles(0, 0, 'lf-dot', {
        speed: { min: 80, max: 260 },
        lifespan: 520,
        scale: { start: 0.9, end: 0 },
        tint: 0x22d3ee,
        blendMode: 'ADD',
        emitting: false,
      });
      this.missFx = this.add.particles(0, 0, 'lf-dot', {
        speed: { min: 60, max: 200 },
        lifespan: 460,
        scale: { start: 0.8, end: 0 },
        tint: 0xf87171,
        blendMode: 'ADD',
        emitting: false,
      });

      this.stars = Array.from({ length: 40 }, (_, index) => ({
        x: (index * 131) % 1000,
        y: (index * 67) % 1000,
        radius: index % 5 === 0 ? 2 : 1.2,
        alpha: 0.3 + ((index * 9) % 6) / 10,
        twinkle: 0.4 + (index % 7) * 0.2,
      }));

      this.scale.on('resize', this.layout, this);
      this.layout();
      bridge.register(this);
    }

    layout() {
      this.width = this.scale.width || 320;
      this.height = this.scale.height || 320;
      this.topY = this.height * 0.16;
      this.baseY = this.height * 0.7;
      this.radius = Math.max(34, Math.min(62, Math.min(this.width, this.height) * 0.17));
      this.drawMeteor();
      this.applyFall();
    }

    drawMeteor() {
      const r = this.radius;
      const g = this.meteorGraphics;
      g.clear();
      g.fillStyle(0x4c1d95, 1);
      g.fillCircle(0, 0, r);
      g.lineStyle(Math.max(2, r * 0.06), 0xa78bfa, 0.9);
      g.strokeCircle(0, 0, r);
      g.fillStyle(0x7c3aed, 1);
      g.fillCircle(-r * 0.28, -r * 0.25, r * 0.18);
      g.fillCircle(r * 0.3, r * 0.22, r * 0.14);
      g.fillCircle(r * 0.02, -r * 0.5, r * 0.1);
      g.fillStyle(0x6d28d9, 1);
      g.fillCircle(-r * 0.4, r * 0.3, r * 0.12);
      this.meteorLabel.setFontSize(Math.round(r * 0.7));
    }

    applyFall() {
      const y = this.topY + (this.baseY - this.topY) * this.fall;
      this.meteor.setPosition(this.width / 2, y);
      this.meteor.setAlpha(1 - this.fall * 0.2);
    }

    setTarget(term) {
      this.targetText = term?.zh || '';
      this.meteorLabel.setText(this.targetText || '…');
    }

    setFall(progress) {
      this.fall = Math.max(0, Math.min(1, progress));
      this.applyFall();
    }

    fire(correct) {
      const x = this.width / 2;
      const y = this.topY + (this.baseY - this.topY) * this.fall;
      if (correct) {
        const beamHeight = Math.max(24, this.baseY - y + this.radius);
        const beam = this.add.rectangle(x, y + beamHeight / 2, 8, beamHeight, 0x22d3ee, 0.95);
        const glow = this.add.rectangle(x, y + beamHeight / 2, 22, beamHeight, 0x67e8f9, 0.25);
        this.tweens.add({
          targets: [beam, glow],
          alpha: 0,
          duration: 320,
          onComplete: () => {
            beam.destroy();
            glow.destroy();
          },
        });
        this.laserFx.explode(18, x, y);
        this.cameras.main.shake(120, 0.006);
      } else {
        this.missFx.explode(16, x, y);
        this.cameras.main.flash(160, 239, 68, 68);
      }
    }

    update(time) {
      const g = this.bg;
      if (!g) return;
      g.clear();
      g.fillStyle(0x0b1020, 1);
      g.fillRect(0, 0, this.width, this.height);
      g.fillStyle(0x1e1b4b, 1);
      g.fillRect(0, this.height * 0.4, this.width, this.height * 0.6);

      for (const star of this.stars) {
        const x = (star.x % this.width) || 1;
        const y = (star.y % this.height) || 1;
        const alpha = star.alpha * (0.6 + 0.4 * Math.abs(Math.sin(time * 0.001 * star.twinkle + star.x)));
        g.fillStyle(0xffffff, alpha);
        g.fillCircle(x, y, Math.max(1, star.radius));
      }

      g.fillStyle(0x4338ca, 0.5);
      g.fillRect(0, this.baseY, this.width, Math.max(3, this.height * 0.012));
      g.fillStyle(0x6366f1, 0.12);
      g.fillRect(0, this.baseY, this.width, this.height - this.baseY);
    }
  };
}
