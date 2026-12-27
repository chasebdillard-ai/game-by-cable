import * as THREE from 'three';
import { plain, canvasTex } from './materials';
import type { Anim, CharKey } from './characters';

// Phase 11 walk-in venues: the furnishing, practical lamps, shopkeepers and adult patrons of the
// six outer venues and Garment Mile Clothiers, plus their street storefronts (display windows,
// gilt window lettering, fascia signs, awnings, neon). Everything is built in the room's local
// frame (x along the facade, z inward from the doorway wall, y up from the floor) by interiors.ts.

type Col = number;
export interface FurnishCtx {
  g: THREE.Group; fy: number; W: number; D: number; H: number;
  x0: number; x1: number; z0: number; z1: number; quality: number;
  box: (b: 'wood' | 'paint' | 'metal' | 'fabric', x: number, y: number, z: number, hx: number, hy: number, hz: number, col?: Col, rot?: number) => void;
  solid: (x: number, y: number, z: number, hx: number, hy: number, hz: number) => void;
  counter: (z: number, from: number, to: number, col?: Col, top?: Col) => void;
  shelf: (x: number, z: number, hw: number, along: 'x' | 'z', rows?: number, goods?: boolean) => void;
  stool: (x: number, z: number) => void;
  table: (x: number, z: number, r?: number) => void;
  chair: (x: number, z: number, rot?: number) => void;
  shopI: (x: number, z: number, label: string, r?: number) => void;
  keeper: (x: number, z: number, key: CharKey, yaw?: number) => void;
  patron: (p: PatronSpec) => void;
  /** Place a scanned Poly Haven model (base at y above the floor). Returns false if it isn't loaded. */
  scan?: (key: string, x: number, y: number, z: number, yaw?: number, s?: number | [number, number, number], tint?: number) => boolean;
  scanH?: (key: string, x: number, y: number, z: number, h: number, yaw?: number, tint?: number) => boolean;
  /** Register a practical lamp position (local, y above floor) for the shared interior light pool. */
  light?: (x: number, y: number, z: number) => void;
}
export interface PatronSpec { x: number; z: number; yaw: number; k: CharKey; anim: Anim; dy?: number; punch?: boolean; kit?: boolean }

const matCache = new Map<string, THREE.Material>();
const pm = (c: Col, r = 0.6, m = 0, emissive?: Col, ei = 1) => {
  const key = `${c}|${r}|${m}|${emissive}|${ei}`;
  let mt = matCache.get(key);
  if (!mt) { mt = emissive !== undefined ? new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive, emissiveIntensity: ei }) : plain(c, r, m, {}, false); matCache.set(key, mt); }
  return mt;
};
const geoBox = new THREE.BoxGeometry(1, 1, 1);
const geoCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);
const geoSph = new THREE.SphereGeometry(0.5, 14, 10);

function M(ctx: FurnishCtx, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0, cast = false) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, ctx.fy + y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz);
  m.castShadow = cast && ctx.quality >= 2; m.receiveShadow = true;
  ctx.g.add(m); return m;
}
const cube = (ctx: FurnishCtx, mat: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0) => M(ctx, geoBox, mat, x, y, z, sx, sy, sz, ry);
const cyl = (ctx: FurnishCtx, mat: THREE.Material, x: number, y: number, z: number, r: number, h: number, rx = 0, rz = 0) => M(ctx, geoCyl, mat, x, y, z, r * 2, h, r * 2, 0, rx, rz);

/** Flat textured plane facing -z (toward the doorway) or a given yaw. */
function panel(ctx: FurnishCtx, tex: THREE.Texture, x: number, y: number, z: number, w: number, h: number, ry = Math.PI, emissive = 0, transparent = false) {
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, transparent, alphaTest: transparent ? 0.05 : 0, emissive: emissive ? 0xffffff : 0x000000, emissiveMap: emissive ? tex : null, emissiveIntensity: emissive });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, ctx.fy + y, z); m.rotation.y = ry; ctx.g.add(m); return m;
}
function textTex(w: number, h: number, bg: string, border: string, lines: [string, string, string][], align: CanvasTextAlign = 'center') {
  return canvasTex(w, h, (c, cw, ch) => {
    if (bg) { c.fillStyle = bg; c.fillRect(0, 0, cw, ch); } else c.clearRect(0, 0, cw, ch);
    if (border) { c.strokeStyle = border; c.lineWidth = Math.max(4, cw / 90); c.strokeRect(c.lineWidth, c.lineWidth, cw - c.lineWidth * 2, ch - c.lineWidth * 2); }
    c.textAlign = align; c.textBaseline = 'middle';
    const n = lines.length;
    lines.forEach(([txt, font, col], i) => { c.font = font; c.fillStyle = col; c.fillText(txt, align === 'center' ? cw / 2 : cw * 0.08, ch * (i + 0.5 + (n === 1 ? 0 : 0.1)) / (n + (n === 1 ? 0 : 0.2)), cw * 0.9); });
  });
}
const chalk = (title: string, rows: string[]) => canvasTex(320, 400, (c, w, h) => {
  c.fillStyle = '#1d2421'; c.fillRect(0, 0, w, h);
  c.globalAlpha = 0.08; for (let i = 0; i < 300; i++) { c.fillStyle = '#fff'; c.fillRect(Math.random() * w, Math.random() * h, 6, 1); } c.globalAlpha = 1;
  c.strokeStyle = '#7a5434'; c.lineWidth = 14; c.strokeRect(7, 7, w - 14, h - 14);
  c.fillStyle = '#f3ecd8'; c.textAlign = 'center'; c.font = 'bold 30px Georgia, serif'; c.fillText(title, w / 2, 52, w - 40);
  c.font = '21px "Courier New", monospace'; c.textAlign = 'left';
  rows.forEach((r, i) => c.fillText(r, 28, 104 + i * 40, w - 50));
});
const poster = (top: string, mid: string, bot: string, bg: string, fg: string, accent: string) => canvasTex(200, 300, (c, w, h) => {
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  c.fillStyle = accent; c.fillRect(0, h * 0.36, w, h * 0.3);
  c.fillStyle = fg; c.textAlign = 'center';
  c.font = 'bold 26px Georgia, serif'; c.fillText(top, w / 2, 50, w - 20);
  c.font = 'bold 34px Impact, Arial Black, sans-serif'; c.fillStyle = bg; c.fillText(mid, w / 2, h * 0.52, w - 16);
  c.fillStyle = fg; c.font = '18px Georgia, serif'; c.fillText(bot, w / 2, h - 40, w - 20);
  c.globalAlpha = 0.12; c.fillStyle = '#000'; for (let i = 0; i < 80; i++) c.fillRect(Math.random() * w, Math.random() * h, 3, 3);
});

// ---------- per-venue looks ----------
export const VENUE_LOOK: Record<string, { wall: Col; wain: Col; wainH: number; floor: 'wood' | 'tile'; floorTint: Col; frame: Col; sign: string; sub: string; glass: string }> = {
  trattoria: { wall: 0xe6cfa6, wain: 0x4a2c1c, wainH: 1.05, floor: 'tile', floorTint: 0xd6a77c, frame: 0x5a1a16, sign: 'TRATTORIA DA MARCO', sub: 'Cucina Calabrese', glass: 'Da Marco · Cucina Calabrese' },
  tavern: { wall: 0x2c4434, wain: 0x3a2418, wainH: 1.25, floor: 'wood', floorTint: 0x9c7a5a, frame: 0x1d3a26, sign: "O'MALLEY'S TAVERN", sub: 'Ales · Spirits · Since 1922', glass: "O'Malley's · Draught Ale" },
  jazzbar: { wall: 0x1d2236, wain: 0x4a1622, wainH: 1.0, floor: 'wood', floorTint: 0x6e4a36, frame: 0x101624, sign: 'THE BLUE NOTE', sub: 'Live Jazz Nightly', glass: 'The Blue Note · Live Jazz' },
  pawn: { wall: 0x9a8a68, wain: 0x3e3022, wainH: 0.95, floor: 'wood', floorTint: 0x8e7556, frame: 0x16181a, sign: 'CIVIC PAWN & FENCE', sub: 'Loans · Bought & Sold', glass: 'Loans · Jewelry · Radios' },
  gym: { wall: 0xb9ab92, wain: 0x2e4436, wainH: 1.2, floor: 'wood', floorTint: 0xc4a47c, frame: 0x6a1c18, sign: 'IRON SAINT BOXING', sub: 'Club & Gymnasium · Est. 1931', glass: 'Iron Saint · Boxing Club' },
  garment: { wall: 0xdccfb6, wain: 0x4a3238, wainH: 0.95, floor: 'wood', floorTint: 0xa88a66, frame: 0x3c2230, sign: 'GARMENT MILE CLOTHIERS', sub: 'Ready-to-Wear · Alterations', glass: 'Clothiers · Ready-to-Wear' },
  marina: { wall: 0xc4d0c6, wain: 0x2f5a5a, wainH: 0.9, floor: 'wood', floorTint: 0xa08a6c, frame: 0x1f4e52, sign: 'HARBOR BAIT & CHARTER', sub: 'Live Bait · Tackle · Charters', glass: 'Bait · Tackle · Charters' },
};

/** Storefront drawn on the outside of the doorway wall (local z <= 0), plus the window reveals. */
export function buildStorefront(ctx: FurnishCtx, kind: string, signColor: string, DW: number, DH: number, glassMat: THREE.Material) {
  const L = VENUE_LOOK[kind]; if (!L) return;
  const { W, H } = ctx;
  const frame = pm(L.frame, 0.45, 0.05);
  const brass = pm(0xc29a4c, 0.28, 0.9);
  const kick = pm(0x241a14, 0.55, 0.1);
  const sill = 0.78, head = Math.min(2.75, H - 0.35);
  const sides: [number, number][] = [[-W / 2 + 0.35, -DW - 0.12], [DW + 0.12, W / 2 - 0.35]];
  // pilasters at both ends of the front and beside the door
  for (const px of [-W / 2 + 0.17, W / 2 - 0.17]) cube(ctx, frame, px, H / 2 + 0.1, -0.08, 0.34, H + 0.2, 0.2);
  for (const px of [-DW - 0.06, DW + 0.06]) cube(ctx, frame, px, DH / 2, -0.06, 0.12, DH, 0.14);
  cube(ctx, frame, 0, DH + 0.06, -0.06, DW * 2 + 0.24, 0.12, 0.14); // door head
  // transom light over the door
  const tr = new THREE.Mesh(new THREE.PlaneGeometry(DW * 2, Math.max(0.1, head - DH - 0.14)), glassMat); tr.position.set(0, ctx.fy + (DH + 0.12 + head) / 2, -0.02); tr.rotation.y = Math.PI; ctx.g.add(tr);
  for (const [a, b] of sides) {
    const w = b - a, cx = (a + b) / 2;
    cube(ctx, kick, cx, sill / 2, -0.06, w, sill, 0.12);                      // panelled kickplate
    for (let i = 0; i < Math.max(1, Math.round(w / 1.1)); i++) { const n = Math.max(1, Math.round(w / 1.1)); cube(ctx, frame, a + (i + 0.5) * (w / n), sill / 2, -0.125, w / n - 0.14, sill - 0.2, 0.02); }
    cube(ctx, brass, cx, sill + 0.02, -0.1, w + 0.04, 0.04, 0.16);           // brass sill rail
    cube(ctx, frame, cx, head + 0.04, -0.07, w + 0.04, 0.08, 0.14);          // window head
    const n = Math.max(2, Math.round(w / 1.4));
    for (let i = 1; i < n; i++) cube(ctx, frame, a + (i / n) * w, (sill + head) / 2, -0.06, 0.06, head - sill, 0.08); // mullions
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(w, head - sill), glassMat); gl.position.set(cx, ctx.fy + (sill + head) / 2, -0.03); gl.rotation.y = Math.PI; ctx.g.add(gl);
    // gilt window lettering, readable from the street
    const gilt = canvasTex(512, 96, (c, cw, ch) => { c.clearRect(0, 0, cw, ch); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'italic bold 44px Georgia, serif'; c.lineWidth = 5; c.strokeStyle = 'rgba(40,24,8,0.85)'; c.strokeText(L.glass, cw / 2, ch / 2, cw - 30); const gr = c.createLinearGradient(0, 20, 0, 76); gr.addColorStop(0, '#fff1c0'); gr.addColorStop(0.5, '#d9a441'); gr.addColorStop(1, '#8a5a1c'); c.fillStyle = gr; c.fillText(L.glass, cw / 2, ch / 2, cw - 30); });
    const gm = new THREE.MeshStandardMaterial({ map: gilt, transparent: true, alphaTest: 0.08, roughness: 0.3, metalness: 0.6, emissive: 0x3a2408, emissiveMap: gilt, emissiveIntensity: 0.4 });
    const gp = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w - 0.3, 2.6), Math.min(w - 0.3, 2.6) * 0.19), gm); gp.position.set(cx, ctx.fy + head - 0.55, -0.045); gp.rotation.y = Math.PI; ctx.g.add(gp);
    // reveals (wall thickness) so the window reads as set into masonry
    cube(ctx, pm(0xcfc6b4, 0.8), cx, sill - 0.02, 0.15, w, 0.04, 0.3);
  }
  // fascia sign board across the full front, lit from below by brass gooseneck lamps
  const signTex = textTex(1024, 128, '#15110e', signColor, [[L.sign, 'bold 66px Georgia, serif', '#f6ecd6']]);
  const sb = panel(ctx, signTex, 0, H + 0.33, -0.16, W - 0.7, 0.62, Math.PI, 0.55);
  sb.castShadow = false;
  cube(ctx, frame, 0, H + 0.33, -0.1, W - 0.5, 0.78, 0.1);
  cube(ctx, frame, 0, H - 0.05, -0.2, W - 0.3, 0.1, 0.32); // cornice ledge
  const lampHead = pm(0xffe6b0, 0.3, 0, 0xffc870, 1.6);
  for (let i = 0; i < 3; i++) { const lx = -W / 2 + 0.9 + i * ((W - 1.8) / 2); cyl(ctx, brass, lx, H + 0.78, -0.42, 0.015, 0.5, Math.PI / 2.4); M(ctx, new THREE.ConeGeometry(0.13, 0.16, 12, 1, true), brass, lx, H + 0.82, -0.62, 1, 1, 1, 0, Math.PI); cyl(ctx, lampHead, lx, H + 0.76, -0.62, 0.07, 0.02); }
  // per-venue street dressing
  if (kind === 'trattoria' || kind === 'garment' || kind === 'marina') {
    const stripes = kind === 'trattoria' ? ['#b8241c', '#f2e6cc'] : kind === 'garment' ? ['#5c2a4e', '#efe4d6'] : ['#1f6a6c', '#f0ebe0'];
    const at = canvasTex(256, 64, (c, cw, ch) => { for (let i = 0; i < 16; i++) { c.fillStyle = stripes[i % 2]; c.fillRect(i * cw / 16, 0, cw / 16 + 1, ch); } c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(0, ch - 10, cw, 10); });
    at.wrapS = THREE.RepeatWrapping; at.repeat.set(Math.round(W / 2), 1);
    const am = new THREE.MeshStandardMaterial({ map: at, roughness: 0.9, side: THREE.DoubleSide });
    const aw = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.6, 1.5), am); aw.position.set(0, ctx.fy + head + 0.62, -0.68); aw.rotation.set(-Math.PI / 2 + 0.55, Math.PI, 0); aw.castShadow = ctx.quality >= 1; ctx.g.add(aw);
    const val = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.6, 0.24), am); val.position.set(0, ctx.fy + head - 0.02, -1.36); val.rotation.y = Math.PI; ctx.g.add(val);
    if (kind === 'trattoria') for (const tx of [-W / 2 + 1.4, W / 2 - 1.4]) { // sidewalk café pair
      cyl(ctx, pm(0x1c1c1c, 0.4, 0.8), tx, 0.37, -1.2, 0.03, 0.74); cyl(ctx, pm(0xeae2d0, 0.5), tx, 0.75, -1.2, 0.34, 0.03);
      for (const s of [-0.55, 0.55]) { cyl(ctx, pm(0x1c1c1c, 0.4, 0.8), tx + s, 0.23, -1.2, 0.02, 0.46); cyl(ctx, pm(0x2a2a2a, 0.5, 0.6), tx + s, 0.47, -1.2, 0.2, 0.03); }
    }
  }
  if (kind === 'jazzbar') { // vertical neon blade sign + marquee bulbs
    const nt = canvasTex(96, 512, (c, cw, ch) => { c.fillStyle = '#0a0d1a'; c.fillRect(0, 0, cw, ch); c.strokeStyle = '#5d9eff'; c.lineWidth = 6; c.strokeRect(6, 6, cw - 12, ch - 12); c.fillStyle = '#bfe0ff'; c.shadowColor = '#5d9eff'; c.shadowBlur = 18; c.font = 'bold 54px Georgia, serif'; c.textAlign = 'center'; 'JAZZ'.split('').forEach((l, i) => c.fillText(l, cw / 2, 100 + i * 100)); });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 0.6), new THREE.MeshStandardMaterial({ map: nt, emissive: 0xffffff, emissiveMap: nt, emissiveIntensity: 1.3 }));
    blade.position.set(-W / 2 + 0.9, ctx.fy + H + 0.6, -0.65); blade.rotation.y = Math.PI / 2; ctx.g.add(blade);
    const bulb = pm(0xfff4d6, 0.3, 0, 0xffd27a, 2.2);
    for (let i = 0; i < 18; i++) M(ctx, geoSph, bulb, -W / 2 + 1.5 + i * ((W - 3) / 17), H - 0.02, -0.3, 0.07, 0.07, 0.07);
  }
  if (kind === 'pawn') { // the three gilt balls of the pawnbroker on a wrought bracket
    cyl(ctx, pm(0x1a1a1a, 0.4, 0.8), -W / 2 + 0.9, H + 0.9, -0.55, 0.025, 1.1, Math.PI / 2);
    const gold = pm(0xd8a840, 0.22, 0.95);
    for (const [bx, by] of [[-0.22, 0], [0.22, 0], [0, -0.36]]) M(ctx, geoSph, gold, -W / 2 + 0.9 + bx, H + 0.5 + by, -1.0, 0.32, 0.32, 0.32);
    const bars = pm(0x1a1a1a, 0.45, 0.85); // security bars on the display windows
    for (const [a, b] of sides) for (let x = a + 0.12; x < b; x += 0.16) cyl(ctx, bars, x, (sill + head) / 2, -0.16, 0.012, head - sill);
  }
  if (kind === 'tavern' || kind === 'gym') { // hanging painted blade sign on a scrolled iron bracket
    const bt = kind === 'tavern' ? textTex(256, 192, '#1d3a26', '#d8b45a', [["O'MALLEY'S", 'bold 40px Georgia, serif', '#f2e4bc'], ['ALE HOUSE', 'bold 30px Georgia, serif', '#d8b45a']]) : textTex(256, 192, '#6a1c18', '#efe2c4', [['IRON SAINT', 'bold 40px Georgia, serif', '#f6ead0'], ['BOXING CLUB', 'bold 28px Georgia, serif', '#efe2c4']]);
    cyl(ctx, pm(0x1a1a1a, 0.4, 0.8), W / 2 - 0.9, H + 0.95, -0.6, 0.025, 1.2, Math.PI / 2);
    const sbm = new THREE.MeshStandardMaterial({ map: bt, roughness: 0.7 });
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.75, 1.0), [pm(0x2a1a10), pm(0x2a1a10), pm(0x2a1a10), pm(0x2a1a10), sbm, sbm]);
    s1.position.set(W / 2 - 0.9, ctx.fy + H + 0.48, -0.95); s1.rotation.y = Math.PI / 2; ctx.g.add(s1);
  }
}

/** Interior furnishing for the venue kinds. */
export function furnishVenue(kind: string, ctx: FurnishCtx) {
  const { x0, x1, z0, z1, H, W, D } = ctx;
  const wine = [0x2a4a22, 0x4a1418, 0x1e2a1a, 0x5a3a12];
  const candleM = pm(0xffe4aa, 0.3, 0, 0xff9e38, 2.4);
  const china = pm(0xf2eee4, 0.25, 0.05);
  const brass = pm(0xc29a4c, 0.28, 0.9);
  const chrome = pm(0xdfe3e6, 0.14, 0.95);
  const dark = pm(0x1a1412, 0.5, 0.1);
  const pendant = (x: number, z: number, col: Col = 0xffd28a, shade: Col = 0x2c4a32) => {
    cyl(ctx, brass, x, H - 0.3, z, 0.008, 0.6);
    M(ctx, new THREE.ConeGeometry(0.26, 0.2, 16, 1, true), pm(shade, 0.45, 0.4), x, H - 0.66, z, 1, 1, 1);
    M(ctx, geoSph, pm(0xfff3dc, 0.3, 0, col, 1.8), x, H - 0.73, z, 0.12, 0.12, 0.12);
    ctx.light?.(x, H - 0.95, z);
  };
  const frameArt = (x: number, y: number, z: number, ry: number, w: number, h: number, tex: THREE.Texture) => {
    const fr = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.04), pm(0x3a2614, 0.5, 0.2)); fr.position.set(x, ctx.fy + y, z); fr.rotation.y = ry; ctx.g.add(fr);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
    p.position.set(x + Math.sin(ry) * 0.025, ctx.fy + y, z + Math.cos(ry) * 0.025); p.rotation.y = ry; ctx.g.add(p);
  };
  const photo = (seed: number) => canvasTex(96, 120, (c, w, h) => { c.fillStyle = '#e8e0cc'; c.fillRect(0, 0, w, h); const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#8a8478'); gr.addColorStop(1, '#3a362e'); c.fillStyle = gr; c.fillRect(8, 8, w - 16, h - 30); c.fillStyle = '#26231e'; c.beginPath(); c.arc(w / 2 + (seed % 3 - 1) * 10, h * 0.38, 14, 0, Math.PI * 2); c.fill(); c.fillRect(w / 2 - 18 + (seed % 3 - 1) * 10, h * 0.5, 36, 40); });
  const bottles = (x: number, y: number, z: number, n: number, dx: number, along: 'x' | 'z' = 'x') => {
    for (let i = 0; i < n; i++) {
      const c = [0x8a4a18, 0x2b5e2e, 0x6e1820, 0xd8b048, 0x3a2418, 0x9fb8c0][(i * 7 + Math.round(x * 3)) % 6];
      const bm = pm(c, 0.1, 0.1, 0x221006, 0.35);
      const bx = along === 'x' ? x + i * dx : x, bz = along === 'z' ? z + i * dx : z;
      cyl(ctx, bm, bx, y + 0.12, bz, 0.035, 0.24); cyl(ctx, bm, bx, y + 0.28, bz, 0.012, 0.09);
    }
  };
  const seatedAt = (tx: number, tz: number, side: number, k: CharKey) => ctx.patron({ x: tx + side * 0.62, z: tz, yaw: -side * Math.PI / 2, k, anim: 'Sit', dy: -0.08 });

  switch (kind) {
    case 'trattoria': {
      // open kitchen: counter, wood-fired brick oven with a live glow, copper pans, hanging salumi
      ctx.counter(z1 - 1.7, x0 + 0.6, x1 - 3.2, 0x4a2a1a, 0xe9e2d2);
      const ovX = x1 - 1.45, ovZ = z1 - 1.35;
      M(ctx, new THREE.SphereGeometry(1.15, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), pm(0x9a4a32, 0.9), ovX, 1.0, ovZ, 1, 0.85, 1, 0, 0, 0, true);
      cube(ctx, pm(0xb0a290, 0.85), ovX, 0.5, ovZ, 2.4, 1.0, 2.2); ctx.solid(ovX, 0.9, ovZ, 1.2, 0.9, 1.1);
      M(ctx, new THREE.CircleGeometry(0.42, 16, 0, Math.PI), pm(0x1a0804, 0.9, 0, 0xff6a1a, 2.6), ovX - 0.05, 1.02, ovZ - 1.13, 1, 1, 1, Math.PI);
      for (let i = 0; i < 6; i++) M(ctx, geoSph, pm(0x2a0a04, 0.9, 0, 0xff8a2a, 3.2), ovX - 0.25 + i * 0.1, 1.06, ovZ - 0.95, 0.07, 0.04, 0.06);
      cube(ctx, pm(0x4a4440, 0.8), ovX, 2.35, ovZ + 0.3, 0.5, 2.6, 0.5); // flue
      for (let i = 0; i < 5; i++) { const px = x0 + 1.0 + i * 0.55; cyl(ctx, pm(0xb8693a, 0.3, 0.9), px, 2.35, z1 - 1.75, 0.13 + (i % 2) * 0.04, 0.12); cyl(ctx, dark, px, 2.62, z1 - 1.75, 0.008, 0.42); }
      cube(ctx, dark, x0 + 2.1, 2.85, z1 - 1.75, 3.0, 0.05, 0.05); // pot rail
      for (let i = 0; i < 4; i++) { cyl(ctx, pm(0x7a2e22, 0.8), x1 - 3.6 + i * 0.22, 2.6, z1 - 0.7, 0.05, 0.42); cyl(ctx, dark, x1 - 3.6 + i * 0.22, 2.95, z1 - 0.7, 0.005, 0.3); }
      // wine wall: lattice rack behind the counter
      cube(ctx, pm(0x3e2416, 0.7), x0 + 2.2, 1.6, z1 - 0.18, 3.4, 2.2, 0.3);
      for (let r = 0; r < 6; r++) for (let c = 0; c < 12; c++) cyl(ctx, pm(wine[(r + c) % 4], 0.12, 0.1), x0 + 0.65 + c * 0.28, 0.72 + r * 0.33, z1 - 0.12, 0.045, 0.3, Math.PI / 2);
      // dining room: gingham tables, chianti fiaschi, candles, bread, plates
      const ging = canvasTex(64, 64, (c, w, h) => { c.fillStyle = '#f4efe4'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(178,30,26,0.55)'; for (let i = 0; i < 8; i += 2) { c.fillRect(i * 8, 0, 8, h); c.fillRect(0, i * 8, w, 8); } });
      ging.wrapS = ging.wrapT = THREE.RepeatWrapping; ging.repeat.set(3, 3);
      const clothM = new THREE.MeshStandardMaterial({ map: ging, roughness: 0.92 });
      const tables: [number, number][] = [[-3.5, z0 + 1.7], [2.6, z0 + 1.7], [-3.5, z0 + 4.3], [0, z0 + 4.5], [2.6, z0 + 4.3]];
      tables.forEach(([tx, tz], i) => {
        ctx.table(tx, tz, 0.42);
        const cl = M(ctx, new THREE.BoxGeometry(1, 1, 1), clothM, tx, 0.69, tz, 0.98, 0.12, 0.98); cl.castShadow = ctx.quality >= 2;
        cyl(ctx, pm(0x4a1a18, 0.12, 0.1, 0x200404, 0.3), tx - 0.12, 0.9, tz + 0.1, 0.075, 0.18); cyl(ctx, pm(0xc8a868, 0.9), tx - 0.12, 0.84, tz + 0.1, 0.085, 0.08); // fiasco in straw
        cyl(ctx, pm(0x4a1a18, 0.12, 0.1), tx - 0.12, 1.05, tz + 0.1, 0.018, 0.14);
        cyl(ctx, pm(0xf6f0e0, 0.6), tx + 0.15, 0.85, tz - 0.05, 0.022, 0.12); M(ctx, geoSph, candleM, tx + 0.15, 0.93, tz - 0.05, 0.03, 0.05, 0.03);
        for (const s of [-1, 1]) { cyl(ctx, china, tx + s * 0.25, 0.765, tz, 0.13, 0.015); ctx.chair(tx + s * 0.7, tz, s > 0 ? -Math.PI / 2 : Math.PI / 2); }
        if (i % 2 === 0) M(ctx, new THREE.CapsuleGeometry(0.06, 0.2, 4, 8), pm(0xc28a46, 0.8), tx, 0.8, tz - 0.25, 1, 1, 1, 0, 0, Math.PI / 2);
      });
      seatedAt(tables[0][0], tables[0][1], -1, 'Suit_Female'); seatedAt(tables[0][0], tables[0][1], 1, 'Suit_Male');
      seatedAt(tables[3][0], tables[3][1], 1, 'OldClassy_Male');
      seatedAt(tables[1][0], tables[1][1], -1, 'Casual2_Female');
      ctx.patron({ x: 2.6, z: z0 + 3.0, yaw: Math.PI * 0.75, k: 'Casual_Male', anim: 'Talk' }); // waiter
      panel(ctx, chalk('DA MARCO', ['Linguine vongole  .85', 'Pollo cacciatora 1.10', 'Braciole         1.25', 'Pizza margherita  .60', 'Cannoli           .20', 'Chianti, glass    .35', 'Espresso          .10']), x0 + 0.04, 1.85, z1 - 3.4, 1.0, 1.25, Math.PI / 2);
      for (let i = 0; i < 4; i++) frameArt(x1 - 0.04, 1.75 + (i % 2) * 0.55, z0 + 1.2 + Math.floor(i / 2) * 0.8 + (i % 2) * 0.15, -Math.PI / 2, 0.32, 0.4, photo(i));
      for (const [px, pz] of tables) pendant(px, pz, 0xffc87a, 0x8a3a22);
      if (!ctx.scanH?.('potted_plant_01', x1 - 0.5, 0, z0 + 0.7, 1.45, 0.6)) { M(ctx, new THREE.DodecahedronGeometry(0.35, 1), pm(0x3a6a34, 0.9), x1 - 0.5, 0.75, z0 + 0.7, 1, 1.4, 1); cyl(ctx, pm(0xa05234, 0.85), x1 - 0.5, 0.22, z0 + 0.7, 0.24, 0.44); }
      ctx.keeper(x0 + 2.4, z1 - 0.95, 'OldClassy_Male');
      ctx.shopI(x0 + 2.4, z1 - 2.5, 'Order from Marco (dinner & wine)', 1.8);
      break;
    }
    case 'tavern': {
      // long mahogany bar across the back with brass foot rail, taps and a mirrored back bar
      const barZ = z1 - 2.0;
      ctx.counter(barZ, x0 + 0.5, x1 - 2.4, 0x3a1c10, 0x5a2c18);
      cyl(ctx, brass, (x0 + 0.5 + x1 - 2.4) / 2, 0.2, barZ - 0.42, 0.025, (x1 - 2.4) - (x0 + 0.5), 0, Math.PI / 2);
      for (let x = x0 + 1.0; x < x1 - 2.6; x += 0.85) { ctx.stool(x, barZ - 0.75); }
      for (let i = 0; i < 4; i++) { const tx = -0.8 + i * 0.32; cyl(ctx, brass, tx, 1.25, barZ + 0.05, 0.025, 0.42); M(ctx, geoSph, pm(0xeee8d8, 0.3), tx, 1.5, barZ + 0.05, 0.05, 0.08, 0.05); }
      cube(ctx, pm(0x2a140c, 0.5), (x0 + x1 - 2) / 2, 1.7, z1 - 0.22, x1 - x0 - 2.4, 2.6, 0.2);
      cube(ctx, pm(0xb9c6cc, 0.04, 1.0), (x0 + x1 - 2) / 2, 1.9, z1 - 0.33, x1 - x0 - 3.6, 0.9, 0.02); // back-bar mirror
      for (let r = 0; r < 2; r++) { cube(ctx, pm(0x3a1c10, 0.5), (x0 + x1 - 2) / 2, 0.95 + r * 1.55, z1 - 0.42, x1 - x0 - 3.2, 0.05, 0.3); bottles(x0 + 1.0, 0.98 + r * 1.55, z1 - 0.42, 22, 0.28); }
      const neon = textTex(512, 96, '', '', [["O'Malley's", 'italic bold 70px Georgia, serif', '#8dffb0']]);
      panel(ctx, neon, (x0 + x1 - 2) / 2, 3.0, z1 - 0.34, 2.6, 0.5, Math.PI, 1.6, true);
      // stone hearth with a live fire on the right wall
      const hz = z0 + 4.2;
      cube(ctx, pm(0x8a8070, 0.9), x1 - 0.35, 1.1, hz, 0.7, 2.2, 2.0); ctx.solid(x1 - 0.35, 1.1, hz, 0.35, 1.1, 1.0);
      cube(ctx, pm(0x120a06, 0.9), x1 - 0.68, 0.55, hz, 0.06, 0.9, 1.1);
      cube(ctx, pm(0x3a2010, 0.7), x1 - 0.7, 1.32, hz, 0.25, 0.1, 2.3); // mantel
      for (let i = 0; i < 7; i++) M(ctx, geoSph, pm(0x2a0a04, 0.9, 0, i % 2 ? 0xff7a1a : 0xffb040, 3.0), x1 - 0.75, 0.22 + (i % 3) * 0.12, hz - 0.35 + i * 0.11, 0.1, 0.14 + (i % 3) * 0.06, 0.08);
      cyl(ctx, pm(0x3a2416, 0.9), x1 - 0.8, 0.12, hz, 0.06, 0.8, 0, 0, );
      // dartboard + chalk score slate on the left wall, high-backed booths by the window
      M(ctx, new THREE.CylinderGeometry(0.23, 0.23, 0.04, 24), pm(0x1c1a16, 0.8), x0 + 0.05, 1.73, z0 + 3.6, 1, 1, 1, 0, 0, Math.PI / 2);
      M(ctx, new THREE.CylinderGeometry(0.17, 0.17, 0.045, 24), pm(0x2e6a3a, 0.8), x0 + 0.06, 1.73, z0 + 3.6, 1, 1, 1, 0, 0, Math.PI / 2);
      M(ctx, new THREE.CylinderGeometry(0.03, 0.03, 0.05, 12), pm(0xb82222, 0.6), x0 + 0.07, 1.73, z0 + 3.6, 1, 1, 1, 0, 0, Math.PI / 2);
      panel(ctx, chalk('DARTS', ['MICK    301', 'SEAMUS  245', 'PADDY   188']), x0 + 0.04, 1.75, z0 + 4.6, 0.55, 0.7, Math.PI / 2);
      for (const bz of [z0 + 1.2, z0 + 2.9]) {
        cube(ctx, pm(0x3a1c10, 0.55), x1 - 1.2, 0.55, bz - 0.6, 1.6, 1.1, 0.12); cube(ctx, pm(0x3a1c10, 0.55), x1 - 1.2, 0.55, bz + 0.6, 1.6, 1.1, 0.12);
        cube(ctx, pm(0x6a1e1a, 0.9), x1 - 1.2, 0.45, bz - 0.42, 1.5, 0.1, 0.36); cube(ctx, pm(0x6a1e1a, 0.9), x1 - 1.2, 0.45, bz + 0.42, 1.5, 0.1, 0.36);
        ctx.table(x1 - 1.2, bz, 0.32); ctx.solid(x1 - 1.2, 0.55, bz, 0.8, 0.55, 0.7);
        bottles(x1 - 1.35, 0.77, bz, 2, 0.3);
      }
      // whiskey-barrel standing tables
      for (const [bx, bz] of [[x0 + 1.6, z0 + 1.6], [x0 + 3.6, z0 + 2.4]]) { if (!ctx.scanH?.('wine_barrel_01', bx, 0, bz, 1.0, bx)) { M(ctx, new THREE.CylinderGeometry(0.34, 0.34, 1.0, 16), pm(0x6a4424, 0.8), bx, 0.5, bz, 1, 1, 1, 0, 0, 0, true); for (const h of [0.15, 0.85]) cyl(ctx, pm(0x2a2a2a, 0.5, 0.7), bx, h, bz, 0.355, 0.05); } ctx.solid(bx, 0.5, bz, 0.34, 0.5, 0.34); cyl(ctx, pm(0xd8a030, 0.15, 0.1), bx + 0.1, 1.08, bz, 0.04, 0.14); }
      for (const [px, pz] of [[x0 + 2.0, z0 + 2.0], [0.5, barZ - 0.4], [x1 - 1.2, z0 + 2.0]]) pendant(px, pz, 0xffc070, 0x1d3a26);
      for (let i = 0; i < 3; i++) frameArt(x0 + 0.04, 2.0, z0 + 1.0 + i * 0.9 - (i === 2 ? 0 : 0), Math.PI / 2, 0.45, 0.35, photo(i + 4));
      ctx.patron({ x: x0 + 1.0, z: barZ - 0.8, yaw: 0, k: 'Worker_Male', anim: 'Sit', dy: -0.1 });
      ctx.patron({ x: x0 + 2.7, z: barZ - 0.8, yaw: 0, k: 'Casual_Male', anim: 'Sit', dy: -0.1 });
      ctx.patron({ x: x0 + 1.9, z: z0 + 3.6, yaw: -Math.PI / 2, k: 'Suit_Male', anim: 'Look' });
      ctx.patron({ x: x0 + 3.6, z: z0 + 1.55, yaw: Math.PI * 0.85, k: 'Casual2_Female', anim: 'Talk' });
      ctx.keeper(0.3, z1 - 1.2, 'Worker_Male');
      ctx.shopI(0.3, barZ - 0.95, "Lean on the bar (O'Malley's)", 1.8);
      break;
    }
    case 'jazzbar': {
      // stage across the back with velvet curtain folds, a grand piano, upright bass, drum kit and mic
      const sz = z1 - 2.2;
      cube(ctx, pm(0x2a1610, 0.6), 0, 0.15, sz, W - 3.6, 0.3, 3.6); ctx.solid(0, 0.15, sz, (W - 3.6) / 2, 0.15, 1.8);
      cube(ctx, brass, 0, 0.29, sz - 1.8, W - 3.6, 0.03, 0.04);
      for (let i = 0; i < 26; i++) { const fx = -(W - 3.6) / 2 + i * ((W - 3.6) / 25); cube(ctx, pm(i % 2 ? 0x1a2a5c : 0x22346e, 0.95), fx, H / 2, z1 - 0.2, 0.26, H, 0.12 + (i % 3) * 0.05); }
      // grand piano: curved case from an extruded shape, lid prop, legs, keys
      const ps = new THREE.Shape(); ps.moveTo(0, 0); ps.lineTo(1.45, 0); ps.lineTo(1.45, 0.55); ps.bezierCurveTo(1.45, 1.6, 0.6, 1.0, 0.35, 1.9); ps.lineTo(0, 1.9); ps.lineTo(0, 0);
      const pg = new THREE.ExtrudeGeometry(ps, { depth: 0.32, bevelEnabled: false }); pg.rotateX(Math.PI / 2);
      const pianoM = pm(0x0c0a0a, 0.12, 0.2);
      const pianoX = -2.4, pianoZ = sz - 1.0;
      M(ctx, pg, pianoM, pianoX - 0.72, 1.02, pianoZ, 1, 1, 1, 0, 0, 0, true);
      const lid = M(ctx, pg, pianoM, pianoX - 0.72, 1.04, pianoZ, 1, 0.08, 1); lid.rotation.z = -0.5; lid.position.x += 0.02;
      for (const [lx, lz] of [[0.1, 0.1], [1.3, 0.2], [0.3, 1.7]]) cyl(ctx, pianoM, pianoX - 0.72 + lx, 0.6, pianoZ + lz, 0.05, 0.6);
      cube(ctx, pm(0xf2ecdc, 0.35), pianoX, 0.98, pianoZ - 0.05, 1.3, 0.04, 0.2); cube(ctx, pianoM, pianoX, 0.62, pianoZ - 0.4, 0.7, 0.06, 0.32);
      // upright bass leaning on its stand
      const bass = pm(0x7a3a1a, 0.35, 0.1);
      M(ctx, geoSph, bass, 0.4, 1.0, sz - 0.4, 0.62, 0.95, 0.26, 0, 0, 0.12); M(ctx, geoSph, bass, 0.36, 1.5, sz - 0.4, 0.5, 0.6, 0.24, 0, 0, 0.12);
      cyl(ctx, dark, 0.24, 2.15, sz - 0.4, 0.03, 0.9, 0, 0.12);
      // drum kit with brass cymbals
      const drumX = 2.4;
      cyl(ctx, pm(0x8a1a1a, 0.4, 0.2), drumX, 0.6, sz - 0.2, 0.32, 0.4, Math.PI / 2);
      for (const [dx, dz, r] of [[-0.45, -0.4, 0.17], [0.45, -0.4, 0.19], [0, -0.75, 0.16]]) { cyl(ctx, pm(0xece6da, 0.4), drumX + dx, 0.75, sz + dz, r, 0.22); cyl(ctx, chrome, drumX + dx, 0.45, sz + dz, 0.012, 0.6); }
      for (const [dx, dz, y] of [[-0.75, -0.2, 1.25], [0.75, -0.1, 1.35]]) { cyl(ctx, chrome, drumX + dx, y / 2 + 0.2, sz + dz, 0.012, y); cyl(ctx, pm(0xd8a840, 0.2, 0.95), drumX + dx, y + 0.25, sz + dz, 0.3, 0.008); }
      cyl(ctx, chrome, -0.6, 0.95, sz - 1.4, 0.012, 1.4); M(ctx, geoSph, chrome, -0.6, 1.66, sz - 1.4, 0.07, 0.09, 0.07);
      // spotlight pools: additive cones from the ceiling onto the performers
      const coneM = new THREE.MeshBasicMaterial({ color: 0x9cc4ff, transparent: true, opacity: 0.075, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      for (const [cx, cz] of [[pianoX, pianoZ], [-0.6, sz - 1.3], [0.4, sz - 0.4]]) { const cn = M(ctx, new THREE.ConeGeometry(0.9, H - 0.2, 20, 1, true), coneM, cx, (H - 0.2) / 2 + 0.05, cz); cn.renderOrder = 5; cyl(ctx, dark, cx, H - 0.12, cz, 0.12, 0.22); }
      // cocktail tables with blue-shaded candle lamps, velvet banquette on the left wall
      const lampBlue = pm(0x9cc4ff, 0.3, 0, 0x4a7aff, 1.2);
      const tbls: [number, number][] = [[x0 + 2.2, z0 + 1.9], [-1.5, z0 + 2.6], [x1 - 2.6, z0 + 2.9], [x0 + 2.2, z0 + 4.6], [0.3, z0 + 4.9], [x1 - 2.6, z0 + 5.2]];
      for (const [tx, tz] of tbls) { ctx.table(tx, tz, 0.36); cyl(ctx, lampBlue, tx, 0.86, tz, 0.06, 0.16); cyl(ctx, candleM, tx, 0.83, tz, 0.025, 0.05); ctx.chair(tx - 0.65, tz, Math.PI / 2); ctx.chair(tx + 0.65, tz, -Math.PI / 2); cyl(ctx, pm(0xb8e0e8, 0.05, 0.1), tx + 0.12, 0.82, tz - 0.08, 0.035, 0.12); }
      cube(ctx, pm(0x5a1622, 0.9), x0 + 0.45, 0.45, z0 + 3.4, 0.7, 0.18, 5.4); cube(ctx, pm(0x5a1622, 0.9), x0 + 0.15, 0.95, z0 + 3.4, 0.14, 0.9, 5.4); ctx.solid(x0 + 0.4, 0.45, z0 + 3.4, 0.4, 0.45, 2.7);
      // small bar at the front right
      ctx.counter(z0 + 1.2, x1 - 2.2, x1 - 0.4, 0x2a1410, 0x161a22);
      bottles(x1 - 2.0, 1.06, z0 + 1.25, 6, 0.28);
      const sc = textTex(512, 128, '', '', [['Blue Note', 'italic bold 92px Georgia, serif', '#a8d0ff']]);
      panel(ctx, sc, x1 - 0.04, 2.6, z0 + 4.0, 2.6, 0.65, -Math.PI / 2, 1.8, true);
      for (let i = 0; i < 3; i++) frameArt(x0 + 0.04, 2.3, z0 + 6.6 + i * 0.85, Math.PI / 2, 0.5, 0.65, poster('TONIGHT', ['SAX', 'TRIO', 'VOICE'][i], 'The Blue Note', '#11162a', '#e8dcc0', '#5d9eff'));
      ctx.patron({ x: pianoX, z: pianoZ - 0.62, yaw: 0, k: 'OldClassy_Male', anim: 'Sit', dy: 0.22 });
      ctx.patron({ x: 0.75, z: sz - 0.75, yaw: Math.PI * 1.1, k: 'Suit_Male', anim: 'Talk', dy: 0.3 });
      ctx.patron({ x: -0.6, z: sz - 1.15, yaw: Math.PI, k: 'Suit_Female', anim: 'Talk', dy: 0.3 });
      seatedAt(tbls[1][0], tbls[1][1], -1, 'Suit_Male'); seatedAt(tbls[1][0], tbls[1][1], 1, 'Suit_Female');
      seatedAt(tbls[3][0], tbls[3][1], 1, 'Casual_Male');
      ctx.keeper(x1 - 1.3, z0 + 0.5, 'Suit_Male', 0);
      ctx.shopI(x1 - 1.3, z0 + 2.0, 'Order at the bar (The Blue Note)', 1.6);
      break;
    }
    case 'pawn': {
      // glass-topped display counter with watches, rings and pocket knives under a security grille
      const cz = z1 - 2.6;
      ctx.counter(cz, x0 + 0.6, x1 - 0.6, 0x3a2a1a, 0x2a2620);
      const caseM = new THREE.MeshStandardMaterial({ color: 0xdcebf2, roughness: 0.06, metalness: 0.2, transparent: true, opacity: 0.22, depthWrite: false });
      M(ctx, geoBox, caseM, 0, 1.22, cz, x1 - x0 - 1.3, 0.36, 0.62);
      const gold = pm(0xd8b04a, 0.2, 0.95), silver = pm(0xd0d4d8, 0.18, 0.95);
      for (let i = 0; i < 18; i++) { const px = x0 + 0.9 + i * ((x1 - x0 - 1.8) / 17); const t = i % 3; if (t === 0) M(ctx, new THREE.TorusGeometry(0.045, 0.012, 6, 14), i % 2 ? gold : silver, px, 1.08, cz, 1, 1, 1, 0, Math.PI / 2); else if (t === 1) { cyl(ctx, i % 2 ? gold : silver, px, 1.08, cz - 0.1, 0.05, 0.015); cube(ctx, pm(0x3a2416, 0.6), px, 1.075, cz + 0.08, 0.04, 0.01, 0.16); } else { M(ctx, new THREE.TorusGeometry(0.03, 0.01, 6, 12), gold, px, 1.08, cz + 0.12, 1, 1, 1, 0, Math.PI / 2); cube(ctx, silver, px, 1.08, cz - 0.12, 0.05, 0.012, 0.18, 0.4); } }
      for (let x = x0 + 0.7; x < x1 - 0.5; x += 0.14) cyl(ctx, pm(0x2a2a2a, 0.45, 0.85), x, 1.85, cz + 0.32, 0.008, 1.3);
      cube(ctx, pm(0x2a2a2a, 0.45, 0.85), 0, 2.52, cz + 0.32, x1 - x0 - 1.2, 0.04, 0.04);
      // pegboard wall of pawned goods: guitars, horns, radios, clocks
      cube(ctx, pm(0x8a7458, 0.85), 0, 1.75, z1 - 0.06, x1 - x0 - 0.8, 2.2, 0.04);
      const gtr = (gx: number, col: Col) => { M(ctx, geoSph, pm(col, 0.3, 0.05), gx, 1.45, z1 - 0.16, 0.38, 0.48, 0.1); M(ctx, geoSph, pm(col, 0.3, 0.05), gx, 1.82, z1 - 0.16, 0.3, 0.34, 0.1); M(ctx, geoSph, dark, gx, 1.5, z1 - 0.2, 0.09, 0.09, 0.02); cube(ctx, pm(0x3a2416, 0.5), gx, 2.3, z1 - 0.16, 0.06, 0.7, 0.04); };
      gtr(x0 + 1.0, 0xb8641e); gtr(x0 + 1.9, 0x2a1810);
      const horn = pm(0xd8b048, 0.18, 0.95);
      cyl(ctx, horn, 0.2, 2.2, z1 - 0.16, 0.025, 0.7, 0, Math.PI / 2); M(ctx, new THREE.ConeGeometry(0.11, 0.22, 16, 1, true), horn, 0.62, 2.2, z1 - 0.16, 1, 1, 1, 0, 0, -Math.PI / 2);
      M(ctx, new THREE.TorusGeometry(0.16, 0.03, 8, 16, Math.PI * 1.3), horn, 0.9, 1.55, z1 - 0.16, 1, 1, 1, 0, 0, 2.2);
      for (let i = 0; i < 3; i++) { const rx = x1 - 1.0 - i * 0.62; cube(ctx, pm(0x5a3418, 0.5), rx, 1.2 + (i % 2) * 0.55, z1 - 0.2, 0.5, 0.36, 0.22); M(ctx, new THREE.CircleGeometry(0.08, 16), pm(0xf2dc9a, 0.4, 0, 0xd8a040, 0.5), rx + 0.12, 1.2 + (i % 2) * 0.55, z1 - 0.315, 1, 1, 1, Math.PI); }
      for (let i = 0; i < 4; i++) { const ccx = x0 + 0.9 + i * 0.8; M(ctx, new THREE.CylinderGeometry(0.14, 0.14, 0.05, 20), pm(0x3a2416, 0.5), ccx, 2.65, z1 - 0.12, 1, 1, 1, 0, Math.PI / 2); M(ctx, new THREE.CircleGeometry(0.11, 20), pm(0xf2ead6, 0.6), ccx, 2.65, z1 - 0.15, 1, 1, 1, Math.PI); }
      // side shelves: typewriters, cameras, a floor safe and a grandfather clock
      ctx.shelf(x0 + 0.3, z0 + 2.6, 1.6, 'z', 4);
      cube(ctx, pm(0x1e2226, 0.35, 0.75), x1 - 0.7, 0.55, z0 + 1.4, 0.9, 1.1, 0.8); ctx.solid(x1 - 0.7, 0.55, z0 + 1.4, 0.45, 0.55, 0.4);
      M(ctx, new THREE.CylinderGeometry(0.12, 0.12, 0.04, 16), brass, x1 - 0.7, 0.7, z0 + 0.98, 1, 1, 1, 0, Math.PI / 2);
      if (!ctx.scan?.('vintage_grandfather_clock_01', x1 - 0.45, 0, z0 + 3.0, -Math.PI / 2)) { cube(ctx, pm(0x4a2a16, 0.4), x1 - 0.5, 1.0, z0 + 3.0, 0.5, 2.0, 0.38); M(ctx, new THREE.CircleGeometry(0.16, 20), pm(0xf2e6c4, 0.4), x1 - 0.5, 1.6, z0 + 2.8, 1, 1, 1, Math.PI);
      cyl(ctx, brass, x1 - 0.5, 0.75, z0 + 2.8, 0.06, 0.02, Math.PI / 2); }
      // ceiling fan
      cyl(ctx, dark, 0, H - 0.2, D * 0.4, 0.02, 0.4); cyl(ctx, dark, 0, H - 0.45, D * 0.4, 0.12, 0.12);
      for (let i = 0; i < 4; i++) cube(ctx, pm(0x5a3a22, 0.5), Math.cos(i * Math.PI / 2) * 0.5, H - 0.45, D * 0.4 + Math.sin(i * Math.PI / 2) * 0.5, i % 2 ? 0.16 : 0.9, 0.02, i % 2 ? 0.9 : 0.16);
      panel(ctx, textTex(512, 128, '#1a1612', '#d8b04a', [['LOANS · BOUGHT & SOLD', 'bold 46px Georgia, serif', '#f2e6c4']]), 0, H - 0.5, z1 - 0.1, 2.4, 0.6, Math.PI, 0.3);
      pendant(-1.5, cz - 0.4, 0xfff0d0, 0x1c3a2a); pendant(1.5, cz - 0.4, 0xfff0d0, 0x1c3a2a);
      ctx.patron({ x: -0.9, z: cz - 0.8, yaw: 0, k: 'Casual_Male', anim: 'Look' });
      ctx.keeper(0.6, cz + 0.85, 'OldClassy_Male');
      ctx.shopI(0.6, cz - 0.9, 'Deal with the pawnbroker (buy, fence, pawn)', 1.8);
      break;
    }
    case 'gym': {
      // regulation ring with corner posts, three ropes, turnbuckle pads and a canvas apron
      const rx = 1.2, rz = 7.4, half = 2.9;
      const canvas = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#d9d0bc'; c.fillRect(0, 0, w, h); c.globalAlpha = 0.12; for (let i = 0; i < 200; i++) { c.fillStyle = i % 2 ? '#7a6a50' : '#fff'; c.beginPath(); c.arc(Math.random() * w, Math.random() * h, 2 + Math.random() * 10, 0, 7); c.fill(); } c.globalAlpha = 0.5; c.fillStyle = '#8a1a1a'; c.font = 'bold 34px Georgia, serif'; c.textAlign = 'center'; c.fillText('IRON SAINT', w / 2, h / 2 + 12); });
      const mat = new THREE.MeshStandardMaterial({ map: canvas, roughness: 0.95 });
      M(ctx, geoBox, mat, rx, 0.06, rz, half * 2 + 0.6, 0.12, half * 2 + 0.6); ctx.solid(rx, 0.06, rz, half + 0.3, 0.06, half + 0.3);
      cube(ctx, pm(0x1c2a44, 0.8), rx, 0.05, rz, half * 2 + 1.0, 0.1, half * 2 + 1.0);
      const ropeCols = [0xb81e1e, 0xf2ece0, 0x1c3a8a];
      for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { cyl(ctx, pm(0x8a8e92, 0.3, 0.85), rx + cx * half, 0.75, rz + cz * half, 0.06, 1.4); cube(ctx, pm(cx * cz > 0 ? 0xb81e1e : 0x1c3a8a, 0.7), rx + cx * (half - 0.08), 0.95, rz + cz * (half - 0.08), 0.18, 0.7, 0.18); ctx.solid(rx + cx * half, 0.75, rz + cz * half, 0.08, 0.75, 0.08); }
      ropeCols.forEach((rc, i) => { const y = 0.55 + i * 0.38; const rm = pm(rc, 0.7); for (const s of [-1, 1]) { cyl(ctx, rm, rx + s * half, y, rz, 0.025, half * 2, Math.PI / 2); cyl(ctx, rm, rx, y, rz + s * half, 0.025, half * 2, 0, Math.PI / 2); } });
      // big tin-shade lamps over the ring
      for (const lx of [-0.9, 0.9]) { if (!ctx.scanH?.('hanging_industrial_lamp', rx + lx, H - 1.36, rz, 1.36)) { cyl(ctx, dark, rx + lx, H - 0.5, rz, 0.01, 1.0); M(ctx, new THREE.ConeGeometry(0.5, 0.35, 18, 1, true), pm(0x2e4436, 0.4, 0.6), rx + lx, H - 1.1, rz, 1, 1, 1); } M(ctx, geoSph, pm(0xfff3dc, 0.3, 0, 0xffe0a8, 2.2), rx + lx, H - 1.3, rz, 0.09, 0.09, 0.09); ctx.light?.(rx + lx, H - 1.5, rz); }
      // heavy bags on chains along the left wall, speed bag platform, jump ropes
      for (let i = 0; i < 3; i++) { const bz = z0 + 2.2 + i * 2.4; cyl(ctx, pm(i === 1 ? 0x5a2018 : 0x3a2a1e, 0.7), x0 + 1.2, 1.35, bz, 0.2, 1.1); cyl(ctx, dark, x0 + 1.2, 1.92, bz, 0.21, 0.06); cyl(ctx, pm(0x6a6a6a, 0.4, 0.9), x0 + 1.2, H - (H - 1.95) / 2, bz, 0.01, H - 1.95); }
      cube(ctx, pm(0x3a2416, 0.6), x0 + 0.5, 1.95, z1 - 1.6, 0.7, 0.06, 0.9); M(ctx, geoSph, pm(0x8a2a1a, 0.5), x0 + 0.55, 1.75, z1 - 1.6, 0.16, 0.24, 0.16);
      for (let i = 0; i < 3; i++) M(ctx, new THREE.TorusGeometry(0.2, 0.012, 6, 16), pm(0x8a6a40, 0.7), x0 + 0.06, 1.5, z0 + 1.1 + i * 0.25, 1, 1.6, 1, Math.PI / 2);
      // dumbbell rack, benches, lockers, water cooler, bleacher
      cube(ctx, pm(0x2a2a2a, 0.5, 0.7), x1 - 0.5, 0.45, z0 + 2.0, 0.5, 0.06, 1.8);
      for (let i = 0; i < 6; i++) { const dz = z0 + 1.3 + i * 0.28; cyl(ctx, pm(0x1a1a1a, 0.5, 0.7), x1 - 0.5, 0.55, dz, 0.012, 0.4, 0, Math.PI / 2); for (const s of [-0.16, 0.16]) cyl(ctx, pm(0x1a1a1a, 0.5, 0.7), x1 - 0.5 + s, 0.55, dz, 0.07 + i * 0.008, 0.06, 0, Math.PI / 2); }
      for (let i = 0; i < 6; i++) { cube(ctx, pm(0x4a5a4e, 0.5, 0.5), x1 - 0.32, 1.0, z1 - 4.2 + i * 0.5, 0.5, 2.0, 0.48); cube(ctx, pm(0x2a3a2e, 0.5, 0.5), x1 - 0.57, 1.6, z1 - 4.2 + i * 0.5, 0.01, 0.15, 0.3); } ctx.solid(x1 - 0.32, 1.0, z1 - 2.95, 0.25, 1.0, 1.5);
      for (const bz of [z0 + 4.8, z0 + 6.6]) { cube(ctx, pm(0x6a4a2e, 0.7), x1 - 1.4, 0.45, bz, 0.4, 0.06, 1.4); for (const s of [-0.6, 0.6]) cube(ctx, dark, x1 - 1.4, 0.22, bz + s, 0.3, 0.44, 0.06); }
      cyl(ctx, pm(0xdfe8ee, 0.1, 0.1), x1 - 0.5, 1.25, z1 - 0.6, 0.16, 0.45); cube(ctx, pm(0xe8e4da, 0.4), x1 - 0.5, 0.5, z1 - 0.6, 0.36, 1.0, 0.36);
      for (let r = 0; r < 3; r++) cube(ctx, pm(0x6a4a2e, 0.75), 4.8, 0.25 + r * 0.42, z0 + 1.2 + r * 0.5, 4.0, 0.08, 0.38); ctx.solid(4.8, 0.55, z0 + 1.7, 2.0, 0.55, 0.8);
      // banner + fight posters
      panel(ctx, textTex(1024, 192, '#6a1c18', '#efe2c4', [['IRON SAINT BOXING CLUB', 'bold 78px Georgia, serif', '#f6ead0'], ['EST. 1931 · PORTO VERO', 'bold 44px Georgia, serif', '#efe2c4']]), rx, H - 0.9, z1 - 0.06, 5.0, 0.95, Math.PI);
      const fp = [['FRIDAY NIGHT', 'FIGHTS', 'Iron Saint · 8 PM'], ['MAIN EVENT', 'SALERNO', 'vs. Doyle · 10 Rds'], ['HARBOR', 'GOLDEN GLOVES', 'Amateur Night']];
      fp.forEach((f, i) => frameArt(x0 + 0.04, 2.1, z0 + 1.0 + i * 0.9 + (i > 0 ? 6.0 : 0), Math.PI / 2, 0.55, 0.82, poster(f[0], f[1], f[2], '#efe2c4', '#1a1612', '#b81e1e')));
      ctx.patron({ x: x0 + 1.75, z: z0 + 4.6, yaw: -Math.PI / 2, k: 'Worker_Male', anim: 'Punch', punch: true, kit: true });
      ctx.patron({ x: x0 + 1.75, z: z0 + 2.2, yaw: -Math.PI / 2, k: 'Casual_Male', anim: 'Punch', punch: true, kit: true });
      ctx.patron({ x: 3.8, z: z0 + 1.55, yaw: 0, k: 'OldClassy_Male', anim: 'Sit', dy: 0.3 });
      ctx.patron({ x: 5.6, z: z0 + 1.05, yaw: 0, k: 'Suit_Male', anim: 'Sit', dy: -0.1 });
      ctx.keeper(rx - half - 0.6, rz - half - 0.4, 'Worker_Male', Math.PI * 0.75);
      ctx.shopI(rx - half - 0.6, rz - half - 1.4, 'Talk to the trainer (prizefights & training)', 1.8);
      break;
    }
    case 'garment': {
      // ready-to-wear floor: rails of suits, shirt cubbies, hat stands, shoe display, sewing table
      ctx.counter(z1 - 1.6, x0 + 0.6, x0 + 3.4, 0x3c2230, 0xd8cfc0);
      const suitCols = [0x2b2c2f, 0x1b2333, 0x8a6a45, 0x4a3a2a, 0x3a3a3a, 0x5a2a30, 0x2a3a2a];
      for (const rz of [z0 + 1.6, z0 + 3.6, z0 + 5.6]) for (const rxp of [x0 + 0.9, x1 - 0.9]) {
        cube(ctx, chrome, rxp, 1.55, rz, 0.03, 0.03, 1.5); for (const e of [-0.75, 0.75]) cyl(ctx, chrome, rxp, 0.78, rz + e, 0.015, 1.55);
        for (let j = -0.62; j <= 0.62; j += 0.16) { cube(ctx, pm(suitCols[Math.abs(Math.round(j * 10 + rz)) % 7], 0.92), rxp, 1.08, rz + j, 0.46, 0.9, 0.08); cube(ctx, pm(0xf0ece4, 0.8), rxp, 1.45, rz + j, 0.1, 0.12, 0.085); }
      }
      // shirt cubbies on the back wall
      cube(ctx, pm(0x5a3a26, 0.6), 1.6, 1.4, z1 - 0.25, 4.2, 2.4, 0.4); ctx.solid(1.6, 1.4, z1 - 0.25, 2.1, 1.2, 0.2);
      for (let r = 0; r < 5; r++) for (let c = 0; c < 8; c++) cube(ctx, pm([0xf2efe6, 0xc8d8e8, 0xe8dcc8, 0xd8c0c8, 0xf6f2ea][(r + c) % 5], 0.9), -0.15 + c * 0.5, 0.45 + r * 0.45, z1 - 0.48, 0.38, 0.14, 0.03);
      // hat stands + shoe display
      for (const [hx, hz] of [[-0.6, z0 + 2.4], [0.9, z0 + 2.4]]) { cyl(ctx, brass, hx, 0.8, hz, 0.02, 1.6); for (let i = 0; i < 3; i++) { const a = i * 2.1; cyl(ctx, pm([0x2a2420, 0x6a5440, 0x1a1a22][i], 0.8), hx + Math.cos(a) * 0.18, 1.45 + i * 0.1, hz + Math.sin(a) * 0.18, 0.15, 0.09); cyl(ctx, pm([0x2a2420, 0x6a5440, 0x1a1a22][i], 0.8), hx + Math.cos(a) * 0.18, 1.52 + i * 0.1, hz + Math.sin(a) * 0.18, 0.09, 0.1); } }
      cube(ctx, pm(0x5a3a26, 0.6), 0.2, 0.3, z0 + 4.4, 1.8, 0.6, 0.6); ctx.solid(0.2, 0.3, z0 + 4.4, 0.9, 0.3, 0.3);
      for (let i = 0; i < 5; i++) M(ctx, geoSph, pm(i % 2 ? 0x2a1810 : 0x6a3a1c, 0.25, 0.1), -0.55 + i * 0.37, 0.66, z0 + 4.4, 0.13, 0.07, 0.28);
      // sewing machine on the tailor's table, mannequins, tall mirror
      cube(ctx, pm(0x634128, 0.6), x0 + 2.0, 0.78, z1 - 3.2, 1.6, 0.06, 0.8); for (const [lx, lz] of [[-0.7, -0.32], [0.7, -0.32], [-0.7, 0.32], [0.7, 0.32]]) cube(ctx, pm(0x634128, 0.6), x0 + 2.0 + lx, 0.38, z1 - 3.2 + lz, 0.06, 0.76, 0.06);
      cube(ctx, pm(0x141414, 0.2, 0.4), x0 + 2.1, 0.98, z1 - 3.2, 0.42, 0.3, 0.2); cube(ctx, pm(0x141414, 0.2, 0.4), x0 + 1.95, 1.16, z1 - 3.2, 0.12, 0.12, 0.18);
      for (const [mx, mz, col] of [[x0 + 2.6, z0 + 0.9, 0x222c42], [x1 - 2.4, z0 + 0.9, 0x66242c]] as const) { cyl(ctx, brass, mx, 0.5, mz, 0.025, 1.0); cyl(ctx, pm(col, 0.88), mx, 1.2, mz, 0.17, 0.6); M(ctx, geoSph, pm(0xd8cfc0, 0.5), mx, 1.62, mz, 0.11, 0.13, 0.11); }
      cube(ctx, pm(0xcfdde2, 0.03, 1.0), x1 - 0.06, 1.2, z1 - 1.6, 0.02, 1.8, 0.8);
      for (const [px, pz] of [[0, z0 + 2.0], [0, z0 + 5.0], [x0 + 2.0, z1 - 2.6]]) pendant(px, pz, 0xffe2b0, 0x3c2230);
      ctx.patron({ x: x1 - 1.6, z: z0 + 3.0, yaw: Math.PI * 0.6, k: 'Suit_Female', anim: 'Look' });
      ctx.patron({ x: 0.3, z: z0 + 3.4, yaw: Math.PI, k: 'Suit_Male', anim: 'Look' });
      ctx.keeper(x0 + 2.0, z1 - 0.8, 'Suit_Male');
      ctx.shopI(x0 + 2.0, z1 - 2.4, 'Try on and buy clothes (Garment Mile)', 2.0);
      break;
    }
    case 'marina': {
      // bait & tackle: rod rack, live-bait tanks, nets, floats, oars, mounted marlin, tide chalkboard
      ctx.counter(z1 - 1.4, x0 + 3.2, x1 - 0.5, 0x2f4a4a, 0xbfae8a);
      const tankGlass = new THREE.MeshStandardMaterial({ color: 0x9ad8d0, roughness: 0.05, transparent: true, opacity: 0.35, depthWrite: false });
      for (let i = 0; i < 2; i++) { const tx = x1 - 1.0 - i * 1.1; cube(ctx, pm(0x2a3a3a, 0.5, 0.4), tx, 0.4, z0 + 1.0, 0.95, 0.8, 0.6); M(ctx, geoBox, pm(0x1e6a66, 0.1, 0, 0x2ab8a8, 0.55), tx, 0.98, z0 + 1.0, 0.86, 0.34, 0.5); M(ctx, geoBox, tankGlass, tx, 1.0, z0 + 1.0, 0.9, 0.42, 0.56); ctx.solid(tx, 0.6, z0 + 1.0, 0.48, 0.6, 0.3); }
      for (let i = 0; i < 9; i++) { const rzp = z0 + 0.8 + i * 0.5; cyl(ctx, pm(i % 2 ? 0x6a4a2a : 0x2a2a2a, 0.4, 0.3), x0 + 0.18, 1.45, rzp, 0.012, 2.6, 0, 0.04); cyl(ctx, chrome, x0 + 0.24, 0.7, rzp, 0.045, 0.04, 0, Math.PI / 2); }
      cube(ctx, pm(0x6a4a2a, 0.7), x0 + 0.2, 0.2, z0 + 2.8, 0.25, 0.08, 4.6); cube(ctx, pm(0x6a4a2a, 0.7), x0 + 0.2, 2.2, z0 + 2.8, 0.25, 0.06, 4.6);
      const net = canvasTex(256, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(120,104,78,0.95)'; c.lineWidth = 3; for (let i = -8; i < 16; i++) { c.beginPath(); c.moveTo(i * 22, 0); c.lineTo(i * 22 + h, h); c.stroke(); c.beginPath(); c.moveTo(i * 22, 0); c.lineTo(i * 22 - h, h); c.stroke(); } });
      panel(ctx, net, 0.6, 2.1, z1 - 0.08, 3.6, 1.6, Math.PI, 0, true);
      for (let i = 0; i < 6; i++) M(ctx, geoSph, pm(i % 2 ? 0xe8e2d4 : 0xd8642a, 0.6), -0.9 + i * 0.6, 1.45 + (i % 2) * 0.25, z1 - 0.14, 0.1, 0.1, 0.1);
      for (const s of [-1, 1]) { const o = cube(ctx, pm(0x8a6a44, 0.7), x1 - 0.1, 2.2, z0 + 2.4, 0.04, 2.4, 0.12); o.rotation.x = s * 0.55; }
      const marl = new THREE.Shape(); marl.moveTo(0, 0); marl.quadraticCurveTo(0.6, 0.28, 1.4, 0.05); marl.lineTo(1.75, 0.3); marl.lineTo(1.65, 0); marl.lineTo(1.75, -0.3); marl.lineTo(1.4, -0.05); marl.quadraticCurveTo(0.6, -0.24, 0, 0); marl.lineTo(-0.6, 0.02); marl.lineTo(0, 0);
      M(ctx, new THREE.ExtrudeGeometry(marl, { depth: 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 }), pm(0x2a4a6a, 0.3, 0.3), -1.2, 2.55, z1 - 0.2, 1, 1, 1, Math.PI);
      panel(ctx, chalk('CHARTERS', ['Dawn run    6:00 AM', 'Bay loop   10:00 AM', 'Night squid  8:00 PM', 'High tide   4:12 PM', 'Live bait  .15 doz']), x1 - 0.04, 1.65, z0 + 4.6, 1.0, 1.25, -Math.PI / 2);
      for (let i = 0; i < 3; i++) cube(ctx, pm(0xe86a1a, 0.8), x0 + 1.2 + i * 0.45, 1.85, z1 - 0.18, 0.36, 0.55, 0.1);
      M(ctx, new THREE.TorusGeometry(0.42, 0.05, 8, 24), pm(0x6a4424, 0.5), x1 - 1.6, 2.3, z1 - 0.1, 1, 1, 1);
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; cyl(ctx, pm(0x6a4424, 0.5), x1 - 1.6 + Math.cos(a) * 0.26, 2.3 + Math.sin(a) * 0.26, z1 - 0.1, 0.02, 0.62, 0, a + Math.PI / 2); }
      ctx.shelf(x0 + 1.8, z1 - 0.32, 1.0, 'x', 4);
      for (const [lx, lz] of [[x0 + 2.2, z0 + 2.4], [1.6, z1 - 2.2]]) { cyl(ctx, dark, lx, H - 0.25, lz, 0.008, 0.5); cube(ctx, pm(0x2a3a3a, 0.4, 0.6), lx, H - 0.6, lz, 0.2, 0.06, 0.2); cyl(ctx, pm(0xfff0c8, 0.1, 0, 0xffb860, 2.0), lx, H - 0.75, lz, 0.07, 0.22); cube(ctx, pm(0x2a3a3a, 0.4, 0.6), lx, H - 0.9, lz, 0.18, 0.05, 0.18); }
      ctx.patron({ x: x0 + 1.0, z: z0 + 2.6, yaw: -Math.PI / 2, k: 'Worker_Male', anim: 'Look' });
      ctx.keeper(1.4, z1 - 0.65, 'OldClassy_Male');
      ctx.shopI(1.4, z1 - 2.2, 'Talk charters & tackle (Harbor Bait & Charter)', 1.8);
      break;
    }
  }
  void W;
}
