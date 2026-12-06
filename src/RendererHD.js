// RendererHD — Full HD (1920x1080) 32-bit RGBA procedural & vector/shader renderer.
// Preserves 100% of the 320x200 logical gameplay, timing, and collision mechanics
// while rendering soil strata, smooth 3D beveled tunnels, faceted emeralds,
// articulated Digger vehicle, Nobbins, Hobbins, gold bags, fireballs, and UI in 1080p 32-bit color.

import { cgatable } from './gfxdata.js';

export const HD_WIDTH = 1920;
export const HD_HEIGHT = 1080;
export const LOGICAL_WIDTH = 320;
export const LOGICAL_HEIGHT = 200;
export const SX = HD_WIDTH / LOGICAL_WIDTH;   // 6.0
export const SY = HD_HEIGHT / LOGICAL_HEIGHT; // 5.4

// 32-bit RGBA themes corresponding to the 4 palettes (Blue, Orange, Red, Cyan)
// and 2 intensity states (dim = normal, bright = bonus mode).
const HD_THEMES = [
  {
    name: 'Blue',
    soilTop: [22, 48, 138],
    soilBot: [9, 20, 68],
    vein1: [176, 36, 118],
    vein2: [56, 116, 235],
    rimLight: [110, 175, 255],
    crustDark: [5, 10, 34],
    tunnelTop: [5, 8, 18],
    tunnelBot: [10, 15, 32],
    emerald: { glow: 'rgba(56, 245, 255, 0.38)', base: '#065f73', mid: '#00b4d8', bright: '#90f1ef', spec: '#ffffff', rim: '#032b3a' },
    text: {
      1: ['#a5f3fc', '#22d3ee', '#0891b2'],
      2: ['#f5d0fe', '#e879f9', '#a21caf'],
      3: ['#dbeafe', '#60a5fa', '#1d4ed8'],
    },
    bonusTint: [60, 210, 255],
  },
  {
    name: 'Orange',
    soilTop: [218, 118, 14],
    soilBot: [124, 48, 6],
    vein1: [214, 28, 14],
    vein2: [248, 165, 28],
    rimLight: [255, 210, 96],
    crustDark: [48, 16, 4],
    tunnelTop: [10, 6, 4],
    tunnelBot: [22, 13, 8],
    emerald: { glow: 'rgba(16, 245, 96, 0.42)', base: '#065f28', mid: '#10b948', bright: '#6ee787', spec: '#ecfdf5', rim: '#032e12' },
    text: {
      1: ['#bbf7d0', '#22c55e', '#15803d'],
      2: ['#fecaca', '#ef4444', '#b91c1c'],
      3: ['#fef08a', '#f59e0b', '#b45309'],
    },
    bonusTint: [255, 215, 64],
  },
  {
    name: 'Red',
    soilTop: [168, 32, 32],
    soilBot: [88, 18, 14],
    vein1: [218, 118, 16],
    vein2: [235, 64, 52],
    rimLight: [255, 168, 96],
    crustDark: [38, 8, 6],
    tunnelTop: [10, 4, 5],
    tunnelBot: [22, 8, 10],
    emerald: { glow: 'rgba(34, 235, 110, 0.40)', base: '#065f30', mid: '#16a34a', bright: '#86efac', spec: '#ffffff', rim: '#052e16' },
    text: {
      1: ['#bbf7d0', '#4ade80', '#15803d'],
      2: ['#fecdd3', '#f43f5e', '#9f1239'],
      3: ['#fde68a', '#fbbf24', '#92400e'],
    },
    bonusTint: [255, 120, 90],
  },
  {
    name: 'Cyan',
    soilTop: [20, 138, 156],
    soilBot: [14, 58, 82],
    vein1: [168, 42, 178],
    vein2: [56, 210, 224],
    rimLight: [150, 245, 255],
    crustDark: [6, 24, 34],
    tunnelTop: [4, 10, 14],
    tunnelBot: [8, 20, 28],
    emerald: { glow: 'rgba(103, 232, 249, 0.42)', base: '#0e7490', mid: '#06b6d4', bright: '#a5f3fc', spec: '#ffffff', rim: '#083344' },
    text: {
      1: ['#cffafe', '#22d3ee', '#0e7490'],
      2: ['#f5d0fe', '#d946ef', '#86198f'],
      3: ['#f8fafc', '#cbd5e1', '#64748b'],
    },
    bonusTint: [140, 245, 255],
  },
];

function packRGBA(r, g, b, a = 255) {
  return ((a & 0xff) << 24) | ((b & 0xff) << 16) | ((g & 0xff) << 8) | (r & 0xff);
}

function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

// Fast deterministic 2D value noise in [0, 1]
function hash2(x, y) {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothNoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

// Decode a 20x4 wallpaper tile (94..101) into a 20x4 array of 0..3 indices.
function decodeWallpaperTile(levelPlan) {
  const ch = 93 + Math.max(1, Math.min(8, levelPlan || 1));
  const spr = cgatable[ch * 2];
  const tile = new Uint8Array(20 * 4);
  if (!spr) {
    tile.fill(3);
    return tile;
  }
  let src = 0;
  for (let y = 0; y < 4; y++) {
    for (let w = 0; w < 5; w++) {
      let px = spr[src++] & 0xffff;
      const base = y * 20 + w * 4;
      tile[base + 3] = px & 3; px >>= 2;
      tile[base + 2] = px & 3; px >>= 2;
      tile[base + 1] = px & 3; px >>= 2;
      tile[base] = px & 3;
    }
  }
  return tile;
}

export class RendererHD {
  constructor(pc) {
    this.pc = pc;
    this.width = HD_WIDTH;
    this.height = HD_HEIGHT;

    // Offscreen soil + tunnel layer at 1920x1080
    this.soilCanvas = document.createElement('canvas');
    this.soilCanvas.width = HD_WIDTH;
    this.soilCanvas.height = HD_HEIGHT;
    this.soilCtx = this.soilCanvas.getContext('2d');
    this.soilImgData = this.soilCtx.createImageData(HD_WIDTH, HD_HEIGHT);
    this.soilOut32 = new Uint32Array(this.soilImgData.data.buffer);

    // Cached 1920x1080 procedural textures for current (palette, intensity, level)
    this.soilTex32 = new Uint32Array(HD_WIDTH * HD_HEIGHT);
    this.tunnelTex32 = new Uint32Array(HD_WIDTH * HD_HEIGHT);
    this._texKey = '';

    // Separable blur buffers on the 320x200 soilMask
    this._blurTmp = new Float32Array(LOGICAL_WIDTH * LOGICAL_HEIGHT);
    this._density = new Float32Array(LOGICAL_WIDTH * LOGICAL_HEIGHT);

    // Pre-rendered emerald caches
    this._emeraldCache = new Map();
    this._tickCount = 0;
  }

  _ensureTextures(paletteIndex, intensity, levelPlan, titleMode) {
    const key = `${paletteIndex}:${intensity}:${levelPlan}:${titleMode ? 1 : 0}`;
    if (this._texKey === key) return;
    this._texKey = key;

    const theme = HD_THEMES[paletteIndex] || HD_THEMES[0];
    const tile = decodeWallpaperTile(levelPlan);
    const boost = intensity ? 1.28 : 1.0;

    const sTop = theme.soilTop;
    const sBot = theme.soilBot;
    const v1 = theme.vein1;
    const v2 = theme.vein2;
    const tTop = theme.tunnelTop;
    const tBot = theme.tunnelBot;

    const soil32 = this.soilTex32;
    const tun32 = this.tunnelTex32;

    // Precompute 1D noise tables for fast strata undulation
    const waveX = new Float32Array(HD_WIDTH);
    for (let x = 0; x < HD_WIDTH; x++) {
      waveX[x] = Math.sin(x * 0.018) * 6.0 + Math.sin(x * 0.065) * 2.2;
    }

    for (let y = 0; y < HD_HEIGHT; y++) {
      const ty = y / HD_HEIGHT;
      const rowOffset = y * HD_WIDTH;

      // Tunnel background base row color
      const trBase = tTop[0] + (tBot[0] - tTop[0]) * ty;
      const tgBase = tTop[1] + (tBot[1] - tTop[1]) * ty;
      const tbBase = tTop[2] + (tBot[2] - tTop[2]) * ty;

      // Soil base vertical gradient
      const srBase = sTop[0] + (sBot[0] - sTop[0]) * ty;
      const sgBase = sTop[1] + (sBot[1] - sTop[1]) * ty;
      const sbBase = sTop[2] + (sBot[2] - sTop[2]) * ty;

      // Logical y coordinate for motif sampling
      const ly = y / SY;
      const tileY = ((ly | 0) % 4 + 4) % 4;
      const tileYNext = (tileY + 1) % 4;
      const fy = ly - Math.floor(ly);

      for (let x = 0; x < HD_WIDTH; x++) {
        // Procedural grain & strata
        const strataPhase = (y + waveX[x]) * 0.14;
        const strata = Math.sin(strataPhase) * 0.5 + 0.5;
        const grain = (hash2(x >> 1, y >> 1) - 0.5) * 18 + (hash2(x, y) - 0.5) * 10;

        // Tunnel pixel (deep cavern rock with subtle brick/stone texture)
        const stone = Math.sin(x * 0.04 + (y >> 4) * 1.7) * Math.cos(y * 0.05) * 4.5;
        const tr = clampByte(trBase + stone + grain * 0.22);
        const tg = clampByte(tgBase + stone + grain * 0.22);
        const tb = clampByte(tbBase + stone * 1.2 + grain * 0.25);
        tun32[rowOffset + x] = packRGBA(tr, tg, tb, 255);

        // Sample level wallpaper motif smoothly
        const lx = x / SX;
        const tileX = ((lx | 0) % 20 + 20) % 20;
        const tileXNext = (tileX + 1) % 20;
        const fx = lx - Math.floor(lx);

        const c00 = tile[tileY * 20 + tileX];
        const c10 = tile[tileY * 20 + tileXNext];
        const c01 = tile[tileYNext * 20 + tileX];
        const c11 = tile[tileYNext * 20 + tileXNext];

        // Motif weights for pattern (index 2) and crevices (index 0)
        const w2 =
          (c00 === 2 ? (1 - fx) * (1 - fy) : 0) +
          (c10 === 2 ? fx * (1 - fy) : 0) +
          (c01 === 2 ? (1 - fx) * fy : 0) +
          (c11 === 2 ? fx * fy : 0);
        const w0 =
          (c00 === 0 ? (1 - fx) * (1 - fy) : 0) +
          (c10 === 0 ? fx * (1 - fy) : 0) +
          (c01 === 0 ? (1 - fx) * fy : 0) +
          (c11 === 0 ? fx * fy : 0);

        // 3D emboss from motif gradient
        const emboss = ((c10 - c00) + (c01 - c00)) * 7.5;

        let sr = srBase * (0.88 + 0.24 * strata) + emboss + grain;
        let sg = sgBase * (0.88 + 0.24 * strata) + emboss + grain;
        let sb = sbBase * (0.88 + 0.24 * strata) + emboss + grain;

        if (w2 > 0.01) {
          const m = w2 * 0.65;
          sr = sr * (1 - m) + v1[0] * m;
          sg = sg * (1 - m) + v1[1] * m;
          sb = sb * (1 - m) + v1[2] * m;
        }
        if (w0 > 0.01) {
          const d = w0 * 0.48;
          sr *= 1 - d;
          sg *= 1 - d;
          sb *= 1 - d;
        }
        // Subtle mineral sparkle flecks
        if (((x * 13 + y * 29) & 63) === 0 && hash2(x >> 2, y >> 2) > 0.92) {
          sr = (sr + v2[0]) * 0.55;
          sg = (sg + v2[1]) * 0.55;
          sb = (sb + v2[2]) * 0.55;
        }

        if (intensity) {
          sr = sr * boost + theme.bonusTint[0] * 0.12;
          sg = sg * boost + theme.bonusTint[1] * 0.12;
          sb = sb * boost + theme.bonusTint[2] * 0.12;
        }

        soil32[rowOffset + x] = packRGBA(clampByte(sr), clampByte(sg), clampByte(sb), 255);
      }
    }

    // Whenever textures regenerate, force full soil canvas composite
    this.pc._markSoilDirty(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  }

  _updateDensity(lx0, ly0, lx1, ly1) {
    const mask = this.pc.soilMask;
    const tmp = this._blurTmp;
    const den = this._density;

    const xStart = Math.max(0, lx0 - 3);
    const xEnd = Math.min(LOGICAL_WIDTH - 1, lx1 + 3);
    const yStart = Math.max(0, ly0 - 3);
    const yEnd = Math.min(LOGICAL_HEIGHT - 1, ly1 + 3);

    // Tight 3-tap [1, 2, 1] / 4 pass preserves thin 2-3px walls between parallel tunnels
    // while still rounding corners smoothly when bilinearly sampled in Full HD.
    for (let y = yStart; y <= yEnd; y++) {
      const row = y * LOGICAL_WIDTH;
      for (let x = xStart; x <= xEnd; x++) {
        const xm1 = x > 0 ? x - 1 : 0;
        const xp1 = x < LOGICAL_WIDTH - 1 ? x + 1 : LOGICAL_WIDTH - 1;
        tmp[row + x] = (mask[row + xm1] + 2 * mask[row + x] + mask[row + xp1]) * 0.25;
      }
    }

    const minSoilY = this.pc.titleMode ? 0 : 14;
    for (let y = yStart; y <= yEnd; y++) {
      const clampY = (yy) => (y >= minSoilY && yy < minSoilY ? minSoilY : yy);
      const ym1 = clampY(y > 0 ? y - 1 : 0) * LOGICAL_WIDTH;
      const y0 = y * LOGICAL_WIDTH;
      const yp1 = (y < LOGICAL_HEIGHT - 1 ? y + 1 : LOGICAL_HEIGHT - 1) * LOGICAL_WIDTH;
      for (let x = xStart; x <= xEnd; x++) {
        den[y0 + x] = (tmp[ym1 + x] + 2 * tmp[y0 + x] + tmp[yp1 + x]) * 0.25;
      }
    }
  }

  _sampleDensity(fx, fy) {
    const x = Math.max(0, Math.min(LOGICAL_WIDTH - 1.001, fx));
    const y = Math.max(0, Math.min(LOGICAL_HEIGHT - 1.001, fy));
    const ix = x | 0;
    const iy = y | 0;
    const tx = x - ix;
    const ty = y - iy;
    const row0 = iy * LOGICAL_WIDTH + ix;
    const row1 = row0 + LOGICAL_WIDTH;
    const d = this._density;
    const a = d[row0] + (d[row0 + 1] - d[row0]) * tx;
    const b = d[row1] + (d[row1 + 1] - d[row1]) * tx;
    return a + (b - a) * ty;
  }

  updateSoilLayer() {
    const pc = this.pc;
    const levelPlan = pc.bgLevel || (pc.dig && pc.dig.Main ? pc.dig.Main.levplan() : 1);
    this._ensureTextures(pc.paletteIndex, pc.currentIntensity, levelPlan, pc.titleMode);

    if (!pc._soilDirty) return;

    const lx0 = Math.max(0, pc._dirtyX0 - 3);
    const ly0 = Math.max(0, pc._dirtyY0 - 3);
    const lx1 = Math.min(LOGICAL_WIDTH - 1, pc._dirtyX1 + 3);
    const ly1 = Math.min(LOGICAL_HEIGHT - 1, pc._dirtyY1 + 3);
    pc._soilDirty = false;
    pc._dirtyX0 = LOGICAL_WIDTH;
    pc._dirtyY0 = LOGICAL_HEIGHT;
    pc._dirtyX1 = 0;
    pc._dirtyY1 = 0;

    this._updateDensity(lx0, ly0, lx1, ly1);

    const hx0 = Math.max(0, Math.floor(lx0 * SX));
    const hy0 = Math.max(0, Math.floor(ly0 * SY));
    const hx1 = Math.min(HD_WIDTH, Math.ceil((lx1 + 1) * SX));
    const hy1 = Math.min(HD_HEIGHT, Math.ceil((ly1 + 1) * SY));

    const theme = HD_THEMES[pc.paletteIndex] || HD_THEMES[0];
    const rim = theme.rimLight;
    const crust = theme.crustDark;
    const soil32 = this.soilTex32;
    const tun32 = this.tunnelTex32;
    const out32 = this.soilOut32;

    const hudBottom = Math.round(14 * SY);

    for (let hy = hy0; hy < hy1; hy++) {
      const row = hy * HD_WIDTH;
      if (hy < hudBottom && !pc.titleMode) {
        // HUD header area
        for (let hx = hx0; hx < hx1; hx++) {
          out32[row + hx] = tun32[row + hx];
        }
        continue;
      }

      const fy = hy / SY - 0.5;
      for (let hx = hx0; hx < hx1; hx++) {
        const idx = row + hx;
        const fx = hx / SX - 0.5;
        const d = this._sampleDensity(fx, fy);

        if (d >= 0.88) {
          out32[idx] = soil32[idx];
        } else if (d <= 0.12) {
          out32[idx] = tun32[idx];
        } else {
          // Compute surface gradient for 3D bevel & tunnel overhang shadow
          const gx = this._sampleDensity(fx + 0.6, fy) - this._sampleDensity(fx - 0.6, fy);
          const gy = this._sampleDensity(fx, fy + 0.6) - this._sampleDensity(fx, fy - 0.6);

          if (d < 0.46) {
            // Inside tunnel near wall: cast soft ambient occlusion + overhang shadow
            const wallProx = (d - 0.12) / 0.34; // 0..1 approaching wall
            const overhang = Math.max(0, -gy) * 0.45 + 0.35;
            const shade = Math.max(0.28, 1.0 - wallProx * wallProx * overhang);
            const tc = tun32[idx];
            const r = ((tc & 0xff) * shade) | 0;
            const g = (((tc >>> 8) & 0xff) * shade) | 0;
            const b = (((tc >>> 16) & 0xff) * shade) | 0;
            out32[idx] = packRGBA(r, g, b, 255);
          } else {
            // Soil lip (0.46..0.88): 3D beveled crust + directional highlight + anti-aliased edge
            const sc = soil32[idx];
            let sr = sc & 0xff;
            let sg = (sc >>> 8) & 0xff;
            let sb = (sc >>> 16) & 0xff;

            const lipPos = (d - 0.46) / 0.42; // 0 at tunnel edge -> 1 in deep soil
            const bevel = Math.sin(lipPos * Math.PI);
            // Light from top-left: soil normal points into tunnel (-gx, -gy)
            const light = (-gx * 0.55 - gy * 0.85);

            if (light > 0) {
              const hl = Math.min(0.65, light * bevel * 0.9);
              sr = sr + (rim[0] - sr) * hl;
              sg = sg + (rim[1] - sg) * hl;
              sb = sb + (rim[2] - sb) * hl;
            } else {
              const dk = Math.min(0.7, (0.25 - light * 0.65) * bevel);
              sr = sr + (crust[0] - sr) * dk;
              sg = sg + (crust[1] - sg) * dk;
              sb = sb + (crust[2] - sb) * dk;
            }

            // Smooth anti-aliased transition across d in [0.46, 0.52]
            if (d < 0.52) {
              const alpha = (d - 0.46) / 0.06;
              const tc = tun32[idx];
              const tr = (tc & 0xff) * 0.45;
              const tg = ((tc >>> 8) & 0xff) * 0.45;
              const tb = ((tc >>> 16) & 0xff) * 0.45;
              sr = tr + (sr - tr) * alpha;
              sg = tg + (sg - tg) * alpha;
              sb = tb + (sb - tb) * alpha;
            }

            out32[idx] = packRGBA(clampByte(sr), clampByte(sg), clampByte(sb), 255);
          }
        }
      }
    }

    this.soilCtx.putImageData(this.soilImgData, 0, 0, hx0, hy0, hx1 - hx0, hy1 - hy0);
  }

  _getEmeraldSprite(paletteIndex, intensity, sparklePhase) {
    const key = `${paletteIndex}:${intensity}:${sparklePhase}`;
    let cnv = this._emeraldCache.get(key);
    if (cnv) return cnv;

    const w = Math.round(20 * SX); // 120px canvas with glow padding
    const h = Math.round(14 * SY); // 76px
    cnv = document.createElement('canvas');
    cnv.width = w;
    cnv.height = h;
    const c = cnv.getContext('2d');

    const theme = HD_THEMES[paletteIndex] || HD_THEMES[0];
    const em = theme.emerald;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const rx = 7.2 * SX * 0.5;
    const ry = 8.4 * SY * 0.5;

    // Outer ambient glow
    const glow = c.createRadialGradient(cx, cy, rx * 0.2, cx, cy, rx * 1.65);
    glow.addColorStop(0, em.glow);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = glow;
    c.beginPath();
    c.arc(cx, cy, rx * 1.65, 0, Math.PI * 2);
    c.fill();

    // Drop shadow
    c.fillStyle = 'rgba(0, 0, 0, 0.55)';
    c.beginPath();
    c.ellipse(cx, cy + 4, rx * 0.95, ry * 0.85, 0, 0, Math.PI * 2);
    c.fill();

    // Octagonal emerald cut vertices
    const pts = [
      [cx - rx * 0.48, cy - ry],
      [cx + rx * 0.48, cy - ry],
      [cx + rx, cy - ry * 0.42],
      [cx + rx, cy + ry * 0.42],
      [cx + rx * 0.48, cy + ry],
      [cx - rx * 0.48, cy + ry],
      [cx - rx, cy + ry * 0.42],
      [cx - rx, cy - ry * 0.42],
    ];

    const poly = (points, fill, stroke, lw = 1.5) => {
      c.beginPath();
      c.moveTo(points[0][0], points[0][1]);
      for (let i = 1; i < points.length; i++) c.lineTo(points[i][0], points[i][1]);
      c.closePath();
      if (fill) { c.fillStyle = fill; c.fill(); }
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
    };

    // Base body gradient
    const bodyGrad = c.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
    bodyGrad.addColorStop(0, em.bright);
    bodyGrad.addColorStop(0.45, em.mid);
    bodyGrad.addColorStop(1, em.base);
    poly(pts, bodyGrad, em.rim, 2.2);

    // Inner table (crown) polygon
    const irx = rx * 0.56;
    const iry = ry * 0.54;
    const ipts = [
      [cx - irx * 0.5, cy - iry],
      [cx + irx * 0.5, cy - iry],
      [cx + irx, cy - iry * 0.42],
      [cx + irx, cy + iry * 0.42],
      [cx + irx * 0.5, cy + iry],
      [cx - irx * 0.5, cy + iry],
      [cx - irx, cy + iry * 0.42],
      [cx - irx, cy - iry * 0.42],
    ];

    // Bevel facets (top-left bright, bottom-right deep)
    poly([pts[0], pts[1], ipts[1], ipts[0]], 'rgba(255,255,255,0.42)');
    poly([pts[7], pts[0], ipts[0], ipts[7]], 'rgba(255,255,255,0.32)');
    poly([pts[6], pts[7], ipts[7], ipts[6]], 'rgba(255,255,255,0.18)');
    poly([pts[3], pts[4], ipts[4], ipts[3]], 'rgba(0,0,0,0.32)');
    poly([pts[4], pts[5], ipts[5], ipts[4]], 'rgba(0,0,0,0.42)');

    // Inner table gradient
    const tableGrad = c.createLinearGradient(cx - irx, cy - iry, cx + irx, cy + iry);
    tableGrad.addColorStop(0, em.spec);
    tableGrad.addColorStop(0.35, em.bright);
    tableGrad.addColorStop(1, em.mid);
    poly(ipts, tableGrad, 'rgba(255,255,255,0.55)', 1.2);

    // Specular star glint
    const glintAlpha = 0.65 + 0.35 * Math.sin(sparklePhase * 1.57);
    const gx = cx - irx * 0.38;
    const gy = cy - iry * 0.42;
    c.save();
    c.translate(gx, gy);
    c.fillStyle = `rgba(255,255,255,${glintAlpha.toFixed(2)})`;
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = (i & 1) ? 2.2 : 7.5;
      const a = (i * Math.PI) / 4;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
    c.fill();
    c.restore();

    this._emeraldCache.set(key, cnv);
    return cnv;
  }

  _drawDiggerVehicle(ctx, x, y, dir, frame, charged, scale = 1.0, player2 = false) {
    const w = 16 * SX * scale;
    const h = 15 * SY * scale;
    const cx = x * SX + w * 0.5;
    const cy = y * SY + h * 0.5;

    ctx.save();
    ctx.translate(cx, cy);

    // Rotate/flip according to direction: 0 = Right, 2 = Up, 4 = Left, 6 = Down
    if (dir === 4) {
      ctx.scale(-1, 1);
    } else if (dir === 2) {
      ctx.rotate(-Math.PI / 2);
    } else if (dir === 6) {
      ctx.rotate(Math.PI / 2);
    }

    const hw = w * 0.48;
    const hh = h * 0.46;

    // Soft drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(0, hh * 0.2, hw * 0.98, hh * 0.88, 0, 0, Math.PI * 2);
    ctx.fill();

    // Animated caterpillar tracks (top & bottom / undercarriage)
    const treadY = hh * 0.56;
    const treadW = hw * 1.35;
    const treadH = hh * 0.38;
    ctx.fillStyle = '#1e2430';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.roundRect(-hw * 0.85, treadY - treadH * 0.5, treadW, treadH, treadH * 0.45);
    ctx.fill();
    ctx.stroke();

    // Rolling wheels & cleats inside the track
    ctx.fillStyle = '#94a3b8';
    const cleatOffset = (frame % 3) * 4.5 * scale;
    for (let i = -3; i <= 3; i++) {
      const tx = i * 9 * scale + cleatOffset - hw * 0.18;
      if (tx > -hw * 0.78 && tx < hw * 0.42) {
        ctx.fillRect(tx, treadY - treadH * 0.48, 3.2 * scale, treadH * 0.96);
      }
    }
    for (let wx of [-hw * 0.58, -hw * 0.18, hw * 0.22]) {
      ctx.beginPath();
      ctx.arc(wx, treadY, treadH * 0.32, 0, Math.PI * 2);
      ctx.fillStyle = '#64748b';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(wx, treadY, treadH * 0.14, 0, Math.PI * 2);
      ctx.fillStyle = '#e2e8f0';
      ctx.fill();
    }

    // Front rotary digging jaws / drill blades (open/close with frame 0..2)
    const jawOpen = (frame === 1 ? 0.28 : frame === 2 ? 0.52 : 0.08);
    ctx.save();
    ctx.translate(hw * 0.38, -hh * 0.05);
    for (let side of [-1, 1]) {
      ctx.save();
      ctx.scale(1, side);
      ctx.rotate(-jawOpen * 0.55);
      const jawGrad = ctx.createLinearGradient(0, 0, hw * 0.62, hh * 0.45);
      jawGrad.addColorStop(0, '#cbd5e1');
      jawGrad.addColorStop(0.5, '#f8fafc');
      jawGrad.addColorStop(1, '#475569');
      ctx.fillStyle = jawGrad;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.8 * scale;
      ctx.beginPath();
      ctx.moveTo(-4 * scale, -hh * 0.06);
      ctx.lineTo(hw * 0.58, -hh * 0.46);
      ctx.lineTo(hw * 0.46, -hh * 0.16);
      ctx.lineTo(hw * 0.32, -hh * 0.22);
      ctx.lineTo(hw * 0.22, -hh * 0.04);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // Main armored hull (3D metallic gradient: gold/amber for P1, emerald/teal for P2)
    const hullGrad = ctx.createLinearGradient(-hw, -hh, -hw, hh * 0.5);
    if (player2) {
      hullGrad.addColorStop(0, '#6ee7b7');
      hullGrad.addColorStop(0.45, '#10b981');
      hullGrad.addColorStop(1, '#065f46');
    } else {
      hullGrad.addColorStop(0, '#fde047');
      hullGrad.addColorStop(0.45, '#f59e0b');
      hullGrad.addColorStop(1, '#9a3412');
    }
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#1e1b18';
    ctx.lineWidth = 2.2 * scale;
    ctx.beginPath();
    ctx.moveTo(-hw * 0.82, hh * 0.38);
    ctx.lineTo(-hw * 0.88, -hh * 0.25);
    ctx.quadraticCurveTo(-hw * 0.75, -hh * 0.78, -hw * 0.1, -hh * 0.78);
    ctx.lineTo(hw * 0.35, -hh * 0.52);
    ctx.lineTo(hw * 0.48, -hh * 0.05);
    ctx.lineTo(hw * 0.35, hh * 0.38);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glossy cockpit canopy window
    const glassGrad = ctx.createLinearGradient(-hw * 0.35, -hh * 0.68, hw * 0.22, -hh * 0.05);
    glassGrad.addColorStop(0, '#e0f2fe');
    glassGrad.addColorStop(0.35, '#38bdf8');
    glassGrad.addColorStop(1, '#0369a1');
    ctx.fillStyle = glassGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6 * scale;
    ctx.beginPath();
    ctx.moveTo(-hw * 0.38, -hh * 0.12);
    ctx.lineTo(-hw * 0.28, -hh * 0.62);
    ctx.lineTo(hw * 0.16, -hh * 0.45);
    ctx.lineTo(hw * 0.25, -hh * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Window specular highlight
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.moveTo(-hw * 0.24, -hh * 0.54);
    ctx.lineTo(hw * 0.05, -hh * 0.43);
    ctx.lineTo(-hw * 0.02, -hh * 0.30);
    ctx.lineTo(-hw * 0.28, -hh * 0.36);
    ctx.closePath();
    ctx.fill();

    // Fireball plasma core indicator (bright fiery glow when charged, dim steel when recharging)
    const coreX = -hw * 0.58;
    const coreY = -hh * 0.12;
    const coreR = hh * 0.24;
    if (charged) {
      const aura = ctx.createRadialGradient(coreX, coreY, 1, coreX, coreY, coreR * 2.2);
      aura.addColorStop(0, 'rgba(255, 255, 200, 0.95)');
      aura.addColorStop(0.45, 'rgba(255, 110, 20, 0.75)');
      aura.addColorStop(1, 'rgba(255, 60, 0, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(coreX, coreY, coreR * 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fffbeb';
      ctx.strokeStyle = '#ea580c';
      ctx.lineWidth = 1.5 * scale;
      ctx.beginPath();
      ctx.arc(coreX, coreY, coreR * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5 * scale;
      ctx.beginPath();
      ctx.arc(coreX, coreY, coreR * 0.78, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawDiggerDeadOrGrave(ctx, x, y, ch) {
    const w = 16 * SX;
    const h = 15 * SY;
    const px = x * SX;
    const py = y * SY;
    const cx = px + w * 0.5;
    const by = py + h;

    if (ch === 25 || ch === 56) {
      // Knocked-out / upside-down Digger vehicle (shown during death arc before tombstone rises)
      ctx.save();
      ctx.translate(cx, py + h * 0.5);
      ctx.scale(1, -1);
      ctx.translate(-cx, -(py + h * 0.5));
      this._drawDiggerVehicle(ctx, x, y, 0, 0, false, 1.0, ch === 56);
      ctx.restore();
      return;
    }

    // Tombstone rising animation (ch 26..30 or 57..61 -> stage 1..5)
    const stage = ((ch >= 57 ? ch - 57 : ch - 26) + 1); // 1..5
    const frac = Math.min(1, stage / 5);
    const stoneW = w * 0.68;
    const stoneH = h * 0.86 * frac;
    const sx = cx - stoneW * 0.5;
    const sy = by - stoneH - 4;

    ctx.save();
    // Clip to above ground line
    ctx.beginPath();
    ctx.rect(px - 10, py - 10, w + 20, h + 14);
    ctx.clip();

    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.beginPath();
    ctx.ellipse(cx, by - 3, stoneW * 0.68, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3D Granite headstone with arched top
    const g = ctx.createLinearGradient(sx, sy, sx + stoneW, by);
    g.addColorStop(0, '#e2e8f0');
    g.addColorStop(0.45, '#94a3b8');
    g.addColorStop(1, '#475569');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.5;

    const r = stoneW * 0.5;
    ctx.beginPath();
    ctx.moveTo(sx, by - 4);
    ctx.lineTo(sx, sy + r);
    ctx.arc(cx, sy + r, r, Math.PI, 0, false);
    ctx.lineTo(sx + stoneW, by - 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (stage >= 3) {
      // Engraved cross & R.I.P.
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      const crossY = sy + r * 0.75;
      ctx.beginPath();
      ctx.moveTo(cx, crossY - 8);
      ctx.lineTo(cx, crossY + 12);
      ctx.moveTo(cx - 7, crossY - 1);
      ctx.lineTo(cx + 7, crossY - 1);
      ctx.stroke();

      if (stage >= 4) {
        ctx.fillStyle = '#1e293b';
        ctx.font = 'bold 14px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('R.I.P.', cx, sy + r * 1.55);
      }
    }

    // Fresh soil mound at the base
    const mound = ctx.createLinearGradient(cx, by - 12, cx, by + 4);
    mound.addColorStop(0, '#b45309');
    mound.addColorStop(1, '#451a03');
    ctx.fillStyle = mound;
    ctx.beginPath();
    ctx.ellipse(cx, by - 2, stoneW * 0.66, 8, 0, Math.PI, 0, false);
    ctx.fill();

    ctx.restore();
  }

  _drawGoldBag(ctx, x, y, ch) {
    const w = 16 * SX;
    const h = 15 * SY;
    const cx = x * SX + w * 0.5;
    const cy = y * SY + h * 0.52;

    if (ch >= 66 && ch <= 68) {
      // Broken gold pile (66 = freshly burst, 67 = settling, 68 = gleaming heap)
      const stage = ch - 66;
      ctx.save();
      ctx.translate(cx, y * SY + h * 0.68);

      // Golden glow
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, w * 0.65);
      glow.addColorStop(0, 'rgba(250, 204, 21, 0.45)');
      glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, w * 0.65, 0, Math.PI * 2);
      ctx.fill();

      // Torn burlap base
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.ellipse(0, 8, w * 0.44, h * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();

      // Heap of gleaming 3D gold coins / nuggets
      const coins = [
        [-22, 6, 13, 8], [20, 7, 13, 8], [0, 9, 15, 9],
        [-12, 0, 13, 8], [11, 1, 13, 8], [0, -5, 14, 9],
        [-4, 3, 12, 7], [6, -3, 11, 7],
      ];
      for (let i = 0; i < coins.length; i++) {
        const [ox, oy, rx, ry] = coins[i];
        const cg = ctx.createRadialGradient(ox - 3, oy - 3, 1, ox, oy, rx);
        cg.addColorStop(0, '#fef9c3');
        cg.addColorStop(0.5, '#facc15');
        cg.addColorStop(1, '#a16207');
        ctx.fillStyle = cg;
        ctx.strokeStyle = '#713f12';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(ox, oy + stage * 1.5, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    // Intact bag: 62 = stationary, 63 = wobble right, 64 = wobble left, 65 = falling
    const tilt = ch === 63 ? 0.18 : ch === 64 ? -0.18 : 0;
    const stretchY = ch === 65 ? 1.08 : 1.0;
    const stretchX = ch === 65 ? 0.92 : 1.0;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    ctx.scale(stretchX, stretchY);

    const bw = w * 0.42;
    const bh = h * 0.42;

    // Drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.beginPath();
    ctx.ellipse(0, bh * 0.82, bw * 0.92, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ruffled sack top frill (above the rope tie)
    const neckY = -bh * 0.52;
    const frillGrad = ctx.createLinearGradient(-bw * 0.4, neckY - 16, bw * 0.4, neckY);
    frillGrad.addColorStop(0, '#fde68a');
    frillGrad.addColorStop(1, '#b45309');
    ctx.fillStyle = frillGrad;
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-bw * 0.28, neckY);
    ctx.quadraticCurveTo(-bw * 0.46, neckY - 15, -bw * 0.16, neckY - 13);
    ctx.quadraticCurveTo(0, neckY - 18, bw * 0.16, neckY - 13);
    ctx.quadraticCurveTo(bw * 0.46, neckY - 15, bw * 0.28, neckY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Main plump sack body (3D radial leather/burlap shading)
    const sackGrad = ctx.createRadialGradient(-bw * 0.28, -bh * 0.05, 4, 0, bh * 0.1, bw * 1.15);
    sackGrad.addColorStop(0, '#fef08a');
    sackGrad.addColorStop(0.35, '#eab308');
    sackGrad.addColorStop(0.75, '#a16207');
    sackGrad.addColorStop(1, '#451a03');

    ctx.fillStyle = sackGrad;
    ctx.strokeStyle = '#3b1806';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-bw * 0.28, neckY);
    ctx.bezierCurveTo(-bw * 1.05, -bh * 0.2, -bw * 1.12, bh * 0.72, -bw * 0.48, bh * 0.84);
    ctx.quadraticCurveTo(0, bh * 0.94, bw * 0.48, bh * 0.84);
    ctx.bezierCurveTo(bw * 1.12, bh * 0.72, bw * 1.05, -bh * 0.2, bw * 0.28, neckY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Braided rope cinch around neck
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-bw * 0.34, neckY - 3.5, bw * 0.68, 7, 3.5);
    ctx.fill();
    ctx.stroke();

    // Gold "$" / coin emblem on the belly of the sack
    ctx.fillStyle = 'rgba(255, 251, 235, 0.78)';
    ctx.font = 'bold 22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', 0, bh * 0.22);

    ctx.restore();
  }

  _drawNobbin(ctx, x, y, ch) {
    const w = 16 * SX;
    const h = 15 * SY;
    const cx = x * SX + w * 0.5;
    const cy = y * SY + h * 0.5;
    const dead = ch === 72;
    const frame = dead ? 0 : (ch - 69) % 3;

    ctx.save();
    ctx.translate(cx, cy);
    if (dead) ctx.scale(1.22, 0.48);

    const rx = w * 0.38;
    const ry = h * 0.36;

    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(0, ry * 0.95, rx * 0.9, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Animated scuttling feet/tentacles
    const legSwing = (frame - 1) * 5;
    ctx.fillStyle = '#be123c';
    ctx.strokeStyle = '#4c0519';
    ctx.lineWidth = 1.8;
    for (let i = -1; i <= 1; i++) {
      const lx = i * rx * 0.52 + (i & 1 ? legSwing : -legSwing);
      const ly = ry * 0.75 + (frame === (i + 1) ? -3 : 2);
      ctx.beginPath();
      ctx.ellipse(lx, ly, 7.5, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Main spherical/organic body (rich ruby-magenta 3D radial shading)
    const bodyGrad = ctx.createRadialGradient(-rx * 0.3, -ry * 0.35, 3, 0, 0, rx * 1.15);
    bodyGrad.addColorStop(0, '#fda4af');
    bodyGrad.addColorStop(0.35, '#f43f5e');
    bodyGrad.addColorStop(0.75, '#be123c');
    bodyGrad.addColorStop(1, '#4c0519');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#4c0519';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Dorsal ridges / antennae bumps
    for (let sx of [-rx * 0.42, 0, rx * 0.42]) {
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(sx, -ry * 0.88, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pair of large glossy bug-eyes
    for (let side of [-1, 1]) {
      const ex = side * rx * 0.38;
      const ey = -ry * 0.12;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(ex, ey, 8.5, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Pupil
      const px = ex + (frame - 1) * 1.8;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(px, ey + 1, 4.2, 0, Math.PI * 2);
      ctx.fill();

      // Eye catchlight
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px - 1.5, ey - 1.8, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawHobbin(ctx, x, y, ch) {
    const w = 16 * SX;
    const h = 15 * SY;
    const cx = x * SX + w * 0.5;
    const cy = y * SY + h * 0.5;

    const facingLeft = ch >= 77;
    const dead = ch === 76 || ch === 80;
    const frame = dead ? 0 : (facingLeft ? ch - 77 : ch - 73) % 3;

    ctx.save();
    ctx.translate(cx, cy);
    if (facingLeft) ctx.scale(-1, 1);
    if (dead) ctx.scale(1.22, 0.48);

    const rx = w * 0.42;
    const ry = h * 0.38;

    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.beginPath();
    ctx.ellipse(0, ry * 0.95, rx * 0.95, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Back spikes / horns
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = 1.6;
    for (let a of [-2.4, -1.9, -1.4]) {
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * rx * 0.7, Math.sin(a) * ry * 0.7);
      ctx.lineTo(Math.cos(a - 0.12) * rx * 1.22, Math.sin(a - 0.12) * ry * 1.22);
      ctx.lineTo(Math.cos(a + 0.25) * rx * 0.75, Math.sin(a + 0.25) * ry * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Armored body (fiery purple-crimson-amber gradient)
    const bodyGrad = ctx.createRadialGradient(-rx * 0.2, -ry * 0.3, 4, 0, 0, rx * 1.15);
    bodyGrad.addColorStop(0, '#fdba74');
    bodyGrad.addColorStop(0.4, '#ea580c');
    bodyGrad.addColorStop(0.8, '#9a3412');
    bodyGrad.addColorStop(1, '#431407');

    const jawAngle = frame === 1 ? 0.28 : frame === 2 ? 0.52 : 0.08;

    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#270902';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, rx, jawAngle, Math.PI * 2 - jawAngle, false);
    ctx.lineTo(-rx * 0.15, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sharp white teeth inside the chomping mouth
    if (jawAngle > 0.1) {
      ctx.fillStyle = '#f8fafc';
      for (let i = 1; i <= 3; i++) {
        const tx = i * rx * 0.26;
        const tyTop = -Math.tan(jawAngle) * tx * 0.75;
        const tyBot = Math.tan(jawAngle) * tx * 0.75;
        ctx.beginPath();
        ctx.moveTo(tx - 3.5, tyTop);
        ctx.lineTo(tx, tyTop + 6);
        ctx.lineTo(tx + 3.5, tyTop);
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(tx - 3.5, tyBot);
        ctx.lineTo(tx, tyBot - 6);
        ctx.lineTo(tx + 3.5, tyBot);
        ctx.fill();
      }
    }

    // Fierce glowing yellow-red eye with angry brow
    const ex = rx * 0.18;
    const ey = -ry * 0.42;
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(ex, ey, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.arc(ex + 2, ey, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Angry brow line
    ctx.strokeStyle = '#270902';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(ex - 7, ey - 7);
    ctx.lineTo(ex + 8, ey - 3);
    ctx.stroke();

    ctx.restore();
  }

  _drawBonusItem(ctx, x, y) {
    const w = 16 * SX;
    const h = 15 * SY;
    const cx = x * SX + w * 0.5;
    const cy = y * SY + h * 0.5;

    ctx.save();
    ctx.translate(cx, cy);

    // Pulsing golden halo
    const pulse = 0.85 + 0.15 * Math.sin(this._tickCount * 0.25);
    const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, w * 0.58 * pulse);
    halo.addColorStop(0, 'rgba(253, 224, 71, 0.65)');
    halo.addColorStop(0.55, 'rgba(244, 63, 94, 0.28)');
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.58, 0, Math.PI * 2);
    ctx.fill();

    // Curved green stems & leaf
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-12, 8);
    ctx.quadraticCurveTo(-8, -14, 4, -22);
    ctx.moveTo(14, 10);
    ctx.quadraticCurveTo(10, -10, 4, -22);
    ctx.stroke();

    // Leaf
    ctx.fillStyle = '#4ade80';
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(4, -22);
    ctx.quadraticCurveTo(20, -26, 22, -14);
    ctx.quadraticCurveTo(10, -12, 4, -22);
    ctx.fill();
    ctx.stroke();

    // Twin glossy 3D ruby cherries
    for (const [ox, oy, r] of [[-12, 12, 13.5], [13, 14, 13.5]]) {
      const cg = ctx.createRadialGradient(ox - 4, oy - 5, 2, ox, oy, r);
      cg.addColorStop(0, '#fda4af');
      cg.addColorStop(0.35, '#e11d48');
      cg.addColorStop(0.8, '#881337');
      cg.addColorStop(1, '#4c0519');
      ctx.fillStyle = cg;
      ctx.strokeStyle = '#4c0519';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(ox, oy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glossy specular crescent
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.beginPath();
      ctx.ellipse(ox - 4.5, oy - 4.5, 4.2, 2.4, -0.6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawFireOrExplosion(ctx, x, y, ch) {
    const w = 8 * SX;
    const h = 8 * SY;
    const cx = x * SX + w * 0.5;
    const cy = y * SY + h * 0.5;

    const normCh = ch >= 88 ? ch - 6 : ch; // 82..84 fire, 85..87 explosion
    ctx.save();
    ctx.translate(cx, cy);

    if (normCh <= 84) {
      const frame = normCh - 82;
      const r = w * 0.46;

      // Dynamic tunnel illumination glow
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 2.4);
      glow.addColorStop(0, 'rgba(255, 255, 220, 0.95)');
      glow.addColorStop(0.35, 'rgba(251, 146, 60, 0.75)');
      glow.addColorStop(0.7, 'rgba(239, 68, 68, 0.35)');
      glow.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2.4, 0, Math.PI * 2);
      ctx.fill();

      // Rotating flame spikes
      ctx.rotate(frame * 1.05 + this._tickCount * 0.35);
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      const spikes = 7;
      for (let i = 0; i < spikes * 2; i++) {
        const rad = (i & 1) ? r * 0.58 : r * 1.08;
        const a = (i * Math.PI) / spikes;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      // White-hot plasma core
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Explosion frames 85..87 (stage 1..3)
      const stage = normCh - 84; // 1..3
      const maxR = w * (0.45 + stage * 0.25);

      const blast = ctx.createRadialGradient(0, 0, maxR * 0.15, 0, 0, maxR * 1.3);
      blast.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      blast.addColorStop(0.4, 'rgba(250, 204, 21, 0.85)');
      blast.addColorStop(0.75, 'rgba(239, 68, 68, 0.55)');
      blast.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = blast;
      ctx.beginPath();
      ctx.arc(0, 0, maxR * 1.3, 0, Math.PI * 2);
      ctx.fill();

      // Shockwave ring & flying embers
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 4 - stage * 0.8;
      ctx.beginPath();
      ctx.arc(0, 0, maxR * 0.82, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + stage * 0.4;
        const dist = maxR * (0.55 + (i & 1) * 0.35);
        ctx.beginPath();
        ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist, 4.5 - stage * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  _drawSprite(ctx, x, y, ch) {
    if (ch <= 0) return;

    // Normalize player-2 duplicate Digger range (31..61 -> 0..30)
    const isP2Digger = ch >= 32 && ch <= 61;
    const dch = isP2Digger ? ch - 31 : ch;

    if (dch >= 1 && dch <= 24) {
      // Digger vehicle
      const idx = dch - 1;
      const group = (idx / 6) | 0; // 0: Right, 1: Up, 2: Left, 3: Down
      const dir = group * 2;       // 0, 2, 4, 6
      const sub = idx % 6;
      const charged = sub < 3;
      const frame = sub % 3;
      this._drawDiggerVehicle(ctx, x, y, dir, frame, charged, 1.0, isP2Digger);
      return;
    }

    if (dch >= 25 && dch <= 30) {
      this._drawDiggerDeadOrGrave(ctx, x, y, ch);
      return;
    }

    if (ch >= 62 && ch <= 68) {
      this._drawGoldBag(ctx, x, y, ch);
      return;
    }

    if (ch >= 69 && ch <= 72) {
      this._drawNobbin(ctx, x, y, ch);
      return;
    }

    if (ch >= 73 && ch <= 80) {
      this._drawHobbin(ctx, x, y, ch);
      return;
    }

    if (ch === 81) {
      this._drawBonusItem(ctx, x, y);
      return;
    }

    if (ch >= 82 && ch <= 93) {
      this._drawFireOrExplosion(ctx, x, y, ch);
    }
  }

  _drawTitleScreenBackdrop(ctx) {
    // Draw the soil/cavern background and framed panels for the title screen
    ctx.drawImage(this.soilCanvas, 0, 0);

    ctx.save();

    // Top banner bar behind "D I G G E R"
    const bannerH = Math.round(14 * SY);
    const bannerGrad = ctx.createLinearGradient(0, 0, 0, bannerH);
    bannerGrad.addColorStop(0, 'rgba(5, 8, 18, 0.96)');
    bannerGrad.addColorStop(1, 'rgba(10, 14, 28, 0.90)');
    ctx.fillStyle = bannerGrad;
    ctx.fillRect(0, 0, HD_WIDTH, bannerH);

    // Bottom footer bar with crisp HD copyright calligraphy (replaces low-res RLE footer at y >= 176)
    const footerY = Math.round(176 * SY);
    const footerGrad = ctx.createLinearGradient(0, footerY, 0, HD_HEIGHT);
    footerGrad.addColorStop(0, 'rgba(8, 10, 18, 0.94)');
    footerGrad.addColorStop(1, 'rgba(4, 6, 12, 0.99)');
    ctx.fillStyle = footerGrad;
    ctx.fillRect(0, footerY, HD_WIDTH, HD_HEIGHT - footerY);

    const theme = HD_THEMES[this.pc.paletteIndex] || HD_THEMES[0];
    const [rr, rg, rb] = theme.rimLight;
    ctx.fillStyle = `rgba(${rr}, ${rg}, ${rb}, 0.5)`;
    ctx.fillRect(0, bannerH - 2, HD_WIDTH, 2);
    ctx.fillRect(0, footerY, HD_WIDTH, 2);

    // Left High Scores panel & Right Character Showcase panel aligned inside the rock frame
    const drawCard = (lx, ly, lw, lh) => {
      const hx = lx * SX;
      const hy = ly * SY;
      const hw = lw * SX;
      const hh = lh * SY;
      ctx.fillStyle = 'rgba(6, 10, 22, 0.88)';
      ctx.strokeStyle = `rgba(${rr}, ${rg}, ${rb}, 0.48)`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(hx, hy, hw, hh, 14);
      ctx.fill();
      ctx.stroke();
    };

    drawCard(8, 20, 148, 154);
    drawCard(164, 20, 148, 154);

    // Crisp HD copyright footer text
    const sigGrad = ctx.createLinearGradient(0, footerY + 18, 0, HD_HEIGHT - 16);
    sigGrad.addColorStop(0, theme.text[3][0]);
    sigGrad.addColorStop(0.5, theme.text[3][1]);
    sigGrad.addColorStop(1, theme.text[2][1]);
    ctx.font = 'italic bold 38px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.fillText('© 1983 Windmill Software Inc.', HD_WIDTH * 0.5 + 2, (footerY + HD_HEIGHT) * 0.5 + 3);
    ctx.fillStyle = sigGrad;
    ctx.fillText('© 1983 Windmill Software Inc.', HD_WIDTH * 0.5, (footerY + HD_HEIGHT) * 0.5);

    ctx.restore();
  }

  _drawHUD(ctx) {
    const hudH = Math.round(14 * SY);
    const g = ctx.createLinearGradient(0, 0, 0, hudH);
    g.addColorStop(0, 'rgba(8, 12, 24, 0.95)');
    g.addColorStop(1, 'rgba(14, 20, 38, 0.88)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, HD_WIDTH, hudH);

    // Subtle glowing separator line
    const theme = HD_THEMES[this.pc.paletteIndex] || HD_THEMES[0];
    const [r, gr, b] = theme.rimLight;
    ctx.fillStyle = `rgba(${r}, ${gr}, ${b}, 0.55)`;
    ctx.fillRect(0, hudH - 2, HD_WIDTH, 2);

    // Life icons (mini Digger vehicles)
    for (const icon of this.pc.lifeIcons.values()) {
      const dir = icon.ch === 111 ? 4 : 0;
      const p2 = icon.ch === 111;
      this._drawDiggerVehicle(ctx, icon.x, icon.y + 0.5, dir, 0, true, 0.78, p2);
    }
  }

  _drawTextLayer(ctx) {
    const pc = this.pc;
    const theme = HD_THEMES[pc.paletteIndex] || HD_THEMES[0];
    const cellW = 12 * SX;
    const cellH = 12 * SY;

    ctx.save();
    ctx.font = `900 ${Math.round(cellH * 0.92)}px "Segoe UI", system-ui, -apple-system, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const cell of pc.textCells.values()) {
      const cx = cell.x * SX + cellW * 0.5;
      const cy = cell.y * SY + cellH * 0.54;
      const stops = theme.text[cell.c] || theme.text[3];

      const grad = ctx.createLinearGradient(cx, cy - cellH * 0.45, cx, cy + cellH * 0.45);
      grad.addColorStop(0, stops[0]);
      grad.addColorStop(0.5, stops[1]);
      grad.addColorStop(1, stops[2]);

      // Crisp dark shadow + outline
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
      ctx.lineWidth = 6.5;
      ctx.strokeText(cell.ch, cx, cy + 2);

      ctx.fillStyle = grad;
      ctx.fillText(cell.ch, cx, cy);
    }

    ctx.restore();
  }

  render(ctx) {
    this._tickCount++;
    const pc = this.pc;
    const dig = pc.dig;

    this.updateSoilLayer();

    if (pc.titleMode) {
      this._drawTitleScreenBackdrop(ctx);
    } else {
      ctx.drawImage(this.soilCanvas, 0, 0);
      this._drawHUD(ctx);
    }

    // Draw all active emeralds
    const sparklePhase = (this._tickCount >> 3) & 3;
    const emSprite = this._getEmeraldSprite(pc.paletteIndex, pc.currentIntensity, sparklePhase);
    const padX = (emSprite.width - 16 * SX) * 0.5;
    const padY = (emSprite.height - 10 * SY) * 0.5;

    for (const em of pc.emeraldsMap.values()) {
      ctx.drawImage(emSprite, em.x * SX - padX, em.y * SY - padY);
    }

    // Draw all active sprites in z-order
    if (dig && dig.Sprite) {
      const S = dig.Sprite;
      for (let i = 0; i < 16; i++) {
        const slot = S.sprorder[i];
        if (S.sprenf[slot]) {
          this._drawSprite(ctx, S.sprx[slot], S.spry[slot], S.sprch[slot]);
        }
      }
    }

    // Draw crisp Full HD 32-bit text overlay
    this._drawTextLayer(ctx);
  }
}
