// Entrance trons (enhancement sprint 2027-01-02, item 4): while a wrestler makes his entrance, the stage's LED wall plays his own
// graphic instead of the show logo. Everything here is drawn by the game from a short spec (colours, a motif, the name) — self-made
// shapes and type, no logos, photos or video from real broadcasts. Specs live with the entrance in data/presentation.js
// (entrance.tron = { c1, c2, c3, motif, text, sub }); wrestlers without one get a plain name card in their entrance light colour.
// Motifs: rays, flames, glitch, skull, stripes (c3 may be 'rainbow'), sparks, pulse, stars, camo.
// Drawn in world units (render.js world transform) inside r.ledRect; t = seconds since this entrant hit the stage, hit = the theme's
// stop-start hit time (the graphic flashes and the name pops on it).
const RAINBOW = ['#e8322e', '#f08a24', '#f2d22c', '#3cc04a', '#2e8ae6', '#8a4ad8'];
function rgba(hex, a) { const n = parseInt((hex || '#ffffff').slice(1, 7), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; }
function hash(i) { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

export function drawTron(r, g, tr, time) {
  const L = r.ledRect; if (!L || !tr) return; const x0 = L.x0, y0 = L.y0, W = L.x1 - L.x0, H = L.y1 - L.y0; if (W <= 4 || H <= 4) return;
  const t = tr.t || 0, hit = tr.hit || 0.25, c1 = tr.c1 || '#101018', c2 = tr.c2 || '#000000', c3 = tr.c3 || tr.light || '#ffd23c';
  const flash = Math.max(0, 1 - Math.abs(t - hit) * 4); // the theme's hit
  const intro = Math.min(1, t / 0.35); // the wall cuts from the show logo to the graphic
  g.save(); g.beginPath(); g.rect(x0, y0, W, H); g.clip(); g.globalAlpha = intro;
  const bg = g.createLinearGradient(0, y0, 0, y0 + H); bg.addColorStop(0, c1); bg.addColorStop(1, c2); g.fillStyle = bg; g.fillRect(x0, y0, W, H);
  const cx = x0 + W / 2, cy = y0 + H * 0.45, R = Math.max(W, H);
  const mot = tr.motif || 'pulse';
  if (mot === 'rays') { g.fillStyle = rgba(c3, 0.28); const n = 12, a0 = t * 0.6; for (let i = 0; i < n; i++) { const a = a0 + i * Math.PI * 2 / n; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.lineTo(cx + Math.cos(a + 0.14) * R, cy + Math.sin(a + 0.14) * R); g.closePath(); g.fill(); } }
  if (mot === 'flames') { for (let k = 0; k < 2; k++) { g.fillStyle = k ? rgba('#ffd23c', 0.55) : rgba(c3, 0.75); g.beginPath(); g.moveTo(x0, y0 + H); for (let i = 0; i <= 16; i++) { const x = x0 + W * i / 16; const h = H * (0.35 + 0.25 * Math.sin(i * 1.7 + t * 9 + k) * Math.sin(i * 0.6 - t * 5)) * (k ? 0.6 : 1); g.lineTo(x, y0 + H - Math.abs(h)); } g.lineTo(x0 + W, y0 + H); g.closePath(); g.fill(); } }
  if (mot === 'glitch') { const f = Math.floor(t * 10); for (let i = 0; i < 9; i++) { const y = y0 + hash(f * 13 + i) * H, h = 1 + hash(f * 7 + i) * 5, dx = (hash(f * 3 + i) - 0.5) * 14; g.fillStyle = i % 3 ? rgba('#ffffff', 0.18) : rgba(c3, 0.5); g.fillRect(x0 + dx, y, W, h); } }
  if (mot === 'skull') { const s = Math.min(W, H) * 0.3 * (1 + flash * 0.15); g.fillStyle = rgba(c3, 0.3 + flash * 0.4); g.beginPath(); g.arc(cx, cy - s * 0.2, s, Math.PI * 0.95, Math.PI * 2.05); g.lineTo(cx + s * 0.6, cy + s * 0.75); g.lineTo(cx - s * 0.6, cy + s * 0.75); g.closePath(); g.fill();
    g.fillStyle = c2; for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(cx + sd * s * 0.42, cy - s * 0.1, s * 0.26, s * 0.3, 0, 0, 7); g.fill(); } g.beginPath(); g.moveTo(cx, cy + s * 0.18); g.lineTo(cx - s * 0.1, cy + s * 0.4); g.lineTo(cx + s * 0.1, cy + s * 0.4); g.closePath(); g.fill(); }
  if (mot === 'stripes') { const cols = c3 === 'rainbow' ? RAINBOW : [c3, tr.c4 || '#ffffff']; const sw = W / 7, off = (t * 18) % (sw * cols.length); g.globalAlpha = intro * 0.55; for (let i = -2; i < 14; i++) { g.fillStyle = cols[((i % cols.length) + cols.length) % cols.length]; const x = x0 + i * sw - off; g.beginPath(); g.moveTo(x, y0 + H); g.lineTo(x + sw, y0 + H); g.lineTo(x + sw + H * 0.6, y0); g.lineTo(x + H * 0.6, y0); g.closePath(); g.fill(); } g.globalAlpha = intro; }
  if (mot === 'sparks') { for (let i = 0; i < 26; i++) { const sp = 18 + hash(i) * 30, life = (t * sp / H + hash(i + 9)) % 1; const x = x0 + hash(i + 3) * W + Math.sin(t * 3 + i) * 2, y = y0 + H - life * H * 1.1; g.fillStyle = rgba(i % 3 ? c3 : '#fff2b0', 1 - life); g.fillRect(x, y, 1.6, 1.6); } }
  if (mot === 'pulse' || flash > 0) { for (let k = 0; k < 3; k++) { const rr = ((t * 0.9 + k / 3) % 1) * R * 0.7; g.strokeStyle = rgba(c3, 0.5 * (1 - rr / (R * 0.7))); g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, rr, 0, 7); g.stroke(); } }
  if (mot === 'stars') { for (let i = 0; i < 18; i++) { const tw = 0.5 + 0.5 * Math.sin(t * 4 + i * 2.1); g.fillStyle = rgba(i % 2 ? c3 : '#ffffff', tw); const x = x0 + hash(i) * W, y = y0 + hash(i + 40) * H, s = 1 + tw * 1.4; g.fillRect(x - s / 2, y - 0.3, s, 0.6); g.fillRect(x - 0.3, y - s / 2, 0.6, s); } }
  if (mot === 'camo') { const cols = [tr.c4 || '#55554f', '#1a1a18', '#9c9c94']; for (let i = 0; i < 14; i++) { g.fillStyle = rgba(cols[i % 3], 0.5); g.beginPath(); g.ellipse(x0 + hash(i) * W, y0 + hash(i + 20) * H, 4 + hash(i + 5) * 8, 2 + hash(i + 6) * 4, hash(i + 7) * 3, 0, 7); g.fill(); } }
  // the name, big, then the sub line; pops on the hit
  const text = (tr.text || '').toUpperCase(); if (text) { const pop = 1 + flash * 0.18; const fs = Math.min(H * 0.24, W / Math.max(3, text.length) * 1.55) * pop;
    g.font = `900 italic ${fs.toFixed(1)}px "Arial Black", Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const tw = g.measureText(text).width, sc = tw > W * 0.92 ? W * 0.92 / tw : 1;
    g.save(); g.translate(cx, y0 + H * 0.58); g.scale(sc, 1); g.lineWidth = Math.max(1, fs * 0.12); g.strokeStyle = rgba('#000000', 0.8); g.strokeText(text, 0, 0); g.fillStyle = tr.textC || '#ffffff'; g.fillText(text, 0, 0); g.restore();
    if (tr.sub) { g.font = `800 ${(fs * 0.38).toFixed(1)}px system-ui, sans-serif`; g.fillStyle = rgba(c3, 0.95); g.fillText(tr.sub.toUpperCase(), cx, y0 + H * 0.58 + fs * 0.72, W * 0.9); } }
  if (flash > 0) { g.fillStyle = rgba('#ffffff', flash * 0.55); g.fillRect(x0, y0, W, H); }
  g.fillStyle = 'rgba(0,0,0,0.18)'; for (let y = y0; y < y0 + H; y += 2) g.fillRect(x0, y, W, 0.6); // LED rows
  g.restore();
}
