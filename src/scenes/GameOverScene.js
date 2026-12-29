// Endings. Death: a beat of silence, one jumpscare matched to the cause, a hard cut,
// then the typed incident report that the facility quietly amends.
// Survival: 6:00 AM, the night's results, and the next piece of the story.
import Phaser from 'phaser';
import { W, H, C, PAPER_FONT, NIGHTS } from '../config/game.js';
import { NIGHT_END } from '../config/story.js';
import audio from '../systems/AudioManager.js';
import Fx from '../ui/Fx.js';
import { text, menuList, shake, goTo } from '../ui/theme.js';

export default class Over extends Phaser.Scene {
  constructor() { super('Over'); }

  create(data) {
    this._leaving = false;
    this.fx = null;
    if (data.win) this.winScreen(data); else this.deathScreen(data);
  }

  // ---------------- death ----------------

  deathScreen(data) {
    this.add.rectangle(0, 0, W, H, 0x000000).setOrigin(0);

    // 1. Silence. The cut to nothing is half the scare.
    const style = data.cause === 'knock' ? 'knocker' : data.cause === 'voice' ? 'smile' : 'rush';
    const silence = style === 'smile' ? 400 : 650;
    this.time.delayedCall(silence, () => this.scare(style, () => this.cut(data)));
  }

  scare(style, done) {
    let img;
    if (style === 'smile') {
      // The low-res grin surfaces out of the dark, slowly, then lunges.
      img = this.add.image(W / 2, H / 2, 'jumpscare').setDisplaySize(H * 0.75 * 1.6, H * 1.6).setAlpha(0).setTint(0x9aa7a2);
      audio.play('breath', { vol: 0.6, rate: 0.85 });
      this.tweens.add({ targets: img, alpha: 0.55, duration: 1400, ease: 'Sine.in' });
      this.time.delayedCall(1500, () => {
        audio.play('stinger', { vol: 1 });
        img.setAlpha(1).clearTint();
        this.tweens.add({ targets: img, scaleX: img.scaleX * 1.35, scaleY: img.scaleY * 1.35, duration: 260, ease: 'Expo.out' });
        shake(this, 500, 0.02);
      });
      this.time.delayedCall(2350, () => { img.destroy(); done(); });
      return;
    }
    const key = style === 'knocker' ? ['knocker', undefined] : ['patient', undefined];
    img = this.add.image(W / 2, H / 2 + 20, key[0], key[1]).setTint(0xb9c4bf);
    // The knocker photo fills the frame; the Patient's face stops at about screen height,
    // so the cut-out never blows up into mush.
    const cover = style === 'knocker' ? Math.max(W / img.width, H / img.height) * 1.25 : (H * 1.3) / img.height;
    img.setScale(cover * 0.45);
    audio.play('stinger', { vol: 1 });
    shake(this, 700, 0.025);
    this.cameras.main.flash(90, 220, 230, 225);
    this.tweens.add({ targets: img, scale: cover, y: style === 'knocker' ? H / 2 : H / 2 + 60, duration: 420, ease: 'Expo.out' });
    // A couple of dropped frames, like the tape losing tracking. No colour strobing.
    let n = 0;
    const jit = this.time.addEvent({ delay: 60, repeat: 9, callback: () => {
      n += 1;
      img.x = W / 2 + (n % 3 === 0 ? (Math.random() - 0.5) * 36 : 0);
      img.setAlpha(n === 5 ? 0.15 : 1);
    } });
    this.time.delayedCall(1150, () => { jit.remove(); img.destroy(); done(); });
  }

  cut(data) {
    this.cameras.main.resetFX();
    audio.play('static_long', { vol: 0.45 });
    const g = this.add.graphics();
    const snow = this.time.addEvent({ delay: 40, repeat: 25, callback: () => {
      g.clear();
      for (let i = 0; i < 140; i++) g.fillStyle(0xcbd7d3, Math.random() * 0.25).fillRect(Math.random() * W, Math.random() * H, 20 + Math.random() * 160, 1 + (Math.random() < 0.3));
    } });
    this.time.delayedCall(1100, () => { snow.remove(); g.destroy(); this.report(data); });
  }

  report(data) {
    this.fx = new Fx(this, 80);
    this.cameras.main.fadeIn(500, 0, 0, 0);
    audio.loop('amb', 'amb_drone', { vol: 0.25, fade: 3 });

    this.add.rectangle(60, 50, 56, 3, C.redN).setOrigin(0);
    text(this, 56, 58, 'CONTAINMENT', 50, C.red, { glow: 'rgba(220,60,50,0.35)' });
    text(this, 56, 104, 'FAILURE', 50, C.red, { glow: 'rgba(220,60,50,0.35)' });
    text(this, 60, 168, `NIGHT ${data.night}   ·   ${data.time || '??:??'}`, 22, C.dim);
    const st = data.stats || {};
    text(this, 60, 196, `REPORTED ${st.reported || 0}   MISSED ${st.missed || 0}   FALSE ${st.falses || 0}`, 20, C.faint);

    const px = 370, py = 64, pw = 540, ph = 400;
    const paper = this.add.container(px, py).setAngle(-1.1);
    const sheet = this.add.graphics();
    sheet.fillStyle(0x000000, 0.5).fillRect(6, 8, pw, ph);
    sheet.fillStyle(0xb3ac98, 1).fillRect(0, 0, pw, ph);
    sheet.fillStyle(0x9d9682, 1).fillRect(0, 0, pw, 3);
    for (let i = 0; i < 14; i++) sheet.fillStyle(0x8f8875, 0.08).fillRect(0, 60 + i * 24, pw, 1);
    paper.add(sheet);

    const ink = { fontFamily: PAPER_FONT, fontSize: '15px', color: '#1d1a15', lineSpacing: 5, wordWrap: { width: pw - 56 }, resolution: 2 };
    const headFull = `SAINT ALDRIC HOSPITAL  -  SECURITY DIVISION\nINCIDENT REPORT  #09-${data.night}\nDATE: 03-1${3 + data.night}-1998      TIME: ${data.time || '??:??'}\nLOCATION: SECURITY OFFICE, WARD 09\n\nCAUSE:`;
    const head = this.add.text(28, 24, headFull, ink);
    const hh = head.height; head.setText('');
    const causeFull = data.reason || 'Unknown.';
    const cause = this.add.text(28, 24 + hh + 6, causeFull, ink);
    const ch = cause.height, cw = cause.width; cause.setText('');
    const amend = this.add.text(28, 24 + hh + ch + 34, '', ink);
    const amendFull = 'OFFICIAL RECORD (AMENDED):\nGuard resigned voluntarily. No incident occurred.\nWard 09 has been closed since 1994.';
    const bar = this.add.rectangle(24, 24 + hh + 3, cw + 10, ch + 6, 0x14110e).setOrigin(0).setScale(0, 1);
    paper.add([head, cause, bar, amend]);

    const stampT = this.add.text(0, 0, 'AMENDED', { fontFamily: PAPER_FONT, fontSize: '40px', color: '#a8231b', resolution: 2 }).setOrigin(0.5);
    const sg = this.add.graphics().lineStyle(4, 0xa8231b, 1).strokeRect(-stampT.width / 2 - 12, -stampT.height / 2 - 6, stampT.width + 24, stampT.height + 12);
    const stamp = this.add.container(px + pw - 150, py + ph - 70, [sg, stampT]).setAngle(-14).setAlpha(0).setScale(2.4);

    this.menu = menuList(this, 64, 300, [
      { label: 'RETRY NIGHT', fn: () => goTo(this, 'Office', { night: data.night }) },
      { label: 'TITLE SCREEN', fn: () => goTo(this, 'Menu') }
    ]);
    this.menu.items.forEach((it) => it.t.setAlpha(0));
    this.menu.setEnabled(false);
    this.menu.keys(this.input.keyboard);
    const reveal = () => {
      if (this.menu.revealed) return;
      this.menu.revealed = true;
      this.menu.setEnabled(true);
      this.menu.items.forEach((it) => this.tweens.add({ targets: it.t, alpha: 1, duration: 400 }));
    };
    // Let impatient players through: the menu appears after a few seconds regardless.
    this.time.delayedCall(3500, reveal);

    this.type(head, headFull, 70, () => this.type(cause, causeFull, 55, () => this.time.delayedCall(900, () => {
      this.tweens.add({ targets: bar, scaleX: 1, duration: 450, onComplete: () => this.time.delayedCall(400, () => this.type(amend, amendFull, 55, () => {
        this.tweens.add({ targets: stamp, alpha: 0.9, scale: 1, duration: 150, ease: 'Quint.in', onComplete: () => {
          audio.play('stamp', { vol: 0.9 });
          shake(this, 160, 0.006);
          reveal();
        } });
      })) });
    })));
  }

  type(obj, full, cps, done) {
    let i = 0;
    this.time.addEvent({ delay: 1000 / cps, repeat: full.length - 1, callback: () => {
      i += 1;
      obj.setText(full.slice(0, i));
      if (i % 3 === 0 && full[i - 1] !== ' ') audio.click(0.12);
      if (i >= full.length && done) done();
    } });
  }

  // ---------------- survival ----------------

  winScreen(data) {
    this.cameras.main.fadeIn(2200, 0, 0, 0);
    const bg = this.add.image(W / 2, H / 2, 'cam0').setDisplaySize(W * 1.06, H * 1.06).setTint(0x9fb0aa);
    this.tweens.add({ targets: bg, x: W / 2 - 18, duration: 20000, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    const dim = this.add.rectangle(0, 0, W, H, 0x000000, 0.35).setOrigin(0);
    this.add.image(0, 0, 'shade-left').setOrigin(0);
    this.fx = new Fx(this, 80);
    audio.play('dawn', { vol: 0.7 });

    this.add.rectangle(70, 62, 56, 3, C.greenN).setOrigin(0);
    text(this, 66, 64, '6:00 AM', 96, '#eef3ef');
    text(this, 72, 160, `NIGHT ${data.night} SURVIVED`, 26, C.green);
    const st = data.stats;
    text(this, 72, 196, `REPORTED ${st.reported}   ·   MISSED ${st.missed}   ·   FALSE ${st.falses}   ·   REJECTED ${st.wrong}`, 20, C.dim);

    const lines = NIGHT_END[data.night - 1];
    lines.forEach((s, i) => {
      const last = i === lines.length - 1;
      const t = text(this, 72, 246 + i * 34, s, 26, last ? C.red : C.ink).setAlpha(0);
      this.time.delayedCall(2200 + i * 1500, () => {
        this.tweens.add({ targets: t, alpha: 1, duration: 900 });
        if (last) [0.85, 0.3, 0.7, 0.35].forEach((a, n) => this.time.delayedCall(n * 70, () => dim.setAlpha(a)));
      });
    });

    const entries = [];
    if (!data.last) entries.push({ label: `NIGHT ${data.night + 1}`, fn: () => goTo(this, 'Office', { night: data.night + 1 }) });
    else entries.push({ label: 'PLAY NIGHT 3 AGAIN', fn: () => goTo(this, 'Office', { night: NIGHTS.length }) });
    entries.push({ label: 'TITLE SCREEN', fn: () => goTo(this, 'Menu') });
    const my = 246 + lines.length * 34 + 40;
    this.menu = menuList(this, 76, my, entries, { size: 30, step: 42 });
    this.menu.items.forEach((it) => it.t.setAlpha(0));
    this.menu.setEnabled(false);
    this.menu.keys(this.input.keyboard);
    this.time.delayedCall(2200 + lines.length * 1500 + 500, () => {
      this.menu.setEnabled(true);
      this.menu.items.forEach((it) => this.tweens.add({ targets: it.t, alpha: 1, duration: 600 }));
      if (data.last) text(this, 76, H - 44, 'THANK YOU FOR WORKING THE NIGHT SHIFT.', 20, C.faint);
    });
  }

  update(_, ms) { if (this.fx) this.fx.update(ms / 1000); }
}
