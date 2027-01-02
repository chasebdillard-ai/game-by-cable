// Royal Rumble HUD (high-res overlay canvas, engine/rumble.js): the entrant countdown clock (top right; flashes through the last ten
// seconds, says RING FULL while the in-ring cap holds it), the entrance-number graphic when a new entrant comes out, the "all in" card,
// and a line for a player still waiting backstage. Self-drawn (no logo files). Light per-frame work (iPhone 60 Hz).
const ts = s => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const F = (h, px, w = 900, it = '') => { h.font = `${it}${w} ${Math.round(px)}px "Arial Black", Impact, sans-serif`; };
/** renderer events → HUD state (called from Renderer.handleEvents for type 'rumble') */
export function rumbleEvent(r, e) { const S = r.rmHud || (r.rmHud = { entry: null, allin: 0, win: 0 });
  if (e.kind === 'entry') S.entry = { n: e.n, name: e.name, c: e.color || '#ffd23c', t: 0 };
  else if (e.kind === 'allin') S.allin = 0.001; else if (e.kind === 'win') S.win = 0.001; }

export function drawRumbleHud(r, h, Wd, Hd, fs, dt) { const m = r.m, Q = m.rm; if (!Q || r.plate) return; const S = r.rmHud || (r.rmHud = { entry: null, allin: 0, win: 0 }); dt = Math.min(dt || 0, 0.1);
  const pad = fs * 0.8; h.save(); h.textBaseline = 'middle';
  // ---- countdown clock (top right): gold frame, dark glass, big digits; NEXT # under it
  if (m.phase === 'fight' && Q.queue.length) { const bw = fs * 5.6, bh = fs * 2.9, x0 = Wd - pad - bw, y0 = pad * 0.7; const s = Math.max(0, Q.next), hot = !Q.held && s <= 10, fl = hot && Math.floor(m.time * 4) % 2 === 0;
    const g = h.createLinearGradient(0, y0, 0, y0 + bh); g.addColorStop(0, '#f6d36a'); g.addColorStop(0.5, '#b07a1c'); g.addColorStop(1, '#f2c14e'); h.fillStyle = g; h.fillRect(x0 - 3, y0 - 3, bw + 6, bh + 6);
    h.fillStyle = hot ? (fl ? '#3a0606' : '#140406') : '#07090f'; h.fillRect(x0, y0, bw, bh); h.fillStyle = 'rgba(255,255,255,0.08)'; h.fillRect(x0, y0, bw, bh * 0.32);
    h.textAlign = 'center'; F(h, fs * 0.42, 800); h.fillStyle = '#f2c14e'; h.fillText(Q.held ? 'RING FULL · NEXT ENTRANT WAITS' : 'NEXT ENTRANT IN', x0 + bw / 2, y0 + bh * 0.17, bw - 8);
    F(h, fs * (hot ? 1.55 : 1.35), 900, 'italic '); h.lineWidth = 3; h.strokeStyle = '#000'; const txt = Q.held ? 'HOLD' : ts(s); h.strokeText(txt, x0 + bw * 0.42, y0 + bh * 0.58); h.fillStyle = hot ? (fl ? '#ff4a3a' : '#ffd23c') : '#ffffff'; h.fillText(txt, x0 + bw * 0.42, y0 + bh * 0.58);
    F(h, fs * 0.5, 900); h.fillStyle = '#f2c14e'; h.fillText('#' + (Q.n + 1), x0 + bw * 0.86, y0 + bh * 0.5); F(h, fs * 0.34, 800); h.fillStyle = '#c9ccd4'; h.fillText('OF ' + Q.total, x0 + bw * 0.86, y0 + bh * 0.72);
    // a player still backstage: when he comes out
    const me = m.all.find(w => w.ctrl !== 'cpu' && w.hidden && !w.out && w.state === 'waiting'); if (me) { const ahead = Q.queue.indexOf(me); const eta = Q.held ? null : Q.next + ahead * Q.every;
      F(h, fs * 0.5, 800); h.textAlign = 'right'; const line = `YOU ARE #${me.rmNo} · ` + (eta === null ? 'WAITING FOR ROOM' : 'OUT IN ' + ts(eta)); h.strokeStyle = '#000'; h.lineWidth = 3; h.strokeText(line, x0 + bw, y0 + bh + fs * 0.75); h.fillStyle = '#7cf'; h.fillText(line, x0 + bw, y0 + bh + fs * 0.75); } }
  // ---- entrance number graphic: big numeral + name, slides in from the left for ~3.4 s
  const E = S.entry; if (E) { E.t += dt; const t = E.t; if (t > 3.6) S.entry = null; else { const a = Math.min(1, t * 5, (3.6 - t) / 0.5); const sl = (1 - Math.min(1, t * 4)) * -Wd * 0.25;
      const bh = fs * 3.3; F(h, fs * 2.8, 900, 'italic '); const nw = h.measureText('#' + E.n).width; F(h, fs * 1.15, 900, 'italic '); const mw = Math.min(Wd * 0.46, h.measureText(E.name.toUpperCase()).width); const bw = Math.min(Wd * 0.62, nw + mw + fs * 2.2); const x0 = pad + sl, y0 = Hd * 0.42 - bh / 2;
      h.globalAlpha = a; h.fillStyle = 'rgba(6,8,14,0.82)'; h.fillRect(x0, y0, bw, bh); const g = h.createLinearGradient(x0, 0, x0 + bw, 0); g.addColorStop(0, '#f6d36a'); g.addColorStop(1, 'rgba(246,211,106,0)'); h.fillStyle = g; h.fillRect(x0, y0, bw, Math.max(2, fs * 0.12)); h.fillRect(x0, y0 + bh - Math.max(2, fs * 0.12), bw, Math.max(2, fs * 0.12));
      h.textAlign = 'left'; F(h, fs * 2.8, 900, 'italic '); h.lineWidth = 4; h.strokeStyle = '#000'; h.strokeText('#' + E.n, x0 + fs * 0.5, y0 + bh * 0.54); h.fillStyle = '#f2c14e'; h.fillText('#' + E.n, x0 + fs * 0.5, y0 + bh * 0.54);
      const nx = x0 + fs * 0.9 + nw; F(h, fs * 0.5, 800); h.fillStyle = '#c9ccd4'; h.fillText('ENTRANT NUMBER ' + E.n, nx, y0 + bh * 0.3); F(h, fs * 1.15, 900, 'italic '); h.fillStyle = E.c || '#fff'; h.strokeText(E.name.toUpperCase(), nx, y0 + bh * 0.64, mw); h.fillText(E.name.toUpperCase(), nx, y0 + bh * 0.64, mw); h.globalAlpha = 1; } }
  // ---- everyone is in
  if (S.allin > 0) { S.allin += dt; const t = S.allin; if (t > 3.5) S.allin = 0; else { const a = Math.min(1, t * 4, (3.5 - t) / 0.5); h.globalAlpha = a; F(h, fs * 1.1, 900, 'italic '); h.textAlign = 'center'; const s = 'ALL ' + Q.total + ' ENTRANTS ARE IN!'; const w = Math.min(Wd * 0.7, h.measureText(s).width + fs * 1.5);
      h.fillStyle = 'rgba(6,8,14,0.8)'; h.fillRect(Wd / 2 - w / 2, Hd * 0.2 - fs * 0.9, w, fs * 1.8); h.fillStyle = '#ffd23c'; h.fillText(s, Wd / 2, Hd * 0.2, w - fs); h.globalAlpha = 1; } }
  h.restore(); }
