import './style.css';
import { Game } from './game';
import { Capture } from './capture';

// capture mode: seed Math.random so trailer sequences render identically every time
if (new URLSearchParams(location.search).has('capture')) { let a = 0x50a7e; Math.random = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
import { TIERS } from './render';
import { WEATHER, type WeatherKind } from './weather';

const $ = (id: string) => document.getElementById(id)!;
const game = new Game();
(window as any).__so = game; // handy for testing in the console
if (game.capture) (window as any).__cap = new Capture(game);

// ---------- iOS / mobile hardening ----------
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());
document.addEventListener('touchmove', (e) => { if (!(e.target as HTMLElement).closest('.panel')) e.preventDefault(); }, { passive: false });
const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
const checkRotate = () => { const portrait = innerHeight > innerWidth; $('rotate').classList.toggle('hidden', !(isTouch && portrait && Math.min(innerWidth, innerHeight) < 820)); };
addEventListener('resize', checkRotate); addEventListener('orientationchange', () => setTimeout(checkRotate, 300)); checkRotate();
const unlockAudio = () => { game.audio.unlock(); game.voice.unlock(); };
addEventListener('touchend', unlockAudio, { once: false }); addEventListener('click', unlockAudio);

// device class on body
const setDeviceClass = () => {
  document.body.classList.toggle('touch', game.input.device === 'touch');
  if (game.state === 'playing' || game.state === 'paused' || game.state === 'menu') $('touch').classList.toggle('hidden', game.input.device !== 'touch');
  renderControls();
};
game.input.onDeviceChange = setDeviceClass;
setDeviceClass();

window.addEventListener('error', (e) => { console.error(e.error || e.message); });

// ---------- title ----------
const bar = $('title-load').querySelector('.bar>div') as HTMLElement;
const loadTxt = $('title-load').querySelector('span') as HTMLElement;
game.boot((p, msg) => { bar.style.width = `${Math.round(p * 100)}%`; loadTxt.textContent = msg; }).then(async () => {
  $('title-load').classList.add('hidden');
  const save = await game.saves.load('auto');
  $('btn-continue').classList.toggle('hidden', !save);
  $('title-menu').classList.remove('hidden');
  focusFirst($('title-menu'));
  if (!localStorage.getItem('so-age-ok')) $('agegate').classList.remove('hidden');
}).catch((err) => { console.error(err); loadTxt.textContent = 'Could not start the game on this device: ' + (err?.message || err); });

$('age-yes').onclick = () => { localStorage.setItem('so-age-ok', '1'); $('agegate').classList.add('hidden'); game.audio.unlock(); focusFirst($('title-menu')); };
$('age-no').onclick = () => { $('age-msg').textContent = 'Sorry — Silent Oath is for players 17 and older.'; ($('title-menu') as HTMLElement).classList.add('hidden'); };

const enterGame = () => { $('title').classList.add('hidden'); tryFullscreenOnPhone(); };
$('btn-new').onclick = () => { if (!localStorage.getItem('so-age-ok')) return; game.audio.unlock(); game.voice.unlock(); enterGame(); game.newGame(); setDeviceClass(); };
$('btn-continue').onclick = async () => { if (!localStorage.getItem('so-age-ok')) return; game.audio.unlock(); const s = await game.saves.load('auto'); if (s) { enterGame(); game.loadSave(s); setDeviceClass(); } };
$('btn-settings').onclick = () => openPause('settings', true);
$('btn-controls').onclick = () => openPause('controls', true);

function tryFullscreenOnPhone() {
  if (!isTouch) return;
  const el = document.documentElement as any;
  try { (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el, { navigationUI: 'hide' })?.catch?.(() => {}); (screen.orientation as any)?.lock?.('landscape').catch(() => {}); } catch { /* iPhone: no fullscreen API; use Add to Home Screen */ }
}

// ---------- pause menu ----------
let pauseFromTitle = false;
game.onPauseMenu = () => openPause('main');
function openPause(tab: string, fromTitle = false) {
  pauseFromTitle = fromTitle;
  $('pause').classList.remove('hidden');
  document.querySelectorAll<HTMLButtonElement>('#pause .tabs button').forEach((b) => b.classList.toggle('hidden', fromTitle && (b.dataset.tab === 'main' || b.dataset.tab === 'world')));
  showTab(tab);
  game.saves.load('manual').then((m) => game.saves.load('auto').then((a) => { const s = [a, m].filter(Boolean).sort((x, y) => y!.savedAt - x!.savedAt)[0]; $('p-saveinfo').textContent = s ? `Last save: ${new Date(s.savedAt).toLocaleString()}` : 'No saves yet. The game auto-saves every minute and at mission steps.'; }));
}
function closePause() { $('pause').classList.add('hidden'); if (!pauseFromTitle && game.state === 'paused') game.resume(); if (pauseFromTitle) focusFirst($('title-menu')); }
function showTab(tab: string) {
  document.querySelectorAll<HTMLElement>('#pause .tab').forEach((t) => t.classList.toggle('hidden', t.dataset.tab !== tab));
  document.querySelectorAll<HTMLButtonElement>('#pause .tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  if (tab === 'settings') renderSettings();
  if (tab === 'world') renderWorld();
  if (tab === 'controls') renderControls();
  focusFirst(document.querySelector(`#pause .tab[data-tab="${tab}"]`) as HTMLElement);
}
document.querySelectorAll<HTMLButtonElement>('#pause .tabs button').forEach((b) => (b.onclick = () => showTab(b.dataset.tab!)));
$('p-resume').onclick = closePause;
$('p-save').onclick = async () => { await game.saveGame('manual', true); await game.saveGame('auto'); closePause(); };
$('p-load').onclick = async () => { const a = await game.saves.load('auto'), m = await game.saves.load('manual'); const s = [a, m].filter(Boolean).sort((x, y) => y!.savedAt - x!.savedAt)[0]; if (s) { $('pause').classList.add('hidden'); game.loadSave(s); } };
$('p-fullscreen').onclick = () => { const el = document.documentElement as any; if (document.fullscreenElement) document.exitFullscreen(); else (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el); };
if (!(document.documentElement as any).requestFullscreen && !(document.documentElement as any).webkitRequestFullscreen) { $('p-fullscreen').textContent = 'Fullscreen: use Share → Add to Home Screen'; }
$('p-quit').onclick = async () => { await game.saveGame('auto'); location.reload(); };

function row(label: string, control: HTMLElement) { const d = document.createElement('div'); d.className = 'set'; const l = document.createElement('span'); l.textContent = label; d.append(l, control); return d; }
function select(opts: [string, string][], value: string, on: (v: string) => void) { const s = document.createElement('select'); for (const [v, l] of opts) { const o = document.createElement('option'); o.value = v; o.textContent = l; s.append(o); } s.value = value; s.onchange = () => on(s.value); return s; }
function range(min: number, max: number, step: number, value: number, on: (v: number) => void) { const r = document.createElement('input'); r.type = 'range'; r.min = String(min); r.max = String(max); r.step = String(step); r.value = String(value); r.oninput = () => on(Number(r.value)); return r; }

function renderSettings() {
  const s = game.settings, b = $('settings-body'); b.innerHTML = '';
  b.append(row(`Graphics quality (now ${TIERS[game.tier]})`, select([['auto', 'Auto'], ...TIERS.map((t, i) => [String(i), t] as [string, string])], String(s.quality), (v) => { game.setQuality(v === 'auto' ? 'auto' : (Number(v) as 0 | 1 | 2 | 3)); renderSettings(); })));
  b.append(row('First-person FOV', range(60, 110, 1, s.fovFP, (v) => { s.fovFP = v; game.applySettings(); })));
  b.append(row('Third-person FOV', range(55, 95, 1, s.fovTP, (v) => { s.fovTP = v; game.applySettings(); })));
  b.append(row('Mouse sensitivity', range(0.2, 3, 0.05, s.mouseSens, (v) => { s.mouseSens = v; game.applySettings(); })));
  b.append(row('Controller look speed', range(0.3, 2.5, 0.05, s.stickSens, (v) => { s.stickSens = v; game.applySettings(); })));
  b.append(row('Touch look speed', range(0.3, 2.5, 0.05, s.touchSens, (v) => { s.touchSens = v; game.applySettings(); })));
  b.append(row('Invert look Y', select([['0', 'Off'], ['1', 'On']], s.invertY ? '1' : '0', (v) => { s.invertY = v === '1'; game.applySettings(); })));
  b.append(row('Master volume', range(0, 1, 0.05, s.volume, (v) => { s.volume = v; game.applySettings(); })));
  b.append(row('Music / radio', range(0, 1, 0.05, s.music, (v) => { s.music = v; game.applySettings(); })));
  b.append(row('Effects', range(0, 1, 0.05, s.sfx, (v) => { s.sfx = v; game.applySettings(); })));
  b.append(row('Ambience / weather', range(0, 1, 0.05, s.amb, (v) => { s.amb = v; game.applySettings(); })));
  b.append(row('Voices', range(0, 1, 0.05, s.voice, (v) => { s.voice = v; game.applySettings(); })));
  b.append(row('Fuel: relaxed (double range)', select([['0', 'Off'], ['1', 'On']], s.fuelRelaxed ? '1' : '0', (v) => { s.fuelRelaxed = v === '1'; game.applySettings(); })));
  b.append(row('Car radio on entry', select([['1', 'On'], ['0', 'Off']], s.radio ? '1' : '0', (v) => { s.radio = v === '1'; game.applySettings(); })));
  const info = document.createElement('p'); info.className = 'small'; info.style.marginTop = '10px';
  const modeStr = game.r.clusteredEnabled ? `${game.r.backendName} · Clustered Forward+ (${game.r.activeLightCount} lights)` : game.r.backendName;
  info.textContent = `Renderer: ${modeStr} · ${Math.round(game.r.fps)} fps · scale ${Math.round(game.r.dynScale * 100)}%`;
  b.append(info);
}

function renderWorld() {
  const b = $('world-body'); b.innerHTML = '';
  const grid = document.createElement('div'); grid.className = 'menu'; grid.style.display = 'grid'; grid.style.gridTemplateColumns = 'repeat(auto-fill,minmax(150px,1fr))';
  for (const [k, w] of Object.entries(WEATHER)) { const bt = document.createElement('button'); bt.textContent = w.label + (game.weather.kind === k ? ' ✓' : ''); bt.onclick = () => { game.weather.auto = false; game.weather.set(k as WeatherKind, false, 6); renderWorld(); }; grid.append(bt); }
  b.append(row('Dynamic weather (auto changes)', select([['1', 'On'], ['0', 'Off (hold current)']], game.weather.auto ? '1' : '0', (v) => { game.weather.auto = v === '1'; })));
  b.append(grid);
  const t = range(0, 23.99, 0.05, game.env.timeOfDay, (v) => { game.env.timeOfDay = v; lbl.textContent = `Time of day: ${game.env.clockString}`; });
  const lbl = document.createElement('span'); lbl.textContent = `Time of day: ${game.env.clockString}`;
  const r = row('', t); r.firstChild!.replaceWith(lbl); b.append(r);
  b.append(row('Freeze the clock', select([['0', 'No'], ['1', 'Yes']], game.env.paused ? '1' : '0', (v) => { game.env.paused = v === '1'; })));
  const n = document.createElement('p'); n.className = 'small'; n.textContent = 'A day in Porto Vero lasts 48 minutes. Weather changes blend over a few seconds here; in normal play they take minutes.'; b.append(n);
}

function renderControls() {
  const b = $('controls-body'); if (!b) return;
  const dev = game.input.device; const ps = game.input.padStyle === 'playstation'; const nin = game.input.padStyle === 'nintendo';
  const g = (x: string, p: string, n: string) => (ps ? p : nin ? n : x);
  const rows: [string, string, string, string][] = [
    ['Move / steer / swim / boat', 'W A S D', 'Left stick', 'Left joystick'],
    ['Look / camera orbit', 'Mouse', 'Right stick', 'Drag on the right side'],
    ['Sprint / swim faster', 'Shift (hold)', g('A', '✕', 'B') + ' (hold)', 'RUN, or push the stick to the edge'],
    ['Jump', 'Space', g('X', '□', 'Y'), 'JUMP'],
    ['Punch / fire weapon', 'Left click', g('RT', 'R2', 'ZR'), 'PUNCH'],
    ['Block / aim firearm (peek in cover)', 'Right click or Q', g('LT', 'L2', 'ZL'), 'AIM'],
    ['Take cover / crouch', 'C', 'D-pad ←', 'COVER'],
    ['Switch weapons', '1–9, Wheel, Tab, or R', g('LB', 'L1', 'L'), 'WPN'],
    ['Board car / machinery / bike / bus / boat', 'F', g('Y', '△', 'X'), 'ENTER / EXIT'],
    ['Machinery blade / bucket / forks / bed', 'Z / X', '—', '—'],
    ['Use (trunk, closet, snow, gas, shops, alley)', 'E', g('B', '○', 'A'), 'USE (appears when available)'],
    ['Side jobs & harbor gigs', 'J', 'D-pad ↓', 'JOBS'],
    ['Throttle / brake & reverse', 'W / S', g('RT / LT', 'R2 / L2', 'ZR / ZL'), 'GAS / BRAKE'],
    ['Handbrake', 'Space', g('A', '✕', 'B'), 'HAND'],
    ['Horn / boat foghorn', 'H', 'L3', 'HORN'],
    ['Headlights toggle', 'B', 'D-pad ↑', 'LTS'],
    ['Cycle AM radio stations / off', 'N or .', 'D-pad →', '—'],
    ['First-person cockpit / third-person', 'V', 'R3', 'CAM'],
    ['Skip cutscene', 'Space or Enter', g('A', '✕', 'B'), 'Skip button'],
    ['Map (full Porto Vero)', 'M', g('View', 'Share', '−'), 'MAP'],
    ['Pause', 'Esc or P', g('Menu', 'Options', '+'), 'II'],
  ];
  const col = dev === 'gamepad' ? 2 : dev === 'touch' ? 3 : 1;
  const padLabel = ps ? 'PlayStation' : nin ? 'Nintendo Switch' : 'Xbox / standard';
  b.innerHTML = `<p class="small">Showing ${dev === 'gamepad' ? padLabel + ' controller' : dev === 'touch' ? 'touch' : 'keyboard and mouse'} controls. Prompts switch to whatever you last touched.</p>
  <table class="ctable"><tr><th>Action</th><th>${dev === 'gamepad' ? 'Controller' : dev === 'touch' ? 'Touch' : 'Keyboard / mouse'}</th></tr>${rows.map((r) => `<tr><td>${r[0]}</td><td><kbd>${r[col]}</kbd></td></tr>`).join('')}</table>
  <p class="small">Tips: drive Bulldozers, Wheel Loaders, Forklifts, Dump Trucks, Tow Trucks, and Cruiser Motorcycles (press V for custom cockpits, Z/X for blades &amp; booms). Meet Nino behind Club Corallo for chloroform rags, Molotov cocktails &amp; Tommy drums. Buy outfits at Sartoria Bellini or Garment Mile Clothiers and switch anytime in your home closet.</p>`;
}

// ---------- shops & map ----------
game.onShop = (title, sub, items) => {
  $('shop-title').textContent = title; $('shop-sub').textContent = sub;
  const box = $('shop-items'); box.innerHTML = '';
  for (const it of items) { const bt = document.createElement('button'); bt.textContent = it.label; bt.disabled = !!it.disabled; if (it.disabled) bt.style.opacity = '0.45'; bt.onclick = () => { it.act(); }; box.append(bt); }
  $('shop').classList.remove('hidden');
  focusFirst($('shop'));
};
const closeShop = () => { $('shop').classList.add('hidden'); game.closeShop(); };
$('shop-close').onclick = closeShop;
const origClose = game.closeShop.bind(game);
game.closeShop = () => { $('shop').classList.add('hidden'); origClose(); };
const closeMap = () => { $('bigmap').classList.add('hidden'); if (game.state === 'menu') game.resume(); };
$('bigmap-close').onclick = closeMap;

// keyboard + gamepad navigation for menus
function visibleMenuButtons(): HTMLButtonElement[] {
  const layers = ['agegate', 'shop', 'pause', 'bigmap', 'title'];
  for (const id of layers) { const el = $(id); if (!el.classList.contains('hidden')) return Array.from(el.querySelectorAll<HTMLButtonElement>('button:not(.hidden):not([disabled])')).filter((b) => b.offsetParent !== null); }
  return [];
}
function focusFirst(el: HTMLElement | null) { if (!el) return; const b = el.querySelector<HTMLButtonElement>('button:not(.hidden):not([disabled])'); if (b && game.input.device !== 'touch') { document.querySelectorAll('.focus').forEach((x) => x.classList.remove('focus')); b.classList.add('focus'); b.focus({ preventScroll: true }); } }
function moveFocus(dir: number) {
  const bs = visibleMenuButtons(); if (!bs.length) return;
  let i = bs.findIndex((b) => b.classList.contains('focus') || b === document.activeElement);
  i = (i + dir + bs.length) % bs.length;
  document.querySelectorAll('.focus').forEach((x) => x.classList.remove('focus'));
  bs[i].classList.add('focus'); bs[i].focus({ preventScroll: true });
}
function backOut() {
  if (!$('shop').classList.contains('hidden')) closeShop();
  else if (!$('bigmap').classList.contains('hidden')) closeMap();
  else if (!$('pause').classList.contains('hidden')) closePause();
}
addEventListener('keydown', (e) => {
  if (game.state === 'playing' || e.repeat) return;
  if (e.code === 'Escape' || (e.code === 'KeyM' && !$('bigmap').classList.contains('hidden'))) { e.preventDefault(); backOut(); }
  if (e.code === 'ArrowDown') { e.preventDefault(); moveFocus(1); } if (e.code === 'ArrowUp') { e.preventDefault(); moveFocus(-1); }
});
setInterval(() => {
  const nav = game.input.pollMenuNav();
  if (game.state === 'playing' || !nav) return;
  if (nav === 'down') moveFocus(1); else if (nav === 'up') moveFocus(-1);
  else if (nav === 'ok') { const f = document.querySelector<HTMLButtonElement>('.focus') || visibleMenuButtons()[0]; f?.click(); }
  else if (nav === 'back') backOut();
}, 50);
