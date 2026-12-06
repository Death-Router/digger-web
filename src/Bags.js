// Bags — gold bags (port of Bags.java).

class Bag {
  constructor() {
    this.x = 0; this.y = 0; this.h = 0; this.v = 0;
    this.xr = 0; this.yr = 0; this.dir = 0; this.wt = 0;
    this.gt = 0; this.fallh = 0;
    this.wobbling = false; this.unfallen = false; this.exist = false;
  }
  copyFrom(t) {
    this.x = t.x; this.y = t.y; this.h = t.h; this.v = t.v;
    this.xr = t.xr; this.yr = t.yr; this.dir = t.dir; this.wt = t.wt;
    this.gt = t.gt; this.fallh = t.fallh;
    this.wobbling = t.wobbling; this.unfallen = t.unfallen; this.exist = t.exist;
  }
}

export class Bags {
  constructor(dig) {
    this.dig = dig;
    this.bagdat1 = [];
    this.bagdat2 = [];
    this.bagdat = [];
    for (let i = 0; i < 8; i++) {
      this.bagdat1.push(new Bag());
      this.bagdat2.push(new Bag());
      this.bagdat.push(new Bag());
    }
    this.pushcount = 0;
    this.goldtime = 0;
    this.wblanim = [2, 0, 1, 0];
  }

  bagbits() {
    let bag, b, bags = 0;
    for (bag = 1, b = 2; bag < 8; bag++, b <<= 1)
      if (this.bagdat[bag].exist) bags |= b;
    return bags;
  }

  baghitground(bag) {
    let bn, b, clbits;
    if (this.bagdat[bag].dir === 6 && this.bagdat[bag].fallh > 1) this.bagdat[bag].gt = 1;
    else this.bagdat[bag].fallh = 0;
    this.bagdat[bag].dir = -1;
    this.bagdat[bag].wt = 15;
    this.bagdat[bag].wobbling = false;
    clbits = this.dig.Drawing.drawgold(bag, 0, this.bagdat[bag].x, this.bagdat[bag].y);
    this.dig.Main.incpenalty();
    for (bn = 1, b = 2; bn < 8; bn++, b <<= 1)
      if ((b & clbits) !== 0) this.removebag(bn);
  }

  bagy(bag) { return this.bagdat[bag].y; }

  cleanupbags() {
    let bpa;
    this.dig.Sound.soundfalloff();
    for (bpa = 1; bpa < 8; bpa++) {
      if (this.bagdat[bpa].exist && ((this.bagdat[bpa].h === 7 && this.bagdat[bpa].v === 9) ||
        this.bagdat[bpa].xr !== 0 || this.bagdat[bpa].yr !== 0 || this.bagdat[bpa].gt !== 0 ||
        this.bagdat[bpa].fallh !== 0 || this.bagdat[bpa].wobbling)) {
        this.bagdat[bpa].exist = false;
        this.dig.Sprite.erasespr(bpa);
      }
      if (this.dig.Main.getcplayer() === 0) this.bagdat1[bpa].copyFrom(this.bagdat[bpa]);
      else this.bagdat2[bpa].copyFrom(this.bagdat[bpa]);
    }
  }

  dobags() {
    let bag;
    let soundfalloffflag = true, soundwobbleoffflag = true;
    for (bag = 1; bag < 8; bag++)
      if (this.bagdat[bag].exist) {
        if (this.bagdat[bag].gt !== 0) {
          if (this.bagdat[bag].gt === 1) {
            this.dig.Sound.soundbreak();
            this.dig.Drawing.drawgold(bag, 4, this.bagdat[bag].x, this.bagdat[bag].y);
            this.dig.Main.incpenalty();
          }
          if (this.bagdat[bag].gt === 3) {
            this.dig.Drawing.drawgold(bag, 5, this.bagdat[bag].x, this.bagdat[bag].y);
            this.dig.Main.incpenalty();
          }
          if (this.bagdat[bag].gt === 5) {
            this.dig.Drawing.drawgold(bag, 6, this.bagdat[bag].x, this.bagdat[bag].y);
            this.dig.Main.incpenalty();
          }
          this.bagdat[bag].gt++;
          if (this.bagdat[bag].gt === this.goldtime) this.removebag(bag);
          else if (this.bagdat[bag].v < 9 && this.bagdat[bag].gt < this.goldtime - 10)
            if ((this.dig.Monster.getfield(this.bagdat[bag].h, this.bagdat[bag].v + 1) & 0x2000) === 0)
              this.bagdat[bag].gt = this.goldtime - 10;
        } else this.updatebag(bag);
      }
    for (bag = 1; bag < 8; bag++) {
      if (this.bagdat[bag].dir === 6 && this.bagdat[bag].exist) soundfalloffflag = false;
      if (this.bagdat[bag].dir !== 6 && this.bagdat[bag].wobbling && this.bagdat[bag].exist) soundwobbleoffflag = false;
    }
    if (soundfalloffflag) this.dig.Sound.soundfalloff();
    if (soundwobbleoffflag) this.dig.Sound.soundwobbleoff();
  }

  drawbags() {
    for (let bag = 1; bag < 8; bag++) {
      if (this.dig.Main.getcplayer() === 0) this.bagdat[bag].copyFrom(this.bagdat1[bag]);
      else this.bagdat[bag].copyFrom(this.bagdat2[bag]);
      if (this.bagdat[bag].exist) this.dig.Sprite.movedrawspr(bag, this.bagdat[bag].x, this.bagdat[bag].y);
    }
  }

  getbagdir(bag) {
    if (this.bagdat[bag].exist) return this.bagdat[bag].dir;
    return -1;
  }

  getgold(bag) {
    let clbits;
    clbits = this.dig.Drawing.drawgold(bag, 6, this.bagdat[bag].x, this.bagdat[bag].y);
    this.dig.Main.incpenalty();
    if ((clbits & 1) !== 0) {
      this.dig.Scores.scoregold();
      this.dig.Sound.soundgold();
      this.dig.digtime = 0;
    } else this.dig.Monster.mongold();
    this.removebag(bag);
  }

  getnmovingbags() {
    let bag, n = 0;
    for (bag = 1; bag < 8; bag++)
      if (this.bagdat[bag].exist && this.bagdat[bag].gt < 10 &&
        (this.bagdat[bag].gt !== 0 || this.bagdat[bag].wobbling)) n++;
    return n;
  }

  initbags() {
    let bag, x, y;
    this.pushcount = 0;
    this.goldtime = 150 - this.dig.Main.levof10() * 10;
    for (bag = 1; bag < 8; bag++) this.bagdat[bag].exist = false;
    bag = 1;
    for (x = 0; x < 15; x++)
      for (y = 0; y < 10; y++)
        if (this.dig.Main.getlevch(x, y, this.dig.Main.levplan()) === 'B')
          if (bag < 8) {
            this.bagdat[bag].exist = true;
            this.bagdat[bag].gt = 0;
            this.bagdat[bag].fallh = 0;
            this.bagdat[bag].dir = -1;
            this.bagdat[bag].wobbling = false;
            this.bagdat[bag].wt = 15;
            this.bagdat[bag].unfallen = true;
            this.bagdat[bag].x = x * 20 + 12;
            this.bagdat[bag].y = y * 18 + 18;
            this.bagdat[bag].h = x;
            this.bagdat[bag].v = y;
            this.bagdat[bag].xr = 0;
            this.bagdat[bag++].yr = 0;
          }
    if (this.dig.Main.getcplayer() === 0)
      for (let i = 1; i < 8; i++) this.bagdat1[i].copyFrom(this.bagdat[i]);
    else
      for (let i = 1; i < 8; i++) this.bagdat2[i].copyFrom(this.bagdat[i]);
  }

  pushbag(bag, dir) {
    let x, y, h, v, ox, oy, clbits;
    let push = true;
    ox = x = this.bagdat[bag].x;
    oy = y = this.bagdat[bag].y;
    h = this.bagdat[bag].h;
    v = this.bagdat[bag].v;
    if (this.bagdat[bag].gt !== 0) { this.getgold(bag); return true; }
    if (this.bagdat[bag].dir === 6 && (dir === 4 || dir === 0)) {
      clbits = this.dig.Drawing.drawgold(bag, 3, x, y);
      this.dig.Main.incpenalty();
      if ((clbits & 1) !== 0 && this.dig.diggery >= y) this.dig.killdigger(1, bag);
      if ((clbits & 0x3f00) !== 0) this.dig.Monster.squashmonsters(bag, clbits);
      return true;
    }
    if ((x === 292 && dir === 0) || (x === 12 && dir === 4) || (y === 180 && dir === 6) || (y === 18 && dir === 2))
      push = false;
    if (push) {
      switch (dir) {
        case 0: x += 4; break;
        case 4: x -= 4; break;
        case 6:
          if (this.bagdat[bag].unfallen) {
            this.bagdat[bag].unfallen = false;
            this.dig.Drawing.drawsquareblob(x, y);
            this.dig.Drawing.drawtopblob(x, y + 21);
          } else this.dig.Drawing.drawfurryblob(x, y);
          this.dig.Drawing.eatfield(x, y, dir);
          this.dig.killemerald(h, v);
          y += 6;
          break;
      }
      switch (dir) {
        case 6:
          clbits = this.dig.Drawing.drawgold(bag, 3, x, y);
          this.dig.Main.incpenalty();
          if ((clbits & 1) !== 0 && this.dig.diggery >= y) this.dig.killdigger(1, bag);
          if ((clbits & 0x3f00) !== 0) this.dig.Monster.squashmonsters(bag, clbits);
          break;
        case 0:
        case 4:
          this.bagdat[bag].wt = 15;
          this.bagdat[bag].wobbling = false;
          clbits = this.dig.Drawing.drawgold(bag, 0, x, y);
          this.dig.Main.incpenalty();
          this.pushcount = 1;
          if ((clbits & 0xfe) !== 0)
            if (!this.pushbags(dir, clbits)) {
              x = ox; y = oy;
              this.dig.Drawing.drawgold(bag, 0, ox, oy);
              this.dig.Main.incpenalty();
              push = false;
            }
          if ((clbits & 1) !== 0 || (clbits & 0x3f00) !== 0) {
            x = ox; y = oy;
            this.dig.Drawing.drawgold(bag, 0, ox, oy);
            this.dig.Main.incpenalty();
            push = false;
          }
          break;
      }
      if (push) this.bagdat[bag].dir = dir;
      else this.bagdat[bag].dir = this.dig.reversedir(dir);
      this.bagdat[bag].x = x;
      this.bagdat[bag].y = y;
      this.bagdat[bag].h = (x - 12) / 20 | 0;
      this.bagdat[bag].v = (y - 18) / 18 | 0;
      this.bagdat[bag].xr = (x - 12) % 20;
      this.bagdat[bag].yr = (y - 18) % 18;
    }
    return push;
  }

  pushbags(dir, bits) {
    let bag, bit;
    let push = true;
    for (bag = 1, bit = 2; bag < 8; bag++, bit <<= 1)
      if ((bits & bit) !== 0)
        if (!this.pushbag(bag, dir)) push = false;
    return push;
  }

  pushudbags(bits) {
    let bag, b;
    let push = true;
    for (bag = 1, b = 2; bag < 8; bag++, b <<= 1)
      if ((bits & b) !== 0)
        if (this.bagdat[bag].gt !== 0) this.getgold(bag);
        else push = false;
    return push;
  }

  removebag(bag) {
    if (this.bagdat[bag].exist) {
      this.bagdat[bag].exist = false;
      this.dig.Sprite.erasespr(bag);
    }
  }

  removebags(bits) {
    let bag, b;
    for (bag = 1, b = 2; bag < 8; bag++, b <<= 1)
      if (this.bagdat[bag].exist && (bits & b) !== 0) this.removebag(bag);
  }

  updatebag(bag) {
    let x, h, xr, y, v, yr, wbl;
    x = this.bagdat[bag].x;
    h = this.bagdat[bag].h;
    xr = this.bagdat[bag].xr;
    y = this.bagdat[bag].y;
    v = this.bagdat[bag].v;
    yr = this.bagdat[bag].yr;
    switch (this.bagdat[bag].dir) {
      case -1:
        if (y < 180 && xr === 0) {
          if (this.bagdat[bag].wobbling) {
            if (this.bagdat[bag].wt === 0) {
              this.bagdat[bag].dir = 6;
              this.dig.Sound.soundfall();
              break;
            }
            this.bagdat[bag].wt--;
            wbl = this.bagdat[bag].wt % 8;
            if ((wbl & 1) === 0) {
              this.dig.Drawing.drawgold(bag, this.wblanim[wbl >> 1], x, y);
              this.dig.Main.incpenalty();
              this.dig.Sound.soundwobble();
            }
          } else {
            if ((this.dig.Monster.getfield(h, v + 1) & 0xfdf) !== 0xfdf)
              if (!this.dig.checkdiggerunderbag(h, v + 1))
                this.bagdat[bag].wobbling = true;
          }
        } else {
          this.bagdat[bag].wt = 15;
          this.bagdat[bag].wobbling = false;
        }
        break;
      case 0:
      case 4:
        if (xr === 0)
          if (y < 180 && (this.dig.Monster.getfield(h, v + 1) & 0xfdf) !== 0xfdf) {
            this.bagdat[bag].dir = 6;
            this.bagdat[bag].wt = 0;
            this.dig.Sound.soundfall();
          } else this.baghitground(bag);
        break;
      case 6:
        if (yr === 0) this.bagdat[bag].fallh++;
        if (y >= 180) this.baghitground(bag);
        else if ((this.dig.Monster.getfield(h, v + 1) & 0xfdf) === 0xfdf)
          if (yr === 0) this.baghitground(bag);
        this.dig.Monster.checkmonscared(this.bagdat[bag].h);
        break;
    }
    if (this.bagdat[bag].dir !== -1)
      if (this.bagdat[bag].dir !== 6 && this.pushcount !== 0) this.pushcount--;
      else this.pushbag(bag, this.bagdat[bag].dir);
  }
}
