// WWE Pack DLC — Cody Rhodes (WWE 2026) (owner 2027-01-02): billed size, real moveset (Cross Rhodes + Cody Cutter finishers), gear cut-outs
// present, the entrance coat (robe, never a title belt), the turnbuckle sing-along beats, original theme, not a champion by default.
import assert from 'assert/strict'; import fs from 'fs';
const { MOVES, anim } = await import('../src/data/moves.js'); const { TRACKS } = await import('../src/audio/music/tracks.js');
const S = await import('../src/render/sprite.js');
const P = JSON.parse(fs.readFileSync('src/data/packs/wwe/pack.json', 'utf8'));
let n = 0; const t = async (name, f) => { await f(); n++; console.log('  ✓ ' + name); };
const C = P.roster.find(w => w.name === 'Cody Rhodes (WWE 2026)');
await t('Cody Rhodes (WWE 2026): in the WWE Pack roster, billed 6\'2" / 222 lb', () => { assert.ok(C); assert.equal(C.id, 'wwe-cody-rhodes'); assert.equal(C.heightCm, 188); assert.equal(C.weightKg, 101); });
await t('moveset: every slot a real move; Cross Rhodes + Cody Cutter finishers named; signatures', () => {
  for (const [k, id] of Object.entries(C.moves)) assert.ok(MOVES[id] && anim(id), k + ' ' + id);
  assert.deepEqual(C.finMoves, ['rollCutter', 'runCutter']); for (const f of C.finMoves) assert.ok(Object.values(C.moves).includes(f));
  assert.equal(C.moveNames.rollCutter, 'Cross Rhodes'); assert.equal(C.moveNames.runCutter, 'Cody Cutter'); assert.equal(C.moves.fin, 'rollCutter');
  for (const [id, nm] of [['bionicElbow', 'Bionic Elbow'], ['spinHeelKick', 'Disaster Kick'], ['figureFour', 'Figure-Four Leglock'], ['invDoubleLegSlam', 'Alabama Slam'], ['tope', 'Tope Suicida']]) { assert.ok(Object.values(C.moves).includes(id), id); assert.equal(C.moveNames[id], nm); }
  assert.equal(anim('rollCutter').dEnd, 'down'); });
await t('look: photo cut-outs exist (portrait, eagle thigh print); gear options valid; coat is entrance-only', () => {
  assert.ok(fs.existsSync('src/' + C.portrait)); assert.ok(fs.existsSync('src/' + C.look.bottom.thigh));
  assert.ok(S.PATTERNS.includes('cody26') && S.TOP_PATTERNS.includes('codycoat') && S.TATTOOS.includes('script'));
  assert.equal(C.look.bottom.style, 'tights'); assert.equal(C.look.boots.style, 'tall'); assert.equal(C.look.face.hd, 'cody');
  const R = S.robedLook(S.normLook(C.look)); assert.equal(R.top.pattern, 'codycoat'); assert.ok(R._hem > 1.5, 'ankle-length coat'); assert.ok(R.top.c4 && R.top.c5, 'trim + lining carried');
  assert.ok(!JSON.stringify(C.look).includes('belt.') && !C.look.beltWorn, 'no title belt worn'); });
await t('entrance: pyro + arms out on the stage, WHOA-OH cue, turnbuckle sit (up then down); original theme with a file', () => {
  const b = C.entrance.beats; assert.ok(b.some(x => x.at === 'stage' && x.fx === 'pyro' && x.taunt === 'tArmsOut')); assert.ok(b.some(x => /WHOA/.test(x.say || '')));
  const up = b.findIndex(x => x.fx === 'buckle'), dn = b.findIndex(x => x.fx === 'buckleDown'); assert.ok(up >= 0 && dn === up + 1 && b[dn].at === 'corner');
  const tr = TRACKS[C.music]; assert.ok(tr && tr.license === 'original' && tr.file && fs.existsSync('src/' + tr.file)); assert.equal(C.entrance.theme, C.music);
  assert.ok(fs.readFileSync('src/modes/entrance.js', 'utf8').includes("b.fx === 'buckle'")); });
await t('not a champion by default: no WWE title lists him as holder (titles stay vacant pending roster)', () => {
  for (const b of (P.belts || P.titles || [])) assert.ok(!JSON.stringify(b.holders || b.holder || '').includes('wwe-cody-rhodes'), b.name); });
console.log(`wwe Cody Rhodes tests: ${n} checks PASS`);
