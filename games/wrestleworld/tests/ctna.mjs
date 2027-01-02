// Total Nonstop Pack (FREE DLC, owner Chase 2026-12-29; internal id 'ctna'): the five CLASSIC TNA belts only (owner 2026-12-30: the current
// TNA titles are in the base game), the iMPACT! Zone (2007) ring, Team 3D (TNA 2007) and Rampage Jackson. Available Day 1 (base-game launch):
// no in-game time gate, anyone can GET IT FREE from the first boot (no code, no payment); nothing in it is usable before the claim; the unlock is
// saved like a paid one (carried into new slots, kept on export/import) and is never re-checked online.
import assert from 'assert/strict'; import fs from 'fs';
let n = 0; const t = async (name, f) => { await f(); n++; console.log('  ✓ ' + name); };
globalThis.fetch = async (u, o = {}) => { u = String(u);
  if (u.startsWith('https://raw.githubusercontent.com/')) return { ok: true, json: async () => ({ v: 1, hashes: [] }) };
  const f = u.replace(/^\.\//, ''); const ok = fs.existsSync(f); if (o.method === 'HEAD') return { ok, headers: { get: () => ok ? 'image/png' : '' } }; return { ok, json: async () => JSON.parse(fs.readFileSync(f, 'utf8')) }; };
const store = await import('../src/data/store.js'); const { DB, SAVE, DLC } = store; await store.loadAll('src/data/packs/');
const P = JSON.parse(fs.readFileSync('src/data/packs/ctna/pack.json', 'utf8'));
const wIds = P.roster.map(w => w.id), tIds = P.belts.map(b => b.id), aIds = [P.arena, ...(P.arenas || [])].map(a => a.id);
const ids = list => new Set(list.map(x => x.id));
const lockedEverywhere = () => { assert.ok(!wIds.some(id => ids(DB.wrestlers).has(id)), 'wrestlers usable'); assert.ok(!tIds.some(id => ids(DB.titles).has(id)), 'titles usable'); assert.ok(!aIds.some(id => ids(DB.arenas).has(id)), 'ring usable');
  assert.ok(!DB.teams.some(tm => tm.promo === 'ctna'), 'team usable'); assert.ok(!DB.logos.some(l => l.promo === 'ctna'), 'logo in the ring editor library'); assert.ok(!store.companies().some(c => c.id === 'ctna'), 'can sign wrestlers to it'); };
const availableEverywhere = () => { assert.ok(wIds.every(id => ids(DB.wrestlers).has(id))); assert.ok(tIds.every(id => ids(DB.titles).has(id))); assert.ok(aIds.every(id => ids(DB.arenas).has(id)));
  assert.ok(DB.teams.some(tm => tm.name === 'Team 3D (TNA 2007)')); assert.ok(DB.logos.some(l => l.promo === 'ctna')); assert.equal(DB.lockedTitles.filter(t => t.promo === 'ctna').length, 0); assert.equal(DB.lockedArenas.filter(a => a.promo === 'ctna').length, 0); assert.ok(!DB.locked.some(w => w.home === 'ctna')); };
console.log('Total Nonstop Pack (free DLC) lock tests');

const CLASSIC = ['ctna-world-heavyweight-2007', 'ctna-x-division-2007', 'ctna-world-tag-2007', 'ctna-knockouts-2007', 'ctna-legends-2008'];
await t('classic TNA only: exactly the five classic belts (no 2024-design / current belts, no files left for them); the current TNA titles are base game', () => {
  assert.deepEqual(tIds, CLASSIC); assert.ok(!P.belts.some(b => /2024|design/i.test(b.id + ' ' + b.name)));
  assert.ok(!fs.readdirSync('src/data/packs/ctna/belts').some(f => /2024/.test(f)), 'no 2024 belt files in the pack folder');
  for (const f of ['tools/real-packs/ctna.mjs', 'src/data/packs/ctna/pack.json', 'online/community-guard.js']) assert.ok(!/ctna-(world|x-division|world-tag)-2024/.test(fs.readFileSync(f, 'utf8')), f + ' still names a removed belt');
  assert.equal(P.arena.id, 'ctna-impact-zone-2007'); assert.deepEqual(wIds.slice().sort(), ['ctna-abyss-2005', 'ctna-abyss-2010', 'ctna-brother-devon', 'ctna-brother-ray', 'ctna-rampage-jackson']); assert.deepEqual(P.teams.map(x => x.name), ['Team 3D (TNA 2007)']);
  const base = new Set(DB.titles.map(x => x.id)); for (const id of ['tna-world', 'tna-x-division', 'tna-world-tag', 'tna-knockouts-tag']) assert.ok(base.has(id), 'base game (fresh save) has ' + id);
  for (const id of ['tna-world', 'tna-x-division', 'tna-world-tag', 'tna-knockouts-tag']) { const b = DB.titles.find(x => x.id === id); assert.ok(b.photo && fs.existsSync('src/' + b.photo), id + ' photo'); } });
await t('available Day 1: no release date / time gate on the free pack — GET IT FREE works on any date the game is running (the game itself is gated to launch by the build)', () => {
  const P2 = DLC.PACKS.ctna; assert.ok(!P2.comingSoon && !P2.release && !P2.releaseLabel); assert.equal(DLC.packSales('ctna'), 'off', 'nothing to buy');
  const L = JSON.parse(fs.readFileSync('launch.json', 'utf8')); assert.equal(Date.parse(L.launch), Date.parse('2027-01-22T22:00:00Z'), 'base game launches Fri Jan 22, 2027 5 PM ET'); });

await t('the pack is free DLC named "Total Nonstop Pack" (players never see the internal id), with a GET IT FREE button label', () => {
  assert.equal(DLC.PACKS.ctna.name, 'Total Nonstop Pack'); assert.ok(DLC.PACKS.ctna.free && DLC.isFree('ctna') && !DLC.isFree('omr')); assert.ok(/Get it free/.test(DLC.PACKS.ctna.button)); assert.ok(!('price' in DLC.PACKS.ctna)); });
await t('fresh save (before the claim): every item of the pack is LOCKED — 5 wrestlers (both Abysses included), 5 belts, the ring, the team, its logo, its promotion — and kept for the preview', () => {
  assert.equal(DLC.owned('ctna'), false); lockedEverywhere();
  assert.deepEqual(DB.locked.filter(w => w.home === 'ctna').map(w => w.id).sort(), wIds.slice().sort()); assert.deepEqual(DB.lockedTitles.filter(t => t.promo === 'ctna').map(t => t.id).sort(), tIds.slice().sort()); assert.deepEqual(DB.lockedArenas.filter(a => a.promo === 'ctna').map(a => a.id), aIds);
  assert.ok(store.lockedWrestler('ctna-brother-ray') && store.lockedTitle('ctna-world-heavyweight-2007') && store.lockedArena('ctna-impact-zone-2007')); assert.ok(store.promo('ctna').locked);
  assert.ok(DB.wrestlers.filter(w => w.promo === 'tna').length > 10 && DB.titles.some(t => t.id === 'tna-world'), 'other packs untouched'); });
await t('locked: random picks never use Team 3D; no title/ring picker sees the pack; a custom override saved over a locked belt or ring id stays locked', () => {
  for (let k = 0; k < 300; k++) { const w = DB.wrestlers[Math.floor(Math.random() * DB.wrestlers.length)]; assert.ok(!wIds.includes(w.id)); }
  assert.ok(!DB.titles.some(t => t.promo === 'ctna') && !DB.arenas.some(a => a.promo === 'ctna'), 'title / ring pickers (Exhibition, tournaments, Champions) read DB.titles / DB.arenas');
  SAVE.set('titles', [{ id: 'ctna-legends-2008', name: 'copy' }]); SAVE.set('arenas', [{ id: 'ctna-impact-zone-2007', name: 'copy' }]); store.rebuild();
  assert.ok(!ids(DB.titles).has('ctna-legends-2008') && !ids(DB.arenas).has('ctna-impact-zone-2007')); SAVE.set('titles', []); SAVE.set('arenas', []); store.rebuild(); assert.equal(store.signWrestler('ctna-brother-ray', 'tna'), false); });
await t('GET IT FREE (claimFree) unlocks everything — no code, no payment, no network', () => {
  const r = DLC.claimFree('ctna'); assert.ok(r.ok, r.message); assert.ok(/Total Nonstop Pack unlocked/.test(r.message)); store.rebuild();
  assert.ok(DLC.owned('ctna')); assert.equal(SAVE.get('dlc').ctna.code, 'FREE'); assert.equal(SAVE.get('dlc').ctna.free, true); assert.equal(DLC.ownedCode('ctna'), null); availableEverywhere();
  assert.ok(DLC.claimFree('ctna').ok, 'claiming twice is harmless'); assert.equal(DLC.claimFree('omr').ok, false, 'a paid pack cannot be claimed free'); assert.equal(DLC.owned('omr'), false); });
await t('unlocked: belts work as championships (title matches) and the ring + Team 3D are selectable', () => {
  const title = DB.titles.find(t => t.id === 'ctna-world-tag-2007'); assert.ok(title && title.teamSize === 2 && title.photo && title.photoSmall);
  assert.ok(DB.arenas.find(a => a.id === 'ctna-impact-zone-2007').sides === 6); assert.ok(store.wrestler('ctna-brother-devon')); assert.ok(store.signWrestler('ctna-brother-ray', 'tna')); store.signWrestler('ctna-brother-ray', null); });
await t('the unlock persists: carried into a new slot, kept on export/import, never revoked by the online re-check', async () => {
  const doc = SAVE.exportSave(); assert.equal(doc.data.dlc.ctna.code, 'FREE');
  const s2 = SAVE.createSlot('Slot 2'); SAVE.switchSlot(s2); store.rebuild(); assert.ok(DLC.owned('ctna'), 'new slot');
  assert.equal(await DLC.recheck(), false); store.rebuild(); assert.ok(DLC.owned('ctna'), 'recheck keeps a free unlock');
  SAVE.forgetDlc('ctna'); store.rebuild(); assert.ok(!DLC.owned('ctna')); lockedEverywhere();
  SAVE.importSave(doc, 'replace'); store.rebuild(); assert.ok(DLC.owned('ctna'), 'import restores it'); availableEverywhere();
  SAVE.forgetDlc('ctna'); store.rebuild(); lockedEverywhere(); });
await t('the base game and this pack are free: no price on the free pack anywhere in its code', () => {
  for (const f of ['src/data/packs/ctna/pack.json', 'tools/real-packs/ctna.mjs']) assert.ok(!/\$\d/.test(fs.readFileSync(f, 'utf8')), f);
  assert.ok(!/\bWWE\b/.test(fs.readFileSync('src/data/packs/ctna/pack.json', 'utf8'))); });
console.log(`ctna tests: ${n} checks PASS`);
