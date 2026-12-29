// Belt contact sheet: every pixel belt of a pack side by side with its name, scaled ×SCALE, written as a PNG (no browser needed).
// node tools/belt-sheet.mjs <packId|all> [outDir] [scale]   → <outDir>/belts-<packId>.png
import fs from 'fs'; import zlib from 'zlib'; import path from 'path';
import { pixelBeltBuffer, BW, BH } from '../src/render/belt-pixel.js';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const F = { A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111', M: '1000111011101011000110001', N: '10011101101110011001', O: '01101001100110010110', P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '1000110001101011010101010', X: '101101010101101', Y: '101101010010010', Z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110', 4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001110', ' ': '000000000000000', '-': '000000111000000', '.': '000000000000010', "'": '010010000000000', '&': '010101010101011', '(': '010100100100010', ')': '010001001001010', ':': '000010000010000', '!': '010010010000010', '/': '001001010100100', '$': '011110010011110' };
function png(w, h, rgba) { const crc = (b) => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } let x = 0xffffffff; for (const v of b) x = t[(x ^ v) & 255] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6; ih[10] = ih[11] = ih[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]); }
const hx = c => { const n = parseInt(String(c).slice(1, 7), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export function sheet(pack, out, S = 4) {
  const belts = (pack.belts || []).filter(b => b.pixel); const cols = 2, cw = BW * S + 24, ch = BH * S + 44; const W = cw * cols, H = ch * Math.ceil(belts.length / cols) + 30;
  const img = Buffer.alloc(W * H * 4); const put = (x, y, c) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const [r, g, b] = hx(c); const i = (y * W + x) * 4; img[i] = r; img[i + 1] = g; img[i + 2] = b; img[i + 3] = 255; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) put(x, y, ((x >> 3) + (y >> 3)) % 2 ? '#3a3d44' : '#34373e');
  const txt = (t, x, y, c, s = 2) => { t = t.toUpperCase(); let xx = x; for (const ch of t) { const g = F[ch] || F[' ']; const W = g.length / 5; for (let r = 0; r < 5; r++) for (let q = 0; q < W; q++) if (g[r * W + q] === '1') for (let a = 0; a < s; a++) for (let b = 0; b < s; b++) put(xx + q * s + a, y + r * s + b, c); xx += (W + 1) * s; } };
  txt(`${pack.short || pack.id} BELTS - ORIGINAL PIXEL ART (${belts.length})`, 12, 10, '#ffd23c', 2);
  belts.forEach((b, k) => { const ox = (k % cols) * cw + 12, oy = Math.floor(k / cols) * ch + 30; const B = pixelBeltBuffer(b.pixel);
    for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) { const c = B.d[y * B.w + x]; if (!c) continue; for (let a = 0; a < S; a++) for (let q = 0; q < S; q++) put(ox + x * S + a, oy + y * S + q, c); }
    const tag = b.placeholder ? ' [PLACEHOLDER]' : b.artFlag ? ' [FLAG: ' + b.artFlag + ']' : ''; txt((b.name + tag).slice(0, 62), ox, oy + BH * S + 6, b.placeholder ? '#ff8a8a' : b.artFlag ? '#ffcf6a' : '#ffffff', 2);
    txt((b.teamSize === 3 ? 'TRIOS' : b.teamSize === 2 ? 'TAG' : 'SINGLES') + (b.women ? ' - WOMEN' : '') + ' - ' + ((b.holderNames || []).join(' & ') || 'VACANT'), ox, oy + BH * S + 20, '#b8c0cc', 2); });
  fs.mkdirSync(out, { recursive: true }); const f = path.join(out, `belts-${pack.id}.png`); fs.writeFileSync(f, png(W, H, img)); return f; }
if (process.argv[1] && process.argv[1].endsWith('belt-sheet.mjs')) {
  const id = process.argv[2] || 'all', out = process.argv[3] || '/tmp', S = +process.argv[4] || 4; const idx = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/packs/index.json'), 'utf8')).packs;
  for (const p of (id === 'all' ? idx : [id])) { const pack = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/packs', p, 'pack.json'), 'utf8')); if (!(pack.belts || []).some(b => b.pixel)) continue;
    for (const b of pack.belts) b.holderNames = (b.holders || []).map(h => ((pack.roster || []).find(w => w.id === h) || {}).name || h); console.log(sheet(pack, out, S)); } }
