// WWE Pack (DLC, owner Chase 2027-01-02) — ring art drawn from scratch as vector shapes (no WWE asset files are used or copied).
// Shapes are hand-drawn block letters/polygons matched by eye to the owner's reference photos (Hark workspace
// sources/wwe-raw-2026-ring, sources/wwe-smackdown-2026-ring; never committed). Rasterised with Playwright's Chromium to
// src/data/packs/wwe/ring/*.png.   Run: node tools/real-packs/wwe-art.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'); const OUT = path.join(ROOT, 'src/data/packs/wwe/ring'); fs.mkdirSync(OUT, { recursive: true });

// ---- block letters, cap height 100 (outer polygon + optional hole), x from 0 to w
const L = {
  S: { w: 90, p: [[14, 0], [90, 0], [90, 26], [30, 26], [30, 37], [76, 37], [90, 51], [90, 86], [76, 100], [0, 100], [0, 74], [60, 74], [60, 63], [14, 63], [0, 49], [0, 14]] },
  M: { w: 112, p: [[0, 100], [0, 0], [30, 0], [56, 36], [82, 0], [112, 0], [112, 100], [83, 100], [83, 46], [56, 82], [29, 46], [29, 100]] },
  A: { w: 98, p: [[31, 0], [67, 0], [98, 100], [69, 100], [63, 81], [35, 81], [29, 100], [0, 100]], h: [[49, 24], [58, 58], [40, 58]] },
  C: { w: 88, p: [[14, 0], [88, 0], [88, 26], [30, 26], [30, 74], [88, 74], [88, 100], [14, 100], [0, 86], [0, 14]] },
  K: { w: 96, p: [[0, 0], [29, 0], [29, 37], [62, 0], [96, 0], [53, 48], [96, 100], [61, 100], [29, 62], [29, 100], [0, 100]] },
  D: { w: 92, p: [[0, 0], [74, 0], [92, 18], [92, 82], [74, 100], [0, 100]], h: [[29, 26], [61, 26], [63, 29], [63, 71], [61, 74], [29, 74]] },
  O: { w: 92, p: [[14, 0], [78, 0], [92, 14], [92, 86], [78, 100], [14, 100], [0, 86], [0, 14]], h: [[29, 26], [63, 26], [63, 74], [29, 74]] },
  W: { w: 126, p: [[0, 0], [29, 0], [38, 60], [50, 20], [76, 20], [88, 60], [97, 0], [126, 0], [106, 100], [73, 100], [63, 64], [53, 100], [20, 100]] },
  N: { w: 96, p: [[0, 0], [29, 0], [67, 55], [67, 0], [96, 0], [96, 100], [67, 100], [29, 45], [29, 100], [0, 100]] }
};
const poly = (pts, dx, dy, sx = 1, sy = 1) => 'M' + pts.map(([x, y]) => (dx + x * sx).toFixed(1) + ',' + (dy + y * sy).toFixed(1)).join(' L') + ' Z';
function word(txt, x, y, size, gap = 8, sxk = 1) { let d = '', cx = x; const s = size / 100; for (const ch of txt) { const g = L[ch]; d += poly(g.p, cx, y, s * sxk, s) + (g.h ? ' ' + poly(g.h, cx, y, s * sxk, s) : ''); cx += (g.w + gap) * s * sxk; } return { d, w: cx - x - gap * s * sxk }; }
const wordW = (txt, size, gap = 8, sxk = 1) => [...txt].reduce((a, ch) => a + (L[ch].w + gap) * size / 100 * sxk, 0) - gap * size / 100 * sxk;

// ---- RAW (2019-26 design, ref IMG_2127): ultra-heavy white R A W in a slanted band between two red wedges
function rawLogo({ red = '#d4102a', white = '#ffffff' } = {}) {
  // letters drawn straight in a 680x176 box, then sheared (verticals stay vertical, tops/bottoms follow the slant) into the band
  const R = [[0, 0], [176, 0], [214, 30], [214, 74], [192, 92], [214, 176], [146, 176], [132, 104], [70, 104], [70, 176], [0, 176]], Rh = [[70, 40], [140, 40], [148, 48], [148, 58], [140, 66], [70, 66]];
  const A = [[262, 0], [352, 0], [440, 176], [366, 176], [352, 146], [266, 146], [252, 176], [178, 176]], Ah = [[307, 48], [334, 114], [282, 114]];
  const Wp = [[414, 0], [490, 0], [512, 110], [534, 40], [588, 40], [610, 110], [632, 0], [680, 0], [646, 176], [574, 176], [561, 122], [548, 176], [476, 176]];
  const k = -48 / 680; const top = [[0, 0], [680, 0], [680, 6], [0, 54]], bot = [[0, 246], [680, 198], [680, 260], [0, 260]];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="680" height="260" viewBox="0 0 680 260">
  <path d="${poly(top, 0, 0)}" fill="${red}"/><path d="${poly(bot, 0, 0)}" fill="${red}"/>
  <g transform="matrix(1,${k},0,1,0,62)" fill="${white}" fill-rule="evenodd"><path d="${poly(R, 0, 0)} ${poly(Rh, 0, 0)}"/><path d="${poly(A, 0, 0)} ${poly(Ah, 0, 0)}"/><path d="${poly(Wp, 0, 0)}"/></g></svg>`;
}
// ---- the company's W mark (ref: apron/barricade/turnbuckle marks in the photos): a big W whose middle peak rises high, a
// smaller W cut inside, and a swoosh under it (swoosh colour per brand: red RAW, white/blue SmackDown)
function wMark({ S = 240, white = '#ffffff', swoosh = '#d4102a' } = {}) {
  // heavy W; the middle peak rises to a notched point (the nested smaller W of the mark), a swoosh sweeps up under it to the right
  const outer = [[0, 0], [44, 0], [64, 104], [92, 30], [110, 52], [128, 30], [156, 104], [176, 0], [220, 0], [182, 162], [138, 162], [110, 84], [82, 162], [38, 162]];
  const sw = 'M28,176 C86,198 160,196 222,146 L232,158 C166,222 80,224 18,186 Z';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="-12 -16 250 250">
  <path d="${poly(outer, 0, 0)}" fill="${white}"/><path d="${sw}" fill="${swoosh}"/></svg>`;
}
// ---- SmackDown (2024-26 design, ref IMG_2128): SMACK (white) over DOWN (blue), italic heavy block letters, black plate, white rim
function sdLogo({ W = 760, H = 330, plate = true, white = '#ffffff', blue = '#2a6ee8', blue2 = '#5aa8ff' } = {}) {
  const sk = -14; const a = word('SMACK', 0, 0, 120, 10, 1.0), b = word('DOWN', 0, 0, 120, 10, 1.18);
  const w = Math.max(a.w, b.w); const ox = (W - w) / 2 + 18, oy = (H - 252) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#c8ccd6"/></linearGradient>
  <linearGradient id="g2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${blue2}"/><stop offset="1" stop-color="${blue}"/></linearGradient></defs>
  ${plate ? `<g transform="skewX(${sk}) translate(${H * 0.22},0)"><rect x="14" y="${oy - 22}" width="${W - 60}" height="${252 + 44}" rx="26" fill="#ffffff"/><rect x="24" y="${oy - 12}" width="${W - 80}" height="${252 + 24}" rx="18" fill="#05070c"/></g>` : ''}
  <g transform="translate(${ox},${oy}) skewX(${sk}) translate(${60},0)" fill-rule="evenodd">
   <path d="${a.d}" fill="${white === '#ffffff' ? 'url(#g1)' : white}" stroke="#0a0c12" stroke-width="3"/>
   <path d="${b.d}" transform="translate(${(a.w - b.w) / 2 - 20},132)" fill="${blue === 'none' ? white : 'url(#g2)'}" stroke="${plate ? '#ffffff' : '#0a0c12'}" stroke-width="4"/></g></svg>`;
}
// single-colour SmackDown for the blue canvas (big white print)
function sdMat({ W = 760, H = 300, c = '#ffffff' } = {}) { const a = word('SMACK', 0, 0, 120, 10), b = word('DOWN', 0, 0, 120, 10, 1.18); const ox = (W - Math.max(a.w, b.w)) / 2 + 30;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><g transform="translate(${ox},${(H - 252) / 2}) skewX(-14) translate(50,0)" fill="${c}" fill-rule="evenodd"><path d="${a.d}"/><path d="${b.d}" transform="translate(${(a.w - b.w) / 2 - 20},132)" fill="none" stroke="${c}" stroke-width="9"/></g></svg>`; }

const files = {
  'raw-logo.png': rawLogo(),
  'raw-logo-mat.png': rawLogo({ red: '#c01024', white: '#f2f2f2' }),
  'wwe-raw.png': wMark({ swoosh: '#d4102a' }),
  'wwe-white.png': wMark({ swoosh: '#ffffff' }),
  'wwe-sd.png': wMark({ swoosh: '#3a8cff' }),
  'smackdown-logo.png': sdLogo(),
  'smackdown-mat.png': sdMat()
};
const br = await chromium.launch(); const pg = await br.newPage();
for (const [f, svg] of Object.entries(files)) { const m = /width="(\d+)" height="(\d+)"/.exec(svg); await pg.setViewportSize({ width: +m[1], height: +m[2] });
  await pg.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`); await pg.locator('svg').screenshot({ path: path.join(OUT, f), omitBackground: true }); console.log('wrote', f); }
await br.close();
