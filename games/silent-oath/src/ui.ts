import * as THREE from 'three';
import type { MapRect } from './city';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export interface Blip { x: number; z: number; color: string; kind?: 'dot' | 'square' | 'star' | 'mission' | 'circle'; label?: string; r?: number }

export class HUD {
  el = $('hud');
  private districtEl = document.getElementById('hud-district');
  private obj = $('hud-objective'); private cash = $('hud-cash'); private stars = $('hud-stars'); private clock = $('hud-clock');
  private weaponEl = $('hud-weapon');
  private coverEl = document.getElementById('hud-cover');
  private health = $('hud-health').firstElementChild as HTMLElement; private stamina = $('hud-stamina').firstElementChild as HTMLElement;
  private car = $('hud-car');
  private speedo = $<HTMLCanvasElement>('hud-speedo'); private sctx = this.speedo.getContext('2d')!;
  private radioEl = $('hud-radio'); private engine = $('hud-engine');
  private prompt = $('hud-prompt'); private toast = $('hud-toast'); private dialog = $('hud-dialog'); private cross = $('hud-crosshair'); private flash = $('hud-flash'); private banner = $('hud-banner');
  private mini = $<HTMLCanvasElement>('minimap'); private mctx = this.mini.getContext('2d')!;
  private mapImg: HTMLCanvasElement | null = null;
  private toastT = 0; private dialogT = 0; private flashV = 0;
  private dialogQueue: { who: string; text: string; t: number }[] = [];
  private lastCash = -1; private lastStars = ''; private lastWeaponKey = ''; private lastPromptRaw = '';
  mapScale = 1.2; // px per metre on the pre-rendered expanded map
  mapBounds = { x0: -330, z0: -290, x1: 320, z1: 420 };

  show(v: boolean) { this.el.classList.toggle('hidden', !v); }

  buildMap(rects: MapRect[]) {
    const b = this.mapBounds, s = this.mapScale;
    const c = document.createElement('canvas'); c.width = (b.x1 - b.x0) * s; c.height = (b.z1 - b.z0) * s;
    const g = c.getContext('2d')!;
    g.fillStyle = '#12161c'; g.fillRect(0, 0, c.width, c.height);
    const col: Record<string, string> = {
      water: '#10313e',
      road: '#343b45',
      quay: '#252a30',
      block: '#1b2027',
      piazza: '#2c3138',
      building: '#262b33',
      landmark: '#8a6f3e',
      pier: '#3c362e',
    };
    const order = ['water', 'quay', 'road', 'block', 'piazza', 'pier', 'building', 'landmark'];
    for (const k of order) for (const r of rects) if (r.kind === k) {
      g.fillStyle = col[k];
      g.fillRect((r.x0 - b.x0) * s, (r.z0 - b.z0) * s, (r.x1 - r.x0) * s, (r.z1 - r.z0) * s);
    }
    this.mapImg = c;
  }

  update(dt: number, d: {
    cash: number; health: number; stamina: number; stars: number; searching: boolean; clock: string; weather: string; district?: string;
    inCar: boolean; mph: number; rpm?: number; gear?: string; fuel: number; engine: string; radio?: string;
    weaponLabel?: string; weaponSlot?: number; ownedSlots?: boolean[]; inCover?: boolean;
    px: number; pz: number; heading: number; blips: Blip[]; objective: string;
  }) {
    if (this.districtEl && d.district && this.districtEl.textContent !== d.district) this.districtEl.textContent = d.district;
    if (d.cash !== this.lastCash) { this.cash.textContent = '$' + Math.floor(d.cash).toLocaleString('en-US'); this.lastCash = d.cash; }
    const starKey = d.stars + (d.searching ? 's' : '');
    if (starKey !== this.lastStars) { this.lastStars = starKey; this.stars.innerHTML = d.stars ? Array.from({ length: 5 }, (_, i) => `<span class="${i < d.stars ? '' : 'off'}">★</span>`).join('') : ''; this.stars.classList.toggle('flash', d.searching); }
    this.clock.textContent = `${d.clock} · ${d.weather}`;
    this.health.style.width = `${Math.max(0, d.health)}%`;
    this.health.style.background = d.health < 30 ? '#e05244' : '#6ec47a';
    this.stamina.style.width = `${d.stamina}%`;

    const wKey = d.inCar ? '' : `${d.weaponLabel || ''}|${d.weaponSlot ?? 0}|${(d.ownedSlots || []).join(',')}`;
    if (wKey !== this.lastWeaponKey) {
      this.lastWeaponKey = wKey;
      if (!wKey) this.weaponEl.innerHTML = '';
      else {
        const slots = (d.ownedSlots || [true, false, false, false, false, false, false, false, false]).map((have, i) =>
          `<i class="${i === (d.weaponSlot ?? 0) ? 'on' : have ? 'have' : ''}">${i + 1}</i>`
        ).join('');
        this.weaponEl.innerHTML = `<span class="wname">${d.weaponLabel}</span><span class="wslots">${slots}</span>`;
      }
    }
    if (this.coverEl) this.coverEl.classList.toggle('hidden', !d.inCover || d.inCar);

    this.car.classList.toggle('hidden', !d.inCar);
    if (d.inCar) {
      this.drawSpeedo(d.mph, d.rpm ?? Math.min(1, d.mph / 95), d.gear || 'D', d.fuel, !!d.engine);
      const rTxt = d.radio || '';
      if (this.radioEl.textContent !== rTxt) this.radioEl.textContent = rTxt;
      if (this.engine.textContent !== d.engine) this.engine.textContent = d.engine;
    }
    if (this.obj.textContent !== d.objective) this.obj.textContent = d.objective;
    if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) this.toast.style.opacity = '0'; }
    if (this.dialogT > 0) { this.dialogT -= dt; if (this.dialogT <= 0 && this.speaking() && this.dialogT > -20) this.dialogT = 0.05; else if (this.dialogT <= 0) this.nextDialog(); }
    if (this.flashV > 0) { this.flashV = Math.max(0, this.flashV - dt * 4); this.flash.style.opacity = String(this.flashV * 0.6); }
    this.drawMini(d.px, d.pz, d.heading, d.blips);
  }

  /** Draw a sleek minimal modern AAA radial tachometer + crisp digital MPH & gear HUD cluster. */
  private drawSpeedo(mph: number, rpm: number, gear: string, fuel: number, warn: boolean) {
    const g = this.sctx, W = this.speedo.width, H = this.speedo.height;
    const cx = W / 2, cy = H / 2, R = W / 2 - 12;
    g.clearRect(0, 0, W, H);

    // Translucent obsidian radial backdrop
    const bg = g.createRadialGradient(cx, cy, R * 0.18, cx, cy, R + 8);
    bg.addColorStop(0, 'rgba(10,12,16,0.72)');
    bg.addColorStop(0.84, 'rgba(10,12,16,0.52)');
    bg.addColorStop(1, 'rgba(10,12,16,0.0)');
    g.beginPath(); g.arc(cx, cy, R + 8, 0, Math.PI * 2); g.fillStyle = bg; g.fill();

    // Sweeping 250-degree tachometer arc (140 deg .. 390 deg)
    const a0 = Math.PI * 0.78, a1 = Math.PI * 2.18;
    const span = a1 - a0;
    const rev = Math.max(0.06, Math.min(1, rpm * 0.85 + Math.min(1, mph / 110) * 0.25));

    // Faint outer track ring + redline segment
    g.lineWidth = 3; g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,255,255,0.16)';
    g.beginPath(); g.arc(cx, cy, R, a0, a1); g.stroke();
    g.strokeStyle = '#e84830';
    g.beginPath(); g.arc(cx, cy, R, a0 + span * 0.82, a1); g.stroke();

    // Active illuminated progress arc
    const actGrad = g.createLinearGradient(0, H, W, 0);
    actGrad.addColorStop(0, '#f3ede2'); actGrad.addColorStop(0.65, '#e8b658'); actGrad.addColorStop(1, '#f04e32');
    g.strokeStyle = actGrad; g.lineWidth = 4;
    g.beginPath(); g.arc(cx, cy, R, a0, a0 + span * rev); g.stroke();

    // Fine calibrated tick marks & RPM digits (0..8)
    g.font = '600 11px -apple-system, BlinkMacSystemFont, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const totalTicks = 40;
    for (let i = 0; i <= totalTicks; i++) {
      const f = i / totalTicks;
      const a = a0 + f * span;
      const major = i % 5 === 0;
      const red = f >= 0.82;
      const rOut = R - 5;
      const rIn = major ? R - 16 : R - 11;
      g.strokeStyle = red ? '#e84830' : major ? 'rgba(244,239,229,0.92)' : 'rgba(244,239,229,0.34)';
      g.lineWidth = major ? 2 : 1;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
      g.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
      g.stroke();
      if (major) {
        g.fillStyle = red ? '#f0624a' : 'rgba(232,226,214,0.82)';
        g.fillText(String(i / 5), cx + Math.cos(a) * (R - 27), cy + Math.sin(a) * (R - 27));
      }
    }

    // Crisp red needle tip gliding along the outer scale
    const na = a0 + span * rev;
    g.strokeStyle = '#ff5432'; g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(cx + Math.cos(na) * (R - 19), cy + Math.sin(na) * (R - 19));
    g.lineTo(cx + Math.cos(na) * (R + 4), cy + Math.sin(na) * (R + 4));
    g.stroke();

    // Crisp Gear indicator box above speed
    g.fillStyle = 'rgba(255,255,255,0.10)';
    g.strokeStyle = 'rgba(244,239,229,0.38)'; g.lineWidth = 1.2;
    g.beginPath(); g.roundRect(cx - 14, cy - 42, 28, 22, 4); g.fill(); g.stroke();
    g.fillStyle = '#f5f0e6';
    g.font = '700 13px -apple-system, BlinkMacSystemFont, sans-serif';
    g.fillText(gear, cx, cy - 31);

    // Oversized ultra-crisp digital MPH readout
    g.fillStyle = '#ffffff';
    g.font = '300 46px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    g.fillText(String(Math.round(mph)), cx, cy + 12);
    g.fillStyle = 'rgba(232,226,214,0.68)';
    g.font = '700 10px -apple-system, BlinkMacSystemFont, sans-serif';
    g.fillText('MPH', cx, cy + 39);

    // Slim bottom fuel bar arc
    const fFrac = Math.max(0, Math.min(1, fuel));
    const f0 = Math.PI * 0.63, f1 = Math.PI * 0.37;
    g.lineWidth = 3.5; g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,255,255,0.14)';
    g.beginPath(); g.arc(cx, cy, R - 18, f1, f0); g.stroke();
    g.strokeStyle = fFrac < 0.16 ? '#e84830' : '#d9b46a';
    g.beginPath(); g.arc(cx, cy, R - 18, f0 - fFrac * (f0 - f1), f0); g.stroke();

    if (warn) {
      g.fillStyle = '#ff4b3a';
      g.beginPath(); g.arc(cx + 28, cy - 31, 4, 0, Math.PI * 2); g.fill();
    }
  }

  private drawMini(px: number, pz: number, heading: number, blips: Blip[]) {
    const g = this.mctx, W = this.mini.width, H = this.mini.height;
    const b = this.mapBounds, s = this.mapScale;
    g.save();
    g.clearRect(0, 0, W, H);
    g.beginPath(); g.arc(W / 2, H / 2, W / 2, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#0f1419'; g.fillRect(0, 0, W, H);
    const zoom = 1.45;
    g.translate(W / 2, H / 2);
    g.rotate(heading);
    g.scale(zoom, zoom);
    if (this.mapImg) g.drawImage(this.mapImg, -(px - b.x0) * s, -(pz - b.z0) * s);
    // Subtle topographic range circles
    g.strokeStyle = 'rgba(255,255,255,0.06)'; g.lineWidth = 1 / zoom;
    g.beginPath(); g.arc(0, 0, 32, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(0, 0, 62, 0, Math.PI * 2); g.stroke();
    // blips
    for (const bl of blips) {
      const x = (bl.x - px) * s, y = (bl.z - pz) * s;
      if (bl.kind === 'circle') { g.save(); g.fillStyle = bl.color; g.strokeStyle = 'rgba(120,170,255,0.75)'; g.lineWidth = 1.5 / zoom; g.beginPath(); g.arc(x, y, (bl.r || 40) * s, 0, Math.PI * 2); g.fill(); g.stroke(); g.restore(); continue; }
      const r = Math.hypot(x, y); const maxR = W / 2 / zoom - 7;
      let bx = x, by = y; if (r > maxR) { bx = (x / r) * maxR; by = (y / r) * maxR; }
      g.save(); g.translate(bx, by); g.rotate(-heading);
      g.fillStyle = bl.color; g.strokeStyle = '#07090c'; g.lineWidth = 1.5;
      if (bl.kind === 'mission') { g.beginPath(); g.arc(0, 0, 6, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#0b0c0e'; g.font = 'bold 8px sans-serif'; g.textAlign = 'center'; g.fillText(bl.label || '', 0, 3); }
      else if (bl.kind === 'square') { g.fillRect(-4, -4, 8, 8); g.strokeRect(-4, -4, 8, 8); }
      else { g.beginPath(); g.arc(0, 0, 3.5, 0, 7); g.fill(); g.stroke(); }
      g.restore();
    }
    g.restore();
    // Subtle inner edge vignette
    const vig = g.createRadialGradient(W / 2, H / 2, W * 0.34, W / 2, H / 2, W * 0.5);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(5,8,12,0.52)');
    g.fillStyle = vig; g.beginPath(); g.arc(W / 2, H / 2, W / 2, 0, Math.PI * 2); g.fill();
    // Sleek player directional chevron
    g.save(); g.translate(W / 2, H / 2);
    g.fillStyle = '#ffffff'; g.strokeStyle = '#06080a'; g.lineWidth = 1.8;
    g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 7); g.lineTo(0, 3); g.lineTo(-7, 7); g.closePath(); g.fill(); g.stroke();
    g.restore();
    // Crisp dark circular 'N' compass badge
    g.save(); g.translate(W / 2, H / 2); g.rotate(heading);
    g.fillStyle = '#0b0d11'; g.strokeStyle = 'rgba(217,180,106,0.85)'; g.lineWidth = 1.5;
    g.beginPath(); g.arc(0, -H / 2 + 14, 10, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#f4efe5'; g.font = '700 10px -apple-system, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('N', 0, -H / 2 + 14.5);
    g.restore();
  }

  drawBigMap(canvas: HTMLCanvasElement, px: number, pz: number, blips: Blip[]) {
    const g = canvas.getContext('2d')!; const b = this.mapBounds;
    if (!this.mapImg) return;
    const sc = Math.min(canvas.width / this.mapImg.width, canvas.height / this.mapImg.height);
    g.fillStyle = '#12161c'; g.fillRect(0, 0, canvas.width, canvas.height);
    const ox = (canvas.width - this.mapImg.width * sc) / 2, oy = (canvas.height - this.mapImg.height * sc) / 2;
    g.drawImage(this.mapImg, ox, oy, this.mapImg.width * sc, this.mapImg.height * sc);
    const toC = (x: number, z: number) => [ox + (x - b.x0) * this.mapScale * sc, oy + (z - b.z0) * this.mapScale * sc];

    const labelsToDraw: { x: number; y: number; text: string; color: string }[] = [];
    for (const bl of blips) {
      const [x, y] = toC(bl.x, bl.z);
      if (bl.kind === 'circle') { g.fillStyle = bl.color; g.beginPath(); g.arc(x, y, (bl.r || 40) * this.mapScale * sc, 0, 7); g.fill(); g.strokeStyle = 'rgba(120,150,255,0.8)'; g.lineWidth = 2; g.stroke(); g.lineWidth = 1; continue; }
      g.fillStyle = bl.color; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1.5; g.stroke();
      if (bl.label) labelsToDraw.push({ x, y, text: bl.label, color: bl.color });
    }
    g.font = 'bold 12px -apple-system, BlinkMacSystemFont, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
    const placed: { x0: number; y0: number; x1: number; y1: number }[] = [];
    const hits = (r: { x0: number; y0: number; x1: number; y1: number }) =>
      placed.some((p) => !(r.x1 < p.x0 || r.x0 > p.x1 || r.y1 < p.y0 || r.y0 > p.y1));

    for (const lb of labelsToDraw) {
      const w = g.measureText(lb.text).width + 12;
      const h = 20;
      const tries = [
        [lb.x + 11, lb.y],
        [lb.x - w - 11, lb.y],
        [lb.x + 11, lb.y - 22],
        [lb.x + 11, lb.y + 22],
        [lb.x - w - 11, lb.y - 22],
        [lb.x - w - 11, lb.y + 22],
        [lb.x - w / 2, lb.y - 24],
        [lb.x - w / 2, lb.y + 24],
      ];
      let chosen = tries[0];
      for (const cand of tries) {
        const cx0 = Math.max(8, Math.min(canvas.width - w - 8, cand[0]));
        const cy0 = Math.max(46, Math.min(canvas.height - h - 8, cand[1] - h / 2));
        const rect = { x0: cx0, y0: cy0, x1: cx0 + w, y1: cy0 + h };
        if (!hits(rect)) { chosen = [cx0, cy0 + h / 2]; placed.push(rect); break; }
      }
      const rx = Math.max(8, Math.min(canvas.width - w - 8, chosen[0]));
      const ry = Math.max(46, Math.min(canvas.height - h - 8, chosen[1] - h / 2));
      g.fillStyle = 'rgba(14,14,16,0.82)';
      g.strokeStyle = 'rgba(217,180,106,0.45)'; g.lineWidth = 1;
      g.beginPath(); g.roundRect(rx, ry, w, h, 5); g.fill(); g.stroke();
      g.fillStyle = '#f3ede2';
      g.fillText(lb.text, rx + 6, ry + h / 2 + 0.5);
    }

    const [x, y] = toC(px, pz); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.strokeStyle = '#d9b46a'; g.lineWidth = 3; g.stroke();
    g.fillStyle = 'rgba(14,14,16,0.82)'; g.fillRect(14, 12, 285, 34);
    g.fillStyle = '#d9b46a'; g.font = 'bold 20px Georgia'; g.textBaseline = 'alphabetic'; g.fillText('Porto Vero · 1954', 22, 35);
  }

  setPrompt(t: string) {
    if (this.lastPromptRaw === t) return;
    this.lastPromptRaw = t;
    if (!t) { this.prompt.innerHTML = ''; return; }
    // Style leading key triggers ("F — Enter car" or "[E] Talk") into crisp frosted keycap pills
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const m = t.match(/^\[?([A-Za-z0-9/]+)\]?\s*(?:—|-|:|\s)\s*(.+)$/);
    this.prompt.innerHTML = m ? `<kbd>${esc(m[1])}</kbd><span>${esc(m[2])}</span>` : esc(t);
  }
  showToast(t: string, secs = 2.5) { this.toast.textContent = t; this.toast.style.opacity = '1'; this.toastT = secs; }
  say(who: string, text: string, secs?: number) { this.dialogQueue.push({ who, text, t: secs ?? Math.max(2.5, text.length * 0.06) }); this.onQueue(who, text); if (this.dialogT <= 0) this.nextDialog(); }
  /** Voice hook: called as each line appears; returns its spoken length so the subtitle stays up for it. */
  onLine: (who: string, text: string) => number = () => 0;
  /** Voice hooks: prefetch a queued line; report whether the current line is still being spoken. */
  onQueue: (who: string, text: string) => void = () => {};
  speaking: () => boolean = () => false;
  onClear: () => void = () => {};
  clearDialog() { this.dialogQueue = []; this.dialogT = 0; this.dialog.classList.add('hidden'); this.onClear(); }
  showCutsceneLine(who: string, text: string): number {
    this.dialogQueue = [];
    this.dialogT = 999;
    (this.dialog.querySelector('b') as HTMLElement).textContent = who;
    (this.dialog.querySelector('span') as HTMLElement).textContent = text;
    this.dialog.classList.remove('hidden');
    if (who && !/^(tip|hint)$/i.test(who)) {
      const d = this.onLine(who, text);
      if (d > 0) return d;
    }
    return Math.max(2.5, text.length * 0.055);
  }
  private nextDialog() {
    const n = this.dialogQueue.shift();
    if (!n) { this.dialog.classList.add('hidden'); return; }
    (this.dialog.querySelector('b') as HTMLElement).textContent = n.who;
    (this.dialog.querySelector('span') as HTMLElement).textContent = n.text;
    this.dialog.classList.remove('hidden'); this.dialogT = n.t;
    if (n.who && !/^(tip|hint)$/i.test(n.who)) { const d = this.onLine(n.who, n.text); if (d > 0) this.dialogT = Math.max(n.t, d + 0.3); }
  }
  get talking() { return this.dialogT > 0 || this.dialogQueue.length > 0; }
  setCrosshair(v: boolean) { this.cross.style.opacity = v ? '1' : '0'; }
  doFlash(v: number) { this.flashV = Math.max(this.flashV, v); }
  showBanner(title: string, sub = '', secs = 3) { this.banner.innerHTML = `${title}${sub ? `<small>${sub}</small>` : ''}`; this.banner.classList.remove('hidden'); if (secs > 0) setTimeout(() => this.banner.classList.add('hidden'), secs * 1000); }
  hideBanner() { this.banner.classList.add('hidden'); }
}

export function vec2str(v: THREE.Vector3) { return `${v.x.toFixed(1)},${v.z.toFixed(1)}`; }
