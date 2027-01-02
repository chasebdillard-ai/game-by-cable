// WWE Pack — NXT Arena (2026) art, drawn from scratch as vector shapes (no WWE asset files are used or copied).
// Shapes are hand-drawn block letters matched by eye to the owner's reference photos (Hark workspace
// sources/wwe-nxt-2026-arena/IMG_2133-2139; never committed): the 2024-26 chrome NXT wordmark (silver letters, black keyline,
// silver outer frame), its one-colour mat print, and a white version for the LED walls.
// Rasterised with Playwright's Chromium to src/data/packs/wwe/nxt/*.png.   Run: node tools/real-packs/wwe-nxt-art.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'); const OUT = path.join(ROOT, 'src/data/packs/wwe/nxt'); fs.mkdirSync(OUT, { recursive: true });

// ---- heavy block letters, cap height 100; x from 0 to w. N's right stem runs into X's upper-left arm (the logo's interlock).
const N = [[0, 0], [31, 0], [70, 56], [70, 0], [100, 0], [100, 100], [69, 100], [30, 44], [30, 100], [0, 100]];
const X = [[0, 0], [36, 0], [58, 31], [80, 0], [116, 0], [76, 50], [116, 100], [80, 100], [58, 69], [36, 100], [0, 100], [40, 50]];
const T = [[0, 0], [104, 0], [104, 27], [67, 27], [67, 100], [37, 100], [37, 27], [0, 27]];
const GLYPHS = [[N, 100], [X, 116], [T, 104]];
const poly = (pts, dx, dy, s) => 'M' + pts.map(([x, y]) => (dx + x * s).toFixed(1) + ',' + (dy + y * s).toFixed(1)).join(' L') + ' Z';
function wordPaths(x, y, size, gap) { const s = size / 100; let cx = x; const out = []; for (const [g, w] of GLYPHS) { out.push(poly(g, cx, y, s)); cx += (w + gap) * s; } return { d: out, w: cx - x - gap * s }; }

/** chrome wordmark: silver outer frame + black keyline around the whole word, chrome-gradient letters with a bevel highlight */
function chrome({ W = 900, H = 330, size = 240 } = {}) {
  const gap = 6; const probe = wordPaths(0, 0, size, gap); const x = (W - probe.w) / 2, y = (H - size) / 2; const { d } = wordPaths(x, y, size, gap); const all = d.join(' ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
   <linearGradient id="ch" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="0.42" stop-color="#e9ebef"/><stop offset="0.5" stop-color="#b8bcc4"/><stop offset="0.62" stop-color="#eef0f4"/><stop offset="1" stop-color="#9aa0aa"/></linearGradient>
   <linearGradient id="fr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f5f7"/><stop offset="0.5" stop-color="#8d939c"/><stop offset="1" stop-color="#dfe2e7"/></linearGradient>
  </defs>
  <path d="${all}" fill="none" stroke="#0a0a0c" stroke-width="46" stroke-linejoin="miter" stroke-miterlimit="3"/>
  <path d="${all}" fill="none" stroke="url(#fr)" stroke-width="34" stroke-linejoin="miter" stroke-miterlimit="3"/>
  <path d="${all}" fill="none" stroke="#0a0a0c" stroke-width="16" stroke-linejoin="miter" stroke-miterlimit="3"/>
  <path d="${all}" fill="url(#ch)"/>
  <path d="${all}" fill="none" stroke="#ffffff" stroke-opacity="0.75" stroke-width="3" transform="translate(-1.5,-1.5)"/>
  <path d="${all}" fill="none" stroke="#5a5f68" stroke-opacity="0.8" stroke-width="2.5" transform="translate(1.5,1.5)"/>
 </svg>`;
}
/** one-colour print (mat canvas / LED): solid letters with a keyline frame, no gradient */
/** mat print: the frame keyline is cut OUT (transparent), so the canvas shows through between frame and letters */
function mat({ W = 900, H = 330, size = 240, c = '#8e9096' } = {}) {
  const gap = 6; const probe = wordPaths(0, 0, size, gap); const x = (W - probe.w) / 2, y = (H - size) / 2; const { d } = wordPaths(x, y, size, gap); const all = d.join(' ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs><mask id="m"><rect width="${W}" height="${H}" fill="#fff"/><path d="${all}" fill="none" stroke="#000" stroke-width="16" stroke-linejoin="miter" stroke-miterlimit="3"/></mask></defs>
  <g mask="url(#m)"><path d="${all}" fill="none" stroke="${c}" stroke-width="40" stroke-linejoin="miter" stroke-miterlimit="3"/><path d="${all}" fill="${c}"/></g></svg>`;
}

const files = {
  'nxt-logo.png': chrome(),
  'nxt-logo-mat.png': mat(),
  'nxt-logo-white.png': mat({ c: '#ffffff' })
};
const br = await chromium.launch(); const pg = await br.newPage();
for (const [f, svg] of Object.entries(files)) { const m = /width="(\d+)" height="(\d+)"/.exec(svg); await pg.setViewportSize({ width: +m[1], height: +m[2] });
  await pg.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`); await pg.locator('svg').screenshot({ path: path.join(OUT, f), omitBackground: true }); console.log('wrote', f); }
await br.close();
