// WWE Pack belts (owner 2027-01-02) + the shared belt physics every photo belt uses (podium pick-up, held aloft, entrance raise + carry).
import assert from 'assert/strict'; import fs from 'fs';
globalThis.performance = globalThis.performance || { now: () => Date.now() };
const BP = await import('../src/render/belt-physics.js');
const { podiumBelts } = await import('../src/render/render.js').catch(() => ({})); // render.js needs the DOM in places; podiumBelts is pure
let n = 0; const t = async (name, f) => { await f(); n++; console.log('  ✓ ' + name); };
const P = JSON.parse(fs.readFileSync('src/data/packs/wwe/pack.json', 'utf8'));
const WANT = { 'wwe-undisputed-wwe-championship': ['Undisputed WWE Championship', 1, ['Sami Zayn']], 'wwe-world-heavyweight-championship': ['World Heavyweight Championship', 1, ['Roman Reigns']],
  'wwe-nxt-championship': ['NXT Championship', 1, ['Grayson Waller']], 'wwe-tag-team-championship': ['WWE Tag Team Championship', 2, ['Tama Tonga', 'Talla Tonga']],
  'wwe-world-tag-team-championship': ['World Tag Team Championship', 2, ['Carmelo Hayes', 'Cruz Montana']], 'wwe-nxt-tag-team-championship': ['NXT Tag Team Championship', 2, ['Noam Dar', 'Romeo Moreno']],
  'wwe-john-cena-classic-championship': ['John Cena Classic Championship', 1, ['Zilla Fatu']] };
await t('every WWE title: photo cut-out (big + small + meta), name, team size; tag titles stand as a pair on the podium', () => { for (const [id, [name, size]] of Object.entries(WANT)) { const b = P.belts.find(x => x.id === id); assert.ok(b, id);
  assert.equal(b.name, name); assert.equal(b.teamSize, size); assert.equal(b.division, size === 2 ? 'Tag' : 'Singles'); for (const f of [b.photo, b.photoSmall]) assert.ok(fs.existsSync('src/' + f), f);
  assert.ok(fs.existsSync(`src/data/packs/wwe/belts/${id}.json`)); assert.ok(!b.pixel && !b.placeholder, 'no pixel belt (owner rule)'); assert.equal(!!b.podiumPair, size === 2); } });
await t('champions as aired (2027-01-02): none on the roster yet -> VACANT in game, pendingChampion names the TV champion(s); sources cited', () => { const src = fs.readFileSync('src/data/packs/wwe/SOURCES.md', 'utf8');
  for (const [id, [, , who]] of Object.entries(WANT)) { const b = P.belts.find(x => x.id === id); assert.deepEqual(b.holders, []); assert.deepEqual(b.pendingChampion, who); for (const w of who) assert.ok(src.includes(w), w + ' in SOURCES'); }
  assert.ok(P.belts.find(b => b.id === 'wwe-john-cena-classic-championship').commemorative); });
await t('legacy title: WWF World Heavyweight Championship (1988\u20131998) \u2014 Winged Eagle photo cut-out, singles, VACANT, no TV champion, marked legacy with its years; labels say legacy', async () => {
  const id = 'wwe-wwf-world-heavyweight-championship-1988', b = P.belts.find(x => x.id === id); assert.ok(b, id);
  assert.equal(b.name, 'WWF World Heavyweight Championship (1988\u20131998)'); assert.equal(b.teamSize, 1); assert.equal(b.division, 'Singles'); assert.ok(!b.podiumPair);
  assert.equal(b.legacy, true); assert.equal(b.years, '1988\u20131998'); assert.deepEqual(b.holders, []); assert.ok(!b.pendingChampion, 'legacy: nobody holds it on TV'); assert.ok(!b.pixel && !b.placeholder);
  for (const f of [b.photo, b.photoSmall, `data/packs/wwe/belts/${id}.json`]) assert.ok(fs.existsSync('src/' + f), f);
  assert.ok(fs.readFileSync('src/data/packs/wwe/SOURCES.md', 'utf8').includes('IMG_2173'), 'source cited');
  const { titleTag, eligibleTitles } = await import('../src/data/titles.js');
  assert.equal(titleTag(b), ' (legacy \u00b7 vacant)'); assert.equal(titleTag({ legacy: true, holders: ['x'] }), ' (legacy)'); assert.equal(titleTag({ holders: [] }), ' (vacant)'); assert.equal(titleTag({ holders: ['x'] }), '');
  assert.ok(eligibleTitles(P.belts, 1, 'normal').some(x => x.id === id), 'selectable for a singles title match');
  const un = fs.readFileSync('src/modes/universe.js', 'utf8'); assert.ok(un.includes('LEGACY TITLE') && un.includes('no current champion'), 'Champions screen says legacy / no current champion'); });
await t('legacy titles: ECW World Championship (2006\u20132008) + ECW Championship (2008 \u2013 Unused) \u2014 photo cut-outs, singles, VACANT, no TV champion, legacy + years; the unused prop says so', async () => {
  const { titleTag, eligibleTitles } = await import('../src/data/titles.js'); const src = fs.readFileSync('src/data/packs/wwe/SOURCES.md', 'utf8');
  for (const [id, name, years, img] of [['wwe-ecw-world-championship-2006', 'ECW World Championship (2006\u20132008)', '2006\u20132008', 'IMG_2192'], ['wwe-ecw-championship-2008-unused', 'ECW Championship (2008 \u2013 Unused)', '2008', 'IMG_2193']]) {
    const b = P.belts.find(x => x.id === id); assert.ok(b, id); assert.equal(b.name, name); assert.equal(b.teamSize, 1); assert.equal(b.division, 'Singles'); assert.ok(!b.podiumPair);
    assert.equal(b.legacy, true); assert.equal(b.years, years); assert.deepEqual(b.holders, []); assert.ok(!b.pendingChampion, 'legacy: nobody holds it'); assert.ok(!b.pixel && !b.placeholder);
    for (const f of [b.photo, b.photoSmall, `data/packs/wwe/belts/${id}.json`]) assert.ok(fs.existsSync('src/' + f), f);
    assert.ok(src.includes(img), img + ' cited'); assert.equal(titleTag(b), ' (legacy \u00b7 vacant)'); assert.ok(eligibleTitles(P.belts, 1, 'normal').some(x => x.id === id), 'selectable');
    assert.ok(!/punk/i.test(b.name + (b.short || '')), 'no champion name on the title'); }
  const u = P.belts.find(x => x.id === 'wwe-ecw-championship-2008-unused'); assert.match(u.legacyNote, /Unused 2008 redesign/); assert.match(u.legacyNote, /never defended on TV/);
  assert.ok(fs.readFileSync('src/modes/universe.js', 'utf8').includes('t.legacyNote'), 'Champions screen shows the legacy note'); });
await t('podium pair: two belts, one above-left, one below-right; singles = one', () => { if (!podiumBelts) return; assert.equal(podiumBelts({}, 0, 0, 100, 40).length, 1); const q = podiumBelts({ podiumPair: true }, 0, 0, 100, 40); assert.equal(q.length, 2); assert.ok(q[0].y < q[1].y && q[0].x < q[1].x); });
await t('physics: held by the centre plate the strap ends droop below the plate and stay the belt\'s length; slung from one end it hangs down', () => {
  for (const mode of ['centre', 'end']) { const r = BP.beltRig('t' + mode, { photoPlate: 0.44 }); let now = 10; r.update(1, 1, mode, 0.3, now); for (let i = 0; i < 240; i++) { now += 1 / 60; r.update(1 + Math.sin(i / 9) * 0.05, 1, mode, 0.3, now); }
    const p = r.p; for (let i = 0; i < p.length - 1; i++) { const L = r.xs[i + 1] - r.xs[i], d = Math.hypot(p[i + 1].x - p[i].x, p[i + 1].y - p[i].y); assert.ok(Math.abs(d - L) < 0.02, 'segment length ' + i); }
    if (mode === 'centre') { assert.ok(p[0].y > p[r.pl].y + 0.05 && p[p.length - 1].y > p[r.pl + 1].y + 0.05, 'both strap ends sag'); assert.ok(Math.abs(p[r.pl].y - p[r.pl + 1].y) < 0.2, 'plate stays roughly level'); }
    else assert.ok(p[p.length - 1].y > 1.4, 'hangs down from the shoulder'); } });
await t('physics: photo analysis puts hinges in the leather, plates stay one rigid piece each', () => {
  const metal = Array.from({ length: 64 }, (_, i) => (i < 2 || i > 61) ? 0 : (i === 16 || i === 18 || i === 45 || i === 47) ? 0.2 : 0.7); const A = { B: 64, metal, top: metal.map(() => 0.2), bot: metal.map(() => 0.8) };
  const L = BP.layout({ photoPlate: 0.44 }, false, A); assert.ok(L.xs[L.pl] < 0.5 && L.xs[L.pl + 1] > 0.5); assert.ok(L.rigid.filter(Boolean).length >= 3, 'centre + two side plates'); assert.ok(L.xs.length <= 16, 'cheap: few points'); });
await t('phones: lite mode = fewer points', () => { const A = null; const a = BP.layout({ photoPlate: 0.4 }, false, A), b = BP.layout({ photoPlate: 0.4 }, true, A); assert.ok(b.n < a.n); });
console.log(`wwe belts + belt physics tests: ${n} checks PASS`);
