// Sprite — sprite management (port of Sprite.java).

export class Sprite {
  constructor(dig) {
    this.dig = dig;
    this.retrflag = true;

    this.sprrdrwf = new Array(17).fill(false);
    this.sprrecf = new Array(17).fill(false);
    this.sprenf = new Array(16).fill(false);

    this.sprch = new Array(17).fill(0);
    this.sprmov = new Array(16).fill(null);

    this.sprx = new Array(17).fill(0);
    this.spry = new Array(17).fill(0);
    this.sprwid = new Array(17).fill(0);
    this.sprhei = new Array(17).fill(0);
    this.sprbwid = new Array(16).fill(0);
    this.sprbhei = new Array(16).fill(0);
    this.sprnch = new Array(16).fill(0);
    this.sprnwid = new Array(16).fill(0);
    this.sprnhei = new Array(16).fill(0);
    this.sprnbwid = new Array(16).fill(0);
    this.sprnbhei = new Array(16).fill(0);

    this.defsprorder = [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15];
    this.sprorder = this.defsprorder;
  }

  bcollide(bx, si) {
    if (this.sprx[bx] >= this.sprx[si]) {
      if (this.sprx[bx] + this.sprbwid[bx] > this.sprwid[si] * 4 + this.sprx[si] - this.sprbwid[si] - 1)
        return false;
    } else {
      if (this.sprx[si] + this.sprbwid[si] > this.sprwid[bx] * 4 + this.sprx[bx] - this.sprbwid[bx] - 1)
        return false;
    }
    if (this.spry[bx] >= this.spry[si]) {
      if (this.spry[bx] + this.sprbhei[bx] <= this.sprhei[si] + this.spry[si] - this.sprbhei[si] - 1)
        return true;
      return false;
    }
    if (this.spry[si] + this.sprbhei[si] <= this.sprhei[bx] + this.spry[bx] - this.sprbhei[bx] - 1)
      return true;
    return false;
  }

  bcollides(bx) {
    let si = bx, ax = 0, dx = 0;
    bx = 0;
    do {
      if (this.sprenf[bx] && bx !== si) {
        if (this.bcollide(bx, si)) ax |= 1 << dx;
        this.sprx[bx] += 320;
        this.spry[bx] -= 2;
        if (this.bcollide(bx, si)) ax |= 1 << dx;
        this.sprx[bx] -= 640;
        this.spry[bx] += 4;
        if (this.bcollide(bx, si)) ax |= 1 << dx;
        this.sprx[bx] += 320;
        this.spry[bx] -= 2;
      }
      bx++;
      dx++;
    } while (dx !== 16);
    return ax;
  }

  clearrdrwf() {
    this.clearrecf();
    for (let i = 0; i < 17; i++) this.sprrdrwf[i] = false;
  }

  clearrecf() {
    for (let i = 0; i < 17; i++) this.sprrecf[i] = false;
  }

  collide(bx, si) {
    if (this.sprx[bx] >= this.sprx[si]) {
      if (this.sprx[bx] > this.sprwid[si] * 4 + this.sprx[si] - 1) return false;
    } else {
      if (this.sprx[si] > this.sprwid[bx] * 4 + this.sprx[bx] - 1) return false;
    }
    if (this.spry[bx] >= this.spry[si]) {
      if (this.spry[bx] <= this.sprhei[si] + this.spry[si] - 1) return true;
      return false;
    }
    if (this.spry[si] <= this.sprhei[bx] + this.spry[bx] - 1) return true;
    return false;
  }

  createspr(n, ch, mov, wid, hei, bwid, bhei) {
    this.sprnch[n & 15] = this.sprch[n & 15] = ch;
    this.sprmov[n & 15] = mov;
    this.sprnwid[n & 15] = this.sprwid[n & 15] = wid;
    this.sprnhei[n & 15] = this.sprhei[n & 15] = hei;
    this.sprnbwid[n & 15] = this.sprbwid[n & 15] = bwid;
    this.sprnbhei[n & 15] = this.sprbhei[n & 15] = bhei;
    this.sprenf[n & 15] = false;
  }

  drawmiscspr(x, y, ch, wid, hei) {
    this.sprx[16] = x & -4;
    this.spry[16] = y;
    this.sprch[16] = ch;
    this.sprwid[16] = wid;
    this.sprhei[16] = hei;
    this.dig.Pc.gputim(this.sprx[16], this.spry[16], this.sprch[16], this.sprwid[16], this.sprhei[16]);
  }

  drawspr(n, x, y) {
    let bx = n & 15;
    x &= -4;
    this.clearrdrwf();
    this.setrdrwflgs(bx);
    let t1 = this.sprx[bx], t2 = this.spry[bx], t3 = this.sprwid[bx], t4 = this.sprhei[bx];
    this.sprx[bx] = x;
    this.spry[bx] = y;
    this.sprwid[bx] = this.sprnwid[bx];
    this.sprhei[bx] = this.sprnhei[bx];
    this.clearrecf();
    this.setrdrwflgs(bx);
    this.sprhei[bx] = t4;
    this.sprwid[bx] = t3;
    this.spry[bx] = t2;
    this.sprx[bx] = t1;
    this.sprrdrwf[bx] = true;
    this.putis();
    this.sprx[bx] = x;
    this.spry[bx] = y;
    this.sprch[bx] = this.sprnch[bx];
    this.sprwid[bx] = this.sprnwid[bx];
    this.sprhei[bx] = this.sprnhei[bx];
    this.sprbwid[bx] = this.sprnbwid[bx];
    this.sprbhei[bx] = this.sprnbhei[bx];
    this.dig.Pc.ggeti(this.sprx[bx], this.spry[bx], this.sprmov[bx], this.sprwid[bx], this.sprhei[bx]);
    this.putims();
    return this.bcollides(bx);
  }

  erasespr(n) {
    let bx = n & 15;
    this.dig.Pc.gputi(this.sprx[bx], this.spry[bx], this.sprmov[bx], this.sprwid[bx], this.sprhei[bx]);
    this.sprenf[bx] = false;
    this.clearrdrwf();
    this.setrdrwflgs(bx);
    this.putims();
  }

  getis() {
    for (let i = 0; i < 16; i++)
      if (this.sprrdrwf[i])
        this.dig.Pc.ggeti(this.sprx[i], this.spry[i], this.sprmov[i], this.sprwid[i], this.sprhei[i]);
    this.putims();
  }

  initmiscspr(x, y, wid, hei) {
    this.sprx[16] = x;
    this.spry[16] = y;
    this.sprwid[16] = wid;
    this.sprhei[16] = hei;
    this.clearrdrwf();
    this.setrdrwflgs(16);
    this.putis();
  }

  initspr(n, ch, wid, hei, bwid, bhei) {
    this.sprnch[n & 15] = ch;
    this.sprnwid[n & 15] = wid;
    this.sprnhei[n & 15] = hei;
    this.sprnbwid[n & 15] = bwid;
    this.sprnbhei[n & 15] = bhei;
  }

  movedrawspr(n, x, y) {
    let bx = n & 15;
    this.sprx[bx] = x & -4;
    this.spry[bx] = y;
    this.sprch[bx] = this.sprnch[bx];
    this.sprwid[bx] = this.sprnwid[bx];
    this.sprhei[bx] = this.sprnhei[bx];
    this.sprbwid[bx] = this.sprnbwid[bx];
    this.sprbhei[bx] = this.sprnbhei[bx];
    this.clearrdrwf();
    this.setrdrwflgs(bx);
    this.putis();
    this.dig.Pc.ggeti(this.sprx[bx], this.spry[bx], this.sprmov[bx], this.sprwid[bx], this.sprhei[bx]);
    this.sprenf[bx] = true;
    this.sprrdrwf[bx] = true;
    this.putims();
    return this.bcollides(bx);
  }

  putims() {
    for (let i = 0; i < 16; i++) {
      let j = this.sprorder[i];
      if (this.sprrdrwf[j])
        this.dig.Pc.gputim(this.sprx[j], this.spry[j], this.sprch[j], this.sprwid[j], this.sprhei[j]);
    }
  }

  putis() {
    for (let i = 0; i < 16; i++)
      if (this.sprrdrwf[i])
        this.dig.Pc.gputi(this.sprx[i], this.spry[i], this.sprmov[i], this.sprwid[i], this.sprhei[i]);
  }

  setrdrwflgs(n) {
    if (!this.sprrecf[n]) {
      this.sprrecf[n] = true;
      for (let i = 0; i < 16; i++)
        if (this.sprenf[i] && i !== n) {
          if (this.collide(i, n)) {
            this.sprrdrwf[i] = true;
            this.setrdrwflgs(i);
          }
          this.sprx[i] += 320;
          this.spry[i] -= 2;
          if (this.collide(i, n)) {
            this.sprrdrwf[i] = true;
            this.setrdrwflgs(i);
          }
          this.sprx[i] -= 640;
          this.spry[i] += 4;
          if (this.collide(i, n)) {
            this.sprrdrwf[i] = true;
            this.setrdrwflgs(i);
          }
          this.sprx[i] += 320;
          this.spry[i] -= 2;
        }
    }
  }

  setretr(f) { this.retrflag = f; }

  setsprorder(newsprorder) {
    if (newsprorder === null) this.sprorder = this.defsprorder;
    else this.sprorder = newsprorder;
  }
}
