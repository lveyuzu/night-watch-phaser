// Draws the active camera: room photo, anomaly overlays, figures, IR-only eye-shine,
// the Patient, the darkness the IR lamp cuts through, and analogue interference.
// Presentation only: it reads state passed into update() and never changes it.
import Phaser from 'phaser';
import { W, H, LAMP, PATIENT_STAGES, C } from '../config/game.js';
import LAYERS from '../config/anomaly-layers.json';
import { text } from '../ui/theme.js';

const SIL_H = 419, RESIDENT_H = 667;
const ROOM_TINT = 0xb6c7c1;

export default class CameraFeed {
  constructor(scene) {
    this.scene = scene;
    this.view = scene.add.image(0, 0, 'cam0').setOrigin(0).setTint(ROOM_TINT).setDepth(1);
    this.layers = [0, 1].map(() => scene.add.image(0, 0, 'cam0').setOrigin(0).setDepth(2).setVisible(false).setTint(ROOM_TINT));
    this.figure = scene.add.image(0, 0, 'silhouette').setOrigin(0.5, 1).setDepth(3).setVisible(false);
    this.sprites = [0, 1].map(() => scene.add.image(0, 0, 'silhouette').setDepth(3.1).setVisible(false));
    this.patient = scene.add.image(0, 0, 'resident').setOrigin(0.5, 1).setDepth(3.2).setVisible(false);
    this.glimpse = scene.add.image(W / 2, H + 60, 'resident').setOrigin(0.5, 1).setDepth(3.4).setVisible(false).setTint(0x9aa49f);
    this.irGlow = scene.add.image(0, 0, 'beam').setDepth(4).setBlendMode(Phaser.BlendModes.ADD).setTint(0x9fd8c0).setVisible(false);
    this.dark = scene.add.renderTexture(0, 0, W, H).setOrigin(0).setDepth(5);
    this.brush = scene.make.image({ key: 'beam', add: false });
    this.eyes = scene.add.image(0, 0, 'eyes').setDepth(6).setAlpha(0);
    this.noise = scene.add.graphics().setDepth(7);
    this.lost = text(scene, W / 2, H / 2 - 10, 'NO SIGNAL', 44, C.ink, { origin: 0.5, depth: 7.5 }).setVisible(false);
    this.lostSub = text(scene, W / 2, H / 2 + 26, '', 20, C.dim, { origin: 0.5, depth: 7.5 }).setVisible(false);
    this.cam = -1;
    this.glimpseT = 0;
    this.blink = 0;
  }

  showGlimpse(stageTint = 0x9aa49f) {
    this.glimpseT = 0.26;
    this.glimpse.setTint(stageTint).setScale(0.6, 0.75).setAlpha(0.8).setX(W * (0.35 + Math.random() * 0.3));
  }

  drawSprites(a, s) {
    const list = a?.sprites || [];
    this.sprites.forEach((im, i) => {
      const sp = list[i];
      im.setVisible(Boolean(sp));
      if (!sp) return;
      im.setTexture(sp.key, sp.frame);
      const [ox, oy] = sp.origin || [0.5, 1];
      im.setOrigin(ox, oy).setAngle(sp.angle || 0).setFlip(Boolean(sp.flipX), Boolean(sp.flipY));
      if (sp.crop) im.setCrop(...sp.crop); else im.setCrop();
      im.setScale(sp.h / im.height).setPosition(sp.x + this.view.x, sp.y);
      if (sp.tint !== undefined) im.setTint(sp.tint); else im.clearTint();
      im.setBlendMode(sp.blend === 'add' ? Phaser.BlendModes.ADD : sp.blend === 'multiply' ? Phaser.BlendModes.MULTIPLY : Phaser.BlendModes.NORMAL);
      let alpha = sp.alpha ?? 1;
      if (sp.ir) {
        // Only exists inside the IR beam.
        const d = s.lit ? Phaser.Math.Distance.Between(s.px, s.py, sp.x, sp.y - sp.h / 2) : Infinity;
        alpha *= Phaser.Math.Clamp((s.beamR * 0.8 - d) / (s.beamR * 0.4), 0, 1);
      }
      if (sp.blend === 'add') alpha *= 0.85 + Math.sin(s.time * 3) * 0.15;
      im.setAlpha(alpha);
    });
  }

  /**
   * s: { cam, anomaly, stage, lit, px, py, beamR, staticT, lost, lostText, time, dt, flicker }
   */
  update(s) {
    const { dt, time } = s;
    if (s.cam !== this.cam) { this.cam = s.cam; this.view.setTexture(`cam${s.cam}`); }
    this.view.x = s.staticT > 0 ? Math.round((Math.random() - 0.5) * 8) : 0;

    // ---- anomaly overlays ----
    const a = s.anomaly, ls = a ? LAYERS[a.layers || a.id] || [] : [];
    // Flickering lights stutter between the lit room and the dead-lamp overlay.
    let flick = 1;
    if (a?.flicker) {
      this.flickT = (this.flickT || 0) - dt;
      if (this.flickT <= 0) { this.flickOn = !this.flickOn; this.flickT = this.flickOn ? 0.04 + Math.random() * 0.5 : 0.03 + Math.random() * 0.12; }
      flick = this.flickOn ? 1 : 0;
    }
    this.layers.forEach((im, i) => {
      const l = ls[i];
      im.setVisible(Boolean(l) && flick > 0);
      if (l) im.setTexture(l.key).setPosition(l.x + this.view.x, l.y);
    });
    this.drawSprites(a, s);
    // Silhouette figures: near-black, breathing slightly. They do not move while watched.
    const f = a?.approach ? a.approach[a.step || 0] : a?.figure;
    this.figure.setVisible(Boolean(f));
    if (f) {
      const sc = f.h / SIL_H;
      this.figure.setPosition(f.x + this.view.x, f.y).setScale(sc, sc * (1 + Math.sin(time * 1.7) * 0.006)).setTint(0x0a0d0c).setAlpha(0.93);
    }

    // ---- the Patient ----
    const p = PATIENT_STAGES[s.stage];
    const showP = Boolean(p && p.cam === s.cam);
    this.patient.setVisible(showP);
    if (showP) {
      const sc = (p.h / RESIDENT_H) * (1 + Math.sin(time * 2.1) * 0.01);
      this.patient.setPosition(p.x + this.view.x, p.y).setScale(sc * 0.8, sc).setTint(p.tint).setAlpha(p.alpha);
    }
    this.glimpseT = Math.max(0, this.glimpseT - dt);
    this.glimpse.setVisible(this.glimpseT > 0);

    // ---- darkness + IR beam ----
    const ambient = Math.min(0.97, LAMP.ambientDark + (s.flicker || 0));
    this.dark.clear().fill(0x000000, ambient);
    if (s.lit) {
      this.brush.setScale((s.beamR * 2) / 512);
      this.dark.erase(this.brush, s.px, s.py);
      this.irGlow.setVisible(true).setPosition(s.px, s.py).setScale((s.beamR * 1.6) / 512).setAlpha(0.13 + Math.random() * 0.02);
    } else this.irGlow.setVisible(false);

    // Eye-shine only exists inside the beam, and blinks now and then.
    const e = a?.eyes;
    let eyeA = 0;
    if (e && s.lit) {
      const d = Phaser.Math.Distance.Between(s.px, s.py, e.x, e.y);
      eyeA = Phaser.Math.Clamp((s.beamR * 0.75 - d) / (s.beamR * 0.4), 0, 1);
      this.blink -= dt;
      if (this.blink < -0.14) this.blink = 2 + Math.random() * 4;
      if (this.blink < 0) eyeA = 0;
    }
    this.eyes.setPosition((e?.x || 0) + this.view.x, e?.y || 0).setAlpha(eyeA * 0.85).setScale(0.55);

    // ---- interference ----
    const g = this.noise; g.clear();
    const lost = s.lost;
    this.lost.setVisible(lost); this.lostSub.setVisible(lost);
    if (lost) {
      g.fillStyle(0x050808, 1).fillRect(0, 0, W, H);
      for (let i = 0; i < 90; i++) g.fillStyle(0xcbd7d3, Math.random() * 0.16).fillRect(Math.random() * W, Math.random() * H, 30 + Math.random() * 140, 1 + (Math.random() < 0.2 ? 1 : 0));
      this.lost.setAlpha(0.6 + Math.sin(time * 3) * 0.3);
      this.lostSub.setText(s.lostText || '');
    } else if (s.staticT > 0) {
      for (let i = 0; i < 46; i++) g.fillStyle(0xcbd7d3, Math.random() * 0.24).fillRect(Math.random() * W, Math.random() * H, 20 + Math.random() * 120, 1);
      g.fillStyle(0xdfe8e4, 0.05 * Math.random()).fillRect(0, 0, W, H);
    }
  }
}
