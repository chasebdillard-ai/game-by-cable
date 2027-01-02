// Battle Royal HUD (high-res overlay canvas): wrestlers-left counter, elimination feed (order, how, by whom, match time)
// and the skin-the-cat timing meter for anyone hanging on the apron (big + hinted for a human player).
// Called from Renderer.drawHud when the match has `m.ry` (engine/royal.js). Light per-frame work only (iPhone 60 Hz).
const COLS = ['#ff4b4b', '#3d9bff', '#3fd06a', '#ffcc33', '#c27bff', '#ff8a3d'];
const SHORT = { 'Over the top': 'over the top', 'Knocked off the apron': 'knocked off the apron', 'Lost his grip': 'lost his grip', 'Off the edge': 'off the edge', 'Went over the top': 'over the top' };
const ts = c => { c = Math.floor(c); return `${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`; };

export function drawRoyalHud(r, h, Wd, Hd, fs, toS) { const m = r.m, Y = m.ry; if (!Y || r.plate) return;
  if (m.phase !== 'fight') return; // the results screen lists the elimination order
  const pad = fs * 0.8; h.save(); h.textBaseline = 'middle';
  // wrestlers left (under the clock)
  const left = m.all.filter(w => !w.out && !(m.rm && w.hidden)).length; h.textAlign = 'center'; h.font = `900 ${Math.round(fs * 0.72)}px "Arial Black", Impact, sans-serif`; h.lineWidth = 3; h.strokeStyle = '#000';
  const s = m.rm ? `${left} IN THE RING${m.rm.queue.length ? ' · ' + m.rm.queue.length + ' TO COME' : ''}` : m.phase === 'fight' ? `${left} LEFT IN THE RING` : 'BATTLE ROYAL'; h.strokeText(s, Wd / 2, fs * 2.9); h.fillStyle = '#ffd23c'; h.fillText(s, Wd / 2, fs * 2.9); // below the crowd meter label
  // elimination feed (top-left): newest at the bottom, the last five, each fades after ~12 s while the match is on
  const feed = Y.feed.filter(f => m.phase !== 'fight' || f.age < 12).slice(-5); h.textAlign = 'left';
  feed.forEach((f, i) => { const e = f.e; const a = m.phase !== 'fight' ? 1 : Math.min(1, f.age * 4, (12 - f.age) / 1.5); const y = pad * 1.2 + i * fs * 1.05; h.globalAlpha = Math.max(0, a) * 0.95;
    const txt = `${e.no ? '#' + e.no + ' ' : ''}${e.names[0].toUpperCase()}`; const sub = ` ${SHORT[e.method] || e.method}${e.byName ? ' · ' + e.byName : ''} · ${ts(e.clock)}`;
    h.font = `900 ${Math.round(fs * 0.62)}px "Arial Black", Impact, sans-serif`; const w1 = h.measureText(txt).width; h.font = `700 ${Math.round(fs * 0.56)}px system-ui, sans-serif`; const w2 = h.measureText(sub).width;
    h.fillStyle = 'rgba(5,8,18,0.72)'; h.fillRect(pad * 0.6, y - fs * 0.45, w1 + w2 + fs * 0.7, fs * 0.9); h.fillStyle = COLS[e.team % COLS.length]; h.fillRect(pad * 0.6, y - fs * 0.45, Math.max(2, fs * 0.14), fs * 0.9);
    h.font = `900 ${Math.round(fs * 0.62)}px "Arial Black", Impact, sans-serif`; h.fillStyle = '#fff'; h.fillText(txt, pad * 0.6 + fs * 0.35, y); h.font = `700 ${Math.round(fs * 0.56)}px system-ui, sans-serif`; h.fillStyle = '#c9ccd4'; h.fillText(sub, pad * 0.6 + fs * 0.35 + w1, y); });
  h.globalAlpha = 1;
  { const f = Y.feed[Y.feed.length - 1]; if (f && f.age < 3.2) elimPlate(h, Wd, Hd, fs, f.e, f.age, m); } // the newest elimination: compact plate (fits any screen)
  // skin-the-cat meter for each hanging wrestler
  const hs = m.all.filter(w => w.state === 'hang' && w.hang && !w.hidden); h.textAlign = 'center';
  hs.forEach((w, k) => { const H = w.hang; const big = w.ctrl !== 'cpu'; const bw = Wd * (big ? 0.42 : 0.2), bh = fs * (big ? 1.0 : 0.55);
    const p = toS(w.x, w.y, (w.z || 0) + 78); const x = big ? Wd / 2 - bw / 2 : Math.max(4, Math.min(Wd - bw - 4, p.x - bw / 2)); const y = big ? Hd * 0.74 - k * bh * 3 : Math.max(fs * 3, p.y - bh * 1.5);
    h.fillStyle = 'rgba(0,0,0,0.75)'; h.fillRect(x - 3, y - 3, bw + 6, bh + 6); h.fillStyle = '#2a3250'; h.fillRect(x, y, bw, bh);
    const z = H.zone; h.fillStyle = H.flash > 0 && H.hit === 'good' ? '#fff6b0' : '#ffd23c'; h.fillRect(x + bw * z.a, y, bw * z.w, bh);
    const tl = Math.max(0, 1 - H.t / H.max); h.fillStyle = tl < 0.3 ? '#ff4040' : '#7cf'; h.fillRect(x, y + bh + 2, bw * tl, Math.max(2, bh * 0.18)); // grip left
    h.fillStyle = H.flash > 0 && H.hit === 'miss' ? '#ff4040' : '#fff'; h.fillRect(x + bw * H.pos - 2, y - 4, 4, bh + 8);
    for (let i = 0; i < 2; i++) { h.fillStyle = i < H.misses ? '#ff4040' : 'rgba(255,255,255,0.3)'; h.beginPath(); h.arc(x + bw + fs * 0.55 + i * fs * 0.6, y + bh / 2, fs * 0.2, 0, 7); h.fill(); }
    h.font = `900 ${Math.round(fs * (big ? 0.78 : 0.5))}px "Arial Black", Impact, sans-serif`; h.lineWidth = 3; h.strokeStyle = '#000'; const lab = big ? (Y.noRopes ? 'TEETERING! TAP / PRESS IN THE GOLD TO GET BACK IN' : 'HANGING ON! TAP / PRESS IN THE GOLD TO SKIN THE CAT') : w.name.toUpperCase() + ' HANGING ON';
    const ly = big ? y + bh + fs * 0.95 : y - fs * 0.45; h.strokeText(lab, big ? Wd / 2 : x + bw / 2, ly); h.fillStyle = COLS[w.team % COLS.length]; h.fillText(lab, big ? Wd / 2 : x + bw / 2, ly); });
  h.restore(); }

/** ELIMINATED plate (battle royal + Royal Rumble): a compact lower-third card, never wider than ~58% of the screen (the old full-width
 *  "X IS ELIMINATED! · N LEFT" banner ran off 1920 px screens). Slides in, holds ~2.6 s, fades. */
export function elimPlate(h, Wd, Hd, fs, e, age, m) { const a = Math.max(0, Math.min(1, age * 5, (3.2 - age) / 0.5)); if (a <= 0) return; h.save(); h.globalAlpha = a; h.textBaseline = 'middle'; h.textAlign = 'left';
  const maxW = Wd * 0.58; let k = 1; const tag = 'ELIMINATED', nm = (e.no ? '#' + e.no + '  ' : '') + e.names[0].toUpperCase(), sub = (e.byName ? 'by ' + e.byName + ' · ' : '') + (e.left !== undefined ? e.left + (m && m.rm ? ' LEFT' : ' LEFT') : '');
  const meas = () => { h.font = `900 italic ${Math.round(fs * 0.62 * k)}px "Arial Black", Impact, sans-serif`; const a1 = h.measureText(tag).width; h.font = `900 italic ${Math.round(fs * 1.05 * k)}px "Arial Black", Impact, sans-serif`; const a2 = h.measureText(nm).width; h.font = `700 ${Math.round(fs * 0.58 * k)}px system-ui, sans-serif`; const a3 = h.measureText(sub).width; return Math.max(a1 + fs * 0.9 * k + Math.max(a2, a3), fs * 8 * k); };
  let w = meas(); if (w + fs * 1.2 > maxW) { k = (maxW - fs * 1.2) / w; w = meas(); }
  const bw = w + fs * 1.2 * k, bh = fs * 1.9 * k, x0 = Wd / 2 - bw / 2 + (1 - Math.min(1, age * 6)) * Wd * 0.06, y0 = Hd * 0.66 - bh / 2;
  h.fillStyle = 'rgba(8,8,14,0.86)'; h.fillRect(x0, y0, bw, bh); h.fillStyle = '#d62a2a'; h.fillRect(x0, y0, fs * 0.2 * k, bh); h.fillStyle = 'rgba(255,255,255,0.12)'; h.fillRect(x0, y0, bw, Math.max(1, fs * 0.06));
  const tx = x0 + fs * 0.5 * k; h.font = `900 italic ${Math.round(fs * 0.62 * k)}px "Arial Black", Impact, sans-serif`; h.fillStyle = '#ff5a5a'; h.fillText(tag, tx, y0 + bh * 0.5); const tw = h.measureText(tag).width;
  const nx = tx + tw + fs * 0.45 * k; h.font = `900 italic ${Math.round(fs * 1.05 * k)}px "Arial Black", Impact, sans-serif`; h.fillStyle = '#fff'; h.fillText(nm, nx, y0 + bh * 0.38);
  h.font = `700 ${Math.round(fs * 0.58 * k)}px system-ui, sans-serif`; h.fillStyle = '#c9ccd4'; h.fillText(sub, nx, y0 + bh * 0.78); h.restore(); }
