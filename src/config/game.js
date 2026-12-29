// Central tuning for WARD 09. Gameplay numbers live here, not in scenes.

export const W = 960;
export const H = 540;

export const FONT = '"VT323", "Lucida Console", monospace';      // CCTV on-screen display
export const PAPER_FONT = '"Special Elite", "Courier New", monospace'; // typed reports

// One palette for the whole game: cold phosphor on black, one warning red, one amber.
export const C = {
  ink: '#d6e2dc',
  dim: '#8aa299',
  faint: '#56685f',
  amber: '#e0b872',
  red: '#d9554a',
  green: '#8fc0aa',
  black: 0x030606,
  panel: 0x070c0b,
  line: 0x3d554d,
  lineHi: 0xb9cdc5,
  redN: 0xc0392b,
  amberN: 0xe0b872,
  greenN: 0x8fc0aa,
  inkN: 0xd6e2dc
};

export const CAMS = [
  { name: 'WARD 09', short: 'WARD' },
  { name: 'EAST CORRIDOR', short: 'CORR' },
  { name: 'NURSES HALL', short: 'HALL' },
  { name: 'WASHROOM', short: 'WASH' }
];

// Report categories, in key order 1..5. `icon` is a frame in the OSD icon sheet.
export const CATEGORIES = [
  { id: 'object', label: 'OBJECT', icon: 'object', hint: 'moved, missing or extra' },
  { id: 'light', label: 'LIGHT', icon: 'light', hint: 'a light changed' },
  { id: 'door', label: 'DOOR', icon: 'door', hint: 'a door or doorway changed' },
  { id: 'figure', label: 'FIGURE', icon: 'figure', hint: 'someone is there' },
  { id: 'audio', label: 'AUDIO', icon: 'audio', hint: 'the room is making a sound' }
];

export const ICONS = ['lamp', 'battery', 'phone', 'speaker', 'lock', 'camera', 'object', 'light', 'door', 'figure', 'audio', 'warning'];

export const LAMP = {
  drain: 1.55,          // % per second while on
  lowAt: 20,            // beam narrows and HUD warns below this
  beam: 250,            // radius in px
  ambientDark: 0.5,     // how dark the feed is outside the beam (0..1)
  recharge: { gains: [0, 8, 18, 30], cooldown: 16, speed: 360, bar: 320, zone: 54 }
};

export const REPORT = {
  transmit: 1.4,        // seconds spent "transmitting" a report
  wrongLock: 4,         // seconds the report button is locked after a wrong category
  falseLock: 2
};

export const DOOR = { sealTime: 6, cooldown: 14 };

// Patient: stage 0 = dormant; 1..3 on camera; 4 = at the office door.
// Each stage is drawn on one camera, getting closer to the office.
export const PATIENT_STAGES = [
  null,
  // The Patient (the resident): a pale veiled figure, always the same shape so it is never
  // mistaken for an anomaly. Far doorway, mid corridor, then standing between the beds.
  { cam: 2, x: 503, y: 404, h: 82, alpha: 0.85, tint: 0xb4bdb9 },
  { cam: 1, x: 420, y: 478, h: 200, alpha: 0.78, tint: 0x8d9793 },
  { cam: 0, x: 600, y: 520, h: 330, alpha: 0.75, tint: 0x7f8985 }
];
export const PATIENT_MOVES = [
  '',
  'Something is moving in the nurses hall.',
  'Footsteps in the east corridor. Slow ones.',
  'It is in Ward 09. That is the room next to yours.',
  ''
];

// Nights get longer, faster and add rules. `cats` limits which anomaly categories spawn.
export const NIGHTS = [
  {
    n: 1, hourLen: 52, spawn: [13, 18], first: 18, life: 46, maxActive: 2,
    cats: ['object', 'light', 'door', 'figure'],
    breaker: null, final: ['knock'], patientCalm: true
  },
  {
    n: 2, hourLen: 58, spawn: [13, 18], first: 10, life: 38, maxActive: 3,
    cats: ['object', 'light', 'door', 'figure', 'audio'],
    breaker: 200, final: ['knock', 'voice'], patientCalm: false
  },
  {
    n: 3, hourLen: 62, spawn: [10, 14], first: 8, life: 32, maxActive: 3,
    cats: ['object', 'light', 'door', 'figure', 'audio'],
    breaker: 150, final: ['knock', 'voice'], patientCalm: false, startStage: 1
  }
];

export const PATROL = {
  walk: 0.075,          // corridor progress per second while walking
  stalkSpeed: 0.05,     // how fast it closes in while not lit
  litPush: 0.06,        // how fast the light pushes it back while you look at it
  startGap: 0.55,       // distance between you and it when the return starts
  vanish: { x: 487, y: 300 }
};
