// CRT / VHS treatment drawn above a scene: scanlines, vignette, moving grain and a
// slow rolling bar. Intensity follows the EFFECTS setting (full / reduced / off).
// Textures are generated once in BootScene (makeFxTextures).
import Phaser from 'phaser';
import { W, H } from '../config/game.js';
import settings from '../systems/Settings.js';

export function makeFxTextures(scene) {
  const tex = scene.textures;
  const mk = (key, w, h, fn) => { if (tex.exists(key)) return; const c = tex.createCanvas(key, w, h); fn(c.getContext(), w, h); c.refresh(); };
  mk('fx-scan', W, H, (x) => { x.fillStyle = 'rgba(0,0,0,0.22)'; for (let i = 0; i < H; i += 3) x.fillRect(0, i, W, 1); });
  mk('fx-vig', W, H, (x) => {
    const g = x.createRadialGradient(W / 2, H / 2, H * 0.36, W / 2, H / 2, W * 0.66);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.85)');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
  });
  mk('fx-grain', 256, 256, (x, w, h) => {
    const d = x.createImageData(w, h);
    for (let i = 0; i < d.data.length; i += 4) {
      const v = Math.random() * 255;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
      d.data[i + 3] = Math.random() < 0.5 ? 0 : 34;
    }
    x.putImageData(d, 0, 0);
  });
  mk('fx-roll', 8, 64, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(200,230,220,0)'); g.addColorStop(0.5, 'rgba(200,230,220,0.07)'); g.addColorStop(1, 'rgba(200,230,220,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
  // Eye-shine: two soft glints, used for anomalies that only show in IR.
  mk('eyes', 40, 14, (x) => {
    [[11, 7], [29, 7]].forEach(([cx, cy]) => {
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, 7);
      g.addColorStop(0, 'rgba(255,255,245,1)'); g.addColorStop(0.35, 'rgba(225,240,230,0.7)'); g.addColorStop(1, 'rgba(200,220,210,0)');
      x.fillStyle = g; x.fillRect(cx - 7, cy - 7, 14, 14);
    });
  });
  // Soft-edged white disc: the IR beam brush (erased out of the darkness layer).
  mk('beam', 512, 512, (x) => {
    const g = x.createRadialGradient(256, 256, 0, 256, 256, 256);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,0.85)');
    g.addColorStop(0.8, 'rgba(255,255,255,0.3)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  });
  mk('shade-top', W, 110, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,0.8)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  mk('shade-bot', W, 170, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.88)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  mk('shade-left', W, H, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(0,0,0,0.92)'); g.addColorStop(0.5, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0.08)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
}

export default class Fx {
  constructor(scene, depth = 90) {
    this.scene = scene;
    this.scan = scene.add.image(0, 0, 'fx-scan').setOrigin(0).setDepth(depth);
    this.grain = scene.add.tileSprite(0, 0, W, H, 'fx-grain').setOrigin(0).setDepth(depth + 1).setBlendMode(Phaser.BlendModes.ADD);
    this.roll = scene.add.tileSprite(0, -120, W, 120, 'fx-roll').setOrigin(0).setDepth(depth + 1);
    this.vig = scene.add.image(0, 0, 'fx-vig').setOrigin(0).setDepth(depth + 2);
    this.rollY = Math.random() * H;
    this.apply();
    const off = settings.on(() => this.apply());
    scene.events.once('shutdown', off);
  }

  apply() {
    const k = settings.fx;
    this.scan.setAlpha(0.35 + 0.65 * k).setVisible(k > 0);
    this.grain.setAlpha(k).setVisible(k > 0);
    this.roll.setVisible(k >= 1);
  }

  update(dt, boost = 0) {
    if (!this.grain.visible) return;
    this.grain.tilePositionX = Math.random() * 256;
    this.grain.tilePositionY = Math.random() * 256;
    this.grain.setAlpha(Math.min(1, settings.fx * (0.8 + boost)));
    this.rollY = (this.rollY + dt * 38) % (H + 160);
    this.roll.y = this.rollY - 140;
  }
}
