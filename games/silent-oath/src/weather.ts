import * as THREE from 'three';
import { LAYER_FX } from './atmosphere';
import { weatherUniforms } from './materials';
import type { Environment } from './environment';

export type WeatherKind = 'clear' | 'overcast' | 'lightRain' | 'heavyRain' | 'thunderstorm' | 'fog' | 'lightSnow' | 'heavySnow' | 'blizzard';

interface WParams { overcast: number; rain: number; snow: number; wetTarget: number; coverTarget: number; fog: number; wind: number; grip: number; lightning: boolean }

export const WEATHER: Record<WeatherKind, WParams & { label: string }> = {
  clear:        { label: 'Clear',         overcast: 0.0,  rain: 0,    snow: 0,   wetTarget: 0,    coverTarget: 0,   fog: 0.0022, wind: 0.15, grip: 1.0,  lightning: false },
  overcast:     { label: 'Overcast',      overcast: 0.75, rain: 0,    snow: 0,   wetTarget: 0,    coverTarget: 0,   fog: 0.0042, wind: 0.3,  grip: 1.0,  lightning: false },
  lightRain:    { label: 'Light rain',    overcast: 0.82, rain: 0.35, snow: 0,   wetTarget: 0.75, coverTarget: 0,   fog: 0.0055, wind: 0.3,  grip: 0.85, lightning: false },
  heavyRain:    { label: 'Heavy rain',    overcast: 0.95, rain: 1.0,  snow: 0,   wetTarget: 1,    coverTarget: 0,   fog: 0.0095, wind: 0.6,  grip: 0.75, lightning: false },
  thunderstorm: { label: 'Thunderstorm',  overcast: 1.0,  rain: 1.0,  snow: 0,   wetTarget: 1,    coverTarget: 0,   fog: 0.011,  wind: 1.0,  grip: 0.7,  lightning: true },
  fog:          { label: 'Fog',           overcast: 0.6,  rain: 0,    snow: 0,   wetTarget: 0.35, coverTarget: 0,   fog: 0.032,  wind: 0.05, grip: 0.95, lightning: false },
  lightSnow:    { label: 'Light snow',    overcast: 0.8,  rain: 0,    snow: 0.35,wetTarget: 0.2,  coverTarget: 0.55,fog: 0.008,  wind: 0.2,  grip: 0.8,  lightning: false },
  heavySnow:    { label: 'Heavy snow',    overcast: 0.95, rain: 0,    snow: 0.8, wetTarget: 0.2,  coverTarget: 0.9, fog: 0.016,  wind: 0.5,  grip: 0.65, lightning: false },
  blizzard:     { label: 'Blizzard',      overcast: 1.0,  rain: 0,    snow: 1.0, wetTarget: 0.2,  coverTarget: 1.0, fog: 0.04,   wind: 1.0,  grip: 0.55, lightning: false },
};

// Markov chain for the autumn/winter slice (rows sum to ~1)
const NEXT: Record<WeatherKind, [WeatherKind, number][]> = {
  clear: [['clear', 0.45], ['overcast', 0.35], ['fog', 0.1], ['lightRain', 0.1]],
  overcast: [['clear', 0.25], ['overcast', 0.2], ['lightRain', 0.3], ['fog', 0.1], ['lightSnow', 0.15]],
  lightRain: [['overcast', 0.35], ['lightRain', 0.2], ['heavyRain', 0.3], ['thunderstorm', 0.15]],
  heavyRain: [['lightRain', 0.4], ['thunderstorm', 0.3], ['overcast', 0.3]],
  thunderstorm: [['heavyRain', 0.5], ['lightRain', 0.3], ['overcast', 0.2]],
  fog: [['clear', 0.4], ['overcast', 0.4], ['fog', 0.2]],
  lightSnow: [['overcast', 0.4], ['lightSnow', 0.2], ['heavySnow', 0.3], ['clear', 0.1]],
  heavySnow: [['lightSnow', 0.4], ['blizzard', 0.3], ['overcast', 0.3]],
  blizzard: [['heavySnow', 0.6], ['lightSnow', 0.4]],
};

export class Weather {
  kind: WeatherKind = 'clear';
  target: WParams = { ...WEATHER.clear };
  cur: WParams = { ...WEATHER.clear };
  wet = 0; cover = 0;
  auto = true;
  private nextChange = 240;
  private transition = 40; // seconds to blend
  private rain: THREE.LineSegments; private snow: THREE.Points;
  private rainMat: THREE.ShaderMaterial; private snowMat: THREE.ShaderMaterial;
  private veil: THREE.Mesh;
  private lightningT = 0; private nextBolt = 8;
  onThunder: (delay: number, strength: number) => void = () => {};
  onFlash: (v: number) => void = () => {};
  windDir = new THREE.Vector3(1, 0, 0.4).normalize();
  /** 0..1 camera indoors: hides rain and snow. */
  indoor = 0;
  private time = 0;

  constructor(scene: THREE.Scene, private env: Environment, quality: number) {
    const nRain = [2500, 5000, 9000, 14000][quality];
    const nSnow = [1500, 3000, 6000, 9000][quality];
    // rain streaks
    const off = new Float32Array(nRain * 2 * 3), end = new Float32Array(nRain * 2);
    for (let i = 0; i < nRain; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); for (let k = 0; k < 2; k++) { off.set([x, y, z], (i * 2 + k) * 3); end[i * 2 + k] = k; } }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(off, 3)); rg.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    this.rainMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { uCam: { value: new THREE.Vector3() }, uTime: { value: 0 }, uBox: { value: new THREE.Vector3(36, 22, 36) }, uVel: { value: new THREE.Vector3(0, -14, 0) }, uOpacity: { value: 0 }, uColor: { value: new THREE.Color(0.7, 0.75, 0.82) } },
      vertexShader: `attribute float aEnd; uniform vec3 uCam; uniform float uTime; uniform vec3 uBox; uniform vec3 uVel; varying float vA;
        void main(){ vec3 p = fract(position + (uVel*uTime + uCam*0.0)/uBox - uCam/uBox) * uBox - uBox*0.5 + uCam;
          p += normalize(uVel) * aEnd * -0.55; vA = 1.0 - aEnd*0.8;
          vec4 mv = modelViewMatrix * vec4(p,1.0); gl_Position = projectionMatrix * mv; vA *= smoothstep(18.0, 2.0, -mv.z) * smoothstep(0.3, 1.5, -mv.z); }`,
      fragmentShader: `uniform float uOpacity; uniform vec3 uColor; varying float vA; void main(){ gl_FragColor = vec4(uColor, uOpacity * vA * 0.55); }`,
    });
    this.rain = new THREE.LineSegments(rg, this.rainMat); this.rain.frustumCulled = false; this.rain.renderOrder = 10; this.rain.layers.set(LAYER_FX);
    scene.add(this.rain);
    // snow
    const so = new Float32Array(nSnow * 3); const sr = new Float32Array(nSnow);
    for (let i = 0; i < nSnow; i++) { so.set([Math.random(), Math.random(), Math.random()], i * 3); sr[i] = Math.random(); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(so, 3)); sg.setAttribute('aR', new THREE.BufferAttribute(sr, 1));
    this.snowMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { uCam: { value: new THREE.Vector3() }, uTime: { value: 0 }, uBox: { value: new THREE.Vector3(34, 20, 34) }, uVel: { value: new THREE.Vector3(0, -1.4, 0) }, uOpacity: { value: 0 }, uScale: { value: 300 } },
      vertexShader: `attribute float aR; uniform vec3 uCam; uniform float uTime; uniform vec3 uBox; uniform vec3 uVel; uniform float uScale; varying float vA;
        void main(){ vec3 drift = uVel*uTime*(0.7+aR*0.6); drift.x += sin(uTime*0.9 + aR*30.0)*0.6; drift.z += cos(uTime*0.7 + aR*20.0)*0.6;
          vec3 p = fract(position + drift/uBox - uCam/uBox) * uBox - uBox*0.5 + uCam;
          vec4 mv = modelViewMatrix * vec4(p,1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = uScale * (0.04 + aR*0.05) / -mv.z; vA = smoothstep(17.0, 3.0, -mv.z) * smoothstep(0.2, 1.0, -mv.z); }`,
      fragmentShader: `uniform float uOpacity; varying float vA; void main(){ vec2 c = gl_PointCoord-0.5; float d = dot(c,c); if(d>0.25) discard; gl_FragColor = vec4(vec3(0.95), uOpacity * vA * (1.0 - d*4.0)); }`,
    });
    this.snow = new THREE.Points(sg, this.snowMat); this.snow.frustumCulled = false; this.snow.renderOrder = 10; this.snow.layers.set(LAYER_FX);
    scene.add(this.snow);
    // veil dome: hazes the sky under overcast, fog and snow
    this.veil = new THREE.Mesh(new THREE.SphereGeometry(3000, 24, 12), new THREE.MeshBasicMaterial({ color: 0x888888, side: THREE.BackSide, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    this.veil.renderOrder = -1; this.veil.visible = false; // the Environment's sky veil handles haze now

  }

  set(kind: WeatherKind, instant = false, transition = 40) {
    this.kind = kind; this.target = { ...WEATHER[kind] }; this.transition = transition;
    if (instant) { this.cur = { ...this.target }; this.wet = this.target.wetTarget; this.cover = this.target.coverTarget; }
    this.nextChange = 240 + Math.random() * 240;
  }

  get grip() { return this.cur.grip * (1 - this.wet * 0.08) * (1 - this.cover * 0.1); }
  get label() { return WEATHER[this.kind].label; }

  update(dt: number, cam: THREE.Camera, viewportH: number) {
    this.time += dt;
    if (this.auto) { this.nextChange -= dt; if (this.nextChange <= 0) { const opts = NEXT[this.kind]; let r = Math.random(), k: WeatherKind = opts[0][0]; for (const [w, p] of opts) { if (r < p) { k = w; break; } r -= p; } this.set(k, false, 180); } }
    const a = Math.min(1, dt / Math.max(0.5, this.transition) * 3);
    const c = this.cur, t = this.target;
    // clouds roll in ahead of the rain and clear after it: overcast moves faster toward more cover,
    // precipitation slower on the way in (the sky can never be sunny while it pours)
    for (const key of ['overcast', 'rain', 'snow', 'fog', 'wind', 'grip', 'wetTarget', 'coverTarget'] as const) {
      const d = (t as any)[key] - (c as any)[key];
      const k = key === 'overcast' ? (d > 0 ? 2.5 : 0.6) : (key === 'rain' || key === 'snow') ? (d > 0 ? 0.6 : 1.6) : 1;
      (c as any)[key] += d * Math.min(1, a * k);
    }
    c.lightning = t.lightning;
    // wetness and snow cover accumulate and dry over time
    const wetRate = c.rain > 0.05 ? 0.05 + c.rain * 0.1 : -0.012;
    this.wet = THREE.MathUtils.clamp(this.wet + wetRate * dt, 0, Math.max(c.wetTarget, c.rain > 0.05 ? 1 : 0));
    if (c.rain < 0.05) this.wet = Math.max(c.wetTarget * 0.6, this.wet);
    const coverRate = c.snow > 0.05 ? 0.02 + c.snow * 0.05 : -0.01;
    this.cover = THREE.MathUtils.clamp(this.cover + coverRate * dt, 0, c.snow > 0.05 ? c.coverTarget : 1);
    weatherUniforms.uWet.value = this.wet;
    weatherUniforms.uSnow.value = this.cover;
    weatherUniforms.uRain.value = this.cur.rain;
    // environment coupling
    const env = this.env;
    env.overcast = c.overcast;
    env.precip = Math.max(c.rain, c.snow);
    env.fogDensity = c.fog;
    // particles follow the camera
    const p = cam.position;
    const wind = this.windDir.clone().multiplyScalar(c.wind * 7);
    this.rainMat.uniforms.uCam.value.copy(p); this.rainMat.uniforms.uTime.value = this.time;
    this.rainMat.uniforms.uVel.value.set(wind.x, -16, wind.z);
    this.rainMat.uniforms.uOpacity.value = Math.min(1, c.rain * 1.3) * (1 - env.night * 0.35);
    this.rainMat.uniforms.uColor.value.setRGB(0.72, 0.76, 0.84).multiplyScalar(1 - env.night * 0.55);
    this.rainMat.uniforms.uOpacity.value *= 1 - this.indoor;
    this.rain.visible = c.rain > 0.02 && this.indoor < 0.98;
    // rain density: hide a share of streaks for light rain using drawRange
    const rainCount = (this.rain.geometry.getAttribute('position') as THREE.BufferAttribute).count;
    this.rain.geometry.setDrawRange(0, Math.floor(rainCount * Math.min(1, 0.15 + c.rain * 0.85) / 2) * 2);
    this.snowMat.uniforms.uCam.value.copy(p); this.snowMat.uniforms.uTime.value = this.time;
    this.snowMat.uniforms.uVel.value.set(wind.x * 1.6, -1.2 - c.snow * 0.8, wind.z * 1.6);
    this.snowMat.uniforms.uOpacity.value = Math.min(1, c.snow * 1.6) * (1 - env.night * 0.3);
    this.snowMat.uniforms.uScale.value = viewportH * 0.9;
    const snowCount = (this.snow.geometry.getAttribute('position') as THREE.BufferAttribute).count;
    this.snow.geometry.setDrawRange(0, Math.floor(snowCount * Math.min(1, 0.2 + c.snow * 0.8)));
    this.snowMat.uniforms.uOpacity.value *= 1 - this.indoor;
    this.snow.visible = c.snow > 0.02 && this.indoor < 0.98;
    // veil
    this.veil.position.copy(p);
    const vm = this.veil.material as THREE.MeshBasicMaterial;
    vm.color.copy(env.fogColor);
    vm.opacity = 0;
    // lightning
    env.lightning = Math.max(0, env.lightning - dt * 5);
    if (c.lightning && c.rain > 0.5) {
      this.nextBolt -= dt;
      if (this.nextBolt <= 0) {
        this.nextBolt = 6 + Math.random() * 14;
        const strength = 0.6 + Math.random() * 0.4;
        env.lightning = strength; this.lightningT = 0.25;
        this.onFlash(strength);
        this.onThunder(0.4 + Math.random() * 2.5, strength);
      }
    }
    if (this.lightningT > 0) { this.lightningT -= dt; if (this.lightningT < 0.12 && this.lightningT > 0.08) env.lightning = 0.8; }
  }
}
