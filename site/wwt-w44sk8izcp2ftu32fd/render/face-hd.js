// HD faces (enhancement sprint 2027-01-02, item 5 "HD head/face pass"): the head gets its own pass at the screen's full resolution
// instead of being a few pixels of the body sprite. render.js re-draws every visible head on the full-resolution overlay canvas
// (the HUD canvas) over the pixel sprite, masked by whatever is drawn in front of it; this module paints the face in that pass.
// Same head-local units as sprite.js drawHead: +x = the way he faces, +y = up, head ellipse rx × ry round (0,0), brow y≈1.7–2.3,
// eye y≈0.3–1.5, mouth y≈-2.6, chin y≈-ry. Profile view (the body is side-on), so a face shows one eye, the nose line, the lips, the ear.
// Returns false for face styles it does not draw (masks, Sting's paint, sunglasses…): sprite.js then uses its own resolution-independent
// drawing for those. Data: look.face.hd names a per-wrestler paint ('darby' half-skull, 'jeff' Jeff Hardy's painted face), set in
// data/presentation.js so pack rebuilds never drop it. Self-drawn shapes only (no photo textures, no copied art).
import { shade } from '../engine/util.js';
import { headPathS } from './sprite.js';
import { sinCaraMask } from './mask-sincara.js';
import { L08_FACES, l08Under, l08Over } from './legends08-face.js'; // premium DLC pack: Shawn Michaels + Ric Flair (2008)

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
function headPath(ctx, shape, rx, ry) { if (shape === 'jaw') return headPathS(ctx, shape, rx, ry); ctx.beginPath(); if (shape === 'square') { const r = 1.1; ctx.moveTo(-rx + r, -ry); ctx.lineTo(rx - r, -ry); ctx.quadraticCurveTo(rx, -ry, rx, -ry + r); ctx.lineTo(rx, ry - r); ctx.quadraticCurveTo(rx, ry, rx - r, ry); ctx.lineTo(-rx + r, ry); ctx.quadraticCurveTo(-rx, ry, -rx, ry - r); ctx.lineTo(-rx, -ry + r); ctx.quadraticCurveTo(-rx, -ry, -rx + r, -ry); ctx.closePath(); } else ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); }

/**
 * Paint the face (everything between the skin fill and the hair). Returns false when this style is left to sprite.js.
 * o: { blood, yell } ; hairC = hair colour (brows), bald = no hair
 */
export function drawFaceHD(ctx, look, rx, ry, shape, skin, expr) {
  const f = look.face || {}, fc = look.facial || {}, st = f.style || 'none', v = f.hd || '';
  if (!OWN.has(st) && !v) return false;
  if (v === 'sincara') { sinCaraMask(ctx, f, rx, ry, true); return true; } // Sin Cara 2011: his full hood at full resolution (render/mask-sincara.js)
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
  if (v === 'umaga') umagaPaint(ctx, f, rx, ry, shape); // Umaga's black Samoan face paint (on the skin, under the eye/nose/mouth)
  const painted = paint === 'skull' || paint === 'jeff';
  // ---- ear (behind the cheek): C-shaped rim, inner fold, lobe; Jeff Hardy's ear gauges
  if ((!painted || paint === 'jeff') && v !== 'cena' && v !== 'cardona' && v !== 'cody') {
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
  // ---- mouth: lips at the front of the face, corner crease (per-wrestler grins: see likeness() below)
  const own = v === 'cena' || v === 'cardona' || v === 'umaga' || v === 'hogan' || v === 'cody' || v === 'charlotte'; const own08 = L08_FACES.has(v);
  if (own || own08) likenessUnder(ctx, v, look, rx, ry, skin, expr);
  if (!painted && !own && !own08) { const my = -2.55; fillP(ctx, lip, [nx - 1.55, my + 0.1, nx - 0.3, my + 0.45, nx + 0.15, my + 0.25, nx + 0.1, my - 0.35, nx - 0.5, my - 0.55, nx - 1.55, my - 0.05]); stroke(ctx, shade(lip, -0.35), 0.22, [nx - 1.6, my + 0.02, nx - 0.4, my + 0.12, nx + 0.15, my + 0.05]); stroke(ctx, sD, 0.2, [nx - 1.75, my + 0.35, nx - 1.65, my - 0.25]); ctx.globalAlpha = 0.45; stroke(ctx, sD, 0.2, [nx - 0.8, -1.3, nx - 1.55, my + 0.55]); ctx.globalAlpha = 1; } // nasolabial fold
  // chin point
  if (!painted) { ctx.globalAlpha = 0.5; curve(ctx, sD, 0.25, nx - 1.6, -ry + 0.6, nx - 0.7, -ry + 0.1, nx - 0.2, -ry + 0.9); ctx.globalAlpha = 1; }
  if (paint === 'darby' || painted) paintTop(ctx, paint, f, rx, ry, ex, ey); // socket/teeth over the features
  if (fc.style && fc.style !== 'none' && !painted && v !== 'hogan') facialHD(ctx, fc, skin, rx, ry, shape); // Hogan draws his own horseshoe (likenessOver)
  if (own || own08) likenessOver(ctx, v, look, rx, ry, skin, expr);
  return true;
}

// ---- premium DLC pack likenesses (2027-01-02, by eye vs the owner's photos): John Cena (RR 2025) and Matt Cardona (2026).
// Cena: broad square jaw + square chin with a faint cleft, heavy straight brow over deep-set blue-grey eyes, strong straight nose, big
// ears set well back, tight-lipped grin with deep smile lines. Cardona: thick dark full beard up to the fade, heavy dark brows, a wide
// toothy grin through the beard; expr 'taunt' = eyes squeezed shut, mouth wide open, tongue out (his studio-photo / "woo woo woo" face).
function likenessUnder(ctx, v, look, rx, ry, skin, expr) {
  if (L08_FACES.has(v)) return l08Under(ctx, v, look, rx, ry, skin, expr);
  const sD = shade(skin, -0.16), sDD = shade(skin, -0.32), sL = shade(skin, 0.12), nx = rx, my = -2.55;
  if (v === 'charlotte') { // Charlotte Flair (2026, owner's photos IMG_2195-2198): long straight nose, high sculpted cheekbones, defined jaw,
    // full glossy pink lips in a wide confident smile (teeth showing; 'taunt' = mouth open wide, the "WOOO!")
    const pal = (look.face && look.face.pal) || [], lipC = hex(pal[1] || '#c9687a'), open = expr === 'taunt';
    ctx.save(); headPath(ctx, look.head || 'long', rx, ry); ctx.clip(); ctx.globalAlpha = 0.4; fillP(ctx, sD, [-1.0, -1.0, 0.9, -1.9, nx * 0.5, -ry + 0.2, -rx * 0.3, -ry * 0.85]); ctx.globalAlpha = 0.5; ell(ctx, sL, 2.2, -0.2, 1.1, 0.4, -0.35); ctx.globalAlpha = 1; ctx.restore(); // jaw shadow + high cheekbone light
    if (open) { fillP(ctx, '#3a1016', [nx - 1.5, my + 0.55, nx + 0.2, my + 0.5, nx + 0.25, my - 1.2, nx - 1.2, my - 1.0]); fillP(ctx, '#f4efe8', [nx - 1.35, my + 0.5, nx + 0.2, my + 0.45, nx + 0.18, my + 0.12, nx - 1.3, my + 0.18]); }
    else { fillP(ctx, '#3a1016', [nx - 1.75, my + 0.5, nx + 0.2, my + 0.42, nx + 0.15, my - 0.4, nx - 1.6, my - 0.1]); fillP(ctx, '#f4efe8', [nx - 1.5, my + 0.45, nx + 0.18, my + 0.38, nx + 0.15, my - 0.02, nx - 1.45, my + 0.1]); } // smile, top teeth
    fillP(ctx, lipC, [nx - 1.8, my + 0.5, nx - 0.9, my + 0.85, nx - 0.3, my + 0.72, nx + 0.3, my + 0.62, nx + 0.22, my + 0.42, nx - 1.6, my + 0.45]); // upper lip (full, defined bow)
    const lo = open ? -1.25 : -0.4; fillP(ctx, lipC, [nx - 1.55, my + lo + 0.25, nx + 0.15, my + lo + 0.2, nx + 0.05, my + lo - 0.35, nx - 0.9, my + lo - 0.5]); ctx.globalAlpha = 0.6; ell(ctx, '#ffd6de', nx - 0.55, my + lo - 0.15, 0.35, 0.1); ctx.globalAlpha = 1; // lower lip + gloss
    ctx.globalAlpha = 0.5; stroke(ctx, sDD, 0.15, [nx - 0.7, -1.3, nx - 1.75, my + 0.5, nx - 2.0, my + 0.75]); ctx.globalAlpha = 1; return; }
  if (v === 'umaga') { // Umaga (IMG_2181): a snarling grimace, lips drawn back off gold teeth; heavy cheeks
    fillP(ctx, '#2a0c0e', [nx - 1.7, my + 0.55, nx - 0.6, my + 0.75, nx + 0.2, my + 0.5, nx + 0.25, my - 0.45, nx - 0.6, my - 0.55, nx - 1.6, my - 0.15]); // open mouth
    fillP(ctx, '#d6a83a', [nx - 1.4, my + 0.58, nx - 0.5, my + 0.72, nx + 0.15, my + 0.48, nx + 0.14, my + 0.12, nx - 0.5, my + 0.22, nx - 1.35, my + 0.2]); // gold upper teeth
    ctx.strokeStyle = '#8a6418'; ctx.lineWidth = 0.08; ctx.beginPath(); for (const x of [nx - 1.0, nx - 0.6, nx - 0.2]) { ctx.moveTo(x, my + 0.2); ctx.lineTo(x + 0.04, my + 0.66); } ctx.stroke(); ell(ctx, '#f3e2a0', nx - 0.55, my + 0.52, 0.18, 0.06);
    fillP(ctx, '#e8dccb', [nx - 1.2, my - 0.2, nx - 0.2, my - 0.3, nx + 0.15, my - 0.2, nx + 0.1, my - 0.42, nx - 1.1, my - 0.38]); // lower teeth
    fillP(ctx, mix(skin, '#7a3434', 0.35), [nx - 1.75, my + 0.6, nx - 0.6, my + 0.95, nx + 0.35, my + 0.62, nx + 0.3, my + 0.48, nx - 0.6, my + 0.72, nx - 1.65, my + 0.45]); // upper lip, curled
    fillP(ctx, mix(skin, '#7a3434', 0.4), [nx - 1.5, my - 0.3, nx - 0.6, my - 0.6, nx + 0.3, my - 0.5, nx + 0.25, my - 0.75, nx - 0.6, my - 0.95, nx - 1.5, my - 0.55]); // lower lip, pushed out
    ctx.globalAlpha = 0.6; stroke(ctx, sDD, 0.22, [nx - 0.7, -1.2, nx - 1.75, my + 0.55, nx - 2.1, my - 0.3]); ctx.globalAlpha = 1; return; } // deep snarl line
  if (v === 'cena') {
    ctx.save(); headPath(ctx, 'jaw', rx, ry); ctx.clip();
    ctx.globalAlpha = 0.55; fillP(ctx, sD, [-1.2, -1.2, 0.6, -2.2, nx * 0.42, -ry + 0.15, -rx * 0.4, -ry * 0.86]); ctx.globalAlpha = 1; // masseter / jaw-angle shadow
    ctx.globalAlpha = 0.6; curve(ctx, sDD, 0.32, -1.4, -1.6, 0.2, -ry + 0.2, nx * 0.42, -ry + 0.05); ctx.globalAlpha = 1; // jawline
    ctx.globalAlpha = 0.45; ell(ctx, sL, nx - 0.9, -ry + 1.05, 0.55, 0.3, 0.1); ctx.globalAlpha = 0.5; stroke(ctx, sD, 0.14, [nx - 0.5, -ry + 0.35, nx - 0.55, -ry + 0.85]); ctx.globalAlpha = 1; // square chin + faint cleft
    ctx.restore();
    // grin: closed-mouth smile, corner pulled up and back, top teeth just showing
    fillP(ctx, shade(skin, -0.45), [nx - 1.9, my + 0.6, nx - 1.0, my + 0.28, nx - 0.05, my + 0.3, nx - 0.05, my - 0.02, nx - 1.0, my - 0.12, nx - 1.8, my + 0.3]); // mouth line, corner pulled up
    fillP(ctx, '#ece5da', [nx - 1.0, my + 0.24, nx - 0.3, my + 0.26, nx - 0.3, my + 0.06, nx - 0.95, my + 0.04]); // top teeth just showing
    fillP(ctx, mix(skin, '#9a4a44', 0.3), [nx - 1.2, my - 0.06, nx - 0.02, my - 0.03, nx - 0.12, my - 0.42, nx - 0.85, my - 0.5]); // lower lip
    ctx.globalAlpha = 0.55; stroke(ctx, sDD, 0.16, [nx - 0.7, -1.3, nx - 1.6, my + 0.4, nx - 1.95, my + 0.75]); ctx.globalAlpha = 1; // smile line
    ctx.globalAlpha = 0.5; stroke(ctx, sD, 0.2, [nx - 2.2, my + 0.9, nx - 2.35, my - 0.2]); ctx.globalAlpha = 1; // cheek crease
  } else if (v === 'hogan') {
    // Hulk Hogan (1993, IMG_2174): long straight nose, deep tan, wide open grin (top teeth) under the moustache, deep smile folds,
    // crow's feet; expr 'taunt' = mouth open wide, yelling (hulking up / cupping the ear)
    const yell = expr === 'taunt';
    fillP(ctx, skin, [nx - 0.9, 1.3, nx + 0.25, 0.3, nx + 1.05, -1.15, nx + 0.7, -1.5, nx - 0.15, -1.55, nx - 0.9, -1.2]); stroke(ctx, sD, 0.2, [nx + 1.05, -1.15, nx + 0.7, -1.5, nx - 0.15, -1.55]); ell(ctx, sDD, nx - 0.3, -1.15, 0.45, 0.28, 0.3); // longer, straight nose
    if (yell) { fillP(ctx, '#2a0c0e', [nx - 1.8, my + 0.5, nx + 0.15, my + 0.5, nx + 0.1, my - 1.45, nx - 1.5, my - 1.2]); fillP(ctx, '#efe8dc', [nx - 1.65, my + 0.45, nx + 0.1, my + 0.45, nx + 0.08, my + 0.12, nx - 1.6, my + 0.15]); fillP(ctx, '#b24a52', [nx - 1.3, my - 1.2, nx - 0.1, my - 1.25, nx - 0.3, my - 0.75, nx - 1.2, my - 0.7]); }
    else { fillP(ctx, '#2a0c0e', [nx - 1.95, my + 0.42, nx + 0.15, my + 0.42, nx + 0.05, my - 0.55, nx - 1.7, my - 0.25]); fillP(ctx, '#efe8dc', [nx - 1.75, my + 0.38, nx + 0.1, my + 0.38, nx + 0.06, my - 0.02, nx - 1.65, my + 0.05]); } // big grin, top teeth
    fillP(ctx, mix(skin, '#9a4a44', 0.3), [nx - 1.6, my - (yell ? 1.35 : 0.5), nx + 0.0, my - (yell ? 1.5 : 0.58), nx - 0.15, my - (yell ? 1.9 : 0.95), nx - 1.2, my - (yell ? 1.75 : 0.85)]); // lower lip
    ctx.globalAlpha = 0.6; stroke(ctx, sDD, 0.2, [nx - 0.75, -1.35, nx - 1.9, my + 0.3, nx - 2.25, my - 0.6]); ctx.globalAlpha = 1; // deep smile fold
    ctx.globalAlpha = 0.45; stroke(ctx, sDD, 0.14, [nx - 1.95, 1.0, nx - 2.55, 0.75]); stroke(ctx, sDD, 0.14, [nx - 1.95, 0.6, nx - 2.6, 0.35]); stroke(ctx, sDD, 0.14, [nx - 2.0, 1.35, nx - 2.5, 1.35]); ctx.globalAlpha = 1; // crow's feet (squinting smile)
    ctx.globalAlpha = 0.4; ell(ctx, sL, nx - 1.6, -0.55, 0.85, 0.45, -0.2); ctx.globalAlpha = 1; // cheek lifted by the grin
  } else if (v === 'cody') { // Cody Rhodes (2026): long straight nose, defined square chin, lean cheeks, lips parted (his usual open-mouthed look)
    ctx.save(); headPath(ctx, 'jaw', rx, ry); ctx.clip();
    ctx.globalAlpha = 0.45; fillP(ctx, sD, [-1.0, -1.0, 0.9, -1.9, nx * 0.45, -ry + 0.2, -rx * 0.35, -ry * 0.88]); ctx.globalAlpha = 1; // jaw-angle shadow
    ctx.globalAlpha = 0.55; curve(ctx, sDD, 0.28, -1.3, -1.5, 0.4, -ry + 0.15, nx * 0.5, -ry + 0.05); ctx.globalAlpha = 1; // jawline
    ctx.globalAlpha = 0.5; ell(ctx, sL, nx - 0.85, -ry + 1.0, 0.6, 0.35, 0.1); ctx.globalAlpha = 1; // prominent chin
    ctx.globalAlpha = 0.18; ell(ctx, sD, 1.5, -1.0, 1.2, 0.6, -0.4); ctx.globalAlpha = 1; // lean hollow under the cheekbone
    ctx.restore();
    const open = expr === 'taunt' || expr === 'yell';
    fillP(ctx, '#2a0e10', [nx - 1.55, my + 0.38, nx - 0.15, my + 0.34, nx - 0.05, my - (open ? 1.0 : 0.42), nx - 1.2, my - (open ? 0.85 : 0.3)]); // parted lips
    fillP(ctx, '#efe9df', [nx - 1.3, my + 0.34, nx - 0.2, my + 0.31, nx - 0.2, my + 0.08, nx - 1.25, my + 0.12]); // top teeth
    fillP(ctx, mix(skin, '#a0524a', 0.32), [nx - 1.35, my - (open ? 0.9 : 0.36), nx - 0.08, my - (open ? 1.0 : 0.44), nx - 0.2, my - (open ? 1.35 : 0.78), nx - 1.0, my - (open ? 1.3 : 0.8)]); // lower lip
    fillP(ctx, mix(skin, '#a0524a', 0.25), [nx - 1.5, my + 0.42, nx - 0.15, my + 0.38, nx + 0.05, my + 0.62, nx - 1.2, my + 0.7]); // upper lip
    ctx.globalAlpha = 0.5; stroke(ctx, sDD, 0.16, [nx - 0.75, -1.3, nx - 1.55, my + 0.55, nx - 1.85, my + 0.2]); ctx.globalAlpha = 1; // smile line
  } else if (v === 'cardona') {
    const open = expr === 'taunt';
    if (open) { fillP(ctx, '#2a0c10', [nx - 1.6, my + 0.55, nx + 0.35, my + 0.45, nx + 0.45, my - 1.35, nx - 1.3, my - 1.1]); fillP(ctx, '#f1ece4', [nx - 1.4, my + 0.5, nx + 0.35, my + 0.42, nx + 0.33, my + 0.08, nx - 1.35, my + 0.15]); }
    else { fillP(ctx, '#2a0c10', [nx - 1.8, my + 0.5, nx + 0.25, my + 0.45, nx + 0.2, my - 0.55, nx - 1.6, my - 0.2]); fillP(ctx, '#f1ece4', [nx - 1.55, my + 0.45, nx + 0.22, my + 0.4, nx + 0.2, my - 0.02, nx - 1.5, my + 0.08]); fillP(ctx, '#e6ded2', [nx - 1.35, my - 0.42, nx + 0.15, my - 0.5, nx + 0.15, my - 0.28, nx - 1.3, my - 0.2]); } // wide toothy grin
  }
}
function likenessOver(ctx, v, look, rx, ry, skin, expr) {
  if (L08_FACES.has(v)) return l08Over(ctx, v, look, rx, ry, skin, expr);
  const sD = shade(skin, -0.16), sDD = shade(skin, -0.32), nx = rx, my = -2.55, ex = 2.75, ey = 0.78;
  if (v === 'charlotte') { const pal = (look.face && look.face.pal) || [], shadow = hex(pal[0] || '#d46ac8'), shadow2 = hex(pal[2] || '#f2a6e0');
    ctx.globalAlpha = 0.85; fillP(ctx, shadow, [ex - 1.2, ey + 0.35, ex - 0.2, ey + 1.0, ex + 0.9, ey + 0.95, ex + 1.35, ey + 0.35, ex + 0.9, ey + 0.5, ex - 0.1, ey + 0.55]); ctx.globalAlpha = 0.7; fillP(ctx, shadow2, [ex - 0.6, ey + 0.55, ex + 0.2, ey + 0.95, ex + 0.9, ey + 0.88, ex + 0.9, ey + 0.55]); ctx.globalAlpha = 1; // bold eyeshadow up to the brow (pink/violet with the QUEEN gear)
    stroke(ctx, '#140a0e', 0.34, [ex - 0.8, ey + 0.14, ex - 0.05, ey + 0.52, ex + 0.7, ey + 0.46, ex + 1.05, ey + 0.2]); stroke(ctx, '#140a0e', 0.22, [ex + 0.65, ey + 0.46, ex + 1.25, ey + 0.78]); stroke(ctx, '#140a0e', 0.18, [ex + 0.35, ey + 0.52, ex + 0.75, ey + 0.86]); // lashes + winged liner
    fillP(ctx, hex(look.brow || '#9a7a52'), [ex - 1.0, ey + 1.05, ex + 0.3, ey + 1.5, ex + 1.35, ey + 1.32, ex + 1.3, ey + 1.12, ex + 0.3, ey + 1.22, ex - 1.0, ey + 0.86]); // arched, groomed brow
    ctx.globalAlpha = 0.35; ell(ctx, '#e88a90', 2.0, -0.7, 1.0, 0.55, -0.3); ctx.globalAlpha = 1; return; } // blush
  if (v === 'umaga') { const K = hex((look.face && look.face.c1) || '#0f0f11'); // over the features: paint stripes on the nose bridge, thin moustache, the wide-open glare
    ctx.save(); ctx.beginPath(); ctx.moveTo(nx - 0.9, 1.25); ctx.lineTo(nx + 0.1, 0.35); ctx.lineTo(nx + 0.85, -0.95); ctx.lineTo(nx - 0.9, -1.1); ctx.closePath(); ctx.clip();
    for (const y of [0.9, 0.15, -0.55]) fillP(ctx, K, [nx - 1.0, y, nx + 1.0, y - 0.55, nx + 1.0, y - 0.85, nx - 1.0, y - 0.3]); ctx.restore(); // nose-bridge stripes
    fillP(ctx, '#141012', [nx - 1.7, my + 0.95, nx - 0.6, my + 1.15, nx + 0.35, my + 0.85, nx + 0.3, my + 0.7, nx - 0.6, my + 0.98, nx - 1.75, my + 0.75]); // thin moustache
    fillP(ctx, '#141012', [nx - 1.8, my + 0.8, nx - 1.55, my + 0.8, nx - 1.45, my - 1.2, nx - 1.7, my - 1.2]); // down the corner of the mouth
    ell(ctx, '#ece6de', ex + 0.2, ey + 0.08, 0.72, 0.36); ell(ctx, hex(look.eyes || '#2a1a10'), ex + 0.45, ey + 0.06, 0.3, 0.33); ell(ctx, '#0c0808', ex + 0.5, ey + 0.06, 0.15, 0.17); ell(ctx, '#ffffff', ex + 0.38, ey + 0.18, 0.07, 0.07); // wide glare: white shows round the iris
    stroke(ctx, '#0e0a0c', 0.34, [ex - 0.55, ey + 0.2, ex + 0.2, ey + 0.5, ex + 0.95, ey + 0.32]); return; }
  if (v === 'cena') {
    // big ear set back, heavy straight brow + deep socket shadow
    fillP(ctx, shade(skin, -0.08), [ex - 0.85, ey + 0.55, ex + 0.95, ey + 0.5, ex + 1.0, ey + 0.2, ex + 0.2, ey + 0.28, ex - 0.8, ey + 0.2]); stroke(ctx, '#1a1012', 0.3, [ex - 0.75, ey + 0.2, ex + 0.2, ey + 0.28, ex + 0.98, ey + 0.2]); // heavy hooded upper lid (deep-set eyes)
    ctx.globalAlpha = 0.5; fillP(ctx, sDD, [ex - 1.3, ey + 0.55, ex + 1.45, ey + 0.6, ex + 1.5, ey + 0.95, ex - 1.3, ey + 1.05]); ctx.globalAlpha = 1;
    fillP(ctx, hex(look.brow || look.hair.c1), [ex - 1.45, ey + 1.0, ex + 0.3, ey + 1.32, ex + 1.5, ey + 1.18, ex + 1.5, ey + 0.82, ex + 0.3, ey + 0.92, ex - 1.45, ey + 0.72]);
    ctx.globalAlpha = 0.35; stroke(ctx, sDD, 0.2, [ex - 0.6, ey - 0.55, ex + 0.7, ey - 0.62]); ctx.globalAlpha = 1; // under-eye line
  } else if (v === 'hogan') {
    // smiling lower lid (eye narrowed), pale blond brow; thick blond walrus horseshoe from under the nose over the top lip, the ends hanging
    // past the mouth corner down to the jaw line, strand texture + a light top edge
    fillP(ctx, skin, [ex - 0.55, ey - 0.32, ex + 0.9, ey - 0.38, ex + 0.95, ey - 0.02, ex - 0.5, ey - 0.1]); stroke(ctx, shade(skin, -0.2), 0.18, [ex - 0.5, ey - 0.1, ex + 0.4, ey - 0.02, ex + 0.95, ey + 0.05]);
    const c = hex((look.facial && look.facial.c1) || '#e6d29a'), cD = shade(c, -0.22), cL = shade(c, 0.25);
    fillP(ctx, c, [nx - 2.15, -1.45, nx - 0.4, -1.35, nx + 0.35, -1.6, nx + 0.55, -2.15, nx + 0.2, -2.45, nx - 0.25, my + 0.15, nx - 1.1, my + 0.2, nx - 1.5, -ry + 0.55, nx - 2.05, -ry + 0.45, nx - 2.3, my - 0.4, nx - 2.35, -2.0]);
    ctx.globalAlpha = 0.45; ctx.strokeStyle = cD; ctx.lineWidth = 0.09; ctx.lineCap = 'round'; ctx.beginPath(); for (let i = 0; i < 5; i++) { const x = nx - 1.9 + i * 0.5; ctx.moveTo(x, -1.75); ctx.lineTo(x - 0.15, -2.3); } for (let i = 0; i < 2; i++) { const x = nx - 2.0 + i * 0.3; ctx.moveTo(x, my - 0.2); ctx.lineTo(x + 0.05, -ry + 0.9); } ctx.stroke(); ctx.globalAlpha = 1;
    ctx.globalAlpha = 0.5; fillP(ctx, cD, [nx - 2.05, -ry + 0.45, nx - 1.5, -ry + 0.55, nx - 1.55, -ry + 0.9, nx - 2.1, -ry + 0.85]); ctx.globalAlpha = 1; // tips
    stroke(ctx, cL, 0.16, [nx - 2.0, -1.5, nx - 0.4, -1.42, nx + 0.3, -1.65]);
    fillP(ctx, hex(look.brow || '#d8c48e'), [ex - 1.3, ey + 1.18, ex + 0.2, ey + 1.45, ex + 1.4, ey + 1.2, ex + 1.35, ey + 0.86, ex + 0.2, ey + 1.02, ex - 1.3, ey + 0.86]);
  } else if (v === 'cody') {
    fillP(ctx, shade(skin, -0.06), [ex - 0.8, ey + 0.5, ex + 0.95, ey + 0.46, ex + 1.0, ey + 0.2, ex + 0.2, ey + 0.34, ex - 0.8, ey + 0.22]); stroke(ctx, '#1a1012', 0.28, [ex - 0.75, ey + 0.22, ex + 0.2, ey + 0.36, ex + 0.98, ey + 0.2]); // lid
    fillP(ctx, hex(look.brow || '#9a7a4e'), [ex - 1.35, ey + 1.05, ex + 0.3, ey + 1.4, ex + 1.45, ey + 1.22, ex + 1.45, ey + 0.92, ex + 0.3, ey + 1.02, ex - 1.35, ey + 0.8]); // straight dark-blond brow (darker than the bleached hair)
    ctx.globalAlpha = 0.3; for (const y of [ey + 2.0, ey + 2.5]) stroke(ctx, sDD, 0.14, [ex - 0.6, y, ex + 0.9, y + 0.08]); ctx.globalAlpha = 1; // forehead lines
    stroke(ctx, shade(skin, 0.14), 0.22, [nx - 0.25, 1.1, nx + 0.55, -0.7]); // long straight nose bridge highlight
  } else if (v === 'cardona') {
    const c = hex((look.facial && look.facial.c1) || '#24180f'), open = expr === 'taunt';
    // thicker beard up the cheek to the fade (sideburn), moustache over the grin, darker brows
    ctx.save(); headPath(ctx, 'jaw', rx + 0.45, ry + 0.7); ctx.clip(); fillP(ctx, c, [-0.2, 1.0, 0.9, 0.9, 1.3, -0.6, nx - 1.6, -1.2, nx - 1.9, my - 0.4, nx - 1.8, -ry - 1.4, 0.6, -ry - 1.6, -1.4, -ry * 0.55, -0.9, 0.2]); ctx.restore();
    ctx.strokeStyle = shade(c, 0.25); ctx.lineWidth = 0.12; ctx.beginPath(); for (let i = 0; i < 22; i++) { const x = -0.6 + ((i * 37) % 23) / 23 * (nx - 1.2), y = -0.8 - ((i * 53) % 19) / 19 * (ry + 0.6); ctx.moveTo(x, y); ctx.lineTo(x + 0.2, y - 0.6); } ctx.stroke();
    fillP(ctx, c, [nx - 2.0, -1.55, nx - 0.2, -1.45, nx + 0.4, my + 0.45, nx - 1.2, my + 0.55, nx - 2.0, my + 0.35]); // moustache
    if (open) { // tongue out over the beard, eyes squeezed shut
      fillP(ctx, '#d86a78', [nx - 0.9, my + 0.1, nx + 0.45, my + 0.05, nx + 0.55, my - 2.0, nx + 0.05, my - 2.55, nx - 0.55, my - 2.2]); stroke(ctx, '#b04a58', 0.16, [nx - 0.15, my - 0.3, nx - 0.05, my - 1.9]);
      fillP(ctx, skin, [ex - 0.9, ey - 0.35, ex + 1.0, ey - 0.4, ex + 1.05, ey + 0.55, ex - 0.9, ey + 0.5]); stroke(ctx, '#1a1012', 0.34, [ex - 0.8, ey + 0.2, ex + 0.1, ey + 0.05, ex + 0.95, ey + 0.2]); stroke(ctx, sD, 0.2, [ex + 0.9, ey - 0.1, ex + 1.35, ey - 0.45]); stroke(ctx, sD, 0.2, [ex + 0.95, ey + 0.3, ex + 1.35, ey + 0.55]); }
    fillP(ctx, '#1c130d', [ex - 1.4, ey + 1.05, ex + 0.2, ey + 1.5, ex + 1.5, ey + 1.2, ex + 1.5, ey + 0.82, ex + 0.2, ey + 1.0, ex - 1.4, ey + 0.8]); // heavy dark brow (angled down at the front)
  }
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
  if (hat.style === 'bandana' && hat.print === 'hulkamania') { // Hulk Hogan's yellow HULKAMANIA bandana (IMG_2174): red diagonal stripes round the sides + back, the word in red on the front
    const c1 = hex(hat.c1), c2 = hex(hat.c2 || '#d4161e');
    ctx.save(); ctx.beginPath(); ctx.ellipse(-0.3, 2.0, rx + 0.5, ry - 2.0 + 0.7, 0, 0, Math.PI); ctx.closePath(); ctx.clip();
    ctx.fillStyle = c1; ctx.fillRect(-rx - 1, 2.0, rx * 2 + 2, ry + 1); ctx.fillStyle = shade(c1, -0.22); ctx.fillRect(-rx - 1, 2.0, rx * 2 + 2, 0.32); // lower hem shadow
    ctx.fillStyle = c2; for (let i = 0; i < 7; i++) { const x = -rx - 0.6 + i * 0.8; P(ctx, [x, 2.0, x + 0.16, 2.0, x + 1.35, ry + 0.8, x + 1.19, ry + 0.8]); ctx.fill(); }
    ctx.fillStyle = c1; ctx.fillRect(0.9, 2.3, rx + 1, 1.5); ctx.restore();
    ctx.save(); const flip = ctx.getTransform().a < 0; ctx.translate(rx * 0.45 + 0.5, 2.75); ctx.scale(flip ? -1 : 1, -1); ctx.fillStyle = c2; ctx.font = 'bold 1px Impact, Arial Black, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.save(); ctx.scale(0.4, 1.0); ctx.fillText('HULKAMANIA', 0, 0); ctx.restore(); ctx.restore(); // front band lettering (reads the right way round whichever way he faces)
    ctx.fillStyle = c1; P(ctx, [-rx - 0.4, 2.5, -rx - 2.3, 3.2, -rx - 2.5, 1.5, -rx - 0.5, 1.6]); ctx.fill(); ctx.fillStyle = c2; ctx.fillRect(-rx - 2.0, 2.0, 0.25, 1.0); ctx.fillRect(-rx - 1.4, 1.9, 0.25, 1.0); // knot at the back
  }
  if (st === 'fade' || st === 'fadetop' || st === 'buzzfade') { const tall = st === 'fadetop', tight = st === 'buzzfade', c1 = hex(h.c1), c2 = hex(h.c2 || h.c1); // buzzfade: tight clipper fade + a short combed top (Cena 2025, owner v3)
    const y0 = tall ? 1.3 : tight ? 0.9 : 1.7, y1 = tall ? 2.6 : tight ? 2.3 : 2.8; // the fade line (back → front), as sprite.js hairShape draws the top
    ctx.save(); headPath(ctx, look.head || 'round', rx + 0.05, ry + 0.05); ctx.clip(); ctx.beginPath(); ctx.moveTo(-rx - 2, y0 + 0.05); ctx.lineTo(1.0, y0 + (y1 - y0) * (rx + 3) / (2 * rx + 6) + 0.05); ctx.lineTo(1.05, 2.35); ctx.lineTo(0.95, -0.2); ctx.lineTo(0.3, -0.2); ctx.lineTo(0.25, -2.0); ctx.lineTo(-rx - 2, -3.6); ctx.closePath(); ctx.clip();
    const g = ctx.createLinearGradient(0, y0 + 0.2, 0, -3.4); g.addColorStop(0, c2); g.addColorStop(tight ? 0.6 : 0.45, mix(c2, hex(look.skin), tight ? 0.2 : 0.35)); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.globalAlpha = tight ? 0.95 : 0.9; ctx.fillStyle = g; ctx.fillRect(-rx - 2, -4, rx * 2 + 4, y0 + 5); // soft clipper fade: darkest under the top, skin showing by the nape
    ctx.globalAlpha = 0.5; ctx.fillStyle = shade(c2, -0.25); for (let i = 0; i < 70; i++) { const x = -rx + ((i * 29) % 37) / 37 * (rx + 1.2), y = -3.2 + ((i * 17) % 31) / 31 * (y0 + 3.2); ctx.fillRect(x, y, 0.1, 0.1); } ctx.restore(); // stubble grain
    if (look.face && (look.face.hd === 'cena' || look.face.hd === 'cardona' || look.face.hd === 'cody')) { const sk = hex(look.skin), sD = shade(sk, -0.16), sDD = shade(sk, -0.32), big = look.face.hd === 'cena'; // ear over the fade (Cena: big ears set well back)
      const ex = big ? -0.7 : -0.55, ew = big ? 1.15 : 0.95, eh = big ? 1.7 : 1.4; ell(ctx, sD, ex, 0.15, ew, eh, -0.12); ell(ctx, sk, ex + 0.12, 0.2, ew * 0.74, eh * 0.78, -0.12); curve(ctx, sDD, 0.26, ex + 0.45, eh * 0.75, ex - 0.55, 0.5, ex + 0.1, -eh * 0.6); ell(ctx, sDD, ex + 0.3, 0.05, 0.24, 0.34); }
    ctx.strokeStyle = shade(c1, -0.3); ctx.lineWidth = 0.14; ctx.lineCap = 'round'; ctx.beginPath(); for (let i = 0; i < (tall ? 16 : 11); i++) { const k = i / (tall ? 15 : 10), x = 2.4 - k * 5.2, y = ry + (tall ? 0.9 : tight ? 0.05 : 0.35) - k * k * (tight ? 1.9 : 1.6); ctx.moveTo(x, y); ctx.lineTo(x - (tight ? 0.5 : 0.9), y + (tall ? 0.55 : tight ? 0.04 : 0.12) - k * (tight ? 0.3 : 0.5)); } ctx.stroke(); // strands: swept back (Cena) / up and back, textured (Cardona)
    ctx.strokeStyle = shade(c1, 0.3); ctx.lineWidth = 0.12; ctx.beginPath(); for (let i = 0; i < 7; i++) { const k = i / 6, x = 2.0 - k * 4.0, y = ry + (tall ? 1.1 : tight ? 0.2 : 0.5) - k * k * 1.2; ctx.moveTo(x, y); ctx.lineTo(x - (tight ? 0.4 : 0.7), y + (tall ? 0.4 : tight ? 0.03 : 0.08)); } ctx.stroke();
  }
  if (h.style === 'bald' || !st) { // scalp sheen on a bald head
    const sk = hex(look.skin); ctx.globalAlpha = 0.55; ctx.fillStyle = shade(sk, 0.2); ctx.beginPath(); ctx.ellipse(0.6, ry - 0.9, 1.6, 0.45, -0.15, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
}

// Umaga (2009, owner photo IMG_2181): black paint in profile — nested chevrons + a centre stripe on the forehead, a thick band over the
// brow sweeping back past the outer eye and down into a spiral (koru) on the cheek, and a hooked sweep along the jaw. Self-drawn shapes.
function umagaPaint(ctx, f, rx, ry, shape) {
  const K = hex(f.c1 || '#0f0f11'), ex = 2.75, ey = 0.78, nx = rx;
  ctx.save(); headPath(ctx, shape, rx, ry); ctx.clip(); ctx.fillStyle = K; ctx.strokeStyle = K; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [y0, w] of [[2.55, 0.42], [3.3, 0.42], [4.05, 0.42]]) { ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(0.6, y0 + 1.25); ctx.lineTo(nx - 0.55, y0 - 0.05); ctx.stroke(); } // nested chevrons (the V's near arm)
  fillP(ctx, K, [nx - 0.85, ry + 0.5, nx + 0.5, ry + 0.5, nx + 0.4, 1.55, nx - 0.3, 1.5]); // centre stripe down to the bridge
  // band: from the front of the brow back over the eye to the temple, down behind the eye and forward into a spiral on the cheek
  ctx.lineWidth = 0.95; ctx.beginPath(); ctx.moveTo(ex + 1.35, ey + 1.55); ctx.bezierCurveTo(ex + 0.3, ey + 2.2, ex - 1.2, ey + 2.0, ex - 1.7, ey + 0.9); ctx.bezierCurveTo(ex - 2.1, ey - 0.2, ex - 1.9, ey - 1.6, ex - 0.9, ey - 2.05);
  ctx.bezierCurveTo(ex + 0.1, ey - 2.4, ex + 0.5, ey - 1.3, ex - 0.2, ey - 1.15); ctx.stroke(); ctx.beginPath(); ctx.arc(ex - 0.45, ey - 1.5, 0.38, 0, 7); ctx.fill(); // spiral eye of the koru
  fillP(ctx, K, [ex + 1.5, ey + 1.2, ex + 1.5, ey + 1.9, ex + 0.9, ey + 1.95]); // point of the band at the brow
  ctx.lineWidth = 0.55; ctx.beginPath(); ctx.moveTo(ex - 1.5, ey - 2.6); ctx.bezierCurveTo(ex - 1.0, -ry + 0.9, nx - 2.6, -ry + 0.1, nx - 1.9, -ry + 0.75); ctx.stroke(); // jaw sweep
  fillP(ctx, K, [nx - 2.2, -ry + 0.45, nx - 1.5, -ry + 0.6, nx - 1.5, -ry + 1.5, nx - 1.9, -ry + 1.1]); // the hook turning up at the chin
  ctx.restore();
}
