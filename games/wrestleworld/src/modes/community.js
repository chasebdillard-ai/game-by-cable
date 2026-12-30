// Community Creations screens (owner, Chase 2026-12-29): browse / download other players' wrestlers, rings, championships and
// promotions; share your own (also from every editor's SHARE button); report; owner remove/restore tool.
// Data + network: src/data/community.js. Only reachable when src/community.json "enabled" is true (Edit → COMMUNITY CREATIONS).
import { el } from '../engine/util.js';
import { show, back, btn, toast, refresh, foot, root } from './ui.js';
import * as COM from '../data/community.js';
import { CC } from '../data/community.js';
import { portrait } from './menus.js';
import { drawBelt } from '../render/belt.js';
import { defaultBelt } from '../data/data.js';
import { normLook } from '../render/sprite.js';
import { sfx } from '../audio/audio.js';
const TYPE_TABS = [['all', 'ALL'], ['wrestler', 'WRESTLERS'], ['arena', 'RINGS'], ['belt', 'CHAMPIONSHIPS'], ['promo', 'PROMOTIONS']];
const RULES = 'Everyone can see and download what you share. Names and text are checked automatically for slurs and profanity, and uploaded pictures are checked automatically for nudity and gore. DLC content and official belt photos can\u2019t be shared. Anyone can report a creation; reported creations are hidden.';

// ---------------- previews (drawn from the creation's colours/shapes; uploaded pictures only arrive with the download) ----------------
export function previewCanvas(type, pv, w = 72, h = 88) {
  pv = pv || {};
  if (type === 'wrestler' && pv.look) return portrait({ look: normLook(pv.look) }, w, h);
  const c = el('canvas', { width: w, height: h, class: 'ccprev' }); const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  g.fillStyle = '#0c1426'; g.fillRect(0, 0, w, h);
  if (type === 'belt' && pv.belt) { try { drawBelt(g, Object.assign(defaultBelt(), pv.belt, { image: '', id: '' }), w / 2, h / 2, w * 0.94, { maxH: h * 0.8 }); } catch (e) { } return c; }
  if (type === 'arena' && pv.arena) { const a = pv.arena; const cx = w / 2, top = h * 0.3, bw = w * 0.8;
    g.fillStyle = a.floor || '#2a2630'; g.fillRect(0, h * 0.55, w, h * 0.45); g.fillStyle = a.barricade || '#2b2f3a'; g.fillRect(0, h * 0.86, w, h * 0.14);
    g.fillStyle = a.mat || '#e9e4d8'; g.beginPath(); g.moveTo(cx - bw * 0.36, top); g.lineTo(cx + bw * 0.36, top); g.lineTo(cx + bw / 2, h * 0.58); g.lineTo(cx - bw / 2, h * 0.58); g.closePath(); g.fill();
    g.fillStyle = a.apron || '#141824'; g.fillRect(cx - bw / 2, h * 0.58, bw, h * 0.2);
    if (a.apronText) { g.fillStyle = a.apronTextColor || '#ffd23c'; g.font = `bold ${Math.max(6, Math.round(h * 0.075))}px system-ui`; g.textAlign = 'center'; g.fillText(String(a.apronText).slice(0, 14), cx, h * 0.71); }
    const ropes = Array.isArray(a.ropes) ? a.ropes : ['#d01c28', '#f4f4f4', '#1f48c8']; ropes.slice(0, 3).forEach((rc, i) => { g.strokeStyle = rc; g.lineWidth = 1.5; const y = h * 0.47 - i * h * 0.07; g.beginPath(); g.moveTo(cx - bw / 2, y + h * 0.11); g.lineTo(cx + bw / 2, y + h * 0.11); g.stroke(); g.beginPath(); g.moveTo(cx - bw * 0.36, y - h * 0.17); g.lineTo(cx + bw * 0.36, y - h * 0.17); g.stroke(); });
    g.fillStyle = a.posts || '#8a9098'; for (const x of [cx - bw / 2, cx + bw / 2 - 3]) g.fillRect(x, h * 0.28, 3, h * 0.31); for (const x of [cx - bw * 0.36, cx + bw * 0.36 - 3]) g.fillRect(x, h * 0.12, 3, h * 0.19); return c; }
  if (type === 'promo' && pv.promo) { const cl = pv.promo.colors || []; g.fillStyle = cl[0] || '#c8102e'; g.fillRect(w * 0.08, h * 0.25, w * 0.84, h * 0.4); g.fillStyle = cl[1] || '#ffd23c';
    g.font = `italic 900 ${Math.round(h * 0.2)}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(pv.promo.short || '?').slice(0, 6), w / 2, h * 0.45, w * 0.8);
    if (pv.counts) { g.fillStyle = '#cfd8f5'; g.font = `bold ${Math.round(h * 0.09)}px system-ui`; g.fillText(`${pv.counts.wrestlers}W · ${pv.counts.titles}T · ${pv.counts.arenas}R`, w / 2, h * 0.82); } return c; }
  g.fillStyle = '#556'; g.font = `bold ${Math.round(h * 0.3)}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', w / 2, h / 2); return c;
}
const when = t => { const d = (Date.now() - t) / 1000; return d < 3600 ? Math.max(1, Math.round(d / 60)) + ' min ago' : d < 86400 ? Math.round(d / 3600) + ' h ago' : Math.round(d / 86400) + ' d ago'; };
function modal(title, sub, ...kids) { const box = el('div', { class: 'picker ccmodal' }); box.append(el('div', { class: 'hdr' }, title, el('small', {}, sub || '')), el('div', { class: 'body col ccbody' }, ...kids), el('div', { class: 'foot' }, el('span', {}, el('b', {}, 'B'), 'Close')));
  box.close = () => box.remove(); box.onBack = () => box.remove(); root().append(box); setTimeout(() => { const f = box.querySelector('.ccprimary') || box.querySelector('.nav'); f && f.focus(); }, 0); return box; }

// ---------------- browse hub ----------------
export function CommunityHub() {
  const st = { type: 'all', sort: 'new', q: '', page: 0, items: [], more: false, total: 0, loading: false, error: '' };
  async function load(reset = true) { if (reset) { st.page = 0; st.items = []; } st.loading = true; st.error = ''; refresh();
    const r = await COM.browse({ type: st.type, sort: st.sort, q: st.q, page: st.page }); st.loading = false;
    if (!r.ok) st.error = r.error || 'Could not load creations'; else { st.items = st.items.concat(r.items || []); st.more = !!r.more; st.total = r.total || 0; } refresh(); }
  const scr = {
    render() { const inst = COM.installedIds();
      const tabs = el('div', { class: 'tabs cctabs' }, ...TYPE_TABS.map(([id, n]) => el('button', { class: 'tab nav' + (st.type === id ? ' on' : ''), 'data-key': 'cct-' + id, onclick: () => { st.type = id; load(); } }, n)),
        el('span', { class: 'ccsep' }), ...[['new', 'NEWEST'], ['top', 'MOST DOWNLOADED']].map(([id, n]) => el('button', { class: 'tab nav' + (st.sort === id ? ' on' : ''), 'data-key': 'ccs-' + id, onclick: () => { st.sort = id; load(); } }, n)));
      const q = el('input', { type: 'search', class: 'nav tx ccq', 'data-key': 'ccq', placeholder: 'Search by name or creator', value: st.q, maxlength: 40 });
      q.addEventListener('keydown', e => { if (e.key === 'Enter') { st.q = q.value; load(); } });
      const search = el('div', { class: 'ccsearch' }, q, btn('SEARCH', () => { st.q = q.value; load(); }, { 'data-key': 'ccgo', class: 'btn nav mini' }), st.q ? btn('CLEAR', () => { st.q = ''; load(); }, { class: 'btn nav mini' }) : null);
      const cards = st.items.map(it => el('button', { class: 'card nav cccard' + (inst.has(it.id) ? ' on' : ''), 'data-key': 'cc-' + it.id, 'data-type': it.type, onclick: () => detail(it) }, previewCanvas(it.type, it.preview), el('span', { class: 'ccname' }, it.name),
        el('small', {}, CC.TYPE_NAMES[it.type].toUpperCase()), el('small', {}, 'by ' + it.by + ' · \u2b07 ' + (it.dl || 0)), inst.has(it.id) ? el('small', { class: 'ccin' }, '\u2713 IN YOUR GAME') : null));
      const status = st.loading ? el('div', { class: 'keys ccstatus' }, 'Loading\u2026') : st.error ? el('div', { class: 'keys ccstatus err' }, st.error) : !st.items.length ? el('div', { class: 'keys ccstatus' }, st.q ? 'Nothing matches that search.' : 'Nothing shared here yet \u2014 be the first: SHARE A CREATION.') : null;
      const left = el('div', { class: 'panel ccbrowse', style: { flex: '3 1 420px' } }, el('h3', {}, 'BROWSE \u00b7 ' + (st.total || st.items.length) + ' CREATIONS'), tabs, search, status, el('div', { class: 'grid mini ccgrid' }, ...cards), st.more ? btn('MORE\u2026', () => { st.page++; load(false); }, { 'data-key': 'ccmore' }) : null);
      const right = el('div', { class: 'panel ccside', style: { flex: '1 1 210px' } }, el('h3', {}, 'SHARE'), el('p', { class: 'hint' }, 'Share your own wrestlers, rings, championships and promotions with every player. Downloads show up in your pickers marked \u2605 with the creator\u2019s name.'),
        btn('\u2b06 SHARE A CREATION', () => sharePicker(), { 'data-key': 'ccshare', class: 'btn nav ccprimary' }), el('p', { class: 'hint small' }, RULES), btn('OWNER TOOLS', () => show(OwnerTool(), true), { 'data-key': 'ccowner', class: 'btn nav mini ccownerbtn' }));
      return el('div', { class: 'screen community' }, el('div', { class: 'hdr' }, 'COMMUNITY CREATIONS', el('small', {}, 'SHARE \u00b7 BROWSE \u00b7 DOWNLOAD')), el('div', { class: 'body' }, left, right), foot(['A', 'Open'], ['B', 'Back']));
    },
    onBack() { back(); }, get st() { return st; }, load,
  };
  setTimeout(() => load(), 0);
  return scr;
}

function detail(it) {
  const inst = COM.isInstalled(it.id); const status = el('div', { class: 'keys ccmsg' });
  let box; const dl = btn(inst ? '\u2713 IN YOUR GAME' : '\u2b07 DOWNLOAD', async () => { if (COM.isInstalled(it.id)) return toast('Already in your game');
    status.textContent = 'Downloading\u2026'; const r = await COM.download(it.id); if (!r.ok) { status.textContent = r.error || 'Download failed'; return; }
    sfx('select'); box.close(); toast('Added to your game: ' + r.names.join(', ') + ' (\u2605 in your pickers)', 3200); refresh(); }, { 'data-key': 'ccdl', class: 'btn nav ccprimary' });
  box = modal(it.name.toUpperCase(), CC.TYPE_NAMES[it.type].toUpperCase() + ' \u00b7 COMMUNITY CREATION',
    el('div', { class: 'ccdetail' }, previewCanvas(it.type, it.preview, 144, 176), el('div', { class: 'ccinfo' }, el('div', { class: 'big' }, it.name), el('div', {}, 'Shared by ', el('b', {}, it.by), ' \u00b7 ' + when(it.at)), el('div', {}, '\u2b07 ' + (it.dl || 0) + ' downloads'),
      it.img ? el('div', { class: 'hint' }, it.img + ' uploaded picture' + (it.img > 1 ? 's' : '') + ' \u2014 passed the automatic check') : null,
      it.type === 'promo' && it.preview && it.preview.counts ? el('div', { class: 'hint' }, `Includes ${it.preview.counts.wrestlers} wrestlers, ${it.preview.counts.titles} championships and ${it.preview.counts.arenas} rings`) : null,
      el('div', { class: 'row ccbtns' }, dl, btn('\u2691 REPORT', () => { box.close(); reportFlow(it); }, { 'data-key': 'ccreport' }), btn('CLOSE', () => box.close(), { 'data-key': 'ccclose' })), status)));
}

export function reportFlow(it) {
  const msg = el('div', { class: 'keys ccmsg' });
  const box = modal('REPORT THIS CREATION?', it.name.toUpperCase(), el('p', {}, `Report \u201c${it.name}\u201d by ${it.by} if it is hateful, sexual, gory, or copies DLC content. Once several players report it, it is hidden for everyone until it is reviewed.`),
    el('div', { class: 'row ccbtns' }, btn('\u2691 REPORT', async () => { msg.textContent = 'Sending\u2026'; const r = await COM.report(it.id); if (!r.ok) { msg.textContent = r.error || 'Could not send the report'; return; } box.close(); reported(it, r); }, { 'data-key': 'ccrep-yes', class: 'btn nav ccprimary' }), btn('CANCEL', () => box.close(), { 'data-key': 'ccrep-no' })), msg);
  return box;
}
function reported(it, r) { modal('\u2713 REPORTED', 'THANK YOU', el('p', { class: 'ccok' }, r.already ? 'You already reported this one \u2014 thanks.' : 'Thanks \u2014 your report was sent.'), el('p', {}, r.hidden ? 'This creation is now hidden for everyone until it is reviewed.' : 'If more players report it, it will be hidden for everyone until it is reviewed.'),
  el('div', { class: 'row ccbtns' }, btn('OK', () => { document.querySelectorAll('.ccmodal').forEach(b => b.remove()); refresh(); }, { 'data-key': 'ccrep-ok', class: 'btn nav ccprimary' }))); }

// ---------------- share ----------------
export function sharePicker() {
  let tab = 'wrestler'; const box = el('div', { class: 'picker ccmodal' });
  const draw = () => { box.innerHTML = ''; const list = COM.ownItems(tab);
    box.append(el('div', { class: 'hdr' }, 'SHARE A CREATION', el('small', {}, 'YOUR OWN CREATIONS')), el('div', { class: 'tabs' }, ...TYPE_TABS.slice(1).map(([id, n]) => el('button', { class: 'tab nav' + (tab === id ? ' on' : ''), 'data-key': 'ccp-' + id, onclick: () => { tab = id; draw(); } }, n))),
      el('div', { class: 'grid' }, ...(list.length ? list.map(x => el('button', { class: 'card nav', 'data-key': 'ccpick-' + x.id, onclick: () => { box.remove(); shareDialog(tab, x); } }, previewCanvas(tab, CC.preview(tab, COM.payloadFor(tab, x)) || {}), x.name, el('small', {}, CC.TYPE_NAMES[tab].toUpperCase()))) : [el('div', { class: 'keys' }, 'You haven\u2019t made any ' + CC.TYPE_PLURAL[tab].toLowerCase() + ' yet \u2014 build one in EDIT, save it, then share it here.')])),
      el('div', { class: 'foot' }, el('span', {}, el('b', {}, 'A'), 'Share'), el('span', {}, el('b', {}, 'B'), 'Cancel'))); setTimeout(() => { const f = box.querySelector('.grid .nav') || box.querySelector('.nav'); f && f.focus(); }, 0); };
  box.onBack = () => box.remove(); draw(); root().append(box); return box;
}
/** the Share flow for one item (also opened from the editors' SHARE button) */
export function shareDialog(type, item) {
  if (!COM.enabled()) return toast('Community Creations is switched off');
  const why = COM.canShare(type, item); if (why) return toast(why, 3000);
  const cur = COM.findItem(type, item.id); const pv = CC.preview(type, COM.payloadFor(type, cur)) || {};
  const name = el('input', { type: 'text', class: 'nav tx', 'data-key': 'ccby', maxlength: CC.LIMITS.by, value: COM.creatorName(), placeholder: 'Your creator name' });
  const msg = el('div', { class: 'keys ccmsg' }); let busy = false; name.addEventListener('input', () => { msg.textContent = ''; });
  const go = btn('\u2b06 SHARE NOW', async () => { if (busy) return; busy = true; msg.className = 'keys ccmsg'; msg.textContent = 'Checking and uploading\u2026';
    const r = await COM.share(type, cur, name.value); busy = false;
    if (!r.ok) { msg.className = 'keys ccmsg err'; msg.textContent = r.error || 'Could not share it'; return; }
    box.close(); sfx('select'); modal('\u2713 SHARED', cur.name.toUpperCase(), el('p', { class: 'ccok' }, `\u201c${cur.name}\u201d is now in Community Creations for every player.`), el('p', {}, 'Creation ID: ' + r.id), el('div', { class: 'row ccbtns' }, btn('OK', () => document.querySelectorAll('.ccmodal').forEach(b => b.remove()), { 'data-key': 'ccshare-ok', class: 'btn nav ccprimary' }))); }, { 'data-key': 'ccshare-go', class: 'btn nav ccprimary' });
  const box = modal('SHARE ' + CC.TYPE_NAMES[type].toUpperCase(), 'COMMUNITY CREATIONS',
    el('div', { class: 'ccdetail' }, previewCanvas(type, pv, 144, 176), el('div', { class: 'ccinfo' }, el('div', { class: 'big' }, cur.name),
      type === 'promo' && pv.counts ? el('div', { class: 'hint' }, `Shares the promotion with its own ${pv.counts.wrestlers} custom wrestlers, ${pv.counts.titles} championships and ${pv.counts.arenas} rings`) : null,
      el('div', { class: 'frow' }, el('label', {}, 'Creator name'), el('div', { class: 'fctl' }, name)), el('p', { class: 'hint small' }, RULES),
      el('div', { class: 'row ccbtns' }, go, btn('CANCEL', () => box.close(), { 'data-key': 'ccshare-no' })), msg)));
  return box;
}

// ---------------- owner tool ----------------
let ownerCode = ''; // memory only: re-entered each session, never saved
export function OwnerTool() {
  const st = { filter: 'flagged', items: [], total: 0, msg: '', unlocked: !!ownerCode };
  async function load() { const r = await COM.owner(ownerCode, 'list', { filter: st.filter }); if (!r.ok) { st.msg = r.error || 'Failed'; if (r.code === 'owner') { ownerCode = ''; st.unlocked = false; } } else { st.items = r.items; st.total = r.total; st.msg = ''; st.unlocked = true; } refresh(); }
  if (ownerCode) setTimeout(() => load(), 0);
  async function act(op, id) { const r = await COM.owner(ownerCode, op, { id }); if (!r.ok) { toast(r.error || 'Failed'); return; } toast(op === 'remove' ? 'Removed for everyone' : 'Restored'); load(); }
  return {
    render() {
      if (!st.unlocked) { const inp = el('input', { type: 'password', class: 'nav tx', 'data-key': 'ccown-code', placeholder: 'Owner code', maxlength: 64, autocomplete: 'off' });
        const go = async () => { ownerCode = inp.value.trim(); st.msg = 'Checking\u2026'; refresh(); await load(); };
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
        return el('div', { class: 'screen community' }, el('div', { class: 'hdr' }, 'OWNER TOOLS', el('small', {}, 'COMMUNITY CREATIONS')), el('div', { class: 'body' }, el('div', { class: 'panel', style: { flex: '1' } }, el('h3', {}, 'OWNER ONLY'), el('p', { class: 'hint' }, 'Enter the owner code to review reported creations and remove or restore them.'), el('div', { class: 'frow' }, el('label', {}, 'Owner code'), el('div', { class: 'fctl' }, inp)), btn('UNLOCK', go, { 'data-key': 'ccown-go' }), st.msg ? el('div', { class: 'keys ccmsg err' }, st.msg) : null)), foot(['B', 'Back'])); }
      const rows = st.items.map(it => el('div', { class: 'ccrow' + (it.removed ? ' removed' : it.hidden ? ' hidden' : ''), 'data-id': it.id }, previewCanvas(it.type, it.preview, 48, 58),
        el('div', { class: 'ccrinfo' }, el('b', {}, it.name), el('small', {}, `${CC.TYPE_NAMES[it.type]} \u00b7 by ${it.by} \u00b7 \u2b07 ${it.dl} \u00b7 \u2691 ${it.reports} report${it.reports === 1 ? '' : 's'}`), el('small', { class: 'ccstate' }, it.removed ? 'REMOVED by owner' : it.hidden ? 'HIDDEN (auto, reports)' : it.kept ? 'Visible (kept by owner)' : 'Visible')),
        it.removed || it.hidden ? btn('RESTORE', () => act('restore', it.id), { class: 'btn nav mini', 'data-key': 'ccown-restore-' + it.id }) : null, it.removed ? null : btn('REMOVE', () => act('remove', it.id), { class: 'btn nav mini', 'data-key': 'ccown-remove-' + it.id })));
      return el('div', { class: 'screen community' }, el('div', { class: 'hdr' }, 'OWNER TOOLS', el('small', {}, 'COMMUNITY CREATIONS \u00b7 ' + st.total + ' SHARED')),
        el('div', { class: 'body col' }, el('div', { class: 'tabs' }, ...[['flagged', 'REPORTED / HIDDEN'], ['hidden', 'AUTO-HIDDEN'], ['removed', 'REMOVED'], ['all', 'ALL']].map(([id, n]) => el('button', { class: 'tab nav' + (st.filter === id ? ' on' : ''), 'data-key': 'ccown-f-' + id, onclick: () => { st.filter = id; load(); } }, n)), btn('LOCK', () => { ownerCode = ''; st.unlocked = false; refresh(); }, { class: 'btn nav mini' })),
          el('div', { class: 'cclist' }, ...(rows.length ? rows : [el('div', { class: 'keys' }, 'Nothing here.')]))), foot(['A', 'Select'], ['B', 'Back']));
    },
    onBack() { back(); }, get st() { return st; }, load,
  };
}
