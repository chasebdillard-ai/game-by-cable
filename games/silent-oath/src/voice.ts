// Spoken dialogue. Every line shown in a subtitle is also spoken:
//  1) a pre-rendered voice file from the voice pack (play/audio/voices.json), lazy-loaded and streamed,
//     .m4a on iOS/Safari (no Ogg Vorbis there), .ogg elsewhere;
//  2) otherwise the browser's Web Speech API, with a distinct English voice, pitch and rate per character.
// iOS only allows speech after a user gesture, so unlock() is called from the title screen tap.

import { IS_IOS } from './render';

export interface VoiceLine { id?: string; speaker?: string; character?: string; text: string; file?: string; src?: string; path?: string; ogg?: string; m4a?: string; file_ogg?: string; file_m4a?: string; duration?: number }
type Profile = { female: boolean; pitch: number; rate: number; seed: number };

const FEMALE = /^(rosa|concetta|carhop|maria|lucia|nonna|teresa|angela|carmela|sofia|signora|mrs|miss|waitress|nurse|mother|mamma|sister|girl|woman|lady|dame|vera|lena|gloria|dolores|filomena)/i;
const PROFILES: Record<string, Partial<Profile>> = {
  renzo: { pitch: 0.85, rate: 0.95 }, gino: { pitch: 1.0, rate: 1.05 }, rosa: { pitch: 1.1, rate: 1.0 }, narrator: { pitch: 0.7, rate: 0.88 },
  fausto: { pitch: 0.6, rate: 0.85 }, concetta: { pitch: 1.05, rate: 0.95 }, lou: { pitch: 0.8, rate: 1.1 }, 'father amato': { pitch: 0.75, rate: 0.82 },
  rizzo: { pitch: 0.7, rate: 0.9 }, 'sgt. halloran': { pitch: 0.65, rate: 0.95 }, moretti: { pitch: 1.0, rate: 1.15 }, 'signor greco': { pitch: 0.8, rate: 0.9 },
  bartender: { pitch: 0.75, rate: 0.95 }, tavi: { pitch: 0.92, rate: 1.08 }, 'kid salerno': { pitch: 1.05, rate: 1.12 }, 'rocco corvo': { pitch: 0.95, rate: 1.12 },
  'don aurelio': { pitch: 0.55, rate: 0.8 }, 'teddy silk': { pitch: 0.9, rate: 1.0 }, nino: { pitch: 0.85, rate: 1.05 }, carhop: { pitch: 1.3, rate: 1.1 }, attendant: { pitch: 0.95, rate: 1.0 }, collector: { pitch: 0.6, rate: 0.9 },
};
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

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
  private voices: SpeechSynthesisVoice[] = [];
  private useM4a = IS_IOS || (/Safari/.test(navigator.userAgent) && !/Chrome|Chromium|Android/.test(navigator.userAgent));

  constructor(base: string) {
    this.base = base;
    fetch(`${base}voices.json`).then((r) => (r.ok ? r.json() : null)).then((j) => this.loadManifest(j)).catch(() => {});
    if ('speechSynthesis' in window) {
      const load = () => { this.voices = speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang)); };
      load(); speechSynthesis.addEventListener?.('voiceschanged', load);
    }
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
    try { if ('speechSynthesis' in window) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch { /* */ }
    try { const a = new window.Audio(); a.muted = true; a.play().catch(() => {}); } catch { /* */ }
  }

  stop() {
    if (this.cur) { this.cur.pause(); this.cur = null; }
    try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch { /* */ }
    this.onSpeaking(false);
  }

  private fileFor(l: VoiceLine) {
    const f = this.useM4a ? (l.file_m4a || l.m4a || (l.file || l.src || l.path || '').replace(/\.ogg$/i, '.m4a')) : (l.file_ogg || l.ogg || l.file || l.src || l.path || '');
    return f ? (/^(https?:)?\//.test(f) ? f : this.base + f) : '';
  }
  has(who: string, text: string) { return this.lines.has(norm(who) + '|' + norm(text)) || this.lines.has('|' + norm(text)); }

  /** Speak a line; resolves with its expected length in seconds (0 if nothing could be played). */
  speak(who: string, text: string): number {
    if (!this.unlocked || this.volume <= 0) return 0;
    this.stop();
    const l = this.lines.get(norm(who) + '|' + norm(text)) || this.lines.get('|' + norm(text));
    const url = l ? this.fileFor(l) : '';
    if (url) {
      const a = new window.Audio(url); a.preload = 'auto'; (a as any).playsInline = true;
      if (this.ctx && this.out) { try { const src = this.ctx.createMediaElementSource(a); src.connect(this.out); } catch { a.volume = this.volume; } } else a.volume = this.volume;
      a.onended = () => { if (this.cur === a) { this.cur = null; this.onSpeaking(false); } };
      this.cur = a; this.onSpeaking(true);
      a.play().catch(() => { if (this.cur === a) { this.cur = null; this.webSpeech(who, text); } });
      return l!.duration || text.length * 0.065 + 0.4;
    }
    return this.webSpeech(who, text);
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

  private profile(who: string): Profile {
    const k = norm(who); const p = PROFILES[k] || {};
    const seed = hash(k || 'x');
    return { female: FEMALE.test(k), pitch: p.pitch ?? 0.8 + (seed % 40) / 100, rate: p.rate ?? 0.92 + ((seed >> 8) % 20) / 100, seed };
  }
  private webSpeech(who: string, text: string): number {
    if (!('speechSynthesis' in window)) return 0;
    const p = this.profile(who);
    const u = new SpeechSynthesisUtterance(text.replace(/—/g, ', '));
    const fem = this.voices.filter((v) => /female|samantha|victoria|karen|moira|tessa|fiona|zira|susan|serena|allison|ava|kate|hazel|libby|sonia|aria|jenny/i.test(v.name));
    const male = this.voices.filter((v) => !fem.includes(v));
    const pool = p.female ? (fem.length ? fem : this.voices) : (male.length ? male : this.voices);
    if (pool.length) { u.voice = pool[p.seed % pool.length]; u.lang = u.voice.lang; } else u.lang = 'en-US';
    u.pitch = p.pitch; u.rate = p.rate; u.volume = Math.min(1, this.volume);
    u.onend = () => this.onSpeaking(false); u.onerror = () => this.onSpeaking(false);
    this.onSpeaking(true);
    try { speechSynthesis.speak(u); } catch { this.onSpeaking(false); return 0; }
    return text.length * 0.07 / p.rate + 0.4;
  }
}
