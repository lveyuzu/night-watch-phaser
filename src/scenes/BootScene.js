import Phaser from 'phaser';
import { W, H, C, ICONS } from '../config/game.js';
import LAYERS from '../config/anomaly-layers.json';
import audio, { SOUNDS } from '../systems/AudioManager.js';
import { makeFxTextures } from '../ui/Fx.js';

export default class Boot extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() {
    const bar = this.add.graphics();
    const label = this.add.text(W / 2, H / 2 - 24, 'INITIALISING CAMERA NETWORK', {
      fontFamily: '"VT323", monospace', fontSize: '24px', color: C.dim
    }).setOrigin(0.5);
    this.load.on('progress', (v) => {
      bar.clear();
      bar.lineStyle(1, C.line, 1).strokeRect(W / 2 - 160, H / 2 + 4, 320, 10);
      bar.fillStyle(C.greenN, 1).fillRect(W / 2 - 158, H / 2 + 6, 316 * v, 6);
    });
    this.load.on('loaderror', (file) => {
      label.setText(`MISSING ASSET: ${file.key}`).setColor(C.red);
      console.warn(`[WARD 09] Missing ${file.src}`);
    });

    for (let i = 0; i < 4; i++) this.load.image(`cam${i}`, `assets/cams/cam${i}.jpg`);
    this.load.image('patient', 'assets/entity/patient.png');
    this.load.image('resident', 'assets/entity/resident.png');
    this.load.image('silhouette', 'assets/cams/silhouette.png');
    this.load.image('jumpscare', 'assets/cams/jumpscare.png');
    this.load.image('knocker', 'assets/cams/knockingcamera.png');
    this.load.spritesheet('osd', 'assets/ui/osd-icons.png', { frameWidth: 16, frameHeight: 16 });

    for (const layers of Object.values(LAYERS)) {
      for (const l of layers) this.load.image(l.key, `assets/anomalies/${l.key}.png`);
    }
    for (const key of SOUNDS) this.load.audio(key, `assets/audio/${key}.ogg`);
  }

  create() {
    // Name the icon frames so code can say icon(scene, x, y, 'lamp').
    const tex = this.textures.get('osd');
    ICONS.forEach((name, i) => tex.add(name, 0, i * 16, 0, 16, 16));
    makeFxTextures(this);
    this.makeScrawl('scrawl-me', 'IT IS ME');
    this.makeScrawl('scrawl-in', 'LET ME IN');
    audio.attach(this.game);
    this.scene.start('Menu');
  }

  /** Smeared handwriting for wall-writing anomalies: jittered letters with drips. */
  makeScrawl(key, str) {
    if (this.textures.exists(key)) return;
    const w = 40 + str.length * 46, h = 120;
    const c = this.textures.createCanvas(key, w, h), x = c.getContext();
    let seed = str.length * 977;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    x.textBaseline = 'middle';
    let px = 20;
    for (const ch of str) {
      const size = 50 + rnd() * 14;
      x.save();
      x.translate(px, 46 + (rnd() - 0.5) * 10);
      x.rotate((rnd() - 0.5) * 0.25);
      x.font = `${size}px "Special Elite", monospace`;
      // Two offset passes read as paint dragged by a finger.
      x.fillStyle = 'rgba(22,18,16,0.55)';
      x.fillText(ch, 2, 2);
      x.fillStyle = 'rgba(14,11,10,0.9)';
      x.fillText(ch, 0, 0);
      x.restore();
      if (ch !== ' ' && rnd() < 0.55) {
        const dx = px + 8 + rnd() * 20, len = 12 + rnd() * 50;
        x.fillStyle = 'rgba(14,11,10,0.8)';
        x.fillRect(dx, 58, 2 + rnd() * 2, len);
        x.beginPath(); x.arc(dx + 1.5, 58 + len, 2.5, 0, Math.PI * 2); x.fill();
      }
      px += ch === ' ' ? 26 : 34 + rnd() * 10;
    }
    c.refresh();
  }
}
