// Category picker for a report. The night keeps running while it is open.
// Keys 1-5 pick, ESC cancels. After a pick it shows a short "transmitting" bar,
// then calls onSubmit(categoryId); the scene judges and calls showResult().
import { W, C, CATEGORIES, CAMS, REPORT } from '../config/game.js';
import { text, button } from '../ui/theme.js';
import audio from '../systems/AudioManager.js';

const PW = 420, PX = (W - PW) / 2, PY = 112, ROW = 40;

export default class ReportPanel {
  constructor(scene, { onSubmit, onClose }) {
    this.scene = scene; this.onSubmit = onSubmit; this.onClose = onClose;
    this.state = 'closed';   // closed | pick | sending | result
    const depth = 40;
    this.g = scene.add.graphics().setDepth(depth);
    this.title = text(scene, PX + 20, PY + 14, '', 26, C.ink, { depth: depth + 1 });
    this.btns = CATEGORIES.map((c, i) => button(scene, PX + 16, PY + 56 + i * ROW, PW - 32, ROW - 6,
      `${c.label}`, () => this.pick(c.id), { icon: c.icon, key: `${i + 1}`, depth: depth + 1, size: 22 }));
    this.hints = CATEGORIES.map((c, i) => text(scene, PX + 150, PY + 56 + i * ROW + (ROW - 6) / 2, c.hint, 18, C.faint, { origin: [0, 0.5], depth: depth + 3 }));
    this.cancel = button(scene, PX + PW - 136, PY + 56 + CATEGORIES.length * ROW + 4, 120, 28, 'CANCEL', () => this.close(), { key: 'ESC', depth: depth + 1, size: 20 });
    this.status = text(scene, W / 2, PY + 150, '', 30, C.ink, { origin: 0.5, depth: depth + 1, align: 'center' });
    this.statusSub = text(scene, W / 2, PY + 190, '', 20, C.dim, { origin: 0.5, depth: depth + 1, align: 'center', wrap: PW - 40 });
    this.keyHandler = (e) => {
      if (this.state !== 'pick') return;
      const n = Number(e.key);
      if (n >= 1 && n <= CATEGORIES.length) this.pick(CATEGORIES[n - 1].id);
      else if (e.code === 'Escape') this.close();
    };
    scene.input.keyboard.on('keydown', this.keyHandler);
    scene.events.once('shutdown', () => scene.input.keyboard?.off('keydown', this.keyHandler));
    this.setVisible(false);
  }

  get busy() { return this.state !== 'closed'; }

  setVisible(v) {
    this.g.setVisible(v);
    [this.title, this.status, this.statusSub, ...this.hints].forEach((o) => o.setVisible(v));
    this.btns.forEach((b) => b.setVisible(v));
    this.cancel.setVisible(v);
  }

  open(cam) {
    this.cam = cam;
    this.state = 'pick';
    this.setVisible(true);
    this.status.setText(''); this.statusSub.setText('');
    this.title.setText(`REPORT  ·  CAM 0${cam + 1} ${CAMS[cam].name}`);
    this.draw(1);
  }

  pick(cat) {
    if (this.state !== 'pick') return;
    this.state = 'sending';
    this.cat = cat;
    this.t = REPORT.transmit;
    this.btns.forEach((b) => b.setVisible(false));
    this.hints.forEach((h) => h.setVisible(false));
    this.cancel.setVisible(false);
    this.status.setText('TRANSMITTING').setColor(C.ink);
    this.statusSub.setText(`${CATEGORIES.find((c) => c.id === cat).label} ANOMALY  ·  CAM 0${this.cam + 1}`);
    audio.play('intercom', { vol: 0.35, rate: 1.3 });
  }

  /** result: 'correct' | 'wrong' | 'false' | 'patient' */
  showResult(result) {
    this.state = 'result';
    this.t = 1.6;
    const map = {
      correct: ['ANOMALY CONFIRMED', 'Feed restored.', C.green],
      wrong: ['REPORT REJECTED', 'Something is wrong in this room, but not that.', C.amber],
      false: ['NO ANOMALY FOUND', 'False report logged against you.', C.red],
      patient: ['NO ANOMALY FOUND', 'It is not an anomaly. It is a resident.', C.red]
    };
    const [a, b, col] = map[result];
    this.status.setText(a).setColor(col);
    this.statusSub.setText(b);
    this.draw(0);
  }

  close() {
    if (this.state === 'closed') return;
    this.state = 'closed';
    this.setVisible(false);
    if (this.onClose) this.onClose();
  }

  draw(progress) {
    const g = this.g;
    const h = this.state === 'pick' ? 56 + CATEGORIES.length * ROW + 44 : 240;
    g.clear();
    g.fillStyle(C.panel, 0.94).fillRect(PX, PY, PW, h);
    g.lineStyle(1, C.line, 1).strokeRect(PX + 0.5, PY + 0.5, PW - 1, h - 1);
    g.fillStyle(C.redN, 1).fillRect(PX, PY, 3, h);
    if (this.state === 'sending') {
      g.lineStyle(1, C.line, 1).strokeRect(PX + 60, PY + 120, PW - 120, 10);
      g.fillStyle(C.greenN, 1).fillRect(PX + 62, PY + 122, (PW - 124) * progress, 6);
    }
  }

  update(dt) {
    if (this.state === 'sending') {
      this.t -= dt;
      this.draw(1 - this.t / REPORT.transmit);
      if (this.t <= 0) this.onSubmit(this.cam, this.cat);
    } else if (this.state === 'result') {
      this.t -= dt;
      if (this.t <= 0) this.close();
    }
  }
}
