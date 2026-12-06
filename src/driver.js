// driver.js — bootstrap the game, wire keyboard/gamepad, modern UI overlay,
// Full HD 1920x1080 32-bit RGBA canvas rendering, and settings persistence.

import { Digger } from './Digger.js';
import { HD_WIDTH, HD_HEIGHT } from './RendererHD.js';

const canvas = document.getElementById('screen');
canvas.width = HD_WIDTH;
canvas.height = HD_HEIGHT;
const ctx = canvas.getContext('2d');

const game = new Digger();
// Expose for debugging / automated checks.
window.__diggerGame = game;

// Render Full HD 1920x1080 32-bit RGBA scene onto the backing canvas.
game._blit = () => {
  game.Pc.renderHD(ctx);
};

// ---- settings ----
const SETTINGS_KEY = 'digger-settings';
let settings = { master: 0.6, music: 0.35, sfx: 0.8, speed: 1.0, muted: false, musicOn: true, palette: 1 };
try {
  const raw = localStorage.getItem(SETTINGS_KEY);
  if (raw) settings = Object.assign(settings, JSON.parse(raw));
} catch (e) {}

function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) {}
}

function applySettings() {
  game.Sound.setMasterVolume(settings.muted ? 0 : settings.master);
  game.Sound.setSfxVolume(settings.sfx);
  game.Sound.setMusicVolume(settings.music);
  game.Sound.setMusicEnabled(settings.musicOn);
  game.setSpeed(settings.speed);
  game.Pc.setPalette(settings.palette);
}
applySettings();

// ---- palette cycling ----
const PALETTE_NAMES = ['Blue', 'Orange', 'Red', 'Cyan'];
function cyclePalette(dir) {
  const n = PALETTE_NAMES.length;
  settings.palette = ((settings.palette + (dir || 1)) % n + n) % n;
  game.Pc.setPalette(settings.palette);
  updatePaletteBtn();
  saveSettings();
}
function updatePaletteBtn() {
  const el = document.getElementById('pal-name');
  if (el) el.textContent = PALETTE_NAMES[settings.palette] || 'Blue';
}

// ---- keyboard mapping ----
const KEYMAP = {
  'ArrowLeft': 0x4b, 'ArrowRight': 0x4d, 'ArrowUp': 0x48, 'ArrowDown': 0x50,
  'a': 0x4b, 'A': 0x4b, 'd': 0x4d, 'D': 0x4d, 'w': 0x48, 'W': 0x48, 's': 0x50, 'S': 0x50,
  'k': 0x4b, 'K': 0x4b, 'm': 0x4d, 'M': 0x4d, 'h': 0x48, 'H': 0x48, 'p': 0x50, 'P': 0x50,
};
const FIRE_KEYS = [';', ':', ' ', 'f', 'F'];

function keyToInternal(key) {
  if (KEYMAP[key] !== undefined) return KEYMAP[key];
  if (key.length === 1) return key.charCodeAt(0);
  return 0;
}

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key;
  // Palette cycling is a local shortcut and does not reach the game — except
  // during high-score entry, where "C" is a perfectly good initial.
  if ((k === 'c' || k === 'C') && game._state !== 'initials') {
    cyclePalette(1);
    e.preventDefault();
    return;
  }
  if (FIRE_KEYS.indexOf(k) !== -1) {
    // On the title screen any key (including fire) starts the game.
    if (game._state === 'title' || game._state === 'gameover') {
      game.Input.akeypressed = 32;
      game.Input.keypressed = 32;
    } else if (game._state === 'initials') {
      // High-score entry: a space counts as a character like any other.
      game.Input.keypressed = 32;
    } else {
      game.Input.processkey(0x3b);
      game.Input.keypressed = game.Input.keypressed || 0x3b;
    }
    e.preventDefault();
    return;
  }
  if (k === 'Escape') {
    game.Input.processkey(27);
    game.Input.akeypressed = 27;
    game.Input.keypressed = 27;
    e.preventDefault();
    return;
  }
  // High-score entry: pass single printable characters and Backspace straight
  // through, so they are not swallowed by the movement map.
  if (game._state === 'initials') {
    if (k === 'Backspace') {
      game.Input.keypressed = 8;
    } else if (k.length === 1) {
      game.Input.keypressed = k.charCodeAt(0) & 0x7f;
    }
    e.preventDefault();
    return;
  }
  const internal = keyToInternal(k);
  // On the title/gameover screen ANY key starts the game (classic behaviour),
  // even keys the movement map would otherwise consume.
  if (game._state === 'title' || game._state === 'gameover') {
    game.Input.akeypressed = internal || (e.keyCode ? e.keyCode & 0x7f : 32);
    game.Input.keypressed = game.Input.akeypressed || 32;
    e.preventDefault();
    return;
  }
  if (internal === 0) {
    // Any other key counts as "start" for the title screen. Prefer the
    // printable code; for named keys (Enter, Tab, ...) fall back to the
    // browser keyCode so teststart() still sees a non-zero key.
    let code = 0;
    if (k.length === 1) code = k.charCodeAt(0) & 0x7f;
    else if (e.keyCode) code = e.keyCode & 0x7f;
    if (code) {
      game.Input.akeypressed = code;
      game.Input.keypressed = code;
    }
    e.preventDefault();
    return;
  }
  game.Input.processkey(internal);
  e.preventDefault();
});

window.addEventListener('keyup', (e) => {
  const k = e.key;
  // On the title/gameover screen key releases must not overwrite the
  // "start" key that was queued on keydown.
  if (game._state === 'title' || game._state === 'gameover') {
    e.preventDefault();
    return;
  }
  // During high-score entry only keydown matters; ignore releases.
  if (game._state === 'initials') {
    e.preventDefault();
    return;
  }
  if (FIRE_KEYS.indexOf(k) !== -1) {
    game.Input.processkey(0xbb);
    e.preventDefault();
    return;
  }
  const internal = keyToInternal(k);
  if (internal !== 0) {
    game.Input.processkey(0x80 | internal);
    e.preventDefault();
  }
});

// ---- gamepad polling ----
const GAMEPAD_BTNS = { 12: 0x48, 13: 0x50, 14: 0x4b, 15: 0x4d }; // d-pad
let gpState = { up: false, down: false, left: false, right: false, fire: false };

function pollGamepad() {
  const pads = (typeof navigator !== 'undefined' && navigator.getGamepads) ? navigator.getGamepads() : [];
  let ax = 0, ay = 0, fire = false, up = false, down = false, left = false, right = false;
  for (const pad of pads) {
    if (!pad) continue;
    ax += pad.axes[0] || 0;
    ay += pad.axes[1] || 0;
    if (pad.buttons[0] && pad.buttons[0].pressed) fire = true;
    if (pad.buttons[12] && pad.buttons[12].pressed) up = true;
    if (pad.buttons[13] && pad.buttons[13].pressed) down = true;
    if (pad.buttons[14] && pad.buttons[14].pressed) left = true;
    if (pad.buttons[15] && pad.buttons[15].pressed) right = true;
  }
  if (Math.abs(ax) > 0.4) { if (ax > 0) right = true; else left = true; }
  if (Math.abs(ay) > 0.4) { if (ay > 0) down = true; else up = true; }
  // drive Input state
  if (left && !gpState.left) { gpState.left = true; game.Input.processkey(0x4b); }
  else if (!left && gpState.left) { gpState.left = false; game.Input.processkey(0xcb); }
  if (right && !gpState.right) { gpState.right = true; game.Input.processkey(0x4d); }
  else if (!right && gpState.right) { gpState.right = false; game.Input.processkey(0xcd); }
  if (up && !gpState.up) { gpState.up = true; game.Input.processkey(0x48); }
  else if (!up && gpState.up) { gpState.up = false; game.Input.processkey(0xc8); }
  if (down && !gpState.down) { gpState.down = true; game.Input.processkey(0x50); }
  else if (!down && gpState.down) { gpState.down = false; game.Input.processkey(0xd0); }
  if (fire && !gpState.fire) { gpState.fire = true; game.Input.processkey(0x3b); }
  else if (!fire && gpState.fire) { gpState.fire = false; game.Input.processkey(0xbb); }
}

// ---- modern UI overlay ----
const ui = document.getElementById('ui');
function initUI() {
  document.getElementById('btn-pause').addEventListener('click', () => togglePause());
  document.getElementById('btn-restart').addEventListener('click', () => restart());
  document.getElementById('btn-mute').addEventListener('click', () => toggleMute());
  document.getElementById('btn-help').addEventListener('click', () => toggleHelp());
  document.getElementById('btn-pal').addEventListener('click', () => cyclePalette(1));
  document.getElementById('btn-clearscores').addEventListener('click', () => clearHighScores());

  document.getElementById('speed').addEventListener('input', (e) => {
    settings.speed = parseFloat(e.target.value);
    document.getElementById('speed-val').textContent = settings.speed.toFixed(1) + 'x';
    applySettings(); saveSettings();
  });
  document.getElementById('vol-music').addEventListener('input', (e) => {
    settings.music = parseFloat(e.target.value);
    applySettings(); saveSettings();
  });
  document.getElementById('vol-sfx').addEventListener('input', (e) => {
    settings.sfx = parseFloat(e.target.value);
    applySettings(); saveSettings();
  });
  document.getElementById('btn-music').addEventListener('click', () => toggleMusic());
  document.getElementById('speed').value = settings.speed;
  document.getElementById('speed-val').textContent = settings.speed.toFixed(1) + 'x';
  document.getElementById('vol-music').value = settings.music;
  document.getElementById('vol-sfx').value = settings.sfx;
  updateMusicBtn();
  updatePaletteBtn();
  updateMuteBtn();
  document.getElementById('help-panel').style.display = 'none';
  document.getElementById('settings-panel').style.display = 'none';
}
function updateMuteBtn() {
  document.getElementById('btn-mute').textContent = settings.muted ? '🔇' : '🔊';
}
function updateMusicBtn() {
  const b = document.getElementById('btn-music');
  if (b) b.textContent = settings.musicOn ? '🎵' : '🚫';
}
function toggleMusic() {
  settings.musicOn = !settings.musicOn;
  updateMusicBtn();
  applySettings(); saveSettings();
}
function toggleMute() {
  settings.muted = !settings.muted;
  updateMuteBtn();
  applySettings(); saveSettings();
}
function togglePause() {
  // Pause only applies mid-game; for simplicity we use Escape-free pause via Input
  if (game._state === 'play') {
    game.Sound.soundpause();
    game._state = 'paused';
    game._resumeState = 'play';
  }
}
function restart() {
  game._acc = 0;
  game.Main.main();
}
function toggleHelp() {
  const p = document.getElementById('help-panel');
  p.style.display = (p.style.display === 'none') ? 'block' : 'none';
}

// Wipe the high-score table (asks first, since this cannot be undone).
function clearHighScores() {
  const ok = (typeof window !== 'undefined' && window.confirm)
    ? window.confirm('Clear the high-score table?\n\nThis cannot be undone.')
    : true;
  if (!ok) return;
  game.Scores.clearHighscores();
  // Refresh whatever is on screen so the cleared table is visible right away.
  if (game._state === 'title') {
    game.Main.main();
  } else {
    game.Pc.gclear();
    game.Scores.showtable();
    game.newframe();
  }
}

// ---- game loop ----
let last = performance.now();
function loop(now) {
  const elapsed = now - last;
  last = now;
  game._acc = game._acc || 0;
  game._acc += elapsed;
  const stepMs = Math.max(1, game.frametime);
  let guard = 0;
  while (game._acc >= stepMs && guard < 10) {
    game._acc -= stepMs;
    game.tick();
    guard++;
  }
  if (guard === 10) game._acc = 0;
  pollGamepad();
  requestAnimationFrame(loop);
}

// unlock audio on first interaction
function unlockAudio() {
  try { game.Sound._ensureAudio(); } catch (e) {}
  window.removeEventListener('pointerdown', unlockAudio);
  window.removeEventListener('keydown', unlockAudio);
}
window.addEventListener('pointerdown', unlockAudio);
window.addEventListener('keydown', unlockAudio);

initUI();
requestAnimationFrame(loop);
