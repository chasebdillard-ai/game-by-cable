// Phase 2 Spatial Sound, Convolution Reverb & 1954 AM Car Radio:
//  - Recorded CC0 effects from the SFX pack (sfx.ts, AUDIO_ASSETS.md) with seamless synthesis fallback
//  - 4-Environment WebAudio ConvolverNode spatial reverb (Stone Street Canyon, Pier 9 Harbor,
//    1954 Car Cabin, Interior Venue / Cathedral) that dynamically shapes gunshots, exhausts & footsteps
//  - Upgraded 3-station 1954 AM Tube Radio with external streaming track manifest support
//    (public/audio/radio/radio.json), vacuum-tube saturation, richer jazz/swing/jump-blues
//    arrangements, and scripted Porto Vero DJ station breaks & city news bulletins.
import { SfxBank, type Loop } from './sfx';

export type Surface = 'asphalt' | 'cobble' | 'wood' | 'tile' | 'gravel' | 'dirt' | 'grass';
export type AcousticEnv = 'street' | 'harbor' | 'cabin' | 'indoor' | 'church';

const STEP_GROUP: Record<Surface, string[]> = {
  asphalt: ['footsteps/asphalt'], cobble: ['footsteps/asphalt_pavement_old', 'footsteps/asphalt'], wood: ['footsteps/wood', 'footsteps/wood_2'],
  tile: ['footsteps/tile', 'footsteps/tile_wood_old'], gravel: ['footsteps/gravel', 'footsteps/gravel_2'], dirt: ['footsteps/dirt'], grass: ['footsteps/grass', 'footsteps/grass_2'],
};
const pickOf = <T>(a: T[]): T => a[Math.floor(Math.random() * a.length)];

interface RadioManifest {
  stations?: Record<string, { title: string; artist?: string; file_ogg?: string; file_m4a?: string }[]>;
}

const RADIO_DJ_LINES: Record<number, string[]> = {
  0: [
    'You are tuned to WPVR 1340 AM, the Golden Voice of Porto Vero.',
    'WPVR 1340 — smooth swing from Piazza Santa Lucella out to City Park and the East Marina.',
    'Harbor Authority reports late cargo liners off Pier 10 and the Lighthouse beacon glowing bright tonight.',
    'Transit note: Electric Streetcar Line 1 runs steady past Civic Hall all evening. Ride smart, folks.',
  ],
  1: [
    'KPVO 980 AM — Midnight Noir Jazz for the late shift in Porto Vero.',
    'Low tide off Harbor Island, damp cobbles along Garment Mile. Stay tuned to KPVO 980.',
    'Catch the brass quartet late tonight at The Blue Note Jazz Bar on West Boulevard.',
  ],
  2: [
    'WCLB 1510 AM — jumping rhythm and hot brass straight off the East Coast wire!',
    'Keep both hands on the bakelite wheel — WCLB 1510 has your late-night juke joint favorites.',
    'Fight night at Iron Saint Boxing Gym — hundred-dollar purse for any contender who lasts three rounds!',
  ],
  3: [
    'WPVN 1180 AM — Italian folk classics, mandolin evenings, and harbor songs from the old country.',
    'Fresh clams tonight at Trattoria Da Marco overlooking East Wharf Avenue!',
    'From Forno Valli to Harbor Island, this is WPVN 1180 spinning Porto Vero\'s Sunday favorites.',
  ],
};

/** Generate a realistic stereo convolution impulse response procedurally (zero network cost). */
function buildImpulse(ctx: AudioContext, dur: number, decay: number, earlySlapMs: number, hfDamp: number): AudioBuffer {
  const len = Math.max(128, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  const slapIdx = Math.floor((earlySlapMs / 1000) * ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const env = Math.pow(1 - t, decay);
      const raw = (Math.random() * 2 - 1) * env;
      // Progressive high-frequency air/wall absorption along the reverb tail
      const alpha = Math.max(0.06, 1 - hfDamp * t);
      lp += (raw - lp) * alpha;
      d[i] = lp * 0.42;
      // Crisp early stone/alley reflection tap
      if (slapIdx > 0 && i >= slapIdx && i < slapIdx + 18) {
        const w = 1 - (i - slapIdx) / 18;
        d[i] += (ch === 0 ? 0.32 : -0.26) * w;
      }
    }
  }
  return buf;
}

/** Gentle 1950s vacuum-tube soft-clipping waveshaper curve for authentic AM dashboard warmth. */
function tubeCurve(drive = 1.6): Float32Array<ArrayBuffer> {
  const n = 256;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / (n - 1) - 1;
    curve[i] = Math.tanh(x * drive) / Math.tanh(drive);
  }
  return curve;
}

export class Audio {
  ctx: AudioContext | null = null;
  master!: GainNode; sfx!: GainNode; amb!: GainNode; music!: GainNode; voice!: GainNode;
  private reverbIn!: GainNode;
  private reverbWet!: GainNode;
  private convolver!: ConvolverNode;
  private irs: Partial<Record<AcousticEnv, AudioBuffer>> = {};
  private curEnv: AcousticEnv = 'street';
  /** Bus levels (0..1) from the Audio settings. */
  levels = { sfx: 1, amb: 0.7, voice: 1 };
  private duck = 1; private indoor = 0;
  onUnlock: (ctx: AudioContext, voiceBus: GainNode) => void = () => {};
  /** Optional callback fired when a 1954 AM radio DJ announces a station break. */
  onRadioBreak: (stationCall: string, line: string) => void = () => {};
  private noiseBuf!: AudioBuffer;
  private rainF!: BiquadFilterNode;
  setIndoor(v: number) { this.indoor = v; }
  private rainG!: GainNode; private windG!: GainNode; private windF!: BiquadFilterNode;
  private engines = new Map<number, { o1: OscillatorNode; o2: OscillatorNode; g: GainNode; f: BiquadFilterNode }>();
  private hornNodes: { o: OscillatorNode[]; g: GainNode } | null = null;
  private radio: {
    g: GainNode;
    timer: number;
    djTimer: number;
    station: number;
    streamEl?: HTMLAudioElement | null;
    cr?: AudioBufferSourceNode;
  } | null = null;
  private radioManifest: RadioManifest | null = null;
  volume = 0.8; musicVolume = 0.5;
  unlocked = false;
  bank = new SfxBank(import.meta.env.BASE_URL + 'audio/sfx/');
  private loops = new Map<string, Loop>();
  private rainSampled = false; private windSampled = false;

  constructor() {
    // Optional external full-length 1950s radio tracks manifest (zero error if not staged yet)
    fetch(`${import.meta.env.BASE_URL}audio/radio/radio.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (j) this.radioManifest = j as RadioManifest; })
      .catch(() => {});
  }

  unlock() {
    if (this.unlocked) { this.ctx?.resume(); return; }
    const AC = (window.AudioContext || (window as any).webkitAudioContext) as typeof AudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = this.volume; this.master.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.connect(this.master);
    this.amb = c.createGain(); this.amb.connect(this.master);
    this.music = c.createGain(); this.music.gain.value = this.musicVolume; this.music.connect(this.master);
    this.voice = c.createGain(); this.voice.gain.value = this.levels.voice; this.voice.connect(this.master);
    this.sfx.gain.value = this.levels.sfx; this.amb.gain.value = this.levels.amb;

    // Spatial convolution reverb bus (street canyon, harbor dock, car cabin, venue, cathedral)
    this.irs = {
      street: buildImpulse(c, 1.15, 3.2, 42, 0.72),
      harbor: buildImpulse(c, 1.75, 2.6, 88, 0.82),
      cabin: buildImpulse(c, 0.24, 5.2, 7, 0.90),
      indoor: buildImpulse(c, 0.72, 3.6, 18, 0.75),
      church: buildImpulse(c, 2.35, 2.1, 34, 0.52),
    };
    this.reverbIn = c.createGain(); this.reverbIn.gain.value = 1.0;
    this.convolver = c.createConvolver();
    this.convolver.buffer = this.irs.street!;
    const revLp = c.createBiquadFilter(); revLp.type = 'lowpass'; revLp.frequency.value = 3800;
    this.reverbWet = c.createGain(); this.reverbWet.gain.value = 0.20;
    this.sfx.connect(this.reverbIn);
    this.reverbIn.connect(this.convolver).connect(revLp).connect(this.reverbWet).connect(this.master);

    // white noise buffer
    this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // looping rain and wind beds
    const rain = this.noiseSrc(); const rf = c.createBiquadFilter(); rf.type = 'highpass'; rf.frequency.value = 900;
    const rf2 = c.createBiquadFilter(); rf2.type = 'lowpass'; rf2.frequency.value = 7000; this.rainF = rf2;
    this.rainG = c.createGain(); this.rainG.gain.value = 0; rain.connect(rf).connect(rf2).connect(this.rainG).connect(this.amb); rain.start();
    const wind = this.noiseSrc(); this.windF = c.createBiquadFilter(); this.windF.type = 'bandpass'; this.windF.frequency.value = 400; this.windF.Q.value = 0.8;
    this.windG = c.createGain(); this.windG.gain.value = 0; wind.connect(this.windF).connect(this.windG).connect(this.amb); wind.start();
    // silent buffer to fully unlock iOS
    const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(0);
    c.resume();
    this.unlocked = true;
    this.bank.attach(c);
    this.onUnlock(c, this.voice);
  }

  /** Switch active spatial convolution reverb impulse smoothly based on acoustic space. */
  setAcousticEnv(env: AcousticEnv) {
    if (!this.ctx || !this.convolver || !this.reverbWet) return;
    if (env !== this.curEnv && this.irs[env]) {
      this.curEnv = env;
      this.convolver.buffer = this.irs[env]!;
    }
    const wetMap: Record<AcousticEnv, number> = {
      street: 0.22,
      harbor: 0.28,
      cabin: 0.12,
      indoor: 0.24,
      church: 0.44,
    };
    this.reverbWet.gain.setTargetAtTime(wetMap[env] * this.levels.sfx, this.ctx.currentTime, 0.25);
  }

  setVolume(v: number) { this.volume = v; if (this.master) this.master.gain.value = v; }
  setMusicVolume(v: number) { this.musicVolume = v; this.applyBus(); }
  setLevels(sfx: number, amb: number, voice: number) { this.levels = { sfx, amb, voice }; this.applyBus(); }
  /** Duck music and weather under dialogue. */
  setDucked(on: boolean) { this.duck = on ? 0.35 : 1; this.applyBus(0.15); }
  private applyBus(tc = 0.05) {
    const c = this.ctx; if (!c) return; const t = c.currentTime;
    this.music.gain.setTargetAtTime(this.musicVolume * this.duck, t, tc);
    this.amb.gain.setTargetAtTime(this.levels.amb * this.duck, t, tc);
    this.sfx.gain.setTargetAtTime(this.levels.sfx, t, 0.05);
    this.voice.gain.setTargetAtTime(this.levels.voice, t, 0.05);
  }

  private noiseSrc() { const s = this.ctx!.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; return s; }

  private burst(freq: number, q: number, dur: number, gain: number, type: BiquadFilterType = 'bandpass', dest?: AudioNode) {
    const c = this.ctx; if (!c) return;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); const t = c.currentTime;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(dest || this.sfx); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  footstep(run: boolean, surface: Surface | number = 'asphalt', snow = 0, wet = 0) {
    if (!this.ctx) return;
    const surf: Surface = typeof surface === 'number' ? (surface ? 'tile' : 'asphalt') : surface;
    const outdoor = surf !== 'tile' && surf !== 'wood';
    let grp = pickOf(STEP_GROUP[surf]);
    if (snow > 0.3 && outdoor) grp = pickOf(['footsteps/snow', 'footsteps/snow_2']);
    else if (wet > 0.45 && outdoor && Math.random() < 0.35 + wet * 0.3) grp = pickOf(['footsteps/puddle', 'footsteps/puddle_2']);
    if (this.bank.play(grp, this.sfx, (run ? 0.75 : 0.5) * (0.85 + Math.random() * 0.3), (run ? 1.06 : 0.97) + (Math.random() - 0.5) * 0.08)) return;
    const surfaceN = surf === 'tile' || surf === 'wood' ? 1 : 0;
    if (snow > 0.3) { this.burst(1800, 0.7, 0.18, 0.25 * (run ? 1.2 : 0.8), 'bandpass'); return; }
    this.burst(surfaceN ? 2200 : 1400, 1.5, run ? 0.09 : 0.07, run ? 0.35 : 0.22);
    this.burst(180, 1, 0.06, run ? 0.25 : 0.15, 'lowpass');
  }

  /** Phase 11: procedural tire-on-surface roll bed (generated audio, no samples): a filtered noise
   *  loop whose band, level and texture follow the surface under the car, plus gravel crackle,
   *  plank thumps on wooden piers, cobble patter and a wet-road hiss that rises with speed. */
  private tireBed: { src: AudioBufferSourceNode; f: BiquadFilterNode; g: GainNode; hiss: BiquadFilterNode; hg: GainNode } | null = null;
  private tireTick = 0;
  tireRoll(dt: number, speed: number, surface: Surface, wet: number, inCabin: boolean) {
    const c = this.ctx; if (!c) return;
    if (!this.tireBed) {
      const src = this.noiseSrc(); const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.7; const g = c.createGain(); g.gain.value = 0;
      const hiss = c.createBiquadFilter(); hiss.type = 'highpass'; hiss.frequency.value = 2400; const hg = c.createGain(); hg.gain.value = 0;
      src.connect(f).connect(g).connect(this.sfx); src.connect(hiss).connect(hg).connect(this.sfx); src.start();
      this.tireBed = { src, f, g, hiss, hg };
    }
    const b = this.tireBed, t = c.currentTime, v = Math.min(1, Math.abs(speed) / 30);
    const prof: Record<Surface, [number, number]> = { asphalt: [420, 0.05], cobble: [650, 0.09], wood: [300, 0.08], tile: [900, 0.03], gravel: [1500, 0.16], dirt: [260, 0.14], grass: [900, 0.06] };
    const [freq, lvl] = prof[surface] || prof.asphalt;
    const muff = inCabin ? 0.7 : 1;
    b.f.frequency.setTargetAtTime(freq * (0.7 + v * 0.6), t, 0.1);
    b.g.gain.setTargetAtTime(Math.abs(speed) < 0.8 ? 0 : lvl * (0.25 + v) * muff, t, 0.12);
    b.hg.gain.setTargetAtTime(Math.abs(speed) < 2 ? 0 : wet * 0.11 * (0.2 + v) * muff, t, 0.15);
    // texture events: gravel crackle, cobble patter, pier plank thumps
    this.tireTick -= dt * Math.abs(speed);
    if (Math.abs(speed) > 1.5 && this.tireTick <= 0) {
      if (surface === 'gravel') { this.burst(2600 + Math.random() * 2000, 3, 0.03, 0.06 * (0.4 + v) * muff); this.tireTick = 0.25 + Math.random() * 0.35; }
      else if (surface === 'cobble') { this.burst(500, 1.2, 0.05, 0.05 * (0.4 + v) * muff, 'lowpass'); this.tireTick = 0.55; }
      else if (surface === 'wood') { this.burst(140, 1, 0.08, 0.13 * (0.4 + v) * muff, 'lowpass'); this.burst(900, 2, 0.04, 0.03 * muff); this.tireTick = 1.1; }
      else this.tireTick = 0.5;
    }
  }

  punch(hit: boolean) {
    const c = this.ctx; if (!c) return;
    if (this.bank.play(hit ? pickOf(['combat/punch_set', 'combat/punches_fight_old', 'combat/punch_face', 'combat/punch_body']) : pickOf(['combat/whoosh', 'combat/whoosh_2']), this.sfx, hit ? 0.9 : 0.45, 0.95 + Math.random() * 0.1)) return;
    this.burst(hit ? 300 : 2500, hit ? 0.8 : 3, hit ? 0.14 : 0.08, hit ? 0.9 : 0.18, hit ? 'lowpass' : 'bandpass');
    if (hit) { const o = c.createOscillator(); const g = c.createGain(); const t = c.currentTime; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12); g.gain.setValueAtTime(0.6, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15); o.connect(g).connect(this.sfx); o.start(t); o.stop(t + 0.2); }
  }

  crash(strength: number) {
    if (!this.ctx) return;
    const s = Math.min(1, strength);
    if (s > 0.08 && this.bank.play(s > 0.6 ? pickOf(['vehicles/car_crash', 'vehicles/car_crash_glass']) : pickOf(['impacts/metal_boom', 'impacts/metal_pipe_hit']), this.sfx, 0.35 + s * 0.65, 0.95 + Math.random() * 0.1, { maxDur: 3 })) return;
    this.burst(400, 0.6, 0.4 + s * 0.4, 0.5 + s * 0.7, 'lowpass');
    this.burst(3000, 1.2, 0.25, 0.2 + s * 0.4, 'bandpass');
  }

  /** Gunshot: sharp crack + heavy low boom routed into live stone-canyon/harbor convolution reverb. */
  gunshot(dist = 0, weapon: 'revolver' | 'shotgun' | 'tommy' = 'revolver') {
    const c = this.ctx; if (!c) return;
    const att = 1 / (1 + dist * (weapon === 'shotgun' ? 0.045 : 0.06));
    const dull = Math.max(600, (weapon === 'shotgun' ? 5200 : 6200) - dist * 90);
    if (weapon === 'shotgun') {
      const ok = this.bank.play('weapons/revolver_big_shot', this.sfx, 1.25 * att, 0.72 + Math.random() * 0.06, { lowpass: dist > 3 ? Math.max(850, 14000 - dist * 240) : 0, maxDur: 2.4 });
      this.burst(110, 0.6, 0.45, 0.9 * att, 'lowpass');
      if (dist < 15) setTimeout(() => { this.bank.play('weapons/revolver_cock', this.sfx, 0.45, 0.92); }, 230);
      if (ok) return;
    } else if (weapon === 'tommy') {
      const ok = this.bank.play(pickOf(['weapons/revolver_shot', 'weapons/revolver_38_shot']), this.sfx, 0.78 * att, 1.18 + Math.random() * 0.12, { lowpass: dist > 3 ? Math.max(1100, 16000 - dist * 250) : 0, maxDur: 0.36 });
      if (ok) return;
    } else if (this.bank.play(pickOf(['weapons/revolver_38_shot', 'weapons/revolver_shot', 'weapons/revolver_big_shot']), this.sfx, 1.0 * att, 0.96 + Math.random() * 0.08, { lowpass: dist > 3 ? Math.max(900, 16000 - dist * 260) : 0, maxDur: 2.2 })) {
      if (dist > 25 && Math.random() < 0.3) this.bank.play('weapons/ricochet', this.sfx, 0.25 * att, 1, { delay: 0.15 });
      return;
    }
    this.burst(dull, 0.7, weapon === 'tommy' ? 0.05 : 0.07, (weapon === 'shotgun' ? 1.6 : 1.3) * att, 'lowpass');
    this.burst(weapon === 'shotgun' ? 120 : 160, 0.8, weapon === 'shotgun' ? 0.45 : 0.35, 1.0 * att, 'lowpass');
    const o = c.createOscillator(); const g = c.createGain(); const t = c.currentTime;
    o.type = 'square'; o.frequency.setValueAtTime(weapon === 'shotgun' ? 110 : 150, t); o.frequency.exponentialRampToValueAtTime(36, t + 0.12);
    g.gain.setValueAtTime(0.5 * att, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14); o.connect(g).connect(this.sfx); o.start(t); o.stop(t + 0.16);
    if (weapon !== 'tommy') setTimeout(() => this.burst(Math.min(dull, 1400), 0.5, 0.6, 0.22 * att, 'lowpass'), 90 + dist * 2);
  }

  reload() {
    if (!this.ctx) return;
    if (this.bank.play(pickOf(['weapons/revolver_reload', 'weapons/revolver_reload_break', 'weapons/revolver_cock']), this.sfx, 0.55)) return;
    this.burst(1600, 2.5, 0.08, 0.25, 'bandpass');
  }

  shovelSnow() {
    if (!this.ctx) return;
    if (this.bank.play(pickOf(['footsteps/snow', 'footsteps/snow_2', 'footsteps/gravel']), this.sfx, 0.65, 0.85 + Math.random() * 0.15)) return;
    this.burst(1300, 0.65, 0.28, 0.35, 'bandpass');
  }

  explosion() { if (!this.ctx) return; if (this.bank.play('impacts/metal_boom', this.sfx, 1.2, 0.6)) { this.burst(120, 0.5, 2.2, 1.2, 'lowpass'); return; } this.burst(120, 0.5, 2.2, 1.6, 'lowpass'); this.burst(800, 0.5, 0.8, 0.6, 'lowpass'); }

  thunder(strength: number) {
    const c = this.ctx; if (!c) return;
    const inside = this.indoor > 0.5;
    if (this.bank.play(strength > 0.7 ? pickOf(['weather/thunder_clap', 'weather/thunder_rolling']) : 'weather/thunder_distant', this.amb, 0.6 + strength * 0.6, 1, { lowpass: inside ? 900 : 0 })) return;
    const t = c.currentTime;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.playbackRate.value = 0.35;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(90, t + 3.5);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1.4 * strength, t + 0.08); g.gain.exponentialRampToValueAtTime(0.5 * strength, t + 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + 4.5);
    s.connect(f).connect(g).connect(this.amb); s.start(t); s.stop(t + 4.6);
  }

  /** Keep a sampled loop for `key` alive at `gain` (created on first use, dropped when silent for a while). */
  private bed(key: string, group: string, gain: number, dest: AudioNode, rate?: number, lowpass?: number): boolean {
    let l = this.loops.get(key);
    if (!l) { if (gain < 0.002) return false; l = this.bank.loop(key, group, dest) || undefined; if (!l) return false; this.loops.set(key, l); (l as any).quiet = 0; }
    l.set(gain, 0.4, rate, lowpass);
    if (gain < 0.002) { (l as any).quiet = ((l as any).quiet || 0) + 1; if ((l as any).quiet > 600) { l.stop(); this.loops.delete(key); } } else (l as any).quiet = 0;
    return true;
  }

  setWeather(rain: number, wind: number, indoorMuffle = 0, snow = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    {
      const inCar = indoorMuffle > 0.3, inside = this.indoor > 0.5;
      const out = inside || inCar ? 0 : 1;
      const lp = inside ? 1800 : inCar ? 3500 : 20000;
      const hv = Math.min(1, Math.max(0, (rain - 0.45) / 0.4));
      const a = this.bed('rainL', 'weather/rain_light_city', rain * (1 - hv) * 0.42 * out, this.amb);
      const b = this.bed('rainH', 'weather/rain_heavy_city', rain * hv * 0.5 * out, this.amb);
      const r1 = this.bed('rainRoof', 'weather/rain_on_roof_2', inside ? rain * 0.32 : 0, this.amb, undefined, lp);
      const r2 = this.bed('rainCar', 'weather/rain_on_car_roof', inCar && !inside ? rain * 0.38 : 0, this.amb, undefined, lp);
      this.rainSampled = (a || b) && (r1 || !inside) && (r2 || !inCar || inside);
      const windK = snow > 0.3 ? 'weather/wind_winter_howl' : 'weather/wind_strong';
      const w = this.bed('wind', windK, Math.max(0, wind - 0.15) * 0.5 * (inside ? 0.25 : inCar ? 0.45 : 1), this.amb, undefined, lp);
      this.bed('snowBed', 'weather/snow_storm_ambience', snow > 0.6 ? (snow - 0.6) * 0.9 * (inside ? 0.2 : 1) : 0, this.amb, undefined, lp);
      this.windSampled = w;
      if (this.rainSampled && w) { this.rainG.gain.setTargetAtTime(0, t, 0.5); this.windG.gain.setTargetAtTime(0, t, 0.8); return; }
    }
    const inside = Math.max(indoorMuffle, this.indoor);
    this.rainG.gain.setTargetAtTime(this.rainSampled ? 0 : rain * 0.055 * (1 - inside * 0.75), t, 0.5);
    this.rainF.frequency.setTargetAtTime(7000 - inside * 5800, t, 0.4);
    this.windG.gain.setTargetAtTime(this.windSampled ? 0 : wind * 0.09 * (1 - inside * 0.7), t, 0.8);
    this.windF.frequency.setTargetAtTime(300 + wind * 500 + Math.sin(t * 0.3) * 120, t, 1);
  }

  /** Engine voice per vehicle id. rpm 0..1, load 0..1, gain by distance. */
  engine(id: number, on: boolean, rpm: number, load: number, gain: number, misfire = false) {
    const c = this.ctx; if (!c) return;
    if (gain > 0.06 || this.loops.has(`eng${id}i`)) {
      const g = on ? gain : 0; const drive = Math.min(1, Math.max(0, (rpm - 0.12) / 0.35));
      const cut = misfire && Math.random() < 0.2 ? 0.15 : 1;
      const i = this.bed(`eng${id}i`, 'vehicles/engine_idle_1929_cadillac', g * (1 - drive) * 0.55 * cut, this.sfx, 0.9 + rpm * 0.5);
      const d = this.bed(`eng${id}d`, rpm > 0.75 ? 'vehicles/engine_high_speed_loop' : 'vehicles/engine_drive_old_car_loop', g * drive * (0.45 + load * 0.25) * cut, this.sfx, 0.75 + rpm * 0.55, 1200 + load * 6000 + rpm * 4000);
      if (i && d) { const e0 = this.engines.get(id); if (e0) e0.g.gain.setTargetAtTime(0, c.currentTime, 0.1); return; }
    }
    let e = this.engines.get(id);
    if (!on || gain < 0.01) { if (e) { e.g.gain.setTargetAtTime(0, c.currentTime, 0.1); } return; }
    if (!e) {
      const o1 = c.createOscillator(); o1.type = 'sawtooth';
      const o2 = c.createOscillator(); o2.type = 'square';
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 2;
      const g = c.createGain(); g.gain.value = 0;
      const g2 = c.createGain(); g2.gain.value = 0.35;
      o1.connect(f); o2.connect(g2).connect(f); f.connect(g).connect(this.sfx);
      o1.start(); o2.start();
      e = { o1, o2, g, f }; this.engines.set(id, e);
    }
    const t = c.currentTime;
    const base = 32 + rpm * 120;
    e.o1.frequency.setTargetAtTime(base, t, 0.05);
    e.o2.frequency.setTargetAtTime(base * 0.5 + (misfire ? Math.random() * 20 : 0), t, 0.05);
    e.f.frequency.setTargetAtTime(300 + rpm * 900 + load * 700, t, 0.08);
    e.g.gain.setTargetAtTime(gain * (0.08 + load * 0.08) * (misfire && Math.random() < 0.2 ? 0.1 : 1), t, 0.05);
  }
  stopEngine(id: number) { const e = this.engines.get(id); if (e && this.ctx) { e.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); } }

  horn(on: boolean, police = false) {
    const c = this.ctx; if (!c) return;
    if (on && !police && !this.hornNodes && this.bank.play(Math.random() < 0.15 ? 'vehicles/horn_ahooga' : 'vehicles/horn_beeps_old', this.sfx, 0.6)) return;
    if (on && !this.hornNodes) {
      const g = c.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(0.18, c.currentTime, 0.01);
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800;
      const o = (police ? [700] : [349, 440]).map((fr) => { const x = c.createOscillator(); x.type = 'square'; x.frequency.value = fr; x.connect(f); x.start(); return x; });
      f.connect(g).connect(this.sfx);
      this.hornNodes = { o, g };
    } else if (!on && this.hornNodes) {
      const h = this.hornNodes; this.hornNodes = null;
      h.g.gain.setTargetAtTime(0, c.currentTime, 0.02); setTimeout(() => h.o.forEach((x) => x.stop()), 200);
    }
  }

  siren(id: number, on: boolean, gain: number) {
    const c = this.ctx; if (!c) return;
    const key = 10000 + id;
    if (this.bed(`sir${id}`, 'police/siren_electromechanical', on && gain >= 0.02 ? gain * 0.5 : 0, this.sfx)) { const e0 = this.engines.get(key); if (e0) e0.g.gain.setTargetAtTime(0, c.currentTime, 0.1); return; }
    let e = this.engines.get(key);
    if (!on || gain < 0.02) { if (e) e.g.gain.setTargetAtTime(0, c.currentTime, 0.1); return; }
    if (!e) {
      const o1 = c.createOscillator(); o1.type = 'sawtooth'; const o2 = c.createOscillator(); o2.type = 'sine';
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2000;
      const g = c.createGain(); g.gain.value = 0;
      o1.connect(f).connect(g).connect(this.sfx); o1.start(); o2.start();
      e = { o1, o2, g, f }; this.engines.set(key, e);
    }
    const t = c.currentTime;
    const wail = 650 + 350 * (0.5 + 0.5 * Math.sin(t * 2.2));
    e.o1.frequency.setTargetAtTime(wail, t, 0.05);
    e.g.gain.setTargetAtTime(gain * 0.06, t, 0.1);
  }

  /** Recorded one-shots with no synth equivalent (doors, shop bells, whistles, tires...). Silent until loaded. */
  fx(group: string, gain = 0.7, rate = 1) { if (this.ctx) this.bank.play(group, this.sfx, gain, rate); }
  carDoor(open: boolean) { this.fx(open ? (Math.random() < 0.5 ? 'vehicles/car_door_open' : 'vehicles/car_door_open_2') : (Math.random() < 0.6 ? 'vehicles/car_door_close' : 'vehicles/car_door_slam'), 0.6); }
  /** Tire squeal bed while the player's car slides (0..1); dull on snow. */
  tires(slide: number, snow = 0) { if (!this.ctx) return; this.bed('tires', 'vehicles/tire_screech_long', slide > 0.2 && snow < 0.5 ? Math.min(1, slide) * 0.35 : 0, this.sfx, 0.9 + slide * 0.2); }

  /** City ambience + dynamic spatial convolution reverb selection. */
  ambience(night: number, harbor: number, room: string | null, inCar: boolean) {
    if (!this.ctx) return;
    // Automatically blend spatial convolution impulse response for the player's current acoustic environment
    const acoustic: AcousticEnv = room === 'church' ? 'church' : room ? 'indoor' : inCar ? 'cabin' : harbor > 0.45 ? 'harbor' : 'street';
    this.setAcousticEnv(acoustic);

    const out = room ? 0 : inCar ? 0.35 : 1;
    const lp = inCar ? 2500 : undefined;
    this.bed('cityDay', 'ambience/city_day', (1 - night) * (1 - harbor * 0.6) * 0.28 * out, this.amb, undefined, lp);
    this.bed('cityNight', 'ambience/city_night', night * (1 - harbor * 0.6) * 0.3 * out, this.amb, undefined, lp);
    this.bed('harbor', night > 0.5 ? 'ambience/harbor_night' : 'ambience/harbor_gulls', harbor * 0.35 * out, this.amb, undefined, lp);
    const ROOM: Record<string, string> = { diner: 'ambience/diner', driveIn: 'ambience/diner_2', club: 'ambience/bar_crowd', bakery: 'ambience/italian_restaurant' };
    for (const [k, grp] of Object.entries(ROOM)) this.bed('room_' + k, grp, room === k ? 0.22 : 0, this.amb);
  }

  cash() { const c = this.ctx; if (!c) return; if (this.bank.play(Math.random() < 0.5 ? 'shops/cash_register_old' : 'shops/coins', this.sfx, 0.45)) return; [1318, 1760].forEach((f, i) => { const o = c.createOscillator(); const g = c.createGain(); const t = c.currentTime + i * 0.09; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3); o.connect(g).connect(this.sfx); o.start(t); o.stop(t + 0.35); }); }
  blip() { const c = this.ctx; if (!c) return; const o = c.createOscillator(); const g = c.createGain(); const t = c.currentTime; o.type = 'sine'; o.frequency.value = 880; g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15); o.connect(g).connect(this.sfx); o.start(t); o.stop(t + 0.2); }

  /** Subtle rubber blade sweep & reversal click for 1954 windshield wipers in rain/snow. */
  wiperTick() {
    if (!this.ctx) return;
    this.burst(1350, 2.2, 0.14, 0.055, 'bandpass');
    this.burst(280, 1.4, 0.04, 0.06, 'lowpass');
  }

  /** Mechanical bakelite push-button click when tuning the 1954 AM dashboard radio. */
  radioClick() {
    if (!this.ctx) return;
    this.burst(2600, 3.0, 0.028, 0.18, 'bandpass');
    this.burst(620, 1.8, 0.032, 0.14, 'lowpass');
  }

  /** Distant coastal freighter foghorn resonating across Porto Vero harbor. */
  foghorn(gain = 0.22) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 340;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.75);
    g.gain.setValueAtTime(gain * 0.92, t + 2.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 4.4);
    f.connect(g).connect(this.amb);
    for (const freq of [64, 96, 128.4]) {
      const o = c.createOscillator(); o.type = freq < 100 ? 'sawtooth' : 'triangle';
      o.frequency.setValueAtTime(freq * 1.02, t);
      o.frequency.exponentialRampToValueAtTime(freq * 0.985, t + 4.3);
      o.connect(f); o.start(t); o.stop(t + 4.5);
    }
  }

  static readonly STATIONS = [
    { id: 'wpvr', call: 'WPVR 1340 AM', genre: 'Swing & Croon', bpm: 124, root: 174.61, minor: false, boogie: false, tarantella: false },
    { id: 'kpvo', call: 'KPVO 980 AM', genre: 'Midnight Noir Jazz', bpm: 84, root: 146.83, minor: true, boogie: false, tarantella: false },
    { id: 'wclb', call: 'WCLB 1510 AM', genre: 'Jump Blues & Rock', bpm: 152, root: 220.0, minor: false, boogie: true, tarantella: false },
    { id: 'wpvn', call: 'WPVN 1180 AM', genre: 'Harbor Tarantella', bpm: 138, root: 196.0, minor: true, boogie: false, tarantella: true },
  ];
  radioStationIdx = 0;

  get radioLabel(): string {
    if (!this.radio) return '';
    const s = Audio.STATIONS[this.radio.station % Audio.STATIONS.length];
    return `${s.call} · ${s.genre}`;
  }

  /** Cycle through the period AM stations and off; returns the display toast string. */
  cycleRadio(): { on: boolean; label: string } {
    this.radioClick();
    if (!this.radio) {
      this.radioStationIdx = 0;
      this.radioOn(true, 0);
      return { on: true, label: `Radio: ${this.radioLabel}` };
    }
    const next = this.radio.station + 1;
    if (next >= Audio.STATIONS.length) {
      this.radioOn(false);
      return { on: false, label: 'Radio off' };
    }
    this.radioStationIdx = next;
    this.radioOn(false);
    this.radioOn(true, next);
    return { on: true, label: `Radio: ${this.radioLabel}` };
  }

  /** Car radio: warm 3-station 1954 AM tube radio with vacuum-tube warmth, optional streamed tracks,
   *  rich multi-instrument period jazz/swing/jump-blues & Porto Vero DJ station breaks. */
  radioOn(on: boolean, stationIdx = this.radioStationIdx) {
    const c = this.ctx; if (!c) return;
    if (!on) {
      if (this.radio) {
        const r = this.radio;
        r.g.gain.setTargetAtTime(0, c.currentTime, 0.08);
        clearInterval(r.timer);
        clearInterval(r.djTimer);
        if (r.streamEl) { r.streamEl.pause(); r.streamEl = null; }
        try { r.cr?.stop(); } catch { /* */ }
        this.radio = null;
      }
      return;
    }
    if (this.radio) return;
    const station = ((stationIdx % Audio.STATIONS.length) + Audio.STATIONS.length) % Audio.STATIONS.length;
    this.radioStationIdx = station;
    const st = Audio.STATIONS[station];

    const g = c.createGain(); g.gain.value = 0;
    // Authentic 1954 dashboard tube radio chain: HP 180Hz -> Warmth peak 1150Hz -> Tube saturator -> LP 3600Hz
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 180;
    const mid = c.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 1150; mid.Q.value = 0.7; mid.gain.value = 3.2;
    const tube = c.createWaveShaper(); tube.curve = tubeCurve(1.45); tube.oversample = '2x';
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3600;
    hp.connect(mid).connect(tube).connect(lp).connect(g).connect(this.music);
    g.gain.setTargetAtTime(0.62, c.currentTime, 0.25);

    // Authentic AM dial-tuning static sweep on switch-on
    this.burst(1900, 1.4, 0.22, 0.22, 'bandpass', g);
    // Subtle vinyl/AM carrier hiss bed
    const cr = this.noiseSrc();
    const crf = c.createBiquadFilter(); crf.type = 'bandpass'; crf.frequency.value = 2800; crf.Q.value = 0.8;
    const crg = c.createGain(); crg.gain.value = 0.011;
    cr.connect(crf).connect(crg).connect(g); cr.start();

    // Periodic 1954 Porto Vero DJ station break hook
    const djTimer = window.setInterval(() => {
      if (!this.radio) return;
      const pool = RADIO_DJ_LINES[station] || RADIO_DJ_LINES[0];
      this.onRadioBreak(st.call, pickOf(pool));
    }, 42000);

    // If full-length royalty-cleared radio songs are staged in public/audio/radio/radio.json, stream them!
    const tracks = this.radioManifest?.stations?.[st.id];
    if (tracks && tracks.length) {
      let idx = Math.floor(Math.random() * tracks.length);
      const useM4a = /Safari/.test(navigator.userAgent) && !/Chrome|Chromium|Android/.test(navigator.userAgent);
      const a = new window.Audio();
      a.preload = 'auto';
      const playIdx = () => {
        const tr = tracks[idx % tracks.length];
        const rel = useM4a ? (tr.file_m4a || tr.file_ogg || '') : (tr.file_ogg || tr.file_m4a || '');
        if (!rel) return;
        a.src = `${import.meta.env.BASE_URL}audio/radio/${rel}`;
        a.play().catch(() => {});
      };
      a.onended = () => { idx++; playIdx(); };
      try { c.createMediaElementSource(a).connect(hp); } catch { /* fallback direct */ }
      playIdx();
      this.radio = { g, timer: 0, djTimer, station, streamEl: a, cr };
      return;
    }

    // Musical 1954 combo fallback: 8-bar turnaround progressions, upright bass, vibraphone/piano & breath-phrased horn
    const root = st.root;
    const prog = st.minor
      ? [[0, 3, 7, 10], [5, 8, 12, 15], [7, 10, 14, 17], [0, 3, 7, 14], [3, 7, 10, 14], [5, 8, 12, 15], [2, 5, 8, 12], [7, 11, 14, 17]]
      : st.boogie
        ? [[0, 4, 7, 10], [0, 4, 7, 10], [5, 9, 12, 15], [0, 4, 7, 10], [7, 11, 14, 17], [5, 9, 12, 15], [0, 4, 7, 10], [7, 11, 14, 17]]
        : [[0, 4, 7, 11], [9, 12, 16, 19], [2, 5, 9, 12], [7, 11, 14, 17], [4, 7, 11, 14], [9, 12, 16, 19], [2, 5, 9, 12], [7, 11, 14, 17]];
    const scale = st.minor
      ? [0, 2, 3, 5, 7, 8, 10, 12, 14, 15]
      : st.boogie
        ? [0, 3, 4, 7, 9, 10, 12, 15]
        : [0, 2, 4, 5, 7, 9, 11, 12, 14];
    const beat = 60 / st.bpm;
    let bar = 0;
    let lastDeg = 2;
    let next = c.currentTime + 0.14;

    const tone = (f: number, t: number, dur: number, type: OscillatorType, vol: number, cutoff = 2400, vib = 0) => {
      const o = c.createOscillator(); o.type = type; o.frequency.value = f;
      const flt = c.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = cutoff;
      const gg = c.createGain();
      gg.gain.setValueAtTime(0.0001, t);
      gg.gain.linearRampToValueAtTime(vol, t + Math.min(0.035, dur * 0.16));
      gg.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      if (vib > 0) {
        const lfo = c.createOscillator(); const lg = c.createGain();
        lfo.frequency.value = 5.4; lg.gain.value = vib;
        lfo.connect(lg).connect(o.frequency); lfo.start(t); lfo.stop(t + dur + 0.05);
      }
      o.connect(flt).connect(gg).connect(hp);
      o.start(t); o.stop(t + dur + 0.06);
    };

    const sched = () => {
      while (next < c.currentTime + 1.25) {
        const ch = prog[bar % prog.length];
        const hornResting = bar % 8 === 7; // breathe cleanly on turnaround bar
        const isTar = !!(st as any).tarantella;
        for (let b = 0; b < 4; b++) {
          const t = next + b * beat;
          // 1. Warm plucked upright bass + subtle acoustic kick drum on 1 & 3
          const bassIv = st.boogie
            ? [0, 4, 7, 9][b] + ch[0]
            : isTar
              ? (b % 2 === 0 ? ch[0] : ch[2] - 5)
              : ch[b % 3] + (b === 3 ? (st.minor ? -2 : 2) : 0);
          const bf = (root / 2) * Math.pow(2, bassIv / 12);
          tone(bf, t, beat * 0.88, 'triangle', 0.34, 480);
          tone(bf * 2, t, beat * 0.22, 'sine', 0.08, 700);
          if (b === 0 || b === 2) {
            tone(88, t, 0.14, 'sine', st.boogie ? 0.24 : 0.14, 180);
          }

          // 2. Warm jazz guitar / vibraphone / accordion comping
          const compHit = isTar ? true : st.minor ? (b === 0 || b === 2) : (b === 1 || b === 3);
          if (compHit) {
            ch.forEach((iv, idx) => {
              const cf = root * Math.pow(2, iv / 12);
              tone(cf, t + idx * 0.014, beat * (isTar ? 0.42 : st.minor ? 1.55 : 0.68), isTar ? 'sawtooth' : 'triangle', isTar ? 0.022 : 0.046, isTar ? 1250 : 1550, st.minor ? 1.8 : 0);
            });
          }

          // 3. Mandolin tremolo arpeggios for WPVN Tarantella, or expressive horn / sax lead
          if (isTar) {
            for (let s = 0; s < 3; s++) {
              const mIv = ch[(b + s) % ch.length] + 12;
              const mf = root * Math.pow(2, mIv / 12);
              tone(mf, t + (s * beat) / 3, beat * 0.28, 'triangle', 0.072, 2600, 3.2);
            }
          } else {
            const leadChance = hornResting ? 0.15 : st.minor ? 0.56 : st.boogie ? 0.76 : 0.65;
            if (Math.random() < leadChance) {
              lastDeg = Math.max(0, Math.min(scale.length - 1, lastDeg + Math.floor(Math.random() * 5) - 2));
              const lf = root * 2 * Math.pow(2, scale[lastDeg] / 12);
              const swingOff = b % 2 === 1 ? beat * 0.14 : 0;
              const dur = st.minor ? beat * 1.4 : st.boogie ? beat * 0.45 : beat * 0.74;
              tone(lf, t + swingOff, dur, st.boogie ? 'sawtooth' : 'triangle', st.boogie ? 0.052 : 0.088, st.minor ? 1320 : 2050, st.minor ? 4.4 : 2.6);
              // Lush warm harmony third behind horn solo on swing & blues
              if (!st.minor && Math.random() < 0.4) {
                tone(lf * 1.26, t + swingOff, dur * 0.9, 'triangle', 0.032, 1600, 2.2);
              }
            }
          }

          // 4. Brushed ride cymbal / swing snare backbeat / tambourine shake on Tarantella
          const n = c.createBufferSource(); n.buffer = this.noiseBuf;
          const nf = c.createBiquadFilter(); nf.type = 'highpass'; nf.frequency.value = isTar ? 6200 : b % 2 === 1 ? 3400 : 5400;
          const ng = c.createGain();
          ng.gain.setValueAtTime(b % 2 === 1 ? (st.boogie ? 0.088 : isTar ? 0.065 : 0.05) : 0.022, t);
          ng.gain.exponentialRampToValueAtTime(0.0001, t + (st.minor ? 0.18 : 0.11));
          n.connect(nf).connect(ng).connect(hp);
          n.start(t, Math.random()); n.stop(t + 0.22);
        }
        next += beat * 4; bar++;
      }
    };
    sched();
    const timer = window.setInterval(sched, 380);
    this.radio = { g, timer, djTimer, station, cr };
  }
  get radioPlaying() { return !!this.radio; }
}
