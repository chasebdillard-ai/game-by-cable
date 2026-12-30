// Community Creations in the browser (iPhone landscape, headless Chromium). The REAL server code (online/community.js) runs
// in-process behind Playwright's request routing for /ww-community/*, with a fake Workers AI binding.
// Flow: SHARE from the wrestler editor -> Browse (newest / top / search / type) -> DOWNLOAD -> the creation shows up in the
// Exhibition picker with "★ by <creator>" -> REPORT (+ confirmation) -> auto-hide -> owner tool remove/restore -> a removed
// download disappears from the game -> DLC copies can't be installed or shared -> flag off hides everything.
// Screenshots: $CC_SHOTS (default /workspace/work/ww-community/shots).
import { spawn } from 'child_process'; import fs from 'fs'; import crypto from 'crypto';
import { Community } from '../online/community.js';
import { memStorage, fakeAI } from './community-fakes.mjs';
let pw; try { pw = await import('playwright'); } catch (e) { console.log('community browser: playwright not installed — skipped'); process.exit(0); }
const SHOTS = process.env.CC_SHOTS || '/workspace/work/ww-community/shots'; fs.mkdirSync(SHOTS, { recursive: true });
const PORT = +(process.env.WW_PORT || 8131);
const srv = spawn(process.execPath, ['tools/serve.mjs', String(PORT), 'src'], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 700));
const OWNER = 'TEST-OWNER-CODE-1234'; const C = new Community(memStorage(), { AI: fakeAI() }, { ownerHash: crypto.createHash('sha256').update('ww-cc-owner-v1|' + OWNER).digest('hex') });
const node = async (p, body, ip = '10.0.0.9') => { const r = await C.handle(new Request('https://x/ww-community' + p, body ? { method: 'POST', headers: { 'cf-connecting-ip': ip }, body: JSON.stringify(body) } : { headers: { 'cf-connecting-ip': ip } }), new URL('https://x/ww-community' + p)); return r.json(); };
const b = await pw.chromium.launch(); const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
await ctx.route('**/ww-community/**', async route => { const q = route.request(); const u = new URL(q.url()); const r = await C.handle(new Request('https://x' + u.pathname + u.search, { method: q.method(), headers: { 'cf-connecting-ip': '10.1.1.1', 'content-type': 'application/json' }, body: q.method() === 'POST' ? q.postData() : undefined }), new URL('https://x' + u.pathname + u.search)); await route.fulfill({ status: r.status, contentType: 'application/json', body: await r.text() }); });
await ctx.route('https://raw.githubusercontent.com/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' }));
const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(String(e)));
let n = 0; const ok = (c, m) => { if (!c) throw new Error('FAIL: ' + m); n++; console.log('  ✓ ' + m); };
const shot = async f => { await pg.waitForTimeout(250); await pg.screenshot({ path: SHOTS + '/' + f }); console.log('    → ' + SHOTS + '/' + f); };
const go = async fn => { await pg.evaluate(fn); await pg.waitForTimeout(300); };
try {
  console.log('community browser tests (iPhone landscape)');
  // other players' creations already on the server
  const look = (skin, hair, c1, c2) => ({ build: 'muscle', skin, hair: { style: hair, c1: '#1a1a1a' }, top: { style: 'none' }, bottom: { style: 'trunks', c1, c2, pattern: 'stripe' }, boots: { style: 'tall', c1, c2 }, knees: { style: 'pads', c1, c2 } });
  const dv = i => 'devseed' + String(i).padStart(13, '0');
  const s1 = await node('/share', { type: 'wrestler', by: 'LuchaFan', dev: dv(1), data: { wrestler: { id: 'custom-neon-viper', name: 'Neon Viper', nick: 'The Serpent', gender: 'm', heightCm: 185, weightKg: 98, style: 'Luchador', look: Object.assign(look('#c99068', 'mohawk', '#2aa84a', '#ffd23c'), { face: { style: 'luchamask', c1: '#2aa84a', c2: '#ffd23c', c3: '#141414' } }), moves: {} } } }, '10.2.0.1');
  const s2 = await node('/share', { type: 'arena', by: 'RingRat', dev: dv(2), data: { arena: { id: 'ring-thunder', name: 'Thunder Dome', sides: 6, mat: '#1f48c8', apron: '#141414', apronText: 'THUNDER', apronTextColor: '#ffd23c', ropes: ['#ffd23c', '#ffd23c', '#ffd23c'], posts: '#3a3a3a', floor: '#2a2630' } } }, '10.2.0.2');
  const s3 = await node('/share', { type: 'belt', by: 'GoldSmith', dev: dv(3), data: { belt: { id: 'title-neon', name: 'Neon Heavyweight Title', plate: { shape: 'shield', w: 1, h: 1, color: '#cfd6de', edge: '#6a7480', inner: '#eef2f6' }, layers: [{ kind: 'ring', color: '#20d0f0', r: 0.78 }, { kind: 'star', color: '#ff2a8a', r: 0.42 }, { kind: 'text', text: 'NEON', color: '#141414', y: 0.62, size: 0.16 }], sides: { count: 4, shape: 'rect', color: '#cfd6de', edge: '#6a7480', inner: '#20d0f0', gap: 0.1 }, gems: { color: '#20d0f0', count: 5, pattern: 'arc' }, strap: '#141414' } } }, '10.2.0.3');
  const s4 = await node('/share', { type: 'promo', by: 'Booker', dev: dv(4), data: { promo: { id: 'promo-x', name: 'Midnight Wrestling Federation', short: 'MWF', colors: ['#6a1a8a', '#ffd23c'] }, wrestlers: [{ id: 'w1', name: 'Midnight Mauler', look: look('#8a5a3a', 'bald', '#6a1a8a', '#ffd23c'), moves: {} }], titles: [], arenas: [] } }, '10.2.0.4');
  const s5 = await node('/share', { type: 'wrestler', by: 'Kayfabe99', dev: dv(5), data: { wrestler: { id: 'custom-iron', name: 'Iron Duchess', gender: 'f', heightCm: 172, weightKg: 70, style: 'Technician', look: Object.assign(look('#f0c8a0', 'ponytail', '#c8102e', '#141414'), { body: 'f', top: { style: 'sports', c1: '#c8102e', c2: '#141414' } }), moves: {} } } }, '10.2.0.5');
  ok([s1, s2, s3, s4, s5].every(r => r.ok), '5 creations from other players on the server');
  await node('/get/' + s5.id, { dev: dv(9) }, '10.3.0.1'); await node('/get/' + s5.id, { dev: dv(9) }, '10.3.0.2'); await node('/get/' + s2.id, { dev: dv(9) }, '10.3.0.1');

  await pg.goto(`http://localhost:${PORT}/`); await pg.evaluate(() => localStorage.clear()); await pg.reload(); await pg.waitForFunction(() => window.WW && window.WW.play);
  ok(await pg.evaluate(async () => (await import('./data/community.js')).enabled()), 'flag on (src/community.json enabled: true)');
  // the player's own wrestler (with an uploaded chest print)
  const myId = await pg.evaluate(async () => { const S = await import('./data/store.js'); const D = await import('./data/data.js'); const c = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d'); g.fillStyle = '#ffd23c'; g.beginPath(); g.arc(24, 24, 20, 0, 7); g.fill(); g.fillStyle = '#c8102e'; g.font = 'bold 22px sans-serif'; g.textAlign = 'center'; g.fillText('BK', 24, 32);
    const w = D.normWrestler(Object.assign(D.defaultWrestler(), { id: 'custom-blaze-kingston', name: 'Blaze Kingston', nick: 'The Inferno', style: 'Powerhouse', heightCm: 193, weightKg: 118 })); Object.assign(w.look, { build: 'muscle', skin: '#b87a50', hair: { style: 'short', c1: '#141414' }, facial: { style: 'goatee', c1: '#141414' }, bottom: { style: 'trunks', c1: '#c8102e', c2: '#ff8a00', pattern: 'flames' }, boots: { style: 'tall', c1: '#c8102e', c2: '#ff8a00' }, knees: { style: 'pads', c1: '#141414', c2: '#c8102e' }, decals: [{ src: c.toDataURL('image/png'), slot: 'chest', size: 1, kind: 'print' }] });
    S.saveWrestler(w); return w.id; });
  await go(async () => { const ui = await import('./modes/ui.js'); const mm = await import('./modes/menus.js'); const em = await import('./modes/edit/edit-menu.js'); WW.play.m = null; WW.mode = 'menu'; ui.show(mm.ModeSelect); ui.show(em.EditMenu, true); });
  ok(await pg.locator('[data-key="cc"]').count() === 1, 'Edit menu has COMMUNITY CREATIONS');
  await go(async () => { const ui = await import('./modes/ui.js'); const we = await import('./modes/edit/wrestler-editor.js'); ui.show(we.WrestlerEditor('custom-blaze-kingston'), true); });
  ok(await pg.locator('[data-key="share"]').count() === 1, 'wrestler editor has ⬆ SHARE');
  await pg.click('[data-key="share"]'); await pg.waitForSelector('.ccmodal [data-key="ccshare-go"]');
  await pg.fill('[data-key="ccby"]', 'Sh!tKicker'); await pg.click('[data-key="ccshare-go"]'); await pg.waitForFunction(() => /isn.t allowed/.test(document.querySelector('.ccmsg').textContent));
  ok(true, 'share: a profane creator name is refused before anything is stored');
  await pg.fill('[data-key="ccby"]', 'ChaseFan'); await shot('01-share-flow.png');
  await pg.click('[data-key="ccshare-go"]'); await pg.waitForSelector('.ccmodal [data-key="ccshare-ok"]', { timeout: 8000 }); await shot('02-shared-confirmation.png');
  const mine = (await node('/list?q=blaze')).items; ok(mine.length === 1 && mine[0].by === 'ChaseFan' && mine[0].img === 1, 'shared: on the server with creator name + 1 screened picture');
  const stored = await node('/get/' + mine[0].id, {}, '10.9.0.1'); const src = stored.item.data.wrestler.look.decals[0].src; ok(/^data:image\/(webp|png);base64,/.test(src) && src.length < 48000, 'shared picture was re-encoded small client-side (' + src.slice(11, 15) + ', ' + src.length + ' chars)');
  await pg.click('[data-key="ccshare-ok"]');
  // re-sharing a downloaded / official item is refused locally
  ok(await pg.evaluate(async () => { const COM = await import('./data/community.js'); const S = await import('./data/store.js'); return COM.canShare('wrestler', S.DB.wrestlers.find(w => !w.custom)); }) !== null, 'official (pack) wrestlers can\'t be shared as-is');

  // browse
  await go(async () => { const ui = await import('./modes/ui.js'); ui.back(); });
  await pg.evaluate(() => { const b = document.querySelector('[data-key="cc"]'); b.scrollIntoView({ block: 'center' }); b.click(); }); /* last entry: below the fold of the scrolling Edit list on a landscape phone */ await pg.waitForSelector('.cccard'); await pg.waitForTimeout(600);
  ok(await pg.locator('.cccard').count() === 6, 'browse: 6 creations, newest first');
  ok(await pg.locator('.cccard').first().getAttribute('data-key') === 'cc-' + mine[0].id, 'browse: my new share is first (newest)');
  await shot('03-browse.png');
  await pg.click('[data-key="ccs-top"]'); await pg.waitForTimeout(500); ok(await pg.locator('.cccard').first().getAttribute('data-key') === 'cc-' + s5.id, 'browse: MOST DOWNLOADED puts the 2-download wrestler first');
  await pg.click('[data-key="cct-belt"]'); await pg.waitForTimeout(400); ok(await pg.locator('.cccard').count() === 1, 'browse: CHAMPIONSHIPS filter'); await shot('03b-browse-championships.png');
  await pg.click('[data-key="cct-all"]'); await pg.waitForTimeout(400); await pg.fill('[data-key="ccq"]', 'luchafan'); await pg.click('[data-key="ccgo"]'); await pg.waitForTimeout(400);
  ok(await pg.locator('.cccard').count() === 1 && await pg.locator('.cccard').first().getAttribute('data-key') === 'cc-' + s1.id, 'browse: search by creator name');
  await pg.click('.cccard'); await pg.waitForSelector('.ccmodal [data-key="ccdl"]'); await shot('04-creation-detail.png');
  await pg.click('[data-key="ccdl"]'); await pg.waitForTimeout(600);
  const inst = await pg.evaluate(async id => { const S = await import('./data/store.js'); const w = S.DB.wrestlers.find(x => x.cc && x.cc.id === id); return w && { id: w.id, by: w.cc.by, custom: w.custom, name: w.name }; }, s1.id);
  ok(inst && inst.id === 'cc-' + s1.id && inst.by === 'LuchaFan' && inst.custom, 'download: Neon Viper saved as community item cc-<id>, by LuchaFan');
  ok((await node('/list?q=neon')).items.find(i => i.id === s1.id).dl === 1, 'download counted on the server');
  // promotion bundle download
  ok(await pg.evaluate(async id => { const COM = await import('./data/community.js'); const r = await COM.download(id); const S = await import('./data/store.js'); return r.ok && S.DB.promos.some(p => p.id === 'cc-' + id) && S.DB.wrestlers.some(w => w.promo === 'cc-' + id && w.name === 'Midnight Mauler'); }, s4.id), 'download: a promotion arrives with its own wrestler (ids remapped)');
  ok(await pg.evaluate(async id => { const COM = await import('./data/community.js'); await COM.download(id); await COM.download(id.replace(/./, 'z')); const S = await import('./data/store.js'); return S.DB.arenas.some(a => a.id === 'cc-' + id); }, s2.id), 'download: a ring');

  // picker shows it
  await go(async () => { const ui = await import('./modes/ui.js'); const mm = await import('./modes/menus.js'); ui.show(mm.ModeSelect); }); await pg.click('[data-key="exh"]'); await pg.waitForTimeout(300);
  { const rr = await pg.evaluate(async id => { const mm = await import('./modes/menus.js'); const ui = await import('./modes/ui.js'); mm.__exh().arenaId = 'cc-' + id; ui.refresh(); await new Promise(r => setTimeout(r, 200)); const t = [...document.querySelectorAll('.opt')].map(o => o.textContent).join(' | '); return /Thunder Dome( \(6-sided\))? · ★ by RingRat/.test(t) || t; }, s2.id); if (rr !== true) console.log('RING OPTS', rr); ok(rr === true, 'Exhibition Ring choice: the downloaded ring shows as "Thunder Dome · ★ by RingRat"'); }
  await pg.click('[data-key="s00"]'); await pg.waitForTimeout(250); await pg.click('.picker .tab:has-text("CUSTOM")'); await pg.waitForTimeout(500);
  const tags = await pg.evaluate(() => [...document.querySelectorAll('.picker .card')].map(c => c.textContent)); ok(tags.some(t => /Neon Viper.*★ by LuchaFan/.test(t)) && tags.some(t => /Blaze Kingston/.test(t)), 'picker CUSTOM tab: Neon Viper ★ by LuchaFan next to the player\'s own Blaze Kingston');
  await shot('05-picker-downloaded.png');
  await pg.evaluate(() => document.querySelector('.picker').remove());

  // report
  await go(async () => { const ui = await import('./modes/ui.js'); const c = await import('./modes/community.js'); ui.show(c.CommunityHub(), true); }); await pg.waitForSelector('.cccard'); await pg.waitForTimeout(400);
  await pg.click(`[data-key="cc-${s5.id}"]`); await pg.waitForSelector('[data-key="ccreport"]'); await pg.click('[data-key="ccreport"]'); await pg.waitForSelector('[data-key="ccrep-yes"]'); await shot('06-report-ask.png');
  await pg.click('[data-key="ccrep-yes"]'); await pg.waitForSelector('[data-key="ccrep-ok"]'); await shot('07-report-confirmation.png');
  ok(/your report was sent/.test(await pg.locator('.ccmodal').textContent()), 'report: confirmation shown');
  await pg.click('[data-key="ccrep-ok"]');
  await node('/report/' + s5.id, {}, '10.4.0.2'); const h = await node('/report/' + s5.id, {}, '10.4.0.3'); ok(h.hidden, '3 distinct reporters → auto-hidden');
  await go(async () => { const ui = await import('./modes/ui.js'); const c = await import('./modes/community.js'); ui.show(c.CommunityHub(), true); }); await pg.waitForSelector('.cccard'); await pg.waitForTimeout(400);
  ok(await pg.locator(`[data-key="cc-${s5.id}"]`).count() === 0, 'auto-hidden creation is gone from Browse');

  // owner tool
  await pg.click('[data-key="ccowner"]'); await pg.waitForSelector('[data-key="ccown-code"]'); await pg.fill('[data-key="ccown-code"]', 'nope'); await pg.click('[data-key="ccown-go"]'); await pg.waitForTimeout(400);
  ok(/isn.t right/.test(await pg.locator('.ccmsg').textContent()), 'owner tool: wrong code refused');
  await pg.fill('[data-key="ccown-code"]', OWNER); await pg.click('[data-key="ccown-go"]'); await pg.waitForSelector('.ccrow'); await pg.waitForTimeout(300);
  ok(await pg.locator(`.ccrow[data-id="${s5.id}"].hidden`).count() === 1, 'owner tool: lists the auto-hidden creation (3 reports)');
  await shot('08-owner-tool.png');
  await pg.click(`[data-key="ccown-restore-${s5.id}"]`); await pg.waitForTimeout(500); ok((await node('/list')).items.some(i => i.id === s5.id), 'owner tool: RESTORE puts it back for everyone');
  await pg.click('[data-key="ccown-f-all"]'); await pg.waitForSelector(`[data-key="ccown-remove-${s1.id}"]`); await pg.click(`[data-key="ccown-remove-${s1.id}"]`); await pg.waitForTimeout(500);
  ok(!(await node('/list')).items.some(i => i.id === s1.id), 'owner tool: REMOVE takes Neon Viper down for everyone'); await shot('09-owner-tool-removed.png');
  const gone = await pg.evaluate(async id => { const COM = await import('./data/community.js'); const k = await COM.checkGone(); const S = await import('./data/store.js'); return { k, still: S.DB.wrestlers.some(w => w.cc && w.cc.id === id) }; }, s1.id);
  ok(gone.k === 1 && !gone.still, 'a removed creation disappears from games that downloaded it (boot check)');

  // DLC never leaks
  const leak = await pg.evaluate(async () => { const S = await import('./data/store.js'); const D = await import('./data/data.js'); const COM = await import('./data/community.js'); const DLC = S.DLC;
    const omr = S.DB.allPacks.find(p => p.id === 'omr'); const legend = D.normWrestler(Object.assign({ promo: 'omr' }, omr.roster[0])); const lockedBefore = S.DB.locked.length;
    const a = COM.install({ id: 'leakleakleak', type: 'wrestler', by: 'x', data: { wrestler: Object.assign({}, legend, { id: 'custom-mine', name: 'Definitely Not Him' }) } });
    const b2 = COM.install({ id: 'leakleakleak', type: 'wrestler', by: 'x', data: { wrestler: legend } });
    const ring = S.DB.allPacks.find(p => p.id === 'ctna'); const c = COM.install({ id: 'leakleakleak', type: 'arena', by: 'x', data: { arena: Object.assign({}, ring.arena || ring.arenas[0], { id: 'r', name: 'Mine' }) } });
    // a local copy (as if an owner of the DLC made SAVE AS NEW) can't be shared either
    S.saveWrestler(Object.assign({}, legend, { id: 'custom-legend-copy', name: 'Copy Cat' })); const sh = await COM.share('wrestler', S.DB.wrestlers.find(w => w.id === 'custom-legend-copy') || { id: 'custom-legend-copy' }, 'ChaseFan');
    return { a: a.code, b: b2.code, c: c.code, sh: sh.code, owned: DLC.owned('omr'), usable: S.DB.wrestlers.some(w => w.name === legend.name), locked: S.DB.locked.length === lockedBefore }; });
  ok(leak.a === 'dlc' && leak.b === 'dlc' && leak.c === 'dlc', 'DLC: a copied legend (new id or its own id) and the DLC ring can\'t be installed from Community Creations');
  ok(leak.sh === 'dlc' && !(await node('/list?q=copy')).items.length, 'DLC: a local legend copy can\'t be shared (refused before upload)');
  ok(!leak.owned && !leak.usable && leak.locked, 'DLC: One More Run still locked and the legend not usable');

  // flag off
  await go(async () => { const COM = await import('./data/community.js'); COM.setEnabled(false); const ui = await import('./modes/ui.js'); const mm = await import('./modes/menus.js'); const em = await import('./modes/edit/edit-menu.js'); ui.show(mm.ModeSelect); ui.show(em.EditMenu, true); });
  ok(await pg.locator('[data-key="cc"]').count() === 0, 'flag off: no COMMUNITY CREATIONS in Edit');
  await go(async () => { const ui = await import('./modes/ui.js'); const we = await import('./modes/edit/wrestler-editor.js'); ui.show(we.WrestlerEditor('custom-blaze-kingston'), true); });
  ok(await pg.locator('[data-key="share"]').count() === 0, 'flag off: no SHARE button in the editors');
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  console.log(`community browser: ${n} checks passed`);
} catch (e) { console.error(e.stack || e); try { await pg.screenshot({ path: SHOTS + '/fail.png' }); } catch (x) { } if (errs.length) console.error('page errors:', errs); process.exitCode = 1; }
finally { await b.close(); srv.kill(); }
