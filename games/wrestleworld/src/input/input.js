// Keyboard + Gamepad API (Xbox / PlayStation, hot-plug, multiple pads) + touch. Remappable.
export const ACTIONS = ['up', 'down', 'left', 'right', 'weak', 'med', 'strong', 'run', 'pin', 'use', 'taunt', 'pause'];
export const ACTION_NAMES = { up: 'Up', down: 'Down', left: 'Left', right: 'Right', weak: 'Weak (A)', med: 'Medium (B)', strong: 'Strong (C)', run: 'Run / Whip', pin: 'Pin', use: 'Use · Climb · Tag · Weapon', taunt: 'Taunt · Pull tacks', pause: 'Pause' };
export const DEFAULT_KB = [
  { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], weak: ['KeyJ'], med: ['KeyK'], strong: ['KeyL'], run: ['KeyI'], pin: ['KeyU'], use: ['KeyO'], taunt: ['KeyP'], pause: ['Escape'] },
  { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], weak: ['Numpad4', 'Comma'], med: ['Numpad5', 'Period'], strong: ['Numpad6', 'Slash'], run: ['Numpad8', 'Quote'], pin: ['Numpad7', 'Semicolon'], use: ['Numpad9', 'BracketLeft'], taunt: ['Numpad0', 'BracketRight'], pause: ['Backspace'] },
];
export const DEFAULT_PAD = { up: 12, down: 13, left: 14, right: 15, weak: 2, med: 0, strong: 1, run: 3, pin: 5, use: 4, taunt: 7, pause: 9 };
export const PAD_GLYPH = { xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS', 'D↑', 'D↓', 'D←', 'D→', 'Xbox'], ps: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3', 'D↑', 'D↓', 'D←', 'D→', 'PS'] };
export const cfg = { kb: JSON.parse(JSON.stringify(DEFAULT_KB)), pad: [Object.assign({}, DEFAULT_PAD), Object.assign({}, DEFAULT_PAD)], deadzone: 0.35 };
const keys = new Set(); let capture = null; const touch = { dx: 0, dy: 0, btn: {} };
let simulatedPads = null; // for tests: array of fake Gamepad objects
export const pads = { list: [], assign: [null, null] }; // assign[player] = gamepad index
export const menuEvents = [];
function emitMenu(a, src) { menuEvents.push({ a, src }); }
window.addEventListener('keydown', e => {
  if (capture) { e.preventDefault(); const c = capture; capture = null; c({ type: 'key', code: e.code }); return; }
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) { if (e.code === 'Escape') e.target.blur(); return; }
  if (!keys.has(e.code)) {
    const m = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Enter: 'ok', Space: 'ok', KeyJ: 'ok', Escape: 'back', Backspace: 'back', KeyK: 'back', Tab: null };
    if (m[e.code]) emitMenu(m[e.code], 'kb');
  }
  keys.add(e.code); if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
});
window.addEventListener('keyup', e => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());
export function padType(gp) { const id = (gp && gp.id || '').toLowerCase(); return /054c|playstation|dualsense|dualshock|wireless controller/.test(id) ? 'ps' : 'xbox'; }
function refreshPads() {
  const raw = simulatedPads || (navigator.getGamepads ? Array.from(navigator.getGamepads()) : []);
  pads.list = raw.filter(Boolean);
  const idx = pads.list.map(p => p.index);
  for (let i = 0; i < 2; i++) if (pads.assign[i] !== null && !idx.includes(pads.assign[i])) pads.assign[i] = null;
  for (const gi of idx) if (!pads.assign.includes(gi)) { const free = pads.assign.indexOf(null); if (free >= 0) pads.assign[free] = gi; }
}
window.addEventListener('gamepadconnected', e => { refreshPads(); onPadChange && onPadChange('connected', e.gamepad); });
window.addEventListener('gamepaddisconnected', e => { refreshPads(); onPadChange && onPadChange('disconnected', e.gamepad); });
let onPadChange = null; export function setPadListener(f) { onPadChange = f; }
export function setSimulatedPads(arr) { simulatedPads = arr; refreshPads(); }
function getPad(i) { return pads.list.find(p => p.index === i) || null; }
const prevPadBtn = new Map(); const prevMenuAxis = new Map();
const players = [0, 1].map(() => ({ held: {}, pressed: {}, prevHeld: {}, dx: 0, dy: 0, lastPress: {} }));
export let kb2Active = false; export function setKb2(v) { kb2Active = v; }
let clock = 0;
export function poll(dt = 1 / 60) {
  clock += dt; refreshPads();
  // menu navigation from any pad
  for (const gp of pads.list) {
    const prev = prevPadBtn.get(gp.index) || []; const cur = gp.buttons.map(b => b && (b.pressed || b.value > 0.5));
    const edge = k => cur[k] && !prev[k];
    if (edge(12)) emitMenu('up', 'pad'); if (edge(13)) emitMenu('down', 'pad'); if (edge(14)) emitMenu('left', 'pad'); if (edge(15)) emitMenu('right', 'pad');
    if (edge(0)) emitMenu('ok', 'pad'); if (edge(1)) emitMenu('back', 'pad'); if (edge(9)) emitMenu('start', 'pad'); if (edge(4)) emitMenu('prevTab', 'pad'); if (edge(5)) emitMenu('nextTab', 'pad');
    if (capture) { const k = cur.findIndex((v, i) => v && !prev[i]); if (k >= 0) { const c = capture; capture = null; c({ type: 'pad', button: k }); } }
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0, pa = prevMenuAxis.get(gp.index) || { x: 0, y: 0, t: 0 };
    const dirx = Math.abs(ax) > 0.6 ? Math.sign(ax) : 0, diry = Math.abs(ay) > 0.6 ? Math.sign(ay) : 0;
    if ((dirx !== pa.x || diry !== pa.y) || (clock - pa.t > 0.35 && (dirx || diry))) { if (diry < 0) emitMenu('up', 'pad'); else if (diry > 0) emitMenu('down', 'pad'); else if (dirx < 0) emitMenu('left', 'pad'); else if (dirx > 0) emitMenu('right', 'pad'); prevMenuAxis.set(gp.index, { x: dirx, y: diry, t: clock }); }
    prevPadBtn.set(gp.index, cur);
  }
  for (let p = 0; p < 2; p++) {
    const st = players[p]; const held = {};
    const km = cfg.kb[p]; for (const a of ACTIONS) held[a] = (km[a] || []).some(c => keys.has(c));
    if (p === 0 && !kb2Active) { const k2 = cfg.kb[1]; for (const a of ['up', 'down', 'left', 'right']) held[a] = held[a] || (k2[a] || []).some(c => keys.has(c)); }
    let ax = 0, ay = 0; const gp = pads.assign[p] !== null ? getPad(pads.assign[p]) : null;
    if (gp) { const pm = cfg.pad[p]; for (const a of ACTIONS) { const b = gp.buttons[pm[a]]; if (b && (b.pressed || b.value > 0.5)) held[a] = true; }
      const x = gp.axes[0] || 0, y = gp.axes[1] || 0; if (Math.hypot(x, y) > cfg.deadzone) { ax = x; ay = y; } }
    if (p === 0) { for (const a in touch.btn) if (touch.btn[a]) held[a] = true; if (touch.dx || touch.dy) { ax = touch.dx; ay = touch.dy; } }
    let dx = (held.right ? 1 : 0) - (held.left ? 1 : 0), dy = (held.down ? 1 : 0) - (held.up ? 1 : 0);
    if (ax || ay) { dx = Math.abs(ax) > 0.38 ? Math.sign(ax) : 0; dy = Math.abs(ay) > 0.38 ? Math.sign(ay) : 0; }
    st.dx = dx; st.dy = dy;
    for (const a of ACTIONS) { const was = st.prevHeld[a]; st.pressed[a] = st.pressed[a] || (held[a] && !was); if (held[a] && !was) st.lastPress[a] = clock; }
    st.held = held; st.prevHeld = held;
  }
}
export function player(p) { return players[p]; }
export function consume(p) { const st = players[p]; const out = { dx: st.dx, dy: st.dy, held: Object.assign({}, st.held), pressed: Object.assign({}, st.pressed) }; st.pressed = {}; return out; }
export function clearPressed() { for (const st of players) st.pressed = {}; }
export function drainMenu() { return menuEvents.splice(0); }
export function captureNext(cb) { capture = cb; }
export function cancelCapture() { capture = null; }
export function setTouch(dx, dy) { touch.dx = dx; touch.dy = dy; }
export function setTouchBtn(a, v) { touch.btn[a] = v; }
export function keyName(code) { return (code || '').replace(/^Key/, '').replace(/^Digit/, '').replace(/^Arrow/, '').replace('Numpad', 'Num '); }
export function saveCfg() { try { localStorage.setItem('ww27.controls', JSON.stringify(cfg)); } catch (e) {} }
export function loadCfg() { try { const c = JSON.parse(localStorage.getItem('ww27.controls') || 'null'); if (c && c.kb && c.pad) { cfg.kb = c.kb; cfg.pad = c.pad; cfg.deadzone = c.deadzone || 0.35; } } catch (e) {} }
export function resetCfg() { cfg.kb = JSON.parse(JSON.stringify(DEFAULT_KB)); cfg.pad = [Object.assign({}, DEFAULT_PAD), Object.assign({}, DEFAULT_PAD)]; saveCfg(); }
