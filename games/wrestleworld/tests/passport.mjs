// Passport Pack (PAID DLC, $2.25, LATER RELEASE; owner Chase 2026-12-29; internal id 'passport'): five wrestlers + the AEW ALL IN: London (2026)
// ring. Nothing in the pack is usable until the save owns it, and SALES ARE OFF: the DLC screen shows "Coming soon" (price, no buy button), no
// payment link exists, and no code can be bought/redeemed except the owner's private test code (offline hash). Turning sales on later means
// changing src/store.json packs.passport — this test must then be updated in the same change.
import assert from 'assert/strict'; import fs from 'fs';
let n = 0; const t = async (name, f) => { await f(); n++; console.log('  ✓ ' + name); };
let listCalls = 0;
globalThis.fetch = async (u, o = {}) => { u = String(u);
  if (u.startsWith('https://raw.githubusercontent.com/')) { listCalls++; return { ok: true, json: async () => ({ v: 1, hashes: [] }) }; }
  const f = u.replace(/^\.\//, ''); const ok = fs.existsSync(f); if (o.method === 'HEAD') return { ok, headers: { get: () => ok ? 'image/png' : '' } }; return { ok, json: async () => JSON.parse(fs.readFileSync(f, 'utf8')) }; };
const store = await import('../src/data/store.js'); const { DB, SAVE, DLC } = store; await store.loadAll('src/data/packs/');
const { MOVES, SLOTS } = await import('../src/data/moves.js'); const { THEMES } = await import('../src/audio/audio.js');
const P = JSON.parse(fs.readFileSync('src/data/packs/passport/pack.json', 'utf8')); const CFG = JSON.parse(fs.readFileSync('src/store.json', 'utf8'));
const wIds = P.roster.map(w => w.id), aIds = [P.arena, ...(P.arenas || [])].map(a => a.id); const ids = list => new Set(list.map(x => x.id));
const lockedEverywhere = () => { assert.ok(!wIds.some(id => ids(DB.wrestlers).has(id)), 'a Passport wrestler is usable'); assert.ok(!aIds.some(id => ids(DB.arenas).has(id)), 'the ring is usable');
  assert.deepEqual(DB.locked.filter(w => w.home === 'passport').map(w => w.id).sort(), wIds.slice().sort()); assert.deepEqual(DB.lockedArenas.filter(a => a.promo === 'passport').map(a => a.id), aIds);
  assert.ok(store.promo('passport').locked); assert.ok(!store.companies().some(c => c.id === 'passport')); assert.ok(!DB.logos.some(l => l.promo === 'passport')); };
const availableEverywhere = () => { assert.ok(wIds.every(id => ids(DB.wrestlers).has(id))); assert.ok(aIds.every(id => ids(DB.arenas).has(id))); assert.ok(!DB.locked.some(w => w.home === 'passport')); assert.ok(!DB.lockedArenas.some(a => a.promo === 'passport')); };
console.log('Passport Pack (paid DLC, coming soon) tests');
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
await t('SALES ARE OFF: store.json passport sales "off", no checkout link anywhere, state stays "soon" on any date; the free unlock refuses it', () => {
  const c = CFG.packs && CFG.packs.passport; assert.ok(c, 'store.json packs.passport'); assert.equal(c.sales, 'off'); assert.equal(c.checkout_url, ''); assert.equal(c.price, '$2.25');
  DLC.setStoreConfig(CFG); for (const d of ['2026-12-29T12:00:00Z', '2027-01-04T22:00:00Z', '2030-01-01T00:00:00Z']) assert.equal(DLC.packSales('passport', Date.parse(d)), 'soon', d);
  assert.equal(DLC.packCheckout('passport'), ''); assert.ok(!/square\.link/.test(JSON.stringify(c)) && !/square\.link/.test(fs.readFileSync('tools/real-packs/passport.mjs', 'utf8')));
  assert.equal(DLC.claimFree('passport').ok, false); assert.equal(DLC.owned('passport'), false); });
await t('while sales are off a (well-formed) Passport code is refused without asking the store; nothing unlocks', async () => {
  const before = listCalls; const r = await DLC.redeem('WWPSP-2345-6789-ABCD'); assert.equal(r.ok, false); assert.match(r.message, /coming soon/i); assert.equal(listCalls, before, 'no network check while sales are off');
  store.rebuild(); lockedEverywhere(); });
await t('the sales switch is a config hook: sales "live" + a link (test config only) opens it, "auto" opens at its release date; back to off = "soon"', () => {
  DLC.setStoreConfig(Object.assign({}, CFG, { packs: { passport: { sales: 'live', checkout_url: 'https://example.invalid/pay' } } })); assert.equal(DLC.packSales('passport'), 'live');
  DLC.setStoreConfig(Object.assign({}, CFG, { packs: { passport: { sales: 'live', checkout_url: '' } } })); assert.equal(DLC.packSales('passport'), 'soon', 'no link = not on sale');
  DLC.setStoreConfig(Object.assign({}, CFG, { packs: { passport: { sales: 'auto', checkout_url: 'https://example.invalid/pay', release: '2027-03-01T17:00:00Z' } } }));
  assert.equal(DLC.packSales('passport', Date.parse('2027-02-28T00:00:00Z')), 'soon'); assert.equal(DLC.packSales('passport', Date.parse('2027-03-02T00:00:00Z')), 'live');
  DLC.setStoreConfig(CFG); assert.equal(DLC.packSales('passport'), 'soon'); assert.equal(DLC.packSales('omr', Date.parse('2027-01-05T00:00:00Z')), 'live', 'One More Run keeps its own switch'); });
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
