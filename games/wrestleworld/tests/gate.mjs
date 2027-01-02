// Launch gate test (owner 2026-12-29: not playable on the public site before Fri Jan 22, 2027 5:00 PM ET).
// Builds into temp site dirs with WW_MODE / WW_NOW and checks what /wrestleworld/ and the private owner path contain.
//   node tests/gate.mjs               full matrix (temp dirs, never touches site/)
//   node tests/gate.mjs --check-site  checks the real ../../site against launch.json right now (used by the launch workflow)
import fs from 'fs'; import os from 'os'; import path from 'path'; import { execFileSync } from 'child_process';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const L = JSON.parse(fs.readFileSync(path.join(ROOT, 'launch.json'), 'utf8')); const OWN = L.owner_path;
let n = 0; const ok = (c, m) => { if (!c) throw new Error('FAILED: ' + m); n++; console.log('  ✓', m); };
const ex = (...p) => fs.existsSync(path.join(...p)); const rd = (...p) => fs.readFileSync(path.join(...p), 'utf8');
function walk(d, out = []) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p, out); else out.push(p); } return out; }

function checkPre(site, tag) { const P = path.join(site, 'wrestleworld');
  ok(ex(P, 'index.html') && /id="count"/.test(rd(P, 'index.html')), `${tag}: /wrestleworld/ is the landing page (countdown)`);
  for (const f of ['main.js', 'engine', 'modes', 'render', 'data', 'ai', 'audio', 'input', 'css']) ok(!ex(P, f), `${tag}: no game file /wrestleworld/${f}`);
  ok(!walk(P).some(f => /\.js$/.test(f) && !/\/wrestleworld\/(about\/)?((landing|sw|account)\.js|acct\/(account|community)-core\.js)$/.test(f)), `${tag}: only landing.js, sw.js and the account page (account.js + the shared account rules in acct/) are public — no game code`);
  ok(/id="acct-signup"/.test(rd(P, 'index.html')) && ex(P, 'account.js') && ex(P, 'acct/account-core.js'), `${tag}: Create account / Sign in on the landing page (pre-launch accounts, 2026-12-30)`);
  const sw = rd(P, 'sw.js'); ok(/PRE-LAUNCH/.test(sw) && !/addAll/.test(sw), `${tag}: public service worker is the pre-launch one (caches no game files, clears old game caches)`);
  const man = JSON.parse(rd(P, 'manifest.webmanifest')); ok(man.start_url === './' && man.scope === './', `${tag}: Home Screen manifest opens /wrestleworld/ (landing now, game at launch)`);
  const html = rd(P, 'index.html');
  ok(/<meta name="robots" content="noindex,nofollow">/.test(html), `${tag}: landing is noindex`);
  ok(/og:image" content="https:\/\/game\.cable-tv\.workers\.dev\/wrestleworld\/assets\/og-image\.jpg"/.test(html) && ex(P, 'assets/og-image.jpg') && /twitter:card/.test(html), `${tag}: OG/Twitter tags with og-image.jpg`);
  ok(/FREE TO PLAY/.test(html) && /Fri Jan 22, 2027/.test(html) && /\$2\.25/.test(html), `${tag}: free to play, launch date, DLC price`);
  ok(!/\bWWE\b/i.test(html) && !/download/i.test(html) && !/crypto|bitcoin|wallet/i.test(html), `${tag}: no WWE, no download links, no crypto`);
  ok(!walk(P).some(f => /\.(html|js|json|webmanifest|css)$/.test(f) && rd(f).includes(OWN)), `${tag}: owner path appears in no public file`);
  for (const id of ['tna', 'mlw', 'nwa', 'roh', 'aew', 'gcw']) { const pk = JSON.parse(rd(ROOT, 'src/data/packs', id, 'pack.json'));
    const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const missing = pk.roster.filter(w => !html.includes('>' + esc(w.name) + '<')); ok(!missing.length, `${tag}: all ${pk.roster.length} ${id.toUpperCase()} wrestlers listed` + (missing.length ? ' — missing ' + missing.slice(0, 5).map(w => w.name).join(', ') : ''));
    for (const b of pk.belts) ok(html.includes(esc(b.name)), `${tag}: ${b.name} shown`); }
  const omr = JSON.parse(rd(ROOT, 'src/data/packs/omr/pack.json')); ok(omr.roster.every(w => html.includes(w.name.replace(/&/g, '&amp;').replace(/'/g, "'"))), `${tag}: all ${omr.roster.length} One More Run legends listed (name + year)`);
  checkOwner(site, tag); }
function checkOwner(site, tag) { const O = path.join(site, OWN);
  ok(ex(O, 'main.js') && ex(O, 'engine') && ex(O, 'data/packs/index.json'), `${tag}: game built to the private owner path`);
  ok(/noindex,nofollow/.test(rd(O, 'index.html')), `${tag}: owner path is noindex`);
  ok(/registration\.scope/.test(rd(O, 'sw.js')), `${tag}: owner path service worker caches under its own scope`); }
function checkLive(site, tag) { const P = path.join(site, 'wrestleworld');
  ok(ex(P, 'main.js') && ex(P, 'engine') && /type="module" src="\.\/main\.js"/.test(rd(P, 'index.html')), `${tag}: /wrestleworld/ is the playable game`);
  ok(/addAll/.test(rd(P, 'sw.js')) && /ww27-\|wwl:/.test(rd(P, 'sw.js')), `${tag}: game service worker (clears the landing cache)`);
  ok(ex(P, 'about/index.html') && /href="\.\.\/"/.test(rd(P, 'about/index.html')), `${tag}: landing kept at /wrestleworld/about/ with Play now -> the game`);
  ok(!walk(P).some(f => /\.(html|js|json|webmanifest)$/.test(f) && rd(f).includes(OWN)), `${tag}: owner path appears in no public file`);
  checkOwner(site, tag); }

const build = (site, env) => execFileSync(process.execPath, [path.join(ROOT, 'tools/build.mjs')], { env: Object.assign({}, process.env, { WW_SITE: site }, env), encoding: 'utf8' });
try {
  if (process.argv.includes('--check-site')) { const site = path.resolve(ROOT, '../../site'); const now = new Date(process.env.WW_NOW || Date.now());
    const live = L.mode === 'live' || (L.mode === 'auto' && now >= new Date(L.launch)); (live ? checkLive : checkPre)(site, 'site/' + (live ? ' (live)' : ' (pre-launch)'));
  } else {
    ok(/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?Z$/.test(L.launch) && new Date(L.launch).toISOString() === '2027-01-22T22:00:00.000Z', 'launch.json: Fri Jan 22, 2027 5:00 PM ET = 22:00Z');
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wwgate-'));
    const S = name => { const d = path.join(tmp, name); fs.mkdirSync(d); return d; };
    let s = S('a'); build(s, { WW_MODE: 'auto', WW_NOW: '2027-01-22T21:59:59Z' }); checkPre(s, 'auto, 1 s before launch');
    s = S('b'); build(s, { WW_MODE: 'auto', WW_NOW: '2027-01-22T22:00:00Z' }); checkLive(s, 'auto, at launch');
    s = S('c'); build(s, { WW_MODE: 'live', WW_NOW: '2026-12-29T12:00:00Z' }); checkLive(s, 'live (forced, early)');
    s = S('d'); build(s, { WW_MODE: 'prelaunch', WW_NOW: '2027-02-01T00:00:00Z' }); checkPre(s, 'prelaunch (held after launch)');
    // a live build over a pre-launch one (what the launch workflow does) and back again leaves no stale files
    s = S('e'); build(s, { WW_MODE: 'prelaunch' }); build(s, { WW_MODE: 'live' }); checkLive(s, 'prelaunch -> live'); build(s, { WW_MODE: 'prelaunch' }); checkPre(s, 'live -> prelaunch');
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  console.log(`gate: ${n} passed`);
} catch (e) { console.error(e.message); process.exitCode = 1; }
