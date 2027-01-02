// HD faces (enhancement sprint 2027-01-02, item 5 "HD head/face pass"): the head gets its own pass at the screen's full resolution
// instead of being a few pixels of the body sprite. render.js re-draws every visible head on the full-resolution overlay canvas
// (the HUD canvas) over the pixel sprite, masked by whatever is drawn in front of it; this module paints the face in that pass.
// Same head-local units as sprite.js drawHead: +x = the way he faces, +y = up, head ellipse rx × ry round (0,0), brow y≈1.7–2.3,
// eye y≈0.3–1.5, mouth y≈-2.6, chin y≈-ry. Profile view (the body is side-on), so a face shows one eye, the nose line, the lips, the ear.
// Returns false for face styles it does not draw (masks, Sting's paint, sunglasses…): sprite.js then uses its own resolution-independent
// drawing for those. Data: look.face.hd names a per-wrestler paint ('darby' half-skull, 'jeff' Jeff Hardy's painted face), set in
// data/presentation.js so pack rebuilds never drop it. Self-drawn shapes only (no photo textures, no copied art).
import { shade } from '../engine/util.js';

const OWN = new Set(['none', 'skull', 'eyepaint', 'halfpaint', 'stitchmask', 'nosemask']);
const mix = (a, b, k) => { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16); const c = s => Math.round(((A >> s) & 255) * (1 - k) + ((B >> s) & 255) * k); return '#' + [16, 8, 0].map(s => c(s).toString(16).padStart(2, '0')).join(''); };
const hex = c => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)) ? c : (typeof c === 'string' && /^#[0-9a-f]{3}$/i.test(c) ? '#' + c.slice(1).split('').map(x => x + x).join('') : '#888888');

export function faceHDHandles(look) { const f = look.face || {}; return OWN.has(f.style || 'none') && f.style !== 'stitchmask' && f.style !== 'nosemask' || !!f.hd; }

function P(ctx, pts) { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); }
function fillP(ctx, col, pts) { ctx.fillStyle = col; P(ctx, pts); ctx.fill(); }
function stroke(ctx, col, w, pts, close) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); if (close) ctx.closePath(); ctx.stroke(); }
function ell(ctx, col, x, y, a, b, r = 0) { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, a, b, r, 0, Math.PI * 2); ctx.fill(); }
function curve(ctx, col, w, x0, y0, cx, cy, x1, y1) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke(); }
/** the head's own outline shape as a clip path (ellipse, or the square jaw) */
function headPath(ctx, shape, rx, ry) { ctx.beginPath(); if (shape === 'square') { const r = 1.1; ctx.moveTo(-rx + r, -ry); ctx.lineTo(rx - r, -ry); ctx.quadraticCurveTo(rx, -ry, rx, -ry + r); ctx.lineTo(rx, ry - r); ctx.quadraticCurveTo(rx, ry, rx - r, ry); ctx.lineTo(-rx + r, ry); ctx.quadraticCurveTo(-rx, ry, -rx, ry - r); ctx.lineTo(-rx, -ry + r); ctx.quadraticCurveTo(-rx, -ry, -rx + r, -ry); ctx.closePath(); } else ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); }

/**
 * Paint the face (everything between the skin fill and the hair). Returns false when this style is left to sprite.js.
 * o: { blood, yell } ; hairC = hair colour (brows), bald = no hair
 */
export function drawFaceHD(ctx, look, rx, ry, shape, skin) {
  const f = look.face || {}, fc = look.facial || {}, st = f.style || 'none', v = f.hd || '';
  if (!OWN.has(st) && !v) return false;
  if (st === 'stitchmask' || st === 'nosemask') return false;
  skin = hex(skin); const sD = shade(skin, -0.16), sDD = shade(skin, -0.3), sL = shade(skin, 0.12), lip = mix(skin, '#8a3a3a', 0.35);
  const hairC = look.hair && look.hair.style !== 'bald' ? hex(look.hair.c1) : mix(skin, '#2a1a12', 0.55);
  const eyeC = hex(look.eyes || '#3a2616');
  const nx = rx; // front of the face (the nose sits just past it)
  // ---- form shading, clipped to the skull: shadow on the back + underside, light on the brow/cheek (key light above-front)
  ctx.save(); headPath(ctx, shape, rx, ry); ctx.clip();
  const gr = ctx.createRadialGradient(rx * 0.35, ry * 0.3, 0.5, rx * 0.1, 0, Math.max(rx, ry) * 1.25);
  gr.addColorStop(0, sL); gr.addColorStop(0.45, skin); gr.addColorStop(1, sD); ctx.fillStyle = gr; ctx.fillRect(-rx - 1, -ry - 1, rx * 2 + 2, ry * 2 + 2);
  fillP(ctx, sD, [-rx - 1, -ry - 1, nx - 0.4, -ry - 1, nx - 1.2, -ry + 0.9, 0.8, -ry + 1.4, -1.6, -1.2, -rx - 1, -0.6]); // jaw underside shadow
  ctx.globalAlpha = 0.5; fillP(ctx, sDD, [-rx - 1, -ry - 1, -1.0, -ry - 1, -1.6, -1.6, -rx - 1, -0.9]); ctx.globalAlpha = 1; // nape
  ctx.globalAlpha = 0.35; ell(ctx, sDD, 1.2, -0.6, 1.5, 1.1, -0.5); ctx.globalAlpha = 1; // hollow under the cheekbone
  ell(ctx, sL, 2.6, -0.35, 1.0, 0.45, -0.2); // cheekbone highlight
  ctx.restore();
  // ---- paint that sits on the skin (under the features' own drawing)
  const paint = v === 'darby' ? 'darby' : v === 'jeff' ? 'jeff' : st === 'skull' ? 'skull' : st === 'halfpaint' ? 'half' : null;
  if (paint) paintLayer(ctx, paint, f, rx, ry, shape);
  const painted = paint === 'skull' || paint === 'jeff';
  // ---- ear (behind the cheek): C-shaped rim, inner fold, lobe; Jeff Hardy's ear gauges
  if (!painted || paint === 'jeff') {
    ell(ctx, sD, -0.6, 0.15, 0.95, 1.35, -0.15); ell(ctx, skin, -0.5, 0.2, 0.62, 1.0, -0.15); curve(ctx, sDD, 0.28, -0.2, 0.95, -0.95, 0.5, -0.45, -0.7);
    if (v === 'jeff') { ell(ctx, '#0e0e10', -0.55, -0.95, 0.42, 0.42); ell(ctx, shade(skin, -0.35), -0.55, -0.95, 0.18, 0.18); }
  }
  // ---- nose: bridge from the brow to the tip, nostril wing, shadow under it
  const noseC = painted ? null : skin;
  if (noseC) { fillP(ctx, skin, [nx - 0.9, 1.25, nx + 0.1, 0.35, nx + 0.85, -0.95, nx + 0.55, -1.3, nx - 0.15, -1.4, nx - 0.9, -1.1]); stroke(ctx, sD, 0.2, [nx + 0.85, -0.95, nx + 0.55, -1.3, nx - 0.15, -1.4]); ell(ctx, sDD, nx - 0.35, -1.0, 0.42, 0.28, 0.3); stroke(ctx, sL, 0.18, [nx - 0.3, 0.95, nx + 0.35, -0.5]); }
  // ---- eye: socket shade, almond white, iris + pupil at the front, upper lid line + lashes, lower lid
  const ex = 2.75, ey = 0.78; const socket = paint === 'darby' || painted;
  if (!socket) { ctx.globalAlpha = 0.55; ell(ctx, sD, ex + 0.1, ey + 0.35, 1.25, 0.8); ctx.globalAlpha = 1; }
  if (st === 'eyepaint' && !v) { ctx.fillStyle = hex(f.c1); P(ctx, [ex - 1.35, ey + 0.2, ex - 0.2, ey + 1.15, ex + 1.15, ey + 0.95, ex + 1.35, ey + 0.2, ex + 0.9, ey - 0.55, ex - 0.6, ey - 0.45]); ctx.fill(); } // liner/shadow round the eye (Athena)
  if (paint === 'darby' || painted) { /* the paint draws its own socket; the eye still shows inside it */ }
  const fem = look.body === 'f';
  fillP(ctx, '#ece6de', [ex - 0.7, ey + 0.05, ex - 0.05, ey + 0.42, ex + 0.7, ey + 0.36, ex + 0.9, ey + 0.02, ex + 0.45, ey - 0.25, ex - 0.3, ey - 0.2]);
  ell(ctx, eyeC, ex + 0.4, ey + 0.06, 0.3, 0.32); ell(ctx, '#0c0808', ex + 0.46, ey + 0.06, 0.15, 0.17); ell(ctx, '#ffffff', ex + 0.33, ey + 0.18, 0.07, 0.07);
  stroke(ctx, '#1a1012', fem ? 0.3 : 0.36, [ex - 0.8, ey + 0.12, ex - 0.05, ey + 0.5, ex + 0.7, ey + 0.44, ex + 0.98, ey + 0.08]); // upper lid (heavy, hooded for men)
  if (fem) stroke(ctx, '#1a1012', 0.2, [ex + 0.7, ey + 0.44, ex + 1.15, ey + 0.66]); // lashes flick
  else { ctx.globalAlpha = 0.6; stroke(ctx, sD, 0.3, [ex - 0.7, ey + 0.72, ex + 0.2, ey + 0.86, ex + 0.9, ey + 0.66]); ctx.globalAlpha = 1; } // lid crease under the brow
  if (!painted && paint !== 'darby') stroke(ctx, sD, 0.16, [ex - 0.5, ey - 0.25, ex + 0.5, ey - 0.33, ex + 0.9, ey - 0.02]); // lower lid
  // ---- brow: tapered, hair colour (or a dark skin tone when bald); angled down at the front = intense
  const browC = painted ? '#101012' : (look.brow || (look.hair && look.hair.style === 'bald' ? mix(skin, '#2a1a12', 0.6) : hairC));
  if (fem) fillP(ctx, browC, [ex - 1.1, ey + 1.0, ex + 0.2, ey + 1.38, ex + 1.3, ey + 1.15, ex + 1.25, ey + 0.92, ex + 0.2, ey + 1.08, ex - 1.1, ey + 0.78]);
  else fillP(ctx, browC, [ex - 1.3, ey + 1.2, ex + 0.2, ey + 1.5, ex + 1.4, ey + 1.18, ex + 1.35, ey + 0.72, ex + 0.2, ey + 0.95, ex - 1.3, ey + 0.82]);
  if (!painted) { ctx.globalAlpha = 0.5; stroke(ctx, sD, 0.25, [ex + 0.2, ey + 1.6, ex + 1.2, ey + 1.5]); ctx.globalAlpha = 1; } // brow ridge
  // ---- mouth: lips at the front of the face, corner crease
  if (!painted) { const my = -2.55; fillP(ctx, lip, [nx - 1.55, my + 0.1, nx - 0.3, my + 0.45, nx + 0.15, my + 0.25, nx + 0.1, my - 0.35, nx - 0.5, my - 0.55, nx - 1.55, my - 0.05]); stroke(ctx, shade(lip, -0.35), 0.22, [nx - 1.6, my + 0.02, nx - 0.4, my + 0.12, nx + 0.15, my + 0.05]); stroke(ctx, sD, 0.2, [nx - 1.75, my + 0.35, nx - 1.65, my - 0.25]); ctx.globalAlpha = 0.45; stroke(ctx, sD, 0.2, [nx - 0.8, -1.3, nx - 1.55, my + 0.55]); ctx.globalAlpha = 1; } // nasolabial fold
  // chin point
  if (!painted) { ctx.globalAlpha = 0.5; curve(ctx, sD, 0.25, nx - 1.6, -ry + 0.6, nx - 0.7, -ry + 0.1, nx - 0.2, -ry + 0.9); ctx.globalAlpha = 1; }
  if (paint === 'darby' || painted) paintTop(ctx, paint, f, rx, ry, ex, ey); // socket/teeth over the features
  if (fc.style && fc.style !== 'none' && !painted) facialHD(ctx, fc, skin, rx, ry, shape);
  return true;
}

/** the paint base (white) and where it stops; features then draw over it */
function paintLayer(ctx, kind, f, rx, ry, shape) {
  const W = hex(f.c1 || '#f0f0ec'), K = hex(f.c2 || '#141414');
  ctx.save(); headPath(ctx, shape, rx, ry); ctx.clip();
  if (kind === 'skull' || kind === 'jeff') { // full face painted white from the hairline to the chin, back to the ear
    fillP(ctx, W, [0.15, ry + 1, rx + 2, ry + 1, rx + 2, -ry - 1, -0.2, -ry - 1, -0.9, -2.5, 0.0, -0.2]);
    ctx.globalAlpha = 0.18; fillP(ctx, '#7a7a86', [0.15, -0.3, 1.6, -1.6, 2.0, -ry - 1, -0.2, -ry - 1, -0.9, -2.5]); ctx.globalAlpha = 1; } // soft shade on the jaw
  if (kind === 'darby') { // Darby Allin: half-skull paint — front of the face painted from the brow to the chin with a ragged edge down the cheek,
    // the rest bare (in profile the painted half reads as the front of the face, the bare side as the cheek/ear)
    fillP(ctx, W, [1.2, ry - 0.9, rx + 2, ry - 0.6, rx + 2, -ry - 1, 0.9, -ry - 1, 1.5, -3.0, 0.8, -2.0, 1.4, -1.0, 0.9, 0.1, 1.5, 1.0, 0.9, 2.2]);
    ctx.fillStyle = shade(W, -0.35); for (const [x, y] of [[1.1, -0.6], [1.3, 1.5], [1.0, -2.6], [1.6, -3.6]]) { ctx.fillRect(x - 0.12, y - 0.12, 0.3, 0.3); } // chipped paint specks along the edge
  }
  if (kind === 'half') { ctx.fillStyle = hex(f.c1); ctx.fillRect(0, -1, rx + 2, ry + 2); }
  ctx.restore();
}
/** skull details over the features: eye socket, nose hole, teeth across the mouth; Jeff Hardy's stripes + third eye */
function paintTop(ctx, kind, f, rx, ry, ex, ey) {
  const K = hex(f.c2 || '#141414'), R = hex(f.c3 || '#c8283a'), W = hex(f.c1 || '#f0f0ec'), nx = rx;
  // black socket round the eye (the eye white/iris stay visible inside: drawn again on top, smaller)
  fillP(ctx, K, [ex - 1.55, ey + 0.35, ex - 1.0, ey + 1.6, ex + 0.4, ey + 1.95, ex + 1.45, ey + 1.55, ex + 1.7, ey + 0.4, ex + 1.35, ey - 0.75, ex + 0.2, ey - 1.15, ex - 0.9, ey - 0.75]);
  fillP(ctx, '#e6e2dc', [ex - 0.5, ey + 0.05, ex + 0.1, ey + 0.45, ex + 0.75, ey + 0.38, ex + 0.9, ey + 0.02, ex + 0.45, ey - 0.3, ex - 0.2, ey - 0.25]); ell(ctx, '#2a1a12', ex + 0.42, ey + 0.05, 0.3, 0.34); ell(ctx, '#080606', ex + 0.47, ey + 0.05, 0.15, 0.18);
  // nose: painted white with a black nose-hole at the tip
  fillP(ctx, W, [nx - 0.9, 1.25, nx + 0.1, 0.35, nx + 0.85, -0.95, nx + 0.55, -1.3, nx - 0.15, -1.4, nx - 0.9, -1.1]); fillP(ctx, K, [nx - 0.55, -0.2, nx + 0.7, -0.9, nx + 0.5, -1.35, nx - 0.5, -1.35]);
  // mouth: black band from the lips back across the cheek, white teeth
  const my = -2.55; fillP(ctx, K, [nx + 0.2, my + 0.75, nx + 0.2, my - 0.8, 0.9, my - 0.75, 0.7, my + 0.55]);
  ctx.fillStyle = W; for (let x = 1.15; x < nx - 0.05; x += 0.55) { ctx.fillRect(x, my + 0.18, 0.32, 0.48); ctx.fillRect(x, my - 0.66, 0.32, 0.48); }
  if (kind === 'darby') { fillP(ctx, K, [nx - 2.2, -0.6, nx - 0.9, -0.8, nx - 1.3, -1.8, nx - 2.5, -1.5]); } // hollow cheek under the socket
  if (kind === 'jeff') { // Jeff Hardy: red + blue bars across the forehead, a small third eye in the middle of the brow, black chin
    ctx.save(); headPath(ctx, 'round', rx, ry); ctx.clip(); ctx.fillStyle = R; P(ctx, [0.9, 2.3, rx + 1, 2.4, rx + 1, 2.08, 0.9, 1.98]); ctx.fill(); ctx.fillStyle = '#2a6ad8'; P(ctx, [0.9, 2.78, rx + 1, 2.88, rx + 1, 2.5, 0.9, 2.42]); ctx.fill(); ctx.restore();
    fillP(ctx, K, [nx - 0.9, -ry + 0.1, nx + 0.1, -ry + 0.5, nx - 0.2, -3.6, nx - 1.4, -3.5]); // black chin/goatee paint
    ctx.fillStyle = R; ctx.fillRect(ex + 0.9, ey - 2.2, 0.35, 1.5); // red drip under the eye
  }
}
/** facial hair at HD: solid shapes with strand texture */
function facialHD(ctx, fc, skin, rx, ry, shape) {
  const c = hex(fc.c1), cD = shade(c, -0.25), cL = shade(c, 0.22), nx = rx, st = fc.style, c2 = fc.c2 && fc.c2 !== fc.c1 ? hex(fc.c2) : null;
  const strands = (x0, y0, x1, y1, n, col, w = 0.13) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; const x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * ((i * 7) % n) / n; ctx.moveTo(x, y); ctx.lineTo(x + 0.15, y - 0.55); } ctx.stroke(); };
  const stash = () => { fillP(ctx, c, [nx - 1.9, -1.75, nx - 0.2, -1.5, nx + 0.35, -1.75, nx + 0.2, -2.25, nx - 1.0, -2.2, nx - 1.9, -2.45]); strands(nx - 1.7, -1.8, nx + 0.1, -2.1, 6, cD); };
  ctx.save(); headPath(ctx, shape, rx + 0.35, ry + 0.6); ctx.clip();
  if (st === 'stubble') { ctx.globalAlpha = 0.55; fillP(ctx, mix(skin, c, 0.55), [0.0, 0.5, 0.9, 0.5, 1.2, -1.2, nx - 1.2, -1.6, nx + 0.3, -2.0, nx + 0.2, -3.2, nx - 0.4, -ry + 0.2, 0.6, -ry - 0.2, -1.0, -ry * 0.6, -0.6, -1.0]); ctx.globalAlpha = 0.6;
    ctx.fillStyle = shade(c, 0.05); for (let i = 0; i < 26; i++) { const x = -0.6 + ((i * 53) % 47) / 47 * (nx + 0.3), y = -1.0 - ((i * 31) % 29) / 29 * (ry - 1.3); if (x > nx - 0.2 && y > -2.0) continue; ctx.fillRect(x, y, 0.14, 0.14); } ctx.globalAlpha = 1; }
  if (st === 'beard' || st === 'fullbeard') { const d = st === 'fullbeard' ? 1.2 : 0.45;
    fillP(ctx, c, [0.0, 0.7, 1.0, 0.6, 1.25, -1.0, nx - 1.5, -1.45, nx + 0.4, -1.8, nx + 0.5 + d * 0.3, -3.0 - d * 0.3, nx - 0.3, -ry - d * 0.6, 0.9, -ry - d, -1.0, -ry * 0.62 - d * 0.3, -0.6, -1.0]);
    strands(-0.6, -1.2, nx, -ry - d * 0.4, 18, cD); strands(0.2, -1.6, nx - 0.4, -ry + 0.2, 8, cL, 0.1); if (c2) { ctx.globalAlpha = 0.7; strands(0.6, -2.0, nx - 0.2, -ry, 12, c2, 0.14); ctx.globalAlpha = 1; }
    ctx.fillStyle = shade(skin, -0.35); P(ctx, [nx - 1.4, -2.45, nx + 0.2, -2.55, nx + 0.2, -2.8, nx - 1.3, -2.75]); ctx.fill(); }
  if (st === 'goatee') { fillP(ctx, c, [nx - 1.4, -2.9, nx + 0.15, -2.85, nx + 0.2, -3.5, nx - 0.2, -ry - 0.25, nx - 1.5, -ry + 0.1, nx - 1.8, -3.6]); strands(nx - 1.5, -3.0, nx, -ry, 8, cD); }
  if (st === 'chinstrap') { ctx.strokeStyle = c; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(0.1, 0.4); ctx.quadraticCurveTo(0.2, -ry + 0.3, nx - 0.4, -ry + 0.5); ctx.stroke(); }
  if (st === 'longbeard') { fillP(ctx, c, [-1.5, -1.6, nx + 0.5, -1.8, nx - 0.3, -8.6, 0.6, -7.9]); strands(-1.0, -2.0, nx - 0.5, -8.0, 14, cD); }
  ctx.restore();
  if (st === 'mustache' || st === 'horseshoe' || st === 'goatee' || st === 'fullbeard' || st === 'beard') stash();
  if (st === 'horseshoe') fillP(ctx, c, [nx - 1.4, -1.9, nx - 0.85, -1.9, nx - 0.7, -4.4, nx - 1.3, -4.4]);
  if (st === 'longbeard') stash();
}

// ---- HD hair/headwear detail over the sprite.js shapes (drawn after them, same units)
export function hairHD(ctx, look, rx, ry) {
  const h = look.hair || {}, st = h.style, hat = look.hat || {};
  if (hat.style === 'wrap') { // bandana tied round the head (Nick Gage): paisley teardrops, fold line, knot at the back
    const c1 = hex(hat.c1), c2 = hex(hat.c2 || '#e0e0e0'); ctx.fillStyle = shade(c1, -0.35); ctx.fillRect(-rx - 0.5, 1.7, rx * 2 + 1.0, 0.35);
    ctx.fillStyle = shade(c1, 0.15); ctx.fillRect(-rx - 0.5, 3.75, rx * 2 + 1.0, 0.3);
    for (let i = 0; i < 6; i++) { const x = -rx + 0.4 + i * 1.5, y = 2.5 + (i % 2) * 0.75; ctx.fillStyle = c2; ctx.beginPath(); ctx.ellipse(x, y, 0.42, 0.3, 0.6, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.moveTo(x + 0.25, y + 0.2); ctx.quadraticCurveTo(x + 0.75, y + 0.55, x + 0.55, y + 0.05); ctx.lineWidth = 0.14; ctx.strokeStyle = c2; ctx.stroke(); ctx.fillStyle = c1; ctx.fillRect(x - 0.1, y - 0.05, 0.16, 0.12); }
    ctx.fillStyle = c1; P(ctx, [-rx - 0.4, 2.6, -rx - 2.2, 3.3, -rx - 2.5, 1.9, -rx - 0.5, 1.9]); ctx.fill(); P(ctx, [-rx - 0.6, 2.2, -rx - 1.6, 0.2, -rx - 0.8, 0.0, -rx - 0.1, 1.9]); ctx.fill(); // knot + tails
    ctx.fillStyle = c2; ctx.fillRect(-rx - 1.8, 2.4, 0.3, 0.3); ctx.fillRect(-rx - 1.1, 0.8, 0.3, 0.3);
  }
  if (h.style === 'bald' || !st) { // scalp sheen on a bald head
    const sk = hex(look.skin); ctx.globalAlpha = 0.55; ctx.fillStyle = shade(sk, 0.2); ctx.beginPath(); ctx.ellipse(0.6, ry - 0.9, 1.6, 0.45, -0.15, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
}
