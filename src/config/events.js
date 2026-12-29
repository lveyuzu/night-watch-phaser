// Per-night event scripts for the EventDirector. Timed events use `at` (seconds into
// the night); ambient events use `when(ctx)` + `chance` (per second) + `cooldown`.
// ctx = { t, hour, stage, lit, cam, night, busy }
import { CALLS, VOICE_LINES } from './story.js';
import { NIGHTS } from './game.js';

const AMBIENT = [
  // Far-off building sounds: they make the silence between them count.
  { id: 'distant', type: 'sting', when: (c) => c.hour >= 1, chance: 1 / 45, cooldown: 40 },
  // Footsteps somewhere in the building once the Patient is awake.
  { id: 'steps', type: 'steps', when: (c) => c.stage >= 1, chance: 1 / 28, cooldown: 22 },
  // The monitor browns out when it is close.
  { id: 'flicker', type: 'flicker', when: (c) => c.stage >= 2, chance: 1 / 16, cooldown: 14 },
  // Rare: it shows up on whatever feed you are watching, for a quarter of a second.
  { id: 'glimpse', type: 'glimpse', when: (c) => c.stage >= 2 && c.night >= 2 && !c.busy, chance: 1 / 50, cooldown: 70 }
];

export function eventsFor(n) {
  const night = NIGHTS[n - 1];
  const list = CALLS[n - 1].map((c, i) => ({ id: `call${i}`, type: 'call', at: c.at, who: c.who, lines: c.lines }));
  if (night.breaker) list.push({ id: 'breaker', type: 'breaker', at: night.breaker });
  if (n >= 2) {
    // The mimic: an intercom call in the guard's own voice. Answering it is a mistake.
    const len = night.hourLen * 6;
    list.push({ id: 'voice1', type: 'voice', at: Math.round(len * 0.62), line: VOICE_LINES[(n - 2) % VOICE_LINES.length] });
    if (n >= 3) list.push({ id: 'voice2', type: 'voice', at: Math.round(len * 0.82), line: VOICE_LINES[2] });
  }
  return [...list, ...AMBIENT];
}
