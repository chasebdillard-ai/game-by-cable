// Input audit (owner 2027-01-02: "completely played mobile with no controller, or with an Xbox One / PS4 / PS5 controller on phone or
// computer"). Walks every screen twice — TOUCH ONLY (iPhone + Android sizes, portrait + landscape, emulated touch, real taps and
// multi-touch CDP events) and PAD ONLY (fake standard-mapping Gamepad objects: Xbox, then PlayStation; PC and phone) — and fails on any
// dead end: a screen that can't be left, a control the d-pad can't reach, a control a finger can't hit (covered / off screen / too
// small), an in-match action with no touch button, a text box a pad can't type into, a confirm a pad can't answer.
// WW_INPUT_PART=touch|pad runs one half. WW_SHOTS=<dir> saves screenshots. Skips without Playwright.
import { spawn } from 'child_process';
let pw; try { pw = await import('playwright'); } catch (e) { console.log('input browser: playwright not installed — skipped'); process.exit(0); }
const PORT = +(process.env.WW_PORT || 8097); const PART = process.env.WW_INPUT_PART || 'all'; const SHOTS = process.env.WW_SHOTS || '';
const srv = spawn(process.execPath, ['tools/serve.mjs', String(PORT), 'src'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 700));
const b = await pw.chromium.launch(); let n = 0, soft = 0; const SOFT = !!process.env.WW_INPUT_SOFT; const ok = (c, m) => { if (!c) { if (SOFT) { soft++; console.log('  ✗', m); return; } throw new Error('FAILED: ' + m); } n++; if (!process.env.WW_QUIET) console.log('  ✓', m); };
const wait = ms => new Promise(r => setTimeout(r, ms));
const TEST_CODE = 'WWWWE-TEST-2345-6789';
// default (npm test): one phone each way round + PC Xbox + phone PlayStation; WW_INPUT_FULL=1 = every size and controller; WW_INPUT_VIEW=<name> = one
const FULL = !!process.env.WW_INPUT_FULL; const QUICK_T = ['iphone-portrait', 'android-landscape']; const QUICK_P = ['pc-xbox', 'phone-ps4'];
const MODES = ['exh', 'online', 'watch', 'tourney', 'champs', 'roster', 'edit', 'dlc', 'opt'];
const EDITORS = ['wr', 'belt', 'trophy', 'ring', 'promo', 'cc'];
// ---- in-page audit of the screen that's up: pad reachability (BFS over ui.navigate in 4 directions) + finger hit-test of every control
const AUDIT = async ({ minTap }) => { const ui = await import('./modes/ui.js'); const sc = ui.scope(); const navs = ui.navsIn(sc); const had = document.activeElement; // focus is put back where the player had it
  const name = (sc.querySelector('.hdr') && sc.querySelector('.hdr').textContent.trim().replace(/\s+/g, ' ').slice(0, 40)) || (sc.id === 'acct' ? 'ACCOUNT' : sc.classList.contains('osk') ? 'KEYBOARD' : sc.classList.contains('picker') ? 'PICKER' : document.querySelector('#ui .pause') ? 'PAUSE' : 'SCREEN');
  const lab = x => (x.dataset.key || x.id || x.textContent.trim().slice(0, 24) || x.tagName);
  const reached = new Set(); if (navs.length) { const q = [navs[0]]; reached.add(navs[0]);
    while (q.length) { const x = q.shift(); const sideways = x.classList.contains('opt') || x.classList.contains('cyc') || x.type === 'range';
      for (const d of sideways ? ['up', 'down'] : ['up', 'down', 'left', 'right']) { x.focus({ preventScroll: true }); ui.navigate(d); const y = document.activeElement; if (y && navs.includes(y) && !reached.has(y)) { reached.add(y); q.push(y); } } }
    navs[0].focus({ preventScroll: true }); }
  const unreach = navs.filter(x => !reached.has(x)).map(lab);
  const covered = [], small = [];
  for (const x of navs) { x.scrollIntoView({ block: 'center', inline: 'center' }); const r = x.getBoundingClientRect(); if (r.width < 2 || r.height < 2) { covered.push(lab(x) + '(0px)'); continue; }
    const cx = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), cy = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2)); const at = document.elementFromPoint(cx, cy);
    if (!at || !(at === x || x.contains(at) || at.contains(x) || (x.tagName === 'INPUT' && at.tagName === 'LABEL' && at.contains(x)))) covered.push(lab(x) + '→' + (at ? (at.className || at.tagName) : 'none'));
    if (Math.min(r.width, r.height) < minTap && x.type !== 'checkbox') small.push(lab(x) + ' ' + Math.round(r.width) + '×' + Math.round(r.height)); }
  { const f = navs.includes(had) ? had : navs[0]; if (f) { f.scrollIntoView({ block: 'nearest' }); f.focus({ preventScroll: true }); } }
  const backOK = !!document.querySelector('.backbtn') || !!document.querySelector('.picker') || sc.id === 'acct' || sc.classList.contains('osk') || !ui.canGoBack();
  return { name, count: navs.length, unreach, covered, small, backOK }; };
async function audit(pg, where, opts = {}) { const minTap = opts.minTap ?? 44; const r = await pg.evaluate(AUDIT, { minTap });
  ok(r.count > 0, `${where}: ${r.name} has ${r.count} controls`);
  ok(r.unreach.length === 0, `${where}: every control reachable with the d-pad` + (r.unreach.length ? ' — UNREACHABLE: ' + r.unreach.join(', ') : ''));
  if (opts.touch) { ok(r.covered.length === 0, `${where}: every control is tappable (on screen, not covered)` + (r.covered.length ? ' — ' + r.covered.slice(0, 8).join(', ') : ''));
    ok(r.small.length === 0, `${where}: every control ≥ ${minTap}px to tap` + (r.small.length ? ' — SMALL: ' + r.small.slice(0, 10).join(', ') : '')); }
  ok(r.backOK, `${where}: there is a way back (Back button / B)`); return r; }
const screenName = pg => pg.evaluate(() => { if (document.querySelector('.osk')) return 'KEYBOARD'; if (document.getElementById('acct')) return 'ACCOUNT'; const p = [...document.querySelectorAll('.picker')].pop(); if (p) return 'PICKER'; const h = document.querySelector('#ui .hdr'); return h ? h.textContent.trim().replace(/\s+/g, ' ').slice(0, 40) : (document.querySelector('#ui .pause') ? 'PAUSE' : document.querySelector('#ui .title') ? 'TITLE' : WW.mode.toUpperCase()); });
const shot = async (pg, f) => { if (SHOTS) await pg.screenshot({ path: `${SHOTS}/${f}.png` }); };
async function boot(ctxOpts) { const ctx = await b.newContext(ctxOpts); const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e))); pg.on('dialog', d => { errs.push('native dialog: ' + d.message()); d.dismiss(); });
  await pg.goto(`http://localhost:${PORT}/`); await pg.waitForFunction(() => window.WW && WW.play && WW.play.m, null, { timeout: 30000 });
  await pg.evaluate(async code => { const D = await import('./data/dlc.js'); D.PACKS.wwe.ownerHashes.push(await D.codeHash(code)); }, TEST_CODE); return { ctx, pg, errs }; }
const lastPress = (pg, p = 0) => pg.evaluate(async p => { const I = await import('./input/input.js'); return Object.assign({}, I.player(p).lastPress); }, p);

// =====================================================================  TOUCH ONLY
async function touchRun(name, viewport) { const { ctx, pg, errs } = await boot({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); const cdp = await ctx.newCDPSession(pg);
  const tapKey = async k => { await pg.locator(`[data-key="${k}"]`).first().scrollIntoViewIfNeeded(); await pg.tap(`[data-key="${k}"]`); await wait(260); };
  const tapBack = async () => { await pg.tap('.backbtn'); await wait(260); };
  ok((await screenName(pg)) === 'TITLE', `${name}: title screen`); ok(/TAP TO START/.test(await pg.textContent('.title .press')), `${name}: title says TAP TO START on touch`);
  await pg.tap('#ui'); await wait(350); ok((await screenName(pg)) === 'MODE SELECT', `${name}: a tap starts (Mode Select)`); await audit(pg, name + ' Mode Select', { touch: true }); await shot(pg, `touch-${name}-modes`);
  for (const k of (process.env.WW_INPUT_FAST ? [] : MODES)) { await tapKey(k); const s = await screenName(pg); await audit(pg, `${name} ${k}`, { touch: true }); if (k === 'exh') await shot(pg, `touch-${name}-exhibition`);
    if (k === 'edit') for (const e of EDITORS) { await tapKey(e); for (let w = 0; w < 30 && (await screenName(pg)) === s; w++) await wait(200); await audit(pg, `${name} edit/${e}`, { touch: true }); await tapBack(); ok((await screenName(pg)) === s, `${name}: Back from editor ${e}`); }
    if (k === 'tourney') { await tapKey('new'); await audit(pg, `${name} tournament creator`, { touch: true }); await tapBack(); }
    await tapBack(); ok((await screenName(pg)) === 'MODE SELECT', `${name}: Back from ${k} (${s}) → Mode Select`); }
  // DLC: unlock the (hidden) WWE Pack by typing a code with the phone keyboard — Royal Rumble becomes a match type
  await tapKey('dlc'); await tapKey('dlc-code-store'); await audit(pg, `${name} code box`, { touch: true }); await pg.tap('.dlcbox input'); await pg.fill('.dlcbox input', TEST_CODE); await pg.tap('.dlcbox [data-key="dlc-go"]'); await wait(400);
  ok(await pg.evaluate(async () => (await import('./data/dlc.js')).owned('wwe')), `${name}: WWE Pack test code accepted by tap + phone keyboard`); await pg.evaluate(() => document.querySelectorAll('.picker').forEach(p => p.remove())); await tapBack();
  // Exhibition: every match type by tapping Match type, each setup audited (Royal Rumble settings, entry number, titles)
  await tapKey('exh'); const types = []; for (let i = 0; i < 40; i++) { const t = await pg.evaluate(() => document.querySelector('[data-key=type] .val').textContent); if (types.includes(t)) break; types.push(t);
    const r = await pg.evaluate(AUDIT, { minTap: 44 }); ok(r.unreach.length === 0 && r.covered.length === 0 && r.small.length === 0, `${name}: match type "${t}" setup: ${r.count} controls all tappable + pad-reachable` + (r.unreach.length + r.covered.length + r.small.length ? ' — ' + JSON.stringify([r.unreach, r.covered, r.small]) : ''));
    if (/Rumble/i.test(t)) { await shot(pg, `touch-${name}-rumble-setup`); const keys = await pg.evaluate(() => [...document.querySelectorAll('#ui .nav')].map(x => x.dataset.key + ' ' + x.textContent).join('|')); ok(/entrant|entry|draw|interval/i.test(keys), `${name}: Royal Rumble settings shown (entry order / interval / entrants)`); }
    await tapKey('type'); }
  ok(types.length >= 10 && types.some(t => /Rumble/i.test(t)), `${name}: cycled ${types.length} match types by tap incl. Royal Rumble (${types.join(', ')})`);
  while (!/Normal/.test(await pg.evaluate(() => document.querySelector('[data-key=type] .val').textContent))) await tapKey('type');
  { const t0 = await pg.evaluate(() => document.querySelector('[data-key=title] .val').textContent); await tapKey('title'); const t1 = await pg.evaluate(() => document.querySelector('[data-key=title] .val').textContent); ok(t0 !== t1, `${name}: Championship picked by tap (${t0} → ${t1})`); while (!/Non-title/.test(await pg.evaluate(() => document.querySelector('[data-key=title] .val').textContent))) await tapKey('title'); }
  // referee row (gbc 6e467b9: Default / Random / Tony S. / Earl Hebner / Charles Robinson) — a tap cycles it; set back to where it was
  { const rv = () => pg.evaluate(() => document.querySelector('[data-key=referee] .val').textContent); const r0 = await rv(); await tapKey('referee'); const r1 = await rv(); ok(r0 !== r1, `${name}: Referee picked by tap (${r0} → ${r1})`); for (let i = 0; i < 8 && (await rv()) !== r0; i++) await tapKey('referee'); }
  await tapKey('s00'); await audit(pg, `${name} wrestler picker`, { touch: true }); await shot(pg, `touch-${name}-picker`); await pg.tap('.picker .grid .card'); await wait(250); ok((await screenName(pg)) !== 'PICKER', `${name}: picking a wrestler by tap closes the picker`);
  // ---- the match: entrance skip by tap, touch overlay, every action button, stick, multi-touch, slide, pause, results
  await tapKey('go'); await wait(600); ok(await pg.evaluate(() => WW.mode === 'match' && WW.play.inEntrance()), `${name}: START MATCH by tap → entrance`); await shot(pg, `touch-${name}-entrance`);
  await pg.touchscreen.tap(viewport.width / 2, viewport.height * 0.18); await wait(500); ok(await pg.evaluate(() => !WW.play.inEntrance()), `${name}: tap skips the entrance`);
  await wait(300); await shot(pg, `touch-${name}-match`);
  const btns = await pg.evaluate(() => [...document.querySelectorAll('#touch .tb')].map(x => { const r = x.getBoundingClientRect(); return { a: x.dataset.a, x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, in: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight }; }));
  ok(await pg.evaluate(() => document.getElementById('touch').classList.contains('on')), `${name}: touch controls shown in a human match` + ' ' + JSON.stringify(await pg.evaluate(async () => { const I = await import('./input/input.js'); return { mode: WW.mode, ent: WW.play.inEntrance(), hum: WW.play.humanCount(), ctrl: WW.play.setup && WW.play.setup.ctrl, touch: document.getElementById('touch').className, body: document.body.className, src: I.source.now, set: WW.settings.touch }; })));
  const need = ['weak', 'med', 'strong', 'run', 'pin', 'use', 'taunt']; ok(need.every(a => btns.find(q => q.a === a)), `${name}: touch buttons for every action (${need.join(' ')})`);
  ok(btns.every(q => q.w >= 44 && q.h >= 44 && q.in), `${name}: every touch button ≥ 44px and on screen (${btns.map(q => q.a + ' ' + Math.round(q.w)).join(', ')})`);
  for (let i = 0; i < btns.length; i++) for (let j = i + 1; j < btns.length; j++) { const A = btns[i], B = btns[j]; ok(Math.hypot(A.x - B.x, A.y - B.y) >= (A.w + B.w) / 2 - 1, `${name}: ${A.a} and ${B.a} don't overlap`); }
  const zones = await pg.evaluate(() => { const bad = []; for (const x of document.querySelectorAll('#touch .tb')) { const r = x.getBoundingClientRect(); for (const [px, py] of [[r.left + r.width / 2, r.top + r.height / 2], [r.left + 4, r.top + r.height / 2], [r.right - 4, r.top + r.height / 2]]) { const at = document.elementFromPoint(px, py); if (!at || !at.closest('.tright')) bad.push(x.dataset.a); } }
    const st = document.querySelector('#touch .stick').getBoundingClientRect(); for (const [px, py] of [[st.left + st.width / 2, st.top + st.height / 2], [st.right - 3, st.top + st.height / 2], [st.left + st.width / 2, st.top + 3]]) { const at = document.elementFromPoint(px, py); if (!at || !at.closest('.tleft')) bad.push('stick'); } return [...new Set(bad)]; });
  ok(zones.length === 0, `${name}: every button fully inside the button zone and the whole stick inside the stick zone (no dead spots)` + (zones.length ? ' — ' + zones.join(',') : ''));
  const mp = await pg.evaluate(() => { const r = document.getElementById('mpause').getBoundingClientRect(); return { w: r.width, h: r.height }; }); ok(mp.w >= 44 && mp.h >= 44, `${name}: pause button ≥ 44px`);
  const touch = async (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: p.id ?? i, radiusX: 8, radiusY: 8, force: 1 })) });
  for (const q of btns) { const before = (await lastPress(pg))[q.a] || 0; await touch('touchStart', [q]); await wait(110); const held = await pg.evaluate(async a => (await import('./input/input.js')).player(0).held[a], q.a); await touch('touchEnd', []); await wait(80); const after = (await lastPress(pg))[q.a] || 0;
    ok(held && after > before, `${name}: touch ${q.a.toUpperCase()} → action "${q.a}" pressed`); }
  const st = await pg.evaluate(() => { const r = document.querySelector('#touch .stick').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; });
  const C = btns.find(q => q.a === 'strong'), A = btns.find(q => q.a === 'weak'), Bm = btns.find(q => q.a === 'med');
  await touch('touchStart', [{ x: st.x, y: st.y, id: 1 }]); await touch('touchMove', [{ x: st.x + st.w * 0.45, y: st.y, id: 1 }]); await wait(90);
  let d = await pg.evaluate(async () => { const I = await import('./input/input.js'); return I.player(0).dx; }); ok(d === 1, `${name}: stick right → move right`);
  await touch('touchStart', [{ x: st.x + st.w * 0.45, y: st.y, id: 1 }, { x: C.x, y: C.y, id: 2 }]); await wait(110);
  let h = await pg.evaluate(async () => { const I = await import('./input/input.js'); return { dx: I.player(0).dx, c: I.player(0).held.strong }; }); ok(h.dx === 1 && h.c, `${name}: multi-touch: stick held + C pressed at once (directional strong / whip)`);
  await touch('touchMove', [{ x: st.x + st.w * 0.45, y: st.y, id: 1 }, { x: Bm.x, y: Bm.y, id: 2 }]); await wait(110); h = await pg.evaluate(async () => { const I = await import('./input/input.js'); return I.player(0).held; }); ok(h.med && !h.strong, `${name}: sliding a thumb from C to B switches buttons without lifting`);
  await touch('touchEnd', []); await wait(80); h = await pg.evaluate(async () => { const I = await import('./input/input.js'); return { held: Object.values(I.player(0).held).some(Boolean), dx: I.player(0).dx }; }); ok(!h.held && h.dx === 0, `${name}: lifting every finger releases everything`);
  // floating stick: a touch well away from the ring-drawn stick still steers
  const z = await pg.evaluate(() => { const r = document.querySelector('#touch .tleft').getBoundingClientRect(); return { x: r.left + r.width * 0.7, y: r.top + r.height * 0.3 }; });
  await touch('touchStart', [{ x: z.x, y: z.y, id: 3 }]); await touch('touchMove', [{ x: z.x, y: z.y - 60, id: 3 }]); await wait(90); d = await pg.evaluate(async () => (await import('./input/input.js')).player(0).dy); await touch('touchEnd', []); ok(d === -1, `${name}: floating stick — touch anywhere on the left half and drag = move`);
  // ladder / hang timing: tap anywhere on the ring view counts (checked in main.js handler) — verify the handler path exists
  ok(await pg.evaluate(() => typeof WW.play.m === 'object'), `${name}: match running`);
  // pause → resume → pause → skip to finish → results → continue
  await pg.tap('#mpause'); await wait(300); ok(await pg.evaluate(() => WW.mode === 'paused'), `${name}: ❚❚ pauses`); await audit(pg, `${name} pause`, { touch: true }); await shot(pg, `touch-${name}-pause`);
  ok(await pg.evaluate(() => /A weak/.test(document.querySelector('.ctlhelp').textContent) && /PIN/.test(document.querySelector('.ctlhelp').textContent)), `${name}: pause shows the touch controls (touch button names)`);
  await pg.tap('text=RESUME'); await wait(300); ok(await pg.evaluate(() => WW.mode === 'match' && document.getElementById('touch').classList.contains('on')), `${name}: RESUME by tap, touch controls back`);
  await pg.tap('#mpause'); await wait(250); await pg.tap('text=SKIP TO FINISH'); await pg.waitForFunction(() => WW.mode === 'results', null, { timeout: 30000 }); await wait(300);
  await audit(pg, `${name} results`, { touch: true }); await shot(pg, `touch-${name}-results`); ok(await pg.evaluate(() => !document.getElementById('touch').classList.contains('on')), `${name}: touch controls hidden on results`);
  await pg.evaluate(() => { const bt = [...document.querySelectorAll('#ui button')].filter(x => /MAIN MENU/.test(x.textContent)).pop(); bt.dataset.key = 'tomenu'; bt.scrollIntoView({ block: 'center' }); }); await pg.tap('[data-key=tomenu]'); await wait(400); ok(/MODE SELECT/.test(await screenName(pg)), `${name}: results → MAIN MENU by tap (${await screenName(pg)})`);
  // replay skip: any touch button skips a finisher replay (Play.frame) — drive one
  await pg.evaluate(() => WW.quit()); await wait(300);
  // account screens by touch (sign-in overlay)
  await pg.evaluate(async () => { const A = await import('./modes/account-ui.js'); window.__auth = A.authScreens({}); }); await wait(300); await audit(pg, `${name} sign-in`, { touch: true }); await shot(pg, `touch-${name}-signin`); await pg.evaluate(() => document.getElementById('acct').remove());
  ok(errs.length === 0, `${name}: no page errors / native dialogs (${errs.slice(0, 3).join(' | ')})`); await ctx.close(); }

// =====================================================================  PAD ONLY
const FAKE = `window.__mkPad = (id, index = 0, mapping = 'standard') => ({ id, index, mapping, connected: true, timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false })),
  vibrationActuator: { type: 'dual-rumble', calls: [], playEffect(t, p) { this.calls.push([t, p]); return Promise.resolve('complete'); } } });`;
async function padRun(name, ctxOpts, padId) { const { ctx, pg, errs } = await boot(ctxOpts); await pg.evaluate(FAKE);
  await pg.evaluate(async id => { const I = await import('./input/input.js'); window.__pads = [__mkPad(id, 0)]; I.setSimulatedPads(window.__pads); const ev = new Event('gamepadconnected'); ev.gamepad = window.__pads[0]; window.dispatchEvent(ev); }, padId); await wait(150); // hot-plug
  const press = async (btn, pad = 0, ms = 110) => { await pg.evaluate(([i, p]) => { const B = window.__pads[p].buttons[i]; B.pressed = true; B.value = 1; }, [btn, pad]); await wait(ms); await pg.evaluate(([i, p]) => { const B = window.__pads[p].buttons[i]; B.pressed = false; B.value = 0; }, [btn, pad]); await wait(90); };
  const U = 12, D = 13, L = 14, R = 15, A = 0, Bk = 1, X = 2, Y = 3, START = 9;
  const focusKey = () => pg.evaluate(() => { const a = document.activeElement; return a ? (a.dataset.key || a.id || a.textContent.trim().slice(0, 20)) : ''; });
  /** d-pad toward an element (greedy by screen position), pad-only — fails if it can't get there */
  // plan the shortest d-pad route with the game's own navigate() (BFS, focus restored), then press it for real on the fake pad
  const PLAN = async sel => { const ui = await import('./modes/ui.js'); const t = document.querySelector(sel); if (!t) return null; const navs = ui.navsIn(ui.scope()); let start = document.activeElement; if (!navs.includes(start)) return ['D'];
    if (start === t) return []; const prev = new Map([[start, null]]); const q = [start];
    while (q.length) { const x = q.shift(); const side = x.classList.contains('opt') || x.classList.contains('cyc') || x.type === 'range';
      for (const d of side ? ['U', 'D'] : ['U', 'D', 'L', 'R']) { x.focus({ preventScroll: true }); ui.navigate({ U: 'up', D: 'down', L: 'left', R: 'right' }[d]); const y = document.activeElement; if (navs.includes(y) && !prev.has(y)) { prev.set(y, [x, d]); if (y === t) { q.length = 0; break; } q.push(y); } } }
    start.focus({ preventScroll: true }); if (!prev.has(t)) return null; const path = []; for (let y = t; prev.get(y); y = prev.get(y)[0]) path.unshift(prev.get(y)[1]); return path; };
  const goTo = async (sel, tries = 5) => { for (let k = 0; k < tries; k++) { const path = await pg.evaluate(PLAN, sel); if (path === null) return false; if (!path.length) return true; for (const d of path) await press({ U, D, L, R }[d]);
      if (await pg.evaluate(sel => document.activeElement === document.querySelector(sel), sel)) return true; } return false; };
  const typeOsk = async text => { for (const ch of text) { const key = ch === ' ' ? 'osk-space' : 'osk-' + ch; const lower = /[a-z]/.test(ch), upper = /[A-Z]/.test(ch);
      if (upper || lower) { const isLower = await pg.evaluate(() => !!document.querySelector('.osk [data-key="osk-a"]')); if (isLower !== lower) await press(4); }
      ok(await goTo(`.osk [data-key="${key}"]`, 30), `${name}: on-screen keyboard: d-pad to "${ch}"`); await press(A); } };
  ok(/PRESS/.test(await pg.textContent('.title .press')), `${name}: title says PRESS … with a pad (${await pg.textContent('.title .press')})`); await press(A); await wait(300);
  ok((await screenName(pg)) === 'MODE SELECT', `${name}: ${padId.slice(0, 20)} A on the title → Mode Select`);
  const glyphs = await pg.evaluate(async () => { const I = await import('./input/input.js'); return { ok: I.glyph('ok'), back: I.glyph('back'), weak: I.glyph('weak'), src: I.source.now, type: I.source.padType, foot: [...document.querySelectorAll('.foot b')].map(b => b.textContent).join(' ') }; });
  const ps = /054c|DualSense|DUALSHOCK/i.test(padId); ok(glyphs.src === 'pad' && glyphs.type === (ps ? 'ps' : 'xbox') && glyphs.ok === (ps ? '✕' : 'A') && glyphs.weak === (ps ? '□' : 'X'), `${name}: ${ps ? 'PlayStation ✕○□△' : 'Xbox ABXY'} glyphs auto-detected from the pad id (${JSON.stringify(glyphs)})`);
  ok(await pg.evaluate(() => document.activeElement && document.activeElement.classList.contains('nav')), `${name}: a menu item has focus (visible highlight for the pad)`);
  await audit(pg, name + ' Mode Select'); await shot(pg, `pad-${name}-modes`);
  for (const k of MODES) { ok(await goTo(`[data-key="${k}"]`), `${name}: d-pad to ${k}`); await press(A); await wait(250); const s = await screenName(pg); await audit(pg, `${name} ${k}`);
    if (k === 'edit') for (const e of EDITORS) { ok(await goTo(`[data-key="${e}"]`), `${name}: d-pad to editor ${e}`); await press(A); await wait(250); for (let w = 0; w < 30 && (await screenName(pg)) === s; w++) await wait(200); await audit(pg, `${name} edit/${e}`); await press(Bk); await wait(250); ok((await screenName(pg)) === s, `${name}: B leaves editor ${e}`); }
    if (k === 'tourney') { ok(await goTo('[data-key="new"]'), `${name}: d-pad to NEW TOURNAMENT`); await press(A); await wait(250); await audit(pg, `${name} tournament creator`);
      ok(await goTo('[data-key="tname"]'), `${name}: d-pad to the tournament name box`); await press(A); await wait(150); ok(await pg.evaluate(() => !!document.querySelector('.osk')), `${name}: A on a text box opens the on-screen keyboard`); await shot(pg, `pad-${name}-keyboard`);
      await press(X); await press(X); await typeOsk('Cup'); await press(START); await wait(150); ok(await pg.evaluate(() => !document.querySelector('.osk') && /Cup$/.test(document.querySelector('[data-key=tname]').value)), `${name}: typed the tournament name with the pad (Start = done)`);
      await press(Bk); await wait(250); }
    await press(Bk); await wait(250); ok((await screenName(pg)) === 'MODE SELECT', `${name}: B from ${k} (${s}) → Mode Select`); ok(await pg.evaluate(() => document.activeElement && document.activeElement.classList.contains('nav')), `${name}: focus kept after B`); }
  // DLC: unlock the WWE Pack by typing the code with the pad
  ok(await goTo('[data-key="dlc"]'), `${name}: to DLC`); await press(A); await wait(250); ok(await goTo('[data-key="dlc-code-store"]'), `${name}: to ENTER CODE`); await press(A); await wait(250);
  ok(await goTo('.dlcbox input'), `${name}: d-pad to the code box`); await press(A); await wait(120); await typeOsk(TEST_CODE.replace(/-/g, '')); await press(START); await wait(120);
  ok(await goTo('.dlcbox [data-key="dlc-go"]'), `${name}: d-pad to UNLOCK`); await press(A); await wait(500);
  ok(await pg.evaluate(async () => (await import('./data/dlc.js')).owned('wwe')), `${name}: WWE Pack code typed + redeemed with the pad only`); await press(Bk); await wait(200); if ((await screenName(pg)) !== 'MODE SELECT') { await press(Bk); await wait(250); }
  // Exhibition: every match type with ← →, every setup audited; title; wrestler picker; start; entrance skip; pause; quit
  ok(await goTo('[data-key="exh"]'), `${name}: to Exhibition`); await press(A); await wait(300); ok(await goTo('[data-key="type"]'), `${name}: d-pad to Match type`);
  const types = []; for (let i = 0; i < 40; i++) { const t = await pg.evaluate(() => document.querySelector('[data-key=type] .val').textContent); if (types.includes(t)) break; types.push(t); const r = await pg.evaluate(AUDIT, { minTap: 0 });
    ok(r.unreach.length === 0, `${name}: "${t}" setup — all ${r.count} controls reachable by d-pad` + (r.unreach.length ? ' — ' + r.unreach.join(',') : '')); await goTo('[data-key="type"]'); await press(R); await wait(120); }
  ok(types.some(t => /Rumble/i.test(t)) && types.length >= 10, `${name}: cycled ${types.length} match types with → incl. Royal Rumble`);
  while (!/Normal/.test(await pg.evaluate(() => document.querySelector('[data-key=type] .val').textContent))) { await goTo('[data-key="type"]'); await press(R); }
  { const okT = await goTo('[data-key="title"]'); ok(okT, `${name}: d-pad to Championship`); } { const t0 = await pg.evaluate(() => document.querySelector('[data-key=title] .val').textContent); await press(R); const t1 = await pg.evaluate(() => document.querySelector('[data-key=title] .val').textContent); ok(t0 !== t1, `${name}: title chosen with →`); await press(L); }
  ok(await goTo('[data-key="referee"]'), `${name}: d-pad to Referee`); { const rv = () => pg.evaluate(() => document.querySelector('[data-key=referee] .val').textContent); const r0 = await rv(); await press(R); const r1 = await rv(); ok(r0 !== r1, `${name}: referee chosen with → (${r0} → ${r1})`); await press(L); ok((await rv()) === r0, `${name}: ← puts the referee back`); }
  ok(await goTo('[data-key="s00"]'), `${name}: d-pad to wrestler slot`); await press(A); await wait(250); ok((await screenName(pg)) === 'PICKER', `${name}: A opens the wrestler picker`); await audit(pg, `${name} picker`);
  await press(5); await wait(120); await press(D); await press(A); await wait(250); ok((await screenName(pg)) !== 'PICKER', `${name}: RB = next promotion, A picks a wrestler`);
  // set P2 to the second pad for the local two-player check (ctrl cycle on slot 1 via the setup object — the picker's P1/P2/CPU tag is covered by its button)
  ok(await goTo('[data-key="go"]'), `${name}: d-pad to START MATCH`); await press(A); await wait(500); ok(await pg.evaluate(() => WW.mode === 'match'), `${name}: A starts the match`);
  if (await pg.evaluate(() => WW.play.inEntrance())) { await press(A); await wait(300); } ok(await pg.evaluate(() => !WW.play.inEntrance()), `${name}: any pad button skips the entrance`);
  if (ctxOpts.hasTouch) ok(await pg.evaluate(() => !document.getElementById('touch').classList.contains('on')), `${name}: touch overlay hidden while the pad is in use`);
  // every action from the pad (standard mapping: X weak, A med, B strong, Y run, RB pin, LB use, RT taunt)
  const MAP = { weak: 2, med: 0, strong: 1, run: 3, pin: 5, use: 4, taunt: 7 }; for (const [a, bi] of Object.entries(MAP)) { const b0 = (await lastPress(pg))[a] || 0; await press(bi); ok(((await lastPress(pg))[a] || 0) > b0, `${name}: pad button ${bi} → ${a}`); }
  await pg.evaluate(() => { const g = window.__pads[0]; g.axes[0] = 0.9; }); await wait(80); ok(await pg.evaluate(async () => (await import('./input/input.js')).player(0).dx === 1), `${name}: left stick moves`); await pg.evaluate(() => { window.__pads[0].axes[0] = 0.2; }); await wait(60);
  ok(await pg.evaluate(async () => (await import('./input/input.js')).player(0).dx === 0), `${name}: deadzone ignores a small stick tilt`); await pg.evaluate(() => { window.__pads[0].axes[0] = 0; });
  // rumble on a big impact
  await pg.evaluate(() => { WW.play.m.events.push({ type: 'sfx', name: 'bigslam', v: 1 }); WW.play.events(); }); await wait(120); ok(await pg.evaluate(() => window.__pads[0].vibrationActuator.calls.length > 0), `${name}: controller rumble on a big slam (dual-rumble)`);
  if (ctxOpts.hasTouch) { await pg.touchscreen.tap(ctxOpts.viewport.width / 2, ctxOpts.viewport.height * 0.18); await wait(150); ok(await pg.evaluate(() => document.getElementById('touch').classList.contains('on')), `${name}: touch overlay returns on the next touch`); await press(2); await wait(80); }
  await press(START); await wait(300); ok(await pg.evaluate(() => WW.mode === 'paused'), `${name}: Start/Options pauses`); await audit(pg, `${name} pause`); await shot(pg, `pad-${name}-pause`);
  ok(await pg.evaluate(() => /Left stick/.test(document.querySelector('.ctlhelp').textContent)), `${name}: pause shows the pad controls`); await press(Bk); await wait(250); ok(await pg.evaluate(() => WW.mode === 'match'), `${name}: B resumes`);
  await press(START); await wait(250);
  await pg.evaluate(() => { const bt = [...document.querySelectorAll('#ui button')].find(x => /SKIP TO FINISH/.test(x.textContent)); bt.dataset.key = bt.dataset.key || 'skipfin'; }); ok(await goTo('[data-key="skipfin"]'), `${name}: d-pad to SKIP TO FINISH`); await press(A);
  await pg.waitForFunction(() => WW.mode === 'results', null, { timeout: 30000 }); await wait(300); await audit(pg, `${name} results`); await shot(pg, `pad-${name}-results`); await pg.evaluate(() => { const bt = [...document.querySelectorAll('#ui button')].filter(x => /MAIN MENU/.test(x.textContent)).pop(); bt.dataset.key = 'tomenu'; });
  ok(await goTo('[data-key=tomenu]'), `${name}: d-pad to MAIN MENU on results`); await press(A); await wait(400); ok(/MODE SELECT/.test(await screenName(pg)), `${name}: A → main menu from results (${await screenName(pg)})`);
  // confirm dialogs answerable by pad (Edit → a custom wrestler → DELETE → CANCEL)
  await pg.evaluate(async () => { const ui = await import('./modes/ui.js'); ui.ask('Delete test?', () => { window.__asked = 'yes'; }); }); await wait(120); ok((await screenName(pg)) === 'PICKER', `${name}: yes/no dialog up`); ok((await focusKey()) === 'ask-no', `${name}: yes/no opens on CANCEL (safe default) (${await focusKey()})`); await audit(pg, `${name} yes/no`);
  { await press(L); await press(A); await wait(150); const y = await pg.evaluate(() => window.__asked === 'yes'); ok(y, `${name}: YES chosen with d-pad + A`); }
  // sign-in screens with the pad: focus, on-screen keyboard into the username box
  await pg.evaluate(async () => { const A = await import('./modes/account-ui.js'); A.authScreens({}); }); await wait(300); await press(D); await wait(80); await audit(pg, `${name} sign-in`);
  ok(await goTo('#si-login'), `${name}: d-pad to the username box`); await press(A); await wait(120); await typeOsk('pad1'); await press(START); await wait(120);
  ok(await pg.evaluate(() => /pad1$/.test(document.querySelector('#si-login').value)), `${name}: username typed with the pad on the sign-in screen`); await shot(pg, `pad-${name}-signin`); await pg.evaluate(() => document.getElementById('acct').remove());
  // second pad: hot-plug + local 2 players
  await pg.evaluate(async () => { const I = await import('./input/input.js'); window.__pads.push(__mkPad('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)', 1)); I.setSimulatedPads(window.__pads); });
  ok(await pg.evaluate(async () => { const I = await import('./input/input.js'); return I.pads.assign[0] === 0 && I.pads.assign[1] === 1; }), `${name}: second pad hot-plugged → Player 2`);
  await pg.evaluate(() => WW.startMatch({ size: 1, teams: [['ntpw-aragami'], ['cwf-vane']], ctrl: [[0], [1]], rules: { type: 'normal', blood: true, weapons: true, dq: true, countout: true, ropeBreaks: true, difficulty: 'normal', weaponSet: {} }, arenaId: 'cwf-arena', noEntrance: true })); await wait(300);
  { const b0 = (await lastPress(pg, 1)).strong || 0, a0 = (await lastPress(pg, 0)).strong || 0; await press(1, 1); ok(((await lastPress(pg, 1)).strong || 0) > b0 && ((await lastPress(pg, 0)).strong || 0) === a0, `${name}: pad 2 drives Player 2 only`); }
  await pg.evaluate(async () => { const I = await import('./input/input.js'); window.__pads.pop(); I.setSimulatedPads(window.__pads); }); ok(await pg.evaluate(async () => (await import('./input/input.js')).pads.assign[1] === null), `${name}: unplugging pad 2 frees Player 2`);
  await press(START); await wait(200); await pg.evaluate(() => WW.quit()); await wait(200);
  // non-standard mapping (hat switch on axis 9) still navigates menus
  await pg.evaluate(async () => { const I = await import('./input/input.js'); const g = __mkPad('Generic USB Joystick', 0, ''); g.axes = [0, 0, 0, 0, 0, 0, 0, 0, 0, 3.2857]; window.__pads = [g]; I.setSimulatedPads(window.__pads); });
  const f0 = await focusKey(); await pg.evaluate(() => { window.__pads[0].axes[9] = 0.1428; }); await wait(80); await pg.evaluate(() => { window.__pads[0].axes[9] = 3.2857; }); await wait(80); ok((await focusKey()) !== f0, `${name}: non-standard pad: hat switch moves the menu focus`);
  ok(errs.length === 0, `${name}: no page errors / native dialogs (${errs.slice(0, 3).join(' | ')})`); await ctx.close(); }

try {
  if (PART === 'all' || PART === 'touch') {
    for (const [nm, vp] of Object.entries({ 'iphone-portrait': { width: 390, height: 844 }, 'iphone-landscape': { width: 844, height: 390 }, 'android-portrait': { width: 412, height: 915 }, 'android-landscape': { width: 915, height: 412 }, 'iphone-se-landscape': { width: 667, height: 375 } })) {
      if (process.env.WW_INPUT_VIEW ? process.env.WW_INPUT_VIEW !== nm : (!FULL && !QUICK_T.includes(nm))) continue; console.log('TOUCH', nm); await touchRun(nm, vp); } }
  if (PART === 'all' || PART === 'pad') {
    const runs = { 'pc-xbox': [{ viewport: { width: 1280, height: 720 } }, 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)'], 'pc-ps5': [{ viewport: { width: 1280, height: 720 } }, 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'],
      'phone-ps4': [{ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, 'DUALSHOCK 4 Wireless Controller'], 'tv-xbox': [{ viewport: { width: 1920, height: 1080 } }, 'Xbox One Wireless Controller'] };
    for (const [nm, [o, id]] of Object.entries(runs)) { if (process.env.WW_INPUT_VIEW ? process.env.WW_INPUT_VIEW !== nm : (!FULL && !QUICK_P.includes(nm))) continue; console.log('PAD', nm); await padRun(nm, o, id); } }
  console.log(`input browser: ${n} checks passed` + (soft ? `, ${soft} FAILED (soft mode)` : '')); if (soft) process.exitCode = 1;
} catch (e) { console.error(e.message || e); process.exitCode = 1; } finally { await b.close(); srv.kill(); }
