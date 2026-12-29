// Persistent progression: highest unlocked night and per-night best results.
const KEY = 'ward09.progress.v1';

class Progress {
  constructor() {
    this.d = { unlocked: 1, best: {}, finished: false };
    try { Object.assign(this.d, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (_) { /* ignore */ }
  }

  save() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch (_) { /* ignore */ } }

  get unlocked() { return this.d.unlocked; }
  get finished() { return this.d.finished; }

  complete(night, stats, total) {
    const prev = this.d.best[night];
    if (!prev || stats.reported > prev.reported) this.d.best[night] = { reported: stats.reported, missed: stats.missed };
    if (night < total) this.d.unlocked = Math.max(this.d.unlocked, night + 1);
    else this.d.finished = true;
    this.save();
  }

  reset() { this.d = { unlocked: 1, best: {}, finished: false }; this.save(); }
}

export default new Progress();
