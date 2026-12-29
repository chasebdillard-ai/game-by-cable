// WrestleWorld 2027 — utilities. A GAME by Cable original. 100% original code.
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, k) => a + (b - a) * k;
export const ease = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const irnd = (a, b) => Math.floor(rnd(a, b + 1));
export const pick = arr => arr[Math.floor(Math.random() * arr.length)];
export const chance = p => Math.random() < p;
export const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
export const uid = (p = 'id') => p + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
export function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export function seeded(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
export const deepCopy = o => JSON.parse(JSON.stringify(o));
export function shade(hex, amt) { // amt -1..1
  let c = (hex || '#888888').replace('#', ''); if (c.length === 3) c = c.split('').map(x => x + x).join('');
  let r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  if (amt < 0) { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; } else { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
  return '#' + [r, g, b].map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
}
export function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') e.className = v; else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) e.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return e;
}
export function imgFromSrc(src) { return new Promise(res => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }); }
const imgCache = new Map();
export function cachedImg(src) { // sync accessor: returns image once loaded, else null (and starts loading)
  if (!src) return null; let e = imgCache.get(src);
  if (!e) { e = { img: new Image(), ok: false, cbs: [] }; e.img.onload = () => { e.ok = true; const c = e.cbs; e.cbs = []; c.forEach(f => { try { f(e.img); } catch (er) { } }); }; e.img.src = src; imgCache.set(src, e); }
  return e.ok ? e.img : null;
}
/** call cb once `src` has loaded (now if it already has) — used to rebuild cached ring layers when a logo arrives */
export function whenImg(src, cb) { if (!src || typeof Image === 'undefined') return; if (cachedImg(src)) return cb(); imgCache.get(src).cbs.push(cb); }
// downscale an uploaded image file to a dataURL (keeps localStorage small)
export function fileToDataURL(file, maxW = 256, maxH = 256) {
  return new Promise((res, rej) => {
    const r = new FileReader(); r.onerror = rej;
    r.onload = () => { const i = new Image(); i.onload = () => {
      const k = Math.min(1, maxW / i.width, maxH / i.height); const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(i.width * k)); c.height = Math.max(1, Math.round(i.height * k));
      c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); res(c.toDataURL('image/png'));
    }; i.onerror = rej; i.src = r.result; };
    r.readAsDataURL(file);
  });
}
