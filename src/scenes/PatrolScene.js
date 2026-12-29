// The breaker walk. First person, down the real east-corridor photo:
//   IN    hold W to walk to the breaker at the far end (aim the torch with the mouse)
//   PANEL hold E to reset the breaker
//   OUT   walk back to the office. It follows. Hold SPACE to turn around; keeping the
//         torch on it pushes it back, but you are not walking while you look.
import Phaser from 'phaser';
import { W, H, C, LAMP, PATROL } from '../config/game.js';
import audio from '../systems/AudioManager.js';
import Fx from '../ui/Fx.js';
import { text, icon, shake } from '../ui/theme.js';

const VP = PATROL.vanish;
const BEAM = 230;

export default class Patrol extends Phaser.Scene {
  constructor() { super('Patrol'); }

  create() {
    const r = this.registry.get('patrol') || { power: 60, stage: 0 };
    this.power = r.power;
    this.stage = r.stage;
    Object.assign(this, { phase: 'in', p: 0, q: 0, light: true, hold: 0, walkT: 0, stepT: 0, bob: 0, scared: false, scareT: 0, back: false, over: false });
    this.gap = Math.max(0.22, PATROL.startGap - this.stage * 0.1);
    this.d = this.gap;
    this.cameras.main.fadeIn(500, 0, 0, 0);

    this.view = this.add.image(W / 2, H * 0.56, 'cam1').setOrigin(VP.x / 960, VP.y / 540).setTint(0x9fb0aa);
    this.far = this.add.image(0, 0, 'silhouette').setOrigin(0.5, 1).setTint(0x050707).setVisible(false);
    this.it = this.add.image(0, 0, 'patient').setOrigin(0.5, 1).setTint(0xa3aca8).setVisible(false);
    this.panel = this.add.graphics();
    this.glow = this.add.image(0, 0, 'beam').setBlendMode(Phaser.BlendModes.ADD).setTint(0xf2e6c8).setAlpha(0.12);
    this.dark = this.add.renderTexture(0, 0, W, H).setOrigin(0);
    this.brush = this.make.image({ key: 'beam', add: false });
    this.fx = new Fx(this);

    icon(this, W - 150, 26, 'battery', 2).setDepth(95);
    this.cell = text(this, W - 24, 26, '', 26, C.ink, { origin: [1, 0.5], depth: 95 });
    this.hint = text(this, W / 2, H - 46, '', 24, C.amber, { origin: 0.5, depth: 95, wrap: 820, align: 'center' });
    this.say('Hold [W] to walk.  Mouse aims the torch.  [F] torch on/off.');

    this.k = this.input.keyboard.addKeys('W,UP,E,SPACE');
    this.input.keyboard.on('keydown-F', () => {
      if (this.power <= 0) return;
      this.light = !this.light;
      audio.click(0.5);
    });
    audio.loop('amb', 'amb_drone', { vol: 0.3, fade: 1 });
    audio.loop('hiss', 'amb_hiss', { vol: 0, fade: 0.5 });
    this.events.once('shutdown', () => { audio.stopLoop('heart', 0.5); audio.stopLoop('pbreath', 0.5); });
  }

  say(s) { this.hint.setText(s); }

  walking() { return this.k.W.isDown || this.k.UP.isDown; }

  step(dt, speed) {
    this.walkT += dt;
    this.bob = Math.sin(this.walkT * 7.5) * 6;
    this.stepT -= dt;
    if (this.stepT <= 0) { this.stepT = 0.48 / speed; audio.step({ vol: 0.55 }); }
  }

  update(_, ms) {
    if (this.over) return;
    const dt = Math.min(ms, 100) / 1000, time = this.time.now / 1000;
    this.fx.update(dt);
    if (this.power <= 0) this.light = false;
    if (this.light) this.power = Math.max(0, this.power - LAMP.drain * dt);
    const ptr = this.input.activePointer;
    const px = Phaser.Math.Clamp(ptr.x, 0, W), py = Phaser.Math.Clamp(ptr.y, 0, H);

    if (this.phase === 'in') this.updateIn(dt);
    else if (this.phase === 'panel') this.updatePanel(dt);
    else if (this.phase === 'out') this.updateOut(dt, px, py, time);
    if (this.over) return;

    // ---- render ----
    const z = this.back ? 1.25 : 1 + (this.phase === 'out' ? this.q : this.p) * 1.9;
    this.view.setScale(z).setFlipX(this.phase === 'out' && !this.back);
    this.view.setPosition(W / 2 + Math.sin(this.walkT * 3.75) * 3, H * 0.56 + this.bob);
    this.view.setTint(this.flash > 0 ? 0xe8f2ee : this.phase === 'out' && !this.back ? 0x7d8c87 : 0x9fb0aa);
    this.flash = Math.max(0, (this.flash || 0) - dt);

    // The far silhouette, once, on the way in.
    this.far.setVisible(this.scareT > 0);
    if (this.scareT > 0) {
      this.scareT -= dt;
      this.far.setPosition(this.view.x, this.view.y + 34 * z).setScale((70 * z) / 419);
    }

    this.drawPanel();

    this.dark.clear().fill(0x000000, this.flash > 0 ? 0.5 : 0.94);
    if (this.light) {
      const r = this.power < LAMP.lowAt ? BEAM * 0.7 : BEAM;
      this.brush.setScale((r * 2) / 512);
      this.dark.erase(this.brush, px, py);
      this.glow.setVisible(true).setPosition(px, py).setScale((r * 1.4) / 512);
    } else this.glow.setVisible(false);
    this.cell.setText(`${Math.ceil(this.power)}%`).setColor(this.power <= LAMP.lowAt ? C.red : C.ink);
  }

  updateIn(dt) {
    if (this.walking()) {
      this.p = Math.min(1, this.p + PATROL.walk * dt);
      this.step(dt, 1);
    }
    if (!this.scared && this.p > 0.42) {
      this.scared = true; this.scareT = 1.1;
      audio.play('swell', { vol: 0.35 });
    }
    if (this.p >= 1) { this.phase = 'panel'; this.bob = 0; this.say('MAIN BREAKER.  Hold [E] to reset it.'); }
  }

  updatePanel(dt) {
    if (this.k.E.isDown) {
      this.hold += dt;
      if (Math.random() < dt * 6) audio.click(0.25);
    } else this.hold = Math.max(0, this.hold - dt * 2);
    if (this.hold >= 1.3) {
      this.phase = 'turn';
      this.flash = 0.35;
      audio.play('breaker', { vol: 0.9 });
      shake(this, 250, 0.005);
      this.say('');
      this.time.delayedCall(1600, () => {
        audio.stalk({ vol: 0.7 });
        this.say('Behind you.');
        this.time.delayedCall(1400, () => {
          this.phase = 'out';
          this.say('Walk back [W].  Hold [SPACE] to turn and keep the torch on it.');
          audio.loop('heart', 'heart', { vol: 0.4, fade: 1, channel: 'sfx' });
        });
      });
    }
  }

  updateOut(dt, px, py, time) {
    this.back = this.k.SPACE.isDown;
    const itH = Phaser.Math.Linear(700, 60, Phaser.Math.Clamp(this.d / 0.75, 0, 1));
    const itX = W / 2 + Math.sin(time * 0.9) * 14, itY = H * 0.56 + 40 + itH * 0.12;
    // Only her face and hair, hanging at head height out of the dark.
    this.it.setVisible(this.back).setPosition(itX, itY - itH * 0.42).setScale((itH * 0.55) / this.it.height);

    let lit = false;
    if (this.back && this.light) {
      const cy = itY - itH * 0.72;
      lit = Phaser.Math.Distance.Between(px, py, itX, cy) < BEAM * 0.6 + itH * 0.2;
    }
    if (lit) this.d = Math.min(this.gap + 0.25, this.d + PATROL.litPush * dt);
    else this.d -= PATROL.stalkSpeed * (1 + this.stage * 0.12) * dt;

    if (!this.back && this.walking()) {
      this.q = Math.min(1, this.q + PATROL.walk * 1.1 * dt);
      this.step(dt, 1.15);
    } else this.bob *= 0.9;

    // Its steps: closer means louder and faster.
    this.sT = (this.sT || 0) - dt;
    if (this.sT <= 0) { this.sT = 0.35 + this.d * 1.4; audio.stalk({ vol: Phaser.Math.Clamp(1 - this.d, 0.2, 1) }); }
    audio.setRate('heart', 1 + Phaser.Math.Clamp(1 - this.d / this.gap, 0, 1) * 0.8);

    if (this.d <= 0) return this.caught();
    if (this.q >= 1) return this.finish();
  }

  drawPanel() {
    const g = this.panel; g.clear();
    if (this.phase === 'out' || this.p < 0.75) return;
    // A wall-mounted 1960s breaker cabinet grows out of the far wall as you approach.
    const s = Phaser.Math.Clamp((this.p - 0.75) / 0.25, 0, 1);
    const w = 40 + 130 * s, h = 56 + 180 * s, x = this.view.x - w / 2 + 70 * s, y = this.view.y - h * 0.8;
    // Conduit running up into the ceiling, and the cabinet's shadow on the wall.
    g.fillStyle(0x161b1a, 1).fillRect(x + w * 0.22, 0, w * 0.07, y).fillRect(x + w * 0.68, 0, w * 0.05, y);
    g.fillStyle(0x000000, 0.45).fillRect(x + w * 0.06, y + h * 0.05, w, h);
    // Body: steel, lit from the upper left.
    g.fillStyle(0x222927, 1).fillRect(x, y, w, h);
    g.fillStyle(0x323b38, 1).fillRect(x, y, w, Math.max(2, h * 0.015)).fillRect(x, y, Math.max(2, w * 0.02), h);
    g.fillStyle(0x121615, 1).fillRect(x, y + h - Math.max(2, h * 0.02), w, Math.max(2, h * 0.02)).fillRect(x + w - Math.max(2, w * 0.02), y, Math.max(2, w * 0.02), h);
    // Inner tray of branch breakers.
    const tx = x + w * 0.12, ty = y + h * 0.1, tw = w * 0.76, th = h * 0.36;
    g.fillStyle(0x0e1211, 1).fillRect(tx, ty, tw, th);
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 4; c++) {
        const bx = tx + tw * (0.08 + c * 0.23), by = ty + th * (0.12 + r * 0.46);
        g.fillStyle(0x2a3230, 1).fillRect(bx, by, tw * 0.15, th * 0.34);
        g.fillStyle(0x6a7570, 1).fillRect(bx + tw * 0.04, by + th * (r === 1 && c === 2 ? 0.2 : 0.04), tw * 0.07, th * 0.1);
      }
    }
    // Enamel plate and hazard band.
    g.fillStyle(0x7d7867, 1).fillRect(x + w * 0.3, y + h * 0.5, w * 0.4, h * 0.05);
    for (let i = 0; i < 8; i++) g.fillStyle(i % 2 ? 0x141414 : 0x5e5126, 1).fillRect(x + (w / 8) * i, y + h * 0.9, w / 8, h * 0.06);
    // Main lever: down (tripped) -> up (reset) as E is held.
    const lever = Phaser.Math.Clamp(this.hold / 1.3, 0, 1);
    const up = this.phase === 'panel' ? lever : 1;
    g.fillStyle(0x0b0e0d, 1).fillRect(x + w * 0.46, y + h * 0.6, w * 0.08, h * 0.26);
    g.fillStyle(0x5a2420, 1).fillRect(x + w * 0.38, y + h * (0.76 - up * 0.14), w * 0.24, h * 0.07);
    if (this.phase === 'panel') {
      g.lineStyle(1, C.amberN, 0.9).strokeRect(x - 8, y + h + 10, w + 16, 8);
      g.fillStyle(C.amberN, 1).fillRect(x - 6, y + h + 12, (w + 12) * lever, 4);
    }
  }

  caught() {
    this.over = true;
    audio.stopLoop('heart', 0.05);
    this.scene.get('Office').die('patrol');
  }

  finish() {
    this.over = true;
    audio.play('door', { vol: 0.6 });
    audio.stopLoop('heart', 1);
    this.registry.set('patrolResult', { power: this.power });
    this.cameras.main.fadeOut(400, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.wake('Office');
      this.scene.stop();
    });
  }
}
