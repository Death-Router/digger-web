// Input — keyboard input handling (port of Input.java).
// The browser wiring (gamepad + arrow/WASD keys) feeds into this class's
// processkey() with the same key codes the Java applet used.

export class Input {
  constructor(dig) {
    this.dig = dig;

    this.leftpressed = false;
    this.rightpressed = false;
    this.uppressed = false;
    this.downpressed = false;
    this.f1pressed = false;
    this.firepressed = false;
    this.minuspressed = false;
    this.pluspressed = false;
    this.f10pressed = false;
    this.escape = false;

    this.keypressed = 0;
    this.akeypressed = 0;

    this.dynamicdir = -1;
    this.staticdir = -1;
    this.keydir = 0;
    this.firepflag = false;
    this.joyflag = false;
  }

  checkkeyb() {
    if (this.pluspressed) {
      if (this.dig.frametime > this.dig.MIN_RATE) this.dig.frametime -= 5;
    }
    if (this.minuspressed) {
      if (this.dig.frametime < this.dig.MAX_RATE) this.dig.frametime += 5;
    }
    if (this.f10pressed) this.escape = true;
  }

  detectjoy() {
    this.joyflag = false;
    this.staticdir = this.dynamicdir = -1;
  }

  getasciikey(make) {
    const c = String.fromCharCode(make);
    if (make === 32 || (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || (c >= 'A' && c <= 'Z'))
      return make;
    return 0;
  }

  getdir() {
    let bp2 = this.keydir;
    return bp2;
  }

  initkeyb() { }

  Key_downpressed() { this.downpressed = true; this.dynamicdir = this.staticdir = 6; }
  Key_downreleased() { this.downpressed = false; if (this.dynamicdir === 6) this.setdirec(); }
  Key_f1pressed() { this.firepressed = true; this.f1pressed = true; }
  Key_f1released() { this.f1pressed = false; }
  Key_leftpressed() { this.leftpressed = true; this.dynamicdir = this.staticdir = 4; }
  Key_leftreleased() { this.leftpressed = false; if (this.dynamicdir === 4) this.setdirec(); }
  Key_rightpressed() { this.rightpressed = true; this.dynamicdir = this.staticdir = 0; }
  Key_rightreleased() { this.rightpressed = false; if (this.dynamicdir === 0) this.setdirec(); }
  Key_uppressed() { this.uppressed = true; this.dynamicdir = this.staticdir = 2; }
  Key_upreleased() { this.uppressed = false; if (this.dynamicdir === 2) this.setdirec(); }

  processkey(key) {
    this.keypressed = key;
    if (key > 0x80) this.akeypressed = key & 0x7f;
    switch (key) {
      case 0x4b: this.Key_leftpressed(); break;
      case 0xcb: this.Key_leftreleased(); break;
      case 0x4d: this.Key_rightpressed(); break;
      case 0xcd: this.Key_rightreleased(); break;
      case 0x48: this.Key_uppressed(); break;
      case 0xc8: this.Key_upreleased(); break;
      case 0x50: this.Key_downpressed(); break;
      case 0xd0: this.Key_downreleased(); break;
      case 0x3b: this.Key_f1pressed(); break;
      case 0xbb: this.Key_f1released(); break;
      case 0x78: this.f10pressed = true; break;
      case 0xf8: this.f10pressed = false; break;
      case 0x2b: this.pluspressed = true; break;
      case 0xab: this.pluspressed = false; break;
      case 0x2d: this.minuspressed = true; break;
      case 0xad: this.minuspressed = false; break;
    }
  }

  readdir() {
    this.keydir = this.staticdir;
    if (this.dynamicdir !== -1) this.keydir = this.dynamicdir;
    this.staticdir = -1;
    if (this.f1pressed || this.firepressed) this.firepflag = true;
    else this.firepflag = false;
    this.firepressed = false;
  }

  setdirec() {
    this.dynamicdir = -1;
    if (this.uppressed) this.dynamicdir = this.staticdir = 2;
    if (this.downpressed) this.dynamicdir = this.staticdir = 6;
    if (this.leftpressed) this.dynamicdir = this.staticdir = 4;
    if (this.rightpressed) this.dynamicdir = this.staticdir = 0;
  }

  teststart() {
    let startf = false;
    if (this.keypressed !== 0 && (this.keypressed & 0x80) === 0 && this.keypressed !== 27) {
      startf = true;
      this.joyflag = false;
      this.keypressed = 0;
    }
    if (!startf) return false;
    return true;
  }
}
