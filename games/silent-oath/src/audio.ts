// All sound is synthesized with WebAudio at runtime: no third-party recordings, no copyrighted music.
// Footsteps, punches, engine (pitch follows RPM), horn, rain, wind, thunder, and a 1950s-style radio placeholder.

export class Audio {
  ctx: AudioContext | null = null;
  master!: GainNode; sfx!: GainNode; amb!: GainNode; music!: GainNode; voice!: GainNode;
  /** Bus levels (0..1) from the Audio settings. */
  levels = { sfx: 1, amb: 0.7, voice: 1 };
  private duck = 1; private indoor = 0;
  onUnlock: (ctx: AudioContext, voiceBus: GainNode) => void = () => {};
  private noiseBuf!: AudioBuffer;
  private rainF!: BiquadFilterNode;
  setIndoor(v: number) { this.indoor = v; }
  private rainG!: GainNode; private windG!: GainNode; private windF!: BiquadFilterNode;
  private engines = new Map<number, { o1: OscillatorNode; o2: OscillatorNode; g: GainNode; f: BiquadFilterNode }>();
  private hornNodes: { o: OscillatorNode[]; g: GainNode } | null = null;
  private radio: { g: GainNode; timer: number; station: number } | null = null;
  volume = 0.8; musicVolume = 0.5;
  unlocked = false;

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
    this.onUnlock(c, this.voice);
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

  footstep(run: boolean, surface = 0, snow = 0) {
    if (!this.ctx) return;
    if (snow > 0.3) { this.burst(1800, 0.7, 0.18, 0.25 * (run ? 1.2 : 0.8), 'bandpass'); return; }
    this.burst(surface ? 2200 : 1400, 1.5, run ? 0.09 : 0.07, run ? 0.35 : 0.22);
    this.burst(180, 1, 0.06, run ? 0.25 : 0.15, 'lowpass');
  }

  punch(hit: boolean) {
    const c = this.ctx; if (!c) return;
    this.burst(hit ? 300 : 2500, hit ? 0.8 : 3, hit ? 0.14 : 0.08, hit ? 0.9 : 0.18, hit ? 'lowpass' : 'bandpass');
    if (hit) { const o = c.createOscillator(); const g = c.createGain(); const t = c.currentTime; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12); g.gain.setValueAtTime(0.6, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15); o.connect(g).connect(this.sfx); o.start(t); o.stop(t + 0.2); }
  }

  crash(strength: number) {
    if (!this.ctx) return;
    const s = Math.min(1, strength);
    this.burst(400, 0.6, 0.4 + s * 0.4, 0.5 + s * 0.7, 'lowpass');
    this.burst(3000, 1.2, 0.25, 0.2 + s * 0.4, 'bandpass');
  }

  /** Gunshot: a sharp crack plus a low boom and a street-echo tail; quieter and duller with distance (m). */
  gunshot(dist = 0) {
    const c = this.ctx; if (!c) return;
    const att = 1 / (1 + dist * 0.06), dull = Math.max(600, 6000 - dist * 90);
    this.burst(dull, 0.7, 0.07, 1.3 * att, 'lowpass');
    this.burst(160, 0.8, 0.35, 1.0 * att, 'lowpass');
    const o = c.createOscillator(); const g = c.createGain(); const t = c.currentTime;
    o.type = 'square'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.12);
    g.gain.setValueAtTime(0.5 * att, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14); o.connect(g).connect(this.sfx); o.start(t); o.stop(t + 0.16);
    setTimeout(() => this.burst(Math.min(dull, 1400), 0.5, 0.6, 0.22 * att, 'lowpass'), 90 + dist * 2);
  }

  explosion() { if (!this.ctx) return; this.burst(120, 0.5, 2.2, 1.6, 'lowpass'); this.burst(800, 0.5, 0.8, 0.6, 'lowpass'); }

  thunder(strength: number) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.playbackRate.value = 0.35;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(90, t + 3.5);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1.4 * strength, t + 0.08); g.gain.exponentialRampToValueAtTime(0.5 * strength, t + 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + 4.5);
    s.connect(f).connect(g).connect(this.amb); s.start(t); s.stop(t + 4.6);
  }

  setWeather(rain: number, wind: number, indoorMuffle = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // rain sits ~-15 dB under where it used to (owner: far too loud); muffled in cars, much softer indoors
    const inside = Math.max(indoorMuffle, this.indoor);
    this.rainG.gain.setTargetAtTime(rain * 0.055 * (1 - inside * 0.75), t, 0.5);
    this.rainF.frequency.setTargetAtTime(7000 - inside * 5800, t, 0.4);
    this.windG.gain.setTargetAtTime(wind * 0.09 * (1 - inside * 0.7), t, 0.8);
    this.windF.frequency.setTargetAtTime(300 + wind * 500 + Math.sin(t * 0.3) * 120, t, 1);
  }

  /** Engine voice per vehicle id. rpm 0..1, load 0..1, gain by distance. */
  engine(id: number, on: boolean, rpm: number, load: number, gain: number, misfire = false) {
    const c = this.ctx; if (!c) return;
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
    const base = 32 + rpm * 120; // Hz: firing rate of a lazy straight-six/V8
    e.o1.frequency.setTargetAtTime(base, t, 0.05);
    e.o2.frequency.setTargetAtTime(base * 0.5 + (misfire ? Math.random() * 20 : 0), t, 0.05);
    e.f.frequency.setTargetAtTime(300 + rpm * 900 + load * 700, t, 0.08);
    e.g.gain.setTargetAtTime(gain * (0.08 + load * 0.08) * (misfire && Math.random() < 0.2 ? 0.1 : 1), t, 0.05);
  }
  stopEngine(id: number) { const e = this.engines.get(id); if (e && this.ctx) { e.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); } }

  horn(on: boolean, police = false) {
    const c = this.ctx; if (!c) return;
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

  cash() { const c = this.ctx; if (!c) return; [1318, 1760].forEach((f, i) => { const o = c.createOscillator(); const g = c.createGain(); const t = c.currentTime + i * 0.09; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3); o.connect(g).connect(this.sfx); o.start(t); o.stop(t + 0.35); }); }
  blip() { const c = this.ctx; if (!c) return; const o = c.createOscillator(); const g = c.createGain(); const t = c.currentTime; o.type = 'sine'; o.frequency.value = 880; g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15); o.connect(g).connect(this.sfx); o.start(t); o.stop(t + 0.2); }

  /** Car radio: procedurally composed swing-era tunes through an AM-radio filter with crackle. */
  radioOn(on: boolean) {
    const c = this.ctx; if (!c) return;
    if (!on) { if (this.radio) { const r = this.radio; r.g.gain.setTargetAtTime(0, c.currentTime, 0.1); clearInterval(r.timer); this.radio = null; } return; }
    if (this.radio) return;
    const g = c.createGain(); g.gain.value = 0;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 0.6;
    const hs = c.createBiquadFilter(); hs.type = 'lowpass'; hs.frequency.value = 4200;
    bp.connect(hs).connect(g).connect(this.music);
    g.gain.setTargetAtTime(0.55, c.currentTime, 0.3);
    // crackle
    const cr = this.noiseSrc(); const crf = c.createBiquadFilter(); crf.type = 'highpass'; crf.frequency.value = 3000; const crg = c.createGain(); crg.gain.value = 0.015; cr.connect(crf).connect(crg).connect(g); cr.start();
    const station = Math.floor(Math.random() * 3);
    // simple song generator: I-vi-ii-V in a major key, walking bass, swung melody, brushed snare
    const keys = [0, 5, 7]; const root = 196 * Math.pow(2, keys[station] / 12);
    const prog = [[0, 4, 7], [9, 12, 16], [2, 5, 9], [7, 11, 14]];
    const scale = [0, 2, 4, 5, 7, 9, 11, 12, 14];
    const bpm = 128 + station * 12; const beat = 60 / bpm;
    let bar = 0; let next = c.currentTime + 0.1;
    const note = (f: number, t: number, dur: number, type: OscillatorType, vol: number) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; const gg = c.createGain(); gg.gain.setValueAtTime(0.0001, t); gg.gain.exponentialRampToValueAtTime(vol, t + 0.02); gg.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(gg).connect(bp); o.start(t); o.stop(t + dur + 0.05); };
    const sched = () => {
      while (next < c.currentTime + 1.2) {
        const ch = prog[bar % 4];
        for (let b = 0; b < 4; b++) {
          const t = next + b * beat;
          note(root / 2 * Math.pow(2, (ch[b % 3] + (b === 3 ? 2 : 0)) / 12), t, beat * 0.9, 'triangle', 0.25); // walking bass
          if (b % 2 === 1) { ch.forEach((iv) => note(root * Math.pow(2, iv / 12), t, beat * 0.5, 'square', 0.035)); } // comp on 2 and 4
          // swung melody: two notes per beat (long-short)
          for (let s = 0; s < 2; s++) { if (Math.random() < 0.65) { const deg = scale[Math.floor(Math.random() * scale.length)]; note(root * 2 * Math.pow(2, deg / 12), t + (s ? beat * 0.66 : 0), s ? beat * 0.3 : beat * 0.6, 'sine', 0.08); } }
          // brushes
          const n = c.createBufferSource(); n.buffer = this.noiseBuf; const nf = c.createBiquadFilter(); nf.type = 'highpass'; nf.frequency.value = 5000; const ng = c.createGain(); ng.gain.setValueAtTime(b % 2 ? 0.06 : 0.025, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.12); n.connect(nf).connect(ng).connect(bp); n.start(t, Math.random()); n.stop(t + 0.15);
        }
        next += beat * 4; bar++;
      }
    };
    sched();
    const timer = window.setInterval(sched, 400);
    this.radio = { g, timer, station };
  }
  get radioPlaying() { return !!this.radio; }
}
