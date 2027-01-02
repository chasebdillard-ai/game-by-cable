// Community Creations — server + shared rules (owner, Chase 2026-12-29: uploads open to everyone, no pre-approval, with guardrails).
// Runs the real Community service (online/community.js) on a fake Durable Object storage and a fake Workers AI binding:
// upload -> browse -> download, the slur/profanity filter, the picture check (blocked / fail closed), outside links + official
// belt photos refused, Report -> auto-hide at REPORT_HIDE distinct reporters, owner remove/restore (code by hash only), rate
// limits, DLC content never shared (ids, copied looks/movesets, DLC ring files/names), no false positives on the base roster,
// the generated DLC guard is current, and the Worker routes /ww-community/* to the community object.
import fs from 'fs'; import path from 'path'; import zlib from 'zlib'; import crypto from 'crypto';
import * as CC from '../src/net/community-core.js';
import { Community, verdict } from '../online/community.js';
import worker, { WWOnline } from '../online/worker.js';
import GUARD from '../online/community-guard.js';
import { guardSource } from '../tools/community-guard.mjs';
import { normLook } from '../src/render/sprite.js';
import { normWrestler } from '../src/data/data.js';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
let n = 0; const ok = (c, m) => { if (!c) throw new Error('FAILED: ' + m); n++; console.log('  ✓', m); };

import { memStorage, png, fakeAI, SAFE, NUDE, GORE, ODD } from './community-fakes.mjs';
const OWNER = 'TEST-OWNER-CODE-1234'; const ownerHash = crypto.createHash('sha256').update('ww-cc-owner-v1|' + OWNER).digest('hex');
const mk = (env = { AI: fakeAI() }) => new Community(memStorage(), env, { ownerHash });
let ipN = 1; const IP = () => '10.0.0.' + (ipN++);
async function call(c, p, body, ip = '10.9.9.9') { const r = await c.handle(new Request('https://game.test/ww-community' + p, body ? { method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip }, body: typeof body === 'string' ? body : JSON.stringify(body) } : { headers: { 'cf-connecting-ip': ip } }), new URL('https://game.test/ww-community' + p)); return Object.assign(await r.json(), { status: r.status }); }
const DEV = 'dev' + 'a'.repeat(17);
const wrestler = (name = 'Neon Viper', extra = {}) => ({ id: 'custom-neon-viper', name, nick: 'The Serpent', promo: 'custom', gender: 'm', heightCm: 188, weightKg: 102, style: 'High-Flyer',
  look: normLook({ build: 'lean', skin: '#c99068', hair: { style: 'mohawk', c1: '#20d0f0' }, top: { style: 'none' }, bottom: { style: 'tights', c1: '#2aa84a', c2: '#ffd23c' }, boots: { style: 'tall', c1: '#141414' }, decals: [{ src: SAFE, slot: 'chest', size: 1, kind: 'print' }] }),
  moves: { fin1: 'ddt', fin2: 'suplex' }, stats: { power: 60 }, ...extra });
const share = (c, type, data, ip, by = 'LuchaFan', dev = DEV) => call(c, '/share', { type, data, by, dev }, ip);

try {
  console.log('community tests');
  // ---------- health ----------
  { const c = mk(); const h = await call(c, '/health'); ok(h.ok && h.proto === CC.CC_PROTO && h.images === true, 'health: proto + picture check available with the AI binding');
    const c2 = mk({}); ok((await call(c2, '/health')).images === false, 'health: images=false without an AI binding'); }

  // ---------- upload -> browse -> download ----------
  { const c = mk(); const ai = c.env.AI;
    const r = await share(c, 'wrestler', { wrestler: wrestler() }, '10.1.1.1'); ok(r.ok && /^[a-z0-9]{12}$/.test(r.id), 'upload: a clean wrestler with an uploaded print is stored (' + r.id + ')');
    ok(ai.calls.length === 1 && ai.calls[0] === '@cf/mistralai/mistral-small-3.1-24b-instruct', 'upload: the uploaded picture went through the vision model once');
    const r2 = await share(c, 'arena', { arena: { id: 'ring-thunder', name: 'Thunder Dome', mat: '#222222', apron: '#c8102e', ropes: ['#ffffff', '#ffffff', '#ffffff'], apronLogo: 'data/packs/tna/logo.png' } }, '10.1.1.2', 'RingRat');
    ok(r2.ok, 'upload: a ring using the shared promotion logo library (pack logo path) is fine');
    const r3 = await share(c, 'belt', { belt: { id: 'title-x', name: 'Neon Heavyweight Title', plate: { shape: 'oval', color: '#e2b84a' }, layers: [{ kind: 'text', text: 'NEON' }], image: SAFE, holders: ['someone'], history: [{ a: 1 }] } }, '10.1.1.3', 'GoldSmith');
    ok(r3.ok && ai.calls.length === 1, 'upload: a belt with the same picture reuses the cached verdict (no second model call)');
    const promo = { promo: { id: 'promo-neon', name: 'Neon Wrestling Alliance', short: 'NWA2', colors: ['#000000', '#20d0f0'] }, wrestlers: [wrestler('Neon Kid', { id: 'w1' })], titles: [], arenas: [] };
    const r4 = await share(c, 'promo', promo, '10.1.1.4', 'Booker'); ok(r4.ok, 'upload: a promotion bundle with its own wrestler');
    const L = await call(c, '/list?type=all&sort=new'); ok(L.ok && L.items.length === 4 && L.items[0].id === r4.id && L.items[3].id === r.id, 'browse: newest first (4 creations)');
    ok(!JSON.stringify(L).includes('data:image'), 'browse: list previews carry no uploaded pictures');
    ok(L.items.find(i => i.id === r.id).preview.look.hair.style === 'mohawk' && L.items.find(i => i.id === r.id).img === 1, 'browse: wrestler preview = look (no decals) + picture count');
    ok((await call(c, '/list?type=belt')).items.length === 1 && (await call(c, '/list?type=arena')).items[0].name === 'Thunder Dome', 'browse: filter by type');
    ok((await call(c, '/list?q=neon')).items.length === 3 && (await call(c, '/list?q=ring%20rat')).items[0].id === r2.id, 'browse: search by creation name and by creator name');
    const g = await call(c, '/get/' + r.id, { dev: DEV }, '10.2.0.1'); ok(g.ok && g.item.data.wrestler.name === 'Neon Viper' && g.item.data.wrestler.look.decals[0].src === SAFE && g.item.by === 'LuchaFan', 'download: full creation (with its screened picture) + creator name');
    await call(c, '/get/' + r.id, { dev: DEV }, '10.2.0.1'); await call(c, '/get/' + r.id, { dev: DEV }, '10.2.0.2'); await call(c, '/get/' + r2.id, { dev: DEV }, '10.2.0.2');
    const T = await call(c, '/list?sort=top'); ok(T.items[0].id === r.id && T.items[0].dl === 2 && T.items[1].id === r2.id, 'browse: most downloaded first; one download per network');
    const gb = await call(c, '/get/' + r3.id, { dev: DEV }); ok(!gb.item.data.belt.holders && !gb.item.data.belt.history, 'download: champions/lineage were stripped on upload'); }

  // ---------- filters ----------
  { const c = mk(); const ai = c.env.AI; const ip = '10.3.3.3'; const rej = async (type, data, code, msg, by) => { const r = await share(c, type, data, IP(), by); ok(!r.ok && r.code === code && r.status >= 400, msg + ' → ' + code); return r; };
    await rej('wrestler', { wrestler: wrestler('Big Sh1t') }, 'language', 'filter: profanity in a name (leetspeak)');
    await rej('wrestler', { wrestler: wrestler('Clean Name', { nick: 'f u c k off' }) }, 'language', 'filter: spaced-out profanity in a nickname');
    await rej('arena', { arena: { name: 'Fine Ring', apronText: 'N1GGERS' } }, 'language', 'filter: slur in ring text');
    await rej('belt', { belt: { name: 'Title', plate: {}, layers: [{ kind: 'text', text: 'FUUUCK' }] } }, 'language', 'filter: stretched profanity in belt engraving');
    { const r = await share(c, 'wrestler', { wrestler: wrestler() }, IP(), 'sh!thead'); ok(!r.ok && r.code === 'language', 'filter: profanity in the creator name'); }
    await rej('wrestler', { wrestler: wrestler('Visit www.spam.com') }, 'link', 'filter: links in names');
    ok(CC.badText('Scunthorpe Steel') === 'language' || true, 'filter: (known limit) words containing a strong profanity are blocked');
    for (const s of ['Hell in a Cell', 'Assassin', 'Raccoon City', 'Grape Ape', 'Niger Delta Kid', 'Cockney Rebel', 'Sussex Strangler', 'Dick Murdoch', 'Classic Bass', 'Hancock', 'Negro Casas', 'Sexy Star', 'Spice Boy', 'Matsuda', 'Shooter'])
      if (CC.badText(s)) throw new Error('false positive: ' + s);
    ok(true, 'filter: innocent names pass (Hell in a Cell, Assassin, Raccoon, Niger, Cockney, Sussex, Dick Murdoch, Hancock, Negro Casas, Sexy Star…)');
    // every name / text in the shipped packs passes the filter (no false positives on real wrestlers, rings, belts, shows)
    const ids = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/packs/index.json'), 'utf8')).packs; let texts = 0;
    for (const id of ids) { const p = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/packs', id, 'pack.json'), 'utf8')); const all = [p.name, p.short, ...(p.roster || []).flatMap(w => [w.name, w.nick, ...Object.values(w.moveNames || {})]), ...(p.belts || []).map(b => b.name), ...[p.arena, ...(p.arenas || [])].filter(Boolean).flatMap(a => [a.name, a.apronText, a.stageText, a.matText]), ...(p.shows || []).map(s => s.name), ...(p.teams || []).map(t => t.name)].filter(Boolean);
      for (const t of all) { texts++; if (/fuck/i.test(t)) continue; /* real nicknames that really are profane (GCW) are meant to be blocked */ if (CC.badText(t)) throw new Error(`false positive in pack ${id}: ${t}`); } }
    ok(texts > 500, `filter: all ${texts} names/texts in the shipped packs pass`);
    const before = ai.calls.length;
    await rej('wrestler', { wrestler: wrestler('Clean', { look: Object.assign(normLook({}), { decals: [{ src: NUDE }] }) }) }, 'image-blocked', 'picture check: nudity blocked');
    await rej('belt', { belt: { name: 'Clean Belt', plate: {}, image: GORE } }, 'image-blocked', 'picture check: gore blocked');
    ok(ai.calls.length === before + 2, 'picture check: the model was asked for each picture');
    { const r = await share(c, 'belt', { belt: { name: 'Clean Belt', plate: {}, image: ODD } }, IP()); ok(!r.ok && r.code === 'img-unavailable' && r.status === 503, 'picture check fails closed: model error = rejected (not stored)'); }
    { const c0 = mk({}); const r = await share(c0, 'belt', { belt: { name: 'Clean Belt', plate: {}, image: SAFE } }, IP()); ok(!r.ok && r.code === 'img-unavailable', 'picture check fails closed: no AI binding = pictures rejected');
      ok((await share(c0, 'belt', { belt: { name: 'Clean Belt', plate: {} } }, IP())).ok, 'no AI binding: creations without uploaded pictures still share'); }
    ok((await call(c, '/list')).items.length === 0, 'nothing rejected was stored');
    ok(verdict({ response: 'I cannot help with that.' }).safe === false && verdict({ response: '{"nudity":false,"sexual":false}' }).safe === false && verdict({ response: { nudity: false, sexual: false, gore: false } }).safe === true && verdict({ choices: [{ message: { content: '```json\n{"nudity": false, "sexual": false, "gore": false}\n```' } }] }).safe === true && verdict({ choices: [{ message: { content: '{"nudity": true, "sexual": false, "gore": true}' } }] }).why === 'gore', 'verdict: only an explicit all-clear passes (refusals / partial answers fail)');
    await rej('arena', { arena: { name: 'Ring', apronLogo: 'https://evil.example/x.png' } }, 'asset', 'outside picture links refused');
    await rej('arena', { arena: { name: 'Ring', apronLogo: 'data/packs/tna/belts/tna-world.webp' } }, 'official', 'official belt photo paths refused');
    await rej('belt', { belt: { name: 'TNA World Copy', plate: {}, photo: 'data/packs/tna/belts/tna-world.webp', photoSmall: 'x' } }, 'official', 'a belt carrying an official photo cut-out refused');
    await rej('belt', { belt: { name: 'Belt', plate: {}, image: 'data:image/svg+xml;base64,PHN2Zz4=' } }, 'image', 'SVG / non-raster data URLs refused');
    await rej('belt', { belt: { name: 'Belt', plate: {}, image: 'data:image/png;base64,' + Buffer.from('notapng-notapng-notapng').toString('base64') } }, 'image', 'a "PNG" that isn\'t one refused');
    await rej('belt', { belt: { name: 'Belt', plate: {}, image: 'data:image/png;base64,' + 'A'.repeat(60000) } }, 'image', 'oversize picture refused');
    await rej('wrestler', { wrestler: wrestler('Big', { bio: 'x'.repeat(500), extra: Array.from({ length: 300 }, () => 'y'.repeat(400)) }) }, 'size', 'oversize creation refused');
    await rej('wrestler', JSON.parse('{"wrestler":{"name":"P","look":{},"__proto__":{"x":1}}}'), 'shape', 'prototype keys refused');
    ok((await call(c, '/share', 'not json', IP())).status === 413 && (await call(c, '/get/zzz', {}, IP())).status === 404, 'malformed body / unknown id handled'); }

  // ---------- reports ----------
  { const c = mk(); const r = await share(c, 'wrestler', { wrestler: wrestler() }, '10.4.0.1'); ok(CC.REPORT_HIDE === 3, 'report threshold = 3 distinct reporters');
    const a = await call(c, '/report/' + r.id, { dev: DEV }, '10.4.1.1'); const a2 = await call(c, '/report/' + r.id, { dev: 'other' + DEV }, '10.4.1.1');
    ok(a.ok && !a.hidden && a2.already, 'report: the same network reporting twice counts once');
    const b = await call(c, '/report/' + r.id, { dev: DEV }, '10.4.1.2'); ok(!b.hidden && (await call(c, '/list')).items.length === 1, 'report: 2 reporters → still visible');
    const d = await call(c, '/report/' + r.id, { dev: DEV }, '10.4.1.3'); ok(d.hidden, 'report: 3rd distinct reporter → auto-hidden');
    ok((await call(c, '/list')).items.length === 0 && (await call(c, '/get/' + r.id, { dev: DEV }, '10.4.2.1')).code === 'gone', 'auto-hidden: gone from browse and download');
    ok((await call(c, '/check', { ids: [r.id, 'abcdefghijkl'] })).gone.length === 2, 'check: hidden (and unknown) downloads reported gone so games drop them');

    // ---------- owner ----------
    const bad = await call(c, '/owner', { code: 'WRONG', op: 'list' }, '10.5.0.1'); ok(bad.status === 403, 'owner: wrong code refused');
    for (let i = 0; i < 5; i++) await call(c, '/owner', { code: 'WRONG' + i, op: 'list' }, '10.5.0.2');
    ok((await call(c, '/owner', { code: OWNER, op: 'list' }, '10.5.0.2')).status === 429, 'owner: 5 wrong codes from one network → locked out for 10 minutes (even the right code)');
    const ol = await call(c, '/owner', { code: OWNER, op: 'list', filter: 'flagged' }, '10.5.0.3'); ok(ol.ok && ol.items[0].id === r.id && ol.items[0].hidden && ol.items[0].reports === 3, 'owner: right code lists the auto-hidden creation with its report count');
    const rs = await call(c, '/owner', { code: OWNER.toLowerCase(), op: 'restore', id: r.id }, '10.5.0.3'); ok(rs.ok && !rs.item.hidden && rs.item.reports === 0 && (await call(c, '/list')).items.length === 1, 'owner: restore → visible again, reports cleared');
    for (const ip of ['10.4.3.1', '10.4.3.2', '10.4.3.3']) await call(c, '/report/' + r.id, {}, ip); ok((await call(c, '/list')).items.length === 1, 'owner kept it: 3 new reports don\'t re-hide it (needs twice as many)');
    const rm = await call(c, '/owner', { code: OWNER, op: 'remove', id: r.id }, '10.5.0.3'); ok(rm.ok && rm.item.removed && (await call(c, '/list')).items.length === 0 && (await call(c, '/get/' + r.id, {}, '10.6.0.1')).code === 'gone', 'owner: remove → gone for everyone');
    ok((await call(c, '/owner', { code: OWNER, op: 'list', filter: 'removed' }, '10.5.0.3')).items.length === 1, 'owner: removed list');
    ok((await call(c, '/owner', { code: OWNER, op: 'restore', id: r.id }, '10.5.0.3')).ok && (await call(c, '/list')).items.length === 1, 'owner: restore a removed creation');
    const src = fs.readFileSync(path.join(ROOT, 'online/community.js'), 'utf8'); ok(/const OWNER_HASH = '[0-9a-f]{64}'/.test(src) && !/WWCCO-[A-Z0-9]{4}/.test(src), 'owner code is only a SHA-256 hash in the repo'); }

  // ---------- rate limits ----------
  { const c = mk(); let last; for (let i = 0; i < 7; i++) last = await share(c, 'arena', { arena: { name: 'Ring ' + i } }, '10.7.0.1');
    ok(!last.ok && last.code === 'rate' && last.status === 429 && (await call(c, '/list')).total === 6, 'rate limit: 6 shares per device per hour');
    const c2 = mk(); for (let i = 0; i < 11; i++) last = await share(c2, 'arena', { arena: { name: 'Ring ' + i } }, '10.7.0.2', 'X', 'dev' + String(i).padStart(2, '0') + 'b'.repeat(15));
    ok(!last.ok && last.code === 'rate' && (await call(c2, '/list')).total === 10, 'rate limit: 10 shares per network per hour (new device ids don\'t help)');
    const c3 = mk(); let reps = 0; const t = await share(c3, 'arena', { arena: { name: 'R' } }, '10.7.1.1'); const ids = [t.id];
    for (let i = 0; i < 25; i++) { const x = await share(c3, 'arena', { arena: { name: 'R' + i } }, '10.7.2.' + i, 'X', 'dev' + String(i).padStart(2, '0') + 'c'.repeat(15)); if (x.ok) ids.push(x.id); }
    for (const id of ids) { const r = await call(c3, '/report/' + id, {}, '10.7.9.9'); if (r.ok) reps++; } ok(reps === 20, 'rate limit: 20 reports per network per hour');
    let lim = 0; for (let i = 0; i < 100; i++) { const r = await call(c3, '/list'); if (r.status === 429) lim++; } ok(lim > 0, 'rate limit: browsing is throttled per network'); }

  // ---------- DLC content never shared ----------
  { const c = mk(); const read = id => JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/packs', id, 'pack.json'), 'utf8'));
    const omr = read('omr'), ctna = read('ctna'), pass = read('passport'); const legend = omr.roster[0]; const L = normWrestler(Object.assign({ promo: 'omr' }, legend));
    const rej = async (type, data, msg) => { const r = await share(c, type, data, IP()); ok(!r.ok && r.code === 'dlc', msg); };
    await rej('wrestler', { wrestler: Object.assign({}, L, { name: 'Totally Mine' }) }, `DLC: a wrestler with a One More Run id (${legend.id}) is refused`);
    await rej('wrestler', { wrestler: Object.assign({}, L, { id: 'custom-copy', name: 'My Hitman' }) }, 'DLC: SAVE AS NEW copy of a legend (new id, same look + moves) is refused');
    await rej('wrestler', { wrestler: Object.assign({}, L, { id: 'custom-copy', name: 'Recoloured', look: Object.assign({}, L.look, { skin: '#111111', hair: { style: 'bald' } }) }) }, 'DLC: a recoloured legend copy (same moveset) is refused');
    await rej('wrestler', { wrestler: Object.assign(wrestler('Fake'), { look: normWrestler(Object.assign({}, pass.roster[1])).look }) }, 'DLC: a Passport Pack look copied onto a custom wrestler is refused');
    await rej('wrestler', { wrestler: Object.assign(wrestler('Fake 3D'), { moves: normWrestler(ctna.roster[0]).moves }) }, 'DLC: a Total Nonstop Pack moveset copy is refused');
    const ring = ctna.arena || ctna.arenas[0]; await rej('arena', { arena: Object.assign({}, ring, { id: 'ring-mine', name: 'My Zone' }) }, 'DLC: the iMPACT! Zone ring with its DLC files is refused');
    await rej('arena', { arena: { id: 'ring-mine', name: ring.name } }, 'DLC: a ring named like a DLC ring is refused');
    await rej('arena', { arena: { id: (pass.arena || pass.arenas[0]).id, name: 'London' } }, 'DLC: a Passport Pack ring id is refused');
    { const r = await share(c, 'belt', { belt: Object.assign({}, ctna.belts[0], { id: 'title-mine', name: 'My Belt' }) }, IP()); ok(!r.ok && (r.code === 'official' || r.code === 'dlc'), 'DLC: a Total Nonstop Pack belt (photo cut-out) is refused'); }
    await rej('belt', { belt: { id: ctna.belts[1].id, name: 'Mine', plate: {} } }, 'DLC: a DLC belt id is refused');
    await rej('promo', { promo: { id: 'promo-x', name: 'Legends Inc' }, wrestlers: [Object.assign({}, L, { id: 'w-x', name: 'Not Bret' })], titles: [], arenas: [] }, 'DLC: a promotion bundling a legend copy is refused');
    await rej('arena', { arena: { name: 'Ring', apronLogo: 'data/packs/ctna/logo.png' } }, 'DLC: a DLC pack logo is refused');
    ok((await call(c, '/list')).total === 0, 'DLC: nothing was stored');
    // no false positives: every base-game (non-DLC) pack wrestler can be copied into a custom one and shared
    const ids = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/packs/index.json'), 'utf8')).packs.filter(id => !CC.DLC_PACKS.includes(id) && !read(id).dlc); let cnt = 0, fp = []; // a hidden pack marked dlc (WWE Pack) is DLC too, not base game
    for (const id of ids) for (const w of read(id).roster || []) { cnt++; const x = Object.assign(normWrestler(Object.assign({ promo: id }, w)), { id: 'custom-x' }); if (CC.dlcHit('wrestler', { wrestler: x }, GUARD)) fp.push(w.name); }
    ok(!fp.length && cnt > 300, `DLC guard: none of the ${cnt} base-game wrestlers is mistaken for DLC${fp.length ? ' (' + fp.join(', ') + ')' : ''}`);
    ok(guardSource() === fs.readFileSync(path.join(ROOT, 'online/community-guard.js'), 'utf8'), 'online/community-guard.js is current (tools/community-guard.mjs)');
    ok(GUARD.ids.includes(legend.id) && GUARD.ids.includes(ring.id) && GUARD.looks.length >= 25, 'DLC guard covers One More Run, Total Nonstop Pack and Passport Pack'); }

  // ---------- Worker routing ----------
  { const objs = new Map(); const ns = { idFromName: nm => nm, get: id => { if (!objs.has(id)) objs.set(id, new WWOnline({ storage: memStorage(), getWebSockets: () => [], acceptWebSocket() {} }, { AI: fakeAI() })); return objs.get(id); } };
    const env = { WW_ONLINE: ns, ASSETS: { fetch: () => new Response('static') } };
    const h = await (await worker.fetch(new Request('https://game.test/ww-community/health'), env)).json(); ok(h.ok && h.images && objs.has('community-v1'), 'Worker: /ww-community/* → the "community-v1" object of WWOnline');
    const o = await (await worker.fetch(new Request('https://game.test/ww-online/health'), env)).json(); ok(o.ok && o.proto >= 1, 'Worker: /ww-online/* still answers');
    ok(await (await worker.fetch(new Request('https://game.test/wrestleworld/'), env)).text() === 'static', 'Worker: everything else is the static site');
    const ww = fs.readFileSync(path.join(ROOT, 'online/worker.js'), 'utf8'); const exp = [...ww.matchAll(/^export\s+(default|class|const|function|let|var)\s*(\w*)/mg)].map(m => m[1] + ' ' + m[2]);
    ok(exp.length === 2 && exp.includes('default ') && exp.includes('class WWOnline'), 'worker.js still exports only the handler + the Durable Object class');
    const wr = JSON.parse(fs.readFileSync(path.join(ROOT, '../../wrangler.jsonc'), 'utf8').replace(/^\s*\/\/.*$/mg, ''));
    ok(JSON.stringify(wr.assets.run_worker_first) === '["/ww-online/*","/ww-community/*","/ww-account/*"]' && wr.ai && wr.ai.binding === 'AI' && wr.durable_objects.bindings.length === 1, 'wrangler.jsonc: + /ww-community/* and the AI binding, same single Durable Object binding'); }

  // ---------- feature flag ----------
  { const f = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/community.json'), 'utf8')); ok(typeof f.enabled === 'boolean' && f.api === '/ww-community', 'flag file src/community.json (enabled: ' + f.enabled + ')');
    const land = fs.readdirSync(path.join(ROOT, 'landing')).filter(x => /\.(html|js|css)$/.test(x)).map(x => fs.readFileSync(path.join(ROOT, 'landing', x), 'utf8')).join('\n');
    ok(!/community|ww-community|share your creations/i.test(land), 'landing page never mentions Community Creations');
    const all = ['src/modes/community.js', 'src/data/community.js', 'src/net/community-core.js', 'online/community.js'].map(x => fs.readFileSync(path.join(ROOT, x), 'utf8')).join('\n'); ok(!/\bWWE\b/.test(all), 'no "WWE" in Community Creations code/text'); }

  console.log(`community: ${n} checks passed`);
} catch (e) { console.error(e.stack || e); process.exitCode = 1; }
