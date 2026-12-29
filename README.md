# NIGHT SHIFT: WARD 09

A surveillance-horror game built with Phaser 3 and Vite (JavaScript).

You are the night guard at Saint Aldric Psychiatric Hospital, 1998. You watch four camera feeds from midnight to six and report anything that changes. Every mistake brings *the Patient* one room closer to your door.

**Play:** https://night-watch-phaser-deployment.vercel.app

## Run

```bash
npm install
npm run dev       # http://127.0.0.1:5173
npm run build     # production build in dist/
```

## How to play

Learn how each room looks. When something changes, open **REPORT** and pick what changed:

| Category | Examples |
| --- | --- |
| OBJECT | something moved, went missing, or appeared |
| LIGHT | a lamp, window or skylight changed |
| DOOR | a door or doorway opened or shut |
| FIGURE | someone in the room, or eyes in the dark (IR only) |
| AUDIO | the room's microphone is picking up a sound (night 2+) |

- **Correct report:** the room returns to normal.
- **Wrong category:** the console locks for a few seconds.
- **False report or missed anomaly:** the Patient advances one room (hall → corridor → ward → your door).
- **At the door:** if it knocks three times, **seal the door**. If the intercom speaks in your voice, **do not answer**.
- **The IR lamp:** some anomalies only show inside its beam. The lamp drains its battery cell, and you recharge the cell with a three-hit timing test.
- **The breaker (night 2+):** when it trips, every feed goes dark. Walk the east corridor in first person and reset it. Something follows you back. Keep your torch on it.

Three nights, each longer and harsher. Progress and settings are saved in the browser.

### Controls

| Key | Action |
| --- | --- |
| 1-4 | switch camera |
| R, then 1-5 | report (pick category) |
| F / mouse | IR lamp on/off / aim |
| C, then SPACE | recharge the cell (or click the feed) |
| D | seal the office door |
| T / X | answer / ignore the phone or intercom |
| B | go to the breaker (when tripped) |
| W, E, SPACE | patrol: walk, reset breaker, turn around |
| ESC | pause (settings: volume ×3, screen shake, CRT effects, fullscreen) |

## Project layout

```
src/
  config/      game.js (all tuning), anomalies.js, events.js, story.js (all writing),
               anomaly-layers.json (generated)
  systems/     AnomalyManager, EntityAI, EventDirector, GameClock, PowerManager,
               AudioManager, Settings, Progress  (logic, no rendering)
  office/      CameraFeed, Hud, ReportPanel, Recharge  (Office scene parts)
  ui/          theme.js (text, buttons, menus), Fx (CRT layer), SettingsPanel
  scenes/      Boot, Menu, Office, Patrol, GameOver
tools/         asset build scripts (below)
art-source/    unused source art kept out of the build
```

Nights, events and anomalies are data. To add an anomaly, add a bake entry in `tools/bake_anomalies.py` (if it needs a photo overlay), run it, and add a line to `src/config/anomalies.js`. Timed and ambient horror events go in `src/config/events.js` and are run by `EventDirector`.

### Asset tools

| Script | Builds |
| --- | --- |
| `python3 tools/bake_anomalies.py` | `public/assets/anomalies/*.png` and `src/config/anomaly-layers.json`, cut from the camera photos (needs Pillow) |
| `python3 tools/build_audio.py` | every file in `public/assets/audio/` (needs numpy, scipy, ffmpeg; downloads the CC0 sources once) |
| `node tools/osd-icons.cjs <codixel>/core/pixel.js public/assets/ui/osd-icons.png` | the 16×16 pixel OSD icon sheet |

### Debug

Open with `?debug` to enable: **J** cycles anomalies on the current camera, **K** skips a minute, **M** forces a mistake, **H** toggles the state readout.

## Credits

See [AUDIO_SOURCES.md](./AUDIO_SOURCES.md) for sound and font licenses. The camera photos, silhouette, jumpscare and knocking-camera images came with the original project; the Patient is a veiled figure from an 1872 public-domain spirit photograph (The Met, CC0), cut out by `tools/bake_anomalies.py`; the face cut from the knocking-camera image (`assets/entity/patient.png`) appears only in close-up death scenes. The old drawn creature is kept in `art-source/unused/` and is no longer used.
