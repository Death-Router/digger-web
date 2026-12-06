// Drawing — field and sprite drawing (port of Drawing.java).

export class Drawing {
  constructor(dig) {
    this.dig = dig;

    this.field1 = new Array(150).fill(0);
    this.field2 = new Array(150).fill(0);
    this.field = new Array(150).fill(0);

    this.diggerbuf = new Array(480).fill(0);
    this.bagbuf1 = new Array(480).fill(0);
    this.bagbuf2 = new Array(480).fill(0);
    this.bagbuf3 = new Array(480).fill(0);
    this.bagbuf4 = new Array(480).fill(0);
    this.bagbuf5 = new Array(480).fill(0);
    this.bagbuf6 = new Array(480).fill(0);
    this.bagbuf7 = new Array(480).fill(0);
    this.monbuf1 = new Array(480).fill(0);
    this.monbuf2 = new Array(480).fill(0);
    this.monbuf3 = new Array(480).fill(0);
    this.monbuf4 = new Array(480).fill(0);
    this.monbuf5 = new Array(480).fill(0);
    this.monbuf6 = new Array(480).fill(0);
    this.bonusbuf = new Array(480).fill(0);
    this.firebuf = new Array(128).fill(0);

    this.bitmasks = [0xfffe,0xfffd,0xfffb,0xfff7,0xffef,0xffdf,0xffbf,0xff7f,0xfeff,0xfdff,0xfbff,0xf7ff];

    this.monspr = new Array(6).fill(0);
    this.monspd = new Array(6).fill(0);

    this.digspr = 0;
    this.digspd = 0;
    this.firespr = 0;
    this.fireheight = 8;
  }

  createdbfspr() {
    this.digspd = 1;
    this.digspr = 0;
    this.firespr = 0;
    this.dig.Sprite.createspr(0, 0, this.diggerbuf, 4, 15, 0, 0);
    this.dig.Sprite.createspr(14, 81, this.bonusbuf, 4, 15, 0, 0);
    this.dig.Sprite.createspr(15, 82, this.firebuf, 2, this.fireheight, 0, 0);
  }

  creatembspr() {
    const S = this.dig.Sprite;
    S.createspr(1, 62, this.bagbuf1, 4, 15, 0, 0);
    S.createspr(2, 62, this.bagbuf2, 4, 15, 0, 0);
    S.createspr(3, 62, this.bagbuf3, 4, 15, 0, 0);
    S.createspr(4, 62, this.bagbuf4, 4, 15, 0, 0);
    S.createspr(5, 62, this.bagbuf5, 4, 15, 0, 0);
    S.createspr(6, 62, this.bagbuf6, 4, 15, 0, 0);
    S.createspr(7, 62, this.bagbuf7, 4, 15, 0, 0);
    S.createspr(8, 71, this.monbuf1, 4, 15, 0, 0);
    S.createspr(9, 71, this.monbuf2, 4, 15, 0, 0);
    S.createspr(10, 71, this.monbuf3, 4, 15, 0, 0);
    S.createspr(11, 71, this.monbuf4, 4, 15, 0, 0);
    S.createspr(12, 71, this.monbuf5, 4, 15, 0, 0);
    S.createspr(13, 71, this.monbuf6, 4, 15, 0, 0);
    this.createdbfspr();
    for (let i = 0; i < 6; i++) {
      this.monspr[i] = 0;
      this.monspd[i] = 1;
    }
  }

  drawbackg(l) {
    for (let y = 14; y < 200; y += 4)
      for (let x = 0; x < 320; x += 20)
        this.dig.Sprite.drawmiscspr(x, y, 93 + l, 5, 4);
  }

  drawbonus(x, y) {
    this.dig.Sprite.initspr(14, 81, 4, 15, 0, 0);
    this.dig.Sprite.movedrawspr(14, x, y);
  }

  drawbottomblob(x, y) {
    this.dig.Sprite.initmiscspr(x - 4, y + 15, 6, 6);
    this.dig.Sprite.drawmiscspr(x - 4, y + 15, 105, 6, 6);
    this.dig.Sprite.getis();
  }

  drawdigger(t, x, y, f) {
    this.digspr += this.digspd;
    if (this.digspr === 2 || this.digspr === 0) this.digspd = -this.digspd;
    if (this.digspr > 2) this.digspr = 2;
    if (this.digspr < 0) this.digspr = 0;
    if (t >= 0 && t <= 6 && (t & 1) === 0) {
      this.dig.Sprite.initspr(0, (t + (f ? 0 : 1)) * 3 + this.digspr + 1, 4, 15, 0, 0);
      return this.dig.Sprite.drawspr(0, x, y);
    }
    if (t >= 10 && t <= 15) {
      this.dig.Sprite.initspr(0, 40 - t, 4, 15, 0, 0);
      return this.dig.Sprite.drawspr(0, x, y);
    }
    return 0;
  }

  drawemerald(x, y) {
    this.dig.Sprite.initmiscspr(x, y, 4, 10);
    this.dig.Sprite.drawmiscspr(x, y, 108, 4, 10);
    this.dig.Sprite.getis();
  }

  drawfield() {
    const field = this.field;
    for (let x = 0; x < 15; x++)
      for (let y = 0; y < 10; y++)
        if ((field[y * 15 + x] & 0x2000) === 0) {
          let xp = x * 20 + 12;
          let yp = y * 18 + 18;
          if ((field[y * 15 + x] & 0xfc0) !== 0xfc0) {
            field[y * 15 + x] &= 0xd03f;
            this.drawbottomblob(xp, yp - 15);
            this.drawbottomblob(xp, yp - 12);
            this.drawbottomblob(xp, yp - 9);
            this.drawbottomblob(xp, yp - 6);
            this.drawbottomblob(xp, yp - 3);
            this.drawtopblob(xp, yp + 3);
          }
          if ((field[y * 15 + x] & 0x1f) !== 0x1f) {
            field[y * 15 + x] &= 0xdfe0;
            this.drawrightblob(xp - 16, yp);
            this.drawrightblob(xp - 12, yp);
            this.drawrightblob(xp - 8, yp);
            this.drawrightblob(xp - 4, yp);
            this.drawleftblob(xp + 4, yp);
          }
          if (x < 14)
            if ((field[y * 15 + x + 1] & 0xfdf) !== 0xfdf)
              this.drawrightblob(xp, yp);
          if (y < 9)
            if ((field[(y + 1) * 15 + x] & 0xfdf) !== 0xfdf)
              this.drawbottomblob(xp, yp);
        }
  }

  drawfire(x, y, t) {
    if (t === 0) {
      this.firespr++;
      if (this.firespr > 2) this.firespr = 0;
      this.dig.Sprite.initspr(15, 82 + this.firespr, 2, this.fireheight, 0, 0);
    } else {
      this.dig.Sprite.initspr(15, 84 + t, 2, this.fireheight, 0, 0);
    }
    return this.dig.Sprite.drawspr(15, x, y);
  }

  drawfurryblob(x, y) {
    this.dig.Sprite.initmiscspr(x - 4, y + 15, 6, 8);
    this.dig.Sprite.drawmiscspr(x - 4, y + 15, 107, 6, 8);
    this.dig.Sprite.getis();
  }

  drawgold(n, t, x, y) {
    this.dig.Sprite.initspr(n, t + 62, 4, 15, 0, 0);
    return this.dig.Sprite.drawspr(n, x, y);
  }

  drawleftblob(x, y) {
    this.dig.Sprite.initmiscspr(x - 8, y - 1, 2, 18);
    this.dig.Sprite.drawmiscspr(x - 8, y - 1, 104, 2, 18);
    this.dig.Sprite.getis();
  }

  drawlife(t, x, y) {
    this.dig.Sprite.drawmiscspr(x, y, t + 110, 4, 12);
  }

  drawlives() {
    let n = this.dig.Main.getlives(1) - 1;
    for (let l = 1; l < 5; l++) {
      this.drawlife(n > 0 ? 0 : 2, l * 20 + 60, 0);
      n--;
    }
    if (this.dig.Main.nplayers === 2) {
      n = this.dig.Main.getlives(2) - 1;
      for (let l = 1; l < 5; l++) {
        this.drawlife(n > 0 ? 1 : 2, 244 - l * 20, 0);
        n--;
      }
    }
  }

  drawmon(n, nobf, dir, x, y) {
    this.monspr[n] += this.monspd[n];
    if (this.monspr[n] === 2 || this.monspr[n] === 0) this.monspd[n] = -this.monspd[n];
    if (this.monspr[n] > 2) this.monspr[n] = 2;
    if (this.monspr[n] < 0) this.monspr[n] = 0;
    if (nobf) {
      this.dig.Sprite.initspr(n + 8, this.monspr[n] + 69, 4, 15, 0, 0);
    } else {
      switch (dir) {
        case 0:
          this.dig.Sprite.initspr(n + 8, this.monspr[n] + 73, 4, 15, 0, 0);
          break;
        case 4:
          this.dig.Sprite.initspr(n + 8, this.monspr[n] + 77, 4, 15, 0, 0);
          break;
      }
    }
    return this.dig.Sprite.drawspr(n + 8, x, y);
  }

  drawmondie(n, nobf, dir, x, y) {
    if (nobf) {
      this.dig.Sprite.initspr(n + 8, 72, 4, 15, 0, 0);
    } else {
      switch (dir) {
        case 0:
          this.dig.Sprite.initspr(n + 8, 76, 4, 15, 0, 0);
          break;
        case 4:
          this.dig.Sprite.initspr(n + 8, 80, 4, 14, 0, 0);
          break;
      }
    }
    return this.dig.Sprite.drawspr(n + 8, x, y);
  }

  drawrightblob(x, y) {
    this.dig.Sprite.initmiscspr(x + 16, y - 1, 2, 18);
    this.dig.Sprite.drawmiscspr(x + 16, y - 1, 102, 2, 18);
    this.dig.Sprite.getis();
  }

  drawsquareblob(x, y) {
    this.dig.Sprite.initmiscspr(x - 4, y + 17, 6, 6);
    this.dig.Sprite.drawmiscspr(x - 4, y + 17, 106, 6, 6);
    this.dig.Sprite.getis();
  }

  drawstatics() {
    for (let x = 0; x < 15; x++)
      for (let y = 0; y < 10; y++)
        if (this.dig.Main.getcplayer() === 0)
          this.field[y * 15 + x] = this.field1[y * 15 + x];
        else
          this.field[y * 15 + x] = this.field2[y * 15 + x];
    this.dig.Sprite.setretr(true);
    this.dig.Pc.gpal(0);
    this.dig.Pc.ginten(0);
    this.drawbackg(this.dig.Main.levplan());
    this.drawfield();
  }

  drawtopblob(x, y) {
    this.dig.Sprite.initmiscspr(x - 4, y - 6, 6, 6);
    this.dig.Sprite.drawmiscspr(x - 4, y - 6, 103, 6, 6);
    this.dig.Sprite.getis();
  }

  eatfield(x, y, dir) {
    let h = (x - 12) / 20 | 0;
    let xr = ((x - 12) % 20) / 4 | 0;
    let v = (y - 18) / 18 | 0;
    let yr = ((y - 18) % 18) / 3 | 0;
    this.dig.Main.incpenalty();
    const field = this.field;
    switch (dir) {
      case 0:
        h++;
        field[v * 15 + h] &= this.bitmasks[xr];
        if ((field[v * 15 + h] & 0x1f) !== 0) break;
        field[v * 15 + h] &= 0xdfff;
        break;
      case 4:
        xr--;
        if (xr < 0) { xr += 5; h--; }
        field[v * 15 + h] &= this.bitmasks[xr];
        if ((field[v * 15 + h] & 0x1f) !== 0) break;
        field[v * 15 + h] &= 0xdfff;
        break;
      case 2:
        yr--;
        if (yr < 0) { yr += 6; v--; }
        field[v * 15 + h] &= this.bitmasks[6 + yr];
        if ((field[v * 15 + h] & 0xfc0) !== 0) break;
        field[v * 15 + h] &= 0xdfff;
        break;
      case 6:
        v++;
        field[v * 15 + h] &= this.bitmasks[6 + yr];
        if ((field[v * 15 + h] & 0xfc0) !== 0) break;
        field[v * 15 + h] &= 0xdfff;
        break;
    }
  }

  eraseemerald(x, y) {
    this.dig.Sprite.initmiscspr(x, y, 4, 10);
    this.dig.Sprite.drawmiscspr(x, y, 109, 4, 10);
    this.dig.Sprite.getis();
  }

  initdbfspr() {
    this.digspd = 1;
    this.digspr = 0;
    this.firespr = 0;
    this.dig.Sprite.initspr(0, 0, 4, 15, 0, 0);
    this.dig.Sprite.initspr(14, 81, 4, 15, 0, 0);
    this.dig.Sprite.initspr(15, 82, 2, this.fireheight, 0, 0);
  }

  initmbspr() {
    const S = this.dig.Sprite;
    S.initspr(1, 62, 4, 15, 0, 0);
    S.initspr(2, 62, 4, 15, 0, 0);
    S.initspr(3, 62, 4, 15, 0, 0);
    S.initspr(4, 62, 4, 15, 0, 0);
    S.initspr(5, 62, 4, 15, 0, 0);
    S.initspr(6, 62, 4, 15, 0, 0);
    S.initspr(7, 62, 4, 15, 0, 0);
    S.initspr(8, 71, 4, 15, 0, 0);
    S.initspr(9, 71, 4, 15, 0, 0);
    S.initspr(10, 71, 4, 15, 0, 0);
    S.initspr(11, 71, 4, 15, 0, 0);
    S.initspr(12, 71, 4, 15, 0, 0);
    S.initspr(13, 71, 4, 15, 0, 0);
    this.initdbfspr();
  }

  makefield() {
    for (let x = 0; x < 15; x++)
      for (let y = 0; y < 10; y++) {
        this.field[y * 15 + x] = -1;
        let c = this.dig.Main.getlevch(x, y, this.dig.Main.levplan());
        if (c === 'S' || c === 'V')
          this.field[y * 15 + x] &= 0xd03f;
        if (c === 'S' || c === 'H')
          this.field[y * 15 + x] &= 0xdfe0;
        if (this.dig.Main.getcplayer() === 0)
          this.field1[y * 15 + x] = this.field[y * 15 + x];
        else
          this.field2[y * 15 + x] = this.field[y * 15 + x];
      }
  }

  outtext(p, x, y, c, b) {
    for (let i = 0; i < p.length; i++) {
      this.dig.Pc.gwrite(x, y, p.charAt(i), c);
      x += 12;
    }
  }

  savefield() {
    for (let x = 0; x < 15; x++)
      for (let y = 0; y < 10; y++)
        if (this.dig.Main.getcplayer() === 0)
          this.field1[y * 15 + x] = this.field[y * 15 + x];
        else
          this.field2[y * 15 + x] = this.field[y * 15 + x];
  }
}
