// IR cell calibration: a needle sweeps a bar; press SPACE (or click) while it is
// inside the band. Three attempts; the gain depends on how many land.
import { W, C, LAMP } from '../config/game.js';
import { text } from '../ui/theme.js';
import audio from '../systems/AudioManager.js';

const R = LAMP.recharge, BX = W / 2 - R.bar / 2, BY = 404;

export default class Recharge {
  constructor(scene, onDone) {
    this.scene = scene; this.onDone = onDone;
    this.g = scene.add.graphics().setDepth(30);
    this.label = text(scene, W / 2, BY - 20, '', 22, C.amber, { origin: 0.5, depth: 31 });
    this.active = false;
  }

  start() {
    this.active = true;
    this.x = 0; this.dir = 1; this.attempt = 0; this.hits = 0; this.results = [];
    this.newZone();
    audio.play('click', { vol: 0.6, rate: 0.7 });
  }

  newZone() { this.zone = 24 + Math.random() * (R.bar - R.zone - 48); this.speed = R.speed * (1 + this.attempt * 0.18); }

  hit() {
    if (!this.active) return;
    this.attempt += 1;
    const inside = this.x + 3 >= this.zone && this.x + 3 <= this.zone + R.zone;
    if (inside) { this.hits += 1; audio.play('stamp', { vol: 0.35, rate: 1.6 }); } else audio.play('buzz', { vol: 0.3 });
    this.results.push(inside);
    this.flash = { t: 0.25, ok: inside };
    if (this.attempt >= 3) {
      this.active = false;
      this.onDone(R.gains[this.hits], this.hits);
      this.g.clear(); this.label.setText('');
      return;
    }
    this.newZone();
  }

  cancel() { this.active = false; this.g.clear(); this.label.setText(''); }

  update(dt) {
    if (!this.active) return;
    this.x += this.dir * this.speed * dt;
    if (this.x >= R.bar - 6) { this.x = R.bar - 6; this.dir = -1; }
    if (this.x <= 0) { this.x = 0; this.dir = 1; }
    const g = this.g; g.clear();
    g.fillStyle(C.panel, 0.9).fillRect(BX - 20, BY - 40, R.bar + 40, 70);
    g.lineStyle(1, C.line, 1).strokeRect(BX - 19.5, BY - 39.5, R.bar + 39, 69);
    g.fillStyle(0x16221f, 1).fillRect(BX, BY, R.bar, 14);
    g.fillStyle(C.greenN, 0.85).fillRect(BX + this.zone, BY, R.zone, 14);
    if (this.flash && this.flash.t > 0) {
      this.flash.t -= dt;
      g.fillStyle(this.flash.ok ? C.greenN : C.redN, this.flash.t * 2).fillRect(BX, BY, R.bar, 14);
    }
    g.fillStyle(0xf0f5f2, 1).fillRect(BX + this.x, BY - 4, 6, 22);
    for (let i = 0; i < 3; i++) g.fillStyle(i < this.attempt ? (this.results[i] ? C.greenN : C.redN) : 0x2a3633, 1).fillRect(BX + R.bar - 42 + i * 14, BY + 20, 10, 4);
    this.label.setText(`CALIBRATING CELL  ·  SPACE IN THE BAND  ·  ${this.attempt}/3`);
  }
}
