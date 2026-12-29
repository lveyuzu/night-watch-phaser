// Single authoritative night clock. Only advances when update() is called,
// so pausing is simply not calling it.
export default class GameClock {
  constructor(hourLen = 60) { this.t = 0; this.hourLen = hourLen; this.len = hourLen * 6; }
  update(dt) { this.t += dt; }
  get hour() { return Math.min(6, Math.floor(this.t / this.hourLen)); }
  get done() { return this.t >= this.len; }
  /** In-world minutes since midnight. */
  get minutes() { return Math.min(360, (this.t / this.len) * 360); }
  label() {
    const m = Math.floor(this.minutes), h = Math.floor(m / 60);
    return `${h === 0 ? 12 : h}:${String(m % 60).padStart(2, '0')} AM`;
  }
  /** Camera timestamp, e.g. 02:41:07 */
  stamp() {
    const s = Math.floor(this.minutes * 60);
    const p = (v) => String(v).padStart(2, '0');
    return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
  }
}
