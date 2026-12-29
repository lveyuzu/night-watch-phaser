// THE PATIENT. It never moves on a timer: only player mistakes move it closer.
// Stages 1..3 are drawn on cameras (config PATIENT_STAGES); stage 4 is the office door.
export default class EntityAI {
  constructor(stage = 0) {
    this.stage = stage;
    this.events = [];       // drained by the scene: 'moved' | 'arrived'
  }

  mistake() {
    if (this.stage >= 4) return;
    this.stage += 1;
    this.events.push(this.stage >= 4 ? 'arrived' : 'moved');
  }

  /** Survived the door: it falls back down the hall. */
  repel() { this.stage = 2; }

  drain() { return this.events.splice(0); }
}
