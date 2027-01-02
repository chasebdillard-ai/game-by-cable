// Sin Cara's mask (2011), drawn for the game from the owner's photos (IMG_2201-2204, by eye; no photo textures, nothing traced):
// turquoise lamé hood, two horn points on the crown (white edge, gold inside), gold holographic eye 'wing' swept back from the eye with
// a white outline, a gold emblem on the forehead, gold sunburst lines under the eye, laces at the back. Full hood: mouth covered.
// Head-local units as sprite.js drawHead: +x = the way he faces, +y = up, head ellipse rx x ry round (0,0), eye at about (2.8, 0.8).
// hd = the full-resolution head pass (render.js hdHeads): adds shading, the lamé sparkle and finer lines; the pixel sprite gets the
// same shapes, simplified. The face style is 'sincaramask' (sprite.js) and the HD face 'sincara' (face-hd.js); both call this.
import { shade } from '../engine/util.js';

const P = (ctx, pts) => { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); };
const fillP = (ctx, c, pts) => { ctx.fillStyle = c; P(ctx, pts); ctx.fill(); };
const line = (ctx, c, w, pts) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.stroke(); };

/** the horn points on the crown: near one in front, the far one behind it (drawn before the hood so the hood covers their roots) */
export function sinCaraHorns(ctx, f, rx, ry, hd) {
  const W = f.c3 || '#f2f4f6', G = f.c2 || '#d9b65a';
  // far horn (darker, behind)
  fillP(ctx, shade(W, -0.35), [-1.2, ry - 0.7, 0.3, ry - 0.2, -1.1, ry + 2.1]);
  fillP(ctx, shade(G, -0.35), [-0.85, ry - 0.45, -0.05, ry - 0.15, -0.95, ry + 1.2]);
  // near horn: rises from the front of the crown and curls back to a sharp point
  fillP(ctx, W, [1.0, ry - 0.55, 2.55, ry - 1.0, 2.2, ry + 0.6, 1.3, ry + 2.0, 0.55, ry + 2.95, 0.75, ry + 1.2]);
  fillP(ctx, G, [1.35, ry - 0.35, 2.15, ry - 0.6, 1.85, ry + 0.55, 1.15, ry + 1.55, 0.95, ry + 0.6]);
  if (hd) line(ctx, shade(G, -0.3), 0.12, [1.3, ry - 0.1, 1.4, ry + 1.2]);
}

export function sinCaraMask(ctx, f, rx, ry, hd) {
  const T = f.c1 || '#1d9fd3', G = f.c2 || '#d9b65a', W = f.c3 || '#f2f4f6', TD = shade(T, -0.32), TL = shade(T, 0.28);
  sinCaraHorns(ctx, f, rx, ry, hd);
  // hood
  ctx.fillStyle = T; ctx.beginPath(); ctx.ellipse(0, 0.2, rx + 0.25, ry + 0.25, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0.2, rx + 0.25, ry + 0.25, 0, 0, 7); ctx.clip();
  if (hd) { const gr = ctx.createRadialGradient(rx * 0.45, ry * 0.35, 0.4, 0, 0, Math.max(rx, ry) * 1.3); gr.addColorStop(0, TL); gr.addColorStop(0.5, T); gr.addColorStop(1, TD); ctx.fillStyle = gr; ctx.fillRect(-rx - 1, -ry - 1, rx * 2 + 2, ry * 2 + 2); }
  else { ctx.fillStyle = TD; ctx.fillRect(-rx - 1, -ry - 1, rx * 0.9, ry * 2 + 2); ctx.fillStyle = TL; ctx.fillRect(1.4, 2.3, 2.4, 0.6); }
  // laces at the back of the hood
  ctx.fillStyle = TD; ctx.fillRect(-rx - 0.3, -1.4, 1.1, 4.2); if (hd) { for (let i = 0; i < 4; i++) line(ctx, W, 0.12, [-rx + 0.05, -1.1 + i * 1.0, -rx + 0.65, -0.7 + i * 1.0]); }
  // gold emblem on the forehead: a centre spine with a chevron each side (a 'trident' crest), white-edged in HD
  const em = [[3.0, 2.15, 2.35, 4.3], [2.35, 2.5, 1.2, 3.85], [3.65, 2.35, 3.55, 4.0]];
  for (const [x0, y0, x1, y1] of em) { if (hd) line(ctx, W, 0.62, [x0, y0, x1, y1]); line(ctx, G, hd ? 0.38 : 0.55, [x0, y0, x1, y1]); }
  // gold eye wing: from the eye, swept back and up to a point behind the temple, lower edge along the cheekbone
  const wing = [rx + 0.35, 1.0, 3.6, 1.95, 2.2, 2.15, 0.6, 2.7, -1.5, 3.55, -0.5, 2.0, 0.6, 0.6, 1.9, -0.3, 3.2, -0.2, rx + 0.3, 0.2];
  if (hd) { ctx.save(); ctx.strokeStyle = W; ctx.lineWidth = 0.5; ctx.lineJoin = 'round'; P(ctx, wing); ctx.stroke(); ctx.restore(); }
  fillP(ctx, G, wing);
  if (hd) { // holographic flecks in the gold + darker inner edge
    const flk = ['#f6e7a8', '#e8a04a', '#7fd0c0', '#f9f3d8', '#c98a2e']; for (let i = 0; i < 26; i++) { const u = (i * 0.618) % 1, v = (i * 0.371) % 1; const x = -1.0 + u * (rx + 1.0), y = -0.1 + v * (2.4 + (1 - u) * 1.0); ctx.fillStyle = flk[i % 5]; ctx.fillRect(x, y, 0.22, 0.22); }
    line(ctx, shade(G, -0.35), 0.18, [0.4, 1.0, 1.6, 1.2, 2.2, 1.55]); }
  else { ctx.fillStyle = shade(G, 0.25); ctx.fillRect(0.2, 1.4, 1.6, 0.4); }
  // eye opening: dark almond with a white rim, the eye inside
  fillP(ctx, W, [1.85, 0.75, 2.6, 1.45, 3.75, 1.35, 4.1, 0.75, 3.55, 0.2, 2.4, 0.25]);
  fillP(ctx, '#160f12', [2.05, 0.75, 2.7, 1.25, 3.6, 1.18, 3.9, 0.75, 3.45, 0.38, 2.5, 0.42]);
  if (hd) { ctx.fillStyle = '#ece6de'; ctx.beginPath(); ctx.ellipse(3.2, 0.8, 0.42, 0.26, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#2a1a10'; ctx.beginPath(); ctx.ellipse(3.42, 0.8, 0.22, 0.24, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#ffffff'; ctx.fillRect(3.32, 0.88, 0.09, 0.09); }
  else { ctx.fillStyle = '#f4f4f4'; ctx.fillRect(2.9, 0.55, 0.8, 0.5); ctx.fillStyle = '#1b1016'; ctx.fillRect(3.3, 0.55, 0.4, 0.5); }
  // gold sunburst lines under the eye, fanning down the cheek
  const rays = [[2.35, -0.35, 1.85, -2.2], [2.95, -0.4, 2.75, -2.55], [3.55, -0.35, 3.6, -2.3], [4.05, -0.15, 4.35, -1.6]];
  for (const [x0, y0, x1, y1] of rays) { if (hd) line(ctx, W, 0.42, [x0, y0, x1, y1]); line(ctx, G, hd ? 0.24 : 0.42, [x0, y0, x1, y1]); }
  // nose + mouth shaped under the hood (no opening): a soft fold line
  if (hd) { ctx.globalAlpha = 0.55; line(ctx, TD, 0.22, [rx + 0.2, -1.1, rx - 0.3, -1.6]); line(ctx, TD, 0.2, [rx - 0.4, -2.55, rx + 0.05, -2.45]); ctx.globalAlpha = 1;
    // lamé sparkle on the hood
    for (let i = 0; i < 40; i++) { const u = (i * 0.754877) % 1, v = (i * 0.569840) % 1; const x = -rx + u * rx * 2, y = -ry + v * ry * 2; if ((x / rx) ** 2 + (y / ry) ** 2 > 0.92) continue; ctx.fillStyle = i % 3 ? 'rgba(210,245,255,0.55)' : 'rgba(255,255,255,0.8)'; ctx.fillRect(x, y, 0.16, 0.16); } }
  ctx.restore();
}
