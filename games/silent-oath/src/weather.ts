import * as THREE from 'three/webgpu';
import {
  uniform,
  attribute,
  instancedBufferAttribute,
  vec3,
  vec4,
  float,
  fract,
  sin,
  cos,
  dot,
  normalize,
  smoothstep,
  clamp,
  uv,
  cameraViewMatrix,
  positionLocal,
  varying,
} from 'three/tsl';
import { LAYER_FX } from './atmosphere';
import { weatherUniforms } from './materials';
import type { Environment } from './environment';

export type WeatherKind = 'clear' | 'overcast' | 'lightRain' | 'heavyRain' | 'thunderstorm' | 'fog' | 'lightSnow' | 'heavySnow' | 'blizzard';

interface WParams { overcast: number; rain: number; snow: number; wetTarget: number; coverTarget: number; fog: number; wind: number; grip: number; lightning: boolean }

export const WEATHER: Record<WeatherKind, WParams & { label: string }> = {
  clear:        { label: 'Clear',         overcast: 0.08, rain: 0,    snow: 0,   wetTarget: 0.34, coverTarget: 0,   fog: 0.0026, wind: 0.16, grip: 1.0,  lightning: false },
  overcast:     { label: 'Overcast',      overcast: 0.72, rain: 0,    snow: 0,   wetTarget: 0.44, coverTarget: 0,   fog: 0.0046, wind: 0.3,  grip: 0.98, lightning: false },
  lightRain:    { label: 'Light rain',    overcast: 0.80, rain: 0.35, snow: 0,   wetTarget: 0.82, coverTarget: 0,   fog: 0.0058, wind: 0.3,  grip: 0.85, lightning: false },
  heavyRain:    { label: 'Heavy rain',    overcast: 0.95, rain: 1.0,  snow: 0,   wetTarget: 1,    coverTarget: 0,   fog: 0.0095, wind: 0.6,  grip: 0.75, lightning: false },
  thunderstorm: { label: 'Thunderstorm',  overcast: 1.0,  rain: 1.0,  snow: 0,   wetTarget: 1,    coverTarget: 0,   fog: 0.011,  wind: 1.0,  grip: 0.7,  lightning: true },
  fog:          { label: 'Fog',           overcast: 0.6,  rain: 0,    snow: 0,   wetTarget: 0.48, coverTarget: 0,   fog: 0.030,  wind: 0.05, grip: 0.95, lightning: false },
  lightSnow:    { label: 'Light snow',    overcast: 0.8,  rain: 0,    snow: 0.35,wetTarget: 0.25, coverTarget: 0.55,fog: 0.008,  wind: 0.2,  grip: 0.8,  lightning: false },
  heavySnow:    { label: 'Heavy snow',    overcast: 0.95, rain: 0,    snow: 0.8, wetTarget: 0.25, coverTarget: 0.9, fog: 0.016,  wind: 0.5,  grip: 0.65, lightning: false },
  blizzard:     { label: 'Blizzard',      overcast: 1.0,  rain: 0,    snow: 1.0, wetTarget: 0.25, coverTarget: 1.0, fog: 0.04,   wind: 1.0,  grip: 0.55, lightning: false },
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
  private rain: THREE.LineSegments;
  private snow: THREE.Sprite;
  private maxSnow = 0;
  private lightningT = 0; private nextBolt = 8;
  onThunder: (delay: number, strength: number) => void = () => {};
  onFlash: (v: number) => void = () => {};
  windDir = new THREE.Vector3(1, 0, 0.4).normalize();
  /** 0..1 camera indoors: hides rain and snow. */
  indoor = 0;
  private time = 0;

  // TSL uniforms for rain streaks & instanced snowflake billboards
  private uCam = uniform(new THREE.Vector3());
  private uTime = uniform(0);
  private uRainVel = uniform(new THREE.Vector3(0, -16, 0));
  private uRainOp = uniform(0);
  private uRainCol = uniform(new THREE.Color(0.72, 0.76, 0.84));
  private uSnowVel = uniform(new THREE.Vector3(0, -1.4, 0));
  private uSnowOp = uniform(0);

  constructor(scene: THREE.Scene, private env: Environment, quality: number) {
    const nRain = [2500, 5000, 9000, 14000][quality];
    const nSnow = [1200, 2400, 4500, 7000][quality];
    this.maxSnow = nSnow;

    // ---- 1. Pure TSL Rain Streaks (LineBasicNodeMaterial) ----
    const off = new Float32Array(nRain * 2 * 3);
    const end = new Float32Array(nRain * 2);
    for (let i = 0; i < nRain; i++) {
      const x = Math.random(), y = Math.random(), z = Math.random();
      for (let k = 0; k < 2; k++) {
        off.set([x, y, z], (i * 2 + k) * 3);
        end[i * 2 + k] = k;
      }
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(off, 3));
    rg.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));

    const rBox = vec3(36, 22, 36);
    const aEnd = attribute('aEnd', 'float');
    const rWrap = fract(positionLocal.add(this.uRainVel.mul(this.uTime).div(rBox)).sub(this.uCam.div(rBox)))
      .mul(rBox).sub(rBox.mul(0.5)).add(this.uCam);
    const rPos = rWrap.add(normalize(this.uRainVel).mul(aEnd).mul(-0.58));
    const rViewZ = (cameraViewMatrix.mul(vec4(rPos, 1.0)) as any).z.negate();
    const rFade = varying(
      float(1.0).sub(aEnd.mul(0.78))
        .mul(smoothstep(18.0, 2.0, rViewZ))
        .mul(smoothstep(0.3, 1.4, rViewZ))
    );

    const rainMat = new THREE.LineBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    rainMat.positionNode = rPos;
    rainMat.colorNode = this.uRainCol;
    rainMat.opacityNode = this.uRainOp.mul(rFade).mul(0.58);

    this.rain = new THREE.LineSegments(rg, rainMat);
    this.rain.frustumCulled = false;
    this.rain.renderOrder = 10;
    this.rain.layers.set(LAYER_FX);
    scene.add(this.rain);

    // ---- 2. Pure TSL Instanced Snowflakes (SpriteNodeMaterial — full perspective size on WebGPU & WebGL 2) ----
    const so = new Float32Array(nSnow * 3);
    const sr = new Float32Array(nSnow);
    for (let i = 0; i < nSnow; i++) {
      so.set([Math.random(), Math.random(), Math.random()], i * 3);
      sr[i] = Math.random();
    }
    const snowOffAttr = new THREE.InstancedBufferAttribute(so, 3);
    const snowRandAttr = new THREE.InstancedBufferAttribute(sr, 1);
    const aOff: any = instancedBufferAttribute(snowOffAttr);
    const aR: any = instancedBufferAttribute(snowRandAttr);

    const sBox = vec3(34, 20, 34);
    const baseDrift = this.uSnowVel.mul(this.uTime).mul(float(0.7).add(aR.mul(0.6)));
    const swayX = sin(this.uTime.mul(0.9).add(aR.mul(30.0))).mul(0.6);
    const swayZ = cos(this.uTime.mul(0.7).add(aR.mul(20.0))).mul(0.6);
    const drift = vec3(baseDrift.x.add(swayX), baseDrift.y, baseDrift.z.add(swayZ));
    const sPos = fract(aOff.add(drift.div(sBox)).sub(this.uCam.div(sBox)))
      .mul(sBox).sub(sBox.mul(0.5)).add(this.uCam);
    const sViewZ = (cameraViewMatrix.mul(vec4(sPos, 1.0)) as any).z.negate();
    const sFade = varying(smoothstep(17.0, 3.0, sViewZ).mul(smoothstep(0.25, 1.1, sViewZ)));

    const dCenter = uv().sub(0.5);
    const radialSoft = clamp(float(1.0).sub(dot(dCenter, dCenter).mul(4.0)), 0.0, 1.0);

    const snowMat = new THREE.SpriteNodeMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    snowMat.positionNode = sPos;
    snowMat.scaleNode = float(0.055).add(aR.mul(0.065));
    snowMat.colorNode = vec3(0.95, 0.97, 1.0);
    snowMat.opacityNode = this.uSnowOp.mul(sFade).mul(radialSoft);

    this.snow = new THREE.Sprite(snowMat);
    this.snow.count = nSnow;
    this.snow.frustumCulled = false;
    this.snow.renderOrder = 10;
    this.snow.layers.set(LAYER_FX);
    scene.add(this.snow);
  }

  set(kind: WeatherKind, instant = false, transition = 40) {
    this.kind = kind;
    this.target = { ...WEATHER[kind] };
    this.transition = transition;
    if (instant) {
      this.cur = { ...this.target };
      this.wet = this.target.wetTarget;
      this.cover = this.target.coverTarget;
    }
    this.nextChange = 240 + Math.random() * 240;
  }

  get grip() { return this.cur.grip * (1 - this.wet * 0.08) * (1 - this.cover * 0.1); }
  get label() { return WEATHER[this.kind].label; }

  update(dt: number, cam: THREE.Camera, _viewportH: number) {
    this.time += dt;
    if (this.auto) {
      this.nextChange -= dt;
      if (this.nextChange <= 0) {
        const opts = NEXT[this.kind];
        let r = Math.random(), k: WeatherKind = opts[0][0];
        for (const [w, p] of opts) { if (r < p) { k = w; break; } r -= p; }
        this.set(k, false, 180);
      }
    }
    const a = Math.min(1, (dt / Math.max(0.5, this.transition)) * 3);
    const c = this.cur, t = this.target;
    for (const key of ['overcast', 'rain', 'snow', 'fog', 'wind', 'grip', 'wetTarget', 'coverTarget'] as const) {
      const d = (t as any)[key] - (c as any)[key];
      const k = key === 'overcast' ? (d > 0 ? 2.5 : 0.6) : (key === 'rain' || key === 'snow') ? (d > 0 ? 0.6 : 1.6) : 1;
      (c as any)[key] += d * Math.min(1, a * k);
    }
    c.lightning = t.lightning;

    const wetRate = c.rain > 0.05 ? 0.05 + c.rain * 0.1 : -0.012;
    this.wet = THREE.MathUtils.clamp(this.wet + wetRate * dt, 0, Math.max(c.wetTarget, c.rain > 0.05 ? 1 : 0));
    if (c.rain < 0.05) this.wet = Math.max(c.wetTarget * 0.6, this.wet);
    const coverRate = c.snow > 0.05 ? 0.02 + c.snow * 0.05 : -0.01;
    this.cover = THREE.MathUtils.clamp(this.cover + coverRate * dt, 0, c.snow > 0.05 ? c.coverTarget : 1);

    weatherUniforms.uWet.value = this.wet;
    weatherUniforms.uSnow.value = this.cover;
    weatherUniforms.uRain.value = this.cur.rain;
    weatherUniforms.uSea.value += (Math.max(0, (this.cur.wind ?? 0) - 0.35) / 0.65 - weatherUniforms.uSea.value) * 0.01;

    const env = this.env;
    env.overcast = c.overcast;
    env.precip = Math.max(c.rain, c.snow);
    env.fogDensity = c.fog;

    const p = cam.position;
    const wind = this.windDir.clone().multiplyScalar(c.wind * 7);
    this.uCam.value.copy(p);
    this.uTime.value = this.time;

    // Rain update
    this.uRainVel.value.set(wind.x, -16, wind.z);
    this.uRainOp.value = Math.min(1, c.rain * 1.3) * (1 - env.night * 0.35) * (1 - this.indoor);
    this.uRainCol.value.setRGB(0.72, 0.76, 0.84).multiplyScalar(1 - env.night * 0.52);
    this.rain.visible = c.rain > 0.02 && this.indoor < 0.98;
    const rainCount = (this.rain.geometry.getAttribute('position') as THREE.BufferAttribute).count;
    this.rain.geometry.setDrawRange(0, Math.floor((rainCount * Math.min(1, 0.15 + c.rain * 0.85)) / 2) * 2);

    // Snow update
    this.uSnowVel.value.set(wind.x * 1.6, -1.2 - c.snow * 0.8, wind.z * 1.6);
    this.uSnowOp.value = Math.min(1, c.snow * 1.6) * (1 - env.night * 0.3) * (1 - this.indoor);
    this.snow.count = Math.max(1, Math.floor(this.maxSnow * Math.min(1, 0.2 + c.snow * 0.8)));
    this.snow.visible = c.snow > 0.02 && this.indoor < 0.98;

    // Lightning
    env.lightning = Math.max(0, env.lightning - dt * 5);
    if (c.lightning && c.rain > 0.5) {
      this.nextBolt -= dt;
      if (this.nextBolt <= 0) {
        this.nextBolt = 6 + Math.random() * 14;
        const strength = 0.6 + Math.random() * 0.4;
        env.lightning = strength;
        this.lightningT = 0.25;
        this.onFlash(strength);
        this.onThunder(0.4 + Math.random() * 2.5, strength);
      }
    }
    if (this.lightningT > 0) {
      this.lightningT -= dt;
      if (this.lightningT < 0.12 && this.lightningT > 0.08) env.lightning = 0.8;
    }
  }
}
