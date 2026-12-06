// Scores — scoring & high scores (port of Scores.java).
// Network submission is stubbed out; scores are kept in-memory only.

const STORAGE_KEY = 'digger-highscores';

export class GameState {
  constructor() { this.lives = 0; this.level = 0; this.dead = false; this.levdone = false; }
}

export class Scores {
  constructor(dig) {
    this.dig = dig;
    this.scorehigh = new Array(12).fill(0);
    this.scoreinit = new Array(11).fill('...');
    this.scoret = 0;
    this.score1 = 0;
    this.score2 = 0;
    this.nextbs1 = 0;
    this.nextbs2 = 0;
    this.bonusscore = 20000;
    this.gotinitflag = false;
    this.hsbuf = '';
  }

  loadHighscores() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        for (let i = 1; i <= 10; i++) {
          this.scoreinit[i] = data.initials[i - 1] || '...';
          this.scorehigh[i + 1] = data.scores[i - 1] || 0;
        }
      }
    } catch (e) { /* ignore */ }
  }

  saveHighscores() {
    try {
      const data = {
        initials: this.scoreinit.slice(1, 11),
        scores: this.scorehigh.slice(2, 12),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) { /* ignore */ }
  }

  /** Wipe the stored high-score table and reset the in-memory copy. */
  clearHighscores() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }
    for (let i = 1; i <= 10; i++) {
      this.scoreinit[i] = '...';
      this.scorehigh[i + 1] = 0;
    }
    this.scorehigh[11] = 0;
    this.scoreinit[0] = '...';
    this.scoret = 0;
  }

  addscore(score) {
    if (this.dig.Main.getcplayer() === 0) {
      this.score1 += score;
      if (this.score1 > 999999) this.score1 = 0;
      this.writenum(this.score1, 0, 0, 6, 1);
      if (this.score1 >= this.nextbs1) {
        if (this.dig.Main.getlives(1) < 5) {
          this.dig.Main.addlife(1);
          this.dig.Drawing.drawlives();
        }
        this.nextbs1 += this.bonusscore;
      }
    } else {
      this.score2 += score;
      if (this.score2 > 999999) this.score2 = 0;
      if (this.score2 < 100000) this.writenum(this.score2, 236, 0, 6, 1);
      else this.writenum(this.score2, 248, 0, 6, 1);
      if (this.score2 > this.nextbs2) {
        if (this.dig.Main.getlives(2) < 5) {
          this.dig.Main.addlife(2);
          this.dig.Drawing.drawlives();
        }
        this.nextbs2 += this.bonusscore;
      }
    }
    this.dig.Main.incpenalty();
    this.dig.Main.incpenalty();
    this.dig.Main.incpenalty();
  }

  drawscores() {
    this.writenum(this.score1, 0, 0, 6, 3);
    if (this.dig.Main.nplayers === 2)
      if (this.score2 < 100000) this.writenum(this.score2, 236, 0, 6, 3);
      else this.writenum(this.score2, 248, 0, 6, 3);
  }

  endofgame() {
    let i, j;
    this.addscore(0);
    if (this.dig.Main.getcplayer() === 0) this.scoret = this.score1;
    else this.scoret = this.score2;
    if (this.scoret > this.scorehigh[11]) {
      this.dig.Pc.gclear();
      this.drawscores();
      this.dig.Main.pldispbuf = 'PLAYER ';
      this.dig.Main.pldispbuf += (this.dig.Main.getcplayer() === 0 ? '1' : '2');
      this.dig.Drawing.outtext(this.dig.Main.pldispbuf, 108, 0, 2);
      this.dig.Drawing.outtext(' NEW HIGH SCORE ', 64, 40, 2);
      this.getinitials();
      // The high-score entry is completed later, by the 'initials' state in
      // Digger.tick(), because it needs to wait for key presses.
    } else {
      this.dig.Main.cleartopline();
      this.dig.Drawing.outtext('GAME OVER', 104, 0, 3);
      this.dig.Sound.killsound();
      for (j = 0; j < 20; j++)
        for (i = 0; i < 2; i++) {
          this.dig.Pc.ginten(1 - (i & 1));
          this.dig.newframe();
        }
    }
  }

  /** True when the finished game earned a place in the table. */
  isHighScore() {
    return this.scoret > this.scorehigh[11];
  }

  // Draw the initial-entry prompt and arm the asynchronous entry state.
  getinitials() {
    // Reset the entry state FIRST, so the first render starts from an empty
    // three-slot prompt and never shows a leftover letter from an earlier game.
    this.dig._initPos = 0;
    this.dig._initChars = [' ', ' ', ' '];

    this.dig.Pc.gclear();
    this.drawscores();
    this.dig.Drawing.outtext(this.dig.Main.pldispbuf || '', 108, 0, 2);
    this.dig.Drawing.outtext(' NEW HIGH SCORE ', 64, 40, 2);
    this.dig.Drawing.outtext('ENTER YOUR', 100, 70, 3);
    this.dig.Drawing.outtext(' INITIALS', 100, 90, 3);
    this.scoreinit[0] = '...';
    this.gotinitflag = false;
    this.dig.Sound.killsound();
    this._renderInitials();
  }

  // Draw the three slots, underlining the one being edited.
  _renderInitials() {
    const pos = this.dig._initPos || 0;
    const chars = this.dig._initChars || [' ', ' ', ' '];
    for (let i = 0; i < 3; i++) {
      const filled = chars[i] && chars[i] !== ' ';
      // The active, still-empty slot shows an underscore cursor; a filled slot
      // shows its letter; the rest stay blank.
      let ch;
      if (filled) ch = chars[i];
      else if (i === pos) ch = '_';
      else ch = ' ';
      this.dig.Pc.gwrite(128 + i * 24, 130, ch, 3);
    }
  }

  /** Feed one typed character into the initials entry. Returns true when done. */
  typeInitial(code) {
    // Backspace (8) must be handled before getasciikey(), which rejects it.
    if (code === 8) {
      if (this.dig._initPos > 0) {
        this.dig._initPos--;
        this.dig._initChars[this.dig._initPos] = ' ';
        this._renderInitials();
      }
      return false;
    }
    const ascii = this.dig.Input.getasciikey(code);
    if (ascii === 0) return false;
    const ch = String.fromCharCode(ascii).toUpperCase();
    this.dig._initChars[this.dig._initPos] = ch;
    this.dig._initPos++;
    this._renderInitials();
    if (this.dig._initPos >= 3) {
      this.finishInitials();
      return true;
    }
    return false;
  }

  /** Commit the entered initials into the table. */
  finishInitials() {
    this.scoreinit[0] = this.dig._initChars.join('').replace(/ /g, '.');
    this.shufflehigh();
    this.saveHighscores();
    this.gotinitflag = true;
  }

  initscores() { this.addscore(0); }

  loadscores() { this.loadHighscores(); }

  numtostring(n) {
    let p = '';
    let x;
    for (x = 0; x < 6; x++) {
      p = String(n % 10) + p;
      n = Math.floor(n / 10);
      if (n === 0) { x++; break; }
    }
    for (; x < 6; x++) p = ' ' + p;
    return p;
  }

  scorebonus() { this.addscore(1000); }
  scoreeatm() { this.addscore(this.dig.eatmsc * 200); this.dig.eatmsc <<= 1; }
  scoreemerald() { this.addscore(25); }
  scoregold() { this.addscore(500); }
  scorekill() { this.addscore(250); }
  scoreoctave() { this.addscore(250); }

  showtable() {
    this.dig.Drawing.outtext('HIGH SCORES', 16, 25, 3);
    let col = 2;
    for (let i = 1; i < 11; i++) {
      this.hsbuf = this.scoreinit[i] + '  ' + this.numtostring(this.scorehigh[i + 1]);
      this.dig.Drawing.outtext(this.hsbuf, 16, 31 + 13 * i, col);
      col = 1;
    }
  }

  shufflehigh() {
    let i, j;
    for (j = 10; j > 1; j--)
      if (this.scoret < this.scorehigh[j]) break;
    for (i = 10; i > j; i--) {
      this.scorehigh[i + 1] = this.scorehigh[i];
      this.scoreinit[i] = this.scoreinit[i - 1];
    }
    this.scorehigh[j + 1] = this.scoret;
    this.scoreinit[j] = this.scoreinit[0];
  }

  writecurscore(bp6) {
    if (this.dig.Main.getcplayer() === 0) this.writenum(this.score1, 0, 0, 6, bp6);
    else if (this.score2 < 100000) this.writenum(this.score2, 236, 0, 6, bp6);
    else this.writenum(this.score2, 248, 0, 6, bp6);
  }

  writenum(n, x, y, w, c) {
    let xp = (w - 1) * 12 + x;
    while (w > 0) {
      let d = n % 10;
      if (w > 1 || d > 0) this.dig.Pc.gwrite(xp, y, String.fromCharCode(d + 48), c);
      n = Math.floor(n / 10);
      w--;
      xp -= 12;
    }
  }

  zeroscores() {
    this.score2 = 0;
    this.score1 = 0;
    this.scoret = 0;
    this.nextbs1 = this.bonusscore;
    this.nextbs2 = this.bonusscore;
  }
}

// GameState is exported above via `export class GameState`.

