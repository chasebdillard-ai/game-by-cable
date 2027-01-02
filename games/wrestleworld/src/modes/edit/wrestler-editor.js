// Wrestler editor: build anyone from scratch. Left: tabs of parts/colours/stats/moves. Right: live pixel preview
// with a turntable, pose picker and animated move previews against a sparring dummy.
import { el, deepCopy, pick } from '../../engine/util.js';
import { confirmBox, show, back, btn, toast, refresh, foot } from '../ui.js';
import { DB, saveWrestler, deleteWrestler, promo as promoOf } from '../../data/store.js';
import { defaultWrestler, normWrestler, STAT_KEYS, STAT_NAMES, LOGIC_KEYS, LOGIC_NAMES, STYLES } from '../../data/data.js';
import { SLOTS, MOVES, movesFor, anim, CATEGORY_NAMES, PXU, DIVES } from '../../data/moves.js';
import { sample } from '../../engine/frames.js';
import { getPose, walkPose, breathe, normLook, BUILD_NAMES, HAIR_STYLES, FACIAL, FACE, TOPS, BOTTOMS, PATTERNS, ARMS, GLOVES, KNEES, BOOTS, TATTOOS, HEADS, HATS, ROBES } from '../../render/sprite.js';
import { drawCrisp } from '../../render/crisp.js';
import { THEMES, playTheme, stopMusic } from '../../audio/audio.js';
import { ENTRANCE_STYLES, ENTRANCE_POSES, PYRO, defaultEntrance } from '../entrance.js';
import { shareBtn, row, color, slider, text, choice, upload, tabs, actions, exportJSON, importDialog, listPicker, newId } from './common.js';
import { portrait } from '../menus.js';
const TABS = [['profile', 'PROFILE'], ['body', 'BODY'], ['head', 'HEAD & FACE'], ['attire', 'ATTIRE'], ['gear', 'GEAR'], ['images', 'IMAGES'], ['stats', 'STATS'], ['logic', 'CPU LOGIC'], ['moves', 'MOVESET'], ['entrance', 'ENTRANCE']];
const DUMMY = normLook({ build: 'normal', skin: '#9aa0aa', hair: { style: 'bald' }, bottom: { style: 'trunks', c1: '#4a4f58', c2: '#4a4f58', pattern: 'solid' }, boots: { style: 'short', c1: '#3a3e46', c2: '' }, knees: { style: 'none' } });
const PREVIEW_POSES = [['stance', 'Stance'], ['walk', 'Walk'], ['run', 'Run'], ['taunt1', 'Arms raised'], ['taunt2', 'Flex'], ['lock', 'Lock-up'], ['lyingUp', 'Down'], ['celebrate', 'Victory']];
const ALIGN = [['face', 'Face (good guy)'], ['heel', 'Heel (bad guy)'], ['tweener', 'Tweener']];
const SLOT_NAMES = [['chest', 'Chest'], ['back', 'Back'], ['waist', 'Waist / trunks'], ['arm', 'Arm'], ['leg', 'Leg']];

export function WrestlerEditor(startId) {
  let W = startId ? deepCopy(DB.wrestlers.find(w => w.id === startId) || defaultWrestler()) : null; let tab = 'profile';
  let showRobe = false, spin = true, ang = 0, pose = 'stance', moveId = null, moveT = 0, raf = 0, last = 0, cv = null, dirty = false;
  const fresh = () => { const w = defaultWrestler(); w.name = 'New Wrestler'; w.entrance = defaultEntrance(); return w; };
  if (!W) W = fresh(); W.entrance = Object.assign(defaultEntrance(), W.entrance || {}); W.look = normLook(W.look);
  const ch = () => { dirty = true; }; // value change → preview updates next frame; no re-render needed
  const L = () => W.look;
  const part = (k, styles, cols) => [choice('Style', styles.map(s => [s, cap(s)]), () => L()[k].style, v => { L()[k].style = v; ch(); }, k + 's'), ...cols.map((c, i) => color(['Main colour', 'Second colour', 'Third colour'][i], () => L()[k][c], v => { L()[k][c] = v; ch(); }, k + c))];
  function panel() {
    const P = [];
    if (tab === 'profile') P.push(text('Name', () => W.name, v => { W.name = v; ch(); }, 'name'), text('Nickname', () => W.nick, v => W.nick = v, 'nick'),
      choice('Promotion', [['custom', 'Custom / free agent'], ...DB.promos.filter(p => !p.locked).map(p => [p.id, p.name])], () => W.promo, v => W.promo = v, 'promo'),
      choice('Gender', [['m', 'Male'], ['f', 'Female']], () => W.gender, v => { W.gender = v; L().body = v; ch(); }, 'gender'),
      slider('Height', 150, 225, () => W.heightCm, v => { W.heightCm = v; L().height = v; ch(); }, 1, 'h', v => `${v} cm (${Math.floor(v / 30.48)}'${Math.round((v / 2.54) % 12)}")`),
      slider('Weight', 50, 210, () => W.weightKg, v => { W.weightKg = v; }, 1, 'wkg', v => `${v} kg (${Math.round(v * 2.2046)} lb)`),
      choice('Alignment', ALIGN, () => W.align, v => W.align = v, 'align'), choice('Fighting style', STYLES, () => W.style, v => W.style = v, 'style'),
      choice('Theme music', THEMES.includes(W.music) || !W.music ? THEMES : [W.music, ...THEMES], () => W.music, v => { W.music = v; }, 'music') /* a pack wrestler's own original theme stays selectable */, row('', btn('▶ PLAY THEME', () => playTheme(W.music)), btn('■ STOP', () => stopMusic())));
    if (tab === 'body') P.push(choice('Build', BUILD_NAMES.map(b => [b, cap(b)]), () => L().build, v => { L().build = v; ch(); }, 'build'), color('Skin tone', () => L().skin, v => { L().skin = v; ch(); }, 'skin'),
      row('Skin presets', ...['#f4d3b5', '#e8bc9a', '#d29a72', '#b87a50', '#8a5a3a', '#5a3a22', '#3a2416'].map(c => el('button', { class: 'nav sw', style: { background: c }, onclick: () => { L().skin = c; ch(); refresh(); } }))),
      choice('Head shape', HEADS.map(h => [h, cap(h)]), () => L().head, v => { L().head = v; ch(); }, 'head'), slider('Height (look)', 150, 225, () => W.heightCm, v => { W.heightCm = v; L().height = v; ch(); }, 1, 'h2', v => v + ' cm'));
    if (tab === 'head') P.push(el('h4', {}, 'HAIR'), ...part('hair', HAIR_STYLES, ['c1', 'c2']), el('h4', {}, 'FACIAL HAIR'), ...part('facial', FACIAL, ['c1']), el('h4', {}, 'FACE PAINT · MASK · GLASSES'), ...part('face', FACE, ['c1', 'c2', 'c3']), el('h4', {}, 'HEADWEAR'), ...part('hat', HATS, ['c1', 'c2']));
    if (tab === 'attire') P.push(el('h4', {}, 'TOP'), ...part('top', TOPS, ['c1', 'c2', 'c3']), el('h4', {}, 'TRUNKS / PANTS'), choice('Pattern', PATTERNS.map(s => [s, cap(s)]), () => L().bottom.pattern, v => { L().bottom.pattern = v; ch(); }, 'pat'), ...part('bottom', BOTTOMS, ['c1', 'c2', 'c3']), el('h4', {}, 'ENTRANCE ATTIRE (robe / jacket, worn only during the entrance)'), ...part('robe', ROBES, ['c1', 'c2']), row('', btn(showRobe ? 'HIDE ENTRANCE ATTIRE' : 'PREVIEW ENTRANCE ATTIRE', () => { showRobe = !showRobe; refresh(); }, { 'data-key': 'robeprev' })));
    if (tab === 'gear') P.push(el('h4', {}, 'ARMS'), ...part('arms', ARMS, ['c1']), el('h4', {}, 'GLOVES / WRISTS'), ...part('gloves', GLOVES, ['c1']), el('h4', {}, 'KNEES'), ...part('knees', KNEES, ['c1', 'c2']), el('h4', {}, 'BOOTS'), ...part('boots', BOOTS, ['c1', 'c2']));
    if (tab === 'images') { P.push(el('h4', {}, 'DRAWN TATTOO'), ...part('tattoo', TATTOOS, ['c1']), el('h4', {}, 'IMAGE & TATTOO UPLOADS (up to 6)'), el('p', { class: 'hint' }, 'Upload a logo, print or tattoo (PNG with transparency works best). It is shrunk to a small pixel image and saved with the wrestler.'));
      (L().decals || []).forEach((d, i) => P.push(el('div', { class: 'decal' }, upload('Image ' + (i + 1), () => d.src, v => { d.src = v; ch(); }, 64, 'dimg' + i), choice('Placement', SLOT_NAMES, () => d.slot || 'chest', v => { d.slot = v; ch(); }, 'dslot' + i), choice('Type', [['print', 'Attire print'], ['tattoo', 'Tattoo (ink look)']], () => d.kind || 'print', v => { d.kind = v; ch(); }, 'dkind' + i), slider('Size', 0.4, 2.2, () => d.size || 1, v => { d.size = v; ch(); }, 0.1, 'dsz' + i, v => v.toFixed(1) + 'x'), row('', btn('REMOVE IMAGE', () => { L().decals.splice(i, 1); ch(); refresh(); })))));
      if ((L().decals || []).length < 6) P.push(btn('+ ADD IMAGE / TATTOO', () => { L().decals = L().decals || []; L().decals.push({ src: '', slot: 'chest', size: 1, kind: 'print' }); refresh(); }, { 'data-key': 'adddecal' })); }
    if (tab === 'stats') P.push(...STAT_KEYS.map(k => slider(STAT_NAMES[k], 1, 100, () => W.stats[k], v => W.stats[k] = v, 1, 'st' + k)), row('Overall', el('b', { id: 'ovr' }, overall())));
    if (tab === 'logic') P.push(el('p', { class: 'hint' }, 'How the CPU wrestles this character (0 = never, 100 = constantly).'), ...LOGIC_KEYS.map(k => slider(LOGIC_NAMES[k], 0, 100, () => W.logic[k], v => W.logic[k] = v, 1, 'lg' + k)));
    if (tab === 'moves') P.push(el('p', { class: 'hint' }, 'Pick a slot to change it. The preview plays the move on a sparring dummy.'), el('div', { class: 'mslots' }, ...SLOTS.map(([k, n, cats]) => el('button', { class: 'nav mslot' + (moveId === W.moves[k] ? ' on' : ''), 'data-key': 'm' + k, onclick: () => pickMove(k, n, cats), onfocus: () => { moveId = W.moves[k]; moveT = 0; } }, el('small', {}, n), (MOVES[W.moves[k]] || {}).name || '—'))));
    if (tab === 'entrance') { const E = W.entrance; P.push(choice('Walk style', ENTRANCE_STYLES, () => E.style, v => E.style = v, 'es'), choice('Pose', ENTRANCE_POSES, () => E.pose, v => { E.pose = v; pose = v; }, 'ep'), color('Lighting colour', () => E.light, v => E.light = v, 'el'), choice('Pyro / smoke', PYRO, () => E.pyro, v => E.pyro = v, 'epy'), choice('Entrance theme', [['', 'Same as theme music'], ...THEMES.map(t => [t, t])], () => E.theme || '', v => E.theme = v, 'eth'), el('p', { class: 'hint' }, 'Entrances play before matches (Options → Entrances, or per match in Exhibition). Any button or a tap skips.')); }
    return P;
  }
  function pickMove(slot, name, cats) { const list = movesFor(cats); listPicker(name.toUpperCase(), list.map(m => ({ id: m.id, label: m.name, sub: CATEGORY_NAMES[m.cat] + ' · tier ' + m.tier + (m.dmg ? ' · dmg ' + m.dmg : '') })), it => { W.moves[slot] = it.id; moveId = it.id; moveT = 0; refresh(); }, { sub: 'choose a move · preview plays when you return' }); }
  function overall() { return Math.round(STAT_KEYS.reduce((a, k) => a + W.stats[k], 0) / STAT_KEYS.length); }
  // ---------- preview ----------
  function frame(t) { raf = requestAnimationFrame(frame); if (!cv || !cv.isConnected) { cancelAnimationFrame(raf); return; } const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t; if (spin) ang += dt * 1.1; moveT += dt; draw(); }
  const tmp = document.createElement('canvas');
  function draw() { const g = cv.getContext('2d'); const Wc = cv.width, Hc = cv.height; g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
    g.fillStyle = '#e9e4d8'; g.fillRect(0, 0, Wc, Hc); g.fillStyle = 'rgba(0,0,0,0.05)'; for (let y = 0; y < Hc; y += 4) for (let x = (y / 4) % 2 ? 2 : 0; x < Wc; x += 4) g.fillRect(x, y, 2, 2);
    const look = normLook(Object.assign({}, W.look, { height: W.heightCm, weight: W.weightKg, body: W.gender === 'f' ? 'f' : 'm' })); const s = Hc / 64; const fy = Hc - 12;
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(Wc / 2, fy, 26 * s / 2.2, 6 * s / 2.2, 0, 0, 7); g.fill();
    if (moveId && tab === 'moves') { drawMove(g, look, s, fy); return; }
    let p; const tt = performance.now() / 1000; if (pose === 'walk' || pose === 'run') p = walkPose(tt * (pose === 'run' ? 14 : 7), pose === 'run' ? 1 : 0); else p = breathe(getPose(pose), tt);
    tmp.width = Wc; tmp.height = Hc; const tg = tmp.getContext('2d'); tg.clearRect(0, 0, Wc, Hc); drawCrisp(tg, look, p, Wc / 2, fy, 1, s, { robe: showRobe && tab === 'attire' });
    const c = Math.cos(ang), sx = (0.3 + 0.7 * Math.abs(c)) * (c < 0 ? -1 : 1); g.save(); g.translate(Wc / 2, 0); g.scale(sx, 1); g.drawImage(tmp, -Wc / 2, 0); g.restore(); }
  function drawMove(g, look, s, fy) { const a = anim(moveId); if (!a) return; const m = MOVES[moveId]; const Wc = cv.width; const k = s * 0.85; let A, Dd, dx = 14, dy = 0, ax = 0, ay = 0, af = 1, df = -1, dur = 1.2;
    if (a.kind === 'strike' || a.kind === 'taunt') { dur = a.dur || 1; const f = sample(a.frames, moveT % (dur + 0.6)); A = f.a; ax = f.ax; ay = f.ay; af = f.af; Dd = a.kind === 'taunt' ? null : getPose(moveT % (dur + 0.6) > (a.hit || 0.3) ? 'reel' : 'stance'); dx = (a.reach || 1.2) * PXU; }
    else if (a.kind === 'pair') { dur = a.dur; const f = sample(a.frames, moveT % (dur + 0.6)); A = f.a; Dd = f.d; dx = f.dx; dy = f.dy; ax = f.ax; ay = f.ay; af = f.af; df = f.df; }
    else if (a.kind === 'sub') { A = getPose(a.a.$ ? a.a : a.a); Dd = getPose(a.d); dx = a.dx; df = a.df; ay = a.ay || 0; }
    else if (a.kind === 'dive') { dur = 1.4; const u = Math.min(1, (moveT % (dur + 0.6)) / dur); const pz = a.pose || [{ $: 'airUp' }, { $: 'lyingDown' }]; A = getPose(u < 0.55 ? pz[0] : pz[1]); A.r = (A.r || 0) + (a.spin || 0) * Math.min(1, u * 1.6); ax = -26 * (1 - u); ay = Math.sin(u * Math.PI) * 34 + (1 - u) * 22; Dd = getPose(m && m.cat === 'topStand' ? (u > 0.6 ? 'lyingUp' : 'stance') : 'lyingUp'); dx = 12; }
    else { A = getPose('stance'); Dd = getPose('stance'); }
    const x0 = Wc / 2 - dx * k * af / 2; drawCrisp(g, look, A, x0 + ax * k * af, fy - ay * k, af, s);
    if (Dd) drawCrisp(g, DUMMY, Dd, x0 + dx * k * af, fy - dy * k, df === -1 ? -af : af, s * 0.98);
    g.fillStyle = '#141824'; g.font = `bold ${Math.max(9, Math.round(cv.height / 22))}px system-ui`; g.textAlign = 'center'; g.fillText((m ? m.name : moveId).toUpperCase(), Wc / 2, 14); }
  // ---------- actions ----------
  function save(asNew) { if (!String(W.name || '').trim()) return toast('Give your wrestler a name first');
    // editing a pack wrestler keeps its id → saved as your local version of that wrestler (the pack file is untouched)
    if (asNew || !W.id) W.id = newId('custom', W.name, id => DB.wrestlers.some(w => w.id === id));
    const data = normWrestler(W); data.entrance = W.entrance; const ok = saveWrestler(data); W.custom = true;
    toast(ok ? `Saved ${W.name}` : 'Save failed — local storage is full (remove some images)'); refresh(); }
  function load() { listPicker('LOAD WRESTLER', DB.wrestlers.map(w => ({ id: w.id, label: w.name, sub: (promoOf(w.promo)?.short || 'CUSTOM') + (w.custom ? ' · saved' : ' · pack'), canvas: portrait(w, 72, 88) })), it => { W = deepCopy(DB.wrestlers.find(w => w.id === it.id)); W.look = normLook(W.look); W.entrance = Object.assign(defaultEntrance(), W.entrance || {}); refresh(); }, { grid: true, sub: 'pack wrestlers save as your own edited copy' }); }
  const scr = {
    render() {
      cv = el('canvas', { width: 240, height: 200, class: 'pview' }); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
      const left = el('div', { class: 'panel epanel' }, el('h3', {}, 'WRESTLER — ' + (W.name || '').toUpperCase() + (W.custom ? ' · SAVED' : W.id ? ' · PACK (edit = your copy)' : ' · NEW')), tabs(TABS, tab, t => { tab = t; if (t !== 'moves') moveId = null; refresh(); }), el('div', { class: 'fields' }, ...panel()));
      const right = el('div', { class: 'panel eprev' }, el('h3', {}, 'PREVIEW'), el('div', { class: 'pbox' }, cv),
        el('div', { class: 'eact' }, btn(spin ? '⟲ TURNTABLE ON' : '⟲ TURNTABLE OFF', () => { spin = !spin; refresh(); }, { 'data-key': 'spin' }), btn('◀ TURN', () => { spin = false; ang -= 0.6; }, { 'data-key': 'tl' }), btn('TURN ▶', () => { spin = false; ang += 0.6; }, { 'data-key': 'tr' })),
        choice('Preview pose', PREVIEW_POSES, () => pose, v => { pose = v; moveId = null; }, 'pp'),
        actions(btn('💾 SAVE', () => save(false), { 'data-key': 'save' }), shareBtn('wrestler', () => W), btn('SAVE AS NEW', () => save(true)), btn('LOAD…', load, { 'data-key': 'load' }), btn('NEW', () => { W = fresh(); refresh(); }),
          btn('EXPORT JSON', () => exportJSON({ format: 'ww27-wrestler', version: 1, wrestler: W }, (W.id || 'wrestler') + '.json')),
          btn('IMPORT', () => importDialog('wrestler JSON', o => { const w = o.wrestler || o; if (!w || !w.look) return 'No wrestler found in that file'; W = Object.assign(normWrestler(w), { entrance: Object.assign(defaultEntrance(), w.entrance || {}) }); W.id = ''; refresh(); })),
          W.custom ? btn('DELETE', async () => { if (await confirmBox('Delete ' + W.name + '?')) { deleteWrestler(W.id); toast('Deleted'); W = fresh(); refresh(); } }) : null));
      return el('div', { class: 'screen editor' }, el('div', { class: 'hdr' }, 'EDIT WRESTLER', el('small', {}, 'BUILD ANYONE FROM SCRATCH')), el('div', { class: 'body ebody' }, left, right), foot(['A', 'Change'], ['←→', 'Adjust'], ['LB/RB', 'Tabs'], ['B', 'Back']));
    },
    onBack() { cancelAnimationFrame(raf); stopMusic(); back(); }, get W() { return W; }, set W(v) { W = v; }, setTab(t) { tab = t; refresh(); }, setMove(id) { tab = 'moves'; moveId = id; moveT = 0.5; refresh(); },
  };
  return scr;
}
function cap(s) { return String(s).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase()); }
