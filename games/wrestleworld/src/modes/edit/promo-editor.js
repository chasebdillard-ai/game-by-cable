// Promotion editor: name, colours, logo upload (local), events, home ring and roster; export/import a whole
// promotion as a pack JSON (promo + wrestlers + titles + rings). Pack logos still drop in at data/packs/<id>/logo.png.
import { el, deepCopy } from '../../engine/util.js';
import { confirmBox, back, btn, toast, refresh, foot } from '../ui.js';
import { DB, savePromo, deletePromo, saveWrestler, saveTitle, saveArena, signWrestler } from '../../data/store.js';
import { shareBtn, row, color, text, choice, upload, tabs, actions, exportJSON, importDialog, listPicker, newId } from './common.js';
import { portrait } from '../menus.js';
const TABS = [['info', 'PROMOTION'], ['logo', 'LOGO'], ['roster', 'ROSTER'], ['titles', 'TITLES & RING']];
const blank = () => ({ id: '', name: 'New Promotion', short: 'NEW', colors: ['#c8102e', '#ffd23c'], logo: '', events: [], arenaId: '' });
export function PromoEditor(startId) {
  let P = startId ? deepCopy(DB.promos.find(p => p.id === startId)) : blank(); let tab = 'info';
  const isPack = () => !!(P.id && DB.allPacks.some(k => k.id === P.id));
  function panel() { const F = []; P.colors = P.colors && P.colors.length ? P.colors : ['#c8102e', '#ffd23c'];
    if (tab === 'info') F.push(isPack() ? el('p', { class: 'hint' }, `This is a promotion pack (${P.id}). Edits here are saved as your local override; the pack files are untouched.`) : null,
      text('Name', () => P.name, v => P.name = v, 'name'), text('Short name / initials', () => P.short, v => P.short = v, 'short', { maxlength: 8 }),
      color('Primary colour', () => P.colors[0], v => P.colors[0] = v, 'c0'), color('Secondary colour', () => P.colors[1], v => P.colors[1] = v, 'c1'),
      text('Events / shows (comma separated)', () => (P.events || []).map(e => typeof e === 'string' ? e : e.name).join(', '), v => P.events = v.split(',').map(s => s.trim()).filter(Boolean), 'events', { maxlength: 400 }));
    if (tab === 'logo') F.push(el('div', { class: 'logobox' }, P.logo || P.logoUrl ? el('img', { src: P.logo || P.logoUrl, alt: 'logo' }) : el('div', { class: 'wordmark', style: { color: P.colors[1], background: P.colors[0] } }, P.short || P.name)),
      upload('Logo image', () => P.logo, v => { P.logo = v; refresh(); }, 256, 'logo'),
      el('p', { class: 'hint' }, `Uploaded logos are stored on this device. For a promotion pack, drop a file at data/packs/${P.id || '<id>'}/logo.png and it is picked up automatically (no code change).`));
    if (tab === 'roster') { const mine = DB.wrestlers.filter(w => w.promo === P.id); const short = id => (DB.promos.find(p => p.id === id) || {}).short || (id === 'custom' ? 'CUSTOM' : id);
      // sign / move anyone (owner, 2026-12-29): pack wrestlers from any promotion, Legends / Free Agents (One More Run) and custom wrestlers.
      // Pack wrestlers are recorded in the save's `signings` section (pack files untouched); releasing sends them back to their own pack.
      F.push(el('p', { class: 'hint' }, `${mine.length} wrestlers in ${P.name}. SIGN A WRESTLER brings in anyone — another promotion's wrestlers, Legends / Free Agents or your own creations. Tap a wrestler below to release them (pack wrestlers go back to their own promotion, custom ones to free agency). Saved in this save; pack files are untouched.`),
        btn('➕ SIGN A WRESTLER', () => { if (!P.id) return toast('Save the promotion first'); listPicker('SIGN TO ' + (P.name || '').toUpperCase(), DB.wrestlers.filter(w => w.promo !== P.id).map(w => ({ id: w.id, label: w.name, sub: short(w.promo) + (w.home && w.home !== w.promo ? ' · from ' + short(w.home) : ''), canvas: portrait(w, 72, 88) })), it => { signWrestler(it.id, P.id); toast('Signed to ' + P.name); refresh(); }, { grid: true, sub: 'any promotion · legends / free agents · custom' }); }, { 'data-key': 'sign' }),
        el('div', { class: 'grid mini' }, ...mine.map(w => el('button', { class: 'card nav on', 'data-key': 'rw-' + w.id, onclick: () => { signWrestler(w.id, null); toast(w.name + ' released'); refresh(); } }, portrait(w, 72, 88), w.name, el('small', {}, w.home && w.home !== P.id && !w.custom ? '✓ signed · from ' + short(w.home) : '✓ ' + (P.short || ''))))));
      if (!P.id) F.push(el('p', {}, 'Save first.')); }
    if (tab === 'titles') F.push(choice('Home ring', [['', '— none —'], ...DB.arenas.map(a => [a.id, a.name])], () => P.arenaId || '', v => P.arenaId = v, 'arena'),
      el('h4', {}, 'TITLES'), ...DB.titles.filter(t => t.promo === P.id).map(t => el('div', { class: 'keys' }, '🏆 ' + t.name + ' — ' + ((t.holders || []).map(id => (DB.wrestlers.find(w => w.id === id) || {}).name || id).join(' & ') || 'VACANT'))),
      el('p', { class: 'hint' }, 'Create titles in Edit → Championships and set their promotion.'));
    return F.filter(Boolean);
  }
  function save(asNew) { if (asNew || !P.id) P.id = newId('promo', P.short || P.name, id => DB.promos.some(p => p.id === id)); savePromo(P); toast('Saved ' + P.name); refresh(); }
  function exportPack() { if (!P.id) return toast('Save the promotion first'); const strip = o => { o = deepCopy(o); delete o.custom; delete o.pack; delete o.override; return o; };
    exportJSON({ format: 'ww27-pack', version: 1, promo: strip(Object.assign({}, P, { logoUrl: undefined })), wrestlers: DB.wrestlers.filter(w => w.promo === P.id).map(strip), titles: DB.titles.filter(t => t.promo === P.id).map(strip), arenas: DB.arenas.filter(a => a.promo === P.id).map(strip) }, P.id + '-pack.json'); }
  function importPack(o) { if (!o || !o.promo) return 'Not a promotion pack (expects { promo, wrestlers, titles, arenas })'; savePromo(o.promo); (o.wrestlers || []).forEach(saveWrestler); (o.titles || []).forEach(saveTitle); (o.arenas || []).forEach(saveArena); P = deepCopy(DB.promos.find(p => p.id === o.promo.id) || o.promo); refresh(); }
  return {
    render() { const left = el('div', { class: 'panel epanel' }, el('h3', {}, 'PROMOTION — ' + (P.name || '').toUpperCase()), tabs(TABS, tab, t => { tab = t; refresh(); }), el('div', { class: 'fields' }, ...panel()));
      const right = el('div', { class: 'panel eprev' }, el('h3', {}, 'ALL PROMOTIONS'), el('div', { class: 'elist' }, ...DB.promos.filter(p => !p.freeAgents && !p.locked).map(p => el('button', { class: 'eitem nav' + (p.id === P.id ? ' on' : ''), onclick: () => { P = deepCopy(p); tab = 'info'; refresh(); } }, p.logoUrl ? el('img', { src: p.logoUrl, class: 'plogo' }) : el('span', { class: 'wm', style: { background: (p.colors || [])[0] || '#333', color: (p.colors || [])[1] || '#fff' } }, p.short || '?'), el('span', {}, p.name), el('small', {}, (p.pack ? 'pack' : 'custom') + ' · ' + DB.wrestlers.filter(w => w.promo === p.id).length + ' wrestlers')))),
        actions(btn('💾 SAVE', () => save(false), { 'data-key': 'save' }), shareBtn('promo', () => P), btn('NEW', () => { P = blank(); refresh(); }), btn('EXPORT PACK', exportPack), btn('IMPORT PACK', () => importDialog('promotion pack JSON', importPack)),
          P.id && (P.custom || P.override) ? btn(isPack() ? 'REVERT TO PACK' : 'DELETE', async () => { if (await confirmBox('Remove ' + P.name + '?')) { deletePromo(P.id); toast('Removed'); P = blank(); refresh(); } }) : null));
      return el('div', { class: 'screen editor' }, el('div', { class: 'hdr' }, 'PROMOTIONS', el('small', {}, 'LOGOS · ROSTERS · PACKS')), el('div', { class: 'body ebody' }, left, right), foot(['A', 'Change'], ['LB/RB', 'Tabs'], ['B', 'Back'])); },
    onBack() { back(); }, get P() { return P; }, setTab(t) { tab = t; refresh(); },
  };
}
