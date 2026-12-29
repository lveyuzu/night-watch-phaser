// The security console's on-screen display: camera label, timestamp, clock, lamp cell,
// door sensor, mic meter, message log, camera strip and action buttons.
// It renders from a state snapshot and calls back into the scene for actions.
import { W, H, C, CAMS, LAMP } from '../config/game.js';
import { text, icon, button } from '../ui/theme.js';

const LOG_LINES = 4;

export default class Hud {
  constructor(scene, actions, night) {
    this.scene = scene;
    const s = scene;
    s.add.image(0, 0, 'shade-top').setOrigin(0).setDepth(8);
    s.add.image(0, H, 'shade-bot').setOrigin(0, 1).setDepth(8);
    this.g = s.add.graphics().setDepth(21);

    // Top-left: camera id + timestamp, the way a 90s multiplexer prints it.
    this.camLabel = text(s, 46, 12, '', 34, C.ink, { depth: 22 });
    this.stamp = text(s, 26, 46, '', 22, C.dim, { depth: 22 });
    this.mic = icon(s, 34, 84, 'speaker', 1.5).setDepth(22).setVisible(night >= 2);
    this.micOn = night >= 2;

    // Top-right: clock, night, lamp cell, door sensor.
    this.clock = text(s, W - 24, 6, '12:00 AM', 46, C.ink, { origin: [1, 0], depth: 22 });
    text(s, W - 24, 50, `NIGHT ${night}`, 22, C.faint, { origin: [1, 0], depth: 22 });
    icon(s, W - 214, 92, 'battery', 2).setDepth(22);
    this.cellPct = text(s, W - 24, 92, '100%', 24, C.ink, { origin: [1, 0.5], depth: 22 });
    icon(s, W - 214, 122, 'lock', 2).setDepth(22);
    this.doorText = text(s, W - 190, 122, 'DOOR', 22, C.dim, { origin: [0, 0.5], depth: 22 });

    // Message log under the camera label.
    this.log = [];
    this.logTexts = Array.from({ length: LOG_LINES }, () => text(s, 26, 0, '', 21, C.ink, { depth: 22, wrap: 520 }));

    // Centre prompt (e.g. "PRESS F") and big countdown.
    this.prompt = text(s, W / 2, H / 2 + 70, '', 24, C.dim, { origin: 0.5, depth: 22 });
    this.count = text(s, W / 2, H / 2 - 20, '', 96, C.red, { origin: 0.5, depth: 22, glow: 'rgba(220,60,50,0.5)' });

    // Subtitles for calls.
    this.sub = text(s, W / 2, 404, '', 24, C.amber, { origin: [0.5, 1], depth: 23, wrap: 760, align: 'center', glow: 'rgba(0,0,0,0.9)' });

    // Camera strip.
    this.thumbs = CAMS.map((cam, i) => {
      const x = 24 + i * 104, y = 462;
      const im = s.add.image(x, y, `cam${i}`).setOrigin(0).setDisplaySize(96, 54).setTint(0x4a5c56).setDepth(21)
        .setInteractive({ useHandCursor: true });
      im.on('pointerdown', () => actions.cam(i));
      text(s, x + 4, y + 1, `${i + 1}`, 20, C.ink, { depth: 22 });
      text(s, x + 2, y + 56, cam.short, 18, C.faint, { depth: 22 });
      return im;
    });

    // Actions.
    const bx = 470, bw = 150, gap = 8;
    this.btn = {
      report: button(s, bx, 462, bw, 30, 'REPORT', actions.report, { kind: 'danger', key: 'R', icon: 'warning' }),
      lamp: button(s, bx + bw + gap, 462, bw, 30, 'IR LAMP', actions.lamp, { key: 'F', icon: 'lamp' }),
      recharge: button(s, bx + 2 * (bw + gap), 462, bw - 4, 30, 'RECHARGE', actions.recharge, { key: 'C', icon: 'battery' }),
      seal: button(s, bx, 498, bw, 30, 'SEAL DOOR', actions.seal, { key: 'D', icon: 'lock' }),
      answer: button(s, bx + bw + gap, 498, bw, 30, 'ANSWER', actions.answer, { kind: 'accent', key: 'T', icon: 'phone' }),
      ignore: button(s, bx + 2 * (bw + gap), 498, bw - 4, 30, 'IGNORE', actions.ignore, { key: 'X' }),
      breaker: button(s, bx + bw + gap, 498, bw * 2 + gap - 4, 30, 'GO TO BREAKER', actions.breaker, { kind: 'accent', key: 'B', icon: 'warning' })
    };
    ['answer', 'ignore', 'breaker'].forEach((k) => this.btn[k].setVisible(false));
    this.ringLabel = text(s, bx, 446, '', 20, C.amber, { origin: [0, 1], depth: 22 });
  }

  say(clock, msg, color = C.ink) {
    this.log.push({ m: `${clock}  ${msg}`, born: this.scene.time.now, color });
    if (this.log.length > LOG_LINES) this.log.shift();
  }

  /** st: snapshot from OfficeScene.snapshot() */
  update(st) {
    const t = st.time, g = this.g;
    this.camLabel.setText(`CAM 0${st.cam + 1}  ${CAMS[st.cam].name}`);
    this.stamp.setText(`03-1${3 + st.night}-1998   ${st.stamp}   ${st.lost ? 'NO SIGNAL' : st.lit ? 'IR ON' : 'IR OFF'}`);
    this.clock.setText(st.clock);
    const p = Math.ceil(st.power);
    this.cellPct.setText(`${p}%`).setColor(p <= LAMP.lowAt ? C.red : C.ink);
    this.doorText.setText(st.sealed ? `SEALED ${Math.ceil(st.sealed)}s` : st.doorCool ? `MOTOR ${Math.ceil(st.doorCool)}s` : 'OPEN');

    g.clear();
    // REC dot.
    if (Math.sin(t * 4) > -0.2) g.fillStyle(C.redN, 1).fillCircle(30, 32, 6);
    // Lamp cells.
    const cells = Math.ceil(p / 10);
    for (let i = 0; i < 10; i++) {
      const on = i < cells;
      g.fillStyle(on ? (p <= LAMP.lowAt ? C.redN : C.greenN) : 0x1b2724, on ? 0.95 : 0.85).fillRect(W - 190 + i * 11, 86, 8, 13);
    }
    // Door sensor LED: red when it is next door (stage 3+) or at the door.
    const near = st.stage >= 3 && Math.sin(t * (st.stage >= 4 ? 14 : 6)) > -0.3;
    g.fillStyle(near ? 0xff3a30 : 0x2a1412, 1).fillCircle(W - 34, 122, 7);
    g.lineStyle(1, 0x000000, 0.8).strokeCircle(W - 34, 122, 7);
    // Mic meter: room tone, peaking when a room is making a sound.
    if (this.micOn) {
      const lvl = st.lost ? 0 : 0.12 + Math.random() * 0.08 + (st.micPeak ? 0.45 + Math.random() * 0.4 : 0);
      for (let i = 0; i < 8; i++) {
        const on = i / 8 < lvl;
        g.fillStyle(on ? (i >= 6 ? C.redN : i >= 4 ? C.amberN : C.greenN) : 0x1b2724, on ? 0.95 : 0.7).fillRect(50 + i * 9, 79, 6, 11);
      }
    }
    // Camera strip frames.
    this.thumbs.forEach((im, i) => {
      const on = i === st.cam;
      im.setTint(on ? 0x9fb3ad : 0x4a5c56);
      g.lineStyle(on ? 2 : 1, on ? C.inkN : C.line, on ? 1 : 0.9).strokeRect(im.x, im.y, 96, 54);
    });

    // Log lines fade after ~10s.
    let y = this.micOn ? 104 : 80;
    const now = this.scene.time.now;
    this.logTexts.forEach((tx, i) => {
      const e = this.log[this.log.length - 1 - i];
      if (!e) { tx.setText(''); return; }
      const age = (now - e.born) / 1000;
      const a = Math.max(0, Math.min(1, (1 - i * 0.2) * (1 - (age - 10) / 3)));
      tx.setText(e.m).setColor(e.color).setAlpha(a).setY(y);
      if (a > 0) y += tx.height + 4;
    });

    this.prompt.setText(st.prompt || '').setAlpha(0.55 + Math.sin(t * 3) * 0.3);
    this.count.setText(st.countdown ? `${Math.ceil(st.countdown)}` : '');
    this.sub.setText(st.subtitle || '');

    // Buttons.
    const b = this.btn;
    b.report.setEnabled(st.canReport);
    b.lamp.setActive(st.lit).setLabel(st.lit ? 'IR ON' : 'IR LAMP').setEnabled(!st.lost);
    b.recharge.setEnabled(st.canRecharge).setLabel(st.rechargeCool ? `WAIT ${Math.ceil(st.rechargeCool)}s` : 'RECHARGE');
    b.seal.setEnabled(st.canSeal).setActive(Boolean(st.sealed) || (st.knocking && Math.sin(t * 10) > 0));
    b.answer.setVisible(st.ringing);
    b.ignore.setVisible(st.ringing);
    b.breaker.setVisible(st.breakerDown && !st.ringing);
    this.ringLabel.setText(st.ringing ? (Math.sin(t * 6) > -0.4 ? `INCOMING  ${st.ringing}` : '') : '');
  }
}
