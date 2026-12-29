// Settings card shared by the title menu and the pause screen.
// Keyboard: UP/DOWN select, LEFT/RIGHT adjust, ENTER toggle, ESC back. Mouse works too.
import Phaser from 'phaser';
import { C } from '../config/game.js';
import settings, { EFFECT_LEVELS } from '../systems/Settings.js';
import audio from '../systems/AudioManager.js';
import { text } from './theme.js';

const ROW = 40, PADX = 24, SLIDER_W = 150;

export default class SettingsPanel {
  constructor(scene, { x, y, w = 420, depth = 60, onClose } = {}) {
    this.scene = scene; this.x = x; this.y = y; this.w = w; this.depth = depth; this.onClose = onClose;
    this.isOpen = false; this.sel = 0; this.drag = null;
    this.rows = [
      { label: 'MASTER VOLUME', type: 'slider', key: 'master' },
      { label: 'EFFECTS VOLUME', type: 'slider', key: 'sfx' },
      { label: 'AMBIENCE', type: 'slider', key: 'ambience' },
      { label: 'SCREEN SHAKE', type: 'toggle', key: 'shake' },
      { label: 'CRT EFFECTS', type: 'cycle', key: 'effects', values: EFFECT_LEVELS },
      { label: 'FULLSCREEN', type: 'fullscreen' },
      { label: 'BACK', type: 'back' }
    ];
    this.h = 70 + this.rows.length * ROW;
    this.objs = [];
    const add = (o) => { o.setDepth(depth + 1).setVisible(false); this.objs.push(o); return o; };
    this.g = add(scene.add.graphics()).setDepth(depth);
    add(text(scene, x + PADX, y + 18, 'SETTINGS', 30, C.ink));
    this.labels = this.rows.map((r, i) => add(text(scene, x + PADX, this.rowY(i), r.label, 22, C.dim, { origin: [0, 0.5] })));
    this.values = this.rows.map((r, i) => add(text(scene, x + w - PADX, this.rowY(i), '', 22, C.ink, { origin: [1, 0.5] })));
    this.zones = this.rows.map((r, i) => {
      const z = add(scene.add.zone(x + 8, this.rowY(i) - ROW / 2, w - 16, ROW).setOrigin(0).setInteractive({ useHandCursor: true }));
      z.on('pointerover', () => { if (this.isOpen) { this.sel = i; this.draw(); } });
      z.on('pointerdown', (p) => {
        if (!this.isOpen) return;
        if (r.type === 'slider') { this.drag = r; this.setSlider(r, p.x); } else this.activate(r, 1);
      });
      return z;
    });
    this.onMove = (p) => { if (this.drag && p.isDown) this.setSlider(this.drag, p.x); };
    this.onUp = () => { this.drag = null; };
    scene.input.on('pointermove', this.onMove);
    scene.input.on('pointerup', this.onUp);
    this.keyHandler = (e) => this.key(e);
    this.fsHandler = () => this.draw();
    scene.scale.on('enterfullscreen', this.fsHandler);
    scene.scale.on('leavefullscreen', this.fsHandler);
    scene.events.once('shutdown', () => this.destroy());
  }

  rowY(i) { return this.y + 78 + i * ROW; }
  sliderX() { return this.x + this.w - PADX - SLIDER_W - 54; }

  open() {
    this.isOpen = true; this.sel = 0;
    this.objs.forEach((o) => o.setVisible(true));
    this.scene.input.keyboard.on('keydown', this.keyHandler);
    this.draw();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.objs.forEach((o) => o.setVisible(false));
    this.scene.input.keyboard.off('keydown', this.keyHandler);
    if (this.onClose) this.onClose();
  }

  key(e) {
    const r = this.rows[this.sel];
    switch (e.code) {
      case 'ArrowUp': case 'KeyW': this.sel = (this.sel + this.rows.length - 1) % this.rows.length; audio.click(0.2); break;
      case 'ArrowDown': case 'KeyS': this.sel = (this.sel + 1) % this.rows.length; audio.click(0.2); break;
      case 'ArrowLeft': case 'KeyA': this.activate(r, -1); break;
      case 'ArrowRight': case 'KeyD': this.activate(r, 1); break;
      case 'Enter': case 'Space': this.activate(r, 1); break;
      case 'Escape': this.close(); return;
      default: return;
    }
    this.draw();
  }

  activate(r, dir) {
    if (r.type === 'slider') {
      settings.set(r.key, Phaser.Math.Clamp(Math.round((settings.get(r.key) + dir * 0.1) * 10) / 10, 0, 1));
      audio.click(0.5);
    } else if (r.type === 'toggle') settings.set(r.key, !settings.get(r.key));
    else if (r.type === 'cycle') {
      const i = r.values.indexOf(settings.get(r.key));
      settings.set(r.key, r.values[(i + (dir < 0 ? r.values.length - 1 : 1)) % r.values.length]);
    } else if (r.type === 'fullscreen') this.scene.scale.toggleFullscreen();
    else if (r.type === 'back') { audio.click(0.5); this.close(); return; }
    if (r.type !== 'slider') audio.click(0.5);
    this.draw();
  }

  setSlider(r, px) {
    settings.set(r.key, Phaser.Math.Clamp((px - this.sliderX()) / SLIDER_W, 0, 1));
    this.draw();
  }

  draw() {
    const g = this.g; g.clear();
    if (!this.isOpen) return;
    const { x, y, w, h } = this;
    g.fillStyle(0x000000, 0.6).fillRect(0, 0, this.scene.scale.width, this.scene.scale.height);
    g.fillStyle(C.panel, 0.97).fillRect(x, y, w, h);
    g.lineStyle(1, C.line, 1).strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    g.fillStyle(C.redN, 1).fillRect(x, y, 3, h);
    this.rows.forEach((r, i) => {
      const on = i === this.sel, yy = this.rowY(i);
      if (on) g.fillStyle(C.line, 0.28).fillRect(x + 8, yy - ROW / 2 + 3, w - 16, ROW - 6);
      this.labels[i].setColor(on ? '#f2f6f3' : C.dim);
      let v = '';
      if (r.type === 'slider') {
        const val = settings.get(r.key), sx = this.sliderX();
        g.fillStyle(0x1b2724, 1).fillRect(sx, yy - 3, SLIDER_W, 6);
        g.fillStyle(C.greenN, 1).fillRect(sx, yy - 3, SLIDER_W * val, 6);
        g.fillStyle(0xe9eee9, 1).fillRect(sx + SLIDER_W * val - 3, yy - 9, 6, 18);
        v = `${Math.round(val * 100)}%`;
      } else if (r.type === 'toggle') v = settings.get(r.key) ? 'ON' : 'OFF';
      else if (r.type === 'cycle') v = `< ${String(settings.get(r.key)).toUpperCase()} >`;
      else if (r.type === 'fullscreen') v = this.scene.scale.isFullscreen ? 'ON' : 'OFF';
      this.values[i].setText(v);
    });
  }

  destroy() {
    if (this.dead) return;
    this.dead = true;
    this.scene.input.off('pointermove', this.onMove);
    this.scene.input.off('pointerup', this.onUp);
    this.scene.input.keyboard?.off('keydown', this.keyHandler);
    this.scene.scale.off('enterfullscreen', this.fsHandler);
    this.scene.scale.off('leavefullscreen', this.fsHandler);
  }
}
