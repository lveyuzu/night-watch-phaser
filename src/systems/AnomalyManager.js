// Spawns anomalies from the configured pool and judges reports.
// Pure logic: no Phaser objects, so the scene owns all presentation.
import { ANOMALIES } from '../config/anomalies.js';

export default class AnomalyManager {
  /** night: a NIGHTS entry from config/game.js */
  constructor(night) {
    this.night = night;
    this.active = {};             // cam -> { ...def, age }
    this.timer = night.first;
    this.recent = [];             // last ids, avoided when picking
    this.spawned = [];            // drained by the scene for cues
    this.pool = ANOMALIES.filter((a) => night.cats.includes(a.cat));
    this.suspended = false;       // breaker down: nothing new appears
  }

  get count() { return Object.keys(this.active).length; }

  /** force: { id } spawns that anomaly regardless of limits (debug / scripted events). */
  spawn(hour, viewing, force = null) {
    if (force) {
      const def = this.pool.find((a) => a.id === force.id);
      if (!def) return null;
      const a = { ...def, age: 0 };
      this.active[a.cam] = a;
      this.spawned.push(a);
      return a;
    }
    const free = [0, 1, 2, 3].filter((c) => !this.active[c]);
    if (!free.length || this.count >= this.night.maxActive) return null;
    // Prefer a camera the player is not looking at: changes happen off-screen.
    const offscreen = free.filter((c) => c !== viewing);
    const cams = offscreen.length ? offscreen : free;
    const cam = cams[Math.floor(Math.random() * cams.length)];
    let pool = this.pool.filter((a) => a.cam === cam && !this.recent.includes(a.id));
    // Early hours lean on the obvious changes; eyes and sounds come later.
    const plain = pool.filter((a) => !a.eyes);
    if (hour < 2 && plain.length) pool = plain;
    // Vary what the player is looking for: avoid the category that spawned last.
    const fresh = pool.filter((a) => a.cat !== this.lastCat);
    if (fresh.length) pool = fresh;
    if (!pool.length) pool = this.pool.filter((a) => a.cam === cam);
    if (!pool.length) return null;
    const a = { ...pool[Math.floor(Math.random() * pool.length)], age: 0 };
    this.active[cam] = a;
    this.lastCat = a.cat;
    this.recent.push(a.id);
    if (this.recent.length > 6) this.recent.shift();
    this.spawned.push(a);
    return a;
  }

  /** Returns anomalies that expired unreported this frame. */
  update(dt, hour, viewing) {
    const missed = [];
    for (const cam of Object.keys(this.active)) {
      const a = this.active[cam];
      a.age += dt;
      // An approaching figure only moves while nobody is watching its camera.
      if (a.approach && Number(cam) !== viewing) {
        a.stepT = (a.stepT || 0) + dt;
        if (a.stepT > 7 && (a.step || 0) < a.approach.length - 1) { a.step = (a.step || 0) + 1; a.stepT = 0; }
      }
      if (a.age >= this.night.life) { missed.push(a); delete this.active[cam]; }
    }
    if (this.suspended) return missed;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.spawn(hour, viewing);
      const [lo, hi] = this.night.spawn;
      // Gaps shrink a little each hour.
      this.timer = (lo + Math.random() * (hi - lo)) * (1 - hour * 0.04);
    }
    return missed;
  }

  /** 'correct' | 'wrong' (anomaly there, wrong category) | 'false' (nothing there) */
  judge(cam, cat) {
    const a = this.active[cam];
    if (!a) return { result: 'false' };
    if (a.cat !== cat) return { result: 'wrong', a };
    delete this.active[cam];
    return { result: 'correct', a };
  }

  clear(cam) { delete this.active[cam]; }
}
