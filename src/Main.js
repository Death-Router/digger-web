// Main — game state & main loop (port of Main.java).

import { GameState } from './Scores.js';

export class Main {
  constructor(dig) {
    this.dig = dig;

    this.digsprorder = [14,13,7,6,5,4,3,2,1,12,11,10,9,8,15,0];
    this.gamedat = [new GameState(), new GameState()];

    this.pldispbuf = '';
    this.curplayer = 0;
    this.nplayers = 0;
    this.penalty = 0;
    this.levnotdrawn = false;
    this.flashplayer = false;
    this.levfflag = false;
    this.biosflag = false;
    this.speedmul = 40;
    this.delaytime = 0;
    this.randv = 0;

    this.leveldat = [
      ["S   B     HHHHS","V  CC  C  V B  ","VB CC  C  V    ","V  CCB CB V CCC","V  CC  C  V CCC","HH CC  C  V CCC"," V    B B V    "," HHHH     V    ","C   V     V   C","CC  HHHHHHH  CC"],
      ["SHHHHH  B B  HS"," CC  V       V "," CC  V CCCCC V ","BCCB V CCCCC V ","CCCC V       V ","CCCC V B  HHHH "," CC  V CC V    "," BB  VCCCCV CC ","C    V CC V CC ","CC   HHHHHH    "],
      ["SHHHHB B BHHHHS","CC  V C C V BB ","C   V C C V CC "," BB V C C VCCCC","CCCCV C C VCCCC","CCCCHHHHHHH CC "," CC  C V C  CC "," CC  C V C     ","C    C V C    C","CC   C H C   CC"],
      ["SHBCCCCBCCCCBHS","CV  CCCCCCC  VC","CHHH CCCCC HHHC","C  V  CCC  V  C","   HHH C HHH   ","  B  V B V  B  ","  C  VCCCV  C  "," CCC HHHHH CCC ","CCCCC CVC CCCCC","CCCCC CHC CCCCC"],
      ["SHHHHHHHHHHHHHS","VBCCCCBVCCCCCCV","VCCCCCCV CCBC V","V CCCC VCCBCCCV","VCCCCCCV CCCC V","V CCCC VBCCCCCV","VCCBCCCV CCCC V","V CCBC VCCCCCCV","VCCCCCCVCCCCCCV","HHHHHHHHHHHHHHH"],
      ["SHHHHHHHHHHHHHS","VCBCCV V VCCBCV","VCCC VBVBV CCCV","VCCCHH V HHCCCV","VCC V CVC V CCV","VCCHH CVC HHCCV","VC V CCVCC V CV","VCHHBCCVCCBHHCV","VCVCCCCVCCCCVCV","HHHHHHHHHHHHHHH"],
      ["SHCCCCCVCCCCCHS"," VCBCBCVCBCBCV ","BVCCCCCVCCCCCVB","CHHCCCCVCCCCHHC","CCV CCCVCCC VCC","CCHHHCCVCCHHHCC","CCCCV CVC VCCCC","CCCCHH V HHCCCC","CCCCCV V VCCCCC","CCCCCHHHHHCCCCC"],
      ["HHHHHHHHHHHHHHS","V CCBCCCCCBCC V","HHHCCCCBCCCCHHH","VBV CCCCCCC VBV","VCHHHCCCCCHHHCV","VCCBV CCC VBCCV","VCCCHHHCHHHCCCV","VCCCC V V CCCCV","VCCCCCV VCCCCCV","HHHHHHHHHHHHHHH"],
    ];
  }

  addlife(pl) {
    this.gamedat[pl - 1].lives++;
    this.dig.Sound.sound1up();
  }

  calibrate() {
    this.dig.Sound.volume = Math.floor(this.dig.Pc.getkips() / 291);
    if (this.dig.Sound.volume === 0) this.dig.Sound.volume = 1;
  }

  checklevdone() {
    if ((this.dig.countem() === 0 || this.dig.Monster.monleft() === 0) && this.dig.digonscr)
      this.gamedat[this.curplayer].levdone = true;
    else this.gamedat[this.curplayer].levdone = false;
  }

  cleartopline() {
    this.dig.Drawing.outtext('                          ', 0, 0, 3);
    this.dig.Drawing.outtext(' ', 308, 0, 3);
  }

  drawscreen() {
    this.dig.Drawing.creatembspr();
    this.dig.Drawing.drawstatics();
    this.dig.Bags.drawbags();
    this.dig.drawemeralds();
    this.dig.initdigger();
    this.dig.Monster.initmonsters();
  }

  getcplayer() { return this.curplayer; }

  getlevch(x, y, l) {
    if (l === 0) l++;
    return this.leveldat[l - 1][y].charAt(x);
  }

  getlives(pl) { return this.gamedat[pl - 1].lives; }

  incpenalty() { this.penalty++; }

  initchars() {
    this.dig.Drawing.initmbspr();
    this.dig.initdigger();
    this.dig.Monster.initmonsters();
  }

  initlevel() {
    this.gamedat[this.curplayer].levdone = false;
    this.dig.Drawing.makefield();
    this.dig.makeemfield();
    this.dig.Bags.initbags();
    this.levnotdrawn = true;
  }

  levno() { return this.gamedat[this.curplayer].level; }

  levof10() {
    if (this.gamedat[this.curplayer].level > 10) return 10;
    return this.gamedat[this.curplayer].level;
  }

  levplan() {
    let l = this.levno();
    if (l > 8) l = (l & 3) + 5;
    return l;
  }

  main() {
    this.randv = this.dig.Pc.gethrt() | 0;
    this.calibrate();
    this.dig.ftime = this.speedmul * 2000;
    this.dig.Sprite.setretr(false);
    this.dig.Pc.ginit();
    this.dig.Sprite.setretr(true);
    this.dig.Pc.gpal(0);
    this.dig.Input.initkeyb();
    this.dig.Input.detectjoy();
    this.dig.Scores.loadscores();
    this.dig.Sound.initsound();

    this.nplayers = 1;

    this.dig.Sound.soundstop();
    this.dig.Sprite.setsprorder(this.digsprorder);
    this.dig.Drawing.creatembspr();
    this.dig.Input.detectjoy();
    this.dig.Pc.gclear();
    this.dig.Pc.gtitle();
    this.dig.Drawing.outtext('D I G G E R', 100, 0, 3);
    this.shownplayers();
    this.dig.Scores.showtable();

    this.dig.time = this.dig.Pc.gethrt();

    // enter the title-screen "waiting for start" state
    this.dig._state = 'title';
    this.dig._frame = 0;
  }

  shownplayers() {
    if (this.nplayers === 1) {
      this.dig.Drawing.outtext('ONE', 220, 25, 3);
      this.dig.Drawing.outtext(' PLAYER ', 192, 39, 3);
    } else {
      this.dig.Drawing.outtext('TWO', 220, 25, 3);
      this.dig.Drawing.outtext(' PLAYERS', 184, 39, 3);
    }
  }

  switchnplayers() { this.nplayers = 3 - this.nplayers; }

  // Called each frame by the animation driver.
  titleStep() {
    const d = this.dig;
    let frame = d._frame;
    let start = d.Input.teststart();
    if (d.Input.akeypressed === 27) {
      this.switchnplayers();
      this.shownplayers();
      d.Input.akeypressed = 0;
      d.Input.keypressed = 0;
    }
    if (frame === 0)
      for (let t = 54; t < 174; t += 12)
        d.Drawing.outtext('            ', 164, t, 0);
    if (frame === 50) { d.Sprite.movedrawspr(8, 292, 63); d._x = 292; }
    if (frame > 50 && frame <= 77) { d._x -= 4; d.Drawing.drawmon(0, true, 4, d._x, 63); }
    if (frame > 77) d.Drawing.drawmon(0, true, 0, 184, 63);
    if (frame === 83) d.Drawing.outtext('NOBBIN', 216, 64, 2);
    if (frame === 90) { d.Sprite.movedrawspr(9, 292, 82); d.Drawing.drawmon(1, false, 4, 292, 82); d._x = 292; }
    if (frame > 90 && frame <= 117) { d._x -= 4; d.Drawing.drawmon(1, false, 4, d._x, 82); }
    if (frame > 117) d.Drawing.drawmon(1, false, 0, 184, 82);
    if (frame === 123) d.Drawing.outtext('HOBBIN', 216, 83, 2);
    if (frame === 130) { d.Sprite.movedrawspr(0, 292, 101); d.Drawing.drawdigger(4, 292, 101, true); d._x = 292; }
    if (frame > 130 && frame <= 157) { d._x -= 4; d.Drawing.drawdigger(4, d._x, 101, true); }
    if (frame > 157) d.Drawing.drawdigger(0, 184, 101, true);
    if (frame === 163) d.Drawing.outtext('DIGGER', 216, 102, 2);
    if (frame === 178) { d.Sprite.movedrawspr(1, 184, 120); d.Drawing.drawgold(1, 0, 184, 120); }
    if (frame === 183) d.Drawing.outtext('GOLD', 216, 121, 2);
    if (frame === 198) d.Drawing.drawemerald(184, 141);
    if (frame === 203) d.Drawing.outtext('EMERALD', 216, 140, 2);
    if (frame === 218) d.Drawing.drawbonus(184, 158);
    if (frame === 223) d.Drawing.outtext('BONUS', 216, 159, 2);
    d.newframe();
    frame++;
    if (frame > 250) frame = 0;
    d._frame = frame;

    if (start) {
      this.beginGame();
    }
  }

  beginGame() {
    const d = this.dig;
    this.gamedat[0].level = 1;
    this.gamedat[0].lives = 3;
    if (this.nplayers === 2) {
      this.gamedat[1].level = 1;
      this.gamedat[1].lives = 3;
    } else this.gamedat[1].lives = 0;
    d.Pc.gclear();
    this.curplayer = 0;
    this.initlevel();
    this.curplayer = 1;
    this.initlevel();
    d.Scores.zeroscores();
    d.bonusvisible = true;
    if (this.nplayers === 2) this.flashplayer = true;
    this.curplayer = 0;
    d.Input.escape = false;
    this.gamedat[this.curplayer].dead = false;
    d._state = 'play';
    d._flashPhase = 0;
    this.startLife();
  }

  startLife() {
    const d = this.dig;
    const g = this.gamedat[this.curplayer];
    g.dead = false;
    if (this.levnotdrawn) {
      this.levnotdrawn = false;
      this.drawscreen();
      d.time = d.Pc.gethrt();
      if (this.flashplayer) {
        this.flashplayer = false;
        d._state = 'flash';
        d._flashPhase = 0;
        d._flashT = 0;
        return;
      }
    } else {
      this.initchars();
    }
    d.Input.keypressed = 0;
    d.Drawing.outtext('        ', 108, 0, 3);
    d.Scores.initscores();
    d.Drawing.drawlives();
    d.Sound.music(1);
    d.Input.readdir();
    d.time = d.Pc.gethrt();
    d._state = 'play';
    if (!g.dead && !g.levdone && !d.Input.escape) {
      // ready to run play loop
    }
  }

  flashStep() {
    const d = this.dig;
    let t = d._flashT;
    this.pldispbuf = 'PLAYER ';
    this.pldispbuf += this.curplayer === 0 ? '1' : '2';
    this.cleartopline();
    if (t === 0) {
      for (let tt = 0; tt < 15; tt++)
        for (let c = 1; c <= 3; c++) {
          d.Drawing.outtext(this.pldispbuf, 108, 0, c);
          d.Scores.writecurscore(c);
        }
    }
    d.Drawing.outtext(this.pldispbuf, 108, 0, (t % 3) + 1);
    d.Scores.writecurscore((t % 3) + 1);
    d.Scores.drawscores();
    d.Scores.addscore(0);
    d.newframe();
    d._flashT++;
    if (d._flashT >= 15) {
      d.Scores.drawscores();
      d.Scores.addscore(0);
      this.startLife();
      return;
    }
  }

  playStep() {
    const d = this.dig;
    const g = this.gamedat[this.curplayer];
    if (!g.dead && !g.levdone && !d.Input.escape) {
      this.penalty = 0;
      d.dodigger();
      d.Monster.domonsters();
      d.Bags.dobags();
      if (this.penalty > 8) d.Monster.incmont(this.penalty - 8);
      this.testpause();
      this.checklevdone();
      d.newframe();
      if (d.Input.escape) { d._state = 'gameover'; }
    } else {
      // Life or level finished
      this.endPlay();
    }
  }

  endPlay() {
    const d = this.dig;
    const g = this.gamedat[this.curplayer];
    d.erasedigger();
    d.Sound.musicoff();
    d._t = 20;
    d.Sound.soundstop();
    d.killfire();
    d.erasebonus();
    d.Bags.cleanupbags();
    d.Drawing.savefield();
    d.Monster.erasemonsters();
    d.newframe();
    if (g.levdone) d.Sound.soundlevdone();
    if (d.countem() === 0) {
      g.level++;
      if (g.level > 1000) g.level = 1000;
      this.initlevel();
    }
    if (g.dead) {
      g.lives--;
      d.Drawing.drawlives();
      if (g.lives === 0 && !d.Input.escape) d.Scores.endofgame();
    }
    if (g.levdone) {
      g.level++;
      if (g.level > 1000) g.level = 1000;
      this.initlevel();
    }
    if (g.lives === 0 && !d.Input.escape) {
      // The game is over. If the score earned a place in the table, wait for
      // the player to type their initials before returning to the title.
      if (d.Scores.isHighScore && d.Scores.isHighScore()) {
        d.Scores._initialsArmed = false;
        d._state = 'initials';
      } else {
        d._state = 'gameover';
        d._gameoverTimer = 0;
      }
      return;
    }
    if (d.Input.escape) {
      d._state = 'gameover';
      return;
    }
    // switch player
    if (this.gamedat[1 - this.curplayer].lives !== 0) {
      this.curplayer = 1 - this.curplayer;
      this.flashplayer = this.levnotdrawn = true;
    }
    d._state = 'flash';
    d._flashT = 0;
    this.gamedat[this.curplayer].dead = false;
    this.startLife();
  }

  // 32-bit signed PRNG, exactly like the Java/C original.
  // Math.imul is required: a plain `*` on doubles loses the low 32 bits (the
  // product exceeds 2^53), which made the sequence degenerate to always 0 and
  // made monsters take an extra step on every tick.
  randno(n) {
    this.randv = (Math.imul(this.randv, 0x15a4e35) + 1) | 0;
    return (this.randv & 0x7fffffff) % n;
  }

  setdead(bp6) { this.gamedat[this.curplayer].dead = bp6; }

  testpause() {
    const d = this.dig;
    if (d.Input.akeypressed === 32) {
      d.Input.akeypressed = 0;
      d.Sound.soundpause();
      d.Sound.sett2val(40);
      d.Sound.setsoundt2();
      this.cleartopline();
      d.Drawing.outtext('PRESS ANY KEY', 80, 0, 1);
      d.newframe();
      d.Input.keypressed = 0;
      d._state = 'paused';
      d._resumeState = 'play';
      return;
    }
    d.Sound.soundpauseoff();
  }
}
