// Hand-authored PIXEL-ART championship belts (Phase 4 promotion packs). Every belt is drawn pixel by pixel from a small spec
// (`belt.pixel`) at its native resolution (BW×BH px) — original pixel art made in code, no images. The belt reference
// photos the owner supplied were used only as a guide for shape, colours and plate layout and are never shipped.
// pixelBeltBuffer(spec) is DOM-free (tests); pixelBeltCanvas(spec) returns a cached canvas; drawPixelBelt scales it with
// nearest-neighbour so it stays crisp from the 30-px waist belt up to the Champions-screen close-up.
export const BW = 128, BH = 44;
const METALS = {
  gold: ['#4a300a', '#7a5414', '#b8862a', '#dcae3e', '#f4d870', '#fff6c4'],
  silver: ['#2c3038', '#5a616c', '#939aa6', '#c2c8d2', '#e4e8ee', '#ffffff'],
  rose: ['#4a2618', '#7a4a34', '#b8805e', '#dcaa88', '#f2cfb4', '#fff2e6'],
  black: ['#08090b', '#16181c', '#262a31', '#3a3f48', '#5a606c', '#9aa0ac'],
  white: ['#6a6e76', '#9ea4ae', '#c8ccd4', '#e2e6ec', '#f4f6f8', '#ffffff'],
};
export const PIXEL_METALS = Object.keys(METALS);
// ---- 3×5 pixel font (original) ----
const F = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
  I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111', M: '1000111011101011000110001', N: '10011101101110011001', O: '01101001100110010110', P: '110101110100100',
  Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '1000110001101011010101010', X: '101101010101101',
  Y: '101101010010010', Z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110', 4: '101101111001001', 5: '111100110001110',
  6: '011100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001110', ' ': '000000000000000', '-': '000000111000000', '.': '000000000000010', "'": '010010000000000',
  '&': '010101010101011', '!': '010010010000010', '$': '011110010011110', '/': '001001010100100', ':': '000010000010000', '+': '000010111010000', '*': '101010101000000', '#': '101111101111101',
};
// tiny glyph bitmaps ('#' = fg, '+' = fg2, '.' = dark, ' ' = clear)
const GLYPH = {
  eagle: ['#     ###     #', '##   #####   ##', '### ####### ###', ' #############', '  ###########', '    #######', '     #####', '    ## # ##', '   #   #   #'],
  crown: ['#  #  #  #  #', '## ## # ## ##', '#############', '#+#+#+#+#+#+#', '#############'],
  wrestlers: [' #     # ', '###  ### ', ' ##### # ', '  ###  ##', ' # # #   ', '#  #  #  '],
  star: ['  #  ', '  #  ', '#####', ' ### ', '## ##'],
  skull: [' ### ', '#####', '#.#.#', '#####', ' # # '],
  wings: ['#        #', '##      ##', '###    ###', '####++####', ' ###++### ', '  ##++##  '],
  bolt: ['  ##', ' ## ', '####', ' ## ', '##  '],
  heart: ['## ##', '#####', ' ### ', '  #  '],
};
const FLAGS = { us: ['+++####', '+++....', '#######', '.......', '#######'], ca: ['#..+..#', '#.+++.#', '#..+..#', '#.....#', '#.....#'],
  gb: ['+.#.#.+', '.+.#.+.', '#######', '.+.#.+.', '+.#.#.+'], mx: ['+..#..#', '+.#*#.#', '+.***.#', '+..#..#', '+.....#'], jp: ['.......', '...#...', '..###..', '...#...', '.......'] };
const FLAG_COL = { us: ['#c8202c', '#1e3a8a', '#ffffff'], ca: ['#d01c28', '#d01c28', '#ffffff'], gb: ['#c8202c', '#1e3a8a', '#ffffff'], mx: ['#c8202c', '#0a7a3a', '#ffffff', '#8a5a20'], jp: ['#c8202c', '#c8202c', '#ffffff'] };

function hx(c) { const n = parseInt(String(c || '#000').slice(1, 7), 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function toHex(r, g, b) { return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }
function mix(a, b, t) { const A = hx(a), B = hx(b); return toHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); }
const dk = (c, t = 0.45) => mix(c, '#000000', t), lt = (c, t = 0.35) => mix(c, '#ffffff', t);

/** shape test in normalised plate coordinates (u,v in -1..1) */
function inside(shape, u, v, pts) {
  const au = Math.abs(u), av = Math.abs(v); if (au > 1.0001 || av > 1.0001) return false;
  switch (shape) {
    case 'round': case 'oval': case 'disc': return u * u + v * v <= 1.02;
    case 'hex': return au + 0.42 * av <= 1.0 && av <= 1;
    case 'tallhex': return av + 0.42 * au <= 1.0;
    case 'oct': return au + av <= 1.55;
    case 'shield': return v < 0.15 ? au <= 1 - (v < -0.85 ? (v + 0.85) * -1.2 : 0) : au <= (1 - v) / 0.85;
    case 'crest': { const topY = -0.78 - 0.22 * (1 - au) * (au < 0.35 ? 1 : 0.4); const botY = 0.8 + 0.2 * (1 - au); const side = 0.9 + 0.1 * Math.cos(Math.PI * v); return v >= topY && v <= botY && au <= side; }
    case 'wide': return au + av <= 1.72 && !(av > 0.86 && au < 0.18 && v < 0); // big plate with clipped corners + a notch on top
    case 'tv': return au ** 4 + av ** 4 <= 1;
    case 'square': return au ** 7 + av ** 7 <= 1;
    case 'tab': return au ** 5 + av ** 5 <= 1;
    case 'winged': return (u * u / 0.62 + v * v <= 1) || (v < 0.25 && v > -0.9 && au <= 1 - (v + 0.9) * 0.5 && au > 0.4 && (au - 0.4) < (0.25 - v) * 0.9);
    case 'usa': return poly(pts || USA, u, v);
    case 'poly': return poly(pts, u, v);
    default: return u * u + v * v <= 1;
  }
}
const USA = [[-1, -0.55], [-0.55, -0.6], [0.05, -0.55], [0.35, -0.7], [0.55, -0.45], [0.85, -0.85], [1, -0.65], [0.78, -0.2], [0.72, 0.15], [0.55, 0.3], [0.68, 0.95], [0.5, 0.95], [0.32, 0.45], [0.05, 0.5], [-0.1, 0.85], [-0.3, 0.55], [-0.62, 0.45], [-0.9, 0.12]];
function poly(P, x, y) { if (!P) return false; let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }

class Buf { constructor(w, h) { this.w = w; this.h = h; this.d = new Array(w * h).fill(null); }
  set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h && c) this.d[y * this.w + x] = c; }
  get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : null; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); } }

/** fill a metal plate of `shape` centred at cx,cy, w×h px, with outline, bevel, engraving and an inner rim */
function plate(B, cx, cy, w, h, shape, metal, o = {}) {
  const M = METALS[metal] || (Array.isArray(metal) ? metal : METALS.gold); const x0 = Math.round(cx - w / 2), y0 = Math.round(cy - h / 2);
  const m = []; for (let j = 0; j < h; j++) { m[j] = []; for (let i = 0; i < w; i++) m[j][i] = inside(shape, (i + 0.5 - w / 2) / (w / 2), (j + 0.5 - h / 2) / (h / 2), o.points); }
  const at = (i, j) => j >= 0 && j < h && i >= 0 && i < w && m[j][i];
  // distance to edge (chebyshev, up to 6)
  const D = m.map((r, j) => r.map((v, i) => { if (!v) return -1; for (let d = 1; d <= 6; d++) { for (let k = -d; k <= d; k++) if (!at(i + k, j - d) || !at(i + k, j + d) || !at(i - d, j + k) || !at(i + d, j + k)) return d - 1; } return 6; }));
  const rim = o.rim; // coloured outer band (e.g. a red-edged tag plate)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const d = D[j][i]; if (d < 0) continue; let c;
    const lit = (i - w / 2) / w + (j - h / 2) / h < 0; // top-left light
    if (d === 0) c = M[0];
    else if (rim && d <= (o.rimW || 1)) c = lit ? lt(rim, 0.15) : rim;
    else if (d === 1 || (rim && d === (o.rimW || 1) + 1)) c = lit ? M[5] : M[1];
    else if (d === 2) c = lit ? M[4] : M[2];
    else if (d === 4 && o.inner !== false) c = lit ? M[1] : M[4];
    else { const k = (i * 7 + j * 13 + ((i * j) % 5)) % 17; c = k === 0 ? M[4] : k === 5 ? M[1] : (i + j) % 9 === 0 ? M[2] : (i * 3 + j) % 13 === 0 ? M[5] : M[3]; }
    B.set(x0 + i, y0 + j, c); }
  if (o.face) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (D[j][i] >= (o.faceIn || 5)) B.set(x0 + i, y0 + j, (i + j) % 7 === 0 ? lt(o.face, 0.18) : o.face);
  return { x0, y0, w, h, M };
}
const gw = ch => ((F[ch] || F[' ']).length / 5); // 3 or 4 px wide glyphs
function textW(t, s = 1) { t = String(t || '').toUpperCase(); let w = 0; for (const ch of t) w += (gw(ch) + 1) * s; return Math.max(0, w - s); }
function text(B, t, cx, y, c, o = {}) { t = String(t || '').toUpperCase(); const s = o.scale || 1; const x0 = Math.round(cx - textW(t, s) / 2); const on = new Set(); const pts = [];
  let xx = x0; for (const ch of t) { const g = F[ch] || F[' ']; const W = g.length / 5; for (let r = 0; r < 5; r++) for (let q = 0; q < W; q++) if (g[r * W + q] === '1') for (let a = 0; a < s; a++) for (let b = 0; b < s; b++) { const X = xx + q * s + a, Y = y + r * s + b; on.add(X + ',' + Y); pts.push([X, Y, r * s + b]); } xx += (W + 1) * s; }
  if (o.outline) for (const [X, Y] of pts) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) if (!on.has((X + dx) + ',' + (Y + dy))) B.set(X + dx, Y + dy, o.outline);
  for (const [X, Y, ry] of pts) B.set(X, Y, o.grad && ry >= Math.ceil(5 * s / 2) ? o.grad : c);
  return textW(t, s); }
function glyph(B, name, cx, cy, c, c2, s = 1) { const G = GLYPH[name]; if (!G) return; const w = Math.max(...G.map(r => r.length)) * s, h = G.length * s; const x0 = Math.round(cx - w / 2), y0 = Math.round(cy - h / 2);
  G.forEach((row, r) => [...row].forEach((ch, q) => { const col = ch === '#' ? c : ch === '+' ? (c2 || dk(c)) : ch === '.' ? '#111111' : null; if (col) for (let a = 0; a < s; a++) for (let b = 0; b < s; b++) B.set(x0 + q * s + a, y0 + r * s + b, col); })); }
function flag(B, id, cx, cy) { const G = FLAGS[id]; if (!G) return; const C = FLAG_COL[id]; const x0 = Math.round(cx - 4), y0 = Math.round(cy - 3);
  B.rect(x0 - 1, y0 - 1, 9, 7, '#2a2a2a'); G.forEach((row, r) => [...row].forEach((ch, q) => B.set(x0 + q, y0 + r, ch === '#' ? C[0] : ch === '+' ? C[1] : ch === '*' ? (C[3] || C[0]) : C[2]))); }
function banner(B, cx, y, w, t, bg, fg, o = {}) { const h = 7, x0 = Math.round(cx - w / 2); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const edge = j === 0 || j === h - 1 || i === 0 || i === w - 1; const curve = o.arc ? Math.round(Math.abs(i - w / 2) / (w / 2) * o.arc) : 0;
    B.set(x0 + i, y + j + curve * (o.arcDown ? -1 : 1) * 0, null); B.set(x0 + i, y + j + (o.arc ? (o.arcDown ? curve : -curve) : 0), edge ? dk(bg, 0.5) : j === 1 ? lt(bg, 0.2) : bg); }
  // text follows the band (arched banners curve, letters stay upright)
  if (t) { const tw = textW(t); if (!o.arc) text(B, t, cx, y + 1, fg); else { const tt = String(t).toUpperCase(); let lx = Math.round(cx - tw / 2); for (let n = 0; n < tt.length; n++) { const cw = gw(tt[n]); const mx = lx + cw / 2; const curve = Math.round(Math.abs(mx - cx) / (w / 2) * o.arc); text(B, tt[n], mx, y + 1 + (o.arcDown ? curve : -curve), fg); lx += cw + 1; } } } }
function globe(B, cx, cy, r, sea, land, line) { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = i * i + j * j; if (d > r * r + r * 0.6) continue; const edge = d > (r - 1) * (r - 1);
    const nx = i / r, ny = j / r; const L = r < 6 ? (Math.abs(i) === Math.round(r * 0.5) || j === 0) && !edge : (Math.sin(nx * 4.1 + 1.3) + Math.cos(ny * 3.7 - nx * 2.1) > 0.75) || (Math.sin(nx * 2.3 - ny * 5) > 0.8 && nx > -0.2);
    B.set(cx + i, cy + j, edge ? (line || dk(sea, 0.5)) : r < 6 ? (L ? land : (i + j) < -r * 0.5 ? lt(sea, 0.25) : sea) : (i === 0 || j === 0 || Math.abs(i) === Math.round(r * 0.55)) && !L ? (line || dk(sea, 0.3)) : L ? land : (i + j) < -r * 0.6 ? lt(sea, 0.25) : sea); } }
function motif(B, mo, cx, cy, w, h, M) { if (!mo) return; const fg = mo.fg || M[0], bg = mo.bg;
  switch (mo.kind) {
    case 'globe': globe(B, cx, cy, Math.round(mo.r || Math.min(w, h) / 2 - 1), mo.sea || M[2], mo.land || M[4], mo.line); break;
    case 'logo': case 'text': { const s = mo.scale || (mo.kind === 'logo' ? 2 : 1); if (bg) { const tw = textW(mo.text, s) + 4; B.rect(Math.round(cx - tw / 2), Math.round(cy - 5 * s / 2) - 2, tw, 5 * s + 4, bg); }
      if (mo.swoosh) { const sw = Math.round(w * 0.95); for (let i = 0; i < sw; i++) { const x = Math.round(cx - sw / 2 + i); B.set(x, Math.round(cy), mo.swoosh); B.set(x, Math.round(cy) + 1, dk(mo.swoosh, 0.3)); } }
      text(B, mo.text, cx, Math.round(cy - 5 * s / 2), fg, { scale: s, outline: mo.outline === undefined ? dk(fg, 0.7) : mo.outline, grad: mo.grad }); break; }
    case 'crown': case 'eagle': case 'wrestlers': case 'star': case 'skull': case 'wings': case 'bolt': case 'heart': glyph(B, mo.kind, cx, cy, fg, mo.fg2, mo.scale || 1); break;
    case 'flag': flag(B, mo.flag, cx, cy); break;
    case 'x': { const s = Math.round(Math.min(w, h) / 2) - 1; for (let i = -s; i <= s; i++) for (const t of [0, 1]) { B.set(cx + i + t, cy + i, fg); B.set(cx + i + t, cy - i, fg); } break; }
    case 'portrait': { const rx = Math.round(w / 2), ry = Math.round(h / 2); for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) { const e = (i * i) / (rx * rx) + (j * j) / (ry * ry); if (e > 1.05) continue; B.set(cx + i, cy + j, e > 0.72 ? M[0] : j < -ry * 0.2 && e < 0.4 ? (mo.hair || '#5a3a20') : (mo.skin || '#d8a888')); } break; }
    case 'usa': for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (poly(USA, (i - w / 2) / (w / 2), (j - h / 2) / (h / 2))) B.set(cx - w / 2 + i, cy - h / 2 + j, (i + j) % 5 === 0 ? lt(fg, 0.2) : fg); break;
    case 'tag': for (const s of [-1, 1]) glyph(B, 'wrestlers', cx + s * 6, cy, fg, null, 1); break;
  } }
function gems(B, P, g, cx, cy, w, h) { if (!g || !g.n) return; for (let k = 0; k < g.n; k++) { const a = Math.PI * (1.12 + 0.76 * (g.n > 1 ? k / (g.n - 1) : 0.5)); const x = Math.round(cx + Math.cos(a) * w * 0.43), y = Math.round(cy + Math.sin(a) * h * 0.43);
  B.set(x, y, g.color); B.set(x + 1, y, dk(g.color, 0.3)); B.set(x, y + 1, dk(g.color, 0.3)); B.set(x + 1, y + 1, g.color); B.set(x, y, lt(g.color, 0.5)); } }

/** Render a pixel belt spec to a colour buffer {w,h,d:[hex|null]} (DOM-free). */
export function pixelBeltBuffer(S) {
  S = S || {}; const B = new Buf(BW, BH); const cy = Math.round(BH / 2); const strap = S.strap || '#1a1410'; const sh = S.strapH || 16;
  // strap: rounded ends, a lighter top edge, a stitch line, optional texture; slightly wider behind the plate
  for (let x = 1; x < BW - 1; x++) { const end = Math.min(x, BW - 1 - x); const cut = end < 4 ? 4 - end : 0; const swell = Math.max(0, 6 - Math.abs(x - BW / 2) / 6) | 0; const top = cy - sh / 2 + cut - (S.swell === false ? 0 : Math.min(3, swell)), bot = cy + sh / 2 - cut + (S.swell === false ? 0 : Math.min(3, swell));
    for (let y = top; y < bot; y++) { let c = y === top ? lt(strap, 0.28) : y === bot - 1 ? dk(strap, 0.55) : y === top + 1 ? lt(strap, 0.12) : strap;
      if (S.tex === 'croc' && y > top + 1 && y < bot - 1 && ((x >> 2) + (y >> 1)) % 3 === 0 && (x + y) % 2 === 0) c = dk(strap, 0.25);
      if (S.tex === 'snake' && y > top + 1 && y < bot - 1 && (x + (y % 2) * 2) % 4 === 0) c = lt(strap, 0.1);
      if (S.tex === 'glitter' && (x * 7 + y * 11) % 13 === 0) c = lt(strap, 0.45);
      if ((y === top + 2 || y === bot - 3) && x % 3 === 0 && end > 3) c = S.stitch || lt(strap, 0.4);
      B.set(x, y, c); } }
  // snaps on both ends
  for (const s of [0, 1]) for (let k = 0; k < 3; k++) { const x = s ? BW - 6 - k * 4 : 5 + k * 4; B.set(x, cy - 1, '#d8dce2'); B.set(x + 1, cy - 1, '#a0a6ae'); B.set(x, cy, '#a0a6ae'); B.set(x + 1, cy, '#6a7078'); }
  // side plates, listed from the centre outwards, mirrored left/right
  const P = S.plate || {}; const pw = P.w || 46, ph = P.h || 36; let off = pw / 2 + 2;
  for (const sp of (S.sides || [])) { const w = sp.w || 14, h = sp.h || 16; off += (sp.gap ?? 1) + w / 2;
    for (const s of [-1, 1]) { const cx = Math.round(BW / 2 + s * off); const R = plate(B, cx, cy, w, h, sp.shape || 'tab', sp.metal || S.metal || 'gold', { inner: w > 11, rim: sp.rim, face: sp.face, faceIn: sp.faceIn || 3 });
      const mo = sp.motif ? Object.assign({}, sp.motif) : null; if (mo && mo.kind === 'flag' && Array.isArray(mo.flags)) mo.flag = mo.flags[s < 0 ? 0 : 1] || mo.flags[0];
      motif(B, mo, cx, cy + (sp.my || 0), w - 4, h - 4, R.M); if (sp.label) text(B, sp.label, cx, cy + h / 2 - 6, sp.labelC || R.M[0]); }
    off += w / 2; }
  // centre plate
  const cx = BW / 2, pcy = cy + (P.dy || 0); const R = plate(B, cx, pcy, pw, ph, P.shape || 'oval', P.metal || S.metal || 'gold', { rim: P.rim, rimW: P.rimW, face: P.face, faceIn: P.faceIn, points: P.points });
  if (P.crest) motif(B, Object.assign({ fg: R.M[3], fg2: R.M[1] }, P.crest), cx, pcy - ph / 2 - (P.crest.dy || 1), pw, 8, R.M);
  if (P.mid) motif(B, P.mid, cx, pcy + (P.mid.dy || 0), pw - 8, ph - 16, R.M);
  if (P.top) banner(B, cx, pcy - ph / 2 + (P.top.y ?? 4), P.top.w || Math.min(pw - 8, textW(P.top.text) + 6), P.top.text, P.top.bg || R.M[0], P.top.fg || R.M[4], { arc: P.top.arc });
  if (P.bot) banner(B, cx, pcy + ph / 2 - (P.bot.y ?? 11), P.bot.w || Math.min(pw - 6, textW(P.bot.text) + 6), P.bot.text, P.bot.bg || R.M[0], P.bot.fg || R.M[4], { arc: P.bot.arc, arcDown: true });
  if (P.mid2) motif(B, P.mid2, cx + (P.mid2.dx || 0), pcy + (P.mid2.dy || 0), pw - 8, ph - 16, R.M);
  gems(B, P, P.gems, cx, pcy, pw, ph);
  if (S.placeholder) { text(B, '?', cx + pw / 2 - 5, pcy - ph / 2 + 3, '#ffffff', { outline: '#000000' }); }
  return B;
}
const cache = new Map();
/** cached native-resolution canvas for a pixel spec */
export function pixelBeltCanvas(spec) { const key = JSON.stringify(spec); let c = cache.get(key); if (c) return c; const B = pixelBeltBuffer(spec);
  c = document.createElement('canvas'); c.width = B.w; c.height = B.h; const g = c.getContext('2d'); const id = g.createImageData(B.w, B.h);
  for (let i = 0; i < B.d.length; i++) { const v = B.d[i]; if (!v) continue; const [r, gg, b] = hx(v); id.data[i * 4] = r; id.data[i * 4 + 1] = gg; id.data[i * 4 + 2] = b; id.data[i * 4 + 3] = 255; }
  g.putImageData(id, 0, 0); cache.set(key, c); return c; }
/** draw a pixel belt centred at cx,cy, `width` px wide (nearest-neighbour; integer scale when it is ≥ 1×) */
export function drawPixelBelt(g, spec, cx, cy, width, opts = {}) { const c = pixelBeltCanvas(spec); let s = width / c.width; if (s >= 1) s = Math.max(1, Math.floor(s + 0.02)); const w = c.width * s, h = c.height * s;
  const prev = g.imageSmoothingEnabled; g.imageSmoothingEnabled = s < 1; // downscaled thumbnails may smooth; anything at 1× or bigger stays pixel-sharp
  if (opts.plateOnly) { const pw = ((spec.plate || {}).w || 46) + 4; g.drawImage(c, (c.width - pw) / 2, 0, pw, c.height, cx - pw * s / 2, cy - h / 2, pw * s, h); }
  else g.drawImage(c, Math.round(cx - w / 2), Math.round(cy - h / 2), w, h); g.imageSmoothingEnabled = prev; }
