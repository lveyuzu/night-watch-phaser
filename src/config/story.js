// Words. Kept apart from logic so the writing can be edited on its own.

export const BRIEFING = [
  ['WATCH', 'Four cameras. Learn how each room looks. Things will change.'],
  ['REPORT  [R]', 'Pick what changed: OBJECT, LIGHT, DOOR, FIGURE or AUDIO. Wrong guesses lock the console.'],
  ['IR LAMP  [F]', 'Aim with the mouse. Some things only show in infrared. The cell drains.'],
  ['RECHARGE  [C]', 'Hit SPACE in the band three times to calibrate the cell.'],
  ['THE PATIENT', 'A pale veiled figure. Every miss or false report brings it one room closer. It is not an anomaly. Do not report it.']
];

export const NIGHT_INTRO = [
  { title: 'NIGHT 1', sub: 'Orientation', line: 'The day guard left a note: "Remember the rooms. That is the whole job."' },
  { title: 'NIGHT 2', sub: 'The building listens', line: 'New rule from administration: listen to the cameras as well as watching them.' },
  { title: 'NIGHT 3', sub: 'Residual', line: 'Your name is already on tomorrow\'s rota. In someone else\'s handwriting.' }
];

// New rules shown on the briefing card for nights after the first.
export const NIGHT_RULES = [
  [],
  [['AUDIO', 'Rooms can make sounds. A mic meter shows on the feed when one does.'],
   ['BREAKER  [B]', 'If the power trips, walk the corridor and reset it. Do not run in the dark.'],
   ['INTERCOM', 'If it speaks with your voice, do not answer. Let it ring out.']],
  [['THE PATIENT', 'It is awake from the start tonight.'],
   ['THE DOOR  [D]', 'Three knocks means seal the door. Anything else means stay silent.']]
];

export const HOUR_LINES = [
  [null, 'Hour two. The heating pipes are ticking.', 'The rooms look the same. Make sure they are.', null, 'Two hours left.', 'Almost morning.'],
  [null, 'The hall microphone is picking up something under the floor.', null, 'Somebody keeps flushing in the washroom.', 'The cabinet in Ward 09 was never there. Was it?', 'Last hour.'],
  [null, 'All four cameras recorded you sitting at this desk. Before your shift.', 'Do not look at the corridor for too long.', null, 'It knows the layout better than you now.', 'Hold on.']
];

// Phone calls: `at` is seconds into the night. Lines are typed out when answered.
export const CALLS = [
  [
    { at: 40, who: 'DAY GUARD', lines: ['Hey. You found the desk. Good.', 'Every camera has a normal. Learn it in the first hour.', 'Something changes, you report it. Pick the right box or the system rejects it.', 'And do not report the patient. It is not an "anomaly". It is a resident.'] },
    { at: 210, who: 'DAY GUARD', lines: ['Still there? Good.', 'If you hear three knocks on the door, seal it. Fast.', 'Do not ask me how I know.'] }
  ],
  [
    { at: 30, who: 'DAY GUARD', lines: ['Night two. You are doing better than the last one.', 'The mics are live tonight. If a room is breathing, that counts.', 'The breaker trips around three. The panel is at the end of the east corridor.', 'Keep your light on it when you walk back. It does not like the light.'] },
    { at: 290, who: 'UNKNOWN', lines: ['...', 'Is this the security desk?', 'I am calling from the security desk.'] }
  ],
  [
    { at: 25, who: 'DAY GUARD', lines: ['They told me you quit.', 'I said you did not. They showed me your letter.', 'It is in your handwriting. Dated tomorrow.', 'Just get to six.'] },
    { at: 250, who: 'DAY GUARD', lines: ['Listen to me. The thing on the intercom.', 'It learns your voice from the calls you answer.', 'That is why I stopped calling the last guard.', '...I should hang up.'] }
  ]
];

export const VOICE_LINES = [
  'It is me. Open the door. It is cold out here.',
  'Pick up. I can see you on the monitor.',
  'I finished my shift. Let me in.'
];

export const NIGHT_END = [
  ['The day guard is late.', 'The coffee in the break room is still warm.', 'Nobody has been in the break room.'],
  ['The incident log shows four reports.', 'You filed eleven.', 'The other seven are in the archive. Dated 1994.'],
  ['The replacement arrives early.', 'His badge reads your name.', 'He has your face.', 'The incident log lists no events.']
];

export const DEATH = {
  missed: 'Containment failed. The guard stopped reporting.',
  knock: 'The guard did not seal the door after the knocks.',
  voice: 'The guard answered the intercom. It was using their voice.',
  patrol: 'Caught in the east corridor in the dark.',
  breaker: 'The guard went into the corridor while it was in Ward 09.'
};
