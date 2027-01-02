// WWE Pack — the OFFICIAL WWE logos (owner 2027-01-02: "just use the actual WWE logo"), shared by every WWE surface (rings, LED,
// sets, screens). Files are made by tools/real-packs/wwe-logos.mjs from the sourced originals (see SOURCES.md); never redraw them.
// Paths are relative to src/ (the same form arena fields use: matLogo, apronLogo, led.logo ...).
//   import { WWE_LOGO, drawWweLogo } from '../data/packs/wwe/logos.js';
//   arena.padLogo = WWE_LOGO.wWhite;                          // as a path
//   drawWweLogo(g, 'raw', cx, cy, maxW, maxH, alpha);          // centred, fitted, aspect kept (no-op until the image has loaded)
import { cachedImg } from '../../../engine/util.js';
const L = 'data/packs/wwe/logos/', N = 'data/packs/wwe/nxt/';
export const WWE_LOGO = Object.freeze({
  w: L + 'wwe-w.png',            // W mark (2021+), official colours: white W, red swoosh
  wWhite: L + 'wwe-w-white.png', // one-colour white W (turnbuckle pads, LED columns)
  wBlue: L + 'wwe-w-blue.png',   // white W, blue swoosh (SmackDown's own)
  raw: L + 'raw.png',            // RAW 2025-26 lockup (W over RAW)
  rawWord: L + 'raw-word.png',   // RAW without the W (skirts, canvas, LED)
  smackdown: L + 'smackdown.png',          // SmackDown (Sept 2024+) lockup
  smackdownWord: L + 'smackdown-word.png', // without the W (skirts, LED)
  smackdownWhite: L + 'smackdown-white.png', // one-colour white print (blue canvas)
  nxt: N + 'nxt-logo.png', nxtLockup: N + 'nxt-lockup.png', nxtWhite: N + 'nxt-logo-white.png', nxtMat: N + 'nxt-logo-mat.png', // NXT (2024+)
  rumble: L + 'royal-rumble.png',          // Royal Rumble 2026 (Riyadh) lockup
  rumbleClassic: L + 'royal-rumble-classic.png', // Royal Rumble standard logo (2017-26 design)
  // vectors (for the site/menus; the game canvas uses the PNGs)
  wSvg: L + 'wwe-w.svg', rawSvg: L + 'raw.svg', smackdownSvg: L + 'smackdown.svg'
});
/** draw a WWE logo by key (or a path) centred at (cx, cy), fitted inside maxW x maxH; returns the drawn width (0 while loading) */
export function drawWweLogo(g, key, cx, cy, maxW, maxH, alpha = 1) {
  const img = cachedImg(WWE_LOGO[key] || key); if (!img || !img.width) return 0;
  const s = Math.min(maxW / img.width, maxH / img.height), w = img.width * s, h = img.height * s;
  const a = g.globalAlpha; g.globalAlpha = a * alpha; g.drawImage(img, cx - w / 2, cy - h / 2, w, h); g.globalAlpha = a; return w;
}
