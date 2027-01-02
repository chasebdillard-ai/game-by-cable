// Honor the Legacy Pack (FREE DLC, LATER RELEASE; owner Chase 2026-12-30; internal id 'dlc3', display name = DLC3_NAME in src/data/dlc.js):
// six wrestlers, three photo belts and the OVW Davis Arena (2026) ring. Nothing in the pack is usable until the save owns it. It is free like the
// Total Nonstop Pack (claimed with GET IT FREE, no code, no payment) but only from its release date, Fri April 2, 2027 — before that the game shows
// "Coming April 2, 2027" and the claim is refused. Never a price, a checkout or a Square link. The owner's private test code (offline hash) unlocks it now.
import assert from 'assert/strict'; import fs from 'fs'; import path from 'path';
let n = 0; const t = async (name, f) => { await f(); n++; console.log('  ✓ ' + name); };
let listCalls = 0;
globalThis.fetch = async (u, o = {}) => { u = String(u);
  if (u.startsWith('https://raw.githubusercontent.com/')) { listCalls++; return { ok: true, json: async () => ({ v: 1, hashes: [] }) }; }
  const f = u.replace(/^\.\//, ''); const ok = fs.existsSync(f); if (o.method === 'HEAD') return { ok, headers: { get: () => ok ? 'image/png' : '' } }; return { ok, json: async () => JSON.parse(fs.readFileSync(f, 'utf8')) }; };
const store = await import('../src/data/store.js'); const { DB, SAVE, DLC } = store; await store.loadAll('src/data/packs/');
const { MOVES, SLOTS } = await import('../src/data/moves.js'); const { THEMES } = await import('../src/audio/audio.js');
const CC = await import('../src/net/community-core.js'); const GUARD = (await import('../online/community-guard.js')).default; const { normWrestler } = await import('../src/data/data.js');
const P = JSON.parse(fs.readFileSync('src/data/packs/dlc3/pack.json', 'utf8')); const CFG = JSON.parse(fs.readFileSync('src/store.json', 'utf8'));
const wIds = P.roster.map(w => w.id), aIds = [P.arena, ...(P.arenas || [])].map(a => a.id), tIds = P.belts.map(b => b.id); const ids = list => new Set(list.map(x => x.id));
const BEFORE = Date.parse('Thu 2027-04-01 11:59 PM EDT (UTC-04:00)'), AFTER = Date.parse('Fri 2027-04-02 12:00 AM EDT (UTC-04:00)');
const lockedEverywhere = () => { assert.ok(!wIds.some(id => ids(DB.wrestlers).has(id)), 'a dlc3 wrestler is usable'); assert.ok(!aIds.some(id => ids(DB.arenas).has(id)), 'the ring is usable'); assert.ok(!tIds.some(id => ids(DB.titles).has(id)), 'a dlc3 belt is usable');
  assert.deepEqual(DB.locked.filter(w => w.home === 'dlc3').map(w => w.id).sort(), wIds.slice().sort()); assert.deepEqual(DB.lockedArenas.filter(a => a.promo === 'dlc3').map(a => a.id), aIds);
  assert.deepEqual(DB.lockedTitles.filter(x => x.promo === 'dlc3').map(x => x.id).sort(), tIds.slice().sort()); assert.ok(store.promo('dlc3').locked); assert.ok(!store.companies().some(c => c.id === 'dlc3')); };
const availableEverywhere = () => { assert.ok(wIds.every(id => ids(DB.wrestlers).has(id))); assert.ok(aIds.every(id => ids(DB.arenas).has(id))); assert.ok(tIds.every(id => ids(DB.titles).has(id)));
  assert.ok(!DB.locked.some(w => w.home === 'dlc3')); assert.ok(!DB.lockedArenas.some(a => a.promo === 'dlc3')); assert.ok(!DB.lockedTitles.some(x => x.promo === 'dlc3')); };
const walk = (d, out = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, out); else out.push(p); } return out; };
console.log('Honor the Legacy Pack (free DLC, coming April 2, 2027) tests');

await t('name: "Honor the Legacy Pack" from ONE constant (DLC3_NAME) — DLC data, promo name and the UI all read it; free; 6 wrestlers, 3 belts, the OVW Davis Arena (2026) ring', () => {
  assert.equal(DLC.DLC3_NAME, 'Honor the Legacy Pack'); assert.equal(DLC.PACKS.dlc3.name, DLC.DLC3_NAME); assert.equal(store.promo('dlc3').name, DLC.DLC3_NAME); assert.ok(DLC.PACKS.dlc3.button.startsWith(DLC.DLC3_NAME));
  const ui = fs.readFileSync('src/modes/dlc-ui.js', 'utf8'); assert.ok(!/Honor the Legacy/.test(ui.split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n').replace(/\/\*[\s\S]*?\*\//g, '')), 'the UI never hard-codes the name (outside comments)'); assert.ok(/DLC\.PACKS\.dlc3/.test(ui) && /legacySection\(\)/.test(ui));
  assert.ok(P.dlc && P.free && !P.paid && DLC.isFree('dlc3')); assert.equal(P.roster.length, 6); assert.equal(P.belts.length, 3); assert.equal(P.arena.name, 'OVW Davis Arena (2026)');
  assert.deepEqual(P.roster.map(w => w.name), ['Sting (AEW 2026)', 'Eddie Guerrero (2005)', 'Jay Briscoe (ROH 2014)', 'Kevin Steen (ROH 2014)', 'The Prototype (OVW 2001)', 'Kal Herro (OVW 2026)']);
  assert.deepEqual(P.belts.map(b => b.name), ['ROH World Championship (2012)', 'OVW Heavyweight Championship (Modern)', 'OVW Heavyweight Championship (Classic)']); });

await t('release date April 2, 2027: release/releaseLabel set, released() flips at 12:00 AM ET Apr 2, the DLC screen + lock tiles read "Coming " + releaseLabel', () => {
  assert.equal(DLC.PACKS.dlc3.release, '2027-04-02'); assert.equal(DLC.PACKS.dlc3.releaseLabel, 'April 2, 2027'); assert.equal(DLC.released('dlc3', BEFORE), false); assert.equal(DLC.released('dlc3', AFTER), true);
  assert.equal(DLC.released('dlc3'), Date.now() >= AFTER); assert.equal(DLC.released('ctna'), true, 'packs without a release time are out');
  const ui = fs.readFileSync('src/modes/dlc-ui.js', 'utf8'); assert.ok(/const soonText = P2 => P2\.releaseLabel \? 'Coming ' \+ P2\.releaseLabel/.test(ui)); assert.ok(/if \(!DLC\.released\(pack\)\) return btn\(/.test(ui), 'GET IT FREE turns into a disabled coming button before release');
  assert.ok(/fsoon = free && !DLC\.released\(pk\)/.test(ui), 'picker lock tiles know the free pack is not out yet'); });

await t('FREE, sales off for good: price config null (nothing shown), store.json dlc3 sales "off" + no checkout, packSales "off" on any date, no Square link anywhere', () => {
  assert.equal(DLC.DLC3_PRICE, null); assert.equal(DLC.PACKS.dlc3.price, null); const c = CFG.packs && CFG.packs.dlc3; assert.ok(c, 'store.json packs.dlc3'); assert.equal(c.sales, 'off'); assert.equal(c.checkout_url, ''); assert.equal(c.price, 'free');
  DLC.setStoreConfig(CFG); for (const d of [BEFORE, AFTER, Date.parse('Mon 2029-12-31 7:00 PM EST (UTC-05:00)')]) assert.equal(DLC.packSales('dlc3', d), 'off');
  DLC.setStoreConfig(Object.assign({}, CFG, { packs: Object.assign({}, CFG.packs, { dlc3: { sales: 'live', checkout_url: 'https://example.invalid/pay' } }) })); assert.equal(DLC.packSales('dlc3'), 'off', 'a free pack can never be put on sale'); DLC.setStoreConfig(CFG);
  assert.equal(DLC.packCheckout('dlc3'), ''); for (const f of ['tools/real-packs/dlc3.mjs', 'src/data/packs/dlc3/pack.json', 'src/data/dlc.js', 'src/modes/dlc-ui.js']) assert.ok(!/square\.link/.test(fs.readFileSync(f, 'utf8').replace(/https:\/\/square\.link\/u\/…/g, '')), f);
  assert.ok(!/square\.link/.test(JSON.stringify(c))); });

await t('fresh save: LOCKED — 6 wrestlers, 3 belts and the ring kept out of every usable list (kept for the preview); random picks never use them; no signing', () => {
  assert.equal(DLC.owned('dlc3'), false); lockedEverywhere(); assert.ok(store.lockedWrestler('dlc3-sting') && store.lockedArena('dlc3-ovw-davis-arena-2026') && store.lockedTitle('dlc3-roh-world-2012'));
  for (let k = 0; k < 300; k++) { const w = DB.wrestlers[Math.floor(Math.random() * DB.wrestlers.length)]; assert.ok(!wIds.includes(w.id)); } assert.equal(store.signWrestler('dlc3-eddie-guerrero', 'tna'), false); });

await t('before April 2, 2027 GET IT FREE is refused ("coming April 2, 2027"); from release it unlocks everything (free, saved like ctna) and forgetting locks it again', () => {
  const r0 = DLC.claimFree('dlc3', BEFORE); assert.equal(r0.ok, false); assert.match(r0.message, /April 2, 2027/); store.rebuild(); assert.equal(DLC.owned('dlc3'), false); lockedEverywhere();
  if (Date.now() < AFTER) { assert.equal(DLC.claimFree('dlc3').ok, false, 'today is before the release'); store.rebuild(); lockedEverywhere(); }
  const r1 = DLC.claimFree('dlc3', AFTER); assert.ok(r1.ok, r1.message); store.rebuild(); assert.ok(DLC.owned('dlc3')); assert.deepEqual(Object.assign({}, SAVE.get('dlc').dlc3, { at: 'x' }), { code: 'FREE', free: true, at: 'x' }); availableEverywhere();
  assert.ok(store.signWrestler('dlc3-kal-herro', 'tna')); store.signWrestler('dlc3-kal-herro', null);
  SAVE.forgetDlc('dlc3'); store.rebuild(); lockedEverywhere(); });

await t('codes: a bought-looking WWHTL code is refused without asking the store (the pack is free); the owner test code (offline hash) unlocks it before release, persists, is never re-checked, REMOVE locks it', async () => {
  const before = listCalls; const r = await DLC.redeem('WWHTL-2345-6789-ABCD'); assert.equal(r.ok, false); assert.match(r.message, /free/i); assert.equal(listCalls, before); store.rebuild(); lockedEverywhere();
  const TEST = 'WWHTL-TEST-2345-6789'; const h = await DLC.codeHash(TEST); DLC.PACKS.dlc3.ownerHashes.push(h);
  const r2 = await DLC.redeem(TEST.toLowerCase()); assert.ok(r2.ok, r2.message); store.rebuild(); assert.ok(DLC.owned('dlc3')); assert.equal(SAVE.get('dlc').dlc3.owner, true); availableEverywhere();
  const s2 = SAVE.createSlot('H2'); SAVE.switchSlot(s2); store.rebuild(); assert.ok(DLC.owned('dlc3'), 'carried into a new slot'); assert.equal(await DLC.recheck(), false); store.rebuild(); assert.ok(DLC.owned('dlc3'));
  SAVE.forgetDlc('dlc3'); store.rebuild(); lockedEverywhere(); DLC.PACKS.dlc3.ownerHashes.pop();
  assert.equal(DLC.PACKS.dlc3.ownerHashes.length, 1); assert.ok(/^[0-9a-f]{24}$/.test(DLC.PACKS.dlc3.ownerHashes[0]), 'only a hash is in the repo');
  const code = /WWHTL-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}/; for (const f of [...walk('src'), ...walk('tools'), ...walk('tests'), ...walk('online')].filter(f => /\.(js|mjs|json|md|html)$/.test(f))) { const m = fs.readFileSync(f, 'utf8').match(code); assert.ok(!m || /TEST|2345-6789-ABCD/.test(m[0]), 'a WWHTL code in ' + f); } });

// Owner decision 2027-01-02: the base game (six promotions + the other DLC) stays WWE-free; WWE content lives ONLY in the separate WWE Pack DLC
// (src/data/packs/wwe/, id 'wwe'), plus its PACKS entry in dlc.js between the '>>> WWE PACK' / '<<< WWE PACK' markers and the one DLC-panel line that names it.
const noWwePack = (f, s) => f.includes('/data/packs/wwe/') || f.endsWith('data/packs/index.json') ? '' : s.replace(/\/\/ >>> WWE PACK[\s\S]*?\/\/ <<< WWE PACK/g, '').split('\n').filter(l => !/DLC\.owned\('wwe'\)/.test(l)).join('\n');
await t('never "WWE" (or WWF) anywhere in the game outside the separate WWE Pack DLC: every src .js/.json/.html/.css file, the pack, its builder and SOURCES', () => {
  const files = walk('src').filter(f => /\.(js|json|html|css|webmanifest)$/.test(f)).concat(['tools/real-packs/dlc3.mjs', 'src/data/packs/dlc3/SOURCES.md']);
  for (const f of files) assert.ok(!/\bWWE\b|\bWWF\b/i.test(noWwePack(f, fs.readFileSync(f, 'utf8'))), f + ' mentions WWE/WWF');
  for (const w of P.roster) { assert.ok(!(w.look.decals || []).length, w.name + ': no logos on gear'); assert.ok(!/\bWWE\b/i.test(JSON.stringify(w))); } });

await t('Community Creations guard covers it: dlc3 is a DLC pack, the generated guard holds every dlc3 id, and copies of its wrestlers / ring / belts / files are refused', () => {
  assert.ok(CC.DLC_PACKS.includes('dlc3')); assert.ok(GUARD.packs.includes('dlc3')); for (const id of [...wIds, ...aIds, ...tIds]) assert.ok(GUARD.ids.includes(id), id);
  const w = normWrestler(Object.assign({}, P.roster[0])); assert.equal(CC.dlcHit('wrestler', { wrestler: Object.assign({}, w) }, GUARD), 'wrestler');
  assert.ok(CC.dlcHit('wrestler', { wrestler: Object.assign({}, w, { id: 'custom-copy', name: 'My Icon' }) }, GUARD), 'look/moves copy refused');
  assert.equal(CC.dlcHit('arena', { arena: { id: 'ring-mine', name: P.arena.name } }, GUARD), 'arena'); assert.equal(CC.dlcHit('belt', { belt: { id: tIds[0], name: 'Mine' } }, GUARD), 'belt');
  assert.equal(CC.dlcHit('arena', { arena: { id: 'ring-mine', name: 'Mine', apronLogo: 'data/packs/dlc3/ring/ovw-logo.png' } }, GUARD), 'files');
  assert.equal(CC.dlcHit('wrestler', { wrestler: normWrestler({ id: 'custom-x', name: 'Nobody', look: {} }) }, GUARD), null, 'no false positive on a plain custom wrestler'); });

await t('belts: photo cut-outs (files exist, no pixel art), ring logos are the owner file, round silver posts, white ropes, black OVW skirts', () => {
  for (const b of P.belts) { assert.ok(fs.existsSync('src/' + b.photo) && fs.existsSync('src/' + b.photoSmall), b.id); assert.ok(!b.pixel && b.photoAspect > 1); } assert.ok(P.photoBelts);
  const a = P.arena; for (const k of ['apronLogo', 'apronLogoSide', 'stageLogo', 'barricadeLogo']) assert.ok(a[k] && fs.existsSync('src/' + a[k]), k);
  assert.equal(a.postStyle, 'round'); assert.ok(a.ropes.every(c => c === '#eef0f2')); assert.equal(a.venue, 'soundstage'); assert.ok(fs.existsSync('src/data/packs/dlc3/ring/preview.webp')); });

await t('wrestlers: billed size, real finishers (named in matches, valid moves/slots), original themes, entrances', () => { const S = Object.fromEntries(SLOTS.map(x => [x[0], x[2]])); const by = s => P.roster.find(w => w.name.startsWith(s));
  for (const w of P.roster) { for (const [k, mv] of Object.entries(w.moves)) { assert.ok(MOVES[mv], w.name + ' ' + mv); assert.ok(S[k] && S[k].includes(MOVES[mv].cat), w.name + ' ' + k + ' ' + mv); }
    assert.ok(w.heightCm > 160 && w.weightKg > 70, w.name); assert.ok(THEMES.includes(w.music), w.music); assert.ok(w.entrance && w.entrance.beats.length, w.name); for (const f of w.finMoves || []) assert.ok(Object.values(w.moves).includes(f)); for (const k of Object.keys(w.moveNames)) assert.ok(Object.values(w.moves).includes(k), w.name + ' names ' + k); }
  const names = w => Object.values(w.moveNames); const st = by('Sting'), eg = by('Eddie'), jb = by('Jay'), ks = by('Kevin'), pt = by('The Prototype'), kh = by('Kal');
  assert.equal(st.moveNames[st.moves.fin], 'Scorpion Death Drop'); assert.equal(st.moveNames[st.moves.gLegC], 'Scorpion Deathlock'); assert.equal(st.look.face.style, 'crowpaint');
  assert.equal(eg.moveNames[eg.moves.topDown], 'Frog Splash'); assert.ok(['Lasso from El Paso', 'Three Amigos'].every(x => names(eg).includes(x))); assert.deepEqual([eg.heightCm, eg.weightKg], [173, 100]);
  assert.equal(jb.moveNames[jb.moves.fin], 'Jay Driller'); assert.equal(ks.moveNames[ks.moves.fin], 'Package Piledriver'); assert.equal(ks.moveNames[ks.moves.fin2], 'F-Cinq');
  assert.equal(pt.moveNames[pt.moves.fin], 'Protobomb'); assert.equal(MOVES[pt.moves.fin].name, 'Spin-Out Powerbomb'); assert.equal(kh.moveNames[kh.moves.runC], 'Fanny Pack Knee'); });
console.log(`dlc3 tests: ${n} checks PASS`);
