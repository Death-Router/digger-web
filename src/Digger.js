// Digger — main game class (port of Digger.java).
// Coordinates all subsystems and per-frame updates.

import { Pc } from './Pc.js';
import { Sprite } from './Sprite.js';
import { Drawing } from './Drawing.js';
import { Input } from './Input.js';
import { Sound } from './Sound.js';
import { Bags } from './Bags.js';
import { Monsters } from './Monster.js';
import { Scores } from './Scores.js';
import { Main } from './Main.js';
import { cgatitledat } from './gfxdata.js';

export class Digger {
  constructor() {
    this.MAX_RATE = 200;
    this.MIN_RATE = 40;
    this.width = 320;
    this.height = 200;
    this.frametime = 66;

    this.Bags = new Bags(this);
    this.Main = new Main(this);
    this.Sound = new Sound(this);
    this.Monster = new Monsters(this);
    this.Scores = new Scores(this);
    this.Drawing = new Drawing(this);
    this.Input = new Input(this);
    this.Pc = new Pc(this);

    this.Sprite = new Sprite(this);

    // per-game state
    this.diggerx = 0; this.diggery = 0; this.diggerh = 0; this.diggerv = 0;
    this.diggerrx = 0; this.diggerry = 0; this.digmdir = 0; this.digdir = 0;
    this.digtime = 0; this.rechargetime = 0; this.firex = 0; this.firey = 0;
    this.firedir = 0; this.expsn = 0; this.deathstage = 0; this.deathbag = 0;
    this.deathani = 0; this.deathtime = 0; this.startbonustimeleft = 0;
    this.bonustimeleft = 0; this.eatmsc = 0; this.emocttime = 0;

    this.emmask = 0;
    this.emfield = new Array(150).fill(0);

    this.digonscr = false; this.notfiring = false; this.bonusvisible = false;
    this.bonusmode = false; this.diggervisible = false;

    this.time = 0;
    this.ftime = 50;

    this.embox = [8,12,12,9,16,12,6,9];
    this.deatharc = [3,5,6,6,5,3,0];

    this._state = 'boot';
    this._x = 0;
    this._frame = 0;
    this._flashT = 0;
    this._t = 0;
    this._speed = 1.0;  // gameplay speed multiplier
    this._acc = 0;      // frame accumulator (driven by RAF loop)

    // title data
    this.Pc._titledat = cgatitledat;
  }

  // Set gameplay speed (1.0 = original). Scales frametime inversely.
  setSpeed(mult) {
    this._speed = Math.max(0.25, Math.min(4.0, mult));
    // frametime base 66ms at 1x
    const base = 66;
    this.frametime = Math.round(base / this._speed);
  }

  checkdiggerunderbag(h, v) {
    if (this.digmdir === 2 || this.digmdir === 6)
      if (((this.diggerx - 12) / 20 | 0) === h)
        if (((this.diggery - 18) / 18 | 0) === v || ((this.diggery - 18) / 18 | 0) + 1 === v)
          return true;
    return false;
  }

  countem() {
    let x, y, n = 0;
    for (x = 0; x < 15; x++)
      for (y = 0; y < 10; y++)
        if ((this.emfield[y * 15 + x] & this.emmask) !== 0) n++;
    return n;
  }

  createbonus() {
    this.bonusvisible = true;
    this.Drawing.drawbonus(292, 18);
  }

  diggerdie() {
    let clbits;
    switch (this.deathstage) {
      case 1:
        if (this.Bags.bagy(this.deathbag) + 6 > this.diggery)
          this.diggery = this.Bags.bagy(this.deathbag) + 6;
        this.Drawing.drawdigger(15, this.diggerx, this.diggery, false);
        this.Main.incpenalty();
        if (this.Bags.getbagdir(this.deathbag) + 1 === 0) {
          this.Sound.soundddie();
          this.deathtime = 5;
          this.deathstage = 2;
          this.deathani = 0;
          this.diggery -= 6;
        }
        break;
      case 2:
        if (this.deathtime !== 0) { this.deathtime--; break; }
        if (this.deathani === 0) this.Sound.music(2);
        clbits = this.Drawing.drawdigger(14 - this.deathani, this.diggerx, this.diggery, false);
        this.Main.incpenalty();
        if (this.deathani === 0 && (clbits & 0x3f00) !== 0)
          this.Monster.killmonsters(clbits);
        if (this.deathani < 4) { this.deathani++; this.deathtime = 2; }
        else {
          this.deathstage = 4;
          if (this.Sound.musicflag) this.deathtime = 60;
          else this.deathtime = 10;
        }
        break;
      case 3:
        this.deathstage = 5;
        this.deathani = 0;
        this.deathtime = 0;
        break;
      case 5:
        if (this.deathani >= 0 && this.deathani <= 6) {
          this.Drawing.drawdigger(15, this.diggerx, this.diggery - this.deatharc[this.deathani], false);
          if (this.deathani === 6) this.Sound.musicoff();
          this.Main.incpenalty();
          this.deathani++;
          if (this.deathani === 1) this.Sound.soundddie();
          if (this.deathani === 7) {
            this.deathtime = 5;
            this.deathani = 0;
            this.deathstage = 2;
          }
        }
        break;
      case 4:
        if (this.deathtime !== 0) this.deathtime--;
        else this.Main.setdead(true);
        break;
    }
  }

  dodigger() {
    this.newframe();
    if (this.expsn !== 0) this.drawexplosion();
    else this.updatefire();
    if (this.diggervisible)
      if (this.digonscr)
        if (this.digtime !== 0) {
          this.Drawing.drawdigger(this.digmdir, this.diggerx, this.diggery, this.notfiring && this.rechargetime === 0);
          this.Main.incpenalty();
          this.digtime--;
        } else this.updatedigger();
      else this.diggerdie();
    if (this.bonusmode && this.digonscr) {
      if (this.bonustimeleft !== 0) {
        this.bonustimeleft--;
        if (this.startbonustimeleft !== 0 || this.bonustimeleft < 20) {
          this.startbonustimeleft--;
          if ((this.bonustimeleft & 1) !== 0) {
            this.Pc.ginten(0);
            this.Sound.soundbonus();
          } else {
            this.Pc.ginten(1);
            this.Sound.soundbonus();
          }
          if (this.startbonustimeleft === 0) {
            this.Sound.music(0);
            this.Sound.soundbonusoff();
            this.Pc.ginten(1);
          }
        }
      } else {
        this.endbonusmode();
        this.Sound.soundbonusoff();
        this.Sound.music(1);
      }
    }
    if (this.bonusmode && !this.digonscr) {
      this.endbonusmode();
      this.Sound.soundbonusoff();
      this.Sound.music(1);
    }
    if (this.emocttime > 0) this.emocttime--;
  }

  drawemeralds() {
    this.emmask = 1 << this.Main.getcplayer();
    for (let x = 0; x < 15; x++)
      for (let y = 0; y < 10; y++)
        if ((this.emfield[y * 15 + x] & this.emmask) !== 0)
          this.Drawing.drawemerald(x * 20 + 12, y * 18 + 21);
  }

  drawexplosion() {
    switch (this.expsn) {
      case 1:
        this.Sound.soundexplode();
        // fall through
      case 2:
      case 3:
        this.Drawing.drawfire(this.firex, this.firey, this.expsn);
        this.Main.incpenalty();
        this.expsn++;
        break;
      default:
        this.killfire();
        this.expsn = 0;
        break;
    }
  }

  endbonusmode() {
    this.bonusmode = false;
    this.Pc.ginten(0);
  }

  erasebonus() {
    if (this.bonusvisible) {
      this.bonusvisible = false;
      this.Sprite.erasespr(14);
    }
    this.Pc.ginten(0);
  }

  erasedigger() {
    this.Sprite.erasespr(0);
    this.diggervisible = false;
  }

  getfirepflag() { return this.Input.firepflag; }

  hitemerald(x, y, rx, ry, dir) {
    let hit = false;
    let r;
    if (dir < 0 || dir > 6 || (dir & 1) !== 0) return hit;
    if (dir === 0 && rx !== 0) x++;
    if (dir === 6 && ry !== 0) y++;
    if (dir === 0 || dir === 4) r = rx;
    else r = ry;
    if ((this.emfield[y * 15 + x] & this.emmask) !== 0) {
      if (r === this.embox[dir]) {
        this.Drawing.drawemerald(x * 20 + 12, y * 18 + 21);
        this.Main.incpenalty();
      }
      if (r === this.embox[dir + 1]) {
        this.Drawing.eraseemerald(x * 20 + 12, y * 18 + 21);
        this.Main.incpenalty();
        hit = true;
        this.emfield[y * 15 + x] &= ~this.emmask;
      }
    }
    return hit;
  }

  initbonusmode() {
    this.bonusmode = true;
    this.erasebonus();
    this.Pc.ginten(1);
    this.bonustimeleft = 250 - this.Main.levof10() * 20;
    this.startbonustimeleft = 20;
    this.eatmsc = 1;
  }

  initdigger() {
    this.diggerv = 9;
    this.digmdir = 4;
    this.diggerh = 7;
    this.diggerx = this.diggerh * 20 + 12;
    this.digdir = 0;
    this.diggerrx = 0;
    this.diggerry = 0;
    this.digtime = 0;
    this.digonscr = true;
    this.deathstage = 1;
    this.diggervisible = true;
    this.diggery = this.diggerv * 18 + 18;
    this.Sprite.movedrawspr(0, this.diggerx, this.diggery);
    this.notfiring = true;
    this.emocttime = 0;
    this.bonusvisible = this.bonusmode = false;
    this.Input.firepressed = false;
    this.expsn = 0;
    this.rechargetime = 0;
  }

  killdigger(stage, bag) {
    if (this.deathstage < 2 || this.deathstage > 4) {
      this.digonscr = false;
      this.deathstage = stage;
      this.deathbag = bag;
    }
  }

  killemerald(x, y) {
    if ((this.emfield[y * 15 + x + 15] & this.emmask) !== 0) {
      this.emfield[y * 15 + x + 15] &= ~this.emmask;
      this.Drawing.eraseemerald(x * 20 + 12, (y + 1) * 18 + 21);
    }
  }

  killfire() {
    if (!this.notfiring) {
      this.notfiring = true;
      this.Sprite.erasespr(15);
      this.Sound.soundfireoff();
    }
  }

  makeemfield() {
    this.emmask = 1 << this.Main.getcplayer();
    for (let x = 0; x < 15; x++)
      for (let y = 0; y < 10; y++)
        if (this.Main.getlevch(x, y, this.Main.levplan()) === 'C')
          this.emfield[y * 15 + x] |= this.emmask;
        else
          this.emfield[y * 15 + x] &= ~this.emmask;
  }

  newframe() {
    this.Input.checkkeyb();
    this.time += this.frametime;
    let l = this.time - this.Pc.gethrt();
    // The browser RAF driver handles actual pacing; we just track time.
    // Render is performed by the RAF loop after each logic step.
    if (l > 100) this.time = this.Pc.gethrt();
    // call blit here so every logic step blits once
    if (this._blit) this._blit();
  }

  reversedir(dir) {
    switch (dir) {
      case 0: return 4;
      case 4: return 0;
      case 2: return 6;
      case 6: return 2;
    }
    return dir;
  }

  updatedigger() {
    let dir, ddir, clbits, diggerox, diggeroy, nmon;
    let push = false;
    this.Input.readdir();
    dir = this.Input.getdir();
    if (dir === 0 || dir === 2 || dir === 4 || dir === 6) ddir = dir;
    else ddir = -1;
    if (this.diggerrx === 0 && (ddir === 2 || ddir === 6)) this.digdir = this.digmdir = ddir;
    if (this.diggerry === 0 && (ddir === 4 || ddir === 0)) this.digdir = this.digmdir = ddir;
    if (dir === -1) this.digmdir = -1;
    else this.digmdir = this.digdir;
    if ((this.diggerx === 292 && this.digmdir === 0) || (this.diggerx === 12 && this.digmdir === 4) ||
      (this.diggery === 180 && this.digmdir === 6) || (this.diggery === 18 && this.digmdir === 2))
      this.digmdir = -1;
    diggerox = this.diggerx;
    diggeroy = this.diggery;
    if (this.digmdir !== -1)
      this.Drawing.eatfield(diggerox, diggeroy, this.digmdir);
    switch (this.digmdir) {
      case 0: this.Drawing.drawrightblob(this.diggerx, this.diggery); this.diggerx += 4; break;
      case 4: this.Drawing.drawleftblob(this.diggerx, this.diggery); this.diggerx -= 4; break;
      case 2: this.Drawing.drawtopblob(this.diggerx, this.diggery); this.diggery -= 3; break;
      case 6: this.Drawing.drawbottomblob(this.diggerx, this.diggery); this.diggery += 3; break;
    }
    if (this.hitemerald((this.diggerx - 12) / 20 | 0, (this.diggery - 18) / 18 | 0,
      (this.diggerx - 12) % 20, (this.diggery - 18) % 18, this.digmdir)) {
      this.Scores.scoreemerald();
      this.Sound.soundem();
      this.Sound.soundemerald(this.emocttime);
      this.emocttime = 9;
    }
    clbits = this.Drawing.drawdigger(this.digdir, this.diggerx, this.diggery, this.notfiring && this.rechargetime === 0);
    this.Main.incpenalty();
    if ((this.Bags.bagbits() & clbits) !== 0) {
      if (this.digmdir === 0 || this.digmdir === 4) {
        push = this.Bags.pushbags(this.digmdir, clbits);
        this.digtime++;
      } else if (!this.Bags.pushudbags(clbits)) push = false;
      if (!push) {
        this.diggerx = diggerox;
        this.diggery = diggeroy;
        this.Drawing.drawdigger(this.digmdir, this.diggerx, this.diggery, this.notfiring && this.rechargetime === 0);
        this.Main.incpenalty();
        this.digdir = this.reversedir(this.digmdir);
      }
    }
    if ((clbits & 0x3f00) !== 0 && this.bonusmode)
      for (nmon = this.Monster.killmonsters(clbits); nmon !== 0; nmon--) {
        this.Sound.soundeatm();
        this.Scores.scoreeatm();
      }
    if ((clbits & 0x4000) !== 0) {
      this.Scores.scorebonus();
      this.initbonusmode();
    }
    this.diggerh = (this.diggerx - 12) / 20 | 0;
    this.diggerrx = (this.diggerx - 12) % 20;
    this.diggerv = (this.diggery - 18) / 18 | 0;
    this.diggerry = (this.diggery - 18) % 18;
  }

  updatefire() {
    let clbits, b, mon, pix = 0;
    if (this.notfiring) {
      if (this.rechargetime !== 0) this.rechargetime--;
      else if (this.getfirepflag())
        if (this.digonscr) {
          this.rechargetime = this.Main.levof10() * 3 + 60;
          this.notfiring = false;
          switch (this.digdir) {
            case 0: this.firex = this.diggerx + 8; this.firey = this.diggery + 4; break;
            case 4: this.firex = this.diggerx; this.firey = this.diggery + 4; break;
            case 2: this.firex = this.diggerx + 4; this.firey = this.diggery; break;
            case 6: this.firex = this.diggerx + 4; this.firey = this.diggery + 8; break;
          }
          this.firedir = this.digdir;
          this.Sprite.movedrawspr(15, this.firex, this.firey);
          this.Sound.soundfire();
        }
    } else {
      switch (this.firedir) {
        case 0:
          this.firex += 8;
          pix = this.Pc.ggetpix(this.firex, this.firey + 4) | this.Pc.ggetpix(this.firex + 4, this.firey + 4);
          break;
        case 4:
          this.firex -= 8;
          pix = this.Pc.ggetpix(this.firex, this.firey + 4) | this.Pc.ggetpix(this.firex + 4, this.firey + 4);
          break;
        case 2:
          this.firey -= 7;
          pix = (this.Pc.ggetpix(this.firex + 4, this.firey) | this.Pc.ggetpix(this.firex + 4, this.firey + 1) |
            this.Pc.ggetpix(this.firex + 4, this.firey + 2) | this.Pc.ggetpix(this.firex + 4, this.firey + 3) |
            this.Pc.ggetpix(this.firex + 4, this.firey + 4) | this.Pc.ggetpix(this.firex + 4, this.firey + 5) |
            this.Pc.ggetpix(this.firex + 4, this.firey + 6)) & 0xc0;
          break;
        case 6:
          this.firey += 7;
          pix = (this.Pc.ggetpix(this.firex, this.firey) | this.Pc.ggetpix(this.firex, this.firey + 1) |
            this.Pc.ggetpix(this.firex, this.firey + 2) | this.Pc.ggetpix(this.firex, this.firey + 3) |
            this.Pc.ggetpix(this.firex, this.firey + 4) | this.Pc.ggetpix(this.firex, this.firey + 5) |
            this.Pc.ggetpix(this.firex, this.firey + 6)) & 3;
          break;
      }
      clbits = this.Drawing.drawfire(this.firex, this.firey, 0);
      this.Main.incpenalty();
      if ((clbits & 0x3f00) !== 0)
        for (mon = 0, b = 256; mon < 6; mon++, b <<= 1)
          if ((clbits & b) !== 0) {
            this.Monster.killmon(mon);
            this.Scores.scorekill();
            this.expsn = 1;
          }
      if ((clbits & 0x40fe) !== 0) this.expsn = 1;
      switch (this.firedir) {
        case 0:
          if (this.firex > 296) this.expsn = 1;
          else if (pix !== 0 && clbits === 0) { this.expsn = 1; this.firex -= 8; this.Drawing.drawfire(this.firex, this.firey, 0); }
          break;
        case 4:
          if (this.firex < 16) this.expsn = 1;
          else if (pix !== 0 && clbits === 0) { this.expsn = 1; this.firex += 8; this.Drawing.drawfire(this.firex, this.firey, 0); }
          break;
        case 2:
          if (this.firey < 15) this.expsn = 1;
          else if (pix !== 0 && clbits === 0) { this.expsn = 1; this.firey += 7; this.Drawing.drawfire(this.firex, this.firey, 0); }
          break;
        case 6:
          if (this.firey > 183) this.expsn = 1;
          else if (pix !== 0 && clbits === 0) { this.expsn = 1; this.firey -= 7; this.Drawing.drawfire(this.firex, this.firey, 0); }
          break;
      }
    }
  }

  // Called once per RAF tick by the HTML driver.
  tick() {
    switch (this._state) {
      case 'boot':
        this.Main.main();
        break;
      case 'title':
        this.Main.titleStep();
        break;
      case 'flash':
        this.Main.flashStep();
        break;
      case 'play':
        this.Main.playStep();
        break;
      case 'paused':
        // wait for a key; resume
        if (this.Input.keypressed !== 0 || this.Input.akeypressed !== 0) {
          this.Main.cleartopline();
          this.Scores.drawscores();
          this.Scores.addscore(0);
          this.Drawing.drawlives();
          this.newframe();
          this.Input.keypressed = 0;
          this.Input.akeypressed = 0;
          this._state = 'play';
        }
        break;
      case 'initials':
        // The first frame only arms the prompt: whatever is still queued in the
        // input buffer (the key that started the game, or the last key pressed
        // while dying) must not be swallowed as the first initial.
        if (!this.Scores._initialsArmed) {
          this.Scores._initialsArmed = true;
          this.Input.keypressed = 0;
          this.Input.akeypressed = 0;
          this.newframe();
          break;
        }
        // High-score entry: consume one key press per frame so the three
        // initials are typed one at a time.
        if (this.Input.keypressed !== 0) {
          const code = this.Input.keypressed & 0x7f;
          this.Input.keypressed = 0;
          this.Input.akeypressed = 0;
          const done = this.Scores.typeInitial(code);
          this.newframe();
          if (done) {
            // Entry complete: show the updated table, then go to the title.
            this.Pc.gclear();
            this.Scores.showtable();
            this.newframe();
            this._state = 'gameover';
            this._gameoverTimer = 0;
          }
        }
        break;
      case 'gameover':
        // return to title after a moment (high-score entry already done)
        if (this._gameoverTimer === undefined) this._gameoverTimer = 0;
        this._gameoverTimer++;
        if (this._gameoverTimer > 180) {
          this._gameoverTimer = 0;
          this.Main.main();
        } else if (this.Input.teststart()) {
          this._gameoverTimer = 0;
          this.Main.main();
        }
        break;
    }
    this.Sound.soundint();
  }
}
