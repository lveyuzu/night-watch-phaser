// Persistent player settings (localStorage), with change listeners.
const KEY = 'ward09.settings.v2';
const DEFAULTS = { master: 0.8, sfx: 1, ambience: 0.75, shake: true, effects: 'full' };
export const EFFECT_LEVELS = ['full', 'reduced', 'off'];

class Settings {
  constructor() {
    this.v = { ...DEFAULTS };
    this.subs = new Set();
    try { Object.assign(this.v, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (_) { /* private mode */ }
    if (!EFFECT_LEVELS.includes(this.v.effects)) this.v.effects = DEFAULTS.effects;
  }

  get(k) { return this.v[k]; }

  set(k, value) {
    this.v[k] = value;
    try { localStorage.setItem(KEY, JSON.stringify(this.v)); } catch (_) { /* ignore */ }
    this.subs.forEach((fn) => fn(k, value));
  }

  /** Returns an unsubscribe function: call it on scene shutdown. */
  on(fn) { this.subs.add(fn); return () => this.subs.delete(fn); }

  /** 1 = full CRT treatment, 0.5 = reduced, 0 = off. */
  get fx() { return this.v.effects === 'full' ? 1 : this.v.effects === 'reduced' ? 0.5 : 0; }
}

export default new Settings();
