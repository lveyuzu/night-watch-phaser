# Sound, fonts and asset credits

All audio ships in `public/assets/audio/` and is built by `tools/build_audio.py`. Nothing streams from a third-party site at runtime.

## Recorded sources (CC0, OpenGameArt)

| Source | Creator | Used for |
| --- | --- | --- |
| [Footsteps](https://opengameart.org/content/footsteps-0) | GboxMikeFozzy | `step1-6` (guard); slowed and reverbed into `stalk1-3` (the Patient) |
| [Door Open SFX](https://opengameart.org/content/door-open-sfx) | Oiboo | `door`; slowed into `groan` and reversed into `swell` |
| [Female high-pitched scream SFX](https://opengameart.org/content/female-high-pitched-scream-sfx) | WuxiaScrub | slowed and filtered into the distant `wail` |
| [Ambient horror](https://opengameart.org/content/ambient-horror) | techiew | `amb_drone` |

CC0 requires no attribution. These credits are kept anyway.

## Recorded sources (CC-BY 3.0, attribution required)

| Source | Creator | Used for |
| --- | --- | --- |
| [25 spooky sound effects](https://opengameart.org/content/25-spooky-sound-effects) | bart (http://opengameart.org) | `stinger` (jumpscare): `scream2.wav` (1.5 s from 0.25 s in) with `doorslam.wav` on the impact; trimmed, levelled and faded only |

License: [CC-BY 3.0](https://creativecommons.org/licenses/by/3.0/). The author asks that the credit include a link back to http://opengameart.org. This credit must ship with the game; it is also shown in HOW TO PLAY.

## Synthesized in `tools/build_audio.py`

`amb_hum` (fluorescent/mains hum), `amb_hiss` (tape hiss), `switch`, `static`, `static_long`, `click`, `stamp`, `buzz`, `breaker`, `knock`, `phone` (bell), `intercom`, `breath`, `heart`, `dawn`. These are original to this project.

## Fonts

- **VT323** by Peter Hull. SIL Open Font License 1.1. See `public/assets/fonts/VT323-OFL.txt`.
- **Special Elite** by Astigmatic. Apache License 2.0. See `public/assets/fonts/SpecialElite-LICENSE.txt`.

## Art

- The four camera photos, `silhouette.png`, `jumpscare.png` and `knockingcamera.png` came with the original project and are unchanged. Anomaly overlays, stains and the Patient cut-out are made from those images by `tools/bake_anomalies.py`.
- **The Patient (resident)** is the veiled "spirit" figure from Frederick Hudson's *Album of Spirit Photographs* (1872), [The Metropolitan Museum of Art, DP204723](https://commons.wikimedia.org/wiki/File:-Album_of_Spirit_Photographs-_MET_DP204723.jpg), Open Access, CC0. `tools/bake_anomalies.py` downloads the scan, cuts the figure out along a hand-traced outline and shades it (`public/assets/entity/resident.png`). The woman from `knockingcamera.png` now appears only in close-up death scenes.
- The OSD icon sheet (`public/assets/ui/osd-icons.png`) is original pixel art, drawn with the codixel tool (`tools/osd-icons.cjs`).
- The HorrorSciFi facility pack is no longer used in game. It is kept in `art-source/facility/`. Keep the pack's own license with it if you ever ship it.
