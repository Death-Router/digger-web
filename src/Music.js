// Music — sequenced background music for Digger.
//
// The three original tunes from the 1983 game are played here:
//   * "Popcorn" (Gershon Kingsley)        - gameplay background
//   * "William Tell" finale (Rossini)     - bonus mode
//   * "Funeral March" (Chopin)            - after the digger dies
//
// Notes come from melodies.js as [frequency_hz, duration_units] pairs.
//
// Tempo: the original PC Digger advanced one melody unit per interrupt tick,
// and each tune applied its own multiplier to that tick (see Sound.java,
// `noteduration = <tune>[p+1] * N`):
//     Popcorn (gameplay) x6, William Tell (bonus) x3, Funeral March x10.
// With the classic ~60 Hz interrupt that makes one tick 1/60 s.

import { bonusjingle, backgjingle, dirge } from './melodies.js';

const TICK_SECONDS = 1 / 60;  // one interrupt tick (the original ~60 Hz timer)
const UNIT_SCALE = {          // original per-tune duration multipliers
  [1]: 6,   // gameplay  "Popcorn"
  [0]: 3,   // bonus     "William Tell"
  [2]: 10,  // death     "Funeral March"
};
const TEMPO = 1.0;            // global speed factor (1.0 = original tempo)
const LOOKAHEAD = 0.30;       // schedule this far ahead (seconds)
const TICK_MS = 50;           // scheduler wake-up interval

export const TUNES = {
  GAMEPLAY: 1,
  BONUS: 0,
  DEATH: 2,
};

export class Music {
  constructor(sound) {
    this.sound = sound;
    this.ctx = null;          // AudioContext (owned by Sound)
    this.dest = null;         // destination GainNode
    this.volume = 0.35;       // music level 0..1
    this.enabled = true;

    this.tunes = {
      [TUNES.GAMEPLAY]: backgjingle,
      [TUNES.BONUS]: bonusjingle,
      [TUNES.DEATH]: dirge,
    };

    this.current = null;      // tune index or null
    this.noteIndex = 0;
    this.nextNoteTime = 0;    // AudioContext time for the next note
    this.timer = null;
    this.voices = [];         // active {osc1, osc2, gain}
    this._tuned = null;       // a prepared tune object
  }

  attach(ctx, destination) {
    this.ctx = ctx;
    this.dest = destination;
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.dest && this.ctx) {
      this.dest.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  setEnabled(on) {
    this.enabled = !!on;
    if (!this.enabled) this.stop();
    else if (this.current !== null) {
      const t = this.current;
      this.stop();
      this.play(t, true);
    }
  }

  // Build an absolute-time schedule for a tune starting at `startTime`.
  // Each melody unit lasts (unit * per-tune multiplier * tick) seconds, matching
  // the original PC game's timing.
  _prepare(tune, startTime) {
    const notes = this.tunes[tune];
    if (!notes) return null;
    const scale = UNIT_SCALE[tune] || 1;
    const unitSeconds = TICK_SECONDS * scale / TEMPO;
    let t = startTime;
    const scheduled = [];
    for (const [freq, units] of notes) {
      const dur = units * unitSeconds;
      if (freq > 0) scheduled.push({ freq, t, dur });
      t += dur;
    }
    return { notes: scheduled, startTime, endTime: t, index: 0 };
  }

  play(tune, restart) {
    if (!this.ctx || !this.enabled) {
      // Remember intent; attach() will kick it off once audio exists.
      this.current = tune;
      return;
    }
    if (this.current === tune && !restart) return;

    this.current = tune;
    this.noteIndex = 0;
    this.nextNoteTime = this.ctx.currentTime + 0.05;
    this._tuned = this._prepare(tune, this.nextNoteTime);

    // Fade the music bus in.
    if (this.dest) {
      const g = this.dest.gain;
      g.cancelScheduledValues(this.ctx.currentTime);
      g.setValueAtTime(Math.max(0.0001, g.value), this.ctx.currentTime);
      g.linearRampToValueAtTime(this.volume, this.ctx.currentTime + 0.05);
    }

    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => this._schedule(), TICK_MS);
    this._schedule();
  }

  stop() {
    this.current = null;
    this._tuned = null;
    this.noteIndex = 0;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (this.dest && this.ctx) {
      const g = this.dest.gain;
      const now = this.ctx.currentTime;
      g.cancelScheduledValues(now);
      g.setValueAtTime(g.value, now);
      g.linearRampToValueAtTime(0.0001, now + 0.08);
    }
  }

  // Scheduler: called often; queues notes whose start time is within LOOKAHEAD.
  _schedule() {
    if (!this.ctx || !this._tuned || !this.enabled) return;
    const now = this.ctx.currentTime;
    const tuned = this._tuned;
    const notes = tuned.notes;

    while (tuned.index < notes.length && notes[tuned.index].t < now + LOOKAHEAD) {
      const n = notes[tuned.index++];
      this._voice(n.freq, n.t, n.dur);
    }

    // Background and bonus tunes loop forever; the funeral march plays once.
    const shouldLoop = this.current === TUNES.GAMEPLAY || this.current === TUNES.BONUS;
    if (tuned.index >= notes.length && tuned.endTime < now + LOOKAHEAD) {
      if (shouldLoop) {
        const loopStart = Math.max(tuned.endTime, now + 0.02);
        this._tuned = this._prepare(this.current, loopStart);
      } else {
        // Finished: stop scheduling but leave the tune marked as done.
        this._tuned = null;
        if (this.timer) { clearInterval(this.timer); this.timer = null; }
      }
    }
  }

  // One note: two detuned oscillators through an ADSR gain.
  _voice(freq, when, dur) {
    const ctx = this.ctx;
    const dest = this.dest;
    if (!ctx || !dest) return;

    const g = ctx.createGain();
    g.connect(dest);

    const osc1 = ctx.createOscillator();
    osc1.type = 'square';
    osc1.frequency.value = freq;

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = freq * 1.005; // slight detune for warmth

    osc1.connect(g);
    osc2.connect(g);

    // ADSR — short attack/release avoids clicks, sustain keeps notes solid.
    const attack = Math.min(0.012, dur * 0.15);
    const release = Math.min(0.05, dur * 0.25);
    const sustain = Math.max(0.05, dur - attack - release);
    const peak = 0.55;

    const t0 = when;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + attack);
    g.gain.setValueAtTime(peak, t0 + attack + sustain);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + sustain + release);

    const end = t0 + attack + sustain + release + 0.02;
    osc1.start(t0);
    osc2.start(t0);
    osc1.stop(end);
    osc2.stop(end);

    const rec = { osc1, osc2, g };
    this.voices.push(rec);
    osc1.onended = () => {
      const i = this.voices.indexOf(rec);
      if (i >= 0) this.voices.splice(i, 1);
    };
  }

  // Immediately silence everything (used on pause / game over).
  silence() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const v of this.voices) {
      try {
        v.g.gain.cancelScheduledValues(now);
        v.g.gain.setValueAtTime(Math.max(0.0001, v.g.gain.value), now);
        v.g.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
        v.osc1.stop(now + 0.05);
        v.osc2.stop(now + 0.05);
      } catch (e) { /* already stopped */ }
    }
    this.voices.length = 0;
  }
}
