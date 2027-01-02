// Passport Pack (PAID DLC, $2.25, LATER RELEASE; owner Chase 2026-12-29; internal id 'passport'): five wrestlers + the AEW ALL IN: London (2026)
// ring. PRE-ORDER (owner 2026-12-30: "any PAID DLC pack can be purchased before its release date; it just unlocks for the buyer on release day"):
// not on sale before the base-game launch (Fri Jan 22, 2027 5:00 PM ET, same moment as One More Run's buy button); from launch it is a pre-order
// ("PRE-ORDER · $2.25 · Unlocks February 14, 2027", Square link BGIMBFGR5BPNO5XW); a valid paid WWPSP code is accepted any time on sale but the pack
// stays LOCKED until release (releaseAt Sun Feb 14, 2027 12:00 AM ET); from then it is playable. The owner's private test code unlocks at once.
import assert from 'assert/strict'; import fs from 'fs';
let n = 0; const t = async (name, f) => { await f(); n++; console.log('  ✓ ' + name); };
let listCalls = 0, LIST = { v: 1, hashes: [] };
globalThis.fetch = async (u, o = {}) => { u = String(u);
  if (u.startsWith('https://raw.githubusercontent.com/')) { listCalls++; return { ok: true, json: async () => LIST }; }
  const f = u.replace(/^\.\//, ''); const ok = fs.existsSync(f); if (o.method === 'HEAD') return { ok, headers: { get: () => ok ? 'image/png' : '' } }; return { ok, json: async () => JSON.parse(fs.readFileSync(f, 'utf8')) }; };
const store = await import('../src/data/store.js'); const { DB, SAVE, DLC } = store; await store.loadAll('src/data/packs/');
const { MOVES, SLOTS } = await import('../src/data/moves.js'); const { THEMES } = await import('../src/audio/audio.js');
const P = JSON.parse(fs.readFileSync('src/data/packs/passport/pack.json', 'utf8')); const CFG = JSON.parse(fs.readFileSync('src/store.json', 'utf8'));
// the launch-timed sales rule (store mode auto + packs.passport sales auto) is still in the code; the shipped store.json is the 2026-12-30 PRE-SALE (both 'live').
const AUTO = Object.assign({}, CFG, { mode: 'auto', packs: Object.assign({}, CFG.packs, { passport: Object.assign({}, CFG.packs.passport, { sales: 'auto' }) }) });
const wIds = P.roster.map(w => w.id), aIds = [P.arena, ...(P.arenas || [])].map(a => a.id); const ids = list => new Set(list.map(x => x.id));
const lockedEverywhere = () => { assert.ok(!wIds.some(id => ids(DB.wrestlers).has(id)), 'a Passport wrestler is usable'); assert.ok(!aIds.some(id => ids(DB.arenas).has(id)), 'the ring is usable');
  assert.deepEqual(DB.locked.filter(w => w.home === 'passport').map(w => w.id).sort(), wIds.slice().sort()); assert.deepEqual(DB.lockedArenas.filter(a => a.promo === 'passport').map(a => a.id), aIds);
  assert.ok(store.promo('passport').locked); assert.ok(!store.companies().some(c => c.id === 'passport')); assert.ok(!DB.logos.some(l => l.promo === 'passport')); };
const availableEverywhere = () => { assert.ok(wIds.every(id => ids(DB.wrestlers).has(id))); assert.ok(aIds.every(id => ids(DB.arenas).has(id))); assert.ok(!DB.locked.some(w => w.home === 'passport')); assert.ok(!DB.lockedArenas.some(a => a.promo === 'passport')); };
console.log('Passport Pack (paid DLC, pre-order) tests');
const T = d => Date.parse(d); const realNow = Date.now; const at = (iso, f) => { Date.now = () => T(iso); try { return f(); } finally { Date.now = realNow; } };
const atA = async (iso, f) => { Date.now = () => T(iso); try { return await f(); } finally { Date.now = realNow; } };
const BEFORE_LAUNCH = '2027-01-22T16:59:00-05:00', LAUNCH = '2027-01-22T17:00:00-05:00', JAN = '2027-01-27T12:00:00-05:00', EVE = '2027-02-13T23:59:00-05:00', REL = '2027-02-14T00:00:00-05:00', LATER = '2027-06-01T12:00:00-04:00';
await t('release date Feb 14, 2027 (owner 2026-12-30): copy reads "Coming February 14, 2027"; the DLC screen has no bare "coming soon" for it', () => {
  assert.equal(DLC.PACKS.passport.releaseLabel, 'February 14, 2027'); assert.equal(DLC.PACKS.passport.release, '2027-02-14');
  const ui = fs.readFileSync('src/modes/dlc-ui.js', 'utf8'); assert.ok(/'Coming ' \+ P2\.releaseLabel/.test(ui)); assert.ok(!/'⏳ Coming soon/.test(ui) && !/'COMING SOON · '/.test(ui)); });

await t('pack: paid DLC named "Passport Pack" from ONE constant, $2.25, 5 wrestlers + the ALL IN: London (2026) ring, no WWE anywhere', () => {
  assert.equal(DLC.PASSPORT_NAME, 'Passport Pack'); assert.equal(DLC.PACKS.passport.name, DLC.PASSPORT_NAME); assert.equal(store.promo('passport').name, DLC.PASSPORT_NAME); assert.equal(DLC.PACKS.passport.price, '$2.25');
  assert.ok(P.dlc && P.paid && !P.free && !DLC.isFree('passport')); assert.equal(P.roster.length, 5); assert.equal(P.arena.name, 'AEW ALL IN: London (2026)');
  assert.deepEqual(P.roster.map(w => w.name), ['Giant Bernard (NJPW)', 'Jeff Hardy (2003)', 'Ultimo Dragon (2004)', 'DDP (TNA 2005)', 'Awesome Kong (TNA 2008)']);
  for (const f of ['src/data/packs/passport/pack.json', 'tools/real-packs/passport.mjs', 'src/data/packs/passport/SOURCES.md']) assert.ok(!/\bWWE\b|\bWWF\b/.test(fs.readFileSync(f, 'utf8')), f);
  for (const w of P.roster) assert.ok(!(w.look.decals || []).length, w.name + ': no logos on gear'); });
await t('ring: logos are the photo cut-outs (files exist), stadium venue, truss stage, glitch skirts, white ropes on black square posts', () => { const a = P.arena;
  for (const k of ['apronLogo', 'apronLogoSide', 'stageLogo', 'towerLogo', 'barricadeLogo']) assert.ok(a[k] && fs.existsSync('src/' + a[k]), k);
  assert.equal(a.venue, 'roofstadium'); assert.equal(a.stageStyle, 'truss'); assert.equal(a.apronFx.kind, 'glitch'); assert.equal(a.postStyle, 'square'); assert.ok(a.ropes.every(c => c === '#eceef0')); assert.equal(a.posts, '#141416'); });
await t('fresh save: LOCKED — 5 wrestlers + the ring kept out of every usable list (kept for the preview); random picks never use them', () => {
  assert.equal(DLC.owned('passport'), false); lockedEverywhere(); assert.ok(store.lockedWrestler('passport-jeff-hardy') && store.lockedArena('passport-all-in-london-2026'));
  for (let k = 0; k < 300; k++) { const w = DB.wrestlers[Math.floor(Math.random() * DB.wrestlers.length)]; assert.ok(!wIds.includes(w.id)); } assert.equal(store.signWrestler('passport-ddp', 'tna'), false); });
await t('store.json: PRE-SALE (owner 2026-12-30) — packs.passport sales "live" (pre-order open now, before launch), the real $2.25 Square link, release_at = PACKS.passport.releaseAt (12:00 AM ET Feb 14, 2027)', () => {
  const c = CFG.packs && CFG.packs.passport; assert.ok(c, 'store.json packs.passport'); assert.equal(c.sales, 'live'); assert.equal(c.opens || '', ''); assert.equal(c.price, '$2.25');
  assert.equal(c.checkout_url, 'https://square.link/u/jcXel9Yq'); assert.equal(c.square_link_id, 'BGIMBFGR5BPNO5XW'); assert.equal(c.square_location, 'L54J763CR93ER');
  assert.equal(DLC.PACKS.passport.releaseAt, '2027-02-14T00:00:00-05:00'); assert.equal(T(c.release_at), T(DLC.PACKS.passport.releaseAt)); assert.equal(c.release_label, DLC.PACKS.passport.releaseLabel);
  assert.equal(CFG.mode, 'live'); assert.equal(T(CFG.launch), T(LAUNCH), 'base-game launch Fri Jan 22, 2027 5:00 PM ET');
  DLC.setStoreConfig(CFG); for (const d of ['Wed 2026-12-30 8:00 PM EST (UTC-05:00)', BEFORE_LAUNCH]) { assert.equal(DLC.packSales('passport', T(d)), 'preorder', 'pre-sale: pre-order open before launch ' + d); assert.equal(DLC.packSales('omr', T(d)), 'live', 'pre-sale: One More Run on sale before launch'); }
  assert.equal(DLC.packSales('passport', T(REL)), 'live'); });
await t('launch-timed rule (store mode auto): NOT on sale before launch ("soon", no checkout opens), PRE-ORDER from Jan 22 5:00 PM ET (same moment as One More Run), "live" from release', () => {
  DLC.setStoreConfig(AUTO);
  for (const d of ['2026-12-30T01:00:00-05:00', BEFORE_LAUNCH]) { assert.equal(DLC.packSales('passport', T(d)), 'soon', d); assert.equal(DLC.packSales('omr', T(d)), 'soon'); assert.equal(DLC.onSale('passport', T(d)), false); }
  for (const d of [LAUNCH, JAN, EVE]) { assert.equal(DLC.packSales('passport', T(d)), 'preorder', d); assert.ok(DLC.onSale('passport', T(d))); assert.equal(DLC.packSales('omr', T(d)), 'live'); }
  for (const d of [REL, LATER]) assert.equal(DLC.packSales('passport', T(d)), 'live', d);
  assert.equal(DLC.packCheckout('passport'), 'https://square.link/u/jcXel9Yq'); assert.equal(DLC.claimFree('passport').ok, false, 'not a free pack'); });
await t('launch-timed rule (mode auto): before launch a (well-formed) Passport code is refused without asking the store; nothing unlocks', async () => {
  DLC.setStoreConfig(AUTO); const before = listCalls; const r = await atA(BEFORE_LAUNCH, () => DLC.redeem('WWPSP-2345-6789-ABCD')); assert.equal(r.ok, false); assert.match(r.message, /coming soon/i); assert.equal(listCalls, before, 'no network check before sales open');
  at(BEFORE_LAUNCH, () => { store.rebuild(); lockedEverywhere(); }); assert.equal(DLC.hasCode('passport'), false); });
await t('pre-order: a valid PAID code is accepted after launch -> "Pre-ordered — unlocks February 14, 2027"; still LOCKED everywhere until release; unlocked from 12:00 AM ET Feb 14', async () => {
  DLC.setStoreConfig(CFG); const CODE = 'WWPSP-2345-6789-ABCD'; const h = await DLC.codeHash(CODE);
  LIST = { v: 1, hashes: [] }; let r = await atA(JAN, () => DLC.redeem(CODE)); assert.equal(r.ok, false, 'unpaid / unknown code refused'); assert.match(r.message, /not found/i); assert.equal(DLC.hasCode('passport'), false);
  LIST = { v: 1, hashes: [h] }; r = await atA(JAN, () => DLC.redeem(CODE.toLowerCase())); assert.ok(r.ok, r.message); assert.equal(r.preorder, true); assert.match(r.message, /^Pre-ordered — Passport Pack unlocks February 14, 2027/);
  assert.equal(SAVE.get('dlc').passport.verified, true); assert.ok(!SAVE.get('dlc').passport.owner);
  at(JAN, () => { assert.equal(DLC.hasCode('passport'), true); assert.equal(DLC.owned('passport'), false); assert.equal(DLC.preordered('passport'), true); store.rebuild(); lockedEverywhere();
    assert.deepEqual(DLC.pendingReleases().map(x => [x.id, x.at]), [['passport', T(REL)]]); for (let k = 0; k < 200; k++) assert.ok(!wIds.includes(DB.wrestlers[Math.floor(Math.random() * DB.wrestlers.length)].id)); assert.equal(store.signWrestler('passport-ddp', 'tna'), false); });
  at(EVE, () => { assert.equal(DLC.owned('passport'), false); store.rebuild(); lockedEverywhere(); });
  at(REL, () => { assert.equal(DLC.owned('passport'), true); assert.equal(DLC.preordered('passport'), false); assert.deepEqual(DLC.pendingReleases(), []); store.rebuild(); availableEverywhere(); });
  at(LATER, () => { store.rebuild(); availableEverywhere(); });
  // refund before release -> recheck revokes the code; it never unlocks on release day
  LIST = { v: 1, hashes: [] }; assert.equal(await DLC.recheck(), true); at(REL, () => { assert.equal(DLC.owned('passport'), false); assert.equal(DLC.preordered('passport'), false); store.rebuild(); lockedEverywhere(); });
  LIST = { v: 1, hashes: [h] }; assert.equal(await DLC.recheck(), true); at(REL, () => assert.ok(DLC.owned('passport')));
  // after release a fresh paid code unlocks at once
  SAVE.forgetDlc('passport'); r = await atA(LATER, () => DLC.redeem(CODE)); assert.ok(r.ok && !r.preorder, r.message); assert.match(r.message, /unlocked/); at(LATER, () => { store.rebuild(); availableEverywhere(); });
  SAVE.forgetDlc('passport'); LIST = { v: 1, hashes: [] }; store.rebuild(); });
await t('generic rule: ANY paid pack with a future releaseAt is a pre-order once on sale, unlocks on release; store mode "off" / no link / sales "off" = not on sale; free packs never', () => {
  const PK = DLC.PACKS.passport, saved = PK.releaseAt; PK.releaseAt = '2027-09-01T00:00:00-04:00';
  DLC.setStoreConfig(Object.assign({}, CFG, { packs: { passport: { sales: 'live', checkout_url: 'https://example.invalid/pay' } } }));
  assert.equal(DLC.packSales('passport', T('2027-08-31T23:00:00-04:00')), 'preorder'); assert.equal(DLC.packSales('passport', T('2027-09-01T00:00:00-04:00')), 'live');
  DLC.setStoreConfig(Object.assign({}, CFG, { packs: { passport: { sales: 'auto', opens: '2027-05-01T12:00:00-04:00', checkout_url: 'https://example.invalid/pay' } } }));
  assert.equal(DLC.packSales('passport', T('2027-04-30T12:00:00-04:00')), 'soon'); assert.equal(DLC.packSales('passport', T('2027-05-01T12:00:00-04:00')), 'preorder');
  PK.releaseAt = saved;
  DLC.setStoreConfig(Object.assign({}, CFG, { packs: { passport: { sales: 'live', checkout_url: '' } } })); assert.equal(DLC.packSales('passport', T(JAN)), 'soon', 'no link = not on sale');
  DLC.setStoreConfig(Object.assign({}, CFG, { packs: { passport: Object.assign({}, CFG.packs.passport, { sales: 'off' }) } })); assert.equal(DLC.packSales('passport', T(JAN)), 'soon');
  DLC.setStoreConfig(Object.assign({}, CFG, { mode: 'off' })); assert.equal(DLC.packSales('passport', T(JAN)), 'soon', 'store off closes every pack');
  DLC.setStoreConfig(CFG); for (const f of ['ctna', 'dlc3']) assert.equal(DLC.packSales(f, T(LATER)), 'off', f + ' is free: never sold');
  // a pack without releaseAt that is on sale is just "live" (no pre-order)
  const omrLike = DLC.PACKS.omr; assert.ok(!omrLike.releaseAt); assert.equal(DLC.released('omr'), true); });
await t('DLC screen / Options / lock tiles copy: "PRE-ORDER · $2.25 · Unlocks February 14, 2027" and "Pre-ordered — unlocks February 14, 2027"; buyer page shows the pre-order too', async () => {
  const ui = await import('../src/modes/dlc-ui.js').catch(() => null); const src = fs.readFileSync('src/modes/dlc-ui.js', 'utf8');
  assert.ok(/'PRE-ORDER · ' \+ P2\.price \+ ' · Unlocks ' \+ P2\.releaseLabel/.test(src)); assert.ok(/'Pre-ordered — unlocks ' \+ P2\.releaseLabel/.test(src));
  if (ui && ui.preorderText) { assert.equal(ui.preorderText(DLC.PACKS.passport), 'PRE-ORDER · $2.25 · Unlocks February 14, 2027'); assert.equal(ui.preorderedText(DLC.PACKS.passport), 'Pre-ordered — unlocks February 14, 2027'); }
  const pg = fs.readFileSync('src/purchase/index.html', 'utf8'); assert.ok(pg.includes('PRE-ORDER · $2.25 · Unlocks February 14, 2027')); assert.ok(pg.includes('Pre-ordered — unlocks')); assert.ok(/WWPSP/.test(pg));
  assert.ok(/2027-02-14T00:00:00-05:00/.test(pg), 'buyer page release time = releaseAt'); });
await t('owner test unlock (like One More Run: an owner hash checked offline) unlocks everything; removing it locks again; it persists across slots', async () => {
  const TEST = 'WWPSP-TEST-2345-6789'; const h = await DLC.codeHash(TEST); DLC.PACKS.passport.ownerHashes.push(h);
  const r = await DLC.redeem(TEST.toLowerCase()); assert.ok(r.ok, r.message); store.rebuild(); assert.ok(DLC.owned('passport')); assert.equal(SAVE.get('dlc').passport.owner, true); availableEverywhere();
  assert.ok(store.wrestler('passport-awesome-kong').look.body === 'f'); const s2 = SAVE.createSlot('P2'); SAVE.switchSlot(s2); store.rebuild(); assert.ok(DLC.owned('passport'), 'carried into a new slot');
  assert.equal(await DLC.recheck(), false); store.rebuild(); assert.ok(DLC.owned('passport'), 'owner codes are never re-checked online');
  SAVE.forgetDlc('passport'); store.rebuild(); lockedEverywhere(); DLC.PACKS.passport.ownerHashes.pop(); });
await t('wrestlers: billed size, real finishers of the era in their movesets (valid moves/slots), named in matches, original themes, entrances', () => { const S = Object.fromEntries(SLOTS.map(x => [x[0], x[2]])); const by = n => P.roster.find(w => w.name.startsWith(n));
  for (const w of P.roster) { for (const [k, mv] of Object.entries(w.moves)) { assert.ok(MOVES[mv], w.name + ' ' + mv); assert.ok(S[k] && S[k].includes(MOVES[mv].cat), w.name + ' ' + k + ' ' + mv); }
    assert.ok(w.heightCm > 160 && w.weightKg > 70, w.name); assert.ok(THEMES.includes(w.music), w.music); assert.ok(w.entrance && w.entrance.beats.length, w.name); for (const f of w.finMoves || []) assert.ok(Object.values(w.moves).includes(f)); }
  const names = w => Object.values(w.moveNames); const gb = by('Giant Bernard'), jh = by('Jeff Hardy'), ud = by('Ultimo Dragon'), dd = by('DDP'), ak = by('Awesome Kong');
  assert.deepEqual([gb.heightCm, gb.weightKg], [198, 150]); assert.ok(['Bernard Driver', 'Baldo Bomb'].every(x => names(gb).includes(x))); assert.equal(gb.moveNames[gb.moves.fin], 'Bernard Driver');
  assert.ok(['Swanton Bomb', 'Twist of Fate', 'Whisper in the Wind'].every(x => names(jh).includes(x))); assert.equal(jh.moveNames[jh.moves.topDown], 'Swanton Bomb'); assert.equal(jh.look.bottom.c1, '#e6e8da', 'white pants look');
  assert.ok(['Asai Moonsault', 'Dragon Sleeper', 'Asai DDT'].every(x => names(ud).includes(x))); assert.equal(ud.look.face.style, 'luchamask'); assert.equal(ud.look.robe.style, 'mantle');
  assert.equal(dd.moveNames[dd.moves.fin], 'Diamond Cutter'); assert.ok(['Implant Buster', 'Awesome Bomb'].every(x => names(ak).includes(x))); assert.equal(ak.gender, 'f'); });
console.log(`passport tests: ${n} checks PASS`);
