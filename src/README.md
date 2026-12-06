# src/ — the game modules

Every file here is a plain ES module. `tools/build.py` concatenates them (in
the order listed below) into `dist/index.html`, so there is no runtime module
loader and no network requests when playing.

## Module order and responsibilities

The build reads the modules in this order; each one only depends on the ones
above it.

| # | Module | Role | Ported from |
| --- | --- | --- | --- |
| 1 | `gfxdata.js` | **generated** — sprites, font glyphs, title-screen RLE, palettes table | `vendor/cgagrafx.java`, `vendor/alpha.java` |
| 2 | `melodies.js` | **generated** — three tunes as `[frequency_hz, duration_units]` | `vendor/Sound.java` |
| 3 | `Pc.js` | 320×200 2-bit framebuffer, palette handling, blitting to `ImageData` | `Pc.java` |
| 4 | `Sprite.js` | sprite slots, movement, collision detection | `Sprite.java` |
| 5 | `Drawing.js` | field blobs, sprites, text | `Drawing.java` |
| 6 | `Input.js` | keyboard state machine, key repeat logic | `Input.java` |
| 7 | `Music.js` | Web Audio sequencer (lookahead scheduler, ADSR voices) | new |
| 8 | `Sound.js` | SFX synthesis + music bus, `music()` / `musicoff()` | `Sound.java` |
| 9 | `Bags.js` | gold bags: pushing, falling, breaking | `Bags.java` |
| 10 | `Monster.js` | Nobbin/Hobbin AI, spawning, death | `Monster.java` |
| 11 | `Scores.js` | scoring, bonus lives, high-score table | `Scores.java` |
| 12 | `Main.js` | level progression, life loss, `play()` loop | `Main.java` |
| 13 | `Digger.js` | central game object, state machine, per-frame update | `Digger.java` |
| 14 | `driver.js` | DOM wiring, UI controls, `requestAnimationFrame` loop | new |

## Dev-only files

These are **not** part of the bundle:

* `index.dev.html` — unbundled page that loads `driver.js` as a module
* `dev.css` — styles for the above (mirrors the production CSS)

Use them via `python tools/dev-server.py`.

## Conventions

* All state lives on class instances; there are no globals except
  `window.__diggerGame`, which `driver.js` exposes purely for debugging.
* Fixes that diverge from the Java original must be commented with the reason
  (see `Main.randno` — 32-bit overflow via `Math.imul`).
