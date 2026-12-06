// Sound — sound effects + the original background music.
//
// SFX are synthesized square/saw voices. The three original tunes
// ("Popcorn", "William Tell", "Funeral March") are sequenced by Music.js on a
// dedicated music bus so they can be mixed independently.

import { Music } from './Music.js';

export class Sound {
  constructor(dig) {
    this.dig = dig;

    // State mirrored from the original for game-logic compatibility.
    this.wavetype = 2;
    this.t2val = 40;
    this.t0val = 0x7d00;
    this.musvol = 0;
    this.spkrmode = 0;
    this.timerrate = 0x7d0;
    this.timercount = 0;
    this.pulsewidth = 1;
    this.volume = 1;

    this.timerclock = 0;

    this.soundflag = true;
    this.musicflag = true;
    this.sndflag = false;
    this.soundpausedflag = false;

    this.musicplaying = false;
    this.musicp = 0;
    this.tuneno = 0;

    this.soundt0flag = false;
    this.int8flag = false;

    // ---- Web Audio engine ----
    this.audioCtx = null;
    this._masterGain = null;
    this._sfxGain = null;
    this._musicGain = null;
    this._masterVolume = 0.6;
    this._sfxVolume = 0.8;
    this._musicVolume = 0.35;

    this.musicEngine = new Music(this);
  }

  _ensureAudio() {
    if (this.audioCtx) {
      if (this.audioCtx.state === 'suspended') this.audioCtx.resume().catch(() => {});
      return;
    }
    const AC = (typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext));
    if (!AC) return;
    this.audioCtx = new AC();

    this._masterGain = this.audioCtx.createGain();
    this._masterGain.gain.value = this._masterVolume;
    this._masterGain.connect(this.audioCtx.destination);

    this._sfxGain = this.audioCtx.createGain();
    this._sfxGain.gain.value = this._sfxVolume;
    this._sfxGain.connect(this._masterGain);

    this._musicGain = this.audioCtx.createGain();
    this._musicGain.gain.value = 0.0001; // faded in by Music.play()
    this._musicGain.connect(this._masterGain);

    // Hand the engine over to the sequencer. If a tune was requested before
    // audio existed, start it now.
    this.musicEngine.attach(this.audioCtx, this._musicGain);
    this.musicEngine.setVolume(this._musicVolume);
    if (this.musicEngine.current !== null) {
      const t = this.musicEngine.current;
      this.musicEngine.current = null;
      this.musicEngine.play(t, true);
    }
  }

  setMasterVolume(v) {
    this._masterVolume = Math.max(0, Math.min(1, v));
    if (this._masterGain) this._masterGain.gain.value = this._masterVolume;
  }
  getMasterVolume() { return this._masterVolume; }
  setSfxVolume(v) {
    this._sfxVolume = Math.max(0, Math.min(1, v));
    if (this._sfxGain) this._sfxGain.gain.value = this._sfxVolume;
  }
  getSfxVolume() { return this._sfxVolume; }
  setMusicVolume(v) {
    this._musicVolume = Math.max(0, Math.min(1, v));
    this.musicEngine.setVolume(this._musicVolume);
  }
  getMusicVolume() { return this._musicVolume; }

  setMusicEnabled(on) {
    this.musicflag = !!on;
    this.musicEngine.setEnabled(!!on);
  }
  isMusicEnabled() { return this.musicflag; }
  setMusicVolume() {}
  getMusicVolume() { return 0; }

  // -- low-level synth helpers --
  _startVoice(freq, dur, type, vol) {
    if (!this.audioCtx) return;
    const osc = this.audioCtx.createOscillator();
    const g = this.audioCtx.createGain();
    osc.type = type || 'square';
    osc.frequency.value = freq;
    const t = this.audioCtx.currentTime;
    const level = vol != null ? vol : 1.0;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(level, t + 0.005);
    g.gain.setValueAtTime(level, t + Math.max(0.01, dur - 0.02));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this._sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _sweepVoice(f0, f1, dur, type, vol) {
    if (!this.audioCtx) return;
    const osc = this.audioCtx.createOscillator();
    const g = this.audioCtx.createGain();
    osc.type = type || 'square';
    const t = this.audioCtx.currentTime;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    const level = vol != null ? vol : 1.0;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(level, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this._sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  // -- public game-facing API --
  initsound() {
    this.soundt0flag = true;
    this.sndflag = true;
    this.setsoundt2();
    this.soundstop();
    this.startint8();
    this._ensureAudio();
  }

  killsound() { }

  // ---- music ----
  // tune: 0 = bonus jingle, 1 = gameplay background, 2 = death march
  music(tune) {
    this.tuneno = tune;
    this._ensureAudio();
    if (!this.musicflag) return;
    this.musicEngine.play(tune);
    this.musicplaying = true;
  }

  musicoff() {
    this.musicplaying = false;
    this.musicp = 0;
    if (this.musicEngine) this.musicEngine.stop();
  }

  // Called each frame to update SFX state (kept for logic parity).
  soundint() {
    this.timerclock++;
    if (this.soundflag && !this.sndflag) this.sndflag = true;
    if (!this.soundflag && this.sndflag) {
      this.sndflag = false;
      this.setsoundt2();
    }
  }

  // ---- SFX triggers (synthesized) ----

  sound1up() {
    this._ensureAudio();
    this._startVoice(523.25, 0.10, 'square', 0.45);
    setTimeout(() => this._startVoice(659.25, 0.10, 'square', 0.45), 100);
    setTimeout(() => this._startVoice(783.99, 0.18, 'square', 0.45), 200);
  }
  sound1upoff() {}

  soundbonus() { this._ensureAudio(); this._startVoice(880, 0.05, 'square', 0.35); }
  soundbonusoff() {}

  soundbreak() { this._ensureAudio(); this._startVoice(120, 0.20, 'sawtooth', 0.5); }
  soundbreakoff() {}

  soundddie() { this._ensureAudio(); this._sweepVoice(600, 80, 0.6, 'square', 0.5); }
  soundddieoff() {}

  soundeatm() { this._ensureAudio(); this._sweepVoice(300, 900, 0.12, 'square', 0.5); }
  soundeatmoff() {}

  soundem() { this._ensureAudio(); this._startVoice(1200, 0.03, 'square', 0.3); }
  soundemerald() { this._ensureAudio(); this._startVoice(1200, 0.04, 'square', 0.35); }
  soundemeraldoff() {}
  soundemoff() {}

  soundexplode() { this._ensureAudio(); this._sweepVoice(300, 40, 0.45, 'sawtooth', 0.6); }
  soundexplodeoff() {}

  soundfall() { this._ensureAudio(); this._startVoice(180, 0.10, 'square', 0.4); }
  soundfalloff() {}

  soundfire() { this._ensureAudio(); this._sweepVoice(200, 900, 0.14, 'square', 0.4); }
  soundfireoff() {}

  soundgold() {
    this._ensureAudio();
    [523.25, 659.25, 783.99, 1046.50].forEach((f, i) =>
      setTimeout(() => this._startVoice(f, 0.11, 'square', 0.45), i * 85));
  }
  soundgoldoff() {}

  soundwobble() { this._ensureAudio(); this._startVoice(392, 0.05, 'square', 0.25); }
  soundwobbleoff() {}

  soundlevdone() {
    this._ensureAudio();
    const seq = [0x8e8, 0x712, 0x5f2, 0x7f0, 0x6ac, 0x54c, 0x712, 0x5f2, 0x4b8, 0x474];
    seq.forEach((d, i) => {
      const f = 1193180 / d;
      setTimeout(() => this._startVoice(f, 0.1, 'square', 0.45), i * 115);
    });
  }
  soundlevdoneoff() {}

  soundpause() {
    this.soundpausedflag = true;
    this._pausedTune = this.musicEngine.current;
    if (this.musicEngine) { this.musicEngine.stop(); this.musicEngine.silence(); }
  }

  soundpauseoff() {
    this.soundpausedflag = false;
    // Resume whatever tune was playing before the pause.
    if (this._pausedTune !== null && this._pausedTune !== undefined) {
      this.musicEngine.play(this._pausedTune, true);
      this._pausedTune = null;
    }
  }

  soundstop() {
    this.soundfalloff();
    this.soundwobbleoff();
    this.soundfireoff();
    this.soundbonusoff();
    this.soundexplodeoff();
    this.soundbreakoff();
    this.soundemoff();
    this.soundemeraldoff();
    this.soundgoldoff();
    this.soundeatmoff();
    this.soundddieoff();
    this.sound1upoff();
  }

  setsoundmode() {}
  setsoundt2() {}
  sett2val() {}
  startint8() { this.int8flag = true; }
  stopint8() { this.int8flag = false; }
  setupsound() {}
}
