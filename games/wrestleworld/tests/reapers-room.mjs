// Reaper's Room (cage style 'reaper', owner 2026-12-30): the round chain-link floor cage around the whole ring.
// Node part: picker data + rules (no ring cage, pins/subs anywhere, no DQ/count-out, escape Off by default, Door only on
// request), geometry (wall radius, 12 posts / 30° bays, door bay, floor widened), the floor between ring and wall reachable all
// the way round on the square and 6-sided rings, nobody passes through the wall, a weapon from under the ring is retrieved and
// used, a pinfall on the floor ends it, the door escape (only when on), CPU vs CPU completes, the standard cage is unchanged,
// online guests fall back to steel. Browser part (skips without Playwright): picker + Off default + saved, renders both halves
// (truss pixels on the canvas), floor fight in view, 6-sided ring, CPU vs CPU without page errors.
import fs from 'fs'; import path from 'path'; import { spawn } from 'child_process';
import { CAGE_STYLES, cageStyleId, defaultRules, effectiveRules, normWrestler, defaultArena, REAPER_ESCAPES, reaperEscape } from '../src/data/data.js';
import { ONLINE_CAGES, validSetup } from '../src/net/proto.js';
import { Match } from '../src/engine/match.js';
import { RingGeo } from '../src/engine/ring.js';
import { REAPER, reaperRadius, reaperLayout, WALL_PAD } from '../src/engine/reapers-room.js';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
let n = 0; const ok = (c, m) => { if (!c) throw new Error('FAIL: ' + m); n++; console.log('  ✓ ' + m); };
console.log("Reaper's Room tests");
let failed = false;
const mk = id => normWrestler({ id, name: id });
const seeded = (seed, f) => { let s = seed; const rnd = Math.random; Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647); try { return f(); } finally { Math.random = rnd; } };
const match = (sides = 4, extra = {}, ctrl = [['cpu'], ['cpu']]) => new Match({ teams: [[mk('A')], [mk('B')]], ctrl, rules: Object.assign(defaultRules(), { type: 'cage', cageStyle: 'reaper' }, extra), arena: Object.assign(defaultArena(), { sides }) });
const NONE = () => ({ dx: 0, dy: 0, held: {}, pressed: {} });
const toward = (w, x, y) => { const wx = x - w.x, wy = y - w.y, u = wx - wy, v = wx + wy, i = NONE(); if (Math.hypot(wx, wy) > 0.15) { i.dx = Math.abs(u) > Math.abs(v) * 0.4 ? Math.sign(u) : 0; i.dy = Math.abs(v) > Math.abs(u) * 0.4 ? Math.sign(v) : 0; } return i; };
try {
  // ---- picker data + rules
  ok(CAGE_STYLES.map(s => s[1]).join(' / ') === "Steel mesh (standard) / Classic Blue Steel Cage / Reaper's Room" && cageStyleId('reaper') === 'reaper', 'Cage style picker: ' + CAGE_STYLES.map(s => s[1]).join(' / '));
  ok(defaultRules().cageStyle === 'steel' && effectiveRules(Object.assign(defaultRules(), { type: 'cage' })).cage === true && !effectiveRules(Object.assign(defaultRules(), { type: 'cage' })).reaper, 'standard steel cage stays the default (a ring cage, unchanged)');
  const er = effectiveRules(Object.assign(defaultRules(), { type: 'cage', cageStyle: 'reaper' }));
  ok(er.reaper && !er.cage && er.fca && !er.dq && !er.countout && er.weapons && er.pins && er.subs && er.escape === 'off' && er.cageStyle === 'reaper', "Reaper's Room rules: no ring cage, pins/submissions count anywhere inside the wall, no DQ, no count-out, weapons on, escape OFF by default (pinfall/submission only, like the real round cage match)");
  ok(effectiveRules(Object.assign(defaultRules(), { type: 'cage', cageStyle: 'reaper', cageEscape: 'door' })).escape === 'door' && ['both', 'top', 'off', undefined, true].every(v => reaperEscape(v) === 'off') && JSON.stringify(REAPER_ESCAPES.map(e => e[0])) === '["off","door"]', 'Cage escape for it: Off (default; old values both/top = off) or Door only');
  ok(effectiveRules(Object.assign(defaultRules(), { type: 'normal', cageStyle: 'reaper' })).reaper !== true && effectiveRules(Object.assign(defaultRules(), { type: 'warcage', cageStyle: 'reaper' })).reaper !== true, 'only Steel Cage matches use it (WarCage / other types ignore the style)');
  const sch = JSON.parse(fs.readFileSync(path.join(ROOT, 'schemas/save.schema.json'), 'utf8')); ok(sch.$defs.matchRules.properties.cageStyle.enum.includes('reaper'), 'save schema knows the style');
  // ---- names: the owner's name only (never the real company's name or its match name)
  const txt = ['src/engine/reapers-room.js', 'src/render/reapers-room.js', 'src/data/data.js', 'src/modes/menus.js'].map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
  ok(!/death.?s door/i.test(txt) && !/\bWWE\b/.test(txt) && !/\bAEW\b/.test(txt.split('\n').filter(l => /reaper|Reaper/.test(l)).join('\n')), "no real company / match names in the Reaper's Room code or its menu text");
  // ---- geometry (photos: wall ~1.8x the apron half-width, 12 posts, truss ring, door bay)
  for (const sides of [4, 6]) { const R = new RingGeo(sides), L = reaperLayout(R), Rw = reaperRadius(R); const corner = Math.max(...R.verts.map(v => Math.hypot(v.x, v.y))) + R.apronW / Math.cos(Math.PI / sides);
    ok(Math.abs(L.Rw - Rw) < 1e-9 && Rw >= ((R.apothem || 6) + R.apronW) * 1.8 - 1e-9 && Rw - corner >= 2.4 - 1e-9, `${sides}-sided ring: wall radius ${Rw.toFixed(2)} (apron half-width ${((R.apothem || 6) + R.apronW).toFixed(2)}, ${(Rw - corner).toFixed(2)} clear of the apron corners)`);
    const gaps = L.posts.map((a, i) => ((L.posts[(i + 1) % 12] - a) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2));
    ok(L.posts.length === 12 && gaps.every(g => Math.abs(g - Math.PI / 6) < 1e-9) && L.seams.length === 11 && Math.abs(L.door.a1 - L.door.a0 - Math.PI / 6) < 1e-9 && L.posts.some(a => Math.abs(Math.cos(a - L.door.a0) - 1) < 1e-9) && L.posts.some(a => Math.abs(Math.cos(a - L.door.a1) - 1) < 1e-9), `${sides}-sided ring: 12 posts, 30° bays, a seam upright in each bay but the door bay (its centre stile), door bay between two posts`);
    const de = R.edges.slice().sort((p, q) => (q.n.y - Math.abs(q.n.x) * 0.5) - (p.n.y - Math.abs(p.n.x) * 0.5))[0]; ok(Math.abs(Math.cos(L.doorA - Math.atan2(de.n.y, de.n.x)) - 1) < 1e-9, `${sides}-sided ring: the door faces the camera side (the side the standard cage door is on)`);
    const m = match(sides); ok(m.rr && Math.abs(m.rr.Rw - Rw) < 1e-9 && (m.ring.apothem || 6) + m.ring.apronW + m.ring.floorW >= Rw + 3.5 && !m.door && !m.cage, `${sides}-sided ring match: the floor is widened so the barricades sit outside the wall; no ring cage, no door object while escape is off`); }
  ok(REAPER.wallH === 116 && REAPER.trussH === 12 && REAPER.posts === 12, 'wall 116 du tall (≈ 2x the ring-post top, as in photo a) + a 12 du box truss on top');
  // ---- the floor between ring and wall: reachable all the way round (square + 6-sided), walking there as a human player
  for (const sides of [4, 6]) { const m = match(sides, {}, [[0], ['cpu']]); const [a, c] = m.all; const R = m.ring, Rw = m.rr.Rw; const corner = Math.max(...R.verts.map(v => Math.hypot(v.x, v.y))) + R.apronW / Math.cos(Math.PI / sides); const rad = (corner + Rw) / 2;
    a.x = Math.cos(0.3) * rad; a.y = Math.sin(0.3) * rad; a.z = 0; a.setState('stand'); c.x = 0; c.y = 0; c.setState('down', { downT: 999 }); m.ref.x = -2; m.ref.y = -2;
    const wps = Array.from({ length: 24 }, (_, k) => 0.3 + (k + 1) / 24 * Math.PI * 2); let reached = 0, maxS = 0, minSd = 99, t = 0; const seen = new Set();
    for (const ang of wps) { const tx = Math.cos(ang) * rad, ty = Math.sin(ang) * rad; let got = false; for (let i = 0; i < 60 * 6 && m.phase === 'fight'; i++) { c.setState('down', { downT: 999 }); m.step([toward(a, tx, ty)]); m.events.length = 0; t++;
        maxS = Math.max(maxS, Math.hypot(a.x, a.y)); if (a.area !== 'floor') { minSd = -1; } else minSd = Math.min(minSd, R.sd(a.x, a.y)); seen.add(Math.floor(((Math.atan2(a.y, a.x) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)));
        if (Math.hypot(a.x - tx, a.y - ty) < 0.6) { got = true; break; } } if (got) reached++; }
    ok(reached === 24 && seen.size === 8 && minSd > R.apronW && maxS <= Rw - WALL_PAD + 1e-6, `${sides}-sided ring: walked the floor all the way round between ring and wall (24/24 waypoints at r=${rad.toFixed(1)}, all 8 sectors incl. past every ring corner, always on the floor, never past the wall)`); }
  // ---- nobody passes through the wall (walking into it, knocked into it) and nothing thrown out past it
  { const m = match(4, {}, [[0], ['cpu']]); const [a, c] = m.all; const Rw = m.rr.Rw; a.x = 10.5; a.y = 2; a.z = 0; a.setState('stand'); c.setState('down', { downT: 999 });
    let maxS = 0; for (let i = 0; i < 60 * 4; i++) { c.setState('down', { downT: 999 }); m.step([toward(a, 30, 8)]); m.events.length = 0; maxS = Math.max(maxS, Math.hypot(a.x, a.y)); }
    ok(maxS <= Rw - WALL_PAD + 1e-6 && Math.hypot(a.x, a.y) > Rw - WALL_PAD - 0.2, `walking into the wall for 4 s: stopped at the mesh (r=${Math.hypot(a.x, a.y).toFixed(2)}, wall ${Rw.toFixed(2)})`);
    a.x = 14; a.y = 6; a.setState('stun', { stunT: 1 }); a.vx = 6; a.vy = 3; m.step([NONE()]); m.events.length = 0; ok(Math.hypot(a.x, a.y) <= Rw - WALL_PAD + 1e-6, 'a body sent flying into the wall stays inside it');
    const o = m.addObj('chair', 15, 3, 'floor'); m.step([NONE()]); m.events.length = 0; ok(Math.hypot(o.x, o.y) <= Rw - 0.45 + 1e-6, 'a weapon thrown past the wall ends up inside it'); }
  // ---- a weapon from under the ring, retrieved and used on the floor
  for (const sides of [4, 6]) { const m = match(sides, {}, [[0], ['cpu']]); const [a, c] = m.all; const R = m.ring; const e = R.edges.find(x => x.front); const mx = (e.a.x + e.b.x) / 2, my = (e.a.y + e.b.y) / 2;
    a.x = mx + e.n.x * (R.apronW + 0.5); a.y = my + e.n.y * (R.apronW + 0.5); a.z = 0; a.setState('stand'); c.x = a.x + e.n.x * 1.2; c.y = a.y + e.n.y * 1.2; c.z = 0; c.setState('stun', { stunT: 30 }); m.ref.x = a.x + e.tx * 3; m.ref.y = a.y + e.ty * 3;
    ok(a.area === 'floor' && R.isRingside(a.x, a.y), `${sides}-sided ring: wrestler at ringside on the floor (inside the cage)`);
    const p = NONE(); p.pressed.use = true; m.step([p]); m.events.length = 0; const st = a.state; for (let i = 0; i < 70; i++) { c.setState('stun', { stunT: 30 }); m.step([NONE()]); m.events.length = 0; }
    const held = a.held && a.held.type; ok(st === 'reach' && held, `${sides}-sided ring: reached under the ring and came out with a weapon (${held})`);
    if (held === 'tacks' || held === 'table' || held === 'ladder') { m.objects.splice(m.objects.indexOf(a.held), 1); const ch = m.addObj('chair', a.x, a.y, 'held'); ch.holder = a; a.held = ch; }
    const hp0 = c.dmgRatio(); let hit = false; for (let i = 0; i < 60 * 3 && !hit; i++) { c.setState('stun', { stunT: 30 }); const q = toward(a, c.x, c.y); if (Math.hypot(c.x - a.x, c.y - a.y) < 1.2) { q.dx = 0; q.dy = 0; a.dir = Math.atan2(c.y - a.y, c.x - a.x); if (i % 20 === 0) q.pressed.weak = true; } m.step([q]); for (const ev of m.events) if (ev.type === 'hit' || ev.type === 'weapon') hit = true; m.events.length = 0; if (c.dmgRatio() > hp0 + 1e-6) hit = true; }
    ok(hit && c.dmgRatio() > hp0, `${sides}-sided ring: the weapon is used on the opponent on the floor (damage ${hp0.toFixed(3)} → ${c.dmgRatio().toFixed(3)})`); }
  // ---- a pinfall on the floor (inside the wall) ends the match
  { const m = match(4, {}, [[0], [1]]); const [a, c] = m.all; a.x = 9.6; a.y = 1; a.z = 0; c.x = 10.3; c.y = 1.3; c.z = 0;
    c.dmg = { head: c.maxHP * 3, body: c.maxHP * 3, arms: c.maxHP * 3, legs: c.maxHP * 3 }; c.stam = 0; m.ref.x = c.x + 0.6; m.ref.y = c.y + 0.9; a.setState('stand'); c.setState('down', { downT: 99 }); a.dir = Math.atan2(c.y - a.y, c.x - a.x); let res = null; for (let i = 0; i < 60 * 12 && m.phase === 'fight'; i++) { const q = NONE(); if (!m.pins && i % 10 === 0) q.pressed.pin = true; if (c.state !== 'down' && c.state !== 'pinned') c.setState('down', { downT: 99 }); m.step([q, NONE()]); m.events.length = 0; } res = m.result;
    ok(res && res.method === 'Pinfall' && res.winTeam === 0 && c.area === 'floor', `a pinfall on the floor between ring and wall counts (${res && res.method}, loser on the ${c.area})`); }
  // ---- escape off: at the door nothing happens; Door only: out through the wall's door = win
  for (const sides of [4, 6]) { const off = match(sides, {}, [[0], ['cpu']]); const [a0] = off.all; const L = off.rr; a0.x = Math.cos(L.doorA) * (L.Rw - 0.8); a0.y = Math.sin(L.doorA) * (L.Rw - 0.8); a0.z = 0; a0.setState('stand'); off.all[1].setState('down', { downT: 99 });
    const p = NONE(); p.pressed.use = true; off.step([p]); off.events.length = 0; ok(a0.state !== 'doorExit' && !off.door, `${sides}-sided ring, escape Off: Use at the door does not open it (pinfall/submission only)`);
    const on = match(sides, { cageEscape: 'door' }, [[0], ['cpu']]); const [a, c] = on.all; const d = on.door; a.x = d.x - d.e.n.x * 0.6; a.y = d.y - d.e.n.y * 0.6; a.z = 0; a.setState('stand'); c.x = 0; c.y = 0; c.setState('down', { downT: 99 });
    const u = NONE(); u.pressed.use = true; on.step([u]); on.events.length = 0; const st = a.state; for (let i = 0; i < 60 * 6 && on.phase === 'fight'; i++) { c.setState('down', { downT: 99 }); on.step([NONE()]); on.events.length = 0; }
    ok(st === 'doorExit' && on.result && on.result.method === 'Escaped through the Door' && on.result.winTeam === 0 && Math.hypot(a.x, a.y) > on.rr.Rw && a.z === 0, `${sides}-sided ring, Door only: out through the wall's door to the floor outside = ${on.result && on.result.method} (${st}, r=${Math.hypot(a.x, a.y).toFixed(2)}, z=${a.z})`); }
  // ---- CPU vs CPU: finishes on the square and the 6-sided ring; escape off = only pinfall / submission; the fight reaches the floor
  { let done = 0, methods = new Set(), floorT = 0, total = 0, bad = 0; for (const seed of [7, 8, 9, 10, 11, 12]) seeded(seed * 1013, () => { const m = match(seed % 2 ? 6 : 4); for (let i = 0; i < 60 * 900 && m.phase === 'fight'; i++) { m.step([]); m.events.length = 0; for (const w of m.all) { total++; if (w.area === 'floor') floorT++; if (Math.hypot(w.x, w.y) > m.rr.Rw - WALL_PAD + 1e-6) bad++; } } if (m.phase !== 'fight') { done++; methods.add(m.result.method); } });
    ok(done === 6 && [...methods].every(x => /Pinfall|Submission/.test(x)) && bad === 0 && floorT / total > 0.05, `CPU vs CPU (3 square + 3 six-sided): 6/6 finish by ${[...methods].join(' / ')}; ${(floorT / total * 100).toFixed(0)}% of the time on the floor inside the wall; nobody ever outside it`); }
  { let used = 0, viaDoor = 0; for (const seed of [21, 22, 23, 24]) seeded(seed * 77, () => { const m = match(4, { cageEscape: 'door' }); for (let i = 0; i < 60 * 900 && m.phase === 'fight'; i++) { m.step([]); m.events.length = 0; if (m.all.some(w => w.state === 'doorExit')) used++; } if (m.result && m.result.method === 'Escaped through the Door') viaDoor++; });
    ok(used > 0 && viaDoor >= 1, `CPU vs CPU with Door only: the CPU goes for the wall's door (escaped through it in ${viaDoor}/4)`); }
  // ---- standard cage unchanged (seeded CPU result identical to the build before Reaper's Room)
  { const sig = seeded(12345, () => { const m = new Match({ teams: [[mk('A')], [mk('B')]], rules: Object.assign(defaultRules(), { type: 'cage' }), arena: defaultArena() }); for (let i = 0; i < 60 * 600 && m.phase === 'fight'; i++) { m.step([]); m.events.length = 0; } return [m.result && m.result.method, Math.round(m.time * 60)].join(); });
    ok(sig === 'Escaped through the Door,8827', 'standard steel cage: seeded CPU match identical to before (' + sig + ')'); }
  // ---- online: host may send it; a guest that does not know a style plays the standard cage instead of refusing
  const has = { wrestler: id => /^ok/.test(id), arena: id => id === 'ring' }; const base = { teams: [['ok1'], ['ok2']], arenaId: 'ring', type: 'cage', venue: 'arena', size: 'small' };
  ok(ONLINE_CAGES.includes('reaper') && validSetup(Object.assign({}, base, { cage: 'reaper' }), has) && validSetup(Object.assign({}, base, { cage: 'future-style' }), has) && cageStyleId('future-style') === 'steel' && !validSetup(Object.assign({}, base, { cage: 5 }), has), "online: host can send Reaper's Room; an unknown style from a newer host = standard steel cage on the guest");
} catch (e) { console.error(e.stack || e.message); failed = true; }

let pw = null; if (!failed) { try { pw = await import('playwright'); } catch (e) { console.log('  (browser part skipped: playwright not installed)'); } }
if (pw) {
  const PORT = Number(process.env.WW_PORT || 8000 + Math.floor(Math.random() * 900) + 100) + 3500;
  const srv = spawn(process.execPath, ['tools/serve.mjs', String(PORT), 'src'], { stdio: 'ignore', cwd: ROOT }); await new Promise(r => setTimeout(r, 700));
  const br = await pw.chromium.launch(); const errs = [];
  const RULES = { type: 'cage', barbed: false, blood: true, weapons: true, dq: true, countout: true, ropeBreaks: true, tornado: false, cageEscape: 'off', cageStyle: 'reaper', difficulty: 'normal', weaponSet: {} };
  try {
    for (const [label, vp] of [['phone', { width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }], ['tablet', { width: 1180, height: 820, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }], ['PC', { width: 1440, height: 900 }], ['TV', { width: 1920, height: 1080 }]]) {
      const { width, height, ...rest } = vp; const pg = await br.newPage(Object.assign({ viewport: { width, height } }, rest)); pg.on('pageerror', e => errs.push(label + ': ' + String(e)));
      await pg.goto(`http://localhost:${PORT}/`); await pg.waitForFunction(() => window.WW && WW.play && WW.play.m, null, { timeout: 30000 });
      if (label === 'phone') {
        await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.waitForFunction(() => window.WW && WW.play && WW.play.m);
        const p = await pg.evaluate(async () => { const M = await import('./modes/menus.js'); const U = await import('./modes/ui.js'); M.__resetExh(); U.show(M.ModeSelect); M.openExhibition('exh'); const S = M.__exh(); S.rules.type = 'cage'; U.refresh(); await new Promise(r => setTimeout(r, 100));
          const v = () => document.querySelector('[data-key=cagestyle] .val').textContent, esc = () => document.querySelector('[data-key=escape] .val').textContent; const seq = [[v(), esc()]];
          for (let i = 0; i < 2; i++) { document.querySelector('[data-key=cagestyle]').click(); await new Promise(r => setTimeout(r, 80)); seq.push([v(), esc()]); }
          const escOpts = []; for (let i = 0; i < 2; i++) { document.querySelector('[data-key=escape]').click(); await new Promise(r => setTimeout(r, 60)); escOpts.push(esc()); }
          return { seq, escOpts, style: S.rules.cageStyle, escape: S.rules.cageEscape }; });
        ok(p.seq[0][0] === 'Steel mesh (standard)' && p.seq[0][1] === 'Door or over the top' && p.seq[2][0] === "Reaper's Room" && p.seq[2][1] === 'Off (pin/submission only)', "picker: Steel mesh (standard) → Classic Blue Steel Cage → Reaper's Room; picking it sets Cage escape to Off (pin/submission only)");
        ok(p.escOpts.join() === 'Door only,Off (pin/submission only)' && p.style === 'reaper' && p.escape === 'off', "Reaper's Room escape choices: Off / Door only");
        await pg.evaluate(() => document.querySelector('[data-key=go]').click()); await pg.waitForTimeout(600);
        ok(await pg.evaluate(() => WW.play.m.rules.reaper && !!WW.play.m.rr), "START MATCH: the match is in Reaper's Room");
        await pg.reload(); await pg.waitForFunction(() => window.WW && WW.play && WW.play.m);
        const sv = await pg.evaluate(async () => { const St = await import('./data/store.js'); const M = await import('./modes/menus.js'); const U = await import('./modes/ui.js'); M.__resetExh(); U.show(M.ModeSelect); M.openExhibition('exh'); await new Promise(r => setTimeout(r, 100)); return { saved: (St.lastSetup() || {}).rules?.cageStyle, shown: document.querySelector('[data-key=cagestyle] .val').textContent, esc: document.querySelector('[data-key=escape] .val').textContent }; });
        ok(sv.saved === 'reaper' && sv.shown === "Reaper's Room" && sv.esc === 'Off (pin/submission only)', "saved: after a reload the setup still has Reaper's Room (escape Off)");
        // switching back restores the escape the standard cage had
        const back = await pg.evaluate(async () => { const M = await import('./modes/menus.js'); const S = M.__exh(); const b = () => document.querySelector('[data-key=cagestyle]'); b().click(); await new Promise(r => setTimeout(r, 80)); return [document.querySelector('[data-key=cagestyle] .val').textContent, S.rules.cageStyle]; });
        ok(back[0] === 'Steel mesh (standard)' && back[1] === 'steel', 'cycling on returns to the standard steel cage');
      }
      for (const [arena, tag] of [['ntpw-korakuen', 'square'], ['llg-arena', '6-sided']]) {
        await pg.evaluate(([R, arena]) => WW.startMatch({ size: 1, sides: 2, teams: [['ntpw-aragami'], ['ntpw-kaminari']], ctrl: [['cpu'], ['cpu']], rules: R, arenaId: arena, noEntrance: true }), [RULES, arena]);
        await pg.evaluate(() => { const r = WW.r; r.__rb = 0; r.__rf = 0; if (!r.__rspy) { r.__rspy = true; } }); await pg.waitForTimeout(800);
        const info = await pg.evaluate(async () => { const m = WW.play.m, r = WW.r; const mod = await import('./render/reapers-room.js'); return { rr: !!m.rr, sides: m.ring.sides, layers: !!(r._rr && r._rr.back && r._rr.front), info: mod.reaperDrawInfo(r) }; });
        ok(info.rr && info.layers && info.info.posts === 12 && info.info.front + info.info.back === 12, `${label} ${tag}: the round wall is drawn (far + near halves, 12 posts: ${info.info.back} far, ${info.info.front} near)`);
        // the far truss is on the canvas: silver-white pixels where the back truss projects (straight behind the ring)
        const px = await pg.evaluate(() => { const r = WW.r, m = WW.play.m, L = m.rr; WW.play.paused = true; r.draw(0); const g = r.c.getContext('2d'); let lit = 0, tot = 0;
          for (const a of [Math.PI / 4 - 0.35, Math.PI / 4 + 0.35, -Math.PI * 0.75, Math.PI * 0.95, -Math.PI * 0.45]) { const P = r.PX(Math.cos(a) * (L.Rw + 0.31), Math.sin(a) * (L.Rw + 0.31), 116 + 12); if (P.x < 2 || P.y < 2 || P.x > r.c.width - 3 || P.y > r.c.height - 3) continue; const d = g.getImageData(Math.round(P.x) - 2, Math.round(P.y) - 2, 5, 5).data; for (let k = 0; k < d.length; k += 4) { tot++; if (d[k] > 150 && d[k + 1] > 150 && d[k + 2] > 150) lit++; } }
          WW.play.paused = false; return { lit, tot }; });
        ok(px.tot > 0 && px.lit >= 3, `${label} ${tag}: silver truss pixels on the canvas along the top chord (${px.lit}/${px.tot} sampled)`);
        // a floor fight between ring and wall stays in view
        const vis = await pg.evaluate(async () => { const m = WW.play.m, r = WW.r; const [a, c] = m.all; const L = m.rr; const ang = Math.PI / 4 - 0.25, rad = L.Rw - 1.4; a.setState('stand'); c.setState('stun', { stunT: 20 }); for (const [w, dr] of [[a, 0], [c, 0.9]]) { w.x = Math.cos(ang) * (rad - dr); w.y = Math.sin(ang) * (rad - dr) + dr * 0.4; w.z = 0; }
          await new Promise(res => setTimeout(res, 1500)); const out = m.all.map(w => { const P = r.PX(w.x, w.y, w.z + 30); return { area: w.area, inView: P.x > 0 && P.x < r.c.width && P.y > 0 && P.y < r.c.height }; }); return out; });
        ok(vis.some(v => v.area === 'floor' && v.inView), `${label} ${tag}: a fight on the floor between ring and wall stays in camera view (${JSON.stringify(vis)})`);
      }
      // CPU vs CPU runs a while without errors
      await pg.evaluate(([R]) => WW.startMatch({ size: 1, sides: 2, teams: [['ntpw-aragami'], ['ntpw-kaminari']], ctrl: [['cpu'], ['cpu']], rules: R, arenaId: 'ntpw-korakuen', noEntrance: true }), [RULES]); await pg.waitForTimeout(2500);
      ok(await pg.evaluate(() => WW.play.m.rules.reaper && WW.play.m.time > 1), `${label}: CPU vs CPU in Reaper's Room runs`);
      await pg.close();
    }
    ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  } catch (e) { console.error(e.stack || e.message, errs); failed = true; } finally { await br.close(); srv.kill(); }
}
if (failed) { console.log("Reaper's Room tests: FAIL"); process.exitCode = 1; } else console.log(`Reaper's Room tests: PASS (${n})`);
