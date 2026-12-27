// Spoken dialogue. Every line shown in a subtitle is also spoken:
//  a studio-voiced AAC (.m4a) file from the voice pack (audio/voices.json, ElevenLabs, Phase 13),
//  prefetched and streamed. Browser speech is no longer used. A line only ends when its audio has
//  actually finished (isPlaying()), so subtitles and cutscene shots never cut a voice off.
// iOS only allows speech after a user gesture, so unlock() is called from the title screen tap.

import { IS_IOS } from './render';

export interface VoiceLine { id?: string; speaker?: string; character?: string; text: string; file?: string; src?: string; path?: string; ogg?: string; m4a?: string; file_ogg?: string; file_m4a?: string; duration?: number }
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export class Voice {
  volume = 1;
  unlocked = false;
  /** Called with true while a line is playing (the mixer ducks music and weather under it). */
  onSpeaking: (on: boolean) => void = () => {};
  private lines = new Map<string, VoiceLine>();
  private allLines: VoiceLine[] = [];
  onManifestReady: (lines: VoiceLine[]) => void = () => {};
  private base = '';
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private ampBuf: Uint8Array<ArrayBuffer> | null = null;
  private cur: HTMLAudioElement | null = null;
  private barkEl: HTMLAudioElement | null = null;
  private useM4a = true || IS_IOS;
  private pre = new Map<string, HTMLAudioElement>();
  private curStarted = 0;

  constructor(base: string) {
    this.base = base;
    fetch(`${base}voices.json`).then((r) => (r.ok ? r.json() : null)).then((j) => this.loadManifest(j)).catch(() => {});
  }
  getAllLines(): VoiceLine[] { return this.allLines; }
  loadManifest(j: any) {
    if (!j) return;
    const arr: VoiceLine[] = Array.isArray(j) ? j : Array.isArray(j.lines) ? j.lines : Object.entries(j.lines || j).map(([id, v]: [string, any]) => ({ id, ...(typeof v === 'string' ? { file: v, text: id } : v) }));
    this.allLines = arr;
    for (const l of arr) { if (!l || !l.text) continue; const who = l.speaker || l.character || ''; this.lines.set(norm(who) + '|' + norm(l.text), l); if (!this.lines.has('|' + norm(l.text))) this.lines.set('|' + norm(l.text), l); }
    this.onManifestReady(arr);
  }
  attach(ctx: AudioContext, dest: AudioNode) {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = this.volume;
    // Warm 1950s cinematic vocal presence EQ + real-time amplitude analyser for accurate lip-sync
    const eqLow = ctx.createBiquadFilter(); eqLow.type = 'lowshelf'; eqLow.frequency.value = 180; eqLow.gain.value = 2.5;
    const eqPres = ctx.createBiquadFilter(); eqPres.type = 'peaking'; eqPres.frequency.value = 2800; eqPres.Q.value = 1.0; eqPres.gain.value = 2.0;
    this.analyser = ctx.createAnalyser(); this.analyser.fftSize = 256;
    this.ampBuf = new Uint8Array(new ArrayBuffer(this.analyser.fftSize));
    this.out.connect(eqLow).connect(eqPres).connect(this.analyser).connect(dest);
  }
  /** Current normalized voice loudness (0..1) for real-time character jaw lip-sync. */
  amplitude(): number {
    if (!this.analyser || !this.ampBuf || !this.cur) return 0;
    this.analyser.getByteTimeDomainData(this.ampBuf);
    let sum = 0;
    for (let i = 0; i < this.ampBuf.length; i++) { const v = (this.ampBuf[i] - 128) / 128; sum += v * v; }
    return Math.min(1, Math.sqrt(sum / this.ampBuf.length) * 3.5);
  }
  setVolume(v: number) { this.volume = v; if (this.out) this.out.gain.value = v; if (this.cur && !this.out) this.cur.volume = v; }

  /** Must run inside a user gesture (title tap) for iOS. */
  unlock() {
    if (this.unlocked) return; this.unlocked = true;
    try { const a = new window.Audio(); a.muted = true; a.play().catch(() => {}); } catch { /* */ }
  }

  stop() {
    if (this.cur) { this.cur.pause(); this.cur = null; }
        this.onSpeaking(false);
  }

  private fileFor(l: VoiceLine) {
    const f = this.useM4a ? (l.file_m4a || l.m4a || l.file || l.src || l.path || l.file_ogg || l.ogg || '') : (l.file_ogg || l.ogg || l.file || l.src || l.path || '');
    return f ? (/^(https?:)?\//.test(f) ? f : this.base + f) : '';
  }
  has(who: string, text: string) { return this.lines.has(norm(who) + '|' + norm(text)) || this.lines.has('|' + norm(text)); }

  /** Speak a line; resolves with its expected length in seconds (0 if nothing could be played). */
  speak(who: string, text: string): number {
    if (!this.unlocked || this.volume <= 0) return 0;
    this.stop();
    const l = this.lookup(who, text);
    const url = l ? this.fileFor(l) : '';
    if (!url) return 0;
    const a = this.pre.get(url) || new window.Audio(url);
    this.pre.delete(url);
    a.preload = 'auto'; (a as any).playsInline = true;
    if (this.ctx && this.out) { try { const src = this.ctx.createMediaElementSource(a); src.connect(this.out); } catch { a.volume = this.volume; } } else a.volume = this.volume;
    const done = () => { if (this.cur === a) { this.cur = null; this.onSpeaking(false); } };
    a.onended = done; a.onerror = done;
    this.cur = a; this.curStarted = performance.now(); this.onSpeaking(true);
    a.play().catch(() => done());
    return l!.duration || text.length * 0.065 + 0.4;
  }
  private lookup(who: string, text: string) { return this.lines.get(norm(who) + '|' + norm(text)) || this.lines.get('|' + norm(text)); }
  /** Warm the next line's file so it starts instantly when its subtitle appears. */
  prefetch(who: string, text: string) {
    const l = this.lookup(who, text); const url = l ? this.fileFor(l) : '';
    if (!url || this.pre.has(url)) return;
    if (this.pre.size > 24) { const k = this.pre.keys().next().value; if (k) this.pre.delete(k); }
    const a = new window.Audio(); a.preload = 'auto'; a.src = url; try { a.load(); } catch { /* */ }
    this.pre.set(url, a);
  }
  /** True while a story line is still audible (or still buffering, up to a safety cap). */
  isPlaying(): boolean {
    const a = this.cur; if (!a) return false;
    if (a.ended || a.error) return false;
    return performance.now() - this.curStarted < 30000;
  }

  /** Play an ambient pedestrian bark on its own channel without stopping story dialogue. */
  playBark(l: VoiceLine, volumeScale = 0.62): number {
    if (!this.unlocked || this.volume <= 0 || this.cur) return 0;
    const url = this.fileFor(l);
    if (!url) return 0;
    if (this.barkEl) { try { this.barkEl.pause(); } catch { /* */ } this.barkEl = null; }
    const a = new window.Audio(url);
    a.preload = 'auto';
    (a as any).playsInline = true;
    a.volume = Math.min(1, this.volume * volumeScale);
    a.onended = () => { if (this.barkEl === a) this.barkEl = null; };
    this.barkEl = a;
    a.play().catch(() => { if (this.barkEl === a) this.barkEl = null; });
    return l.duration || Math.max(1.2, l.text.length * 0.058 + 0.25);
  }

}
