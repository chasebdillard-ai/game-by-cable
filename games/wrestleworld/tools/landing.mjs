// Pre-launch landing page for /wrestleworld/ (owner 2026-12-29). Called by tools/build.mjs.
// Static HTML: rosters, champions (titles as aired) and the One More Run legends are rendered here at build time straight
// from the pack data in src/data/packs, so the page never needs the game code. Files: landing/ (template, css, js, sw,
// manifest, shots/ = real in-game screenshots) + a few src/assets (logo, icons, og-image).
// Rules: never WWE; legends listed by name + year only (no company names/logos); no download links; noindex until the owner announces.
import fs from 'fs'; import path from 'path';
import { PACKS } from '../src/data/dlc.js';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SRC = path.join(ROOT, 'src'), LAND = path.join(ROOT, 'landing');
export const PROMOS = ['tna', 'mlw', 'nwa', 'roh', 'aew', 'gcw'];
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pack = id => JSON.parse(fs.readFileSync(path.join(SRC, 'data/packs', id, 'pack.json'), 'utf8'));
const byName = (a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });

function holderText(p, belt, names) { const hs = belt.holders || []; if (!hs.length) return 'Vacant';
  const team = (p.teams || []).find(t => t.members.length === hs.length && hs.every(h => t.members.includes(h)));
  const who = hs.map(h => names[h] || h); const list = who.length > 2 ? who.slice(0, -1).join(', ') + ' & ' + who.slice(-1) : who.join(' & ');
  return team && hs.length > 1 ? `${team.name} (${list})` : list; }

export function rosterData() {
  return PROMOS.map(id => { const p = pack(id); const names = Object.fromEntries(p.roster.map(w => [w.id, w.name])); const logoFile = path.join(SRC, 'data/packs', id, 'logo.png'); const hasLogo = fs.existsSync(logoFile);
    const champ = {}; for (const b of p.belts || []) for (const h of b.holders || []) (champ[h] = champ[h] || []).push(b.short || b.name);
    const belts = (p.belts || []).map(b => ({ name: b.name, holder: holderText(p, b, names), women: !!b.women, team: (b.teamSize || 1) > 1 }));
    const roster = p.roster.map(w => ({ name: w.name, gender: w.gender, champ: champ[w.id] || null })).sort(byName);
    return { id, name: p.name, short: p.short || id.toUpperCase(), logo: hasLogo ? `promos/${id}.png` : null, asOf: p.asOf, belts, roster, srcLogo: hasLogo ? logoFile : null };
  });
}
// ---- Accounts + DLC store on the landing page (owner 2026-12-30: "allow people to create their accounts and purchase any DLC packs now, that
// way they're able to play as soon as launch happens"). Same /ww-account/* server + Keep me signed in cookie as the game. landing/account.js does
// sign up / in / recovery, the buy buttons (signed-in players only), free claims and code redeeming; ACCT_DATA = what it needs, from the
// same sources the game reads (src/data/dlc.js PACKS, src/store.json), so names/prices/dates never drift. Shared code copied to acct/.
const PACK_ORDER = ['omr', 'passport', 'ctna', 'dlc3'];
// Total Nonstop Pack card spells out its contents (owner 2026-12-30, "include both Abyss'"): "Team 3D (Brother Ray & Brother Devon, TNA 2007),
// Rampage Jackson (TNA 2013), Abyss (TNA 2005) and Abyss (TNA 2010)" — teams with their members, then every other wrestler by his own name
// (two versions of one wrestler are two wrestlers, listed separately)
function whoList(pk) { const byId = new Map((pk.roster || []).map(w => [w.id, w])); const strip = n => n.replace(/\s*\([^)]*\)\s*$/, '');
  const inTeam = new Set((pk.teams || []).flatMap(t => t.members));
  const out = (pk.teams || []).map(t => { const m = t.name.match(/^(.*?)\s*\(([^)]*)\)\s*$/); const names = t.members.map(id => byId.get(id)).filter(Boolean).map(w => strip(w.name));
    return (m ? m[1] : t.name) + ' (' + names.join(' & ') + (m ? ', ' + m[2] : '') + ')'; });
  for (const w of pk.roster || []) if (!inTeam.has(w.id)) out.push(w.name);
  return out.length > 1 ? out.slice(0, -1).join(', ') + ' and ' + out.slice(-1) : out.join(''); }
export function packCards() {
  const S = JSON.parse(fs.readFileSync(path.join(SRC, 'store.json'), 'utf8'));
  return PACK_ORDER.map(id => { const P = PACKS[id]; const pk = pack(id); const w = (pk.roster || []).length, b = (pk.belts || []).length, ring = !!(pk.arena || (pk.arenas || []).length);
    const bits = [w ? w + (id === 'omr' ? ' legends' : ' wrestlers') : '', b ? b + (b === 1 ? ' championship' : ' championships') : '', ring ? 'a new ring' : ''].filter(Boolean);
    const what = bits.length > 2 ? bits.slice(0, -1).join(', ') + ' and ' + bits.slice(-1) : bits.join(' and ');
    // Total Nonstop Pack card names its wrestlers, its classic championships and its ring (owner 2026-12-30, both Abyss versions)
    const A = pk.arena || (pk.arenas || [])[0] || {};
    const bn = (pk.belts || []).map(x => x.name.replace(/^TNA\s+/, '').replace(/\s+Championship\b.*$/, ''));
    const who = id === 'ctna' ? ' ' + whoList(pk) + '. ' + b + ' classic TNA championships (' + (bn.length > 1 ? bn.slice(0, -1).join(', ') + ' and ' + bn.slice(-1) : bn.join('')) + ') and the ' + (A.name || 'iMPACT! Zone (2007)') + ' six-sided ring.' : '';
    const price = P.free ? 'FREE' : (id === 'omr' ? S.price : ((S.packs || {})[id] || {}).price || P.price);
    let tag, when;
    if (id === 'omr') { tag = 'ON SALE NOW · ' + price; when = 'Playable when the game opens.'; }
    else if (P.free && P.releaseAt) { tag = 'FREE · FROM ' + P.releaseLabel.toUpperCase(); when = 'Claim it free from ' + P.releaseLabel + '.'; }
    else if (P.free) { tag = 'FREE · CLAIM NOW'; when = 'Ready when the game opens.'; }
    else { tag = 'PRE-ORDER · ' + price; when = 'Unlocks ' + P.releaseLabel + '.'; }
    return `      <article class="pack" data-pack="${id}"${P.free ? ' data-free' : ''}>
        <div class="pack-top"><h4>${esc(P.name)}</h4><span class="pill ${P.free ? 'free' : 'dlc'}">${esc(tag)}</span></div>
        <p class="pack-what">${esc(what.charAt(0).toUpperCase() + what.slice(1))}${id === 'ctna' ? ':' : '.'}${esc(who)} ${esc(when)}</p>
        <div class="pack-act" data-pack-act="${id}"><span class="pack-status">Sign in to ${P.free ? 'claim' : 'buy'}.</span></div>
      </article>`; }).join('\n');
}
export function acctData(launch, label) {
  const S = JSON.parse(fs.readFileSync(path.join(SRC, 'store.json'), 'utf8'));
  const packs = Object.fromEntries(PACK_ORDER.map(id => { const P = PACKS[id]; const c = id === 'omr' ? { sales: S.mode === 'live' ? 'live' : S.mode === 'auto' ? 'auto' : 'off', opens: S.mode === 'auto' ? S.launch : '', checkout_url: S.checkout_url, price: S.price } : ((S.packs || {})[id] || {});
    return [id, { name: P.name, free: !!P.free, prefix: P.prefix || '', releaseAt: P.releaseAt || '', releaseLabel: P.releaseLabel || '', price: P.free ? '' : (c.price || P.price || ''), checkout: P.free ? '' : (c.checkout_url || ''), sales: P.free ? 'off' : (S.mode === 'off' ? 'off' : (c.sales || 'off')), opens: P.free ? '' : (c.opens || (c.sales === 'auto' ? S.launch : '')) }]; }));
  return JSON.stringify({ launch, label, packs }).replace(/</g, '\\u003c');
}
export function legendData() { const p = pack('omr'); return p.roster.map(w => ({ name: w.name, nick: w.nick || '', manager: !!w.manager })); }

const SHOTS = [
  ['title-podium', 'Title match — the TNA World Championship waits on the ringside podium'],
  ['battle-royal', 'Over-the-Top-Rope Battle Royal — six men, one winner'],
  ['steel-cage', 'Steel Cage — escape through the door or over the top'],
  ['chamber', 'Chamber of Elimination — pods open on a timer'],
  ['warcage', 'WarCage — two rings under one roofed cage'],
  ['baseball-ladder', 'Ladder match at a baseball stadium'],
  ['cruise-ship', 'Main event on the top deck of a cruise ship'],
  ['tag-title', 'Tag team title match — legal man in, partner on the apron'],
  ['podium-closeup', 'The real belt on the podium while the champion fights'],
  ['sprites-closeup', 'Hand-matched pixel wrestlers, timed grapples'],
  ['backyard-barbed', 'Backyard deathmatch with barbed-wire ropes'],
];

function rosterHTML(R) {
  const tabs = R.map((p, i) => `<button class="tab" role="tab" id="t-${p.id}" aria-controls="p-${p.id}" aria-selected="${i === 0}" data-p="${p.id}">${p.logo ? `<img src="${p.logo}" alt="" width="40" height="24" loading="lazy">` : ''}<span>${esc(p.short)}</span></button>`).join('');
  const panels = R.map((p, i) => {
    const belts = p.belts.map(b => `<li><span class="bt">${esc(b.name)}</span><span class="bh">${esc(b.holder)}</span></li>`).join('');
    const group = (label, ws) => ws.length ? `<h4>${label} <small>${ws.length}</small></h4><ul class="names">${ws.map(w => `<li${w.champ ? ' class="champ"' : ''}>${esc(w.name)}${w.champ ? `<em title="${esc(w.champ.join(', '))}">${esc(w.champ.join(' · '))}</em>` : ''}</li>`).join('')}</ul>` : '';
    return `<section class="panel" role="tabpanel" id="p-${p.id}" aria-labelledby="t-${p.id}"${i ? ' data-hide' : ''}>
  <header class="ph">${p.logo ? `<img src="${p.logo}" alt="${esc(p.name)} logo" height="44" loading="lazy">` : ''}<div><h3>${esc(p.name)}</h3><p>${p.roster.length} wrestlers · ${p.belts.length} championships</p></div></header>
  <div class="champs"><h4>Current champions <small>titles as aired</small></h4><ul>${belts}</ul></div>
  <div class="roster">${group('Men', p.roster.filter(w => w.gender !== 'f'))}${group('Women', p.roster.filter(w => w.gender === 'f'))}</div>
</section>`; }).join('\n');
  return { tabs, panels };
}

export function buildLanding(out, { launch, label, live }) {
  const R = rosterData(), LG = legendData();
  fs.mkdirSync(out, { recursive: true }); for (const d of ['assets', 'shots', 'promos']) fs.mkdirSync(path.join(out, d), { recursive: true });
  for (const f of ['landing.css', 'landing.js', 'account.js']) fs.copyFileSync(path.join(LAND, f), path.join(out, f));
  fs.mkdirSync(path.join(out, 'acct'), { recursive: true }); for (const f of ['account-core.js', 'community-core.js']) fs.copyFileSync(path.join(SRC, 'net', f), path.join(out, 'acct', f)); // the game's own account rules (password stretching, username checks)
  if (!live) { fs.copyFileSync(path.join(LAND, 'sw.js'), path.join(out, 'sw.js')); fs.copyFileSync(path.join(LAND, 'manifest.webmanifest'), path.join(out, 'manifest.webmanifest')); }
  for (const f of ['wrestleworld-logo.webp', 'wrestleworld-logo.png', 'wrestleworld-logo-sm.webp', 'og-image.jpg', 'favicon.ico', 'favicon-16.png', 'favicon-32.png', 'apple-touch-icon.png', 'apple-touch-icon-167.png', 'apple-touch-icon-152.png', 'apple-touch-icon-120.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-192.png', 'icon-maskable-512.png'])
    fs.copyFileSync(path.join(SRC, 'assets', f), path.join(out, 'assets', f));
  for (const p of R) if (p.srcLogo) fs.copyFileSync(p.srcLogo, path.join(out, p.logo));
  fs.copyFileSync(path.join(SRC, 'data/packs/omr/logo.png'), path.join(out, 'promos/omr.png'));
  for (const [n] of SHOTS) for (const s of ['', '-s']) fs.copyFileSync(path.join(LAND, 'shots', n + s + '.webp'), path.join(out, 'shots', n + s + '.webp'));
  const total = R.reduce((a, p) => a + p.roster.length, 0), titles = R.reduce((a, p) => a + p.belts.length, 0);
  const { tabs, panels } = rosterHTML(R);
  const gallery = SHOTS.map(([n, c], i) => `<figure><a href="shots/${n}.webp" data-cap="${esc(c)}"><img src="shots/${n}-s.webp" srcset="shots/${n}-s.webp 640w, shots/${n}.webp 1280w" sizes="(min-width: 900px) 33vw, (min-width: 600px) 50vw, 100vw" width="640" height="360" alt="${esc(c)}" loading="${i < 2 ? 'eager' : 'lazy'}" decoding="async"></a><figcaption>${esc(c)}</figcaption></figure>`).join('\n');
  const legends = LG.map(w => `<li>${esc(w.name)}${w.nick ? `<small>${esc(w.nick)}</small>` : ''}</li>`).join('');
  const legendCount = LG.length;
  let html = fs.readFileSync(path.join(LAND, 'index.html'), 'utf8');
  const V = { LAUNCH: launch, LAUNCH_LABEL: esc(label), TOTAL: total, TITLES: titles, PROMO_COUNT: R.length, ROSTER_TABS: tabs, ROSTER_PANELS: panels, GALLERY: gallery, LEGENDS: legends, PACK_CARDS: packCards(), ACCT_DATA: acctData(launch, label), LEGEND_COUNT: legendCount, LIVE: live ? 'live' : 'pre', AS_OF: esc(R.map(p => p.asOf).sort().slice(-1)[0] || '') };
  html = html.replace(/\{\{(\w+)\}\}/g, (m, k) => { if (!(k in V)) throw new Error('landing: unknown placeholder ' + k); return String(V[k]); });
  // after launch this page lives at /wrestleworld/about/: manifest, Play now and My purchase point one level up
  if (live) html = html.replace('href="./manifest.webmanifest"', 'href="../manifest.webmanifest"').replace('id="playnow" href="./"', 'id="playnow" href="../"').replaceAll('href="./purchase/"', 'href="../purchase/"');
  fs.writeFileSync(path.join(out, 'index.html'), html);
  return { total, titles, legends: legendCount };
}
