// Recorded sound-effects pack (CC0, see AUDIO_ASSETS.md): play/audio/sfx/sfx.json lists every clip
// with an .ogg and an .m4a (iOS/Safari has no Ogg Vorbis). Clips are fetched and decoded lazily the
// first time they are asked for, so a call that finds its clip not ready returns false and the
// caller falls back to the synthesized sound in audio.ts. A small core set is warmed after unlock.

import { IS_IOS } from './render';

interface Entry { id: string; category: string; name: string; file_ogg: string; file_m4a: string; duration: number; loop: boolean; channels: number }

export class SfxBank {
  private ctx: AudioContext | null = null;
  private entries = new Map<string, Entry>();
  /** group -> ids: 'footsteps/asphalt' holds footsteps/asphalt_01..10 (or the single clip). */
  private groups = new Map<string, string[]>();
  private bufs = new Map<string, AudioBuffer>();
  private pending = new Map<string, Promise<AudioBuffer | null>>();
  private useM4a = IS_IOS || (/Safari/.test(navigator.userAgent) && !/Chrome|Chromium|Android/.test(navigator.userAgent));
  private last = new Map<string, string>();
  ready = false;

  constructor(private base: string) {
    fetch(`${base}sfx.json`).then((r) => (r.ok ? r.json() : null)).then((j) => this.load(j)).catch(() => {});
  }
  private load(j: any) {
    const arr: Entry[] = j && Array.isArray(j.sounds) ? j.sounds : [];
    for (const e of arr) {
      if (!e || !e.id) continue;
      this.entries.set(e.id, e);
      const g = e.id.replace(/_\d\d$/, '');
      const list = this.groups.get(g) || []; list.push(e.id); this.groups.set(g, list);
    }
    this.ready = arr.length > 0;
    if (this.ctx) this.warm();
  }
  attach(ctx: AudioContext) { this.ctx = ctx; if (this.ready) this.warm(); }
  /** Decode the clips that are needed in the first seconds of play. */
  private warm() {
    for (const g of ['footsteps/asphalt', 'footsteps/asphalt_pavement_old', 'footsteps/wood', 'footsteps/tile', 'footsteps/snow', 'footsteps/puddle', 'combat/punch_set', 'combat/whoosh', 'weapons/revolver_38_shot', 'weapons/revolver_shot', 'vehicles/car_door_open', 'vehicles/car_door_close', 'vehicles/engine_idle_1929_cadillac', 'vehicles/engine_drive_old_car_loop'])
      for (const id of this.groups.get(g) || []) this.fetch(id);
  }
  has(group: string) { return this.groups.has(group) || this.entries.has(group); }
  private ids(group: string) { return this.groups.get(group) || (this.entries.has(group) ? [group] : []); }
  private fetch(id: string): Promise<AudioBuffer | null> {
    const b = this.bufs.get(id); if (b) return Promise.resolve(b);
    let p = this.pending.get(id); if (p) return p;
    const e = this.entries.get(id); const ctx = this.ctx;
    if (!e || !ctx) return Promise.resolve(null);
    const url = this.base + (this.useM4a ? e.file_m4a : e.file_ogg);
    p = fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((ab) => new Promise<AudioBuffer>((res, rej) => ctx.decodeAudioData(ab, res, rej)))
      .then((buf) => { this.bufs.set(id, buf); return buf; })
      .catch(() => null);
    this.pending.set(id, p);
    return p;
  }
  /** A decoded buffer for one clip of the group (random, never the same twice in a row), or null and starts loading. */
  pick(group: string): AudioBuffer | null {
    const ids = this.ids(group); if (!ids.length || !this.ctx) return null;
    const readyIds = ids.filter((i) => this.bufs.has(i));
    if (readyIds.length < ids.length) for (const i of ids) if (!this.bufs.has(i)) this.fetch(i);
    if (!readyIds.length) return null;
    let n = Math.floor(Math.random() * readyIds.length);
    if (readyIds.length > 1 && readyIds[n] === this.last.get(group)) n = (n + 1) % readyIds.length;
    this.last.set(group, readyIds[n]);
    return this.bufs.get(readyIds[n])!;
  }
  /** Fire-and-forget one-shot. Returns false when the clip isn't loaded yet (use the synth fallback). */
  play(group: string, dest: AudioNode, gain = 1, rate = 1, opts: { lowpass?: number; delay?: number; maxDur?: number } = {}): boolean {
    const c = this.ctx; const buf = this.pick(group); if (!c || !buf) return false;
    const s = c.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate;
    const g = c.createGain(); g.gain.value = gain;
    let head: AudioNode = s;
    if (opts.lowpass && opts.lowpass < 18000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = opts.lowpass; s.connect(f); head = f; }
    head.connect(g).connect(dest);
    const t = c.currentTime + (opts.delay || 0);
    s.start(t);
    if (opts.maxDur) { g.gain.setValueAtTime(gain, t + Math.max(0, opts.maxDur - 0.3)); g.gain.linearRampToValueAtTime(0, t + opts.maxDur); s.stop(t + opts.maxDur + 0.05); }
    return true;
  }
  /** A looping voice (ambience, rain, engine, siren) kept alive by key; call set() every frame. */
  loop(key: string, group: string, dest: AudioNode): Loop | null {
    const c = this.ctx; if (!c) return null;
    const buf = this.pick(group); if (!buf) return null;
    return new Loop(c, buf, dest, key);
  }
}

export class Loop {
  src: AudioBufferSourceNode; gain: GainNode; filter: BiquadFilterNode;
  constructor(private c: AudioContext, buf: AudioBuffer, dest: AudioNode, readonly key: string) {
    this.src = c.createBufferSource(); this.src.buffer = buf; this.src.loop = true;
    this.filter = c.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 20000;
    this.gain = c.createGain(); this.gain.gain.value = 0;
    this.src.connect(this.filter).connect(this.gain).connect(dest);
    // start at a random point so two loops of the same clip never phase
    this.src.start(0, Math.random() * Math.max(0, buf.duration - 0.1));
  }
  set(gain: number, tc = 0.3, rate?: number, lowpass?: number) {
    const t = this.c.currentTime;
    this.gain.gain.setTargetAtTime(gain, t, tc);
    if (rate !== undefined) this.src.playbackRate.setTargetAtTime(rate, t, 0.08);
    if (lowpass !== undefined) this.filter.frequency.setTargetAtTime(lowpass, t, 0.2);
  }
  stop() { const t = this.c.currentTime; this.gain.gain.setTargetAtTime(0, t, 0.1); try { this.src.stop(t + 0.6); } catch { /* */ } }
}
