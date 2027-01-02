// >>> WWE PACK (this whole file belongs to the separate WWE Pack DLC; tests/dlc3.mjs skips what is between the markers)
// HD faces for the WWE Pack's Shawn Michaels (WWE 2008) and Ric Flair (WWE 2008) (owner 2027-01-02), by eye from the owner's photos
// (IMG_2210 Michaels, IMG_2216 Flair). Same head-local units as face-hd.js (profile, +x = the way he faces, brow y≈1.7–2.3, eye y≈0.8,
// mouth y≈-2.55). face-hd.js calls these from one-line hooks: under() before the beard/moustache pass, over() after it. Self-drawn shapes only.
import { shade } from '../engine/util.js';
import { headPathS } from './sprite.js';

const hex = c => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)) ? c : '#888888';
const mix = (a, b, k) => { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16); const c = s => Math.round(((A >> s) & 255) * (1 - k) + ((B >> s) & 255) * k); return '#' + [16, 8, 0].map(s => c(s).toString(16).padStart(2, '0')).join(''); };
function fillP(ctx, col, pts) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fill(); }
function stroke(ctx, col, w, pts) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.stroke(); }
function ell(ctx, col, x, y, a, b, r = 0) { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, a, b, r, 0, Math.PI * 2); ctx.fill(); }
function curve(ctx, col, w, x0, y0, cx, cy, x1, y1) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke(); }

export const L08_FACES = new Set(['hbk', 'flair']);

/** under the beard pass: face shape shading, nose, mouth */
export function l08Under(ctx, v, look, rx, ry, skin, expr) {
  const sD = shade(skin, -0.16), sDD = shade(skin, -0.32), sL = shade(skin, 0.12), nx = rx, my = -2.55, open = expr === 'taunt' || expr === 'yell';
  ctx.save(); headPathS(ctx, 'jaw', rx, ry); ctx.clip();
  if (v === 'hbk') { // Shawn Michaels (IMG_2210): long narrow face, hollow cheeks, long straight nose, thin lips in a half-smirk
    ctx.globalAlpha = 0.3; ell(ctx, sD, 1.4, -1.2, 1.3, 0.7, -0.5); ctx.globalAlpha = 0.5; curve(ctx, sDD, 0.24, -1.2, -1.5, 0.4, -ry + 0.2, nx * 0.5, -ry + 0.1); ctx.globalAlpha = 1;
  } else { // Ric Flair (IMG_2216): tanned, weathered — deep lines round the mouth, heavy cheeks, lined forehead
    ctx.globalAlpha = 0.35; ell(ctx, sD, 1.2, -1.4, 1.5, 0.9, -0.4); ctx.globalAlpha = 0.45; curve(ctx, sDD, 0.26, -1.3, -1.7, 0.2, -ry + 0.15, nx * 0.45, -ry + 0.05); ctx.globalAlpha = 1;
    ctx.globalAlpha = 0.4; ell(ctx, sL, nx - 1.2, -0.5, 0.9, 0.5, -0.2); ctx.globalAlpha = 1;
  }
  ctx.restore();
  // nose: longer and straighter than the default
  fillP(ctx, skin, [nx - 0.9, 1.3, nx + 0.2, 0.3, nx + (v === 'flair' ? 1.05 : 0.95), -1.1, nx + 0.65, -1.45, nx - 0.15, -1.5, nx - 0.9, -1.15]); stroke(ctx, sD, 0.2, [nx + 0.95, -1.1, nx + 0.65, -1.45, nx - 0.15, -1.5]); ell(ctx, sDD, nx - 0.32, -1.1, 0.44, 0.28, 0.3);
  stroke(ctx, shade(skin, 0.14), 0.2, [nx - 0.25, 1.05, nx + 0.5, -0.7]);
  if (v === 'hbk') {
    if (open) { fillP(ctx, '#2a0e10', [nx - 1.5, my + 0.35, nx - 0.1, my + 0.35, nx - 0.05, my - 0.95, nx - 1.2, my - 0.8]); fillP(ctx, '#efe9df', [nx - 1.3, my + 0.32, nx - 0.15, my + 0.3, nx - 0.15, my + 0.06, nx - 1.25, my + 0.1]); }
    else { fillP(ctx, shade(skin, -0.45), [nx - 1.7, my + 0.35, nx - 0.9, my + 0.18, nx - 0.05, my + 0.22, nx - 0.08, my + 0.02, nx - 0.9, my - 0.06, nx - 1.6, my + 0.12]); } // closed half-smirk, one corner up
    fillP(ctx, mix(skin, '#9a4a44', 0.26), [nx - 1.3, my - (open ? 0.9 : 0.06), nx - 0.05, my - (open ? 1.0 : 0.04), nx - 0.15, my - (open ? 1.3 : 0.38), nx - 0.95, my - (open ? 1.25 : 0.42)]); // thin lower lip
    ctx.globalAlpha = 0.5; stroke(ctx, sDD, 0.16, [nx - 0.75, -1.3, nx - 1.6, my + 0.55, nx - 1.85, my + 0.35]); ctx.globalAlpha = 1;
  } else {
    if (open) { ell(ctx, '#2a0c0e', nx - 0.75, my - 0.2, 0.75, 0.85); fillP(ctx, '#efe8dc', [nx - 1.35, my + 0.5, nx - 0.15, my + 0.5, nx - 0.2, my + 0.25, nx - 1.3, my + 0.25]); ell(ctx, mix(skin, '#a04a4a', 0.35), nx - 0.75, my - 1.05, 0.6, 0.2); } // the "WOOO!": round open mouth
    else { fillP(ctx, '#2a0e10', [nx - 1.75, my + 0.38, nx - 0.1, my + 0.34, nx - 0.05, my - 0.35, nx - 1.5, my - 0.15]); fillP(ctx, '#ece5d8', [nx - 1.5, my + 0.34, nx - 0.15, my + 0.3, nx - 0.15, my + 0.05, nx - 1.45, my + 0.1]); } // grin, top teeth
    fillP(ctx, mix(skin, '#9a4a44', 0.28), [nx - 1.45, my - (open ? 1.05 : 0.3), nx - 0.05, my - (open ? 1.05 : 0.38), nx - 0.2, my - (open ? 1.35 : 0.72), nx - 1.1, my - (open ? 1.3 : 0.72)]);
    ctx.globalAlpha = 0.65; stroke(ctx, sDD, 0.2, [nx - 0.75, -1.35, nx - 1.95, my + 0.4, nx - 2.3, my - 0.7]); stroke(ctx, sDD, 0.15, [nx - 1.75, my - 0.5, nx - 1.5, -ry + 0.9]); ctx.globalAlpha = 1; // deep fold + marionette line
  }
}
/** over the beard pass: eyes/brows/lines */
export function l08Over(ctx, v, look, rx, ry, skin, expr) {
  const sD = shade(skin, -0.16), sDD = shade(skin, -0.32), ex = 2.75, ey = 0.78, brow = hex(look.brow || (look.hair && look.hair.c1) || '#8a6a48');
  if (v === 'hbk') {
    fillP(ctx, shade(skin, -0.05), [ex - 0.8, ey + 0.52, ex + 0.95, ey + 0.46, ex + 1.0, ey + 0.16, ex + 0.2, ey + 0.3, ex - 0.8, ey + 0.2]); stroke(ctx, '#1a1012', 0.3, [ex - 0.75, ey + 0.2, ex + 0.2, ey + 0.32, ex + 0.98, ey + 0.16]); // narrowed, squinting lid
    fillP(ctx, brow, [ex - 1.35, ey + 1.0, ex + 0.3, ey + 1.32, ex + 1.45, ey + 1.08, ex + 1.45, ey + 0.8, ex + 0.3, ey + 0.96, ex - 1.35, ey + 0.76]);
    ctx.globalAlpha = 0.45; for (const d of [0, 0.35]) stroke(ctx, sDD, 0.13, [ex - 1.0, ey + 0.2 - d, ex - 1.6, ey - 0.05 - d]); ctx.globalAlpha = 1; // crow's feet
  } else {
    fillP(ctx, shade(skin, -0.04), [ex - 0.8, ey + 0.55, ex + 0.95, ey + 0.5, ex + 1.0, ey + 0.2, ex + 0.2, ey + 0.34, ex - 0.8, ey + 0.24]); stroke(ctx, '#1a1012', 0.28, [ex - 0.75, ey + 0.24, ex + 0.2, ey + 0.36, ex + 0.98, ey + 0.2]); // hooded lid
    ctx.globalAlpha = 0.5; stroke(ctx, sDD, 0.15, [ex - 0.5, ey - 0.45, ex + 0.6, ey - 0.55]); stroke(ctx, sDD, 0.13, [ex - 0.3, ey - 0.75, ex + 0.5, ey - 0.85]); ctx.globalAlpha = 1; // bags under the eye
    fillP(ctx, brow, [ex - 1.3, ey + 1.1, ex + 0.3, ey + 1.42, ex + 1.4, ey + 1.18, ex + 1.35, ey + 0.88, ex + 0.3, ey + 1.02, ex - 1.3, ey + 0.86]); // pale brow
    ctx.globalAlpha = 0.4; for (const y of [ey + 1.9, ey + 2.35, ey + 2.8]) stroke(ctx, sDD, 0.13, [ex - 0.9, y, ex + 0.9, y + 0.06]); for (const d of [0, 0.35, 0.7]) stroke(ctx, sDD, 0.12, [ex - 1.0, ey + 0.3 - d, ex - 1.7, ey + 0.05 - d]); ctx.globalAlpha = 1; // forehead lines + crow's feet
  }
}
// <<< WWE PACK
