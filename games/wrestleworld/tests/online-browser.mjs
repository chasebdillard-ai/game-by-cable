// ONLINE Quick Match in two real browsers (owner 2026-12-29): two headless Chromium players both press QUICK MATCH, get paired,
// play ~20 s of inputs, and the guest's picture must match the host's simulation (positions + damage within tolerance);
// a real pinfall ends the match on both screens (YOU WIN / YOU LOSE); REMATCH starts a new match; closing one player's
// browser gives the other a forfeit win; "Play the CPU while you wait" keeps searching and jumps into the online match.
//
// Server: by default the REAL Durable Object class from online/worker.js runs inside this test process (Playwright
// routeWebSocket = the network), with optional added latency (WW_LAT ms each way, + jitter) on the relay.
// WW_NET=ws://127.0.0.1:8787/ww-online uses a running `wrangler dev` instead (the real Workers runtime).
// WW_P2P=0 forces the relay (no WebRTC). Results summary -> $ONLINE_OUT (default /workspace/work/ww-online/online-test.json).
import { spawn } from 'child_process'; import fs from 'fs';
let pw; try { pw = await import('playwright'); } catch (e) { console.log('online browser: playwright not installed — skipped'); process.exit(0); }
const PORT = +(process.env.WW_PORT || 8412); const LAT = +(process.env.WW_LAT || 0); const P2P = process.env.WW_P2P !== '0'; const REAL = process.env.WW_NET || '';
const GAME = process.env.WW_GAME_URL || ''; // a deployed game build to test instead of local src (pass at run time; never commit a private URL)
const PART = process.env.WW_ONLINE_PART || 'all'; // all | play | wait  (the sandbox caps one command at 2 min)
const T0 = Date.now(); const el = () => ((Date.now() - T0) / 1000).toFixed(0) + 's';
const OUT = process.env.ONLINE_OUT || '/workspace/work/ww-online/online-test.json';
const srv = spawn(process.execPath, ['tools/serve.mjs', String(PORT), 'src'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 700));
let n = 0; const ok = (c, m) => { if (!c) throw new Error('FAIL: ' + m); n++; console.log('  ✓ ' + m + '  [' + el() + ']'); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const summary = { lat: LAT, p2p: P2P, server: REAL ? (REAL === 'same' ? 'deployed game site (same origin)' : 'server ' + REAL) : 'in-process Durable Object (worker.js)' };

// ---------- in-process server: worker.js WWOnline with a fake Durable Object context ----------
const { WWOnline } = await import('../online/worker.js');
const objs = new Map(); const NET = 'ws://ww-online.test/ww-online';
function objFor(name) { if (objs.has(name)) return objs.get(name); const ctx = { socks: [], acceptWebSocket(ws, tags) { ws._tags = tags; this.socks.push(ws); }, getWebSockets(tag) { return this.socks.filter(s => !s._closed && (!tag || s._tags.includes(tag))); },
    storage: { setAlarm: async t => { setTimeout(() => o.alarm(), Math.max(0, t - Date.now())); } } }; const o = new WWOnline(ctx, {}); objs.set(name, o); return o; }
const jitter = () => LAT ? LAT + Math.random() * LAT * 0.3 : 0; let relayed = 0, relayedBytes = 0;
async function mockRoute(route) { const u = new URL(route.url()); const name = u.pathname === '/ww-online/q' ? 'lobby' : 'm:' + u.pathname.split('/').pop(); const o = objFor(name);
  let last = 0; const later = f => { if (!LAT) return f(); const at = Math.max(last, Date.now() + jitter()); last = at; setTimeout(f, at - Date.now()); }; // ordered, delayed
  const ws = { _closed: false, _a: null, send(m) { if (this._closed) return; relayed++; relayedBytes += m.length; later(() => { try { route.send(m); } catch (e) {} }); }, close(c, r) { if (this._closed) return; this._closed = true; later(() => { try { route.close({ code: c || 1000, reason: r || '' }); } catch (e) {} }); },
    serializeAttachment(a) { this._a = JSON.parse(JSON.stringify(a)); }, deserializeAttachment() { return this._a; } };
  const res = o.accept(ws, u); if (res) { route.close({ code: 4000 }); return; }
  route.onMessage(m => later(() => o.webSocketMessage(ws, typeof m === 'string' ? m : String(m))));
  route.onClose(() => { if (ws._closed) return; ws._closed = true; o.webSocketClose(ws, 1000, ''); }); }
async function newPlayer(b, opts = {}) { const ctx = await b.newContext(Object.assign({ viewport: { width: 1280, height: 720 } }, opts));
  await ctx.addInitScript(([net, p2p]) => { if (net !== 'same') window.WW_NET = net; if (!p2p) window.WW_P2P = false; window.WW_SEARCH_OFFER = 3; window.WW_ONLINE_TYPE = 'normal'; /* the pin check needs pinfalls; every type is covered by online-mirror-browser.mjs */ }, [REAL || NET, P2P]);
  if (!REAL) { await ctx.routeWebSocket(/ww-online\.test\/ww-online\//, mockRoute); await ctx.route('http://ww-online.test/ww-online/stats', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, searching: objs.has('lobby') ? objs.get('lobby').ctx.getWebSockets('q').filter(s => (s._a || {}).st === 'q').length : 0 }) })); }
  const pg = await ctx.newPage(); pg.errs = []; pg.on('pageerror', e => pg.errs.push(String(e.stack || e))); pg.on('console', m => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) pg.errs.push(m.text()); });
  await pg.goto(GAME || `http://localhost:${PORT}/`); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.waitForFunction(() => window.WW && window.WW.play && document.querySelector('.title'));
  pg.ctx = ctx; return pg; }
const toOnline = async pg => { await pg.evaluate(async () => { const ui = await import('./modes/ui.js'); const mm = await import('./modes/menus.js'); ui.show(mm.ModeSelect); }); await pg.waitForTimeout(150); await pg.click('[data-key="online"]'); await pg.waitForSelector('[data-key="quick"]'); };
const pickW = (pg, id) => pg.evaluate(async id => { const o = await import('./modes/online.js'); o.__online().wid = id; }, id);
const st = pg => pg.evaluate(() => { const m = WW.play.m; const N = WW.net; return { mode: WW.mode, host: N ? N.host : null, phase: m && m.phase, ws: m ? m.all.map(w => ({ x: w.x, y: w.y, st: w.state, dmg: Object.values(w.dmg).reduce((a, b) => a + b, 0) })) : null }; });

let proxy; if ((GAME || /^wss:/.test(REAL)) && process.env.HTTPS_PROXY) { const u = new URL(process.env.HTTPS_PROXY); proxy = { server: u.protocol + '//' + u.host, username: decodeURIComponent(u.username), password: decodeURIComponent(u.password), bypass: 'localhost,127.0.0.1' }; } // sandboxes that only reach the internet through a proxy
const b = await pw.chromium.launch({ args: ['--use-fake-ui-for-media-stream'], proxy });
try {
  console.log(`online browser tests (${summary.server}${LAT ? ', +' + LAT + ' ms each way' : ''}, ${P2P ? 'WebRTC allowed' : 'relay only'})`);
  if (PART !== 'wait') {
  const A = await newPlayer(b), B = await newPlayer(b, { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 }); // B = phone-sized touch player
  await toOnline(A); await toOnline(B);
  ok(await A.evaluate(async () => { const o = await import('./modes/online.js'); return !o.onlineRoster().some(w => w.promo === 'omr') && o.onlineRoster().length > 300; }), 'online roster = shipped pack wrestlers, no locked One More Run legends without the DLC');
  ok(await A.evaluate(() => /QUICK MATCH/.test(document.body.textContent) && !!document.querySelector('[data-key="onl-pick"]')), 'Online menu: your wrestler + QUICK MATCH');
  await pickW(A, await A.evaluate(async () => (await import('./modes/online.js')).onlineRoster().find(w => /moose/i.test(w.name)) ? (await import('./modes/online.js')).onlineRoster().find(w => /moose/i.test(w.name)).id : (await import('./modes/online.js')).onlineRoster()[0].id));
  await pickW(B, await B.evaluate(async () => { const r = (await import('./modes/online.js')).onlineRoster(); return (r.find(w => /mjf/i.test(w.name)) || r[1]).id; }));
  await A.click('[data-key="quick"]'); await A.waitForSelector('.onl-search'); ok(await A.evaluate(() => /Searching for an opponent/.test(document.body.textContent) && !!document.querySelector('[data-key="cancel"]')), 'A: "Searching for an opponent…" with timer + Cancel');
  await sleep(800); const t0 = Date.now(); await B.click('[data-key="quick"]');
  await Promise.all([A.waitForFunction(() => WW.mode === 'online' && WW.net, null, { timeout: 15000 }), B.waitForFunction(() => WW.mode === 'online' && WW.net, null, { timeout: 15000 })]);
  summary.pairToMatchMs = Date.now() - t0;
  const [sa, sb] = [await st(A), await st(B)]; ok(sa.host === true && sb.host === false, `paired and in a live match in ${summary.pairToMatchMs} ms (A hosts — waited longest; B is the guest)`);
  const setup = await A.evaluate(async () => (await import('./modes/online.js')).__online().setup); const gsetup = await B.evaluate(async () => (await import('./modes/online.js')).__online().setup);
  ok(JSON.stringify(setup) === JSON.stringify(gsetup) && setup.type === 'normal', `same random setup on both: ${setup.type} · ${setup.venue} · ${setup.arenaId} · ${setup.size}`); summary.setup = setup;
  ok(await B.evaluate(() => document.getElementById('touch').classList.contains('on') && !!document.getElementById('netbar')), 'phone guest: touch controls + the connection bar (both players, ping) are shown');
  ok(await A.evaluate(() => /Player \d{4}/.test(document.getElementById('netbar').textContent)), 'opponent shown as wrestler + automatic tag (' + (await A.evaluate(() => document.getElementById('netbar').textContent)) + ')');
  // host keeps a per-step history so the guest's picture can be compared with the host's simulation at the same host time
  await A.evaluate(() => { const N = WW.net, m = WW.play.m; window.__H = []; const s0 = m.step.bind(m); m.step = ins => { s0(ins); __H.push({ t: m.time, w: m.all.map(w => [w.x, w.y, w.z, Object.values(w.dmg).reduce((a, b) => a + b, 0), w.state]) }); if (__H.length > 4000) __H.shift(); }; });
  await B.evaluate(() => { window.__G = []; const N = WW.net; const f0 = N.guestFrame.bind(N); N.guestFrame = dt => { f0(dt); if (N.clock != null && N.reader.applied) __G.push({ t: Math.min(N.clock, N.reader.latest), ta: N.reader.applied, w: WW.play.m.all.map(w => [w.x, w.y, w.z, Object.values(w.dmg).reduce((a, b) => a + b, 0), w.state]) }); }; });
  const g0 = (await st(A)).ws[1]; const keysA = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyJ', 'KeyK', 'KeyL', 'KeyI']; const touchB = ['weak', 'med', 'strong', 'run'];
  const tPlay = Date.now(); let gMoved = 0;
  while (Date.now() - tPlay < 20000) { const k = keysA[Math.floor(Math.random() * keysA.length)]; await A.keyboard.down(k);
    // B (phone): drive the stick toward the opponent half the time, tap A/B/C/RUN
    await B.evaluate(([b]) => { const inp = window.__inp; }, [0]);
    await B.evaluate(async b => { const I = await import('./input/input.js'); const m = WW.play.m; const me = m.all[1], op = m.all[0]; const dx = op.x - me.x, dy = op.y - me.y; I.setTouch(Math.random() < 0.7 ? Math.sign(dx) : 0, Math.random() < 0.7 ? Math.sign(dy) : 0); if (Math.random() < 0.4) { I.setTouchBtn(b, true); setTimeout(() => I.setTouchBtn(b, false), 90); } }, touchB[Math.floor(Math.random() * 4)]);
    await sleep(140 + Math.random() * 120); await A.keyboard.up(k); }
  await B.evaluate(async () => { const I = await import('./input/input.js'); I.setTouch(0, 0); });
  if (A.errs.length || B.errs.length) console.log("ERRS", JSON.stringify(A.errs.slice(0, 2)), JSON.stringify(B.errs.slice(0, 2)));
  summary.after = { A: await A.evaluate(() => ({ mode: WW.mode, res: (document.querySelector('.onl-res') || {}).textContent, phase: WW.play.m && WW.play.m.phase, t: document.body.innerText.slice(0, 200) })), B: await B.evaluate(() => ({ rd: WW.net && { f: WW.net.reader.frames.length, lastN: WW.net.reader.lastN, need: WW.net.reader.need, latest: WW.net.reader.latest, applied: WW.net.reader.applied, clock: WW.net.clock, G: window.__G && __G.length, cur: !!WW.net.reader.cur }, mode: WW.mode, res: (document.querySelector('.onl-res') || {}).textContent, toast: [...document.querySelectorAll('.toast')].map(t => t.textContent), t: document.body.innerText.slice(0, 200) })) }; console.log(JSON.stringify(summary.after));
  const H = await A.evaluate(() => __H), Gs = await B.evaluate(() => __G); const g1 = (await st(A)).ws[1]; gMoved = Math.hypot(g1.x - g0.x, g1.y - g0.y);
  // compare: for every guest sample, the host state at that host time (nearest step)
  let cmp = 0, maxPos = 0, maxDmg = 0, stateMis = 0; let hi = 0; const errs = [];
  const at = t => { let lo = 0, hi2 = H.length - 1; while (lo < hi2) { const mid = (lo + hi2 + 1) >> 1; if (H[mid].t <= t + 1e-6) lo = mid; else hi2 = mid - 1; } return H[lo]; };
  for (const s of Gs) { const h = at(s.t), ha = at(s.ta); if (!h || Math.abs(h.t - s.t) > 0.05 || !ha || Math.abs(ha.t - s.ta) > 0.05) continue; cmp++; void hi;
    for (let i = 0; i < 2; i++) { const a = h.w[i], g = s.w[i], aa = ha.w[i]; const pe = Math.hypot(a[0] - g[0], a[1] - g[1]); errs.push(pe); maxPos = Math.max(maxPos, pe); maxDmg = Math.max(maxDmg, Math.abs(aa[3] - g[3])); if (aa[4] !== g[4]) stateMis++; } } // discrete values (damage, state) = the snapshot being shown
  errs.sort((x, y) => x - y); const p99 = errs[Math.floor(errs.length * 0.99)] || 0, med = errs[Math.floor(errs.length / 2)] || 0;
  summary.guestDrawErrors = await B.evaluate(() => window.__wwNetDrawErr || 0);
  const rtt = await B.evaluate(async () => (await import('./modes/online.js')).__online().room.rtt); const route = await B.evaluate(async () => (await import('./modes/online.js')).__online().room.route);
  const rttA = await A.evaluate(async () => (await import('./modes/online.js')).__online().room.rtt);
  const rate = await A.evaluate(async () => { const r = (await import('./modes/online.js')).__online().room; return { sent: r.sent, recv: r.recv }; });
  Object.assign(summary, { samples: cmp, medianPosErr_m: +med.toFixed(4), p99PosErr_m: +p99.toFixed(3), maxPosErr_m: +maxPos.toFixed(3), maxDmgErr: +maxDmg.toFixed(3), stateMismatchSamples: stateMis, guestRttMs: rtt && Math.round(rtt), hostRttMs: rttA && Math.round(rttA), route, hostMsgs: rate, guestMovedM: +gMoved.toFixed(2), hostSteps: H.length });
  ok(cmp > 400, `${cmp} guest frames compared against the host simulation over ~20 s of play`);
  ok(p99 < 0.15 && maxPos < 0.6, `positions agree: median ${med.toFixed(3)} m, 99% within ${p99.toFixed(3)} m, max ${maxPos.toFixed(3)} m (tolerance: 99% < 0.15 m, max < 0.6 m — fast moves between two 50 ms snapshots)`);
  ok(maxDmg < 0.5, `health/damage agrees: max difference ${maxDmg.toFixed(3)} (tolerance 0.5)`);
  ok(stateMis / (cmp * 2) < 0.05, `wrestler states agree in ${(100 - stateMis / (cmp * 2) * 100).toFixed(1)}% of samples`);
  ok(gMoved > 0.5 || (await A.evaluate(() => WW.play.m.all[1].stats.strikes + WW.play.m.all[1].stats.grapples)) > 0, `the guest's touch input reaches the host (guest wrestler moved ${gMoved.toFixed(2)} m)`);
  ok(summary.guestDrawErrors === 0, 'guest never failed to draw a frame from the snapshots');
  ok(rtt != null && rtt < 2000, `latency measured: guest ${Math.round(rtt)} ms, host ${Math.round(rttA)} ms round trip over ${route.toUpperCase()}`);
  // a real pinfall: host pins the downed guest wrestler; ref counts 3 on the host, both screens end
  await A.evaluate(() => { const m = WW.play.m; if (m.phase !== 'fight') return; const [att, def] = m.all; for (const k in def.dmg) def.dmg[k] = def.maxHP; def.stam = 0; def.x = 0.6; def.y = 0; def.z = att.z = m.ring && 0; att.x = 0; att.y = 0; def.setState('down', { downT: 30 }); att.setState('stand'); m.pins = null; m.subs = null; m.lockups.length = 0; m.pairs.length = 0; m.ref.x = 1.4; m.ref.y = 1.2; m.ref.state = 'walk'; m.startPin(att, def); });
  await Promise.all([A.waitForSelector('.onl-res', { timeout: 30000 }), B.waitForSelector('.onl-res', { timeout: 30000 })]);
  const ra = await A.evaluate(() => document.querySelector('.onl-res').textContent), rb = await B.evaluate(() => document.querySelector('.onl-res').textContent);
  const methA = await A.evaluate(() => WW.play.m.result.method), methB = await B.evaluate(() => WW.play.m.result.method); summary.finish = methA;
  ok(/YOU WIN/.test(ra) && /YOU LOSE/.test(rb) && methA === methB, `the pin ends the match on both: host "YOU WIN", guest "YOU LOSE" (${methA} / ${methB})`);
  ok(/REMATCH/.test(rb) && /FIND NEW OPPONENT/.test(rb), 'results offer REMATCH / FIND NEW OPPONENT / MAIN MENU');
  // rematch: both press it -> new random setup -> live again
  await B.click('[data-key="rematch"]'); await A.waitForFunction(() => /wants a rematch/.test(document.getElementById('onlre').textContent)); await A.click('[data-key="rematch"]');
  await Promise.all([A.waitForFunction(() => WW.mode === 'online' && WW.net, null, { timeout: 15000 }), B.waitForFunction(() => WW.mode === 'online' && WW.net, null, { timeout: 15000 })]);
  ok(true, 'REMATCH from both players starts a new online match (' + JSON.stringify(await A.evaluate(async () => (await import('./modes/online.js')).__online().setup.type)) + ')');
  await sleep(2500);
  // disconnect: the guest's browser closes mid-match -> host wins by forfeit
  const tGone = Date.now(); await B.ctx.close();
  await A.waitForSelector('.onl-res', { timeout: 15000 }); summary.forfeitMs = Date.now() - tGone;
  ok(/YOU WIN/.test(await A.evaluate(() => document.querySelector('.onl-res').textContent)) && /FORFEIT/i.test(await A.evaluate(() => document.querySelector('.onl-res').textContent)), `opponent's browser closed → "YOU WIN · win by forfeit" after ${summary.forfeitMs} ms`);
  await A.click('[data-key="menu"]'); await A.waitForTimeout(300);
  ok(A.errs.length === 0 && B.errs.length === 0, 'no page errors in the two-player match (' + (A.errs[0] || B.errs[0] || 'none') + ')'); }
  if (PART !== 'play') {
  // "Play the CPU while you wait": C searches alone, takes the CPU offer, D arrives -> C is pulled into the online match
  const C = await newPlayer(b), D = await newPlayer(b);
  // C owns One More Run (test code on a mocked paid list) and takes a legend online; D doesn't own it and must still see/play against it
  await C.ctx.route('https://raw.githubusercontent.com/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(r.request().url().includes('wrestleworld-codes') ? { v: 1, hashes: ['d3b9dd1734e903ccc289dd90'] } : {}) }));
  const leg = await C.evaluate(async () => { const st = await import('./data/store.js'); const r = await st.DLC.redeem('WWOMR-TEST-2345-6789'); st.rebuild(); const o = await import('./modes/online.js'); const L = o.onlineRoster().filter(w => w.promo === 'omr' || w.home === 'omr'); return { ok: r && (r.ok !== false), n: L.length, id: L[0] && L[0].id, name: L[0] && L[0].name }; });
  ok(leg.n === 17, `with One More Run owned the 17 legends can be taken online (${leg.name})`);
  await toOnline(C); await pickW(C, leg.id); await C.click('[data-key="quick"]'); await C.waitForSelector('[data-key="cpuwait"]', { timeout: 8000 });
  ok(true, 'nobody else searching: after the wait "PLAY THE CPU WHILE YOU WAIT" is offered (test: 3 s; game: 45 s)');
  await C.click('[data-key="cpuwait"]'); await C.waitForFunction(() => WW.mode === 'match' && document.getElementById('onlbadge')); ok(true, 'CPU match starts with the "Searching online" badge (search keeps going)');
  await sleep(1500); await toOnline(D); await D.click('[data-key="quick"]');
  await Promise.all([C.waitForFunction(() => WW.mode === 'online' && WW.net, null, { timeout: 15000 }), D.waitForFunction(() => WW.mode === 'online' && WW.net, null, { timeout: 15000 })]);
  ok(!(await C.evaluate(() => !!document.getElementById('onlbadge'))), 'opponent found during the CPU match → straight into the online match');
  await sleep(1500); ok(await D.evaluate(n => WW.play.m.all.some(w => w.name === n) && !window.__wwNetDrawErr, leg.name), `D (no DLC) plays against C's legend ${leg.name}: wrestler data comes from the shipped pack, drawn without errors`);
  // leaving from the in-match menu = forfeit for the leaver, win for the other
  await D.evaluate(() => WW.net.openMenu()); await D.click('[data-key="leave"]'); await C.waitForSelector('.onl-res', { timeout: 15000 });
  ok(/FORFEIT/i.test(await C.evaluate(() => document.querySelector('.onl-res').textContent)), 'LEAVE MATCH from the menu gives the other player a forfeit win');
  // the app goes to the background for > 6 s (iPhone: home button / app switcher) -> that player forfeits
  await C.click('[data-key="menu"]'); await toOnline(C); await toOnline(D); await C.click('[data-key="quick"]'); await sleep(400); await D.click('[data-key="quick"]');
  await Promise.all([C.waitForFunction(() => WW.mode === 'online' && WW.net, null, { timeout: 15000 }), D.waitForFunction(() => WW.mode === 'online' && WW.net, null, { timeout: 15000 })]);
  await D.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await C.waitForSelector('.onl-res', { timeout: 15000 }); ok(/FORFEIT/i.test(await C.evaluate(() => document.querySelector('.onl-res').textContent)), 'opponent\'s app in the background for 6 s → forfeit win');
  await D.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); }); await D.waitForSelector('[data-key="quick"]', { timeout: 5000 });
  ok(await D.evaluate(() => /background/.test([...document.querySelectorAll('.toast')].map(t => t.textContent).join(' '))), 'back in the app: told the match ended as a forfeit, Online menu shown');
  for (const p of [C, D]) ok(p.errs.length === 0, 'no page errors (' + (p.errs[0] || 'none') + ')'); }
  summary.relayedMsgs = relayed; summary.relayedKB = Math.round(relayedBytes / 1024); summary.passed = n;
  console.log(JSON.stringify(summary)); try { fs.mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true }); fs.writeFileSync(OUT.replace(/\.json$/, '') + (PART === 'all' ? '' : '-' + PART) + (LAT ? '-lat' + LAT : '') + (P2P ? '' : '-relay') + '.json', JSON.stringify(summary, null, 1)); } catch (e) { }
  console.log(`online browser: ${n} checks passed`);
} catch (e) { console.error(e.message || e); console.log(JSON.stringify(summary)); process.exitCode = 1; }
finally { await b.close(); srv.kill(); }
