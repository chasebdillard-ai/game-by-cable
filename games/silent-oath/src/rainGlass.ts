// Phase 11: rain on the windshield in the first-person cockpit.
// A screen-space glass layer drawn on a 2D canvas over the 3D view: beaded droplets with a dark
// refracted rim and a bright specular catch-light, which grow, merge and start to run, are pushed
// up and sideways by airflow at speed, and are cleared in a real arc by the two wiper blades
// (their sweep angle comes from the cockpit wipers so the 3D blades and the cleared arc agree).
// Desktop draws ~220 beads at full canvas size; phones (tier 0) draw fewer at half resolution.

interface Drop { x: number; y: number; r: number; vy: number; vx: number; run: boolean; a: number }

export class RainGlass {
  private cv: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private drops: Drop[] = [];
  private on = 0;
  private lastSweep = -1.16;
  private max: number;
  private scale: number;
  private spawnAcc = 0;

  constructor(tier: number) {
    this.cv = document.createElement('canvas');
    this.cv.id = 'rainglass';
    Object.assign(this.cv.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '2', opacity: '0', transition: 'opacity 0.35s' } as CSSStyleDeclaration);
    document.body.appendChild(this.cv);
    this.g = this.cv.getContext('2d')!;
    this.max = tier <= 0 ? 90 : tier === 1 ? 160 : 240;
    this.scale = tier <= 0 ? 0.5 : 0.75;
    this.resize();
    addEventListener('resize', () => this.resize());
  }
  private resize() { this.cv.width = Math.max(2, Math.round(innerWidth * this.scale)); this.cv.height = Math.max(2, Math.round(innerHeight * this.scale)); }

  /**
   * @param active first-person in a car, outdoors
   * @param precip rain 0..1 (snow counts less: flakes melt into small beads)
   * @param speed  m/s forward
   * @param sweep  cockpit wiper angle (rest -1.16 .. -1.16+1.48)
   */
  update(dt: number, active: boolean, precip: number, speed: number, sweep: number) {
    const target = active && (precip > 0.04 || this.drops.length > 0) ? 1 : 0;
    this.on += (target - this.on) * Math.min(1, dt * 6);
    if (target === 0 && this.on < 0.02) { if (this.cv.style.opacity !== '0') { this.cv.style.opacity = '0'; this.drops.length = 0; this.g.clearRect(0, 0, this.cv.width, this.cv.height); } this.lastSweep = sweep; return; }
    this.cv.style.opacity = '1';
    const W = this.cv.width, H = this.cv.height;
    // spawn: rate rises with rain and with speed (driving into the rain)
    const wb0 = H * 0.64;
    if (active && precip > 0.04) {
      this.spawnAcc += dt * (precip * 70 + Math.min(30, Math.abs(speed)) * precip * 3.2);
      while (this.spawnAcc > 1 && this.drops.length < this.max) {
        this.spawnAcc -= 1;
        const r = (0.9 + Math.random() * 2.6) * (H / 720) * (1 + precip * 0.6);
        this.drops.push({ x: Math.random() * W, y: Math.random() * wb0, r, vy: 0, vx: 0, run: false, a: 0.55 + Math.random() * 0.4 });
      }
      if (this.drops.length >= this.max) this.spawnAcc = 0;
    }
    // wipers: two blades pivot near the bottom of the screen; clear the arc swept since last frame
    const wb = H * 0.66; // windshield bottom edge on screen (dash cowl below)
    const piv = [[W * 0.34, wb + H * 0.02], [W * 0.72, wb + H * 0.02]];
    const len = H * 0.74;
    const a0 = Math.min(this.lastSweep, sweep), a1 = Math.max(this.lastSweep, sweep);
    const moved = a1 - a0 > 0.002;
    // map cockpit sweep (-1.16 rest .. +0.32) to a screen angle from horizontal-right toward vertical
    const toScr = (s: number) => -Math.PI + 0.41 + (s + 1.16);
    const s0 = toScr(a0) - 0.05, s1 = toScr(a1) + 0.05;
    const air = Math.max(0, speed - 6) / 30;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      if (moved) {
        let hit = false;
        for (const [px, py] of piv) {
          const dx = d.x - px, dy = d.y - py; const dist = Math.hypot(dx, dy);
          if (dist > len) continue;
          const ang = Math.atan2(dy, dx);
          if (ang >= s0 && ang <= s1) { hit = true; break; }
        }
        if (hit) { this.drops.splice(i, 1); continue; }
      }
      // gravity runs big beads down; airflow at speed pushes them up and outward
      if (!d.run && d.r > 3.0 * (H / 720) && Math.random() < dt * 0.6) d.run = true;
      if (d.run) d.vy += dt * 40 * (H / 720); 
      d.vy = Math.min(d.vy, 70 * (H / 720)) - air * dt * 180 * (H / 720);
      d.vx = (d.x - W * 0.5) / W * air * 160 * (H / 720);
      d.x += d.vx * dt; d.y += d.vy * dt;
      if (d.y > H * 0.66 || d.y < -10 || d.x < -10 || d.x > W + 10) { this.drops.splice(i, 1); continue; }
    }
    // merge neighbours occasionally (cheap: random pairs)
    for (let k = 0; k < 6 && this.drops.length > 2; k++) {
      const a = this.drops[(Math.random() * this.drops.length) | 0], b = this.drops[(Math.random() * this.drops.length) | 0];
      if (a !== b && Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r) { a.r = Math.min(7 * (H / 720), Math.hypot(a.r, b.r)); b.r = 0; b.y = H + 99; }
    }
    this.lastSweep = sweep;
    // draw
    const g = this.g;
    g.clearRect(0, 0, W, H);
    g.save(); g.beginPath(); g.rect(0, 0, W, wb); g.clip();
    g.globalAlpha = this.on;
    for (const d of this.drops) {
      if (d.r <= 0) continue;
      if (d.run) { // wet trail left behind a running bead
        g.strokeStyle = 'rgba(200,214,224,0.10)'; g.lineWidth = d.r * 0.9;
        g.beginPath(); g.moveTo(d.x, d.y - d.r * 6); g.lineTo(d.x, d.y); g.stroke();
      }
      const gr = g.createRadialGradient(d.x - d.r * 0.25, d.y - d.r * 0.35, d.r * 0.1, d.x, d.y, d.r);
      gr.addColorStop(0, `rgba(255,255,255,${0.55 * d.a})`);
      gr.addColorStop(0.35, `rgba(150,170,185,${0.16 * d.a})`);
      gr.addColorStop(0.85, `rgba(20,26,32,${0.42 * d.a})`);
      gr.addColorStop(1, 'rgba(10,14,18,0)');
      g.fillStyle = gr;
      g.beginPath(); g.ellipse(d.x, d.y, d.r, d.r * (d.run ? 1.25 : 1.0), 0, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    g.restore();
  }
}
