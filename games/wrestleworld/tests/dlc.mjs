// Paid DLC (owner, Chase 2026-12-29 5:27 AM ET): base game free; One More Run (17 legends) $2.25. Locked until the save holds an
// accepted code: locked legends are never in DB.wrestlers (pickers, random fill, CPU vs CPU, battle royal, tournaments, signings,
// managers, teams); code validation (shape, owner hashes offline, the paid-only online list, refunds re-lock); the code survives
// export/import and new slots; store switch off/auto/live. Browser side: tests/dlc-browser.mjs.
import assert from 'assert/strict'; import fs from 'fs';
let n = 0; const t = async (name, f) => { await f(); n++; console.log('  ✓ ' + name); };
// browser fetch → local files for packs; the online code list is served from `LIST` (null = network error)
let LIST = { v: 1, hashes: [] }; let listCalls = 0;
globalThis.fetch = async (u, o = {}) => { u = String(u);
  if (u.startsWith('https://raw.githubusercontent.com/')) { listCalls++; if (!LIST) throw new Error('offline'); return { ok: true, json: async () => JSON.parse(JSON.stringify(LIST)) }; }
  const f = u.replace(/^\.\//, ''); const ok = fs.existsSync(f); if (o.method === 'HEAD') return { ok, headers: { get: () => ok ? 'image/png' : '' } }; return { ok, json: async () => JSON.parse(fs.readFileSync(f, 'utf8')) }; };
const store = await import('../src/data/store.js'); const { DB, SAVE, DLC } = store; await store.loadAll('src/data/packs/');
const TZ = await import('../src/data/tournament.js');
const omrIds = JSON.parse(fs.readFileSync('src/data/packs/omr/pack.json', 'utf8')).roster.map(w => w.id);
const TEST_CODE = 'WWOMR-TEST-2345-6789'; // same code as the cable repo's selftest vector (hash d3b9dd1734e903ccc289dd90)
const usable = () => new Set(DB.wrestlers.map(w => w.id));
console.log('DLC (One More Run) tests');

await t('fresh save: One More Run is locked — all 17 legends in DB.locked, none in DB.wrestlers; other packs untouched', () => {
  assert.equal(DLC.owned('omr'), false); assert.equal(omrIds.length, 17); assert.equal(DB.locked.filter(w => w.home === 'omr').length, 17); assert.deepEqual(DB.locked.filter(w => w.home === 'omr').map(w => w.id).sort(), omrIds.slice().sort());
  assert.ok(DB.locked.filter(w => w.home === 'omr').every(w => w.locked && w.promo === 'omr')); assert.ok(!omrIds.some(id => usable().has(id))); assert.ok(DB.wrestlers.filter(w => w.promo === 'tna').length > 10);
  assert.ok(store.promo('omr').locked && store.promo('omr').dlc); assert.equal(store.wrestler('omr-bret-hart'), undefined); assert.ok(store.lockedWrestler('omr-bret-hart')); });
await t('locked legends cannot be signed, managed or used as teams; a custom copy saved over a legend id stays locked', () => {
  assert.equal(store.signWrestler('omr-goldberg', 'tna'), false); assert.ok(!('omr-goldberg' in store.signings()));
  assert.ok(!DB.wrestlers.some(w => w.manager && omrIds.includes(w.id))); assert.ok(!DB.teams.some(tm => tm.members.some(id => omrIds.includes(id))));
  SAVE.set('wrestlers', [{ id: 'omr-sabu', name: 'Sabu copy' }]); store.rebuild(); assert.ok(!usable().has('omr-sabu')); assert.ok(store.lockedWrestler('omr-sabu')); SAVE.set('wrestlers', []); store.rebuild(); });
await t('random pools never hold a locked legend: tournament quick-sims, battle royal heats and seeding only ever see DB.wrestlers', () => {
  // the UI's random fills (RANDOM MATCH, RANDOMIZE WRESTLERS, FILL RANDOM, default/fix setup, attract mode) all draw from DB.wrestlers — checked in the browser test; here: the pool itself
  for (let k = 0; k < 200; k++) { const w = DB.wrestlers[Math.floor(Math.random() * DB.wrestlers.length)]; assert.ok(!omrIds.includes(w.id)); }
  const T = TZ.newTournament({ name: 'DLC check', arenaId: DB.arenas[0].id }); T.format = 'royal'; T.entrants = DB.wrestlers.slice(0, 12).map((w, i) => ({ key: 'e' + i, members: [w.id], name: '' })); TZ.fitRounds(T);
  TZ.startTournament(T, { rating: () => 50, date: '2027-01-05' }); let m, s = 0; while ((m = TZ.nextMatch(T)) && s++ < 50) { if (m.ents) { const r = TZ.quickSimRoyal(T, m, () => 50); TZ.reportRoyal(T, m.id, r.winner, { order: r.order, method: r.method, mode: 'sim', date: '2027-01-05' }); } else { const r = TZ.quickSim(T, m, () => 50); TZ.reportResult(T, m.id, r.side, { method: r.method, mode: 'sim', date: '2027-01-05' }); } }
  assert.ok(!T.entrants.flatMap(e => e.members).some(id => omrIds.includes(id))); });
await t('store switch: off = no buy button; auto = launch date until Fri Jan 22 2027 5:00 PM ET (22:00Z) then live; live = buy now; no link = off', () => {
  const cfg = JSON.parse(fs.readFileSync('src/store.json', 'utf8')); assert.equal(cfg.price, '$2.25'); assert.equal(cfg.launch, '2027-01-22T22:00:00Z'); assert.match(cfg.checkout_url, /^https:\/\/square\.link\/u\//); assert.ok(['off', 'auto', 'live'].includes(cfg.mode));
  DLC.setStoreConfig(Object.assign({}, cfg, { mode: 'off' })); assert.equal(DLC.storeState(), 'off');
  DLC.setStoreConfig(Object.assign({}, cfg, { mode: 'auto' })); assert.equal(DLC.storeState(Date.parse('2027-01-22T21:59:59Z')), 'soon'); assert.equal(DLC.storeState(Date.parse('2027-01-22T22:00:00Z')), 'live');
  DLC.setStoreConfig(Object.assign({}, cfg, { mode: 'live' })); assert.equal(DLC.storeState(Date.parse('2026-12-30T00:00:00Z')), 'live');
  DLC.setStoreConfig(Object.assign({}, cfg, { mode: 'live', checkout_url: '' })); assert.equal(DLC.storeState(), 'off'); DLC.setStoreConfig(cfg); });
await t('code shape + hashing: WWOMR + 12 letters from the 32-letter alphabet; case, spaces and dashes ignored; hash matches the cable sync (known answer)', async () => {
  assert.ok(DLC.shapeOK(TEST_CODE)); assert.ok(DLC.shapeOK(' wwomr test 2345 6789 ')); assert.ok(!DLC.shapeOK('WWOMR-TEST-2345-678')); assert.ok(!DLC.shapeOK('WWOMR-TEST-2345-6780')); assert.ok(!DLC.shapeOK('WWOMR-OOOO-IIII-1111')); assert.ok(!DLC.shapeOK('OATH-TEST-2345-6789'));
  assert.equal(DLC.prettyCode('wwomrtest23456789'), TEST_CODE); assert.equal(await DLC.codeHash(TEST_CODE), 'd3b9dd1734e903ccc289dd90'); assert.equal(await DLC.codeHash('wwomr test-2345 6789'), 'd3b9dd1734e903ccc289dd90'); });
await t('bad codes are refused with a clear message and unlock nothing (wrong shape, not in the paid list, store unreachable)', async () => {
  let r = await DLC.redeem('HELLO'); assert.equal(r.ok, false); assert.match(r.message, /WWOMR-XXXX/);
  LIST = { v: 1, hashes: ['000000000000000000000000'] }; r = await DLC.redeem(TEST_CODE); assert.equal(r.ok, false); assert.match(r.message, /not found/i);
  LIST = null; r = await DLC.redeem(TEST_CODE); assert.equal(r.ok, false); assert.match(r.message, /reach the store/i);
  store.rebuild(); assert.equal(DLC.owned('omr'), false); assert.equal(DB.locked.filter(w => w.home === 'omr').length, 17); });
await t('a paid code (hash in the online list) unlocks everything: 17 legends usable, teams + manager back, signable', async () => {
  LIST = { v: 1, hashes: ['000000000000000000000000', 'd3b9dd1734e903ccc289dd90'] }; const r = await DLC.redeem('wwomr-test-2345-6789'); assert.ok(r.ok, r.message); store.rebuild();
  assert.ok(DLC.owned('omr')); assert.equal(DLC.ownedCode('omr'), TEST_CODE); assert.equal(SAVE.get('dlc').omr.verified, true); assert.equal(DB.locked.filter(w => w.home === 'omr').length, 0); assert.ok(omrIds.every(id => usable().has(id)));
  assert.ok(DB.teams.some(tm => tm.name === 'Beer Money')); assert.ok(DB.wrestlers.some(w => w.manager)); assert.ok(store.signWrestler('omr-goldberg', 'nwa')); store.signWrestler('omr-goldberg', null); });
await t('the code is in the save: survives export → fresh slot → import, carried into new slots, kept when an older save without it is imported', async () => {
  const doc = SAVE.exportSave(); assert.equal(doc.data.dlc.omr.code, TEST_CODE);
  const s2 = SAVE.createSlot('New slot'); SAVE.switchSlot(s2); store.rebuild(); assert.ok(DLC.owned('omr'), 'carried into a new slot');
  SAVE.forgetDlc('omr'); store.rebuild(); assert.ok(!DLC.owned('omr') && DB.locked.filter(w => w.home === 'omr').length === 17, 'Remove code locks again (every slot)');
  SAVE.importSave(doc, 'replace'); store.rebuild(); assert.ok(DLC.owned('omr'), 'import restores the code'); assert.equal(DB.locked.filter(w => w.home === 'omr').length, 0);
  const old = JSON.parse(JSON.stringify(doc)); delete old.data.dlc; old.version = 2; SAVE.importSave(old, 'replace'); store.rebuild(); assert.ok(DLC.owned('omr'), 'older save without dlc keeps the unlock');
  SAVE.importSave(old, 'merge'); assert.ok(DLC.owned('omr')); assert.equal(SAVE.current().version, SAVE.SAVE_VERSION); });
await t('refund: re-check drops a code whose hash left the paid list (locked again); back in the list = unlocked; offline changes nothing', async () => {
  LIST = { v: 1, hashes: [] }; assert.equal(await DLC.recheck(), true); store.rebuild(); assert.ok(!DLC.owned('omr')); assert.equal(DB.locked.filter(w => w.home === 'omr').length, 17);
  LIST = null; assert.equal(await DLC.recheck(), false); assert.ok(!DLC.owned('omr'));
  LIST = { v: 1, hashes: ['d3b9dd1734e903ccc289dd90'] }; assert.equal(await DLC.recheck(), true); store.rebuild(); assert.ok(DLC.owned('omr')); SAVE.forgetDlc('omr'); store.rebuild(); });
await t('owner code: an owner hash unlocks offline (no network), is never re-checked, and the real owner code is not in the repo', async () => {
  assert.ok(DLC.PACKS.omr.ownerHashes.length >= 1); const src = fs.readFileSync('src/data/dlc.js', 'utf8'); assert.ok(!/WWOMR-[2-9A-Z]{4}-[2-9A-Z]{4}-[2-9A-Z]{4}/.test(src.replace(/WWOMR-XXXX-XXXX-XXXX/g, '')), 'no literal code in dlc.js');
  DLC.PACKS.omr.ownerHashes.push('d3b9dd1734e903ccc289dd90'); LIST = null; const before = listCalls; const r = await DLC.redeem(TEST_CODE); assert.ok(r.ok, r.message); assert.equal(listCalls, before, 'no network for owner codes');
  store.rebuild(); assert.ok(DLC.owned('omr') && SAVE.get('dlc').omr.owner); LIST = { v: 1, hashes: [] }; assert.equal(await DLC.recheck(), false); assert.ok(DLC.owned('omr'), 'owner code not revoked');
  DLC.PACKS.omr.ownerHashes.pop(); SAVE.forgetDlc('omr'); store.rebuild(); assert.equal(DB.locked.filter(w => w.home === 'omr').length, 17); });
await t('nothing in the game asks for payment for the base game; "free to play" wording present; only the DLC carries a price', () => {
  const files = []; (function walk(d) { for (const f of fs.readdirSync(d)) { const p = d + '/' + f; if (fs.statSync(p).isDirectory()) { if (!/packs$/.test(p)) walk(p); } else if (/\.(js|html|json|webmanifest)$/.test(f)) files.push(p); } })('src');
  const priced = files.filter(f => /\$\d+\.\d\d/.test(fs.readFileSync(f, 'utf8'))).map(f => f.replace('src/', '')).sort(); assert.deepEqual(priced, ['data/dlc.js', 'data/store.js', 'modes/dlc-ui.js', 'purchase/index.html', 'store.json'].sort(), 'prices only in DLC code: ' + priced);
  for (const f of priced) for (const m of fs.readFileSync('src/' + f, 'utf8').match(/\$\d+\.\d\d/g)) assert.equal(m, '$2.25', f + ' carries ' + m);
  assert.match(fs.readFileSync('src/modes/menus.js', 'utf8'), /FREE TO PLAY/); assert.match(fs.readFileSync('src/index.html', 'utf8'), /Free to play/); });
console.log(`dlc tests: ${n} checks PASS`);
