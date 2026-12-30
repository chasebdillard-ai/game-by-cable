// Edit Mode hub: wrestlers, championships, rings and promotions.
import { el } from '../../engine/util.js';
import { show, btn, foot } from '../ui.js';
import { DB, storageUsed } from '../../data/store.js';
import { WrestlerEditor } from './wrestler-editor.js';
import { BeltEditor } from './belt-editor.js';
import { RingEditor } from './ring-editor.js';
import { PromoEditor } from './promo-editor.js';
import { TrophyEditor } from './trophy-editor.js';
import * as COM from '../../data/community.js';
const INFO = {
  wr: ['EDIT WRESTLER', 'Build anyone from scratch: body, head, hair, face, attire, gear, colours, image and tattoo uploads, stats, CPU logic, the full 35-slot moveset with animated previews, and an entrance. Save locally, export/import JSON.'],
  belt: ['CHAMPIONSHIPS', 'Create titles and design belts (plate shape, engraving layers, side plates, strap, gems or your own picture). Assign champions and see each title’s lineage — title matches record every change.'],
  trophy: ['TROPHIES', 'Create cups and trophies (style, metal, engraving, ribbon or your own picture) and see each one’s roll of honour. Award them in Tournaments.'],
  ring: ['EDIT RING', '4- or 6-sided rings, Modern padded / Cable / Classic ropes with per-rope and tape colours, turnbuckle covers, posts, apron skirts and logos, canvas, mats, barricades, crowd and stage. Double-ring layout too.'],
  cc: ['COMMUNITY CREATIONS', 'Share your own wrestlers, rings, championships and promotions with every player, and browse, search and download theirs (newest or most downloaded). Downloads show up in your pickers marked \u2605 with the creator\u2019s name. Report anything that breaks the rules.'],
  promo: ['PROMOTIONS', 'Create promotions with logos and colours, pick their ring and roster, and export a whole promotion as a pack. Pack logos still drop in at data/packs/<id>/logo.png.'],
};
let COMMUNITY = null; import('../community.js').then(m => { COMMUNITY = m; }); // Community Creations screens (loaded lazily: avoids an import cycle)
export const EditMenu = { render() {
  const info = el('div', { class: 'modeinfo' }, el('div', { class: 'big' }, 'EDIT MODE'), el('div', { id: 'einfo' }, INFO.wr[1]), el('div', { class: 'keys', style: { marginTop: '10px' } }, `${DB.wrestlers.filter(w => w.custom).length} custom wrestlers · ${DB.titles.length} titles · ${DB.trophies.length} trophies · ${DB.arenas.length} rings · ${DB.promos.length} promotions · local saves ${(storageUsed() / 1024).toFixed(0)} KB`));
  const mk = (k, scr) => { const b = btn(INFO[k][0], async () => { if (k === 'cc' && !COMMUNITY) COMMUNITY = await import('../community.js'); show(scr(), true); }, { 'data-key': k }); b.addEventListener('focus', () => { const i = document.getElementById('einfo'); if (i) i.textContent = INFO[k][1]; }); return b; };
  return el('div', { class: 'screen' }, el('div', { class: 'hdr' }, 'EDIT', el('small', {}, 'CREATE · CUSTOMIZE · SHARE')),
    el('div', { class: 'modes' }, el('div', { class: 'panel' }, el('h3', {}, 'EDIT MODE'), mk('wr', () => WrestlerEditor()), mk('belt', () => BeltEditor()), mk('trophy', () => TrophyEditor()), mk('ring', () => RingEditor()), mk('promo', () => PromoEditor()), COM.enabled() ? mk('cc', () => COMMUNITY.CommunityHub()) : null), info),
    foot(['↑↓', 'Select'], ['A', 'Open'], ['B', 'Back']));
} };
