// A small, reusable horror-event scheduler. Events are data:
//   { id, at: seconds }                       fire once at a time
//   { id, when: (ctx) => bool, cooldown, chance, once }   conditional, re-arming
// and a handler per `type` supplied by the scene, so event content stays in config
// and presentation stays in the scene. A handler may return 'retry' when the
// moment is wrong (player busy): timed events then re-fire `retry` seconds later.
export default class EventDirector {
  constructor(handlers) {
    this.handlers = handlers;   // type -> (event, ctx) => void
    this.queue = [];
    this.cool = new Map();
    this.done = new Set();
  }

  add(events) {
    for (const e of events) this.queue.push({ ...e });
    this.queue.sort((a, b) => (a.at ?? Infinity) - (b.at ?? Infinity));
  }

  update(dt, ctx) {
    for (const [id, t] of this.cool) this.cool.set(id, t - dt);
    for (const e of this.queue) {
      if (this.done.has(e)) continue;
      if (e.at !== undefined) {
        if (ctx.t < e.at) continue;
      } else {
        if ((this.cool.get(e.id) || 0) > 0) continue;
        if (e.when && !e.when(ctx)) continue;
        if (e.chance !== undefined && Math.random() > e.chance * dt) continue;
        this.cool.set(e.id, e.cooldown ?? 20);
      }
      const fn = this.handlers[e.type];
      const r = fn ? fn(e, ctx) : null;
      if (r === 'retry' && e.at !== undefined) { e.at = ctx.t + (e.retry ?? 10); continue; }
      if (e.at !== undefined || e.once) this.done.add(e);
    }
  }
}
