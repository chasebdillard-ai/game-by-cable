import type { Game } from './game';
import type { NPC } from './npc';
import type { VoiceLine } from './voice';

// Living Porto Vero reactive pedestrian bark system.
// Indexes all pre-recorded ambient `bark_*` voice lines from voices.json and plays them
// spatially from nearby pedestrians without ever interrupting story dialogue or cutscenes.

export type BarkCategory =
  | 'greet' | 'chatty' | 'weather' | 'funny' | 'rude' | 'sweet' | 'creepy'
  | 'bump' | 'traffic' | 'panic' | 'fight' | 'addict' | 'drunk' | 'cop'
  | 'news' | 'vendor' | 'dock' | 'mob';

export class BarkSystem {
  private buckets = new Map<string, VoiceLine[]>();
  private cooldown = 5;
  private eventCd = 0;
  private speakerT = new Map<NPC, number>();
  private ready = false;
  private recent: string[] = [];

  constructor(private g: Game) {
    g.voice.onManifestReady = (lines) => this.index(lines);
    const existing = g.voice.getAllLines();
    if (existing.length) this.index(existing);
  }

  private index(lines: VoiceLine[]) {
    this.buckets.clear();
    for (const l of lines) {
      if (!l.id) continue;
      const m = l.id.match(/^bark_([a-z_]+?)_\d+$/);
      if (!m) continue;
      const cat = m[1];
      const sp = (l.speaker || '').toLowerCase();
      const fem = /woman|girl|lady|oldwoman/.test(sp);
      const keys = [cat, `${cat}_${fem ? 'f' : 'm'}`];
      for (const k of keys) {
        let arr = this.buckets.get(k);
        if (!arr) { arr = []; this.buckets.set(k, arr); }
        arr.push(l);
      }
    }
    this.ready = this.buckets.size > 0;
  }

  private pickLine(cat: BarkCategory, fem: boolean): VoiceLine | null {
    const gendered = this.buckets.get(`${cat}_${fem ? 'f' : 'm'}`);
    const pool = gendered?.length ? gendered : this.buckets.get(cat);
    if (!pool || !pool.length) return null;
    // never repeat one of the last few barks, so no phrase loops over and over
    for (let i = 0; i < 6; i++) { const l = pool[Math.floor(Math.random() * pool.length)]; if (!this.recent.includes(l.id || '')) { this.recent.push(l.id || ''); if (this.recent.length > Math.min(8, pool.length - 1)) this.recent.shift(); return l; } }
    return null;
  }

  private sayFrom(npc: NPC | null, cat: BarkCategory, force = false): boolean {
    const g = this.g;
    if (!this.ready || g.cutscene?.active || g.hud.talking || g.state !== 'playing') return false;
    if (!force && this.eventCd > 0) return false;
    const isFem = !!npc && npc.model.avatar.toLowerCase().includes('female');
    const line = this.pickLine(cat, isFem);
    if (!line) return false;
    const dur = g.voice.playBark(line, force ? 0.8 : 0.62);
    if (dur <= 0) return false;
    this.eventCd = force ? 2.2 : 4.5;
    if (npc) {
      npc.model.talking = true;
      this.speakerT.set(npc, dur);
      if (npc.mode === 'walk' || npc.mode === 'idle') {
        const dx = g.player.pos.x - npc.pos.x;
        const dz = g.player.pos.z - npc.pos.z;
        if (dx * dx + dz * dz < 144) npc.idleYaw = Math.atan2(dx, dz);
      }
    }
    return true;
  }

  /** Nearest living pedestrian within maxDist. */
  private nearestPed(maxDist = 11): NPC | null {
    const p = this.g.focus;
    let best: NPC | null = null;
    let bd = maxDist * maxDist;
    for (const n of this.g.peds) {
      if (n.mode === 'down' || n.dead || !n.model.root.visible) continue;
      const d2 = n.pos.distanceToSquared(p);
      if (d2 < bd) { bd = d2; best = n; }
    }
    return best;
  }

  onBump(npc?: NPC | null) { this.sayFrom(npc ?? this.nearestPed(8), 'bump', true); }
  onTraffic(npc?: NPC | null) { this.sayFrom(npc ?? this.nearestPed(14), 'traffic', true); }
  onPanic(npc?: NPC | null) { this.sayFrom(npc ?? this.nearestPed(18), 'panic', true); }
  onFight(npc?: NPC | null) { this.sayFrom(npc ?? this.nearestPed(10), 'fight', true); }
  onCop(npc?: NPC | null) { this.sayFrom(npc ?? this.nearestPed(14), 'cop', true); }
  onMob(npc?: NPC | null) { this.sayFrom(npc ?? this.nearestPed(12), 'mob', true); }

  update(dt: number) {
    // End jaw animation when bark finishes
    for (const [npc, t] of [...this.speakerT.entries()]) {
      const nt = t - dt;
      if (nt <= 0) {
        npc.model.talking = false;
        this.speakerT.delete(npc);
      } else {
        this.speakerT.set(npc, nt);
      }
    }
    this.eventCd = Math.max(0, this.eventCd - dt);
    if (!this.ready || this.g.state !== 'playing' || this.g.cutscene?.active || this.g.hud.talking || this.g.car) return;

    this.cooldown -= dt;
    if (this.cooldown > 0) return;
    this.cooldown = 8 + Math.random() * 7;

    const npc = this.nearestPed(9);
    if (!npc) return;

    const p = this.g.player.pos;
    const w = this.g.weather;
    const night = this.g.env.night > 0.45;
    let cat: BarkCategory = 'greet';
    if (p.z > 120) cat = 'dock';
    else if ((w.cur.rain > 0.25 || w.cur.snow > 0.25) && Math.random() < 0.55) cat = 'weather';
    else if (p.x > -34 && p.x < 24 && p.z > -24 && p.z < 34 && Math.random() < 0.4) cat = 'news';
    else if (night && Math.random() < 0.35) cat = Math.random() < 0.5 ? 'drunk' : 'addict';
    else {
      const pool: BarkCategory[] = ['greet', 'chatty', 'funny', 'sweet', 'rude', 'vendor'];
      cat = pool[Math.floor(Math.random() * pool.length)];
    }
    this.sayFrom(npc, cat, false);
  }
}
