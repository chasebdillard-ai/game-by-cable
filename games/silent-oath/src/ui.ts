import * as THREE from 'three';
import type { MapRect } from './city';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export interface Blip { x: number; z: number; color: string; kind?: 'dot' | 'square' | 'star' | 'mission' | 'circle'; label?: string; r?: number }

export class HUD {
  el = $('hud');
  private obj = $('hud-objective'); private cash = $('hud-cash'); private stars = $('hud-stars'); private clock = $('hud-clock');
  private health = $('hud-health').firstElementChild as HTMLElement; private stamina = $('hud-stamina').firstElementChild as HTMLElement;
  private car = $('hud-car'); private speed = $('hud-speed').querySelector('b') as HTMLElement; private fuelBar = $('hud-fuel').querySelector('.bar>div') as HTMLElement; private fuelEl = $('hud-fuel'); private engine = $('hud-engine');
  private prompt = $('hud-prompt'); private toast = $('hud-toast'); private dialog = $('hud-dialog'); private cross = $('hud-crosshair'); private flash = $('hud-flash'); private banner = $('hud-banner');
  private mini = $<HTMLCanvasElement>('minimap'); private mctx = this.mini.getContext('2d')!;
  private mapImg: HTMLCanvasElement | null = null;
  private toastT = 0; private dialogT = 0; private flashV = 0;
  private dialogQueue: { who: string; text: string; t: number }[] = [];
  private lastCash = -1; private lastStars = '';
  mapScale = 2; // px per metre on the pre-rendered map
  mapBounds = { x0: -160, z0: -150, x1: 160, z1: 200 };

  show(v: boolean) { this.el.classList.toggle('hidden', !v); }

  buildMap(rects: MapRect[]) {
    const b = this.mapBounds, s = this.mapScale;
    const c = document.createElement('canvas'); c.width = (b.x1 - b.x0) * s; c.height = (b.z1 - b.z0) * s;
    const g = c.getContext('2d')!;
    g.fillStyle = '#2a2b2d'; g.fillRect(0, 0, c.width, c.height);
    const col: Record<string, string> = { water: '#1c3a46', road: '#4a4b4d', quay: '#55524c', block: '#6b675f', piazza: '#7d7466', building: '#8f8778', landmark: '#b0905a', pier: '#7a6650' };
    const order = ['water', 'quay', 'road', 'block', 'piazza', 'pier', 'building', 'landmark'];
    for (const k of order) for (const r of rects) if (r.kind === k) { g.fillStyle = col[k]; g.fillRect((r.x0 - b.x0) * s, (r.z0 - b.z0) * s, (r.x1 - r.x0) * s, (r.z1 - r.z0) * s); }
    g.font = 'bold 11px sans-serif'; g.fillStyle = '#f3ede2'; g.textAlign = 'center';
    for (const r of rects) if (r.label && r.kind === 'landmark') g.fillText(r.label, ((r.x0 + r.x1) / 2 - b.x0) * s, ((r.z0 + r.z1) / 2 - b.z0) * s + 4);
    this.mapImg = c;
  }

  update(dt: number, d: { cash: number; health: number; stamina: number; stars: number; searching: boolean; clock: string; weather: string; inCar: boolean; mph: number; fuel: number; engine: string; px: number; pz: number; heading: number; blips: Blip[]; objective: string }) {
    if (d.cash !== this.lastCash) { this.cash.textContent = '$' + Math.floor(d.cash).toLocaleString('en-US'); this.lastCash = d.cash; }
    const starKey = d.stars + (d.searching ? 's' : '');
    if (starKey !== this.lastStars) { this.lastStars = starKey; this.stars.innerHTML = d.stars ? Array.from({ length: 5 }, (_, i) => `<span class="${i < d.stars ? '' : 'off'}">★</span>`).join('') : ''; this.stars.classList.toggle('flash', d.searching); }
    this.clock.textContent = `${d.clock} · ${d.weather}`;
    this.health.style.width = `${Math.max(0, d.health)}%`;
    this.health.style.background = d.health < 30 ? '#d24a3a' : '#7fbf5f';
    this.stamina.style.width = `${d.stamina}%`;
    this.car.classList.toggle('hidden', !d.inCar);
    if (d.inCar) {
      this.speed.textContent = String(Math.round(d.mph));
      this.fuelBar.style.width = `${Math.max(0, Math.min(1, d.fuel)) * 100}%`;
      this.fuelEl.classList.toggle('low', d.fuel < 0.15);
      this.engine.textContent = d.engine;
    }
    if (this.obj.textContent !== d.objective) this.obj.textContent = d.objective;
    // toast and dialog timers
    if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) this.toast.style.opacity = '0'; }
    if (this.dialogT > 0) { this.dialogT -= dt; if (this.dialogT <= 0) this.nextDialog(); }
    if (this.flashV > 0) { this.flashV = Math.max(0, this.flashV - dt * 4); this.flash.style.opacity = String(this.flashV * 0.6); }
    this.drawMini(d.px, d.pz, d.heading, d.blips);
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
    g.font = 'bold 13px sans-serif'; g.textAlign = 'left';
    for (const bl of blips) { const [x, y] = toC(bl.x, bl.z); if (bl.kind === 'circle') { g.fillStyle = bl.color; g.beginPath(); g.arc(x, y, (bl.r || 40) * this.mapScale * sc, 0, 7); g.fill(); g.strokeStyle = 'rgba(120,150,255,0.8)'; g.lineWidth = 2; g.stroke(); g.lineWidth = 1; continue; } g.fillStyle = bl.color; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.strokeStyle = '#000'; g.stroke(); if (bl.label) { g.fillStyle = '#fff'; g.fillText(bl.label, x + 10, y + 4); } }
    const [x, y] = toC(px, pz); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.strokeStyle = '#d9b46a'; g.lineWidth = 3; g.stroke();
    g.fillStyle = '#d9b46a'; g.font = 'bold 20px Georgia'; g.fillText('Little Calabria · Porto Vero', 20, 34);
  }

  setPrompt(t: string) { if (this.prompt.textContent !== t) this.prompt.textContent = t; }
  showToast(t: string, secs = 2.5) { this.toast.textContent = t; this.toast.style.opacity = '1'; this.toastT = secs; }
  say(who: string, text: string, secs?: number) { this.dialogQueue.push({ who, text, t: secs ?? Math.max(2.5, text.length * 0.06) }); if (this.dialogT <= 0) this.nextDialog(); }
  /** Voice hook: called as each line appears; returns its spoken length so the subtitle stays up for it. */
  onLine: (who: string, text: string) => number = () => 0;
  onClear: () => void = () => {};
  clearDialog() { this.dialogQueue = []; this.dialogT = 0; this.dialog.classList.add('hidden'); this.onClear(); }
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
