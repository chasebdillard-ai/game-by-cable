// Test doubles for Community Creations: in-memory Durable Object storage, tiny real PNGs, a fake Workers AI vision model.
import zlib from 'zlib';
export function memStorage() { const m = new Map(); return { m,
  async get(k) { return m.has(k) ? structuredClone(m.get(k)) : undefined; }, async put(k, v) { m.set(k, structuredClone(v)); }, async delete(k) { return m.delete(k); },
  async list({ prefix = '' } = {}) { return new Map([...m.entries()].filter(([k]) => k.startsWith(prefix)).sort(([a], [b]) => a < b ? -1 : 1).map(([k, v]) => [k, structuredClone(v)])); } }; }
export function png(r, g, b, w = 8, h = 8) { // a real (tiny) PNG
  const crc = buf => { let c, t = []; for (let k = 0; k < 256; k++) { c = k; for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[k] = c >>> 0; } c = 0xffffffff; for (const x of buf) c = t[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (ty, data) => { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(ty), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2; const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; }
  return 'data:image/png;base64,' + Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]).toString('base64'); }
export const SAFE = png(30, 140, 220), NUDE = png(250, 200, 180), GORE = png(200, 0, 0), ODD = png(1, 2, 3);
export function fakeAI(calls = []) { return { calls, async run(model, inp) { calls.push(model); const url = inp.messages[1].content[1].image_url.url;
  if (url === ODD) throw new Error('quota'); if (url === NUDE) return { response: '{"nudity": true, "sexual": true, "gore": false}' }; if (url === GORE) return { response: { nudity: false, sexual: false, gore: true } };
  return { response: 'Sure: {"nudity": false, "sexual": false, "gore": false}' }; } }; }
