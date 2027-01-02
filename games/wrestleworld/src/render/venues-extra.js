// Build-An-Arena venues added after Phase 3: Baseball stadium and Cruise ship top deck.
// Original pixel art drawn in code (no image assets). Two hooks, both painting into the static background layer:
//   backdrop(r, b, A, G, LW, LH)  — everything outside the barricade (painted before the ringside floor)
//   floor(r, b, A, G, floorP)     — the ringside floor inside the barricade (painted after the floor colour, under the mats)
// Like the other venues, far scenery (sky, sea, stands, outfield wall) is a screen-space horizon so it shows in the
// top corners of the match camera; near things (bases, deck planks, pool, rails) are drawn in world space with r.P.
import { seeded, shade } from '../engine/util.js';
import { NXT_VENUE } from './nxt-arena.js';
import { RUMBLE26_VENUE } from './stadium-riyadh.js';
import { WM24_VENUE } from './stadium-orlando.js'; // DLC venue: the 2008 open-air Citrus Bowl stadium (render/stadium-orlando.js)
import { ECW07_VENUE } from './ecw-arena.js'; // DLC venue: ECW on Sci Fi (2007) // DLC venue: Royal Rumble 2026 outdoor stadium (Riyadh) // DLC venue: the 2026 NXT Arena (Performance Center)

const SKIES = { // [top, horizon]
  ballpark: { day: ['#4f9fe6', '#cfeaff'], dusk: ['#2c2460', '#ff9a58'], night: ['#03040c', '#12193a'] },
  ship: { day: ['#3f8fe0', '#d6efff'], dusk: ['#2a1d5c', '#ff8a4c'], night: ['#02030a', '#0c1430'] } };
const sky = (b, LW, y1, c) => { const gr = b.createLinearGradient(0, 0, 0, y1); gr.addColorStop(0, c[0]); gr.addColorStop(1, c[1]); b.fillStyle = gr; b.fillRect(0, 0, LW, y1 + 1); };
const stars = (b, rng, LW, y1, n = 110) => { for (let i = 0; i < n; i++) { b.fillStyle = rng() > 0.85 ? '#fff6d8' : '#cfd6ff'; b.fillRect(Math.round(rng() * LW), Math.round(rng() * y1), 1, 1); } };
const clouds = (b, rng, LW, y0, y1, col) => { b.fillStyle = col; for (let i = 0; i < 7; i++) { const x = Math.round(rng() * LW), y = Math.round(y0 + rng() * (y1 - y0)), w = 24 + Math.round(rng() * 40); b.fillRect(x, y, w, 3); b.fillRect(x + 6, y - 2, w - 14, 2); b.fillRect(x + 12, y - 4, Math.max(6, w - 30), 2); } };
/** world-space filled polygon */
const wpoly = (r, b, pts, z = 0) => { b.beginPath(); pts.forEach(([x, y, zz], i) => { const p = r.P(x, y, zz ?? z); i ? b.lineTo(p.x, p.y) : b.moveTo(p.x, p.y); }); b.closePath(); b.fill(); };
const wline = (r, b, x0, y0, x1, y1, z, col, w) => { const p = r.P(x0, y0, z), q = r.P(x1, y1, z); b.strokeStyle = col; b.lineWidth = w; b.beginPath(); b.moveTo(p.x, p.y); b.lineTo(q.x, q.y); b.stroke(); };
const diamondA = G => Math.max(6, (G.apothem || 6) + (G.apronW || 0.95) + (G.floorW || 4.6) - 1.3); // base-path half size: bases sit just inside the barricade

// ======================================================================================= BASEBALL STADIUM
const curve = x => ((x - 480) / 480) ** 2 * 80; // outfield horizon bends down towards the foul poles
const WALL_TOP = 192, WALL_H = 9;
export function ballparkBackdrop(r, b, A, G, LW, LH) { const tod = A.timeOfDay || 'night', rng = seeded(4242), a = diamondA(G), night = tod === 'night';
  const g1 = night ? '#2f6a2a' : tod === 'dusk' ? '#3f7a33' : '#4f9a3c', g2 = shade(g1, 0.12), dirt = night ? '#7a5434' : '#a8744a';
  // outfield grass in the classic two-tone checkerboard (world squares)
  b.fillStyle = g1; b.fillRect(0, 0, LW, LH); b.fillStyle = g2;
  for (let i = -48; i < 48; i += 3) for (let j = -48; j < 48; j += 3) if (((i + j) / 3 & 1) === 0) wpoly(r, b, [[i, j], [i + 3, j], [i + 3, j + 3], [i, j + 3]]);
  // infield skin: the dirt arc behind the base paths (fair territory only), grass edge lip
  b.save(); b.beginPath(); const H = r.P(a + 1.2, a + 1.2), L1 = r.P(a + 1.2, -60), L3 = r.P(-60, a + 1.2); b.moveTo(H.x, H.y); b.lineTo(L1.x, L1.y); b.lineTo(-400, -400); b.lineTo(L3.x, L3.y); b.closePath(); b.clip();
  const arc = (rad, col) => { b.fillStyle = col; const pts = []; for (let k = 0; k <= 48; k++) { const t = k / 48 * Math.PI * 2; pts.push([Math.cos(t) * rad, Math.sin(t) * rad]); } wpoly(r, b, pts); };
  arc(a * 1.62, shade(g1, -0.18)); arc(a * 1.58, dirt); b.fillStyle = 'rgba(60,35,15,0.35)'; for (let i = 0; i < 260; i++) { const t = rng() * 6.283, d = rng() * a * 1.55; const p = r.P(Math.cos(t) * d, Math.sin(t) * d); b.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
  b.restore();
  // foul lines from home through first and third base out to the wall
  for (const [dx, dy] of [[0, -1], [-1, 0]]) wline(r, b, a, a, a + dx * 70, a + dy * 70, 0, '#f4f4ee', 1.2);
  // ---- far scenery, screen space: warning track, outfield wall, two-deck stands, scoreboard, light towers, foul poles
  const yW = x => WALL_TOP + curve(x);
  const skyEnd = 150; sky(b, LW, skyEnd + 40, SKIES.ballpark[tod] || SKIES.ballpark.night);
  if (night) stars(b, rng, LW, skyEnd); else clouds(b, rng, LW, 30, 120, tod === 'dusk' ? 'rgba(255,190,150,0.75)' : 'rgba(255,255,255,0.85)');
  const seatC = night ? ['#1c2a4a', '#2a3656', '#3a2a2a'] : ['#2a5aa8', '#2f63b5', '#244e92'];
  const fanC = night ? ['#6a3a3a', '#3a4a6a', '#8a8a7a', '#6a6a3a', '#4a2a4a', '#a89a8a'] : ['#e04848', '#f0f0f0', '#3a6ad0', '#f0c040', '#40a060', '#e090b0', '#202020', '#c07030'];
  for (let x = 0; x < LW; x += 2) { const c = curve(x), top = 150 + c * 0.85, mid = 170 + c * 0.92, wt = yW(x);
    // upper deck, facade band, lower deck (seats with fans), aisles every ~56 px
    for (let y = Math.round(top); y < wt; y += 2) { const aisle = (x % 56) < 2; const fac = y >= mid - 3 && y < mid + 1;
      b.fillStyle = fac ? (y < mid - 1 ? '#e8e8e8' : '#1a2f66') : aisle ? (night ? '#3a3a40' : '#9a9aa2') : rng() < (night ? 0.55 : 0.72) ? fanC[Math.floor(rng() * fanC.length)] : seatC[(y >> 1) % seatC.length];
      b.fillRect(x, y, 2, 2); }
    b.fillStyle = night ? '#0e0f14' : '#4a4a52'; b.fillRect(x, Math.round(top) - 2, 2, 2); // roof lip
    // outfield wall (padded, dark green) with a yellow line on top, warning track below
    b.fillStyle = '#1d4a2c'; b.fillRect(x, Math.round(wt), 2, WALL_H); b.fillStyle = '#f2c81c'; b.fillRect(x, Math.round(wt), 2, 1);
    b.fillStyle = 'rgba(0,0,0,0.25)'; if (x % 40 < 2) b.fillRect(x, Math.round(wt) + 1, 1, WALL_H - 1);
    b.fillStyle = dirt; b.fillRect(x, Math.round(wt) + WALL_H, 2, 6); }
  // distance markers on the wall
  b.font = 'bold 6px monospace'; b.textAlign = 'center'; b.fillStyle = '#f4f4ee'; for (const [x, t] of [[480, '410'], [320, '375'], [640, '375'], [190, '330'], [770, '330']]) b.fillText(t, x, Math.round(yW(x)) + 7);
  // light towers behind the stands (lamps glow at night)
  for (const x of [118, 300, 660, 842]) { const base = 150 + curve(x) * 0.85, top = 126 + curve(x) * 0.5; b.fillStyle = '#3a3e48'; b.fillRect(x - 1, Math.round(top), 3, Math.round(base - top)); b.fillRect(x - 4, Math.round(top) + 12, 9, 1);
    b.fillStyle = '#1a1c22'; b.fillRect(x - 15, Math.round(top) - 14, 31, 15); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { b.fillStyle = night || tod === 'dusk' ? '#fffbe0' : '#c8ccd4'; b.fillRect(x - 13 + i * 7, Math.round(top) - 12 + j * 7, 6, 5); }
    if (night || tod === 'dusk') { const gr = b.createRadialGradient(x, top - 6, 2, x, top - 6, 46); gr.addColorStop(0, 'rgba(255,250,210,0.55)'); gr.addColorStop(1, 'rgba(255,250,210,0)'); b.fillStyle = gr; b.fillRect(x - 46, top - 52, 92, 92); } }
  // scoreboard (right-centre field): line score grid + a lit marquee
  { const x0 = 548, y0 = 136 + Math.round(curve(600) * 0.7), w = 128, h = 46; b.fillStyle = '#2a2e36'; b.fillRect(x0 + 20, y0 + h, 4, 22); b.fillRect(x0 + w - 24, y0 + h, 4, 22);
    b.fillStyle = '#0f3a22'; b.fillRect(x0, y0, w, h); b.fillStyle = '#e8e8e8'; b.fillRect(x0, y0, w, 1); b.fillRect(x0, y0 + h - 1, w, 1); b.fillRect(x0, y0, 1, h); b.fillRect(x0 + w - 1, y0, 1, h);
    b.fillStyle = '#ffd23c'; b.font = 'bold 7px monospace'; b.textAlign = 'center'; b.fillText('BALLPARK', x0 + w / 2, y0 + 9);
    b.font = '5px monospace'; b.textAlign = 'left'; b.fillStyle = '#e8e8e8'; const cols = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'R', 'H', 'E'];
    cols.forEach((c, i) => b.fillText(c, x0 + 34 + i * 7.6, y0 + 18)); b.fillText('AWAY', x0 + 4, y0 + 27); b.fillText('HOME', x0 + 4, y0 + 36);
    const lr = seeded(9); b.fillStyle = '#ffcf4a'; for (let row = 0; row < 2; row++) for (let i = 0; i < 12; i++) if (i < 6 || i > 8) b.fillText(i > 8 ? String(Math.floor(lr() * 9)) : String(Math.floor(lr() * 3)), x0 + 34 + i * 7.6, y0 + 27 + row * 9);
    b.fillStyle = '#c03030'; b.fillRect(x0 + 6, y0 + 40, 3, 3); b.fillStyle = '#3a8a3a'; b.fillRect(x0 + 12, y0 + 40, 3, 3); b.fillRect(x0 + 17, y0 + 40, 3, 3); }
  // foul poles where the foul lines meet the wall
  for (const s of [1, -1]) { let t = 0, p = null; for (t = 2; t < 90; t += 0.25) { p = s > 0 ? r.P(a, a - t) : r.P(a - t, a); if (p.y <= yW(p.x) + WALL_H) break; }
    const x = Math.round(p.x), y = Math.round(yW(p.x)); b.fillStyle = '#f5d000'; b.fillRect(x - 1, y - 64, 3, 64 + WALL_H); b.fillStyle = 'rgba(245,208,0,0.6)'; b.fillRect(x + (s > 0 ? -5 : 2), y - 60, 4, 44);
    b.fillStyle = '#c8a400'; for (let k = 0; k < 44; k += 3) b.fillRect(x + (s > 0 ? -5 : 2), y - 60 + k, 4, 1); }
}
/** the ringside floor is the infield: grass checkerboard, dirt base paths, bases, home plate + batter's boxes, chalk */
export function ballparkFloor(r, b, A, G, floorP) { const a = diamondA(G), tod = A.timeOfDay || 'night', night = tod === 'night', rng = seeded(31);
  const g1 = A.floor || '#4f8f3a', g2 = shade(g1, 0.1), dirt = night ? '#8a5e3a' : '#b27a4a';
  b.save(); b.beginPath(); floorP.forEach((v, i) => { const p = r.P(v.x, v.y, 0); i ? b.lineTo(p.x, p.y) : b.moveTo(p.x, p.y); }); b.closePath(); b.clip();
  b.fillStyle = g2; for (let i = -14; i < 14; i += 2) for (let j = -14; j < 14; j += 2) if (((i + j) / 2 & 1) === 0) wpoly(r, b, [[i, j], [i + 2, j], [i + 2, j + 2], [i, j + 2]]);
  // dirt base paths (lanes along the diamond) + cut-outs round each base + the home plate circle
  b.fillStyle = dirt; const w = 0.85; for (const [x0, y0, x1, y1] of [[a, a, a, -a], [a, -a, -a, -a], [-a, -a, -a, a], [-a, a, a, a]]) { const dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0); wpoly(r, b, [[x0 - dy * w, y0 + dx * w], [x1 - dy * w, y1 + dx * w], [x1 + dy * w, y1 - dx * w], [x0 + dy * w, y0 - dx * w]]); }
  const disc = (cx, cy, rad) => { const pts = []; for (let k = 0; k < 28; k++) { const t = k / 28 * 6.283; pts.push([cx + Math.cos(t) * rad, cy + Math.sin(t) * rad]); } wpoly(r, b, pts); };
  for (const [x, y] of [[a, -a], [-a, -a], [-a, a]]) disc(x, y, 1.45); disc(a, a, 2.4);
  b.fillStyle = 'rgba(70,40,20,0.35)'; for (let i = 0; i < 380; i++) { const t = rng() * 4; const s = rng() * 2 * a - a; const [x, y] = t < 1 ? [a, s] : t < 2 ? [s, -a] : t < 3 ? [-a, s] : [s, a]; const p = r.P(x + (rng() - 0.5) * 1.6, y + (rng() - 0.5) * 1.6); b.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
  // chalk: foul lines (home → first, home → third), batter's boxes, catcher's box
  wline(r, b, a, a, a, -a - 2, 0, '#f4f4ee', 1); wline(r, b, a, a, -a - 2, a, 0, '#f4f4ee', 1);
  b.strokeStyle = '#f4f4ee'; b.lineWidth = 0.7; for (const s of [-1, 1]) { const cx = a - 0.55 + s * 0.85, cy = a - 0.55 - s * 0.85; b.beginPath(); [[-0.5, -0.9], [0.5, -0.9], [0.5, 0.9], [-0.5, 0.9]].forEach(([u, v], i) => { const p = r.P(cx + u * 0.7 + v * 0.7, cy - u * 0.7 + v * 0.7); i ? b.lineTo(p.x, p.y) : b.moveTo(p.x, p.y); }); b.closePath(); b.stroke(); }
  // bases (white bags with a shadow) and home plate (pentagon)
  for (const [x, y] of [[a, -a], [-a, -a], [-a, a]]) { b.fillStyle = 'rgba(0,0,0,0.3)'; wpoly(r, b, [[x - 0.3, y + 0.05], [x + 0.05, y - 0.3], [x + 0.4, y + 0.05], [x + 0.05, y + 0.4]]); b.fillStyle = '#f8f8f4'; wpoly(r, b, [[x - 0.35, y], [x, y - 0.35], [x + 0.35, y], [x, y + 0.35]], 1); }
  b.fillStyle = '#f8f8f4'; wpoly(r, b, [[a - 0.45, a - 0.45], [a, a - 0.45], [a + 0.25, a - 0.2], [a + 0.25, a + 0.25], [a - 0.2, a + 0.25], [a - 0.45, a]], 0.5);
  b.restore(); }

// ======================================================================================= CRUISE SHIP TOP DECK
const HORIZON = 176;
export function shipBackdrop(r, b, A, G, LW, LH) { const tod = A.timeOfDay || 'day', rng = seeded(808), night = tod === 'night', dusk = tod === 'dusk';
  const crowd = (G.apothem || 6) + (G.apronW || 0.95) + (G.floorW || 4.6) + 1 + Math.max(0, (A.crowdRows ?? 2) - 1) * 0.85;
  const DK = -(crowd + 2.2), SY = -(crowd + 4.4); // port rail line (x = DK) and the superstructure face (y = SY)
  // sky + sea (screen space)
  sky(b, LW, HORIZON, SKIES.ship[tod] || SKIES.ship.day); if (night) stars(b, rng, LW, HORIZON - 20, 140); else clouds(b, rng, LW, 40, 150, dusk ? 'rgba(255,170,140,0.7)' : 'rgba(255,255,255,0.9)');
  const sea = night ? ['#0c1838', '#050a1c'] : dusk ? ['#4a3c7a', '#1e2452'] : ['#2f86c8', '#13528e']; const gr = b.createLinearGradient(0, HORIZON, 0, LH); gr.addColorStop(0, sea[0]); gr.addColorStop(1, sea[1]); b.fillStyle = gr; b.fillRect(0, HORIZON, LW, LH - HORIZON);
  b.fillStyle = night ? 'rgba(180,200,255,0.25)' : dusk ? 'rgba(255,190,140,0.45)' : 'rgba(220,240,255,0.55)'; for (let i = 0; i < 150; i++) { const y = HORIZON + 2 + Math.pow(rng(), 1.6) * (LH - HORIZON); b.fillRect(Math.round(rng() * LW), Math.round(y), 2 + Math.round((y - HORIZON) / 40), 1); }
  b.fillStyle = night ? '#1a2a55' : dusk ? '#ffb88a' : '#e8f4ff'; b.fillRect(0, HORIZON, LW, 1);
  if (dusk) { const sx = 300; b.fillStyle = '#ffd27a'; b.beginPath(); b.arc(sx, HORIZON, 16, Math.PI, 0); b.fill(); b.fillStyle = '#ffe9b0'; b.beginPath(); b.arc(sx, HORIZON, 11, Math.PI, 0); b.fill();
    b.fillStyle = 'rgba(255,200,110,0.7)'; for (let k = 0; k < 18; k++) { const w = 26 - k * 1.2; b.fillRect(Math.round(sx - w / 2 + (rng() - 0.5) * 4), HORIZON + 2 + k * 3, Math.round(w), 1); } }
  if (night) { b.fillStyle = '#f4f0d8'; b.beginPath(); b.arc(320, 132, 9, 0, 7); b.fill(); b.fillStyle = 'rgba(244,240,216,0.45)'; for (let k = 0; k < 16; k++) b.fillRect(Math.round(314 + (rng() - 0.5) * 6), HORIZON + 3 + k * 3, 12 - Math.round(k * 0.4), 1); }
  // ---- the ship: teak deck (world space), planks running fore-aft with caulked seams
  const deck = night ? '#7a5634' : '#b07a46'; b.fillStyle = deck; wpoly(r, b, [[DK, SY], [60, SY], [60, 60], [DK, 60]]);
  b.strokeStyle = 'rgba(60,35,18,0.45)'; b.lineWidth = 0.5; for (let x = DK + 0.5; x < 60; x += 0.55) { const p = r.P(x, SY), q = r.P(x, 60); b.beginPath(); b.moveTo(p.x, p.y); b.lineTo(q.x, q.y); b.stroke(); }
  b.fillStyle = 'rgba(60,35,18,0.35)'; for (let i = 0; i < 520; i++) { const x = DK + 0.5 + Math.floor(rng() * 110) * 0.55, y = SY + rng() * 80; const p = r.P(x, y), q = r.P(x + 0.55, y); b.fillRect(Math.round(Math.min(p.x, q.x)), Math.round(p.y), 2, 1); }
  b.fillStyle = 'rgba(255,230,190,0.12)'; for (let i = 0; i < 300; i++) { const p = r.P(DK + rng() * 70, SY + rng() * 80); b.fillRect(Math.round(p.x), Math.round(p.y), 3, 1); }
  // pool (tiled edge, water, chrome ladder) up against the superstructure, sun loungers beside it and along the rail
  const px0 = 1, px1 = 6.5, py0 = SY + 0.8, py1 = SY + 3.4; b.fillStyle = '#e8ecef'; wpoly(r, b, [[px0 - 0.4, py0 - 0.4], [px1 + 0.4, py0 - 0.4], [px1 + 0.4, py1 + 0.4], [px0 - 0.4, py1 + 0.4]], 0.6);
  b.fillStyle = night ? '#1a6a9a' : dusk ? '#4a7aba' : '#3cc4ec'; wpoly(r, b, [[px0, py0], [px1, py0], [px1, py1], [px0, py1]], 0.3);
  b.fillStyle = night ? 'rgba(120,220,255,0.6)' : 'rgba(255,255,255,0.7)'; for (let i = 0; i < 14; i++) { const p = r.P(px0 + 0.4 + rng() * (px1 - px0 - 0.8), py0 + 0.3 + rng() * (py1 - py0 - 0.6), 0.3); b.fillRect(Math.round(p.x), Math.round(p.y), 3, 1); }
  b.fillStyle = 'rgba(0,40,70,0.35)'; wpoly(r, b, [[px0, py0], [px1, py0], [px1, py0 + 0.35], [px0, py0 + 0.35]], 0.3);
  { const p = r.P(px1 - 0.4, py1 + 0.2, 0.6); b.fillStyle = '#d8dde4'; b.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 5, 1, 6); b.fillRect(Math.round(p.x) + 2, Math.round(p.y) - 5, 1, 6); b.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 5, 5, 1); }
  const lounger = (x, y, ang, col) => { const c = Math.cos(ang), s = Math.sin(ang); const L = (u, v, z) => [x + c * u - s * v, y + s * u + c * v, z];
    b.fillStyle = 'rgba(0,0,0,0.25)'; wpoly(r, b, [L(-0.9, -0.35, 0), L(0.9, -0.35, 0), L(0.9, 0.35, 0), L(-0.9, 0.35, 0)]);
    b.fillStyle = '#f2f2f2'; wpoly(r, b, [L(-0.9, -0.35, 2.5), L(0.5, -0.35, 2.5), L(0.5, 0.35, 2.5), L(-0.9, 0.35, 2.5)]); b.fillStyle = col; wpoly(r, b, [L(-0.8, -0.28, 2.9), L(0.45, -0.28, 2.9), L(0.45, 0.28, 2.9), L(-0.8, 0.28, 2.9)]);
    b.fillStyle = '#e4e4e4'; wpoly(r, b, [L(0.5, -0.35, 2.5), L(0.9, -0.35, 7), L(0.9, 0.35, 7), L(0.5, 0.35, 2.5)]); b.fillStyle = shade(col, -0.1); wpoly(r, b, [L(0.52, -0.28, 3), L(0.86, -0.28, 6.6), L(0.86, 0.28, 6.6), L(0.52, 0.28, 3)]); };
  for (let i = 0; i < 4; i++) lounger(8.5 + i * 1.3, SY + 1.4, Math.PI / 2, i % 2 ? '#2a6ad0' : '#f0f0f0');
  for (let i = 0; i < 5; i++) lounger(DK + 1.1, -8 + i * 3.2, 0, ['#2a6ad0', '#f0c040', '#2a6ad0', '#e05050', '#2a6ad0'][i]);
  // port rail at the deck edge: white posts, teak cap rail, two wires — the ocean beyond
  b.fillStyle = '#e8ecf2'; wpoly(r, b, [[DK - 0.45, SY], [DK, SY], [DK, 60], [DK - 0.45, 60]]); b.fillStyle = '#1d3f78'; wpoly(r, b, [[DK - 0.45, SY], [DK - 0.3, SY], [DK - 0.3, 60], [DK - 0.45, 60]]);
  for (let y = SY + 0.2; y < 60; y += 1.1) { const p = r.P(DK - 0.1, y, 0), q = r.P(DK - 0.1, y, 11); b.fillStyle = '#f4f6f8'; b.fillRect(Math.round(p.x), Math.round(q.y), 1, Math.round(p.y - q.y)); }
  wline(r, b, DK - 0.1, SY, DK - 0.1, 60, 4, 'rgba(230,236,244,0.85)', 0.6); wline(r, b, DK - 0.1, SY, DK - 0.1, 60, 7.5, 'rgba(230,236,244,0.85)', 0.6); wline(r, b, DK - 0.1, SY, DK - 0.1, 60, 11, '#8a5a30', 1.6);
  // superstructure: white face with window rows, navy stripe, orange lifeboats in davits, roof, funnel
  const SH = 24, S0 = DK, S1 = 60; b.fillStyle = night ? '#c8ccd4' : '#f4f6f8'; wpoly(r, b, [[S0, SY, 0], [S1, SY, 0], [S1, SY, SH], [S0, SY, SH]]);
  b.fillStyle = night ? '#d8dce4' : '#ffffff'; wpoly(r, b, [[S0, SY, SH], [S1, SY, SH], [S1, SY - 7, SH], [S0, SY - 7, SH]]);
  b.fillStyle = '#1d3f78'; wpoly(r, b, [[S0, SY, 3], [S1, SY, 3], [S1, SY, 5], [S0, SY, 5]]);
  for (let x = S0 + 0.6; x < S1; x += 0.9) for (const z of [9, 15, 20.5]) { b.fillStyle = night ? (rng() < 0.65 ? '#ffd98a' : '#283a5a') : '#3a5a86'; const p = r.P(x, SY, z); b.fillRect(Math.round(p.x), Math.round(p.y) - 2, 4, 3); }
  for (let x = S0 + 3; x < S1; x += 6.5) { const p = r.P(x, SY - 0.2, 12.5); b.fillStyle = '#9aa2ac'; b.fillRect(Math.round(p.x) - 1, Math.round(p.y) - 7, 1, 6); b.fillRect(Math.round(p.x) + 22, Math.round(p.y) + 4, 1, 6);
    b.fillStyle = '#ff7a1c'; const q = r.P(x + 2.2, SY - 0.2, 12.5); b.beginPath(); b.moveTo(p.x, p.y - 1); b.lineTo(q.x, q.y - 1); b.lineTo(q.x, q.y + 4); b.lineTo(p.x, p.y + 4); b.closePath(); b.fill(); b.fillStyle = '#ffffff'; b.fillRect(Math.round(p.x) + 2, Math.round(p.y) - 1, Math.round(q.x - p.x) - 3, 1); }
  // rooftop rail
  wline(r, b, S0, SY, S1, SY, SH + 4, 'rgba(240,244,248,0.9)', 0.6);
  // funnel on the roof (original livery: red with a white band, black top) + a wisp of smoke
  { const fx = -6, fy = SY - 1.8, fz = SH; const bot = r.P(fx, fy, fz), top = r.P(fx, fy, fz + 46); const w = 16;
    b.fillStyle = '#b8222a'; b.fillRect(Math.round(bot.x) - w / 2, Math.round(top.y), w, Math.round(bot.y - top.y)); b.fillStyle = '#8a161c'; b.fillRect(Math.round(bot.x) + w / 2 - 4, Math.round(top.y), 4, Math.round(bot.y - top.y));
    b.fillStyle = '#f4f4f4'; b.fillRect(Math.round(bot.x) - w / 2, Math.round(top.y) + 14, w, 6); b.fillStyle = '#16181c'; b.fillRect(Math.round(bot.x) - w / 2 - 1, Math.round(top.y) - 1, w + 2, 7);
    b.fillStyle = night ? 'rgba(90,90,100,0.45)' : 'rgba(210,210,215,0.6)'; for (let k = 0; k < 6; k++) { b.beginPath(); b.ellipse(Math.round(bot.x) - 4 - k * 7, Math.round(top.y) - 6 - k * 4, 6 + k, 3 + k * 0.6, 0, 0, 7); b.fill(); } }
}
/** ringside floor on the ship: teak planks inside the barricade */
export function shipFloor(r, b, A, G, floorP) { const rng = seeded(77); b.save(); b.beginPath(); floorP.forEach((v, i) => { const p = r.P(v.x, v.y, 0); i ? b.lineTo(p.x, p.y) : b.moveTo(p.x, p.y); }); b.closePath(); b.clip();
  b.strokeStyle = 'rgba(60,35,18,0.5)'; b.lineWidth = 0.5; for (let x = -20; x < 20; x += 0.55) { const p = r.P(x, -20), q = r.P(x, 20); b.beginPath(); b.moveTo(p.x, p.y); b.lineTo(q.x, q.y); b.stroke(); }
  b.fillStyle = 'rgba(60,35,18,0.4)'; for (let i = 0; i < 160; i++) { const x = -20 + Math.floor(rng() * 72) * 0.55, y = -20 + rng() * 40; const p = r.P(x, y), q = r.P(x + 0.55, y); b.fillRect(Math.round(Math.min(p.x, q.x)), Math.round(p.y), 2, 1); }
  b.restore(); }

export const EXTRA_VENUES = { baseball: { backdrop: ballparkBackdrop, floor: ballparkFloor }, cruise: { backdrop: shipBackdrop, floor: shipFloor },
  nxt: Object.assign({ light: (r, g, A, m, cheer, W, H) => r.nxtFx && r.nxtFx.light(r, g, A, m, cheer, W, H) }, NXT_VENUE), // nxt: own stage/ramp/light too (arena-tex dispatches)
  rumble26: Object.assign({ light: (r, g, A, m, cheer, W, H) => r.venueFx && r.venueFx.light(r, g, A, m, cheer, W, H) }, RUMBLE26_VENUE),
  ecw07: Object.assign({ light: (r, g, A, m, cheer, W, H) => r.ecwFx && r.ecwFx.light(r, g, A, m, cheer, W, H) }, ECW07_VENUE),
  wm24: Object.assign({ light: (r, g, A, m, cheer, W, H) => r.wm24Fx && r.wm24Fx.light(r, g, A, m, cheer, W, H) }, WM24_VENUE) }; // ecw07: own house/tunnel/aisle/light (render/ecw-arena.js) // rumble26: own sky/bowl/set/light
/** gentle roll of the ship (camera offset in design px) when the cruise venue's sway option is on */
export function venueSway(A, t) { return A && A.venue === 'cruise' && A.sway ? { x: Math.sin(t * 0.37) * 1.2, y: Math.sin(t * 0.61) * 2.2 } : null; }
