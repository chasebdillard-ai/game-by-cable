import * as SAVE from '../data/save.js';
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
window.addEventListener('keydown', e => { setSource('kb');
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
/** 'ps' for Sony pads (DualShock 4 / DualSense / PS5 Edge — vendor 054c, or their names on iOS / Android / Firefox), otherwise 'xbox'
 *  (Xbox One / Series, and generic pads, which use the Xbox layout in the standard mapping) */
export function padType(gp) { const id = (gp && gp.id || '').toLowerCase(); return /054c|playstation|dualsense|dualshock|ps4|ps5|^wireless controller|sony/.test(id) ? 'ps' : 'xbox'; }
/** the controller in use right now ('touch' | 'pad' | 'kb' | 'mouse'): drives button glyphs, the touch overlay (hidden while a pad is
 *  being used, back on the next touch) and footers. body classes inp-<src> + pad-xbox / pad-ps. */
export const source = { now: 'kb', padType: 'xbox', padIndex: null };
const srcListeners = new Set(); export function onSource(f) { srcListeners.add(f); return () => srcListeners.delete(f); }
export function setSource(s, gp) { const pt = gp ? padType(gp) : source.padType; if (gp) source.padIndex = gp.index; if (s === source.now && pt === source.padType) return; source.now = s; source.padType = pt;
  if (typeof document !== 'undefined' && document.body) { const c = document.body.classList; for (const k of ['touch', 'pad', 'kb', 'mouse']) c.toggle('inp-' + k, k === s); c.toggle('pad-ps', pt === 'ps'); c.toggle('pad-xbox', pt !== 'ps'); }
  for (const f of srcListeners) try { f(s); } catch (e) { } }
if (typeof window !== 'undefined') { window.addEventListener('pointerdown', e => setSource(e.pointerType === 'touch' || e.pointerType === 'pen' ? 'touch' : 'mouse'), true);
  window.addEventListener('touchstart', () => setSource('touch'), { capture: true, passive: true });
  if (typeof document !== 'undefined') { const init = () => setSource(matchMedia && matchMedia('(pointer: coarse)').matches ? 'touch' : 'kb'); if (document.body) init(); else document.addEventListener('DOMContentLoaded', init); } }
/** which player touch drives: P1, unless P1 has a pad and P2 is a human without one (pad + touch local play) */
export function touchPlayer() { return pads.assign[0] !== null && kb2Active && pads.assign[1] === null ? 1 : 0; }
/** button label for an action on the controller in use: touch = the on-screen button's label, pad = ABXY or ✕○□△ (auto-detected), keyboard = key */
export const TOUCH_LABEL = { weak: 'A', med: 'B', strong: 'C', run: 'RUN', pin: 'PIN', use: 'USE', taunt: 'TAUNT', pause: '❚❚', ok: 'TAP', back: '◀ BACK' };
export function glyph(a, p = 0, src = source.now) {
  if (src === 'touch') return TOUCH_LABEL[a] || a.toUpperCase();
  if (src === 'pad') { const gp = pads.assign[p] !== null ? getPad(pads.assign[p]) : pads.list[0]; const t = gp ? padType(gp) : source.padType; const G = PAD_GLYPH[t];
    if (a === 'ok') return G[0]; if (a === 'back') return G[1]; if (a === 'start') return G[9]; if (a === 'tabs') return G[4] + '/' + G[5]; const b = cfg.pad[p] && cfg.pad[p][a]; return b !== undefined ? (G[b] ?? 'B' + b) : a.toUpperCase(); }
  if (a === 'ok') return 'Enter'; if (a === 'back') return 'Esc'; if (a === 'start') return 'Enter'; if (a === 'tabs') return 'Q/E';
  const k = cfg.kb[p] && cfg.kb[p][a]; return k && k.length ? keyName(k[0]) : a.toUpperCase(); }
/** swap the action words in an on-screen hint ("USE: CLIMB", "TAP USE / RUN") for the buttons of the controller in use */
export function glyphText(s, p = 0) { if (!s || source.now === 'touch') return s; return String(s).replace(/\b(USE|RUN|PIN|TAUNT)\b/g, w => glyph(w.toLowerCase(), p)).replace(/\bTAP\b/g, source.now === 'pad' ? 'PRESS' : 'PRESS'); }
/** controller rumble (Gamepad API dual-rumble where the browser has it: Chrome/Edge on PC + Android; not iOS Safari / Firefox) */
export const feel = { rumble: true };
export function rumble(strong = 0.5, ms = 120, who = [0, 1]) { if (!feel.rumble) return; for (const p of who) { const gi = pads.assign[p]; if (gi === null || gi === undefined) continue; const gp = simulatedPads ? getPad(gi) : (navigator.getGamepads ? navigator.getGamepads()[gi] : null); if (!gp) continue;
  try { const va = gp.vibrationActuator; if (va && va.playEffect) { va.playEffect(va.type === 'vibration' ? 'vibration' : 'dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, strong * 0.7 + 0.15) }).catch(() => { }); continue; }
    const ha = gp.hapticActuators && gp.hapticActuators[0]; if (ha && ha.pulse) ha.pulse(Math.min(1, strong), ms); } catch (e) { } } }
/** standard-mapping view of a pad: 17 button states + left stick. Non-standard mappings (some Firefox / old Android pads) get their d-pad
 *  from the hat axis (axis 9) or axes 6/7 so menus still work */
function padState(gp) { const cur = gp.buttons.map(b => !!b && (b.pressed || b.value > 0.5)); while (cur.length < 17) cur.push(false);
  if (gp.mapping !== 'standard') { const A = gp.axes || [];
    if (A.length > 9 && A[9] >= -1.01 && A[9] <= 1.01) { const v = Math.round((A[9] + 1) / (2 / 7)) % 8; // hat switch: -1 = up … clockwise; centred reads > 1
      if ([0, 1, 7].includes(v)) cur[12] = true; if ([3, 4, 5].includes(v)) cur[13] = true; if ([5, 6, 7].includes(v)) cur[14] = true; if ([1, 2, 3].includes(v)) cur[15] = true; }
    else if (A.length >= 8) { if (A[7] < -0.5) cur[12] = true; if (A[7] > 0.5) cur[13] = true; if (A[6] < -0.5) cur[14] = true; if (A[6] > 0.5) cur[15] = true; } }
  return cur; }
/** radial deadzone, rescaled so the stick is smooth past the deadzone */
function stick(x, y) { const L = Math.hypot(x, y), dz = cfg.deadzone; if (L <= dz) return [0, 0]; const k = Math.min(1, (L - dz) / (1 - dz)) / L; return [x * k, y * k]; }
function refreshPads() {
  const raw = simulatedPads || (navigator.getGamepads ? Array.from(navigator.getGamepads()) : []);
  pads.list = raw.filter(Boolean);
  const idx = pads.list.map(p => p.index);
  for (let i = 0; i < 2; i++) if (pads.assign[i] !== null && !idx.includes(pads.assign[i])) pads.assign[i] = null;
  for (const gi of idx) if (!pads.assign.includes(gi)) { const free = pads.assign.indexOf(null); if (free >= 0) pads.assign[free] = gi; }
}
window.addEventListener('gamepadconnected', e => { refreshPads(); startSampler(); onPadChange && onPadChange('connected', e.gamepad); });
window.addEventListener('gamepaddisconnected', e => { refreshPads(); onPadChange && onPadChange('disconnected', e.gamepad); });
let onPadChange = null; export function setPadListener(f) { onPadChange = f; }
export function setSimulatedPads(arr) { simulatedPads = arr; refreshPads(); if (arr && arr.length) startSampler(); }
function getPad(i) { return pads.list.find(p => p.index === i) || null; }
const prevPadBtn = new Map(); const prevMenuAxis = new Map();
// Quick taps on slow frames (owner 2027-01-02, TV/Xbox browser at 1080p): pads used to be read only once per animation frame, so a tap that went
// down and up inside one long frame (100–600 ms while the HD attract match renders behind a menu) was lost — d-pad steps and A presses vanished.
// Menus also waited for the next frame to react, so the d-pad lagged (and the player overshot) whenever the canvas was slow. A light sampler now
// reads the pads every 8 ms while one is connected: it turns button edges into menu events straight away (main.js handles them between frames
// on menu screens) and latches each button that went down; poll() counts a latched button as down for that frame, so every in-match tap
// registers exactly once however long the frame was.
const padLatch = new Map(), padSample = new Map(); let samplerT = 0;
function samplePads() { refreshPads(); const raw = simulatedPads || (navigator.getGamepads ? Array.from(navigator.getGamepads()) : []); let any = false;
  for (const gp of raw) { if (!gp) continue; any = true; const cur = padState(gp), prev = padSample.get(gp.index) || [];
    for (let k = 0; k < cur.length; k++) if (cur[k] && !prev[k]) { let L = padLatch.get(gp.index); if (!L) padLatch.set(gp.index, L = new Set()); L.add(k); }
    padSample.set(gp.index, cur); if (pads.list.some(p => p.index === gp.index)) padMenu(gp, cur); }
  if (!any && samplerT) { clearInterval(samplerT); samplerT = 0; padLatch.clear(); padSample.clear(); } }
function startSampler() { if (!samplerT) samplerT = setInterval(samplePads, 8); }
/** this frame's button state: live buttons + taps latched since the last frame */
function frameState(gp) { const cur = padState(gp); const L = padLatch.get(gp.index); if (L) for (const k of L) cur[k] = true; return cur; }
/** menu events from one pad's live buttons (edges against the last reading, whoever read it: the 8 ms sampler or the frame's poll) */
const nowS = () => performance.now() / 1000;
function padMenu(gp, cur) { const prev = prevPadBtn.get(gp.index) || [];
    const edge = k => cur[k] && !prev[k]; if (cur.some((v, i) => v && !prev[i]) || Math.hypot(gp.axes[0] || 0, gp.axes[1] || 0) > 0.5) setSource('pad', gp);
    if (edge(12)) emitMenu('up', 'pad'); if (edge(13)) emitMenu('down', 'pad'); if (edge(14)) emitMenu('left', 'pad'); if (edge(15)) emitMenu('right', 'pad');
    if (edge(0)) emitMenu('ok', 'pad'); if (edge(1)) emitMenu('back', 'pad'); if (edge(9)) emitMenu('start', 'pad'); if (edge(4)) emitMenu('prevTab', 'pad'); if (edge(5)) emitMenu('nextTab', 'pad'); if (edge(2)) emitMenu('x', 'pad'); if (edge(3)) emitMenu('y', 'pad'); if (edge(8)) emitMenu('select', 'pad');
    if (capture) { const k = cur.findIndex((v, i) => v && !prev[i]); if (k >= 0) { const c = capture; capture = null; c({ type: 'pad', button: k }); } }
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0, pa = prevMenuAxis.get(gp.index) || { x: 0, y: 0, t: 0 };
    const dirx = Math.abs(ax) > 0.6 ? Math.sign(ax) : 0, diry = Math.abs(ay) > 0.6 ? Math.sign(ay) : 0;
    if ((dirx !== pa.x || diry !== pa.y) || (nowS() - pa.t > 0.35 && (dirx || diry))) { if (diry < 0) emitMenu('up', 'pad'); else if (diry > 0) emitMenu('down', 'pad'); else if (dirx < 0) emitMenu('left', 'pad'); else if (dirx > 0) emitMenu('right', 'pad'); prevMenuAxis.set(gp.index, { x: dirx, y: diry, t: nowS() }); }
    prevPadBtn.set(gp.index, cur);
}
const players = [0, 1].map(() => ({ held: {}, pressed: {}, prevHeld: {}, dx: 0, dy: 0, lastPress: {} }));
export let kb2Active = false; export function setKb2(v) { kb2Active = v; }
let clock = 0;
export function poll(dt = 1 / 60) {
  clock += dt; refreshPads(); if (pads.list.length) startSampler(); // (pads already connected at page load never fire gamepadconnected in some browsers)
  const fs = new Map(); for (const gp of pads.list) fs.set(gp.index, frameState(gp)); padLatch.clear();
  // menu navigation from any pad (the sampler usually got there first; an edge is only emitted once)
  for (const gp of pads.list) padMenu(gp, padState(gp));
  for (let p = 0; p < 2; p++) {
    const st = players[p]; const held = {};
    const km = cfg.kb[p]; for (const a of ACTIONS) held[a] = (km[a] || []).some(c => keys.has(c));
    if (p === 0 && !kb2Active) { const k2 = cfg.kb[1]; for (const a of ['up', 'down', 'left', 'right']) held[a] = held[a] || (k2[a] || []).some(c => keys.has(c)); }
    let ax = 0, ay = 0; const gp = pads.assign[p] !== null ? getPad(pads.assign[p]) : null;
    if (gp) { const pm = cfg.pad[p]; const cur = fs.get(gp.index) || padState(gp); for (const a of ACTIONS) { if (cur[pm[a]]) held[a] = true; }
      const [x, y] = stick(gp.axes[0] || 0, gp.axes[1] || 0); if (x || y) { ax = x; ay = y; } }
    if (p === touchPlayer()) { for (const a in touch.btn) if (touch.btn[a]) held[a] = true; if (touch.dx || touch.dy) { ax = touch.dx; ay = touch.dy; } }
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
export function touchHeld() { return Object.assign({}, touch.btn); }
export function setTouch(dx, dy) { touch.dx = dx; touch.dy = dy; }
export function setTouchBtn(a, v) { touch.btn[a] = v; }
export function keyName(code) { return (code || '').replace(/^Key/, '').replace(/^Digit/, '').replace(/^Arrow/, '').replace('Numpad', 'Num '); }
export function saveCfg() { SAVE.set('controls', Object.assign(JSON.parse(JSON.stringify(cfg)), { feel: Object.assign({}, feel) })); }
export function loadCfg() { try { const c = SAVE.get('controls', null); if (c && c.kb && c.pad) { cfg.kb = c.kb; cfg.pad = c.pad; cfg.deadzone = c.deadzone || 0.35; } if (c && c.feel) Object.assign(feel, c.feel); } catch (e) {} }
export function resetCfg() { cfg.kb = JSON.parse(JSON.stringify(DEFAULT_KB)); cfg.pad = [Object.assign({}, DEFAULT_PAD), Object.assign({}, DEFAULT_PAD)]; saveCfg(); }
