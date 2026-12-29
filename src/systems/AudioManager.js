// Central audio. Wraps Phaser's global sound manager with two channels
// (sfx, ambience), named loops with fades, stereo pan and settings persistence.
// All files are local (public/assets/audio), built by tools/build_audio.py.
import settings from './Settings.js';

export const SOUNDS = [
  'amb_drone', 'amb_hum', 'amb_hiss', 'switch', 'static', 'static_long', 'click', 'stamp', 'buzz', 'breaker',
  'step1', 'step2', 'step3', 'step4', 'step5', 'step6', 'stalk1', 'stalk2', 'stalk3',
  'door', 'groan', 'swell', 'knock', 'phone', 'intercom', 'breath', 'wail', 'heart', 'stinger', 'dawn'
];

class AudioManager {
  constructor() {
    this.game = null;
    this.loops = new Map();   // id -> { snd, base, channel, target, rate }
  }

  attach(game) {
    if (this.game) return;
    this.game = game;
    this.applyMaster();
    settings.on(() => this.refresh());
    // Fades run off the game clock so they work across scenes.
    game.events.on('step', (_t, delta) => this.tick(delta / 1000));
  }

  get sm() { return this.game?.sound; }

  chan(channel) { return channel === 'ambience' ? settings.get('ambience') : settings.get('sfx'); }

  applyMaster() { if (this.sm) this.sm.volume = settings.get('master'); }

  refresh() {
    this.applyMaster();
    for (const l of this.loops.values()) l.snd.setVolume(l.cur * this.chan(l.channel));
  }

  /** One-shot. opts: vol, rate, detune, pan (-1..1), delay (s). */
  play(key, opts = {}) {
    if (!this.sm || !this.game.cache.audio.exists(key)) return null;
    const { vol = 1, rate = 1, detune = 0, pan = 0, delay = 0, channel = 'sfx' } = opts;
    const snd = this.sm.add(key);
    snd.once('complete', () => snd.destroy());
    snd.play({ volume: vol * this.chan(channel), rate, detune, delay });
    if (pan && snd.setPan) snd.setPan(Math.max(-1, Math.min(1, pan)));
    return snd;
  }

  /** Random one of step1..6 or stalk1..3. */
  step(opts = {}) { return this.play(`step${1 + Math.floor(Math.random() * 6)}`, { rate: 0.94 + Math.random() * 0.12, ...opts }); }
  stalk(opts = {}) { return this.play(`stalk${1 + Math.floor(Math.random() * 3)}`, { rate: 0.95 + Math.random() * 0.1, ...opts }); }
  click(vol = 0.5) { return this.play('click', { vol, rate: 0.9 + Math.random() * 0.2 }); }

  /** Start (or retarget) a named loop. Fades over `fade` seconds. */
  loop(id, key, opts = {}) {
    if (!this.sm || !this.game.cache.audio.exists(key)) return;
    const { vol = 1, fade = 1, channel = 'ambience', rate = 1, pan = 0 } = opts;
    let l = this.loops.get(id);
    if (l && l.key !== key) { l.snd.destroy(); this.loops.delete(id); l = null; }
    if (!l) {
      const snd = this.sm.add(key, { loop: true });
      snd.play({ volume: 0, rate });
      l = { snd, key, cur: 0, base: vol, target: vol, channel, speed: 0 };
      this.loops.set(id, l);
    }
    l.target = vol;
    l.speed = fade > 0 ? Math.abs(l.target - l.cur) / fade : Infinity;
    l.kill = false;
    if (rate !== l.snd.rate) l.snd.setRate(rate);
    if (l.snd.setPan) l.snd.setPan(pan);
    if (!fade) { l.cur = vol; l.snd.setVolume(vol * this.chan(channel)); }
  }

  /** Fade a loop to `vol` (0 removes it when fade completes if kill). */
  fadeLoop(id, vol, fade = 1, kill = false) {
    const l = this.loops.get(id);
    if (!l) return;
    l.target = vol;
    l.speed = fade > 0 ? Math.abs(l.target - l.cur) / fade : Infinity;
    l.kill = kill;
  }

  stopLoop(id, fade = 0.6) { this.fadeLoop(id, 0, fade, true); }

  stopAll(fade = 0.4) { for (const id of this.loops.keys()) this.stopLoop(id, fade); }

  setRate(id, rate) { const l = this.loops.get(id); if (l) l.snd.setRate(rate); }

  pauseAll(paused) {
    for (const l of this.loops.values()) {
      if (paused && l.snd.isPlaying) l.snd.pause();
      else if (!paused && l.snd.isPaused) l.snd.resume();
    }
  }

  tick(dt) {
    for (const [id, l] of this.loops) {
      if (l.cur !== l.target) {
        const step = l.speed === Infinity ? Infinity : l.speed * dt;
        l.cur = l.cur < l.target ? Math.min(l.target, l.cur + step) : Math.max(l.target, l.cur - step);
        l.snd.setVolume(l.cur * this.chan(l.channel));
      }
      if (l.kill && l.cur <= 0) { l.snd.destroy(); this.loops.delete(id); }
    }
  }
}

export default new AudioManager();
