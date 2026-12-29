// All sound is generated live with WebAudio: SFX, crowd and chiptune entrance themes. No audio files.
import { seeded, hashStr } from '../engine/util.js';
let ctx = null, master, sfxBus, musBus, crowdBus, noiseBuf, crowdSrc, crowdFilt, crowdGain;
export const settings = { sfx: 0.8, music: 0.55, crowd: 0.6, muted: false };
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC(); master = ctx.createGain(); master.connect(ctx.destination);
  sfxBus = ctx.createGain(); musBus = ctx.createGain(); crowdBus = ctx.createGain();
  const comp = ctx.createDynamicsCompressor(); sfxBus.connect(comp); musBus.connect(comp); crowdBus.connect(comp); comp.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  applyVolumes();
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
 *  turnbuckle chains — a handful of inharmonic metal partials plus a scatter of clanks that decays over ~0.3 s; (4) the ropes shiver. */
function ringBoom(t, w) {
  const big = Math.min(1, w / 1.6);
  tone(t, 0.42 + w * 0.22, 62 - big * 16, 'sine', 1.05 * w, 34); tone(t, 0.22 + w * 0.08, 118 - big * 20, 'triangle', 0.42 * w, 70);
  noise(t, 0.34 + w * 0.12, 420, 0.9, 'lowpass', 0.95 * w, sfxBus, 95); noise(t, 0.09, 230, 6, 'bandpass', 0.55 * w); noise(t + 0.004, 0.05, 820, 3, 'bandpass', 0.22 * w);
  for (const f of [1460, 2230, 3170, 4480]) tone(t + 0.01, 0.18 + big * 0.3, f * (0.97 + Math.random() * 0.06), 'sine', 0.028 * w, f * 0.985);
  const n = 3 + Math.round(big * 6); for (let i = 0; i < n; i++) { const dt = 0.02 + i * (0.028 + Math.random() * 0.02); noise(t + dt, 0.04, 2800 + Math.random() * 3200, 10, 'bandpass', 0.16 * w * (1 - i / (n + 1))); }
  tone(t + 0.015, 0.3 + big * 0.2, 74, 'triangle', 0.16 * w, 58);
}
export function sfx(name, v = 1) {
  if (!ctx || settings.muted) return; const t = now(); PV = /^(menu|select|back|bell|bells|special)$/.test(name) ? 1 : 0.94 + Math.random() * 0.12;
  switch (name) {
    case 'hit': noise(t, 0.09, 1800, 1.2, 'bandpass', 0.9 * v); tone(t, 0.12, 140, 'sine', 0.7 * v, 60); break;
    case 'chop': noise(t, 0.07, 3500, 2, 'highpass', 1.1 * v); tone(t, 0.05, 900, 'triangle', 0.25 * v, 500); break;
    case 'kick': noise(t, 0.1, 1100, 1, 'bandpass', 0.9 * v); tone(t, 0.16, 110, 'sine', 0.9 * v, 45); break;
    case 'slam': tone(t, 0.45, 90, 'sine', 1.0 * v, 35); noise(t, 0.35, 600, 0.7, 'lowpass', 1.0 * v, sfxBus, 120); noise(t + 0.02, 0.25, 2400, 3, 'bandpass', 0.3 * v); break; // ring boards rattle
    case 'bigslam': tone(t, 0.7, 80, 'sine', 1.2 * v, 28); noise(t, 0.6, 900, 0.6, 'lowpass', 1.2 * v, sfxBus, 90); noise(t + 0.03, 0.4, 2600, 4, 'bandpass', 0.4 * v); break;
    case 'whoosh': noise(t, 0.25, 600, 1, 'bandpass', 0.3 * v, sfxBus, 2400); break;
    case 'step': noise(t, 0.05, 420, 1, 'lowpass', 0.32 * v); tone(t, 0.05, 110, 'sine', 0.18 * v, 70); break;
    case 'rope': tone(t, 0.25, 70, 'triangle', 0.5 * v, 50); noise(t, 0.2, 300, 2, 'bandpass', 0.3 * v); break;
    case 'bell': for (const [f, a] of [[880, 0.5], [1325, 0.3], [2120, 0.2], [2960, 0.12]]) tone(t, 1.8, f, 'sine', a * v, null, sfxBus, 0.001); break;
    case 'bells': for (let i = 0; i < 3; i++) for (const [f, a] of [[880, 0.4], [1325, 0.25], [2120, 0.15]]) tone(t + i * 0.28, 1.2, f, 'sine', a * v, null, sfxBus, 0.001); break;
    case 'count': noise(t, 0.08, 900, 1, 'lowpass', 1.0 * v); tone(t, 0.1, 160, 'sine', 0.7 * v, 80); break;
    case 'kickout': noise(t, 0.18, 1200, 0.8, 'bandpass', 0.6 * v); break;
    case 'chair': for (const f of [420, 663, 1011, 1520, 2400]) tone(t, 0.6, f, 'square', 0.07 * v, f * 0.98); noise(t, 0.12, 3000, 1, 'highpass', 0.7 * v); break;
    case 'glass': for (let i = 0; i < 14; i++) tone(t + Math.random() * 0.25, 0.12 + Math.random() * 0.2, 2500 + Math.random() * 5000, 'sine', 0.12 * v); noise(t, 0.4, 5000, 0.7, 'highpass', 0.9 * v, sfxBus, 9000); break;
    case 'table': // wood table giving way: sharp crack, the top snapping in two, splinters, the body thud, debris settling
      noise(t, 0.035, 3800, 0.7, 'highpass', 1.3 * v); tone(t, 0.05, 900, 'square', 0.25 * v, 220); // the crack
      sfx('woodcrack', v); PV = 0.94 + Math.random() * 0.12;
      for (let i = 0; i < 3; i++) tone(t + 0.01 + i * 0.018, 0.22, [190, 260, 150][i], 'triangle', 0.35 * v, [120, 170, 95][i]); // hollow woody resonance of the top
      tone(t + 0.02, 0.6, 70, 'sine', 1.2 * v, 30); noise(t + 0.02, 0.5, 900, 0.5, 'lowpass', 1.0 * v); // body + floor thud
      for (let i = 0; i < 9; i++) noise(t + 0.03 + i * 0.028 + Math.random() * 0.02, 0.08 + Math.random() * 0.08, 600 + Math.random() * 2600, 4, 'bandpass', (0.75 - i * 0.06) * v); // splinters
      for (let i = 0; i < 6; i++) noise(t + 0.3 + i * 0.07 + Math.random() * 0.05, 0.05, 1200 + Math.random() * 1800, 6, 'bandpass', 0.25 * v); // bits of wood settling
      break;
    case 'ladder': for (const f of [180, 271, 440, 701]) tone(t, 0.5, f, 'square', 0.08 * v, f * 0.97); noise(t, 0.15, 1500, 1, 'bandpass', 0.6 * v); break;
    case 'cage': for (let i = 0; i < 8; i++) tone(t + i * 0.02, 0.4, 600 + Math.random() * 2400, 'square', 0.04 * v); noise(t, 0.4, 2000, 1, 'bandpass', 0.6 * v); break;
    case 'tacks': for (let i = 0; i < 30; i++) tone(t + Math.random() * 0.4, 0.05, 3000 + Math.random() * 4000, 'square', 0.05 * v); break;
    case 'wire': noise(t, 0.3, 2500, 4, 'bandpass', 0.6 * v); tone(t, 0.3, 300, 'sawtooth', 0.15 * v, 200); break;
    // ---- ring surfaces (Phase 3): v scales with move impact and body weight ----
    case 'canvas': ringBoom(t, Math.min(2.2, v)); break; // Phase 5: hollow board boom + spring / chain rattle + rope shiver (see ringBoom)
    case 'step_canvas': { const w = Math.min(1.4, v); tone(t, 0.09 + w * 0.04, 96 - w * 14, 'sine', 0.55 * w, 48); noise(t, 0.08, 340, 1.4, 'lowpass', 0.5 * w, sfxBus, 140); noise(t, 0.035, 190, 5, 'bandpass', 0.35 * w); // a boot on the boards
      if (w > 0.45 && Math.random() < 0.45) noise(t + 0.02, 0.05, 3600 + Math.random() * 1800, 9, 'bandpass', 0.06 * w); break; } // and a faint spring tick
    case 'floor': tone(t, 0.25, 95, 'sine', 0.9 * v, 50); noise(t, 0.18, 700, 0.8, 'lowpass', 0.9 * v, sfxBus, 200); noise(t, 0.08, 1800, 1, 'bandpass', 0.3 * v); break; // padded mat on concrete — dead, short
    case 'rope_padded': tone(t, 0.3, 62, 'triangle', 0.55 * v, 44); noise(t, 0.25, 260, 2, 'bandpass', 0.35 * v); noise(t + 0.05, 0.2, 900, 4, 'bandpass', 0.12 * v); break; // soft creak, thick rubber
    case 'rope_cable': tone(t, 0.25, 85, 'triangle', 0.4 * v, 60); for (const f of [1180, 1760, 2650]) tone(t, 0.55, f, 'sine', 0.06 * v, f * 0.985); noise(t, 0.12, 3000, 6, 'bandpass', 0.2 * v); break; // metallic ring of the steel cable
    case 'rope_taped': tone(t, 0.28, 66, 'triangle', 0.55 * v, 46); noise(t, 0.24, 320, 2.5, 'bandpass', 0.33 * v); noise(t + 0.04, 0.12, 1400, 5, 'bandpass', 0.08 * v); break; // taped bullrope: thick thump with a little tape squeak
    case 'rope_barbwrap': tone(t, 0.25, 70, 'triangle', 0.45 * v, 50); noise(t, 0.28, 420, 3, 'bandpass', 0.3 * v, sfxBus, 260); for (const f of [2400, 3300]) tone(t, 0.18, f, 'sine', 0.04 * v, f * 0.97); break; // rope twang + wire jingle
    case 'rope_barbed': for (const f of [1900, 2700, 3600]) tone(t, 0.35, f, 'sine', 0.06 * v, f * 0.96); noise(t, 0.2, 2600, 5, 'bandpass', 0.3 * v); tone(t, 0.15, 110, 'triangle', 0.25 * v, 80); break; // taut wire snag
    case 'rope_twisted': tone(t, 0.25, 70, 'triangle', 0.5 * v, 50); noise(t, 0.28, 420, 3, 'bandpass', 0.35 * v, sfxBus, 260); break; // fibrous twang
    case 'buckle': tone(t, 0.3, 110, 'sine', 0.8 * v, 60); noise(t, 0.2, 500, 1, 'lowpass', 0.8 * v); tone(t + 0.02, 0.4, 70, 'triangle', 0.3 * v, 50); break; // padded turnbuckle thump + rope shake
    case 'steel': for (const f of [520, 1310, 2210, 3400]) tone(t, 0.9, f, 'sine', 0.12 * v, f * 0.99); noise(t, 0.08, 4000, 1, 'highpass', 0.7 * v); break; // exposed steel / ring post clang
    case 'barricade': for (const f of [260, 410, 690]) tone(t, 0.5, f, 'square', 0.07 * v, f * 0.95); tone(t, 0.3, 90, 'sine', 0.8 * v, 45); noise(t, 0.3, 1500, 0.8, 'bandpass', 0.9 * v); break;
    case 'tableset': tone(t, 0.12, 210, 'triangle', 0.4 * v, 140); noise(t, 0.06, 1400, 2, 'bandpass', 0.35 * v); tone(t + 0.07, 0.1, 180, 'triangle', 0.25 * v, 120); break; // legs unfold / body laid on the wood (no break)
    case 'woodcrack': for (let i = 0; i < 7; i++) noise(t + i * 0.022 + Math.random() * 0.01, 0.06, 1500 + Math.random() * 2500, 6, 'bandpass', 0.6 * v); tone(t, 0.08, 300, 'square', 0.15 * v, 120); break; // splinters
    case 'tube': tone(t, 0.05, 180, 'sine', 0.9 * v, 60); noise(t, 0.06, 1200, 1, 'lowpass', 1.0 * v); sfx('glass', v); return; // the pop, then the shatter
    case 'menu': tone(t, 0.06, 880, 'square', 0.12 * v, 1320, sfxBus); break;
    case 'select': tone(t, 0.08, 660, 'square', 0.14 * v); tone(t + 0.07, 0.12, 990, 'square', 0.14 * v); break;
    case 'back': tone(t, 0.1, 500, 'square', 0.12 * v, 300); break;
    case 'special': for (let i = 0; i < 5; i++) tone(t + i * 0.05, 0.12, 520 * Math.pow(1.26, i), 'square', 0.12 * v); break;
    case 'pop': noise(t, 1.6, 900, 0.4, 'bandpass', 1.1 * v, crowdBus, 1400); break; // crowd pop
    case 'ooh': noise(t, 1.0, 500, 6, 'bandpass', 0.9 * v, crowdBus, 300); break;
    case 'boo': noise(t, 1.3, 260, 5, 'bandpass', 0.9 * v, crowdBus, 200); break;
    case 'cheer': noise(t, 2.6, 1200, 0.3, 'bandpass', 1.3 * v, crowdBus, 900); for (let i = 0; i < 10; i++) noise(t + Math.random() * 1.5, 0.3, 2500 + Math.random() * 2000, 8, 'bandpass', 0.3 * v, crowdBus); break;
  }
}
export function crowd(on, heat = 0.3) {
  if (!ctx) return;
  if (on && !crowdSrc) { crowdSrc = ctx.createBufferSource(); crowdSrc.buffer = noiseBuf; crowdSrc.loop = true; crowdFilt = ctx.createBiquadFilter(); crowdFilt.type = 'bandpass'; crowdFilt.frequency.value = 700; crowdFilt.Q.value = 0.5; crowdGain = ctx.createGain(); crowdGain.gain.value = 0.05; crowdSrc.connect(crowdFilt); crowdFilt.connect(crowdGain); crowdGain.connect(crowdBus); crowdSrc.start(); }
  if (!on && crowdSrc) { try { crowdSrc.stop(); } catch (e) {} crowdSrc = null; return; }
  if (crowdGain) { crowdGain.gain.setTargetAtTime(0.04 + heat * 0.22, now(), 0.4); crowdFilt.frequency.setTargetAtTime(600 + heat * 700, now(), 0.4); }
}
// ---------- chiptune ----------
export const THEMES = ['Neon Rush', 'Iron Will', 'Rising Sun Riot', 'Southern Storm', 'Masked Avenger', 'Graveyard Shift', 'Highflyer', 'Big Man Walk', 'Technician', 'Street Brawl', 'Champion March', 'Wild Card', 'Midnight Express', 'Thunder Road', 'Lucha Fiesta', 'Strong Style', 'Cold Steel', 'Hardcore Heaven', 'Diva Spark', 'Shadow Ninja', 'Monster Truck', 'Golden Era', 'Arcade Hero', 'Final Bell',
  // One More Run legends (original tunes; names are ours, never the wrestlers' real music)
  'Hitman Excellence', 'Robe & Wooo', 'Captain Charisma March', 'Beast Breakdown', 'Suicidal Dive', 'Five-Star Groove', 'Straight Edge Walkout', 'Animal Unleashed', 'Union Jack Jam', 'Blue-Chip Strut', 'Beer Money Boogie', 'Cowboy Last Call', 'Medal Stand Fanfare', 'Ninth Wonder Stomp', 'Ceiling Mic Drop', 'Streak Walk', 'Feed Me Riff'];
// per-theme feel for the legends' tunes (tempo / scale); everything else comes from the seeded generator
const THEME_FEEL = { 'Robe & Wooo': { tempo: 96, scale: 'major' }, 'Streak Walk': { tempo: 168, scale: 'phryg' }, 'Beast Breakdown': { tempo: 150, scale: 'harm' }, 'Hitman Excellence': { tempo: 132, scale: 'dorian' }, 'Medal Stand Fanfare': { tempo: 124, scale: 'major' }, 'Cowboy Last Call': { tempo: 118, scale: 'dorian' }, 'Feed Me Riff': { tempo: 140, scale: 'minor' }, 'Animal Unleashed': { tempo: 112, scale: 'phryg' } };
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
export function playTheme(name) {
  if (!ctx) return; stopMusic(); musTheme = makeTheme(name || THEMES[0]); musStep = 0; musNext = now() + 0.05;
  musTimer = setInterval(schedule, 40);
}
export function stopMusic() { if (musTimer) clearInterval(musTimer); musTimer = null; }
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
