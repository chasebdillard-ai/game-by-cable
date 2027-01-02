// Trophy / cup builder: name, promotion, style, metal, engraving, ribbon, optional picture (swappable art) and the roll of honour.
import { el, deepCopy } from '../../engine/util.js';
import { confirmBox, back, btn, toast, refresh, foot } from '../ui.js';
import { DB, saveTrophy, deleteTrophy, setTrophyHistory, promo as promoOf } from '../../data/store.js';
import { defaultTrophy, TROPHY_STYLES, METALS } from '../../data/trophy.js';
import { drawTrophy } from '../../render/trophy.js';
import { text, choice, color, upload, tabs, actions, exportJSON, importDialog, listPicker, newId } from './common.js';
const TABS = [['info', 'TROPHY'], ['look', 'LOOK'], ['history', 'WINNERS']];
export function TrophyEditor(startId) {
  let B = startId ? deepCopy(DB.trophies.find(t => t.id === startId)) : null; let tab = 'info', cv = null; if (!B) B = Object.assign(defaultTrophy(), { name: 'New Cup' });
  const draw = () => { if (!cv) return; const g = cv.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, cv.height); gr.addColorStop(0, '#1a2238'); gr.addColorStop(1, '#070a14'); g.fillStyle = gr; g.fillRect(0, 0, cv.width, cv.height);
    drawTrophy(g, Object.assign({}, B, { id: 'preview' }), cv.width / 2, cv.height - 40, 220); g.fillStyle = '#ffd23c'; g.font = '900 italic 20px "Arial Black", Impact, sans-serif'; g.textAlign = 'center'; g.fillText((B.name || '').toUpperCase(), cv.width / 2, cv.height - 12, cv.width - 20); };
  const ch = f => v => { f(v); draw(); };
  function panel() { const P = [];
    if (tab === 'info') P.push(text('Trophy name', () => B.name, v => { B.name = v; draw(); }, 'name'), choice('Promotion', [['custom', 'Custom'], ...DB.promos.filter(p => !p.locked).map(p => [p.id, p.name])], () => B.promo, v => B.promo = v, 'promo'), text('Description', () => B.desc, v => B.desc = v, 'desc'),
      el('p', { class: 'hint' }, 'Award it in Mode Select → Tournaments (purpose: Trophy / cup). The winner holds it aloft after the final and it is engraved into the roll of honour with the year.'));
    if (tab === 'look') P.push(choice('Style', TROPHY_STYLES, () => B.style, ch(v => B.style = v), 'style'), choice('Metal', METALS, () => B.metal, ch(v => B.metal = v), 'metal'), choice('Engraving', [['scroll', 'Ornate scrollwork'], ['plain', 'Plain polished']], () => B.engraving, ch(v => B.engraving = v), 'eng'),
      choice('Ribbon', [['', 'None'], ['custom', 'Colour…']], () => B.ribbon ? 'custom' : '', ch(v => { B.ribbon = v ? (B.ribbon || '#c8102e') : ''; refresh(); }), 'rib'), B.ribbon ? color('Ribbon colour', () => B.ribbon, ch(v => B.ribbon = v), 'ribc') : null,
      upload('Picture (replaces the pixel cup)', () => B.image, ch(v => B.image = v || null), 192, 'img'), el('p', { class: 'hint' }, 'Upload a cut-out picture to swap the art everywhere (podium, victory pose, Champions). Real named trophies ship with the promotion packs.'));
    if (tab === 'history') { const H = (B.history || []).slice().reverse(); P.push(H.length ? el('table', { class: 'st' }, el('tr', {}, el('th', {}, 'Year'), el('th', {}, 'Winner'), el('th', {}, 'Tournament'), el('th', {}, '')), ...H.map((h, i) => el('tr', {}, el('td', {}, String(h.year || '')), el('td', {}, (h.names || []).join(' & ')), el('td', {}, h.tournament || ''), el('td', {}, el('button', { class: 'btn nav mini', onclick: () => { B.history.splice(B.history.length - 1 - i, 1); if (B.id) setTrophyHistory(B.id, B.history); refresh(); } }, '✕')))))
      : el('p', { class: 'hint' }, 'No winners yet.')); }
    return P.filter(Boolean); }
  function save(asNew) { if (asNew || !B.id) B.id = newId(B.promo && B.promo !== 'custom' ? B.promo : 'trophy', B.name, id => DB.trophies.some(t => t.id === id)); saveTrophy(B); B.custom = true; toast('Saved ' + B.name); refresh(); }
  return {
    render() { cv = el('canvas', { width: 420, height: 300, class: 'bview' }); setTimeout(draw, 0);
      const left = el('div', { class: 'panel epanel' }, el('h3', {}, 'TROPHY — ' + (B.name || '').toUpperCase()), tabs(TABS, tab, t => { tab = t; refresh(); }), el('div', { class: 'fields' }, ...panel()));
      const right = el('div', { class: 'panel eprev' }, el('h3', {}, 'PREVIEW (in matches it stands ~66 cm tall on the ringside podium)'), el('div', { class: 'pbox' }, cv),
        actions(btn('💾 SAVE', () => save(false), { 'data-key': 'save' }), btn('SAVE AS NEW', () => save(true)), btn('LOAD…', () => listPicker('LOAD TROPHY', DB.trophies.map(t => ({ id: t.id, label: t.name, sub: (promoOf(t.promo)?.short || 'CUSTOM') + ' · ' + (t.history || []).length + ' winners' })), it => { B = deepCopy(DB.trophies.find(t => t.id === it.id)); refresh(); }), { 'data-key': 'load' }),
          btn('NEW', () => { B = Object.assign(defaultTrophy(), { name: 'New Cup' }); refresh(); }), btn('EXPORT JSON', () => exportJSON({ format: 'ww27-trophy', version: 1, trophy: B }, (B.id || 'trophy') + '.json')),
          btn('IMPORT', () => importDialog('trophy JSON', o => { const t = o.trophy || o; if (!t || !t.name) return 'No trophy found in that file'; B = Object.assign(defaultTrophy(), t, { id: '' }); refresh(); })),
          B.custom ? btn('DELETE / REVERT', async () => { if (await confirmBox('Delete your version of ' + B.name + '?')) { deleteTrophy(B.id); toast('Deleted'); B = Object.assign(defaultTrophy(), { name: 'New Cup' }); refresh(); } }) : null));
      return el('div', { class: 'screen editor' }, el('div', { class: 'hdr' }, 'TROPHIES', el('small', {}, 'CUPS · ROLL OF HONOUR')), el('div', { class: 'body ebody' }, left, right), foot(['A', 'Change'], ['←→', 'Adjust'], ['LB/RB', 'Tabs'], ['B', 'Back'])); },
    onBack() { back(); }, get B() { return B; },
  };
}
