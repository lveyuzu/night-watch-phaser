// Every anomaly the night can produce. Overlay layers come from the baked
// manifest (tools/bake_anomalies.py), keyed by the same id. Runtime extras:
//   figure: a silhouette standing in the room       { x, y (feet), h }
//   eyes:   eye-shine that only shows in the IR beam { x, y }
//   sound:  looping audio heard only on this camera  'breath' | 'wail' | 'stalk'
//   sprites: extra images [{ key, frame, x, y, h, angle, flipX, flipY, tint, alpha,
//            blend: 'add'|'multiply', crop: [x, y, w, h] (texture px), origin: [ox, oy],
//            ir: true (only visible inside the IR beam) }]
//   layers: '<id>'  reuse another anomaly's baked overlay layers
//   flicker: true   the overlay layers and sprites stutter on and off
//   approach: [{ x, y, h }, ...]   the figure steps closer each time you look away
// `cat` must match a category id in config/game.js.

export const ANOMALIES = [
  // CAM 01  WARD 09
  { id: 'ward_windows', cam: 0, cat: 'light', text: 'the windows have gone black' },
  { id: 'ward_door', cam: 0, cat: 'door', text: 'the far doorway is shut' },
  { id: 'ward_stand', cam: 0, cat: 'object', text: 'a second bedside cabinet' },
  { id: 'ward_lamp', cam: 0, cat: 'object', text: 'the ceiling lamp is gone' },
  { id: 'ward_cup', cam: 0, cat: 'object', text: 'the cup on the cabinet is gone' },
  { id: 'ward_figure', cam: 0, cat: 'figure', text: 'someone standing in the doorway', figure: { x: 535, y: 264, h: 114 } },
  { id: 'ward_eyes', cam: 0, cat: 'figure', text: 'something under the far bed', eyes: { x: 688, y: 330 } },
  { id: 'ward_bed', cam: 0, cat: 'figure', text: 'someone lying in the far bed', sprites: [{ key: 'silhouette', x: 672, y: 280, h: 200, angle: -76, tint: 0x070909, alpha: 1, origin: [0.5, 0.5] }] },
  { id: 'ward_stain', cam: 0, cat: 'object', text: 'a dark stain on the mattress' },
  { id: 'ward_writing', cam: 0, cat: 'object', text: 'writing on the wall', sprites: [{ key: 'scrawl-me', x: 772, y: 196, h: 84, angle: -5, alpha: 0.9, blend: 'multiply' }] },
  { id: 'ward_breath', cam: 0, cat: 'audio', text: 'breathing on the ward microphone', sound: 'breath' },

  // CAM 02  EAST CORRIDOR
  { id: 'corr_lamp', cam: 1, cat: 'light', text: 'the end-of-corridor lamp is out' },
  { id: 'corr_slit', cam: 1, cat: 'light', text: 'the office light on the left went out' },
  { id: 'corr_walllamp', cam: 1, cat: 'light', text: 'the wall lamps are off' },
  { id: 'corr_door', cam: 1, cat: 'door', text: 'the side door is open' },
  { id: 'corr_figure', cam: 1, cat: 'figure', text: 'a figure at the end of the corridor', figure: { x: 487, y: 336, h: 92 } },
  { id: 'corr_eyes', cam: 1, cat: 'figure', text: 'eyes in the dark by the left wall', eyes: { x: 214, y: 252 } },
  { id: 'corr_flicker', cam: 1, cat: 'light', text: 'the corridor lamp is flickering', layers: 'corr_lamp', flicker: true },
  { id: 'corr_ceiling', cam: 1, cat: 'figure', text: 'something on the ceiling', sprites: [{ key: 'silhouette', x: 452, y: 128, h: 105, flipY: true, tint: 0x080b0a, alpha: 0.95, origin: [0.5, 0] }] },
  { id: 'corr_approach', cam: 1, cat: 'figure', text: 'a figure walking up the corridor', approach: [{ x: 487, y: 336, h: 92 }, { x: 476, y: 392, h: 160 }, { x: 452, y: 470, h: 270 }, { x: 430, y: 560, h: 430 }] },
  { id: 'corr_steps', cam: 1, cat: 'audio', text: 'footsteps with nobody in frame', sound: 'stalk' },

  // CAM 03  NURSES HALL
  { id: 'hall_sky', cam: 2, cat: 'light', text: 'the skylight has gone dark' },
  { id: 'hall_lamp2', cam: 2, cat: 'light', text: 'the far pendant lamp is out' },
  { id: 'hall_backdoor', cam: 2, cat: 'door', text: 'the far door has closed' },
  { id: 'hall_sign', cam: 2, cat: 'object', text: 'the notice on the wall is gone' },
  { id: 'hall_bottles', cam: 2, cat: 'object', text: 'the bottles on the floor are gone' },
  { id: 'hall_figure', cam: 2, cat: 'figure', text: 'someone in the far doorway', figure: { x: 503, y: 398, h: 70 } },
  { id: 'hall_eyes', cam: 2, cat: 'figure', text: 'eyes behind the left door', eyes: { x: 182, y: 300 } },
  { id: 'hall_peek', cam: 2, cat: 'figure', text: 'someone behind the right pillar', sprites: [{ key: 'silhouette', x: 563, y: 432, h: 200, tint: 0x090c0b, alpha: 0.95, crop: [0, 0, 112, 419] }] },
  { id: 'hall_red', cam: 2, cat: 'light', text: 'a red light in the far doorway', sprites: [{ key: 'beam', x: 503, y: 372, h: 150, tint: 0xd23a2c, alpha: 0.55, blend: 'add', origin: [0.5, 0.5] }] },
  { id: 'hall_stain', cam: 2, cat: 'object', text: 'something seeping down the back wall' },
  { id: 'hall_writing', cam: 2, cat: 'object', text: 'writing on the wall', sprites: [{ key: 'scrawl-in', x: 300, y: 240, h: 64, angle: 3, alpha: 0.95, blend: 'multiply' }] },
  { id: 'hall_wail', cam: 2, cat: 'audio', text: 'a voice in the pipes', sound: 'wail' },

  // CAM 04  WASHROOM
  { id: 'wash_lamp', cam: 3, cat: 'light', text: 'the washroom light is off' },
  { id: 'wash_stall', cam: 3, cat: 'door', text: 'the stall door is open' },
  { id: 'wash_radiator', cam: 3, cat: 'object', text: 'the radiator is gone' },
  { id: 'wash_figure', cam: 3, cat: 'figure', text: 'someone standing by the bath', figure: { x: 388, y: 302, h: 160 } },
  { id: 'wash_eyes', cam: 3, cat: 'figure', text: 'something inside the stall', eyes: { x: 716, y: 236 } },
  { id: 'wash_flicker', cam: 3, cat: 'light', text: 'the washroom tube is flickering', layers: 'wash_lamp', flicker: true },
  { id: 'wash_face', cam: 3, cat: 'figure', text: 'a face in the stall', sprites: [{ key: 'knocker', x: 716, y: 262, h: 130, tint: 0x8e9893, ir: true, crop: [160, 0, 314, 313] }] },
  { id: 'wash_seep', cam: 3, cat: 'object', text: 'something seeping down the tiles' },
  { id: 'wash_breath', cam: 3, cat: 'audio', text: 'breathing in the stalls', sound: 'breath' }
];

export const byId = Object.fromEntries(ANOMALIES.map((a) => [a.id, a]));
