import Phaser from 'phaser';
import { W, H, C, NIGHTS } from '../config/game.js';
import { BRIEFING } from '../config/story.js';
import audio from '../systems/AudioManager.js';
import progress from '../systems/Progress.js';
import Fx from '../ui/Fx.js';
import SettingsPanel from '../ui/SettingsPanel.js';
import { text, menuList, goTo } from '../ui/theme.js';

const MX = 84;

export default class Menu extends Phaser.Scene {
  constructor() { super('Menu'); }

  create() {
    this._leaving = false;
    this.night = Math.min(progress.unlocked, NIGHTS.length);
    this.cameras.main.fadeIn(1200, 0, 0, 0);

    // Background: the nurses hall, drifting like a camera on a loose mount.
    this.bg = this.add.image(W / 2 + 20, H / 2, 'cam2').setDisplaySize(W * 1.08, H * 1.08).setTint(0x8a9d97);
    this.tweens.add({ targets: this.bg, x: W / 2 - 20, duration: 22000, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    // A figure stands in the far doorway, only visible in the moments the light fails.
    this.figure = this.add.image(0, 0, 'silhouette').setOrigin(0.5, 1).setTint(0x060808).setAlpha(0);
    this.dim = this.add.rectangle(0, 0, W, H, 0x000000, 0.35).setOrigin(0);
    this.add.image(0, 0, 'shade-left').setOrigin(0);
    this.fx = new Fx(this);
    this.flickerLoop();

    // Title block.
    this.add.rectangle(MX, 82, 56, 3, C.redN).setOrigin(0);
    text(this, MX - 4, 92, 'NIGHT SHIFT', 84, '#e9eee9');
    text(this, MX, 172, 'W A R D   0 9', 30, C.red, { glow: 'rgba(220,60,50,0.4)' });
    text(this, MX, 210, 'Saint Aldric Psychiatric Hospital  ·  1998  ·  midnight to six', 20, C.faint);

    const nightLabel = () => (progress.unlocked > 1 ? `START NIGHT ${this.night}   < >` : 'START SHIFT');
    this.menu = menuList(this, MX, 292, [
      { label: nightLabel(), fn: () => this.start() },
      { label: 'HOW TO PLAY', fn: () => this.showHelp(true) },
      { label: 'SETTINGS', fn: () => this.openSettings() }
    ]);
    this.offMenuKeys = this.menu.keys(this.input.keyboard);
    const pickNight = (d) => {
      if (this.menu.sel !== 0 || progress.unlocked < 2 || !this.menu.items[0].zone.input.enabled) return;
      this.night = Phaser.Math.Wrap(this.night - 1 + d, 0, Math.min(progress.unlocked, NIGHTS.length)) + 1;
      this.menu.setLabel(0, nightLabel());
      audio.click(0.4);
    };
    this.input.keyboard.on('keydown-LEFT', () => pickNight(-1));
    this.input.keyboard.on('keydown-RIGHT', () => pickNight(1));

    const done = progress.finished ? '   ·   ALL NIGHTS SURVIVED' : '';
    text(this, MX, 492, `HEADPHONES RECOMMENDED   ·   MOUSE + KEYBOARD${done}`, 18, C.faint);

    this.settings = new SettingsPanel(this, { x: 500, y: 110, onClose: () => this.menu.setEnabled(true) });
    this.buildHelp();
    this.input.keyboard.on('keydown-ESC', () => { if (this.help.visible) this.showHelp(false); });

    audio.loop('amb', 'amb_drone', { vol: 0.5, fade: 2 });
    audio.loop('hum', 'amb_hum', { vol: 0.18, fade: 2 });
    audio.stopLoop('hiss'); audio.stopLoop('heart'); audio.stopLoop('anom');
  }

  flickerLoop() {
    this.time.delayedCall(3500 + Math.random() * 5000, () => {
      if (this._leaving) return;
      const show = Math.random() < 0.45;
      // Place the figure in the hall's far doorway, wherever the drifting photo currently is.
      const sx = this.bg.displayWidth / 960, sy = this.bg.displayHeight / 540;
      const left = this.bg.x - this.bg.displayWidth / 2, top = this.bg.y - this.bg.displayHeight / 2;
      this.figure.setPosition(left + 503 * sx, top + 398 * sy).setScale((70 * sy) / 419);
      [0.85, 0.35, 0.75, 0.3, 0.92, 0.35].forEach((a, i) => this.time.delayedCall(i * 70, () => {
        this.dim.setAlpha(a);
        this.figure.setAlpha(show && a > 0.7 ? 0.9 : 0);
      }));
      this.flickerLoop();
    });
  }

  buildHelp() {
    const x = 470, y = 56, w = 440, h = 428;
    const parts = [];
    const g = this.add.graphics();
    g.fillStyle(C.panel, 0.96).fillRect(x, y, w, h).lineStyle(1, C.line, 1).strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    g.fillStyle(C.redN, 1).fillRect(x, y, 3, h);
    parts.push(g, text(this, x + 22, y + 16, 'NIGHT OPERATIONS', 30, C.ink));
    let yy = y + 62;
    for (const [k, v] of BRIEFING) {
      parts.push(text(this, x + 22, yy, k, 20, C.amber));
      const t = text(this, x + 22, yy + 20, v, 18, C.dim, { wrap: w - 44 });
      parts.push(t);
      yy += 26 + t.height;
    }
    // CC-BY 3.0 attribution for the jumpscare recording (see AUDIO_SOURCES.md).
    parts.push(text(this, x + 22, y + h + 8, 'Scream & door slam: "25 spooky sound effects" by bart, opengameart.org (CC-BY 3.0)', 14, C.faint));
    parts.push(text(this, x + 22, y + h - 30, '1-4 cameras   ·   ESC pause   ·   click or ESC to close', 17, C.faint));
    const zone = this.add.zone(0, 0, W, H).setOrigin(0).setInteractive();
    zone.on('pointerdown', () => this.showHelp(false));
    parts.push(zone);
    this.help = this.add.container(0, 0, parts).setDepth(50).setVisible(false);
    zone.input.enabled = false;
    this.helpZone = zone;
  }

  showHelp(v) {
    this.help.setVisible(v);
    this.helpZone.input.enabled = v;
    this.menu.setEnabled(!v);
  }

  openSettings() { this.menu.setEnabled(false); this.settings.open(); }

  start() {
    if (this._leaving) return;
    audio.play('door', { vol: 0.6 });
    audio.stopLoop('amb', 1); audio.stopLoop('hum', 1);
    this.menu.setEnabled(false);
    goTo(this, 'Office', { night: this.night }, 1100);
  }

  update(_, ms) { this.fx.update(ms / 1000); }
}
