// Unified input: keyboard + mouse (pointer lock), Gamepad API, and touch (virtual stick + buttons).
// Every device writes into the same action state, so gameplay code never asks which device is in use.

export type Device = 'kbm' | 'gamepad' | 'touch';
export type PadStyle = 'xbox' | 'playstation' | 'nintendo' | 'generic';

export type Button =
  | 'jump' | 'sprint' | 'enter' | 'interact' | 'attack' | 'aim' | 'camera' | 'cover' | 'map' | 'pause'
  | 'handbrake' | 'horn' | 'radio' | 'lookBack' | 'weapon' | 'jobs' | 'lights' | 'toolUp' | 'toolDown'
  | 'slot1' | 'slot2' | 'slot3' | 'slot4' | 'slot5' | 'slot6' | 'slot7' | 'slot8' | 'slot9';

const BUTTONS: Button[] = ['jump', 'sprint', 'enter', 'interact', 'attack', 'aim', 'camera', 'cover', 'map', 'pause', 'handbrake', 'horn', 'radio', 'lookBack', 'weapon', 'jobs', 'lights', 'toolUp', 'toolDown', 'slot1', 'slot2', 'slot3', 'slot4', 'slot5', 'slot6', 'slot7', 'slot8', 'slot9'];

/** Radial circular deadzone to eliminate diagonal drift on worn or Bluetooth analog sticks. */
function radialStick(x: number, y: number, dead = 0.14): [number, number] {
  const mag = Math.hypot(x, y);
  if (mag < dead) return [0, 0];
  const s = Math.min(1, (mag - dead) / (1 - dead));
  return [(x / mag) * s, (y / mag) * s];
}

export class Input {
  device: Device = 'kbm';
  padStyle: PadStyle = 'generic';
  padConnected = false;
  isTouchCapable = false;
  // analog state, refreshed every frame
  moveX = 0; moveY = 0; // -1..1, moveY + = forward
  lookX = 0; lookY = 0; // radians this frame
  throttle = 0; brake = 0; // 0..1
  wheelDelta = 0;
  held: Record<Button, boolean> = Object.fromEntries(BUTTONS.map((b) => [b, false])) as Record<Button, boolean>;
  private pressedQ = new Set<Button>();
  private pressed = new Set<Button>();
  // settings
  mouseSens = 0.0022;
  stickSens = 2.6; // rad/s at full deflection
  touchSens = 0.006;
  invertY = false;
  enabled = false; // gameplay input on (off while menus are open)

  private keys = new Set<string>();
  private mouseDX = 0; private mouseDY = 0;
  private mouseL = false; private mouseR = false;
  private touchStick = { id: -1, ox: 0, oy: 0, x: 0, y: 0 };
  private touchLook = { id: -1, x: 0, y: 0, dx: 0, dy: 0 };
  private touchHeld = new Set<Button>();
  private prevPad: boolean[] = [];
  onDeviceChange: (d: Device) => void = () => {};
  onPauseRequest: () => void = () => {};
  canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.isTouchCapable = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    if (this.isTouchCapable && !matchMedia('(pointer:fine)').matches) this.device = 'touch';
    this.bindKeyboard();
    this.bindMouse();
    this.bindTouch();
    window.addEventListener('gamepadconnected', (e) => this.onPad((e as GamepadEvent).gamepad));
    window.addEventListener('gamepaddisconnected', () => { this.padConnected = !!this.firstPad(); if (!this.padConnected) this.setDevice(this.isTouchCapable ? 'touch' : 'kbm'); });
    // Detect already-plugged USB/Bluetooth gamepads immediately at startup
    const existing = this.firstPad();
    if (existing) this.onPad(existing);
  }

  private onPad(gp: Gamepad) {
    this.padConnected = true;
    const id = gp.id.toLowerCase();
    this.padStyle = /054c|playstation|dualsense|dualshock|wireless controller/.test(id)
      ? 'playstation'
      : /057e|nintendo|pro controller|joy-con|switch/.test(id)
        ? 'nintendo'
        : /xbox|xinput|045e|microsoft/.test(id)
          ? 'xbox'
          : 'generic';
    this.setDevice('gamepad');
  }

  /** Safe dual-rumble haptic pulse for combat impacts, gunshots, explosions, and vehicle crashes. */
  rumble(strong = 0.5, weak = 0.25, ms = 120) {
    if (this.device !== 'gamepad' || !this.padConnected) return;
    try {
      const gp = this.firstPad() as (Gamepad & { vibrationActuator?: { playEffect?: (t: string, opts: Record<string, number>) => Promise<void> } }) | null;
      const va = gp?.vibrationActuator;
      if (va?.playEffect) {
        va.playEffect('dual-rumble', {
          startDelay: 0,
          duration: Math.max(20, Math.min(800, ms)),
          weakMagnitude: Math.max(0, Math.min(1, weak)),
          strongMagnitude: Math.max(0, Math.min(1, strong)),
        })?.catch?.(() => {});
      }
    } catch { /* ignore unsupported browser/device */ }
  }

  setDevice(d: Device) {
    if (this.device === d) return;
    this.device = d;
    this.onDeviceChange(d);
  }

  private firstPad(): Gamepad | null {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) if (p && p.connected) return p;
    return null;
  }

  private bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'SELECT') return;
      this.keys.add(e.code);
      if (!e.repeat && this.enabled) {
        const b = this.keyToButton(e.code);
        if (b) this.pressedQ.add(b);
      }
      if (this.device !== 'kbm' && !this.padConnected) this.setDevice('kbm');
      else if (this.device === 'touch') this.setDevice('kbm');
      if (['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.mouseL = this.mouseR = false; });
  }
  clearPressed() { this.pressedQ.clear(); this.pressed.clear(); this.wheelDelta = 0; }

  private keyToButton(code: string): Button | null {
    switch (code) {
      case 'Space': return 'jump';
      case 'ShiftLeft': case 'ShiftRight': return 'sprint';
      case 'KeyF': return 'enter';
      case 'KeyE': return 'interact';
      case 'KeyV': return 'camera';
      case 'KeyC': return 'cover';
      case 'KeyM': return 'map';
      case 'KeyJ': return 'jobs';
      case 'KeyB': return 'lights';
      case 'KeyZ': return 'toolUp';
      case 'KeyX': return 'toolDown';
      case 'Escape': case 'KeyP': return 'pause';
      case 'KeyH': return 'horn';
      case 'Period': case 'KeyN': return 'radio';
      case 'KeyQ': return 'aim';
      case 'Tab': case 'KeyR': return 'weapon';
      case 'Digit1': return 'slot1';
      case 'Digit2': return 'slot2';
      case 'Digit3': return 'slot3';
      case 'Digit4': return 'slot4';
      case 'Digit5': return 'slot5';
      case 'Digit6': return 'slot6';
      case 'Digit7': return 'slot7';
      case 'Digit8': return 'slot8';
      case 'Digit9': return 'slot9';
    }
    return null;
  }

  private bindMouse() {
    const c = this.canvas;
    c.addEventListener('mousedown', (e) => {
      if (this.device === 'touch' && (e as any).sourceCapabilities?.firesTouchEvents) return;
      if (this.device !== 'kbm') this.setDevice('kbm');
      if (this.enabled && document.pointerLockElement !== c) { this.lock(); }
      if (e.button === 0) { this.mouseL = true; if (this.enabled) this.pressedQ.add('attack'); }
      if (e.button === 2) this.mouseR = true;
      if (e.button === 1) this.pressedQ.add('lookBack');
    });
    window.addEventListener('mouseup', (e) => { if (e.button === 0) this.mouseL = false; if (e.button === 2) this.mouseR = false; });
    window.addEventListener('wheel', (e) => {
      if (this.enabled && Math.abs(e.deltaY) > 4) {
        this.wheelDelta = Math.sign(e.deltaY);
        this.pressedQ.add('weapon');
      }
    }, { passive: true });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === c) { this.mouseDX += e.movementX; this.mouseDY += e.movementY; }
    });
    document.addEventListener('pointerlockchange', () => {
      if (!document.pointerLockElement && this.enabled && this.device === 'kbm') this.onPauseRequest();
    });
    document.addEventListener('pointerlockerror', () => { /* ignore restricted/embedded browser pointer-lock rejections */ });
  }

  lock() {
    if (this.device !== 'kbm') return;
    try { const p = (this.canvas.requestPointerLock as any)?.call(this.canvas, { unadjustedMovement: false }); if (p && p.catch) p.catch(() => {}); } catch { /* ignore */ }
  }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }

  private bindTouch() {
    const zone = document.getElementById('t-stickzone')!;
    const look = document.getElementById('t-lookzone')!;
    const stick = document.getElementById('t-stick')!;
    const knob = document.getElementById('t-knob')!;
    const R = 56;
    const anyTouch = () => { if (this.device !== 'touch') this.setDevice('touch'); };
    zone.addEventListener('touchstart', (e) => {
      anyTouch(); e.preventDefault();
      const t = e.changedTouches[0];
      if (this.touchStick.id !== -1) return;
      this.touchStick = { id: t.identifier, ox: t.clientX, oy: t.clientY, x: t.clientX, y: t.clientY };
      stick.style.left = t.clientX + 'px'; stick.style.top = t.clientY + 'px'; stick.style.bottom = 'auto';
      knob.style.transform = 'translate(0,0)';
    }, { passive: false });
    const moveStick = (e: TouchEvent) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === this.touchStick.id) { this.touchStick.x = t.clientX; this.touchStick.y = t.clientY; }
        if (t.identifier === this.touchLook.id) { this.touchLook.dx += t.clientX - this.touchLook.x; this.touchLook.dy += t.clientY - this.touchLook.y; this.touchLook.x = t.clientX; this.touchLook.y = t.clientY; }
      }
      let dx = this.touchStick.x - this.touchStick.ox, dy = this.touchStick.y - this.touchStick.oy;
      const l = Math.hypot(dx, dy); if (l > R) { dx *= R / l; dy *= R / l; }
      if (this.touchStick.id !== -1) knob.style.transform = `translate(${dx}px,${dy}px)`;
    };
    const endTouch = (e: TouchEvent) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === this.touchStick.id) { this.touchStick.id = -1; knob.style.transform = 'translate(0,0)'; stick.style.left = ''; stick.style.top = ''; stick.style.bottom = ''; }
        if (t.identifier === this.touchLook.id) this.touchLook.id = -1;
      }
    };
    look.addEventListener('touchstart', (e) => {
      anyTouch(); e.preventDefault();
      const t = e.changedTouches[0];
      if (this.touchLook.id === -1) this.touchLook = { id: t.identifier, x: t.clientX, y: t.clientY, dx: 0, dy: 0 };
    }, { passive: false });
    window.addEventListener('touchmove', (e) => { moveStick(e); if (this.enabled) e.preventDefault(); }, { passive: false });
    window.addEventListener('touchend', endTouch);
    window.addEventListener('touchcancel', endTouch);
    // buttons
    document.querySelectorAll<HTMLButtonElement>('#touch button[data-a]').forEach((btn) => {
      const a = btn.dataset.a as Button | 'throttle' | 'brake';
      const down = (e: Event) => {
        e.preventDefault(); e.stopPropagation(); anyTouch();
        btn.classList.add('on');
        if (a === 'throttle' || a === 'brake') { this.touchHeld.add(a as any); return; }
        if (a === 'sprint' || a === 'aim' || a === 'handbrake' || a === 'horn') this.touchHeld.add(a);
        this.pressedQ.add(a as Button);
      };
      const up = (e: Event) => { e.preventDefault(); btn.classList.remove('on'); this.touchHeld.delete(a as any); };
      btn.addEventListener('touchstart', down, { passive: false });
      btn.addEventListener('touchend', up, { passive: false });
      btn.addEventListener('touchcancel', up, { passive: false });
      btn.addEventListener('mousedown', down); btn.addEventListener('mouseup', up); btn.addEventListener('mouseleave', up);
    });
  }

  /** Call once per frame before gameplay reads the state. */
  update(dt: number) {
    this.pressed = this.pressedQ; this.pressedQ = new Set();
    let mx = 0, my = 0, lx = 0, ly = 0, thr = 0, brk = 0;
    const held: Partial<Record<Button, boolean>> = {};
    // keyboard
    const k = this.keys;
    if (k.has('KeyW') || k.has('ArrowUp')) my += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) my -= 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) mx -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) mx += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) thr = 1;
    if (k.has('KeyS') || k.has('ArrowDown')) brk = 1;
    if (k.has('ShiftLeft') || k.has('ShiftRight')) held.sprint = true;
    if (k.has('Space')) { held.jump = true; held.handbrake = true; }
    if (k.has('KeyH')) held.horn = true;
    if (k.has('KeyZ')) held.toolUp = true;
    if (k.has('KeyX')) held.toolDown = true;
    if (k.has('KeyQ')) held.aim = true;
    if (this.mouseR) held.aim = true;
    if (this.mouseL) held.attack = true;
    lx += this.mouseDX * this.mouseSens; ly += this.mouseDY * this.mouseSens;
    this.mouseDX = this.mouseDY = 0;
    // touch
    if (this.touchStick.id !== -1) {
      let dx = (this.touchStick.x - this.touchStick.ox) / 56, dy = -(this.touchStick.y - this.touchStick.oy) / 56;
      const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
      mx += dx; my += dy;
      if (l > 1.35) held.sprint = true; // push to the edge to sprint
    }
    lx += this.touchLook.dx * this.touchSens; ly += this.touchLook.dy * this.touchSens;
    this.touchLook.dx = this.touchLook.dy = 0;
    for (const b of this.touchHeld) { if ((b as string) === 'throttle') thr = 1; else if ((b as string) === 'brake') brk = 1; else held[b] = true; }
    // gamepad
    const gp = this.firstPad();
    if (gp) {
      if (!this.padConnected) this.onPad(gp);
      const ax = gp.axes;
      const [gmx, rawMy] = radialStick(ax[0] || 0, ax[1] || 0, 0.14);
      const gmy = -rawMy;
      const [glx, gly] = radialStick(ax[2] || 0, ax[3] || 0, 0.14);
      const b = gp.buttons.map((x) => x.pressed);
      const v = (i: number) => (gp.buttons[i] ? gp.buttons[i].value : 0);
      const active = Math.abs(gmx) + Math.abs(gmy) + Math.abs(glx) + Math.abs(gly) > 0.2 || b.some((x) => x);
      if (active && this.device !== 'gamepad') this.setDevice('gamepad');
      mx += gmx; my += gmy;
      const curve = (x: number) => Math.sign(x) * x * x;
      lx += curve(glx) * this.stickSens * dt; ly += curve(gly) * this.stickSens * dt * 0.8;
      thr = Math.max(thr, v(7)); brk = Math.max(brk, v(6));
      const map: [number, Button][] = [
        [0, 'sprint'], [2, 'jump'], [3, 'enter'], [1, 'interact'],
        [7, 'attack'], [6, 'aim'], [11, 'camera'], [12, 'lights'],
        [13, 'jobs'], [14, 'cover'], [8, 'map'], [9, 'pause'],
        [10, 'horn'], [15, 'radio'], [5, 'lookBack'], [4, 'weapon'],
      ];
      for (const [i, name] of map) {
        if (b[i]) held[name] = true;
        if (b[i] && !this.prevPad[i]) this.pressed.add(name);
      }
      if (b[0]) held.handbrake = true;
      this.prevPad = b;
    }
    this.moveX = Math.max(-1, Math.min(1, mx)); this.moveY = Math.max(-1, Math.min(1, my));
    this.lookX = lx; this.lookY = this.invertY ? -ly : ly;
    this.throttle = Math.min(1, thr); this.brake = Math.min(1, brk);
    for (const name of BUTTONS) this.held[name] = !!held[name];
    if (!this.enabled) { this.moveX = this.moveY = this.lookX = this.lookY = this.throttle = this.brake = 0; }
  }

  /** True once on the frame the button went down. */
  was(b: Button): boolean { return this.pressed.has(b); }
  consume(b: Button) { this.pressed.delete(b); }

  /** Menu navigation from a gamepad: returns 'up' | 'down' | 'ok' | 'back' edges. */
  private prevNav: Record<string, boolean> = {};
  pollMenuNav(): string | null {
    const gp = this.firstPad(); if (!gp) return null;
    const ay = gp.axes[1] || 0;
    const st: Record<string, boolean> = { up: !!gp.buttons[12]?.pressed || ay < -0.6, down: !!gp.buttons[13]?.pressed || ay > 0.6, ok: !!gp.buttons[0]?.pressed, back: !!gp.buttons[1]?.pressed || !!gp.buttons[9]?.pressed };
    let out: string | null = null;
    for (const k of Object.keys(st)) { if (st[k] && !this.prevNav[k]) out = k; }
    this.prevNav = st;
    return out;
  }

  glyph(b: Button): string {
    if (this.device === 'touch') {
      const t: Partial<Record<Button, string>> = { enter: 'ENTER', interact: 'USE', attack: 'PUNCH', jump: 'JUMP', horn: 'HORN', weapon: 'WPN', cover: 'COVER', jobs: 'JOBS', lights: 'LTS' };
      return t[b] || b.toUpperCase();
    }
    if (this.device === 'gamepad') {
      const ps = this.padStyle === 'playstation';
      const nin = this.padStyle === 'nintendo';
      const g: Partial<Record<Button, string>> = ps
        ? { jump: '□', sprint: '✕', enter: '△', interact: '○', attack: 'R2', aim: 'L2', camera: 'R3', cover: '←', radio: '→', lights: '↑', jobs: '↓', map: 'Share', pause: 'Options', handbrake: '✕', horn: 'L3', weapon: 'L1' }
        : nin
          ? { jump: 'Y', sprint: 'B', enter: 'X', interact: 'A', attack: 'ZR', aim: 'ZL', camera: 'R3', cover: '←', radio: '→', lights: '↑', jobs: '↓', map: '−', pause: '+', handbrake: 'B', horn: 'L3', weapon: 'L' }
          : { jump: 'X', sprint: 'A', enter: 'Y', interact: 'B', attack: 'RT', aim: 'LT', camera: 'R3', cover: '←', radio: '→', lights: '↑', jobs: '↓', map: 'View', pause: 'Menu', handbrake: 'A', horn: 'L3', weapon: 'LB' };
      return g[b] || b;
    }
    const kb: Partial<Record<Button, string>> = { jump: 'Space', sprint: 'Shift', enter: 'F', interact: 'E', attack: 'Left click', aim: 'Right click', camera: 'V', cover: 'C', lights: 'B', jobs: 'J', radio: 'N', map: 'M', pause: 'Esc', handbrake: 'Space', horn: 'H', weapon: 'Tab / R' };
    return kb[b] || b;
  }
}
