import * as THREE from 'three';
import type { MapRect } from './city';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export interface Blip { x: number; z: number; color: string; kind?: 'dot' | 'square' | 'star' | 'mission' | 'circle'; label?: string; r?: number }

export class HUD {
  el = $('hud');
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
  private lastCash = -1; private lastStars = ''; private lastWeaponKey = '';
  mapScale = 1.2; // px per metre on the pre-rendered expanded map
  mapBounds = { x0: -330, z0: -290, x1: 320, z1: 420 };

  show(v: boolean) { this.el.classList.toggle('hidden', !v); }

  buildMap(rects: MapRect[]) {
    const b = this.mapBounds, s = this.mapScale;
    const c = document.createElement('canvas'); c.width = (b.x1 - b.x0) * s; c.height = (b.z1 - b.z0) * s;
    const g = c.getContext('2d')!;
    g.fillStyle = '#2a2b2d'; g.fillRect(0, 0, c.width, c.height);
    const col: Record<string, string> = { water: '#1c3a46', road: '#4a4b4d', quay: '#55524c', block: '#6b675f', piazza: '#7d7466', building: '#8f8778', landmark: '#b0905a', pier: '#7a6650' };
    const order = ['water', 'quay', 'road', 'block', 'piazza', 'pier', 'building', 'landmark'];
    for (const k of order) for (const r of rects) if (r.kind === k) { g.fillStyle = col[k]; g.fillRect((r.x0 - b.x0) * s, (r.z0 - b.z0) * s, (r.x1 - r.x0) * s, (r.z1 - r.z0) * s); }
    this.mapImg = c;
  }

  update(dt: number, d: {
    cash: number; health: number; stamina: number; stars: number; searching: boolean; clock: string; weather: string;
    inCar: boolean; mph: number; fuel: number; engine: string; radio?: string;
    weaponLabel?: string; weaponSlot?: number; ownedSlots?: boolean[]; inCover?: boolean;
    px: number; pz: number; heading: number; blips: Blip[]; objective: string;
  }) {
    if (d.cash !== this.lastCash) { this.cash.textContent = '$' + Math.floor(d.cash).toLocaleString('en-US'); this.lastCash = d.cash; }
    const starKey = d.stars + (d.searching ? 's' : '');
    if (starKey !== this.lastStars) { this.lastStars = starKey; this.stars.innerHTML = d.stars ? Array.from({ length: 5 }, (_, i) => `<span class="${i < d.stars ? '' : 'off'}">★</span>`).join('') : ''; this.stars.classList.toggle('flash', d.searching); }
    this.clock.textContent = `${d.clock} · ${d.weather}`;
    this.health.style.width = `${Math.max(0, d.health)}%`;
    this.health.style.background = d.health < 30 ? '#d24a3a' : '#7fbf5f';
    this.stamina.style.width = `${d.stamina}%`;

    // Equipped weapon badge (hidden while driving)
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
      this.drawSpeedo(d.mph, d.fuel, !!d.engine);
      const rTxt = d.radio || '';
      if (this.radioEl.textContent !== rTxt) this.radioEl.textContent = rTxt;
      if (this.engine.textContent !== d.engine) this.engine.textContent = d.engine;
    }
    if (this.obj.textContent !== d.objective) this.obj.textContent = d.objective;
    // toast and dialog timers
    if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) this.toast.style.opacity = '0'; }
    if (this.dialogT > 0) { this.dialogT -= dt; if (this.dialogT <= 0) this.nextDialog(); }
    if (this.flashV > 0) { this.flashV = Math.max(0, this.flashV - dt * 4); this.flash.style.opacity = String(this.flashV * 0.6); }
    this.drawMini(d.px, d.pz, d.heading, d.blips);
  }

  /** Draw a 1950s chrome-bezel analog speedometer + curved fuel gauge. */
  private drawSpeedo(mph: number, fuel: number, warn: boolean) {
    const g = this.sctx, W = this.speedo.width, H = this.speedo.height;
    const cx = W / 2, cy = H / 2, R = W / 2 - 5;
    g.clearRect(0, 0, W, H);

    // Outer chrome/brass bezel
    const bez = g.createLinearGradient(0, 0, W, H);
    bez.addColorStop(0, '#ebe2ce'); bez.addColorStop(0.45, '#8c7d62'); bez.addColorStop(0.75, '#f4ebd8'); bez.addColorStop(1, '#4c4437');
    g.beginPath(); g.arc(cx, cy, R + 3, 0, Math.PI * 2); g.fillStyle = bez; g.fill();

    // Inner vintage face (deep charcoal with warm amber backlight)
    const face = g.createRadialGradient(cx, cy - 8, 8, cx, cy, R - 2);
    face.addColorStop(0, '#27241e'); face.addColorStop(0.75, '#151412'); face.addColorStop(1, '#0c0b0a');
    g.beginPath(); g.arc(cx, cy, R - 2, 0, Math.PI * 2); g.fillStyle = face; g.fill();

    // Subtle brass inner ring
    g.strokeStyle = 'rgba(217,180,106,0.35)'; g.lineWidth = 1.5;
    g.beginPath(); g.arc(cx, cy, R - 7, 0, Math.PI * 2); g.stroke();

    // Speed arc ticks (0..120 MPH across 135° .. 405°)
    const a0 = Math.PI * 0.78, a1 = Math.PI * 2.22;
    const maxMph = 120;
    g.font = 'bold 10px Georgia, serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let v = 0; v <= maxMph; v += 5) {
      const a = a0 + (v / maxMph) * (a1 - a0);
      const major = v % 20 === 0;
      const mid = v % 10 === 0;
      const rOut = R - 10;
      const rIn = major ? R - 21 : mid ? R - 17 : R - 14;
      g.strokeStyle = v >= 95 ? '#d95340' : major ? '#f3e5c0' : 'rgba(230,214,178,0.48)';
      g.lineWidth = major ? 2 : 1;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
      g.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
      g.stroke();
      if (major) {
        g.fillStyle = v >= 100 ? '#e0604c' : '#e8dac0';
        g.fillText(String(v), cx + Math.cos(a) * (R - 31), cy + Math.sin(a) * (R - 31));
      }
    }

    // Bottom curved fuel gauge arc (E .. F)
    const f0 = Math.PI * 0.66, f1 = Math.PI * 0.34;
    const fFrac = Math.max(0, Math.min(1, fuel));
    g.lineWidth = 5; g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,255,255,0.12)';
    g.beginPath(); g.arc(cx, cy, R - 22, f1, f0); g.stroke();
    g.strokeStyle = fFrac < 0.16 ? '#e04838' : '#e4a846';
    g.beginPath(); g.arc(cx, cy, R - 22, f0 - fFrac * (f0 - f1), f0); g.stroke();
    g.font = 'bold 9px sans-serif';
    g.fillStyle = fFrac < 0.16 ? '#ff6a58' : '#d8c9a8';
    g.fillText('E', cx - 28, cy + R - 21);
    g.fillText('F', cx + 28, cy + R - 21);

    // Warning lamp dot (top of dial when damaged/overheated)
    if (warn) {
      g.fillStyle = '#ff4b3a';
      g.beginPath(); g.arc(cx, cy - 22, 3.5, 0, Math.PI * 2); g.fill();
    }

    // Digital readout inset
    g.fillStyle = '#f6ecd6';
    g.font = 'bold 20px Georgia, serif';
    g.fillText(String(Math.round(mph)), cx, cy + 20);
    g.fillStyle = '#b9ad96';
    g.font = 'bold 8px sans-serif';
    g.fillText('MPH', cx, cy + 33);

    // Red vintage speedometer needle
    const spdFrac = Math.max(0, Math.min(1, mph / maxMph));
    const na = a0 + spdFrac * (a1 - a0);
    g.save();
    g.translate(cx, cy);
    g.rotate(na);
    g.fillStyle = '#e0442c';
    g.beginPath();
    g.moveTo(-12, -2.5); g.lineTo(R - 17, -1); g.lineTo(R - 17, 1); g.lineTo(-12, 2.5);
    g.closePath(); g.fill();
    g.restore();

    // Brushed chrome needle cap
    g.beginPath(); g.arc(cx, cy, 7.5, 0, Math.PI * 2); g.fillStyle = '#d9ccb0'; g.fill();
    g.beginPath(); g.arc(cx, cy, 4, 0, Math.PI * 2); g.fillStyle = '#3a342c'; g.fill();
  }

  private drawMini(px: number, pz: number, heading: number, blips: Blip[]) {
    const g = this.mctx, W = this.mini.width, H = this.mini.height;
    const b = this.mapBounds, s = this.mapScale;
    g.save();
    g.clearRect(0, 0, W, H);
    g.beginPath(); g.arc(W / 2, H / 2, W / 2, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#1b1c1e'; g.fillRect(0, 0, W, H);
    const zoom = 1.25; // minimap px per map px
    g.translate(W / 2, H / 2);
    g.rotate(heading);
    g.scale(zoom, zoom);
    if (this.mapImg) g.drawImage(this.mapImg, -(px - b.x0) * s, -(pz - b.z0) * s);
    // blips
    for (const bl of blips) {
      const x = (bl.x - px) * s, y = (bl.z - pz) * s;
      if (bl.kind === 'circle') { g.save(); g.fillStyle = bl.color; g.strokeStyle = 'rgba(120,150,255,0.7)'; g.lineWidth = 1.5 / zoom; g.beginPath(); g.arc(x, y, (bl.r || 40) * s, 0, Math.PI * 2); g.fill(); g.stroke(); g.restore(); continue; }
      const r = Math.hypot(x, y); const maxR = W / 2 / zoom - 6;
      let bx = x, by = y; if (r > maxR) { bx = (x / r) * maxR; by = (y / r) * maxR; }
      g.save(); g.translate(bx, by); g.rotate(-heading);
      g.fillStyle = bl.color; g.strokeStyle = '#000'; g.lineWidth = 1.5;
      if (bl.kind === 'mission') { g.beginPath(); g.arc(0, 0, 6, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#111'; g.font = 'bold 8px sans-serif'; g.textAlign = 'center'; g.fillText(bl.label || '', 0, 3); }
      else if (bl.kind === 'square') { g.fillRect(-4, -4, 8, 8); g.strokeRect(-4, -4, 8, 8); }
      else { g.beginPath(); g.arc(0, 0, 3.5, 0, 7); g.fill(); g.stroke(); }
      g.restore();
    }
    g.restore();
    // player arrow (always up)
    g.save(); g.translate(W / 2, H / 2);
    g.fillStyle = '#f3ede2'; g.strokeStyle = '#000'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(0, -8); g.lineTo(6, 6); g.lineTo(0, 3); g.lineTo(-6, 6); g.closePath(); g.fill(); g.stroke();
    g.restore();
    // north marker
    g.save(); g.translate(W / 2, H / 2); g.rotate(heading); g.fillStyle = '#d9b46a'; g.font = 'bold 13px Georgia'; g.textAlign = 'center'; g.fillText('N', 0, -H / 2 + 16); g.restore();
  }

  drawBigMap(canvas: HTMLCanvasElement, px: number, pz: number, blips: Blip[]) {
    const g = canvas.getContext('2d')!; const b = this.mapBounds;
    if (!this.mapImg) return;
    const sc = Math.min(canvas.width / this.mapImg.width, canvas.height / this.mapImg.height);
    g.fillStyle = '#1b1c1e'; g.fillRect(0, 0, canvas.width, canvas.height);
    const ox = (canvas.width - this.mapImg.width * sc) / 2, oy = (canvas.height - this.mapImg.height * sc) / 2;
    g.drawImage(this.mapImg, ox, oy, this.mapImg.width * sc, this.mapImg.height * sc);
    const toC = (x: number, z: number) => [ox + (x - b.x0) * this.mapScale * sc, oy + (z - b.z0) * this.mapScale * sc];

    // Draw markers first, then de-overlapped pill labels on top so zero names collide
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

  setPrompt(t: string) { if (this.prompt.textContent !== t) this.prompt.textContent = t; }
  showToast(t: string, secs = 2.5) { this.toast.textContent = t; this.toast.style.opacity = '1'; this.toastT = secs; }
  say(who: string, text: string, secs?: number) { this.dialogQueue.push({ who, text, t: secs ?? Math.max(2.5, text.length * 0.06) }); if (this.dialogT <= 0) this.nextDialog(); }
  /** Voice hook: called as each line appears; returns its spoken length so the subtitle stays up for it. */
  onLine: (who: string, text: string) => number = () => 0;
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
