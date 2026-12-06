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
| 3 | `RendererHD.js` | Full HD 1920×1080 32-bit RGBA procedural soil/tunnel & vector sprite renderer | new |
| 4 | `Pc.js` | 320×200 logical framebuffer, palette handling, HD layer tracking | `Pc.java` |
| 5 | `Sprite.js` | sprite slots, movement, collision detection | `Sprite.java` |
| 6 | `Drawing.js` | field blobs, sprites, text | `Drawing.java` |
| 7 | `Input.js` | keyboard state machine, key repeat logic | `Input.java` |
| 8 | `Music.js` | Web Audio sequencer (lookahead scheduler, ADSR voices) | new |
| 9 | `Sound.js` | SFX synthesis + music bus, `music()` / `musicoff()` | `Sound.java` |
| 10 | `Bags.js` | gold bags: pushing, falling, breaking | `Bags.java` |
| 11 | `Monster.js` | Nobbin/Hobbin AI, spawning, death | `Monster.java` |
| 12 | `Scores.js` | scoring, bonus lives, high-score table | `Scores.java` |
| 13 | `Main.js` | level progression, life loss, `play()` loop | `Main.java` |
| 14 | `Digger.js` | central game object, state machine, per-frame update | `Digger.java` |
| 15 | `driver.js` | DOM wiring, UI controls, `requestAnimationFrame` loop | new |

## Dev-only files

These are **not** part of the bundle:

* `index.dev.html` — unbundled page that loads `driver.js` as a module
* `dev.css` — styles for the above (mirrors the production CSS)

Use them via `python tools/dev-server.py`.

## Rendering architecture

Gameplay runs on the original 320×200 logical grid and is never scaled or
re-interpreted. The framebuffer in `Pc.pixels` is still maintained because the
game logic reads it back (the fireball tests pixels to detect walls), but it is
not what you see.

Presentation is handled by `RendererHD`, which renders the scene at
**1920×1080 in 32-bit RGBA**:

* `Pc` keeps an additional HD-side state describing the scene: `soilMask`
  (which pixels are still solid ground), `emeraldsMap`, `lifeIcons`,
  `textCells`, plus a dirty rectangle (`_markSoilDirty`).
* `RendererHD.updateSoilLayer()` re-composites only the dirty region of its
  soil/tunnel layer, so digging a tunnel does not cost a full-screen redraw.
* Procedural textures (soil strata, tunnel shading, wallpaper pattern) are
  cached per `(palette, intensity, levelPlan, titleMode)` key in
  `_ensureTextures`.
* Sprites (digger, Nobbins/Hobbins, bags, emeralds, bonus, fireball) are drawn
  as shaded vector shapes in `_drawXxx` methods, keyed off the sprite index the
  game logic already selects.
* Four 32-bit themes mirror the original CGA palettes: Blue, Orange, Red, Cyan,
  each with a dim and a bonus-mode intensity.

To change the look, edit `HD_THEMES` or the individual `_drawXxx` methods;
nothing in the gameplay path needs to change.

## Conventions

* All state lives on class instances; there are no globals except
  `window.__diggerGame`, which `driver.js` exposes purely for debugging.
* Fixes that diverge from the Java original must be commented with the reason
  (see `Main.randno` — 32-bit overflow via `Math.imul`).
* The renderer must never write into `Pc.pixels`: that buffer is game state.
