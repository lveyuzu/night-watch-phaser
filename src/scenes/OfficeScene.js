import Phaser from 'phaser';
import { W, H, C, NIGHTS, LAMP, REPORT, DOOR, PATIENT_MOVES } from '../config/game.js';
import { NIGHT_INTRO, NIGHT_RULES, BRIEFING, HOUR_LINES, DEATH } from '../config/story.js';
import { eventsFor } from '../config/events.js';
import { ANOMALIES } from '../config/anomalies.js';
import GameClock from '../systems/GameClock.js';
import PowerManager from '../systems/PowerManager.js';
import AnomalyManager from '../systems/AnomalyManager.js';
import EntityAI from '../systems/EntityAI.js';
import EventDirector from '../systems/EventDirector.js';
import audio from '../systems/AudioManager.js';
import progress from '../systems/Progress.js';
import CameraFeed from '../office/CameraFeed.js';
import Hud from '../office/Hud.js';
import ReportPanel from '../office/ReportPanel.js';
import Recharge from '../office/Recharge.js';
import Fx from '../ui/Fx.js';
import SettingsPanel from '../ui/SettingsPanel.js';
import { text, menuList, shake } from '../ui/theme.js';

const DEBUG = new URLSearchParams(window.location.search).has('debug');
const HUM_BY_CAM = [0.14, 0.1, 0.12, 0.3];   // the washroom has the loud fluorescent tube

export default class Office extends Phaser.Scene {
  constructor() { super('Office'); }

  init(data) {
    this.nightN = Phaser.Math.Clamp(data?.night || 1, 1, NIGHTS.length);
    this.cfg = NIGHTS[this.nightN - 1];
  }

  create() {
    this._leaving = false;
    this.residentSeen = {};
    this.residentWarnT = 0;
    this.cameras.main.fadeIn(800, 0, 0, 0);
    this.clock = new GameClock(this.cfg.hourLen);
    this.power = new PowerManager(100);
    this.an = new AnomalyManager(this.cfg);
    this.ent = new EntityAI(this.cfg.startStage || 0);
    this.director = new EventDirector({
      call: (e) => this.evCall(e),
      voice: (e) => this.evVoice(e),
      breaker: (e) => this.evBreaker(e),
      sting: () => this.evSting(),
      steps: () => audio.stalk({ vol: 0.12 + this.ent.stage * 0.08, pan: Math.random() * 1.6 - 0.8 }),
      flicker: () => { this.flickerT = 0.6; audio.play('buzz', { vol: 0.12, rate: 0.6 }); },
      glimpse: () => this.evGlimpse()
    });
    this.director.add(eventsFor(this.nightN));

    Object.assign(this, {
      cam: 0, lit: false, staticT: 0, lockT: 0, sealT: 0, doorCool: 0, rechargeCool: 0,
      call: null, sub: null, breakerDown: false, final: null, paused: true, intro: true, over: false,
      flickerT: 0, hourSeen: 0, warnedOut: false, ringT: 0,
      stats: { reported: 0, missed: 0, falses: 0, wrong: 0 }
    });

    this.feed = new CameraFeed(this);
    this.hud = new Hud(this, {
      cam: (i) => this.act(() => this.pick(i)),
      report: () => this.act(() => this.openReport()),
      lamp: () => this.act(() => this.toggleLamp()),
      recharge: () => this.act(() => this.startRecharge()),
      seal: () => this.act(() => this.seal()),
      answer: () => this.act(() => this.answer()),
      ignore: () => this.act(() => this.ignore()),
      breaker: () => this.act(() => this.goPatrol())
    }, this.nightN);
    this.report = new ReportPanel(this, { onSubmit: (cam, cat) => this.submit(cam, cat) });
    this.recharge = new Recharge(this, (gain, hits) => {
      this.power.gain(gain);
      this.rechargeCool = LAMP.recharge.cooldown;
      this.say(gain ? `Cell calibrated: ${hits}/3. +${gain}% charge.` : 'Calibration failed. No charge gained.', gain ? C.green : C.red);
    });
    this.fx = new Fx(this);
    this.buildPause();
    this.buildBriefing();
    this.bindKeys();

    this.events.on('wake', this.onWake, this);
    const blur = () => { if (!this.paused && !this.over) this.setPaused(true); };
    this.game.events.on('blur', blur);
    this.game.events.on('hidden', blur);
    this.events.once('shutdown', () => {
      this.game.events.off('blur', blur);
      this.game.events.off('hidden', blur);
      this.events.off('wake', this.onWake, this);
    });

    audio.loop('amb', 'amb_drone', { vol: 0.42, fade: 3 });
    audio.loop('hum', 'amb_hum', { vol: HUM_BY_CAM[0], fade: 3 });
    audio.loop('hiss', 'amb_hiss', { vol: 0.1, fade: 3 });
    if (DEBUG) this.debugText = text(this, W - 24, 150, '', 18, '#9fe0c0', { origin: [1, 0], depth: 80 });
  }

  // ---------------- input ----------------

  /** Wrap player actions so they do nothing while paused, in a menu, or dead. */
  act(fn) { if (!this.paused && !this.over && !this.intro) fn(); }

  bindKeys() {
    const kb = this.input.keyboard;
    const on = (k, fn) => kb.on(`keydown-${k}`, fn);
    ['ONE', 'TWO', 'THREE', 'FOUR'].forEach((k, i) => on(k, () => { if (!this.report.busy) this.act(() => this.pick(i)); }));
    on('R', () => this.act(() => this.openReport()));
    on('F', () => this.act(() => this.toggleLamp()));
    on('C', () => this.act(() => this.startRecharge()));
    on('SPACE', () => this.act(() => this.recharge.hit()));
    on('D', () => this.act(() => this.seal()));
    on('T', () => this.act(() => this.answer()));
    on('X', () => this.act(() => this.ignore()));
    on('B', () => this.act(() => this.goPatrol()));
    on('ESC', () => {
      if (this.over || this.intro || this.settings.isOpen) return;
      if (this.report.state === 'pick') return;          // the panel handles its own ESC
      this.setPaused(!this.paused);
    });
    // Clicking the feed also counts as a calibration hit (not clicks on the console strip).
    this.input.on('pointerdown', (p) => this.act(() => { if (this.recharge.active && p.y < 450) this.recharge.hit(); }));
    if (DEBUG) {
      on('K', () => { this.clock.t += 60; });
      on('J', () => {
        // Cycle through every anomaly on the current camera.
        const list = ANOMALIES.filter((x) => x.cam === this.cam && this.cfg.cats.includes(x.cat));
        this.dbgI = ((this.dbgI ?? -1) + 1) % list.length;
        this.an.spawn(3, -1, { id: list[this.dbgI].id });
      });
      on('M', () => this.mistake('debug'));
      on('H', () => this.debugText.setVisible(!this.debugText.visible));
    }
  }

  // ---------------- actions ----------------

  pick(i) {
    if (i === this.cam) return;
    this.cam = i;
    this.staticT = 0.12;
    audio.play('switch', { vol: 0.5, rate: 0.95 + Math.random() * 0.1 });
    audio.fadeLoop('hum', this.breakerDown ? 0 : HUM_BY_CAM[i], 0.3);
  }

  toggleLamp() {
    if (this.power.out) { this.say('IR cell is empty. Recharge it [C].', C.red); audio.play('buzz', { vol: 0.3 }); return; }
    if (this.recharge.active) return;
    this.lit = !this.lit;
    audio.play('click', { vol: 0.5, rate: this.lit ? 1 : 0.8 });
  }

  startRecharge() {
    if (this.recharge.active || this.rechargeCool > 0 || this.power.p >= 99) return;
    this.lit = false;
    this.recharge.start();
  }

  openReport() {
    if (this.report.busy || this.lockT > 0 || this.breakerDown) return;
    this.report.open(this.cam);
  }

  submit(cam, cat) {
    const { result, a } = this.an.judge(cam, cat);
    const patientHere = this.patientOn(cam);
    if (result === 'correct') {
      this.stats.reported += 1;
      this.report.showResult('correct');
      audio.play('stamp', { vol: 0.7 });
      if (cam === this.cam) { this.staticT = 0.35; audio.play('static', { vol: 0.4 }); }
      this.say(`Reported: ${a.text}.`, C.green);
    } else if (result === 'wrong') {
      this.stats.wrong += 1;
      this.report.showResult('wrong');
      this.lockT = REPORT.wrongLock;
      audio.play('buzz', { vol: 0.5 });
    } else {
      this.stats.falses += 1;
      this.report.showResult(patientHere && cat === 'figure' ? 'patient' : 'false');
      this.lockT = REPORT.falseLock;
      audio.play('buzz', { vol: 0.6, rate: 0.8 });
      this.mistake('false');
    }
  }

  seal() {
    if (this.sealT > 0 || this.doorCool > 0) return;
    this.sealT = DOOR.sealTime;
    audio.play('door', { vol: 0.55, rate: 1.2 });
    audio.play('stamp', { vol: 0.5, rate: 0.6, delay: 0.5 });
    if (this.final?.phase === 'knock') this.survive('knock');
  }

  answer() {
    const c = this.call;
    if (!c) return;
    this.call = null;
    if (c.final) return this.die('voice');
    if (c.voice) {
      audio.play('intercom', { vol: 0.5 });
      this.showSub('INTERCOM', [`(your voice) "${c.line}"`, '(your voice) "Thank you. Now I know where you are."']);
      this.mistake('voice');
      return;
    }
    audio.play('click', { vol: 0.6, rate: 0.6 });
    this.showSub(c.who, c.lines);
  }

  ignore() {
    const c = this.call;
    if (!c) return;
    this.call = null;
    if (c.final) return this.survive('voice');
    this.say(c.voice ? 'The intercom clicks off. Something on the other end sighs.' : 'You let it ring out.', C.dim);
  }

  goPatrol() {
    if (!this.breakerDown || this.call || this.final) return;
    this.lit = false;
    this.recharge.cancel();
    this.report.close();
    this.registry.set('patrol', { power: this.power.p, stage: this.ent.stage, night: this.nightN });
    audio.stopLoop('anom', 0.2);
    audio.fadeLoop('hiss', 0, 0.5);
    this.scene.sleep();
    this.scene.launch('Patrol');
  }

  onWake() {
    const r = this.registry.get('patrolResult') || {};
    if (r.power !== undefined) this.power.p = r.power;
    this.breakerDown = false;
    this.an.suspended = false;
    this.staticT = 0.5;
    audio.loop('amb', 'amb_drone', { vol: 0.42, fade: 2 });
    audio.loop('hum', 'amb_hum', { vol: HUM_BY_CAM[this.cam], fade: 1.5 });
    audio.loop('hiss', 'amb_hiss', { vol: 0.1, fade: 1 });
    this.say('Power restored. Camera network back online.', C.green);
  }

  // ---------------- events ----------------

  busy() { return Boolean(this.call || this.final || this.breakerDown || this.sub); }

  evCall(e) {
    if (this.busy()) return 'retry';
    this.call = { who: e.who, lines: e.lines, exp: this.clock.t + 14 };
    this.ringT = 0;
  }

  evVoice(e) {
    if (this.busy()) return 'retry';
    this.call = { who: 'INTERCOM', voice: true, line: e.line, exp: this.clock.t + 11 };
    this.ringT = 0;
    this.say('The intercom is open. Nobody pressed it.', C.amber);
  }

  evBreaker() {
    if (this.call || this.final || this.sub) return 'retry';
    this.breakerDown = true;
    this.an.suspended = true;
    this.lit = false;
    this.report.close();
    audio.play('breaker', { vol: 0.7, rate: 0.55 });
    audio.play('static_long', { vol: 0.5 });
    audio.fadeLoop('hum', 0, 0.2);
    shake(this, 300, 0.004);
    this.say('BREAKER TRIPPED. All cameras offline. Reset it at the end of the east corridor [B].', C.amber);
    return undefined;
  }

  evSting() {
    const pick = Phaser.Utils.Array.GetRandom([['groan', 0.2], ['door', 0.22], ['wail', 0.12], ['knock', 0.08]]);
    audio.play(pick[0], { vol: pick[1], rate: 0.75 + Math.random() * 0.2, pan: Math.random() * 1.8 - 0.9 });
  }

  evGlimpse() {
    this.feed.showGlimpse();
    this.staticT = 0.32;
    audio.play('static', { vol: 0.5, rate: 0.8 });
  }

  // ---------------- the Patient ----------------

  patientOn(cam) {
    const st = this.ent.stage;
    return st >= 1 && st <= 3 && [null, 2, 1, 0][st] === cam;
  }

  mistake(why) {
    if (this.final) return;
    this.ent.mistake();
    for (const ev of this.ent.drain()) {
      if (ev === 'moved') {
        audio.play('swell', { vol: 0.45 });
        audio.stalk({ vol: 0.35, delay: 1.6 });
        this.say(PATIENT_MOVES[this.ent.stage], C.red);
      } else if (ev === 'arrived') this.beginFinal();
    }
    if (why === 'missed' && this.ent.stage < 4) shake(this, 160, 0.003);
  }

  beginFinal() {
    // Intentional silence first: the building stops making noise.
    this.final = { phase: 'silence', t: 3.2 };
    this.call = null;
    this.sub = null;
    this.report.close();
    audio.fadeLoop('amb', 0, 2.5);
    audio.fadeLoop('hum', 0, 1.5);
    audio.fadeLoop('hiss', 0.04, 1);
    audio.stopLoop('anom', 0.5);
    this.say('The door sensor is red.', C.red);
  }

  updateFinal(dt) {
    const f = this.final;
    f.t -= dt;
    if (f.phase === 'silence' && f.t <= 0) {
      const kind = Phaser.Utils.Array.GetRandom(this.cfg.final);
      if (kind === 'knock') {
        Object.assign(f, { phase: 'knock', t: DOOR.sealTime });
        this.doorCool = 0;
        audio.play('knock', { vol: 1 });
        shake(this, 200, 0.004);
        this.say('THREE KNOCKS.', C.red);
      } else {
        Object.assign(f, { phase: 'voice', t: 7 });
        this.call = { who: 'INTERCOM', voice: true, final: true, exp: Infinity };
        this.ringT = 0;
        this.showSub('INTERCOM', ['(your voice) "It is me. Open up. I am cold."'], true);
      }
    } else if (f.phase === 'knock' && f.t <= 0) this.die('knock');
    else if (f.phase === 'voice' && f.t <= 0) { this.call = null; this.survive('voice'); }
    else if (f.phase === 'after' && f.t <= 0) {
      this.final = null;
      audio.fadeLoop('amb', 0.42, 3);
      audio.loop('hum', 'amb_hum', { vol: this.breakerDown ? 0 : HUM_BY_CAM[this.cam], fade: 3 });
      audio.fadeLoop('hiss', 0.1, 2);
    }
  }

  survive(kind) {
    this.ent.repel();
    this.sub = null;
    this.final = { phase: 'after', t: 4 };
    audio.stalk({ vol: 0.5, delay: 1.2 });
    audio.stalk({ vol: 0.3, delay: 2.4 });
    audio.stalk({ vol: 0.15, delay: 3.6 });
    this.say(kind === 'knock' ? 'The door holds. Something leans on it, then walks away.' : 'The voice stops mid-word. Footsteps, going away.', C.green);
  }

  die(cause) {
    if (this.over) return;
    this.over = true;
    this.lit = false;
    audio.stopAll(0.05);
    this.scene.stop('Patrol');
    this.scene.start('Over', { win: false, cause, reason: DEATH[cause], night: this.nightN, time: this.clock.label(), stats: this.stats });
  }

  win() {
    if (this.over) return;
    this.over = true;
    progress.complete(this.nightN, this.stats, NIGHTS.length);
    audio.stopAll(0.2);
    this.scene.start('Over', { win: true, night: this.nightN, stats: this.stats, last: this.nightN === NIGHTS.length });
  }

  // ---------------- subtitles ----------------

  showSub(who, lines, hold = false) {
    this.sub = { who, lines: lines.slice(), i: 0, t: 0, hold };
  }

  updateSub(dt) {
    const s = this.sub;
    s.t += dt;
    const line = s.lines[s.i];
    const dur = 1.6 + line.length * 0.045;
    if (s.t > dur) {
      s.i += 1; s.t = 0;
      if (s.i >= s.lines.length) { if (!s.hold) this.sub = null; else s.i = s.lines.length - 1; }
    }
  }

  subtitle() {
    const s = this.sub;
    if (!s) return '';
    const line = s.lines[Math.min(s.i, s.lines.length - 1)];
    const shown = line.slice(0, Math.floor(s.t * 45));
    return `${s.who}: ${shown}`;
  }

  say(msg, color) { this.hud.say(this.clock.label(), msg, color); }

  // ---------------- pause + briefing ----------------

  buildPause() {
    const parts = [];
    parts.push(this.add.rectangle(0, 0, W, H, 0x000000, 0.78).setOrigin(0).setInteractive());
    parts.push(text(this, 90, 120, 'PAUSED', 64, C.ink));
    parts.push(text(this, 92, 186, `NIGHT ${this.nightN}`, 24, C.faint));
    this.pauseParts = parts.map((p) => p.setDepth(50).setVisible(false));
    this.pauseMenu = menuList(this, 96, 270, [
      { label: 'RESUME', fn: () => this.setPaused(false) },
      { label: 'SETTINGS', fn: () => { this.pauseMenu.setEnabled(false); this.settings.open(); } },
      { label: 'QUIT TO TITLE', fn: () => { audio.stopAll(0.3); this.scene.stop('Patrol'); this.scene.start('Menu'); } }
    ], { depth: 51 });
    this.pauseMenu.items.forEach((it) => { it.t.setVisible(false); it.mark.setVisible(false); });
    this.pauseMenu.setEnabled(false);
    this.offPauseKeys = this.pauseMenu.keys(this.input.keyboard);
    this.settings = new SettingsPanel(this, { x: 470, y: 100, depth: 60, onClose: () => this.pauseMenu.setEnabled(true) });
  }

  setPaused(v) {
    if (this.intro || this.over) return;
    this.paused = v;
    this.pauseParts.forEach((p) => p.setVisible(v));
    this.pauseMenu.items.forEach((it) => { it.t.setVisible(v); it.mark.setVisible(v); });
    this.pauseMenu.setEnabled(v);
    if (v) this.pauseMenu.select(0);
    if (!v && this.settings.isOpen) this.settings.close();
    audio.pauseAll(v);
  }

  buildBriefing() {
    const intro = NIGHT_INTRO[this.nightN - 1];
    const rules = this.nightN === 1 ? BRIEFING : NIGHT_RULES[this.nightN - 1];
    const parts = [];
    const x = 170, w = 620;
    parts.push(this.add.rectangle(0, 0, W, H, 0x020505, 0.94).setOrigin(0).setInteractive());
    const g = this.add.graphics();
    parts.push(g);
    parts.push(text(this, x + 28, 62, intro.title, 54, C.ink));
    parts.push(text(this, x + 30, 116, intro.sub.toUpperCase(), 22, C.red));
    const lead = text(this, x + 30, 148, intro.line, 21, C.dim, { wrap: w - 60 });
    parts.push(lead);
    let y = 160 + lead.height + 10;
    for (const [k, v] of rules) {
      parts.push(text(this, x + 30, y, k, 20, C.amber));
      const t = text(this, x + 190, y, v, 19, C.ink, { wrap: w - 220 });
      parts.push(t);
      y += Math.max(24, t.height) + 10;
    }
    const h = y + 50 - 46;
    g.fillStyle(C.panel, 1).fillRect(x, 46, w, h).lineStyle(1, C.line, 1).strokeRect(x + 0.5, 46.5, w - 1, h - 1);
    g.fillStyle(C.redN, 1).fillRect(x, 46, 4, h);
    const go = text(this, W / 2, 46 + h - 28, 'CLICK OR PRESS ENTER TO BEGIN THE SHIFT', 22, C.ink, { origin: 0.5 });
    parts.push(go);
    this.tweens.add({ targets: go, alpha: 0.35, duration: 900, yoyo: true, repeat: -1 });
    parts.forEach((p) => p.setDepth(55));
    const begin = () => {
      if (!this.intro) return;
      this.intro = false;
      this.paused = false;
      parts.forEach((p) => p.destroy());
      this.input.keyboard.off('keydown-ENTER', begin);
      audio.click(0.6);
      this.say(this.nightN === 1 ? 'Shift started. Learn the rooms. Press [F] to use the IR lamp.' : 'Shift started. Camera network online.');
    };
    parts[0].on('pointerdown', begin);
    this.input.keyboard.on('keydown-ENTER', begin);
  }

  // ---------------- loop ----------------

  snapshot(time) {
    const ringing = this.call ? (this.call.voice ? 'INTERCOM' : this.call.who) : null;
    const a = this.an.active[this.cam];
    return {
      time, night: this.nightN, cam: this.cam, clock: this.clock.label(), stamp: this.clock.stamp(),
      power: this.power.p, lit: this.lit, stage: this.ent.stage, lost: this.breakerDown,
      sealed: this.sealT, doorCool: this.sealT > 0 ? 0 : this.doorCool,
      canReport: !this.report.busy && this.lockT <= 0 && !this.breakerDown,
      canRecharge: !this.recharge.active && this.rechargeCool <= 0 && this.power.p < 99,
      rechargeCool: this.rechargeCool,
      canSeal: this.sealT <= 0 && this.doorCool <= 0,
      knocking: this.final?.phase === 'knock',
      ringing, breakerDown: this.breakerDown,
      micPeak: Boolean(a?.sound),
      subtitle: this.subtitle(),
      countdown: this.final && (this.final.phase === 'knock' || this.final.phase === 'voice') ? this.final.t : 0,
      prompt: this.recharge.active ? '' : this.residentWarnT > 0 ? 'THE VEILED FIGURE IS THE PATIENT  ·  DO NOT REPORT IT'
        : this.power.out ? 'IR CELL EMPTY  ·  RECHARGE [C]'
        : !this.lit && this.clock.t < 25 && !this.breakerDown ? 'PRESS [F] FOR THE IR LAMP' : ''
    };
  }

  update(_, ms) {
    const dt = Math.min(ms, 100) / 1000;
    const time = this.time.now / 1000;
    this.fx.update(dt, this.staticT > 0 ? 0.6 : this.ent.stage >= 3 ? 0.25 : 0);
    const p = this.input.activePointer;
    const active = this.an.active[this.cam];
    this.feed.update({
      dt, time, cam: this.cam, anomaly: this.breakerDown ? null : active, stage: this.breakerDown ? 0 : this.ent.stage,
      lit: this.lit && !this.breakerDown,
      px: Phaser.Math.Clamp(p.x, 0, W), py: Phaser.Math.Clamp(p.y, 0, H),
      beamR: this.power.p < LAMP.lowAt ? LAMP.beam * 0.72 : LAMP.beam,
      staticT: this.staticT, lost: this.breakerDown, lostText: 'BREAKER TRIPPED  ·  RESET IN EAST CORRIDOR [B]',
      flicker: this.flickerT > 0 ? Math.random() * 0.35 : 0
    });
    // First sight of the Patient at each new position: say plainly that it is not an anomaly.
    this.residentWarnT = Math.max(0, (this.residentWarnT || 0) - dt);
    this.residentSeen = this.residentSeen || {};
    if (!this.breakerDown && this.patientOn(this.cam) && !this.residentSeen[this.ent.stage]) {
      this.residentSeen[this.ent.stage] = true;
      this.residentWarnT = 5;
      this.say('The veiled figure is the Patient. It is not an anomaly. Do not report it.', C.amber);
    }
    this.hud.update(this.snapshot(time));
    if (this.paused || this.over || this.intro) return;

    // ---- simulation ----
    this.clock.update(dt);
    if (this.clock.done) return this.win();
    const hour = this.clock.hour;
    if (hour !== this.hourSeen) {
      this.hourSeen = hour;
      const line = HOUR_LINES[this.nightN - 1][hour];
      if (line) this.say(line, C.dim);
    }

    if (this.power.out && this.lit) { this.lit = false; }
    if (this.power.out && !this.warnedOut) { this.warnedOut = true; this.say('IR CELL EMPTY. Recharge it [C].', C.red); audio.play('buzz', { vol: 0.4 }); }
    if (!this.power.out) this.warnedOut = false;
    this.power.update(dt, this.lit ? LAMP.drain : 0);

    this.staticT = Math.max(0, this.staticT - dt);
    this.lockT = Math.max(0, this.lockT - dt);
    this.flickerT = Math.max(0, this.flickerT - dt);
    this.rechargeCool = Math.max(0, this.rechargeCool - dt);
    if (this.sealT > 0) { this.sealT = Math.max(0, this.sealT - dt); if (this.sealT === 0) this.doorCool = DOOR.cooldown; }
    else this.doorCool = Math.max(0, this.doorCool - dt);
    this.recharge.update(dt);
    this.report.update(dt);
    if (this.sub) this.updateSub(dt);

    // Ringing phone / intercom.
    if (this.call) {
      this.ringT -= dt;
      if (this.ringT <= 0) {
        this.ringT = 3;
        if (this.call.voice) audio.play('intercom', { vol: 0.5 }); else audio.play('phone', { vol: 0.55 });
      }
      if (this.clock.t > this.call.exp) this.ignore();
    }

    // Anomalies.
    for (const a of this.an.update(dt, hour, this.cam)) {
      this.stats.missed += 1;
      this.say(`MISSED on CAM 0${a.cam + 1}: ${a.text}.`, C.red);
      this.mistake('missed');
    }
    for (const a of this.an.spawned.splice(0)) {
      // Things that appear on the feed you are watching get a quiet tell: a hitch in the signal.
      if (a.cam === this.cam) this.staticT = Math.max(this.staticT, 0.12);
    }
    // A room making a sound is heard only on its own camera.
    const snd = !this.breakerDown && !this.final ? active?.sound : null;
    if (snd) {
      const key = snd === 'stalk' ? 'stalk1' : snd;
      audio.loop('anom', key, { vol: snd === 'wail' ? 0.4 : 0.55, fade: 0.4, channel: 'sfx' });
    } else audio.stopLoop('anom', 0.3);

    // Heartbeat when it is close.
    if (this.ent.stage >= 3 && !this.final) audio.loop('heart', 'heart', { vol: 0.35, fade: 2, channel: 'sfx', rate: 1.15 });
    else if (this.final && this.final.phase !== 'after') audio.loop('heart', 'heart', { vol: 0.6, fade: 0.5, channel: 'sfx', rate: 1.6 });
    else audio.stopLoop('heart', 2);

    if (this.final) this.updateFinal(dt);
    this.director.update(dt, { t: this.clock.t, hour, stage: this.ent.stage, lit: this.lit, cam: this.cam, night: this.nightN, busy: this.busy() });

    if (DEBUG && this.debugText.visible) {
      this.debugText.setText([
        `t=${this.clock.t.toFixed(0)} stage=${this.ent.stage} next=${this.an.timer.toFixed(1)}`,
        ...Object.values(this.an.active).map((a) => `cam${a.cam + 1} ${a.id} [${a.cat}] ${a.age.toFixed(0)}s`)
      ].join('\n'));
    }
  }
}

