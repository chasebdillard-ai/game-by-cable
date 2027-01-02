// Sound for WrestleWorld 2027. Two layers that work together:
//  1. a small bank of real recordings (src/audio/sfx/*.mp3 — CC0 field/foley recordings, credits in games/wrestleworld/ASSETS.md):
//     ring bumps, strikes, chops, steel, cage, tables, the ring bell, pyro and a live crowd (three beds that cross-fade with heat + reactions);
//  2. live WebAudio synthesis (original): board boom / spring rattle under the ring bumps, rope creaks, footsteps, ref counts, chiptune themes —
//     and a full synthesized fallback for every sound, so a device that can't fetch or decode the files still plays everything.
// iPhone / iPad: the AudioContext is created and resumed on the first real tap (touchend / click / key — iOS ignores touchstart and
// pointerdown), a silent buffer is played in that same gesture, and it is resumed again after a call / Siri / app switch.
// Mix for phone speakers: high-pass under what a phone can play, a little low-mid "thump" + presence lift, then a compressor and a
// limiter so big spots are loud without clipping. Desktop / TV keep the full low end.
import { seeded, hashStr } from '../engine/util.js';
import { TRACKS } from './music/tracks.js';
let ctx = null, master, sfxBus, musBus, crowdBus, noiseBuf, crowdSrc, crowdFilt, crowdGain;
export const settings = { sfx: 0.8, music: 0.55, crowd: 0.6, muted: false };
const HAS_WIN = typeof window !== 'undefined';
// ---------- real recordings ----------
// name -> variants (files in ./sfx/). Every file is mono MP3 (plays on Safari, Chrome, Firefox, Android and TV browsers).
const BANK = {
  ring: ['ring1', 'ring2', 'ring3', 'ring4', 'ring5', 'ring6'], floor: ['floor1', 'floor2', 'floor3'],
  punch: ['punch1', 'punch2', 'punch3', 'punch4'], chop: ['chop1', 'chop2'],
  steel: ['steel1'], post: ['post1'], chair: ['chair1'], cage: ['cage1', 'cage2'], barricade: ['barricade1'], table: ['table1', 'table2'],
  bell: ['bell'], pyroL: ['pyro_launch'], pyroB: ['pyro_boom'],
  buckle: ['buckle1', 'buckle2', 'buckle3'], springs: ['springs1', 'springs2'], squeak: ['squeak1', 'squeak2', 'squeak3', 'squeak4'], // #8 ring-impact model (CC0)
  cheer: ['cheer'], pop: ['pop'], boo: ['boo'], gasp: ['gasp'], nearfall: ['nearfall'],
  bed_low: ['bed_low'], bed_mid: ['bed_mid'], bed_hot: ['bed_hot'],
};
// load order: what a match needs first (impacts, bell, crowd beds), the rest after
const LOAD_ORDER = ['bell', 'ring', 'punch', 'bed_low', 'bed_mid', 'chop', 'floor', 'springs', 'squeak', 'buckle', 'pop', 'cheer', 'boo', 'bed_hot', 'gasp', 'nearfall', 'steel', 'post', 'chair', 'table', 'cage', 'barricade', 'pyroL', 'pyroB'];
const buf = {}; let loading = false; const lastPick = {};
function sfxURL(f) { try { return new URL('./sfx/' + f + '.mp3', import.meta.url).href; } catch (e) { return 'audio/sfx/' + f + '.mp3'; } }
function decode(ab) { return new Promise((res, rej) => { try { const p = ctx.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); } catch (e) { rej(e); } }); } // callback form for old Safari / TV browsers
async function loadBank() {
  if (loading || !ctx || typeof fetch === 'undefined') return; loading = true;
  for (const k of LOAD_ORDER) for (const f of BANK[k]) { if (buf[f]) continue;
    try { const r = await fetch(sfxURL(f)); if (!r.ok) continue; buf[f] = await decode(await r.arrayBuffer()); } catch (e) { /* synthesized fallback stays in use */ } }
}
const has = k => BANK[k] && BANK[k].some(f => buf[f]);
let voices = 0; const MAX_VOICES = 28;
/** play one variant of a recorded sound. o: { vol, rate, at (delay s), bus, lp (lowpass Hz), pan } — returns false if not loaded */
function samp(k, o = {}) {
  const list = (BANK[k] || []).filter(f => buf[f]); if (!list.length) return false;
  if (voices >= MAX_VOICES && !o.must) return true;
  let f = list[Math.floor(Math.random() * list.length)]; if (list.length > 1 && f === lastPick[k]) f = list[(list.indexOf(f) + 1) % list.length]; lastPick[k] = f;
  if (o.pick !== undefined) f = list[Math.max(0, Math.min(list.length - 1, o.pick))];
  const t = ctx.currentTime + (o.at || 0); const s = ctx.createBufferSource(); s.buffer = buf[f]; s.playbackRate.value = (o.rate || 1) * (o.noPV ? 1 : PV);
  const g = ctx.createGain(); g.gain.value = o.vol === undefined ? 1 : o.vol; let node = s;
  if (o.lp) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = o.lp; fl.Q.value = 0.5; node.connect(fl); node = fl; }
  node.connect(g); g.connect(o.bus || sfxBus); voices++; s.onended = () => { voices--; try { g.disconnect(); } catch (e) {} };
  s.start(t, o.off || 0); return true;
}
// ---------- context, unlock, mix ----------
const smallSpeaker = () => HAS_WIN && !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches) && Math.min(screen.width || 0, screen.height || 0) < 1000;
let wasRunning = false;
export function initAudio() {
  if (ctx) { resume(); return; }
  const AC = HAS_WIN && (window.AudioContext || window.webkitAudioContext); if (!AC) return;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} // iOS 17+: play like a video (not silenced by the ring/silent switch)
  try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = new AC(); }
  master = ctx.createGain(); master.connect(ctx.destination);
  sfxBus = ctx.createGain(); musBus = ctx.createGain(); crowdBus = ctx.createGain();
  // mix chain: buses -> high-pass -> low-mid thump -> presence -> compressor -> limiter -> master
  const phone = smallSpeaker();
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = phone ? 105 : 28; hp.Q.value = 0.6;
  const thump = ctx.createBiquadFilter(); thump.type = 'peaking'; thump.frequency.value = phone ? 210 : 120; thump.Q.value = 0.9; thump.gain.value = phone ? 3.5 : 1;
  const pres = ctx.createBiquadFilter(); pres.type = 'peaking'; pres.frequency.value = 2600; pres.Q.value = 0.7; pres.gain.value = phone ? 2.5 : 0;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.knee.value = 12; comp.ratio.value = 3.5; comp.attack.value = 0.004; comp.release.value = 0.22;
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -2.5; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.09;
  sfxBus.connect(hp); musBus.connect(hp); crowdBus.connect(hp); hp.connect(thump); thump.connect(pres); pres.connect(comp); comp.connect(lim); lim.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  applyVolumes(); resume(); loadBank();
}
function resume() {
  if (!ctx) return;
  if (ctx.state !== 'running') { try { const p = ctx.resume(); if (p && p.then) p.then(() => { wasRunning = true; }, () => {}); } catch (e) {} }
  // iOS: a silent one-sample buffer played inside the gesture is what actually opens the audio route
  try { const b = ctx.createBuffer(1, 1, 22050); const s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0); } catch (e) {}
  if (ctx.state === 'running') wasRunning = true;
}
if (HAS_WIN && typeof document !== 'undefined') {
  const gest = () => { initAudio(); if (ctx && ctx.state === 'running') for (const ev of ['touchend', 'click', 'keydown', 'pointerup']) window.removeEventListener(ev, gest, true); };
  for (const ev of ['touchend', 'click', 'keydown', 'pointerup']) window.addEventListener(ev, gest, true);
  // back from a call / Siri / app switch / locked screen: iOS leaves the context 'interrupted' or 'suspended' — resume on return and on the next tap
  const again = () => { if (ctx && ctx.state !== 'running' && wasRunning) { resume(); for (const ev of ['touchend', 'click', 'keydown', 'pointerup']) window.addEventListener(ev, gest, true); } };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) again(); }); window.addEventListener('pageshow', again); window.addEventListener('focus', again);
}
export function applyVolumes() { if (!ctx) return; master.gain.value = settings.muted ? 0 : 1; sfxBus.gain.value = settings.sfx; musBus.gain.value = settings.music * 0.5; crowdBus.gain.value = settings.crowd; }
const now = () => ctx.currentTime;
let PV = 1; // per-sound random pitch variation (±6%) so repeated impacts never sound identical
function noise(t, dur, f, q = 1, type = 'bandpass', vol = 1, bus = sfxBus, f2) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f * PV, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2 * PV, t + dur); fl.Q.value = q;
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(fl); fl.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
function tone(t, dur, f, type = 'sine', vol = 0.5, f2, bus = sfxBus, attack = 0.002) {
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f * PV, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2 * PV, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.05);
}
/** The sound of a real pro-wrestling ring (original synthesis): a thin mat over wooden boards on a steel frame with springs.
 *  w ≈ impact × body weight (0.3 back bump … 2.2 heavyweight off the top). Layers: (1) deep hollow boom — two damped low partials
 *  falling in pitch + lowpassed noise (the boards flexing); (2) a short woody knock (the board edge, bandpassed); (3) springs and
 *  turnbuckle chains — a handful of inharmonic metal partials plus a scatter of clanks that decays over ~0.3 s; (4) the ropes shiver.
 *  `k` scales the whole layer (it sits under the recorded bump when that is loaded). */
function ringBoom(t, w, k = 1) {
  const big = Math.min(1, w / 1.6); w *= k;
  tone(t, 0.42 + w * 0.22, 62 - big * 16, 'sine', 1.05 * w, 34); tone(t, 0.22 + w * 0.08, 118 - big * 20, 'triangle', 0.42 * w, 70);
  noise(t, 0.34 + w * 0.12, 420, 0.9, 'lowpass', 0.95 * w, sfxBus, 95); noise(t, 0.09, 230, 6, 'bandpass', 0.55 * w); noise(t + 0.004, 0.05, 820, 3, 'bandpass', 0.22 * w);
  for (const f of [1460, 2230, 3170, 4480]) tone(t + 0.01, 0.18 + big * 0.3, f * (0.97 + Math.random() * 0.06), 'sine', 0.028 * w, f * 0.985);
  const n = 3 + Math.round(big * 6); for (let i = 0; i < n; i++) { const dt = 0.02 + i * (0.028 + Math.random() * 0.02); noise(t + dt, 0.04, 2800 + Math.random() * 3200, 10, 'bandpass', 0.16 * w * (1 - i / (n + 1))); }
  tone(t + 0.015, 0.3 + big * 0.2, 74, 'triangle', 0.16 * w, 58);
}
/** springs + turnbuckle chains after a bump (the rattle you hear in a real ring), original synthesis */
function springs(t, w) { if (w > 0.35) samp('springs', { vol: Math.min(0.75, 0.18 + 0.28 * w), rate: 1.15 - Math.min(0.3, w * 0.12), at: 0.012 }); // #8: the recorded spring/chain rattle under every ring bump
  const n = 2 + Math.round(Math.min(1, w) * 4); for (let i = 0; i < n; i++) noise(t + 0.03 + i * (0.03 + Math.random() * 0.025), 0.05, 2600 + Math.random() * 3400, 11, 'bandpass', 0.11 * w * (1 - i / (n + 1))); }
/** rope creak: a short friction squeak (bowed, slightly detuned partials) + the low thrum of the rope swinging back */
function creak(t, v, base = 380) { const f = base * (0.9 + Math.random() * 0.2);
  tone(t + 0.02, 0.22, f, 'sawtooth', 0.035 * v, f * 1.35, sfxBus, 0.03); tone(t + 0.025, 0.2, f * 1.51, 'sawtooth', 0.02 * v, f * 1.9, sfxBus, 0.03);
  noise(t + 0.02, 0.18, f * 3, 7, 'bandpass', 0.07 * v, sfxBus, f * 4); tone(t, 0.45, 58, 'sine', 0.35 * v, 46, sfxBus, 0.01); }
const clamp01 = x => Math.max(0, Math.min(1, x));
/** #8: the rope squeak (recorded rubber / rope friction, CC0) layered on every rope contact; higher + shorter for steel cable */
function squeak(v, rate = 1) { return samp('squeak', { vol: Math.min(0.7, 0.2 + 0.35 * v), rate: rate * (0.92 + Math.random() * 0.16), at: 0.015 }); }
export function sfx(name, v = 1) {
  if (!ctx || settings.muted) return; const t = now(); PV = /^(menu|select|back|bell|bells|special)$/.test(name) ? 1 : 0.94 + Math.random() * 0.12;
  switch (name) {
    // ---- strikes (recorded punches / chest slaps, with a little synthesized body) ----
    case 'hit': if (samp('punch', { vol: 0.85 * v })) { tone(t, 0.1, 120, 'sine', 0.35 * v, 60); break; } noise(t, 0.09, 1800, 1.2, 'bandpass', 0.9 * v); tone(t, 0.12, 140, 'sine', 0.7 * v, 60); break;
    case 'chop': if (samp('chop', { vol: 1.0 * v, rate: 0.92 })) { samp('punch', { vol: 0.25 * v, rate: 0.8 }); break; } noise(t, 0.07, 3500, 2, 'highpass', 1.1 * v); tone(t, 0.05, 900, 'triangle', 0.25 * v, 500); break;
    case 'kick': if (samp('punch', { vol: 0.95 * v, rate: 0.82 })) { samp('chop', { vol: 0.3 * v, rate: 0.75 }); tone(t, 0.14, 100, 'sine', 0.5 * v, 45); break; } noise(t, 0.1, 1100, 1, 'bandpass', 0.9 * v); tone(t, 0.16, 110, 'sine', 0.9 * v, 45); break;
    // ---- bodies on the ring (slam / bigslam are generic "two bodies down" spots) ----
    case 'slam': if (has('ring')) { sfx('canvas', 0.9 * v); return; } if (samp('ring', { vol: 0.75 * v, rate: 0.98 })) { ringBoom(t, 0.8 * v, 0.3); break; } tone(t, 0.45, 90, 'sine', 1.0 * v, 35); noise(t, 0.35, 600, 0.7, 'lowpass', 1.0 * v, sfxBus, 120); noise(t + 0.02, 0.25, 2400, 3, 'bandpass', 0.3 * v); break;
    case 'bigslam': if (has('ring')) { sfx('canvas', 1.6 * v); return; } if (samp('ring', { vol: 1.0 * v, rate: 0.9 })) { ringBoom(t, 1.4 * v, 0.35); springs(t, v); break; } tone(t, 0.7, 80, 'sine', 1.2 * v, 28); noise(t, 0.6, 900, 0.6, 'lowpass', 1.2 * v, sfxBus, 90); noise(t + 0.03, 0.4, 2600, 4, 'bandpass', 0.4 * v); break;
    case 'whoosh': noise(t, 0.25, 600, 1, 'bandpass', 0.3 * v, sfxBus, 2400); break;
    case 'step': noise(t, 0.05, 420, 1, 'lowpass', 0.32 * v); tone(t, 0.05, 110, 'sine', 0.18 * v, 70); noise(t, 0.02, 2400, 3, 'bandpass', 0.05 * v); break; // boot on the floor mats (a little scuff on top)
    case 'rope': squeak(v, 0.95); tone(t, 0.25, 70, 'triangle', 0.5 * v, 50); noise(t, 0.2, 300, 2, 'bandpass', 0.3 * v); creak(t, 0.6 * v); break;
    // ---- the ring bell (recorded boxing-style bell); 'bells' = the timekeeper hammering it at the finish ----
    case 'bell': if (samp('bell', { vol: 0.9 * v, noPV: true })) break; for (const [f, a] of [[880, 0.5], [1325, 0.3], [2120, 0.2], [2960, 0.12]]) tone(t, 1.8, f, 'sine', a * v, null, sfxBus, 0.001); break;
    case 'bells': if (has('bell')) { for (let i = 0; i < 3; i++) samp('bell', { vol: (0.85 - i * 0.08) * v, at: i * 0.27, noPV: true, must: true }); break; } for (let i = 0; i < 3; i++) for (const [f, a] of [[880, 0.4], [1325, 0.25], [2120, 0.15]]) tone(t + i * 0.28, 1.2, f, 'sine', a * v, null, sfxBus, 0.001); break;
    // ---- referee's count: open hand slapping the canvas (a real slap + the boards answering) ----
    case 'count': if (samp('chop', { vol: 0.75 * v, rate: 0.8 })) { samp('ring', { vol: 0.28 * v, rate: 1.25, lp: 1800 }); tone(t, 0.12, 150, 'sine', 0.35 * v, 80); break; } noise(t, 0.08, 900, 1, 'lowpass', 1.0 * v); tone(t, 0.1, 160, 'sine', 0.7 * v, 80); break;
    case 'refslap': sfx('count', v); return;
    // ---- kick-out: shoulder up, bodies scramble on the mat (the crowd pop is added by the match controller by count) ----
    case 'kickout': if (has('ring')) { samp('ring', { vol: 0.35 * v, rate: 1.3, lp: 2200 }); noise(t + 0.02, 0.2, 900, 0.8, 'bandpass', 0.35 * v, sfxBus, 500); break; } noise(t, 0.18, 1200, 0.8, 'bandpass', 0.6 * v); break;
    // ---- weapons / steel ----
    case 'chair': if (samp('steel', { vol: 0.95 * v, rate: 0.92 })) { samp('chair', { vol: 0.45 * v, at: 0.02 }); break; } for (const f of [420, 663, 1011, 1520, 2400]) tone(t, 0.6, f, 'square', 0.07 * v, f * 0.98); noise(t, 0.12, 3000, 1, 'highpass', 0.7 * v); break;
    case 'glass': for (let i = 0; i < 14; i++) tone(t + Math.random() * 0.25, 0.12 + Math.random() * 0.2, 2500 + Math.random() * 5000, 'sine', 0.12 * v); noise(t, 0.4, 5000, 0.7, 'highpass', 0.9 * v, sfxBus, 9000); break;
    case 'table': // wood table giving way: recorded table smash (or the synthesized crack + splinters), the body thud, debris settling
      if (samp('table', { vol: 1.0 * v })) { const tb = PV; samp('ring', { vol: 0.55 * v, rate: 0.85, at: 0.015 }); PV = tb; for (let i = 0; i < 5; i++) noise(t + 0.3 + i * 0.07 + Math.random() * 0.05, 0.05, 1200 + Math.random() * 1800, 6, 'bandpass', 0.18 * v); if (Math.random() < 0.7) samp('gasp', { vol: 0.5, at: 0.18, bus: crowdBus }); break; }
      noise(t, 0.035, 3800, 0.7, 'highpass', 1.3 * v); tone(t, 0.05, 900, 'square', 0.25 * v, 220); // the crack
      sfx('woodcrack', v); PV = 0.94 + Math.random() * 0.12;
      for (let i = 0; i < 3; i++) tone(t + 0.01 + i * 0.018, 0.22, [190, 260, 150][i], 'triangle', 0.35 * v, [120, 170, 95][i]); // hollow woody resonance of the top
      tone(t + 0.02, 0.6, 70, 'sine', 1.2 * v, 30); noise(t + 0.02, 0.5, 900, 0.5, 'lowpass', 1.0 * v); // body + floor thud
      for (let i = 0; i < 9; i++) noise(t + 0.03 + i * 0.028 + Math.random() * 0.02, 0.08 + Math.random() * 0.08, 600 + Math.random() * 2600, 4, 'bandpass', (0.75 - i * 0.06) * v); // splinters
      for (let i = 0; i < 6; i++) noise(t + 0.3 + i * 0.07 + Math.random() * 0.05, 0.05, 1200 + Math.random() * 1800, 6, 'bandpass', 0.25 * v); // bits of wood settling
      break;
    case 'ladder': if (samp('steel', { vol: 0.55 * v, rate: 0.62, lp: 3500 })) { for (const f of [180, 271, 440]) tone(t, 0.4, f, 'square', 0.04 * v, f * 0.97); break; } for (const f of [180, 271, 440, 701]) tone(t, 0.5, f, 'square', 0.08 * v, f * 0.97); noise(t, 0.15, 1500, 1, 'bandpass', 0.6 * v); break;
    case 'cage': if (samp('cage', { vol: 0.95 * v })) break; for (let i = 0; i < 8; i++) tone(t + i * 0.02, 0.4, 600 + Math.random() * 2400, 'square', 0.04 * v); noise(t, 0.4, 2000, 1, 'bandpass', 0.6 * v); break;
    case 'tacks': for (let i = 0; i < 30; i++) tone(t + Math.random() * 0.4, 0.05, 3000 + Math.random() * 4000, 'square', 0.05 * v); break;
    case 'wire': noise(t, 0.3, 2500, 4, 'bandpass', 0.6 * v); tone(t, 0.3, 300, 'sawtooth', 0.15 * v, 200); break;
    // ---- ring surfaces (Phase 3): v scales with move impact and body weight ----
    case 'canvas': { // a body on the ring: recorded wrestling-ring bump (heavier = later, deeper variants, slower playback) over the synthesized boards + springs
      const w = Math.min(2.2, v), k = clamp01((w - 0.3) / 1.7);
      if (samp('ring', { vol: 0.55 + 0.65 * Math.sqrt(k), rate: 1.12 - 0.24 * k, lp: w < 0.7 ? 2600 : 0, pick: Math.floor(Math.random() * 2) + Math.round(k * 4) })) { ringBoom(t, w, 0.35); springs(t, w); if (w > 1.7 && Math.random() < 0.4) samp('gasp', { vol: 0.45, at: 0.12, bus: crowdBus }); break; }
      ringBoom(t, w); break; }
    case 'step_canvas': { const w = Math.min(1.4, v); tone(t, 0.09 + w * 0.04, 96 - w * 14, 'sine', 0.55 * w, 48); noise(t, 0.08, 340, 1.4, 'lowpass', 0.5 * w, sfxBus, 140); noise(t, 0.035, 190, 5, 'bandpass', 0.35 * w); // a boot on the boards
      noise(t, 0.02, 1500, 2, 'bandpass', 0.08 * w); // mat scuff — the part a phone speaker carries
      if (w > 0.45 && Math.random() < 0.45) noise(t + 0.02, 0.05, 3600 + Math.random() * 1800, 9, 'bandpass', 0.06 * w); break; } // and a faint spring tick
    case 'floor': if (samp('floor', { vol: Math.min(1.1, 0.55 + 0.35 * v) })) { tone(t, 0.18, 85, 'sine', 0.4 * v, 45); break; } tone(t, 0.25, 95, 'sine', 0.9 * v, 50); noise(t, 0.18, 700, 0.8, 'lowpass', 0.9 * v, sfxBus, 200); noise(t, 0.08, 1800, 1, 'bandpass', 0.3 * v); break; // padded mat on concrete — dead, short
    case 'rope_padded': squeak(v, 0.9); tone(t, 0.3, 62, 'triangle', 0.55 * v, 44); noise(t, 0.25, 260, 2, 'bandpass', 0.35 * v); noise(t + 0.05, 0.2, 900, 4, 'bandpass', 0.12 * v); creak(t, 0.7 * v, 320); break; // soft creak, thick rubber
    case 'rope_cable': squeak(v, 1.35); tone(t, 0.25, 85, 'triangle', 0.4 * v, 60); for (const f of [1180, 1760, 2650]) tone(t, 0.55, f, 'sine', 0.06 * v, f * 0.985); noise(t, 0.12, 3000, 6, 'bandpass', 0.2 * v); creak(t, 0.4 * v, 520); break; // metallic ring of the steel cable
    case 'rope_taped': squeak(v, 1.0); tone(t, 0.28, 66, 'triangle', 0.55 * v, 46); noise(t, 0.24, 320, 2.5, 'bandpass', 0.33 * v); noise(t + 0.04, 0.12, 1400, 5, 'bandpass', 0.08 * v); creak(t, 0.8 * v, 360); break; // taped bullrope: thick thump with a little tape squeak
    case 'rope_barbwrap': squeak(v, 1.1); tone(t, 0.25, 70, 'triangle', 0.45 * v, 50); noise(t, 0.28, 420, 3, 'bandpass', 0.3 * v, sfxBus, 260); for (const f of [2400, 3300]) tone(t, 0.18, f, 'sine', 0.04 * v, f * 0.97); creak(t, 0.5 * v, 400); break; // rope twang + wire jingle
    case 'rope_barbed': for (const f of [1900, 2700, 3600]) tone(t, 0.35, f, 'sine', 0.06 * v, f * 0.96); noise(t, 0.2, 2600, 5, 'bandpass', 0.3 * v); tone(t, 0.15, 110, 'triangle', 0.25 * v, 80); break; // taut wire snag
    case 'rope_twisted': squeak(v, 0.85); tone(t, 0.25, 70, 'triangle', 0.5 * v, 50); noise(t, 0.28, 420, 3, 'bandpass', 0.35 * v, sfxBus, 260); creak(t, 0.7 * v, 300); break; // fibrous twang
    case 'buckle': if (samp('buckle', { vol: Math.min(1.5, 0.85 + 0.55 * v), rate: 1.02 - Math.min(0.15, v * 0.08) })) { samp('ring', { vol: 0.22 * v, rate: 1.18, lp: 1200, pick: 1 }); samp('springs', { vol: 0.45 * v, rate: 1.05, at: 0.02 }); samp('post', { vol: 0.1 * v, rate: 0.62, lp: 2200, at: 0.01 }); squeak(0.7 * v, 0.9); tone(t, 0.24, 76, 'sine', 0.6 * v, 50); break; } // #8: recorded padded buckle thump + hardware rattle + rope squeak
      if (samp('ring', { vol: 0.5 * v, rate: 1.2, lp: 1400 })) { samp('post', { vol: 0.12 * v, rate: 0.7 }); springs(t, 0.8 * v); creak(t + 0.03, 0.5 * v, 300); break; } tone(t, 0.3, 110, 'sine', 0.8 * v, 60); noise(t, 0.2, 500, 1, 'lowpass', 0.8 * v); tone(t + 0.02, 0.4, 70, 'triangle', 0.3 * v, 50); break; // padded turnbuckle thump + chains + rope shake
    case 'steel': if (samp('post', { vol: 0.9 * v })) { samp('ring', { vol: 0.25 * v, rate: 1.1, lp: 1500 }); break; } for (const f of [520, 1310, 2210, 3400]) tone(t, 0.9, f, 'sine', 0.12 * v, f * 0.99); noise(t, 0.08, 4000, 1, 'highpass', 0.7 * v); break; // exposed steel / ring post clang
    case 'barricade': if (samp('barricade', { vol: 0.9 * v })) { samp('floor', { vol: 0.6 * v }); break; } for (const f of [260, 410, 690]) tone(t, 0.5, f, 'square', 0.07 * v, f * 0.95); tone(t, 0.3, 90, 'sine', 0.8 * v, 45); noise(t, 0.3, 1500, 0.8, 'bandpass', 0.9 * v); break;
    case 'tableset': tone(t, 0.12, 210, 'triangle', 0.4 * v, 140); noise(t, 0.06, 1400, 2, 'bandpass', 0.35 * v); tone(t + 0.07, 0.1, 180, 'triangle', 0.25 * v, 120); break; // legs unfold / body laid on the wood (no break)
    case 'woodcrack': for (let i = 0; i < 7; i++) noise(t + i * 0.022 + Math.random() * 0.01, 0.06, 1500 + Math.random() * 2500, 6, 'bandpass', 0.6 * v); tone(t, 0.08, 300, 'square', 0.15 * v, 120); break; // splinters
    case 'tube': tone(t, 0.05, 180, 'sine', 0.9 * v, 60); noise(t, 0.06, 1200, 1, 'lowpass', 1.0 * v); sfx('glass', v); return; // the pop, then the shatter
    // ---- entrance pyro: launch hiss + the bang (sparks = fountains only) ----
    case 'pyro': if (samp('pyroL', { vol: 0.7 * v })) { samp('pyroB', { vol: 0.9 * v, at: 0.32 }); samp('pop', { vol: 0.5, at: 0.5, bus: crowdBus }); break; } noise(t, 0.6, 2500, 0.6, 'highpass', 0.5 * v, sfxBus, 6000); tone(t + 0.3, 0.6, 70, 'sine', 1.0 * v, 30); noise(t + 0.3, 0.5, 800, 0.6, 'lowpass', 1.0 * v); break;
    case 'sparks': if (samp('pyroL', { vol: 0.55 * v, rate: 1.1 })) break; noise(t, 0.8, 3500, 0.6, 'highpass', 0.4 * v, sfxBus, 7000); break;
    case 'menu': tone(t, 0.06, 880, 'square', 0.12 * v, 1320, sfxBus); break;
    case 'select': tone(t, 0.08, 660, 'square', 0.14 * v); tone(t + 0.07, 0.12, 990, 'square', 0.14 * v); break;
    case 'back': tone(t, 0.1, 500, 'square', 0.12 * v, 300); break;
    case 'special': for (let i = 0; i < 5; i++) tone(t + i * 0.05, 0.12, 520 * Math.pow(1.26, i), 'square', 0.12 * v); break;
    // ---- crowd reactions (recorded crowd; synthesized noise if not loaded) ----
    case 'pop': if (samp('pop', { vol: 0.8 * v, bus: crowdBus })) { swell(0.35 * v, 2.5); break; } noise(t, 1.6, 900, 0.4, 'bandpass', 1.1 * v, crowdBus, 1400); break;
    case 'ooh': if (samp('gasp', { vol: 0.85 * v, bus: crowdBus })) break; noise(t, 1.0, 500, 6, 'bandpass', 0.9 * v, crowdBus, 300); break;
    case 'gasp': sfx('ooh', v); return;
    case 'nearfall': if (samp('nearfall', { vol: 0.75 * v, bus: crowdBus })) { swell(0.3 * v, 2.2); break; } noise(t, 1.4, 500, 2, 'bandpass', 0.8 * v, crowdBus, 1100); break; // the rising "ohhh" on two
    case 'boo': if (samp('boo', { vol: 0.7 * v, bus: crowdBus })) break; noise(t, 1.3, 260, 5, 'bandpass', 0.9 * v, crowdBus, 200); break;
    case 'cheer': if (samp('cheer', { vol: 0.75 * v, bus: crowdBus })) { samp('pop', { vol: 0.4 * v, bus: crowdBus }); swell(0.5 * v, 3.5); break; } noise(t, 2.6, 1200, 0.3, 'bandpass', 1.3 * v, crowdBus, 900); for (let i = 0; i < 10; i++) noise(t + Math.random() * 1.5, 0.3, 2500 + Math.random() * 2000, 8, 'bandpass', 0.3 * v, crowdBus); break;
  }
}
// ---------- crowd: three recorded beds (murmur / reacting / hot) cross-faded by match heat, + short swells after big moments ----
const BED = 0.38; // bed level under the action: the crowd should never cover a bump or a strike
let beds = null, bedHeat = -1, bedT = 0, swellUntil = 0, swellAmt = 0;
function swell(a, dur) { if (!ctx) return; swellAmt = Math.max(swellAmt * (now() < swellUntil ? 1 : 0), a); swellUntil = now() + dur; bedT = 0; }
function startBeds() {
  if (beds || !(buf.bed_low && buf.bed_mid)) return false; beds = {};
  for (const k of ['bed_low', 'bed_mid', 'bed_hot']) { if (!buf[k]) continue; const s = ctx.createBufferSource(); s.buffer = buf[k]; s.loop = true;
    const d = buf[k].duration; s.loopStart = 0.06; s.loopEnd = d - 0.06; // skip MP3 edge padding so the loop has no gap on any browser
    const g = ctx.createGain(); g.gain.value = 0; s.connect(g); g.connect(crowdBus); s.start(now(), Math.random() * (d - 1)); beds[k] = { s, g }; }
  return true;
}
function stopBeds() { if (!beds) return; for (const k in beds) { try { beds[k].g.gain.setTargetAtTime(0, now(), 0.3); beds[k].s.stop(now() + 1.5); } catch (e) {} } beds = null; bedHeat = -1; }
export function crowd(on, heat = 0.3) {
  if (!ctx) return;
  if (!on) { if (crowdSrc) { try { crowdSrc.stop(); } catch (e) {} crowdSrc = null; } stopBeds(); return; }
  if (!beds && startBeds() && crowdSrc) { crowdGain.gain.setTargetAtTime(0, now(), 0.5); const s = crowdSrc; crowdSrc = null; setTimeout(() => { try { s.stop(); } catch (e) {} }, 2500); }
  if (beds) { const t = now(); if (bedHeat >= 0 && Math.abs(heat - bedHeat) < 0.01 && t - bedT < 0.3) return; bedHeat = heat; bedT = t;
    const sw = t < swellUntil ? swellAmt * (swellUntil - t) / 2.5 : 0; const h = clamp01(heat + sw);
    const lo = 0.75 * (1 - h) + 0.2, mid = 0.85 * Math.max(0, 1 - Math.abs(h - 0.5) / 0.5) + 0.12 * h, hot = 1.1 * clamp01((h - 0.42) / 0.5);
    if (beds.bed_low) beds.bed_low.g.gain.setTargetAtTime(lo * BED, t, 0.6); if (beds.bed_mid) beds.bed_mid.g.gain.setTargetAtTime(mid * BED, t, 0.5); if (beds.bed_hot) beds.bed_hot.g.gain.setTargetAtTime(hot * 0.8 * BED, t, sw > 0 ? 0.25 : 0.5);
    else if (beds.bed_mid) beds.bed_mid.g.gain.setTargetAtTime((mid + hot) * BED, t, 0.5);
    if (!beds.bed_hot && buf.bed_hot) { const s = ctx.createBufferSource(); s.buffer = buf.bed_hot; s.loop = true; s.loopStart = 0.06; s.loopEnd = buf.bed_hot.duration - 0.06; const g = ctx.createGain(); g.gain.value = 0; s.connect(g); g.connect(crowdBus); s.start(); beds.bed_hot = { s, g }; }
    return; }
  if (!crowdSrc) { crowdSrc = ctx.createBufferSource(); crowdSrc.buffer = noiseBuf; crowdSrc.loop = true; crowdFilt = ctx.createBiquadFilter(); crowdFilt.type = 'bandpass'; crowdFilt.frequency.value = 700; crowdFilt.Q.value = 0.5; crowdGain = ctx.createGain(); crowdGain.gain.value = 0.05; crowdSrc.connect(crowdFilt); crowdFilt.connect(crowdGain); crowdGain.connect(crowdBus); crowdSrc.start(); }
  crowdGain.gain.setTargetAtTime(0.04 + heat * 0.22, now(), 0.4); crowdFilt.frequency.setTargetAtTime(600 + heat * 700, now(), 0.4);
}
/** debug / tests: which recordings are decoded */
export function audioBank() { return { loaded: Object.keys(buf).filter(k => buf[k]).length, total: Object.values(BANK).flat().length, state: ctx ? ctx.state : 'none', phoneMix: smallSpeaker() }; }
// ---------- chiptune ----------
export const THEMES = ['Neon Rush', 'Iron Will', 'Rising Sun Riot', 'Southern Storm', 'Masked Avenger', 'Graveyard Shift', 'Highflyer', 'Big Man Walk', 'Technician', 'Street Brawl', 'Champion March', 'Wild Card', 'Midnight Express', 'Thunder Road', 'Lucha Fiesta', 'Strong Style', 'Cold Steel', 'Hardcore Heaven', 'Diva Spark', 'Shadow Ninja', 'Monster Truck', 'Golden Era', 'Arcade Hero', 'Final Bell',
  // One More Run legends (original tunes; names are ours, never the wrestlers' real music)
  // Total Nonstop Pack (free DLC): Team 3D's, Rampage Jackson's and the two Abysses' original tunes
  'Get The Tables', 'Rampage Howl', 'Black Hole Dirge', 'Monster Unchained',
  // Passport Pack (paid DLC, later release): original tunes, names are ours
  'Bernard Driver Stomp', 'Enigma Spiral', 'Last Dragon Rising', 'Diamond Bang', 'Kong Quake',
  // Honor the Legacy Pack (free DLC, April 2, 2027): original tunes, names are ours (never the wrestlers' real music)
  'Rafters Crow', 'El Paso Lowrider', 'Sandy Fork Stomp', 'Mr. Wrestling Riot', 'Prototype Protocol', 'Grafton Hero',
  'Hitman Excellence', 'Robe & Wooo', 'Captain Charisma March', 'Beast Breakdown', 'Suicidal Dive', 'Five-Star Groove', 'Straight Edge Walkout', 'Animal Unleashed', 'Union Jack Jam', 'Blue-Chip Strut', 'Beer Money Boogie', 'Cowboy Last Call', 'Medal Stand Fanfare', 'Ninth Wonder Stomp', 'Ceiling Mic Drop', 'Streak Walk', 'Feed Me Riff',
  // entrance music slots (2027-01-02): original recorded themes (audio/music/tracks.js) + MJF's royalty-free 'Dig Deep' slot
  'Cameron Rooftops', 'Gage Riot', 'Allin Uprising', 'Slater Overdrive', 'Riddle Last Call', 'Latimer Heatwave', 'Athena Run', 'Dig Deep'];
// per-theme feel for the legends' tunes (tempo / scale); everything else comes from the seeded generator
const THEME_FEEL = { 'Dig Deep': { tempo: 124, scale: 'minor' }, 'Cameron Rooftops': { tempo: 100, scale: 'phryg' }, 'Get The Tables': { tempo: 140, scale: 'harm' }, 'Rafters Crow': { tempo: 84, scale: 'phryg' }, 'El Paso Lowrider': { tempo: 98, scale: 'harm' }, 'Sandy Fork Stomp': { tempo: 132, scale: 'minor' }, 'Mr. Wrestling Riot': { tempo: 144, scale: 'dorian' }, 'Prototype Protocol': { tempo: 126, scale: 'phryg' }, 'Grafton Hero': { tempo: 138, scale: 'major' }, 'Bernard Driver Stomp': { tempo: 104, scale: 'phryg' }, 'Enigma Spiral': { tempo: 128, scale: 'dorian' }, 'Last Dragon Rising': { tempo: 150, scale: 'harm' }, 'Diamond Bang': { tempo: 120, scale: 'minor' }, 'Kong Quake': { tempo: 96, scale: 'phryg' }, 'Rampage Howl': { tempo: 148, scale: 'phryg' }, 'Black Hole Dirge': { tempo: 84, scale: 'phryg' }, 'Monster Unchained': { tempo: 112, scale: 'harm' }, 'Robe & Wooo': { tempo: 96, scale: 'major' }, 'Streak Walk': { tempo: 168, scale: 'phryg' }, 'Beast Breakdown': { tempo: 150, scale: 'harm' }, 'Hitman Excellence': { tempo: 132, scale: 'dorian' }, 'Medal Stand Fanfare': { tempo: 124, scale: 'major' }, 'Cowboy Last Call': { tempo: 118, scale: 'dorian' }, 'Feed Me Riff': { tempo: 140, scale: 'minor' }, 'Animal Unleashed': { tempo: 112, scale: 'phryg' } };
const SCALES = { minor: [0, 2, 3, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], phryg: [0, 1, 3, 5, 7, 8, 10], harm: [0, 2, 3, 5, 7, 8, 11] };
function makeTheme(name) {
  const r = seeded(hashStr(name)); const sk = Object.keys(SCALES); const scale = SCALES[sk[Math.floor(r() * sk.length)]];
  const tempo = 112 + Math.floor(r() * 60), root = 45 + Math.floor(r() * 8);
  const prog = [0, [3, 4, 5][Math.floor(r() * 3)], [5, 6, 3][Math.floor(r() * 3)], [4, 6, 1][Math.floor(r() * 3)]];
  const lead = []; let deg = 7; for (let i = 0; i < 32; i++) { if (r() < 0.25) { lead.push(null); continue; } deg += Math.floor(r() * 5) - 2; deg = Math.max(2, Math.min(13, deg)); lead.push(deg); }
  const bassPat = [0, null, 0, 0, null, 0, 4, null].map(x => x); const drum = Math.floor(r() * 3);
  const F = THEME_FEEL[name]; return { scale: F && F.scale ? SCALES[F.scale] : scale, tempo: (F && F.tempo) || tempo, root, prog, lead, bassPat, drum, lead2: r() < 0.5 };
}
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
let musTimer = null, musStep = 0, musNext = 0, musTheme = null;
// ---------- entrance music slots (audio/music/tracks.js, 2027-01-02): a theme with a recording plays the file, looped; the chiptune
// covers the gap while it loads (and any failure). Decoded buffers are kept per file (a few per match).
const musBuf = {}, musLoad = {}; let musSrc = null, musGain = null, musName = null, musStartAt = 0;
function loadTrack(file) { if (musBuf[file]) return Promise.resolve(musBuf[file]); if (!musLoad[file]) musLoad[file] = fetch(new URL('../' + file, import.meta.url)).then(r => { if (!r.ok) throw new Error('music ' + r.status); return r.arrayBuffer(); }).then(a => new Promise((ok, no) => ctx.decodeAudioData(a, ok, no))).then(b => (musBuf[file] = b)).catch(e => { delete musLoad[file]; throw e; }); return musLoad[file]; }
function startFile(b, T, fadeIn) { const s = ctx.createBufferSource(); s.buffer = b; if (T.loopEnd && T.loopEnd > (T.loopStart || 0)) { s.loop = true; s.loopStart = T.loopStart || 0; s.loopEnd = Math.min(T.loopEnd, b.duration); }
  const g = ctx.createGain(); g.gain.value = fadeIn ? 0 : (T.gain || 1); if (fadeIn) g.gain.setTargetAtTime(T.gain || 1, now(), 0.08); s.connect(g); g.connect(musBus); s.start(); musSrc = s; musGain = g; musStartAt = now(); }
/** the stop-start hit of the theme now playing, in seconds from its start (entrance pyro), or null */
export function themeHitAt(name) { const T = TRACKS[name]; return T && T.file && T.hitAt ? T.hitAt : null; }
/** what is playing: { name, file: true when the recording (not the chiptune) is playing } */
export function musicState() { return { name: musName, file: !!musSrc, chip: !!musTimer }; }
export function playTheme(name) {
  if (!ctx) return; stopMusic(); name = name || THEMES[0]; musName = name; const T = TRACKS[name];
  if (T && T.file) { if (musBuf[T.file]) { startFile(musBuf[T.file], T, false); return; }
    loadTrack(T.file).then(b => { if (musName !== name || !ctx) return; stopChip(); startFile(b, T, true); }).catch(() => {}); }
  musTheme = makeTheme(name); musStep = 0; musNext = now() + 0.05; musTimer = setInterval(schedule, 40);
}
function stopChip() { if (musTimer) clearInterval(musTimer); musTimer = null; }
export function stopMusic() { stopChip(); if (musSrc) { const s = musSrc, g = musGain; try { g.gain.setTargetAtTime(0, now(), 0.05); s.stop(now() + 0.3); } catch (e) { } } musSrc = null; musGain = null; musName = null; }
function schedule() {
  const th = musTheme, spb = 60 / th.tempo / 4;
  while (musNext < now() + 0.15) {
    const s = musStep, bar = Math.floor(s / 16) % 4, chord = th.prog[bar], t = musNext, sc = th.scale;
    const note = d => { const o = Math.floor(d / 7); return th.root + sc[((d % 7) + 7) % 7] + 12 * o; };
    // drums
    const st = s % 16;
    if (st === 0 || st === 8 || (th.drum === 1 && st === 10) || (th.drum === 2 && st === 6)) { tone(t, 0.12, 120, 'sine', 0.8, 40, musBus); }
    if (st === 4 || st === 12) noise(t, 0.1, 1800, 0.8, 'bandpass', 0.5, musBus);
    if (st % 2 === 0) noise(t, 0.03, 8000, 1, 'highpass', 0.18, musBus);
    // bass (triangle)
    const bp = th.bassPat[st % 8]; if (bp !== null) tone(t, spb * 1.8, midi(note(chord + bp) - 12), 'triangle', 0.35, null, musBus, 0.004);
    // arp (pulse)
    if (st % 2 === 1) tone(t, spb * 0.9, midi(note(chord + [0, 2, 4, 7][(st >> 1) % 4]) + 12), 'square', 0.045, null, musBus);
    // lead
    const li = (s >> 1) % 32; if (s % 2 === 0 && th.lead[li] !== null && th.lead[li] !== undefined) { tone(t, spb * 1.9, midi(note(th.lead[li] + chord) + 12), 'square', 0.07, null, musBus, 0.004); if (th.lead2) tone(t, spb * 1.9, midi(note(th.lead[li] + chord + 2) + 12), 'square', 0.03, null, musBus, 0.004); }
    musStep++; musNext += spb;
  }
}
export function audioReady() { return !!ctx; }
