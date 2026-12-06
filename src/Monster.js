// Monster — monsters AI (port of Monster.java).

class Monster {
  constructor() {
    this.x = 0; this.y = 0; this.h = 0; this.v = 0;
    this.xr = 0; this.yr = 0; this.dir = 0; this.hdir = 0;
    this.t = 0; this.hnt = 0; this.death = 0; this.bag = 0;
    this.dtime = 0; this.stime = 0;
    this.flag = false; this.nob = false; this.alive = false;
  }
}

export class Monsters {
  constructor(dig) {
    this.dig = dig;
    this.mondat = [];
    for (let i = 0; i < 6; i++) this.mondat.push(new Monster());
    this.nextmonster = 0;
    this.totalmonsters = 0;
    this.maxmononscr = 0;
    this.nextmontime = 0;
    this.mongaptime = 0;
    this.unbonusflag = false;
    this.mongotgold = false;
  }

  checkcoincide(mon, bits) {
    let m, b;
    for (m = 0, b = 256; m < 6; m++, b <<= 1)
      if ((bits & b) !== 0 && this.mondat[mon].dir === this.mondat[m].dir &&
        this.mondat[m].stime === 0 && this.mondat[mon].stime === 0)
        this.mondat[m].dir = this.dig.reversedir(this.mondat[m].dir);
  }

  checkmonscared(h) {
    for (let m = 0; m < 6; m++)
      if (h === this.mondat[m].h && this.mondat[m].dir === 2)
        this.mondat[m].dir = 6;
  }

  createmonster() {
    for (let i = 0; i < 6; i++)
      if (!this.mondat[i].flag) {
        const m = this.mondat[i];
        m.flag = true;
        m.alive = true;
        m.t = 0;
        m.nob = true;
        m.hnt = 0;
        m.h = 14;
        m.v = 0;
        m.x = 292;
        m.y = 18;
        m.xr = 0;
        m.yr = 0;
        m.dir = 4;
        m.hdir = 4;
        this.nextmonster++;
        this.nextmontime = this.mongaptime;
        m.stime = 5;
        this.dig.Sprite.movedrawspr(i + 8, m.x, m.y);
        break;
      }
  }

  domonsters() {
    if (this.nextmontime > 0) this.nextmontime--;
    else {
      if (this.nextmonster < this.totalmonsters && this.nmononscr() < this.maxmononscr &&
        this.dig.digonscr && !this.dig.bonusmode)
        this.createmonster();
      if (this.unbonusflag && this.nextmonster === this.totalmonsters && this.nextmontime === 0)
        if (this.dig.digonscr) {
          this.unbonusflag = false;
          this.dig.createbonus();
        }
    }
    for (let i = 0; i < 6; i++)
      if (this.mondat[i].flag) {
        if (this.mondat[i].hnt > 10 - this.dig.Main.levof10()) {
          if (this.mondat[i].nob) {
            this.mondat[i].nob = false;
            this.mondat[i].hnt = 0;
          }
        }
        if (this.mondat[i].alive)
          if (this.mondat[i].t === 0) {
            this.monai(i);
            if (this.dig.Main.randno(15 - this.dig.Main.levof10()) === 0 && this.mondat[i].nob)
              this.monai(i);
          } else this.mondat[i].t--;
        else this.mondie(i);
      }
  }

  erasemonsters() {
    for (let i = 0; i < 6; i++)
      if (this.mondat[i].flag) this.dig.Sprite.erasespr(i + 8);
  }

  fieldclear(dir, x, y) {
    switch (dir) {
      case 0:
        if (x < 14)
          if ((this.getfield(x + 1, y) & 0x2000) === 0)
            if ((this.getfield(x + 1, y) & 1) === 0 || (this.getfield(x, y) & 0x10) === 0)
              return true;
        break;
      case 4:
        if (x > 0)
          if ((this.getfield(x - 1, y) & 0x2000) === 0)
            if ((this.getfield(x - 1, y) & 0x10) === 0 || (this.getfield(x, y) & 1) === 0)
              return true;
        break;
      case 2:
        if (y > 0)
          if ((this.getfield(x, y - 1) & 0x2000) === 0)
            if ((this.getfield(x, y - 1) & 0x800) === 0 || (this.getfield(x, y) & 0x40) === 0)
              return true;
        break;
      case 6:
        if (y < 9)
          if ((this.getfield(x, y + 1) & 0x2000) === 0)
            if ((this.getfield(x, y + 1) & 0x40) === 0 || (this.getfield(x, y) & 0x800) === 0)
              return true;
        break;
    }
    return false;
  }

  getfield(x, y) { return this.dig.Drawing.field[y * 15 + x]; }

  incmont(n) {
    if (n > 6) n = 6;
    for (let m = 1; m < n; m++) this.mondat[m].t++;
  }

  incpenalties(bits) {
    let m, b;
    for (m = 0, b = 256; m < 6; m++, b <<= 1) {
      if ((bits & b) !== 0) this.dig.Main.incpenalty();
      b <<= 1;
    }
  }

  initmonsters() {
    for (let i = 0; i < 6; i++) this.mondat[i].flag = false;
    this.nextmonster = 0;
    this.mongaptime = 45 - (this.dig.Main.levof10() << 1);
    this.totalmonsters = this.dig.Main.levof10() + 5;
    switch (this.dig.Main.levof10()) {
      case 1: this.maxmononscr = 3; break;
      case 2: case 3: case 4: case 5: case 6: case 7:
        this.maxmononscr = 4; break;
      case 8: case 9: case 10:
        this.maxmononscr = 5; break;
    }
    this.nextmontime = 10;
    this.unbonusflag = true;
  }

  killmon(mon) {
    if (this.mondat[mon].flag) {
      this.mondat[mon].flag = this.mondat[mon].alive = false;
      this.dig.Sprite.erasespr(mon + 8);
      if (this.dig.bonusmode) this.totalmonsters++;
    }
  }

  killmonsters(bits) {
    let m, b, n = 0;
    for (m = 0, b = 256; m < 6; m++, b <<= 1)
      if ((bits & b) !== 0) { this.killmon(m); n++; }
    return n;
  }

  monai(mon) {
    let clbits, monox, monoy, dir, mdirp1, mdirp2, mdirp3, mdirp4, t;
    let push;
    monox = this.mondat[mon].x;
    monoy = this.mondat[mon].y;
    if (this.mondat[mon].xr === 0 && this.mondat[mon].yr === 0) {
      if (this.mondat[mon].hnt > 30 + (this.dig.Main.levof10() << 1))
        if (!this.mondat[mon].nob) {
          this.mondat[mon].hnt = 0;
          this.mondat[mon].nob = true;
        }
      if (Math.abs(this.dig.diggery - this.mondat[mon].y) > Math.abs(this.dig.diggerx - this.mondat[mon].x)) {
        if (this.dig.diggery < this.mondat[mon].y) { mdirp1 = 2; mdirp4 = 6; }
        else { mdirp1 = 6; mdirp4 = 2; }
        if (this.dig.diggerx < this.mondat[mon].x) { mdirp2 = 4; mdirp3 = 0; }
        else { mdirp2 = 0; mdirp3 = 4; }
      } else {
        if (this.dig.diggerx < this.mondat[mon].x) { mdirp1 = 4; mdirp4 = 0; }
        else { mdirp1 = 0; mdirp4 = 4; }
        if (this.dig.diggery < this.mondat[mon].y) { mdirp2 = 2; mdirp3 = 6; }
        else { mdirp2 = 6; mdirp3 = 2; }
      }
      if (this.dig.bonusmode) {
        t = mdirp1; mdirp1 = mdirp4; mdirp4 = t;
        t = mdirp2; mdirp2 = mdirp3; mdirp3 = t;
      }
      dir = this.dig.reversedir(this.mondat[mon].dir);
      if (dir === mdirp1) { mdirp1 = mdirp2; mdirp2 = mdirp3; mdirp3 = mdirp4; mdirp4 = dir; }
      if (dir === mdirp2) { mdirp2 = mdirp3; mdirp3 = mdirp4; mdirp4 = dir; }
      if (dir === mdirp3) { mdirp3 = mdirp4; mdirp4 = dir; }
      if (this.dig.Main.randno(this.dig.Main.levof10() + 5) === 1 && this.dig.Main.levof10() < 6) {
        t = mdirp1; mdirp1 = mdirp3; mdirp3 = t;
      }
      if (this.fieldclear(mdirp1, this.mondat[mon].h, this.mondat[mon].v)) dir = mdirp1;
      else if (this.fieldclear(mdirp2, this.mondat[mon].h, this.mondat[mon].v)) dir = mdirp2;
      else if (this.fieldclear(mdirp3, this.mondat[mon].h, this.mondat[mon].v)) dir = mdirp3;
      else if (this.fieldclear(mdirp4, this.mondat[mon].h, this.mondat[mon].v)) dir = mdirp4;
      if (!this.mondat[mon].nob) dir = mdirp1;
      if (this.mondat[mon].dir !== dir) this.mondat[mon].t++;
      this.mondat[mon].dir = dir;
    }
    if ((this.mondat[mon].x === 292 && this.mondat[mon].dir === 0) ||
      (this.mondat[mon].x === 12 && this.mondat[mon].dir === 4) ||
      (this.mondat[mon].y === 180 && this.mondat[mon].dir === 6) ||
      (this.mondat[mon].y === 18 && this.mondat[mon].dir === 2))
      this.mondat[mon].dir = -1;
    if (this.mondat[mon].dir === 4 || this.mondat[mon].dir === 0)
      this.mondat[mon].hdir = this.mondat[mon].dir;
    if (!this.mondat[mon].nob)
      this.dig.Drawing.eatfield(this.mondat[mon].x, this.mondat[mon].y, this.mondat[mon].dir);
    switch (this.mondat[mon].dir) {
      case 0:
        if (!this.mondat[mon].nob) this.dig.Drawing.drawrightblob(this.mondat[mon].x, this.mondat[mon].y);
        this.mondat[mon].x += 4;
        break;
      case 4:
        if (!this.mondat[mon].nob) this.dig.Drawing.drawleftblob(this.mondat[mon].x, this.mondat[mon].y);
        this.mondat[mon].x -= 4;
        break;
      case 2:
        if (!this.mondat[mon].nob) this.dig.Drawing.drawtopblob(this.mondat[mon].x, this.mondat[mon].y);
        this.mondat[mon].y -= 3;
        break;
      case 6:
        if (!this.mondat[mon].nob) this.dig.Drawing.drawbottomblob(this.mondat[mon].x, this.mondat[mon].y);
        this.mondat[mon].y += 3;
        break;
    }
    if (!this.mondat[mon].nob)
      this.dig.hitemerald((this.mondat[mon].x - 12) / 20 | 0, (this.mondat[mon].y - 18) / 18 | 0,
        (this.mondat[mon].x - 12) % 20, (this.mondat[mon].y - 18) % 18, this.mondat[mon].dir);
    if (!this.dig.digonscr) { this.mondat[mon].x = monox; this.mondat[mon].y = monoy; }
    if (this.mondat[mon].stime !== 0) {
      this.mondat[mon].stime--;
      this.mondat[mon].x = monox;
      this.mondat[mon].y = monoy;
    }
    if (!this.mondat[mon].nob && this.mondat[mon].hnt < 100) this.mondat[mon].hnt++;
    push = true;
    clbits = this.dig.Drawing.drawmon(mon, this.mondat[mon].nob, this.mondat[mon].hdir, this.mondat[mon].x, this.mondat[mon].y);
    this.dig.Main.incpenalty();
    if ((clbits & 0x3f00) !== 0) {
      this.mondat[mon].t++;
      this.checkcoincide(mon, clbits);
      this.incpenalties(clbits);
    }
    if ((clbits & this.dig.Bags.bagbits()) !== 0) {
      this.mondat[mon].t++;
      this.mongotgold = false;
      if (this.mondat[mon].dir === 4 || this.mondat[mon].dir === 0) {
        push = this.dig.Bags.pushbags(this.mondat[mon].dir, clbits);
        this.mondat[mon].t++;
      } else if (!this.dig.Bags.pushudbags(clbits)) push = false;
      if (this.mongotgold) this.mondat[mon].t = 0;
      if (!this.mondat[mon].nob && this.mondat[mon].hnt > 1)
        this.dig.Bags.removebags(clbits);
    }
    if (this.mondat[mon].nob && (clbits & 0x3f00) !== 0 && this.dig.digonscr)
      this.mondat[mon].hnt++;
    if (!push) {
      this.mondat[mon].x = monox;
      this.mondat[mon].y = monoy;
      this.dig.Drawing.drawmon(mon, this.mondat[mon].nob, this.mondat[mon].hdir, this.mondat[mon].x, this.mondat[mon].y);
      this.dig.Main.incpenalty();
      if (this.mondat[mon].nob) this.mondat[mon].hnt++;
      if ((this.mondat[mon].dir === 2 || this.mondat[mon].dir === 6) && this.mondat[mon].nob)
        this.mondat[mon].dir = this.dig.reversedir(this.mondat[mon].dir);
    }
    if ((clbits & 1) !== 0 && this.dig.digonscr)
      if (this.dig.bonusmode) {
        this.killmon(mon);
        this.dig.Scores.scoreeatm();
        this.dig.Sound.soundeatm();
      } else this.dig.killdigger(3, 0);
    this.mondat[mon].h = (this.mondat[mon].x - 12) / 20 | 0;
    this.mondat[mon].v = (this.mondat[mon].y - 18) / 18 | 0;
    this.mondat[mon].xr = (this.mondat[mon].x - 12) % 20;
    this.mondat[mon].yr = (this.mondat[mon].y - 18) % 18;
  }

  mondie(mon) {
    switch (this.mondat[mon].death) {
      case 1:
        if (this.dig.Bags.bagy(this.mondat[mon].bag) + 6 > this.mondat[mon].y)
          this.mondat[mon].y = this.dig.Bags.bagy(this.mondat[mon].bag);
        this.dig.Drawing.drawmondie(mon, this.mondat[mon].nob, this.mondat[mon].hdir, this.mondat[mon].x, this.mondat[mon].y);
        this.dig.Main.incpenalty();
        if (this.dig.Bags.getbagdir(this.mondat[mon].bag) === -1) {
          this.mondat[mon].dtime = 1;
          this.mondat[mon].death = 4;
        }
        break;
      case 4:
        if (this.mondat[mon].dtime !== 0) this.mondat[mon].dtime--;
        else {
          this.killmon(mon);
          this.dig.Scores.scorekill();
        }
        break;
    }
  }

  mongold() { this.mongotgold = true; }

  monleft() { return this.nmononscr() + this.totalmonsters - this.nextmonster; }

  nmononscr() {
    let n = 0;
    for (let i = 0; i < 6; i++) if (this.mondat[i].flag) n++;
    return n;
  }

  squashmonster(mon, death, bag) {
    this.mondat[mon].alive = false;
    this.mondat[mon].death = death;
    this.mondat[mon].bag = bag;
  }

  squashmonsters(bag, bits) {
    let m, b;
    for (m = 0, b = 256; m < 6; m++, b <<= 1)
      if ((bits & b) !== 0)
        if (this.mondat[m].y >= this.dig.Bags.bagy(bag))
          this.squashmonster(m, 1, bag);
  }
}
