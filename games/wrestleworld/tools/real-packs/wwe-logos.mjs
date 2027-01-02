// WWE Pack (DLC) — the OFFICIAL WWE logos (owner Chase, 2027-01-02: "just use the actual WWE logo, that drawn one looks way off";
// this replaces the self-drawn vectors for the WWE Pack only). Sources (see src/data/packs/wwe/SOURCES.md):
//   wwe-logo-src/raw-2025.svg        Wikimedia Commons File:WWE_RAW_Logo_2025.svg (from WWE.com)   — RAW (2025-26) + the WWE "scratch" W mark (2021+) inside it
//   wwe-logo-src/smackdown-2024.svg  Wikimedia Commons File:WWE_SmackDown_(2024)_Logo.svg           — SmackDown (Sept 2024+)
//   wwe-logo-src/rr2026-riyadh.png   wwe.com/f/2025/12/Royal_Rumble_Riyadh_Logo_2026.png            — Royal Rumble 2026 (Riyadh)
//   wwe-logo-src/royal-rumble-2022.png  en.wikipedia File:Royal_Rumble_logo_(2022).png (WWE.com)   — Royal Rumble standard logo (2017-26 design)
//   NXT: the official 2024 NXT logo already in data/packs/wwe/nxt/ (Commons File:WWE_NXT_2024_Logo.svg).
// Nothing is redrawn: the vector paths are the files' own; we only drop the 30 % drop-shadow bitmaps, crop to the artwork, take the
// W-mark group out on its own, and make one-colour prints (fill swap) for pads and the blue SmackDown canvas.
// Writes src/data/packs/wwe/logos/*.svg|png (shared assets; helper src/data/packs/wwe/logos.js) and refreshes the legacy
// src/data/packs/wwe/ring/*.png names other WWE rings already point at.      Run: node tools/real-packs/wwe-logos.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'); const SRC = path.join(ROOT, 'tools/real-packs/wwe-logo-src');
const OUT = path.join(ROOT, 'src/data/packs/wwe/logos'), RING = path.join(ROOT, 'src/data/packs/wwe/ring'); fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(RING, { recursive: true });

const clean = s => s.replace(/<\?xml[^>]*>/, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<sodipodi:namedview[\s\S]*?(\/>|<\/sodipodi:namedview>)/g, '').replace(/<metadata[\s\S]*?<\/metadata>/g, '');
const RAWSVG = clean(fs.readFileSync(path.join(SRC, 'raw-2025.svg'), 'utf8')), SDSVG = clean(fs.readFileSync(path.join(SRC, 'smackdown-2024.svg'), 'utf8'));
const W_SWOOSH = 'path7501', W_GROUP = 'g7526', SHADOWS = ['image7505', 'image7513'], SD_PLATE = 'path7617';

// jobs: src svg, ids to hide, keep = only this group, css = fill overrides; width = PNG width
const JOBS = [
  { f: 'wwe-w', svg: RAWSVG, keep: W_GROUP, hide: SHADOWS, css: `#${W_SWOOSH}{fill:#d8030f!important}`, W: 512, vec: true },        // official colours: white W, red swoosh
  { f: 'wwe-w-white', svg: RAWSVG, keep: W_GROUP, hide: [...SHADOWS, W_SWOOSH], css: '', W: 512 },                                // one-colour white W (swoosh left off: in one colour it fuses into the W) — turnbuckle pads, LED columns
  { f: 'wwe-w-blue', svg: SDSVG, keep: W_GROUP, hide: SHADOWS, css: '', W: 512 },                                                    // white W, blue swoosh (the SmackDown lockup's own)
  { f: 'raw', svg: RAWSVG, hide: SHADOWS, css: '', W: 1024, vec: true },                                                             // RAW lockup (W over RAW)
  { f: 'raw-word', svg: RAWSVG, hide: [...SHADOWS, W_GROUP], css: '', W: 1024 },                                                    // RAW without the W (skirts, canvas, LED)
  { f: 'smackdown', svg: SDSVG, hide: SHADOWS, css: '', W: 1024, vec: true },                                                        // SmackDown lockup
  { f: 'smackdown-word', svg: SDSVG, hide: [...SHADOWS, W_GROUP], css: '', W: 1024 },                                               // SmackDown without the W (skirts, LED)
  { f: 'smackdown-white', svg: SDSVG, hide: [...SHADOWS, W_GROUP, SD_PLATE], css: 'path,polygon{fill:#ffffff!important;stroke:none!important}', W: 1024 } // one-colour print (blue canvas)
];
const br = await chromium.launch(); const pg = await br.newPage({ viewport: { width: 1400, height: 900 } });
for (const J of JOBS) {
  await pg.setContent(`<html><head><style>html,body{margin:0;background:transparent}${J.css}</style></head><body>${J.svg}</body></html>`);
  const box = await pg.evaluate(({ hide, keep }) => { const svg = document.querySelector('svg');
    for (const id of hide || []) { const e = document.getElementById(id); if (e) e.remove(); }
    if (keep) { let k = document.getElementById(keep); while (k && k !== svg) { const par = k.parentNode; for (const c of [...par.children]) if (c !== k && !['defs', 'style'].includes(c.tagName)) c.remove(); k = par; } }
    // bbox of the artwork in the root's user units (strokes included: pad by the widest stroke)
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const inv = svg.getScreenCTM().inverse();
    for (const el of svg.querySelectorAll('path,polygon,rect,image')) { const cs = getComputedStyle(el); if (cs.display === 'none' || el.closest('[style*="display:none"]')) continue; if (cs.fill === 'none' && cs.stroke === 'none') continue;
      const b = el.getBBox(); if (!b.width && !b.height) continue; const m = inv.multiply(el.getScreenCTM()); const sw = cs.stroke !== 'none' ? parseFloat(cs.strokeWidth) / 2 : 0;
      for (const [x, y] of [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]]) { const px = m.a * x + m.c * y + m.e, py = m.b * x + m.d * y + m.f; x0 = Math.min(x0, px - sw); y0 = Math.min(y0, py - sw); x1 = Math.max(x1, px + sw); y1 = Math.max(y1, py + sw); } }
    const pad = (x1 - x0) * 0.01; x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
    svg.setAttribute('viewBox', `${x0} ${y0} ${x1 - x0} ${y1 - y0}`); svg.removeAttribute('enable-background'); return { x0, y0, w: x1 - x0, h: y1 - y0 }; }, J);
  const H = Math.round(J.W * box.h / box.w);
  await pg.evaluate(({ W, H }) => { const svg = document.querySelector('svg'); svg.setAttribute('width', W); svg.setAttribute('height', H); svg.style.display = 'block'; }, { W: J.W, H });
  await pg.locator('svg').screenshot({ path: path.join(OUT, J.f + '.png'), omitBackground: true });
  if (J.vec) { const s = await pg.evaluate(() => { const svg = document.querySelector('svg'); svg.removeAttribute('width'); svg.removeAttribute('height'); svg.removeAttribute('style'); for (const a of [...svg.attributes]) if (/^(sodipodi|inkscape):/.test(a.name)) svg.removeAttribute(a.name); return svg.outerHTML; });
    fs.writeFileSync(path.join(OUT, J.f + '.svg'), '<?xml version="1.0" encoding="UTF-8"?>\n<!-- Official WWE logo (trademark of WWE). Source: see data/packs/wwe/SOURCES.md. Cropped, drop-shadow bitmaps removed; paths unchanged. -->\n' + s.replace(/\s(sodipodi|inkscape):[\w-]+="[^"]*"/g, '')); }
  console.log('wrote', J.f, J.W + 'x' + H);
}
// Royal Rumble (raster originals): trimmed + resized, not redrawn
for (const [f, src, W] of [['royal-rumble', 'rr2026-riyadh.png', 1024], ['royal-rumble-classic', 'royal-rumble-2022.png', 512]]) {
  const b64 = fs.readFileSync(path.join(SRC, src)).toString('base64');
  await pg.setContent(`<html><body style="margin:0;background:transparent"><canvas id=c></canvas><img id=i src="data:image/png;base64,${b64}"></body></html>`); await pg.waitForFunction(() => document.getElementById('i').complete);
  const url = await pg.evaluate((W) => { const i = document.getElementById('i'); const t = document.createElement('canvas'); t.width = i.naturalWidth; t.height = i.naturalHeight; const g = t.getContext('2d'); g.drawImage(i, 0, 0);
    const d = g.getImageData(0, 0, t.width, t.height).data; let x0 = t.width, y0 = t.height, x1 = 0, y1 = 0; for (let y = 0; y < t.height; y++) for (let x = 0; x < t.width; x++) if (d[(y * t.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, s = Math.min(1, W / w); const o = document.createElement('canvas'); o.width = Math.round(w * s); o.height = Math.round(h * s); const og = o.getContext('2d'); og.imageSmoothingQuality = 'high'; og.drawImage(t, x0, y0, w, h, 0, 0, o.width, o.height); return o.toDataURL('image/png'); }, W);
  fs.writeFileSync(path.join(OUT, f + '.png'), Buffer.from(url.split(',')[1], 'base64')); console.log('wrote', f);
}
await br.close();
// legacy names (RAW/SmackDown rings and other WWE rings point at ring/*.png): now copies of the official files
for (const [to, from] of [['raw-logo', 'raw-word'], ['raw-logo-mat', 'raw-word'], ['wwe-raw', 'wwe-w'], ['wwe-white', 'wwe-w-white'], ['wwe-sd', 'wwe-w-blue'], ['smackdown-logo', 'smackdown-word'], ['smackdown-mat', 'smackdown-white']])
  fs.copyFileSync(path.join(OUT, from + '.png'), path.join(RING, to + '.png'));
fs.copyFileSync(path.join(OUT, 'wwe-w.png'), path.join(ROOT, 'src/data/packs/wwe/logo.png')); // the pack's own logo (menus, podium, DLC screen)
console.log('ring/*.png + pack logo.png refreshed from logos/');
