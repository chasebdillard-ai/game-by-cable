// ONLINE mirror render (owner 2026-12-29): for every Quick Match type (singles, No DQ, submission, falls count anywhere, steel
// cage) a CPU-vs-CPU host match streams snapshots (net/snap.js, JSON round trip) into a guest Match that a real Renderer draws —
// the guest must draw every frame without errors and end with the same finish. Catches renderer reads of fields the
// snapshots don't carry. Runs in one page; no server.
import { spawn } from 'child_process';
let pw; try { pw = await import('playwright'); } catch (e) { console.log('online mirror: playwright not installed — skipped'); process.exit(0); }
const PORT = +(process.env.WW_PORT || 8413); const MIN = +(process.env.MIRROR_MIN || 2.5);
const srv = spawn(process.execPath, ['tools/serve.mjs', String(PORT), 'src'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 700));
let n = 0; const ok = (c, m) => { if (!c) throw new Error('FAIL: ' + m); n++; console.log('  ✓ ' + m); }; const summary = {};
const b = await pw.chromium.launch();
try { console.log('online mirror tests');
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } }); const M = await ctx.newPage(); const errs = []; M.on('pageerror', e => errs.push(String(e.stack || e)));
  await M.goto(`http://localhost:${PORT}/`); await M.waitForFunction(() => window.WW && window.WW.play);
  M.ctx = ctx;
  // 0) mirror render: for every online match type a CPU-vs-CPU host match streams snapshots into a guest Match drawn by a real Renderer
  { const res = await M.evaluate(async MIN => { const { Match } = await import('./engine/match.js'); const { Renderer } = await import('./render/render.js'); const { SnapWriter, SnapReader } = await import('./net/snap.js');
      const { ONLINE_TYPES, ONLINE_VENUES } = await import('./net/proto.js'); const o = await import('./modes/online.js'); const { defaultRules, matchArena } = await import('./data/data.js'); const out = [];
      const ros = o.onlineRoster(); const ars = o.packArenas();
      for (const type of ONLINE_TYPES) { const a = ros[Math.floor(Math.random() * ros.length)], bb = ros[Math.floor(Math.random() * ros.length)]; const ar = matchArena(ars[Math.floor(Math.random() * ars.length)], ONLINE_VENUES[Math.floor(Math.random() * ONLINE_VENUES.length)]);
        const rules = Object.assign(defaultRules(), { type }); const mk = () => new Match({ teams: [[o.packWrestler(a.id)], [o.packWrestler(bb.id)]], ctrl: [['cpu'], ['cpu']], rules, arena: ar });
        const H = mk(), G = mk(); const cv = document.createElement('canvas'), hd = document.createElement('canvas'); hd.width = 1280; hd.height = 720; const R = new Renderer(cv, hd); R.resize(640, 360); R.opts.bars = true; R.setMatch(G);
        const W = new SnapWriter(), Rd = new SnapReader(G); let ev = [], steps = 0, err = null, bytes = 0, msgs = 0, draws = 0;
        try { while (H.phase === 'fight' && steps < 60 * 60 * MIN) { H.step([]); ev.push(...H.events); H.events.length = 0; steps++;
            if (steps % 3 === 0) { const s = JSON.stringify(W.write(H, ev)); ev = []; bytes += s.length; msgs++; Rd.push(JSON.parse(s)); Rd.apply(H.time + 0.006); if (msgs % 2 === 0) { R.draw(1 / 10); draws++; } } } for (let k = 0; k < 3; k++) { H.step([]); const s = JSON.stringify(W.write(H, H.events)); H.events.length = 0; Rd.push(JSON.parse(s)); Rd.apply(H.time + 0.006); R.draw(1 / 20); } } catch (e) { err = String(e.stack || e).slice(0, 400); }
        out.push({ type, steps, draws, avgBytes: Math.round(bytes / Math.max(1, msgs)), err, hostEnd: H.result && H.result.method, guestEnd: G.result && G.result.method }); }
      return out; }, MIN);
    summary.mirror = res; for (const r of res) ok(!r.err && r.draws > 50 && (!r.hostEnd || r.hostEnd === r.guestEnd), `mirror ${r.type}: guest drew ${r.draws} frames from snapshots (avg ${r.avgBytes} B each), no errors${r.hostEnd ? ', finish "' + r.hostEnd + '" / "' + r.guestEnd + '"' : ''}${r.err ? ' — ' + r.err : ''}`);
    await M.ctx.close(); }
  ok(errs.length === 0, 'no page errors (' + (errs[0] || 'none') + ')');
  console.log(JSON.stringify(summary.mirror.map(r => [r.type, r.steps, r.avgBytes, r.hostEnd || 'running'])));
  console.log(`online mirror: ${n} checks passed`);
} catch (e) { console.error(e.message || e); process.exitCode = 1; }
finally { await b.close(); srv.kill(); }
