// Pc — framebuffer + low-level pixel access.
// Port of Pc.java. The original uses a 320x200 indexed framebuffer with
// 2-bit-per-pixel (0..3) packed into 32-bit ints (4 pixels per int).
// We keep the same packed layout and blit to an ImageData each frame.

import { cgatable } from './gfxdata.js';
import { ascii2cga } from './gfxdata.js';
import { RendererHD } from './RendererHD.js';

const WIDTH = 320;
const HEIGHT = 200;
const SIZE = WIDTH * HEIGHT;

// Palettes. Each entry is a colour scheme with two intensity levels
// (dim = normal, bright = bonus-mode blink).
//
// Index roles in the framebuffer (verified from the level-1 wallpaper sprite,
// which is drawn as indices 0/2/3, and from the emerald/score colour):
//   0 = TUNNELS / empty space  (black in every real palette)
//   1 = ACCENT: emeralds, score digits, item highlights
//   2 = WALLPAPER secondary colour (pattern)
//   3 = WALLPAPER primary colour (fill)
//
// Colours are the authentic CGA ones (0xAA / 0x55 levels); the "Orange"
// scheme matches the original 1983 in-game screenshot exactly.
const PALETTES = [
  {
    // The classic Digger look.
    name: 'Blue',
    dim:    [[0x00,0x00,0x00], [0x00,0x00,0xAA], [0xAA,0x00,0x54], [0x00,0x00,0xAA]],
    bright: [[0x00,0x00,0x00], [0x54,0xFF,0xFF], [0xFF,0x54,0xFF], [0x54,0xFF,0xFF]],
  },
  {
    // Original 1983 level-1 screenshot: orange wallpaper, red pattern,
    // green emeralds, black tunnels.
    name: 'Orange',
    dim:    [[0x00,0x00,0x00], [0x07,0xDE,0x05], [0xDE,0x05,0x03], [0xDE,0x7F,0x04]],
    bright: [[0x00,0x00,0x00], [0x54,0xFF,0x54], [0xFF,0x54,0x54], [0xFF,0xFF,0x54]],
  },
  {
    // CGA palette 2 (red / green / brown / white).
    name: 'Red',
    dim:    [[0x00,0x00,0x00], [0x00,0xAA,0x00], [0xAA,0x00,0x00], [0xAA,0x55,0x00]],
    bright: [[0x00,0x00,0x00], [0x55,0xFF,0x55], [0xFF,0x55,0x55], [0xFF,0xFF,0x55]],
  },
  {
    // CGA palette 1 (cyan / magenta / white).
    name: 'Cyan',
    dim:    [[0x00,0x00,0x00], [0x00,0xAA,0xAA], [0xAA,0x00,0xAA], [0xAA,0xAA,0xAA]],
    bright: [[0x00,0x00,0x00], [0x55,0xFF,0xFF], [0xFF,0x55,0xFF], [0xFF,0xFF,0xFF]],
  },
];

export class Pc {
  constructor(dig) {
    this.dig = dig;
    this.width = WIDTH;
    this.height = HEIGHT;
    this.size = SIZE;
    this.pixels = new Uint8Array(SIZE); // 2-bit indices 0..3
    this.soilMask = new Uint8Array(SIZE); // 1 = uncut soil, 0 = tunnel
    this.emeraldsMap = new Map();
    this.lifeIcons = new Map();
    this.textCells = new Map();
    this.titleMode = false;
    this.bgLevel = 1;
    this._soilDirty = true;
    this._dirtyX0 = 0;
    this._dirtyY0 = 0;
    this._dirtyX1 = WIDTH - 1;
    this._dirtyY1 = HEIGHT - 1;
    this.currentIntensity = 0; // 0 = dim, 1 = bright
    this.paletteIndex = 0;     // which CGA palette is active
    this._newpixels = false;
    this.hd = new RendererHD(this);
  }

  _markSoilDirty(x, y, w, h) {
    const x0 = Math.max(0, Math.min(WIDTH - 1, x | 0));
    const y0 = Math.max(0, Math.min(HEIGHT - 1, y | 0));
    const x1 = Math.max(0, Math.min(WIDTH - 1, (x + w - 1) | 0));
    const y1 = Math.max(0, Math.min(HEIGHT - 1, (y + h - 1) | 0));
    if (x0 < this._dirtyX0) this._dirtyX0 = x0;
    if (y0 < this._dirtyY0) this._dirtyY0 = y0;
    if (x1 > this._dirtyX1) this._dirtyX1 = x1;
    if (y1 > this._dirtyY1) this._dirtyY1 = y1;
    this._soilDirty = true;
  }

  // Switch palette (0..3). Re-blits on next frame.
  setPalette(idx) {
    const i = Math.max(0, Math.min(PALETTES.length - 1, idx | 0));
    if (i === this.paletteIndex) return;
    this.paletteIndex = i;
    this._newpixels = true;
    this._markSoilDirty(0, 0, WIDTH, HEIGHT);
    if (this.dig && this.dig._blit) this.dig._blit();
  }

  getPaletteName() { return PALETTES[this.paletteIndex].name; }

  gclear() {
    this.pixels.fill(0);
    this.soilMask.fill(0);
    this.emeraldsMap.clear();
    this.lifeIcons.clear();
    this.textCells.clear();
    this.titleMode = false;
    if (this.dig && this.dig.Sprite) {
      for (let i = 0; i < 16; i++) this.dig.Sprite.sprenf[i] = false;
    }
    this._markSoilDirty(0, 0, WIDTH, HEIGHT);
    this._newpixels = true;
  }

  gethrt() {
    return Date.now();
  }

  getkips() {
    return 0; // phony, as in Java version
  }

  ginten(inten) {
    const next = inten & 1;
    if (next !== this.currentIntensity) {
      this.currentIntensity = next;
      this._markSoilDirty(0, 0, WIDTH, HEIGHT);
    }
    this._newpixels = true;
  }

  gpal(p) { /* no-op, handled via intensity now */ }

  // ggeti: read w*h pixels starting at (x,y), packing 4 pixels per 16-bit value.
  ggeti(x, y, p, w, h) {
    let src = 0;
    let dest = y * WIDTH + (x & 0xfffc);
    for (let i = 0; i < h; i++) {
      let d = dest;
      for (let j = 0; j < w; j++) {
        let v = (((((this.pixels[d] << 2) | this.pixels[d + 1]) << 2) | this.pixels[d + 2]) << 2) | this.pixels[d + 3];
        v &= 0xffff;
        p[src++] = v;
        d += 4;
        if (src >= p.length) return;
      }
      dest += WIDTH;
    }
  }

  // ggetpix: read one packed 16-bit value at (x, y) (4 pixels wide).
  ggetpix(x, y) {
    let ofs = (WIDTH * y + x) & 0xfffc;
    let v = (((((this.pixels[ofs] << 2) | this.pixels[ofs + 1]) << 2) | this.pixels[ofs + 2]) << 2) | this.pixels[ofs + 3];
    return v & 0xffff;
  }

  ginit() { }

  // gputi: write w*h pixels of packed values.
  gputi(x, y, p, w, h) {
    let src = 0;
    let dest = y * WIDTH + (x & 0xfffc);
    for (let i = 0; i < h; i++) {
      let d = dest;
      for (let j = 0; j < w; j++) {
        let px = p[src++] & 0xffff;
        this.pixels[d + 3] = px & 3; px >>= 2;
        this.pixels[d + 2] = px & 3; px >>= 2;
        this.pixels[d + 1] = px & 3; px >>= 2;
        this.pixels[d] = px & 3;
        d += 4;
        if (src >= p.length) return;
      }
      dest += WIDTH;
    }
  }

  _carveSoilBlob(ax, y, ch, w, h) {
    const setRowSpan = (ry, c0, c1) => {
      if (ry < 14 || ry >= HEIGHT) return;
      const xStart = Math.max(0, ax + c0);
      const xEnd = Math.min(WIDTH - 1, ax + c1);
      const row = ry * WIDTH;
      for (let xx = xStart; xx <= xEnd; xx++) {
        this.soilMask[row + xx] = 0;
      }
    };

    if (ch === 102) {
      // rightblob (8x18 at x+16, y-1): horizontal tunnel + right rounded cap
      // Leaves rows 0, 16, 17 as solid wall (3 logical px = 16.2 HD px between parallel rows)
      const spans = [
        null, [0, 4], [0, 6], [0, 7], [0, 7], [0, 7],
        [0, 7], [0, 7], [0, 7], [0, 7], [0, 7], [0, 7],
        [0, 7], [0, 7], [0, 6], [0, 4], null, null,
      ];
      for (let r = 0; r < h && r < spans.length; r++) {
        if (spans[r]) setRowSpan(y + r, spans[r][0], spans[r][1]);
      }
    } else if (ch === 104) {
      // leftblob (8x18 at x-8, y-1): horizontal tunnel + left rounded cap
      const spans = [
        null, [3, 7], [1, 7], [0, 7], [0, 7], [0, 7],
        [0, 7], [0, 7], [0, 7], [0, 7], [0, 7], [0, 7],
        [0, 7], [0, 7], [1, 7], [3, 7], null, null,
      ];
      for (let r = 0; r < h && r < spans.length; r++) {
        if (spans[r]) setRowSpan(y + r, spans[r][0], spans[r][1]);
      }
    } else if (ch === 103) {
      // topblob (24x6 at x-4, y-6): vertical tunnel top arch (cols 3..19 -> 3px wall between columns)
      const spans = [[7, 15], [5, 17], [4, 18], [3, 19], [3, 19], [3, 19]];
      for (let r = 0; r < h && r < spans.length; r++) {
        setRowSpan(y + r, spans[r][0], spans[r][1]);
      }
    } else if (ch === 105) {
      // bottomblob (24x6 at x-4, y+15): vertical tunnel bottom arch (cols 3..19)
      const spans = [[3, 19], [3, 19], [3, 19], [4, 18], [5, 17], [7, 15]];
      for (let r = 0; r < h && r < spans.length; r++) {
        setRowSpan(y + r, spans[r][0], spans[r][1]);
      }
    } else if (ch === 106 || ch === 107) {
      // squareblob / furryblob (24x6 or 24x8): falling bag shaft (cols 3..19)
      for (let r = 0; r < h; r++) {
        setRowSpan(y + r, 3, 19);
      }
    }
  }

  // gputim: masked write (sprite with mask).
  gputim(x, y, ch, w, h) {
    const spr = cgatable[ch * 2];
    const msk = cgatable[ch * 2 + 1];
    if (!spr || !msk) return;
    const ax = x & 0xfffc;
    const isWallpaper = ch >= 94 && ch <= 101;
    const isBlob = ch >= 102 && ch <= 107;

    if (isWallpaper) {
      this.titleMode = false;
      this.bgLevel = ch - 93;
    } else if (ch === 108) {
      this.emeraldsMap.set(`${ax},${y}`, { x: ax, y });
    } else if (ch === 109) {
      this.emeraldsMap.delete(`${ax},${y}`);
    } else if (ch === 110 || ch === 111) {
      this.lifeIcons.set(`${ax},${y}`, { x: ax, y, ch });
    } else if (ch === 112) {
      this.lifeIcons.delete(`${ax},${y}`);
    }

    let src = 0;
    let dest = y * WIDTH + ax;
    for (let i = 0; i < h; i++) {
      let d = dest;
      for (let j = 0; j < w; j++) {
        let px = spr[src] & 0xffff;
        let mx = msk[src] & 0xffff;
        src++;
        if ((mx & 3) === 0) {
          this.pixels[d + 3] = px & 3;
          if (isWallpaper) this.soilMask[d + 3] = 1;
        }
        px >>= 2;
        if ((mx & (3 << 2)) === 0) {
          this.pixels[d + 2] = px & 3;
          if (isWallpaper) this.soilMask[d + 2] = 1;
        }
        px >>= 2;
        if ((mx & (3 << 4)) === 0) {
          this.pixels[d + 1] = px & 3;
          if (isWallpaper) this.soilMask[d + 1] = 1;
        }
        px >>= 2;
        if ((mx & (3 << 6)) === 0) {
          this.pixels[d] = px & 3;
          if (isWallpaper) this.soilMask[d] = 1;
        }
        d += 4;
        if (src >= spr.length || src >= msk.length) break;
      }
      dest += WIDTH;
    }

    if (isBlob) {
      this._carveSoilBlob(ax, y, ch, w, h);
    }
    if (isWallpaper || isBlob) {
      this._markSoilDirty(ax, y, w * 4, h);
    }
  }

  // gtitle: RLE title screen rendering (ported from gtitle).
  gtitle() {
    const dat = this._titledat;
    let src = 0, dest = 0;
    while (true) {
      if (src >= dat.length) break;
      let b = dat[src++], l, c;
      if (b === 0xfe) {
        l = dat[src++];
        if (l === 0) l = 256;
        c = dat[src++];
      } else {
        l = 1;
        c = b;
      }
      for (let i = 0; i < l; i++) {
        let px = c & 0xffff, adst;
        if (dest < 32768)
          adst = (dest / 320 | 0) * 640 + (dest % 320);
        else
          adst = 320 + ((dest - 32768) / 320 | 0) * 640 + ((dest - 32768) % 320);
        this.pixels[adst + 3] = px & 3; px >>= 2;
        this.pixels[adst + 2] = px & 3; px >>= 2;
        this.pixels[adst + 1] = px & 3; px >>= 2;
        this.pixels[adst + 0] = px & 3;
        dest += 4;
        if (dest >= 65535) break;
      }
      if (dest >= 65535) break;
    }

    this.titleMode = true;
    this.bgLevel = 1;
    for (let i = 0; i < SIZE; i++) {
      this.soilMask[i] = this.pixels[i] !== 0 ? 1 : 0;
    }
    this._markSoilDirty(0, 0, WIDTH, HEIGHT);
  }

  // gwrite: draw a char glyph at (x, y) in color c.
  gwrite(x, y, ch, c) {
    const rawChar = typeof ch === 'string' ? ch.charAt(0) : String.fromCharCode(ch);
    let dest = x + y * WIDTH;
    let cc = c & 3;
    ch = rawChar.charCodeAt(0) - 32;
    if (ch < 0 || ch > 0x5f) return;

    // Update HD text cells (12x12 logical cells)
    for (const [k, cell] of this.textCells) {
      if (Math.abs(cell.x - x) < 10 && Math.abs(cell.y - y) < 10) {
        this.textCells.delete(k);
      }
    }
    if (rawChar === ' ' || cc === 0) {
      // Clearing spaces also erase title-screen showcase emeralds/sprites in that rect
      for (const [ek, em] of this.emeraldsMap) {
        if (em.x >= x - 4 && em.x <= x + 16 && em.y >= y - 4 && em.y <= y + 16) {
          this.emeraldsMap.delete(ek);
        }
      }
      if (this.titleMode && this.dig && this.dig.Sprite) {
        const S = this.dig.Sprite;
        for (let s = 0; s < 16; s++) {
          if (S.sprenf[s] && S.sprx[s] >= x - 4 && S.sprx[s] <= x + 28 && S.spry[s] >= y - 8 && S.spry[s] <= y + 16) {
            S.sprenf[s] = false;
          }
        }
      }
    } else {
      this.textCells.set(`${x},${y}`, { x, y, ch: rawChar, c: cc });
    }

    const chartab = ascii2cga[ch];
    if (!chartab) return;
    let ofs = 0;
    for (let i = 0; i < 12; i++) {
      let d = dest;
      for (let j = 0; j < 3; j++) {
        let px = chartab[ofs++] & 0xffff;
        this.pixels[d + 3] = px & cc; px >>= 2;
        this.pixels[d + 2] = px & cc; px >>= 2;
        this.pixels[d + 1] = px & cc; px >>= 2;
        this.pixels[d] = px & cc;
        d += 4;
      }
      dest += WIDTH;
    }
  }

  // renderHD: render Full HD 1920x1080 32-bit RGBA scene onto a 2D canvas context.
  renderHD(ctx) {
    this.hd.render(ctx);
  }

  // blit: copy packed framebuffer into an ImageData.
  blit(imageData) {
    const data = imageData.data;
    const pal = PALETTES[this.paletteIndex] || PALETTES[0];
    const palLevel = this.currentIntensity ? pal.bright : pal.dim;
    for (let i = 0; i < SIZE; i++) {
      const c = this.pixels[i];
      const col = palLevel[c];
      data[i * 4] = col[0];
      data[i * 4 + 1] = col[1];
      data[i * 4 + 2] = col[2];
      data[i * 4 + 3] = 255;
    }
  }
}

Pc.prototype.WIDTH = WIDTH;
Pc.prototype.HEIGHT = HEIGHT;
