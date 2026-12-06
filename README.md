# Digger — HD edition

A faithful JavaScript port of **Digger**, the 1983 arcade game by Windmill
Software Inc. The original was written for the IBM PC with CGA graphics; this
edition keeps the original 1:1 game logic, timing and collision rules, and
renders the game in **Full HD (1920×1080, 16:9) 32-bit RGBA colour** with
procedural soil strata, 3D beveled tunnels, faceted emeralds and shaded vector
sprites. Gamepad support, speed and volume controls and persistent high scores
are included.

> Want the 1983 look? The **`classic-cga`** branch renders the same game with
> the original 320×200 CGA sprites and palettes.

![Gameplay](docs/screenshot.png)

## Play

The build is a single self-contained HTML file — no server, no dependencies.

```bash
python tools/build.py      # produces dist/index.html
```

Then either open `dist/index.html` directly in a browser, or copy it to a web
server under any name you like (e.g. `digger/index.html`).

## Controls

| Action | Keys |
| --- | --- |
| Move | `←` `→` `↑` `↓`, `W` `A` `S` `D`, or classic `K` `M` `H` `P` |
| Fire | `Space`, `;`, or `F` |
| Start | any key |
| Pause | the ⏸ button |
| 1 / 2 players | `Esc` |
| Colour scheme | `C` or the 🎨 button |

A gamepad is supported out of the box (d-pad, left stick, fire button).

## How the game plays

Collect every **emerald** on the level to clear it, or destroy every monster.
Tunnels you dig let the monsters move; the **Nobbins** that come out of the top
right corner cannot dig, but after crossing other monsters enough times they
turn into **Hobbins**, which do dig, eat emeralds and are much more aggressive.

Push gold bags sideways to drop them on monsters. If a bag falls more than one
grid cell it bursts into a pile of gold — grab it before the monsters do. Shoot
monsters with the fireball for points; each shot needs a recharge that takes
longer on higher levels.

Eat the **bonus** when it appears to enter bonus mode, where the roles reverse:
the digger hunts the monsters.

## Repository layout

```
src/                  ES modules — the game itself
  Digger.js           game state machine (port of Digger.java)
  Main.js             level/life flow, high-level loop (Main.java)
  Pc.js               framebuffer, palettes, HD layer state (Pc.java)
  RendererHD.js       Full HD 1920x1080 32-bit RGBA procedural & vector renderer
  Sprite.js           sprite movement and collision (Sprite.java)
  Drawing.js          blitting of the field and sprites (Drawing.java)
  Bags.js             gold bags (Bags.java)
  Monster.js          monster AI (Monster.java)
  Scores.js           scoring and high-score table (Scores.java)
  Input.js            keyboard abstraction (Input.java)
  Sound.js            sound effects (Sound.java)
  Music.js            Web Audio music sequencer
  gfxdata.js          generated: sprites, font, title-screen data
  melodies.js         generated: the three original tunes
  driver.js           DOM wiring, UI, requestAnimationFrame loop

tools/
  build.py            bundles src/ into dist/index.html
  extract_data.py     regenerates src/gfxdata.js from vendor/
  extract_music.py    regenerates src/melodies.js from vendor/
  index.template.html HTML/CSS shell surrounding the bundle

vendor/               original Digger Java sources, kept for reproducibility
dist/                 build output (generated, committed so the site can be
                      deployed straight from the repository)
```

## Building from source

Requirements: Python 3.8+ and any modern browser. No package manager, no
build daemon, nothing to install.

```bash
python tools/build.py
```

To regenerate the derived data modules from the original Java sources:

```bash
python tools/extract_data.py    # -> src/gfxdata.js
python tools/extract_music.py   # -> src/melodies.js
```

The generated files are committed, so this is only needed if you change the
extraction itself.

### Working on the game modules

`dist/index.html` is a bundle of the modules in `src/`. If you prefer to work
with the ES modules directly (better stack traces, no rebuild step), start the
development server:

```bash
python tools/dev-server.py      # http://localhost:8000/
```

It serves the repository root and opens `src/index.dev.html`, which loads
`src/driver.js` as a real ES module. ES modules cannot be loaded from
`file://`, so this server is required for that mode.

## Deployment

`dist/` is plain static content. Copy it to any web server:

```bash
scp dist/index.html user@host:/var/www/digger/index.html
```

Nothing else is required — no environment variables, no backend, no runtime.

## Notes on fidelity

The game is deliberately faithful to the original; only the presentation is new.

* **The game logic** follows the Java port of Andrew Jenner (which itself was
  reverse-engineered from the 1983 binary) statement by statement, including
  the odd bits: the 15 Hz tick rate, the field bit-mask that tracks eaten wall
  segments, the `monai` time penalties, the monster-extra-step `randno` rule,
  and the bonus-mode scoring quirk where monsters eaten during bonus mode do not
  count towards clearing the level.
* **The 320×200 logical grid** is unchanged. It is the single source of truth
  for movement, collision and the fireball, and the HD renderer reads that state
  rather than reimplementing it.
* **Level layouts, wallpapers and fonts** come from
  `vendor/cgagrafx.java` and `vendor/alpha.java` via `tools/extract_data.py`;
  the renderer uses the extracted data (level plans, wallpaper tiles) to drive
  its procedural textures.
* **The palettes** keep the original CGA identities — Blue, Orange, Red, Cyan —
  now expressed as full 32-bit colour themes.
* **The music** is the original soundtrack: Gershon Kingsley's *Popcorn*
  during play, the finale of Rossini's *William Tell* overture in bonus mode,
  and Chopin's *Funeral March* when the digger dies. The tunes were recovered
  from the commented-out arrays in `vendor/Sound.java`.

Deliberate deviations from the original:

* the scene is rendered in Full HD 1080p with procedural soil, shaded tunnels
  and vector sprites instead of 4-colour CGA pixel art;
* the game is paced by the browser timer instead of a 4.77 MHz CPU interrupt,
  with a speed slider to compensate (the original famously ran "too fast" on
  anything faster than an original IBM PC).

## Licence

The source code of this port is released under the **GNU General Public
License v3.0** — see `LICENSE`. It is derived from the GPL-licensed Java port
by Andrew Jenner.

The game *Digger* itself and its graphics are © 1983 Windmill Software Inc.;
the music is by Gershon Kingsley, Gioacchino Rossini and Frédéric Chopin.
See `NOTICE` for details.
