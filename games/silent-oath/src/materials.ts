import * as THREE from 'three/webgpu';
import {
  uniform,
  Fn,
  vec2,
  vec3,
  vec4,
  float,
  floor,
  fract,
  sin,
  dot,
  mix,
  clamp,
  smoothstep,
  length,
  max,
  pow,
  normalize,
  positionWorld,
  normalWorld,
  normalView,
  positionViewDirection,
  cameraViewMatrix,
  screenUV,
  materialColor,
  materialRoughness,
  materialNormal,
  materialEmissive,
  If,
} from 'three/tsl';
import { reflUniforms } from './atmosphere';
import { getPreloadedKTX2 } from './assetLoader';

// Phase 2 Shared TSL World Materials:
//  - Reactive weather uniforms driving wetness darkening, mirror puddles, animated rain ripples,
//    wet-street planar Fresnel reflections, and upward-facing snow accumulation on WebGPU & WebGL 2.
//  - Baked Architectural GI / vertical street-canyon AO & masonry weathering shader layer.
//  - KTX2 GPU-compressed texture support with automatic seamless WebP fallback.

export const weatherUniforms = {
  uWet: uniform(0),      // 0..1 wetness
  uSnow: uniform(0),     // 0..1 snow cover
  uTime: uniform(0),
  uRain: uniform(0),     // 0..1 rainfall (ripples in puddles)
  uSea: uniform(0),      // 0..1 sea state (storm swell, whitecaps)
};

const BASE = import.meta.env.BASE_URL;
export const loadingManager = new THREE.LoadingManager();
const texLoader = new THREE.TextureLoader(loadingManager);
let maxAniso = 4;
export function setMaxAniso(a: number) { maxAniso = a; }
let texCap = 4096;
export function setTexCap(px: number) { texCap = px; }

const texCache = new Map<string, THREE.Texture>();
export function tex(name: string, srgb = false): THREE.Texture {
  const key = name + srgb;
  let t = texCache.get(key);
  if (!t) {
    const preKtx = getPreloadedKTX2(name);
    if (preKtx) {
      t = preKtx;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = maxAniso;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    } else {
      t = texLoader.load(`${BASE}tex/${name}.webp`, (tt) => {
        // phones: cap textures at 512 px (a 1024 RGBA texture with mips is ~5.6 MB of GPU memory)
        const img = tt.image as HTMLImageElement;
        if (texCap < 4096 && img && img.width > texCap) {
          const c = document.createElement('canvas');
          c.width = c.height = texCap;
          c.getContext('2d')!.drawImage(img, 0, 0, texCap, texCap);
          (tt as any).image = c;
          tt.needsUpdate = true;
        }
      });
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = maxAniso;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    }
    texCache.set(key, t);
  }
  return t;
}

// Reusable pure-TSL procedural value noise & 3-octave FBM for puddles, snow & masonry weathering
const tslHash2 = Fn(([p]: [any]) => {
  return fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453));
});

const tslValNoise = Fn(([p]: [any]) => {
  const i = floor(p);
  const f0: any = fract(p);
  const f: any = f0.mul(f0).mul(vec2(3.0).sub(f0.mul(2.0)));
  const a = mix(tslHash2(i), tslHash2(i.add(vec2(1.0, 0.0))), f.x);
  const b = mix(tslHash2(i.add(vec2(0.0, 1.0))), tslHash2(i.add(vec2(1.0, 1.0))), f.x);
  return mix(a, b, f.y);
});

export const tslFbm = Fn(([p]: [any]) => {
  return tslValNoise(p).mul(0.55)
    .add(tslValNoise(p.mul(2.3)).mul(0.30))
    .add(tslValNoise(p.mul(5.1)).mul(0.15));
});

// Animated two-layer raindrop ripple normal perturbation on wet asphalt & cobblestones
const computeRainRipples = Fn(([wpXZ, soPud]: [any, any]) => {
  const acc = vec2(0.0, 0.0).toVar();
  const uRain = weatherUniforms.uRain;
  const uTime = weatherUniforms.uTime;
  const uWet = weatherUniforms.uWet;

  If(uRain.greaterThan(0.01), () => {
    for (let k = 0; k < 2; k++) {
      const scale = k === 0 ? 2.1 : 3.3;
      const cp = wpXZ.mul(scale).add(k * 17.0);
      const ci = floor(cp);
      const cf = fract(cp).sub(0.5);
      const ph = fract(uTime.mul(0.9).add(tslHash2(ci)));
      const off = vec2(tslHash2(ci.add(3.1)), tslHash2(ci.add(7.7))).sub(0.5);
      const d = cf.sub(off.mul(0.5));
      const r = length(d);
      const rad = ph.mul(0.55);
      const ring = sin(r.sub(rad).mul(60.0))
        .mul(smoothstep(0.0, 0.12, rad.sub(r).add(0.12)))
        .mul(smoothstep(rad, rad.sub(0.05), r))
        .mul(float(1.0).sub(ph));
      acc.addAssign(d.div(max(r, 0.001)).mul(ring));
    }
  });

  return acc.mul(uRain).mul(float(0.25).add(soPud.mul(0.75))).mul(uWet);
});

export interface WeatherPatchOpts {
  snow?: boolean;
  wet?: boolean;
  puddles?: boolean;
  /** Apply baked vertical street-canyon GI / ground-contact AO & patina weathering on building masonry. */
  archGI?: boolean;
}

/** Patch a MeshStandardNodeMaterial / MeshPhysicalNodeMaterial with TSL weather, puddles, ripples,
 *  wet planar reflections, snow accumulation, and optional baked architectural GI shading. */
export function patchWeather<T extends THREE.MeshStandardNodeMaterial>(m: T, opts: WeatherPatchOpts = {}): T {
  const snow = opts.snow !== false;
  const wet = opts.wet !== false;
  const puddles = !!opts.puddles;
  const archGI = !!opts.archGI;

  const uWet = weatherUniforms.uWet;
  const uSnow = weatherUniforms.uSnow;
  const soUp = clamp(normalWorld.y, 0.0, 1.0);

  const soPud = wet && puddles
    ? smoothstep(0.46, 0.66, tslFbm(positionWorld.xz.mul(0.14)))
      .mul(smoothstep(0.85, 1.0, soUp))
      .mul(clamp(uWet.mul(1.35), 0.0, 1.0))
    : float(0.0);

  // Subtle coastal damp sheen & specular micro-variation along cobble crowns and road wheel tracks
  const microDamp = wet && puddles
    ? smoothstep(0.35, 0.72, tslFbm(positionWorld.xz.mul(0.55).add(vec2(7.2, 3.1))))
      .mul(smoothstep(0.85, 1.0, soUp))
      .mul(uWet)
    : float(0.0);

  const soWetAmt = wet ? uWet.mul(float(0.32).add(soUp.mul(0.68))) : float(0.0);

  const soSnow = snow
    ? uSnow
      .mul(smoothstep(0.45, 0.85, soUp))
      .mul(smoothstep(0.25, 0.65, tslFbm(positionWorld.xz.mul(0.6)).add(uSnow.mul(0.6))))
    : float(0.0);

  // ---- Color Node (preserve base color * map * vertexColor via materialColor) ----
  let colRGB: any = materialColor.rgb;

  if (archGI) {
    // Rich weathered 1954 Mediterranean masonry & stucco shading:
    //  - Grounded sidewalk contact AO + soot darkening near street level
    //  - Multi-scale stucco patina & subtle vertical rain-drip streaks under sills & cornices
    //  - Subtle mortar/course horizontal banding so plaster buildings never read as flat untextured boxes
    const grimeBig = tslFbm(positionWorld.xz.mul(0.18).add(vec2(positionWorld.y.mul(0.16), 3.7)));
    const grimeFine = tslValNoise(positionWorld.xz.mul(1.6).add(vec2(positionWorld.y.mul(1.3), 11.4)));
    const drips = smoothstep(0.42, 0.82, tslValNoise(vec2(positionWorld.x.add(positionWorld.z).mul(1.35), positionWorld.y.mul(0.14))));
    const baseContact = mix(0.58, 1.0, smoothstep(0.0, 2.2, positionWorld.y));
    const upperSkyLift = mix(0.92, 1.08, smoothstep(5.5, 17.5, positionWorld.y));
    const floorBand = mix(0.91, 1.02, smoothstep(0.0, 0.35, fract(positionWorld.y.mul(0.294))));
    const patina = mix(0.82, 1.08, grimeBig.mul(0.7).add(grimeFine.mul(0.3)));
    const wetStreaks = mix(1.0, 0.78, float(0.35).add(uWet.mul(0.65)).mul(drips));
    colRGB = colRGB.mul(baseContact).mul(upperSkyLift).mul(floorBand).mul(patina).mul(wetStreaks);
  }

  if (wet) {
    // Dampened rich charcoal/slate wet stone & asphalt (high contrast with golden specular reflections!)
    colRGB = colRGB.mul(mix(1.0, 0.46, soWetAmt)).mul(float(1.0).sub(soPud.mul(0.28)));
  }

  if (snow) {
    colRGB = mix(colRGB, vec3(0.92, 0.94, 0.98), soSnow);
  }

  m.colorNode = colRGB;

  // ---- Roughness Node ----
  let rough: any = materialRoughness;
  if (wet) {
    // Crisp roughness contrast between glossy wet cobble tops/tracks & matte mortar crevices
    rough = mix(rough, 0.14, soWetAmt.mul(0.78).add(microDamp.mul(0.22)));
    if (puddles) {
      rough = mix(rough, 0.025, soPud);
    }
  }
  if (snow) {
    rough = mix(rough, 0.75, soSnow);
  }
  m.roughnessNode = clamp(rough, 0.02, 0.98);

  // ---- Puddle Normals, Rain Ripples & Wet-Street Planar Fresnel Reflections ----
  if (wet && puddles) {
    const ripN = computeRainRipples(positionWorld.xz, soPud);
    const baseN = normalize(mix(materialNormal, normalize(normalView), soPud.mul(0.92)));
    const ripView = cameraViewMatrix.mul(vec4(ripN.x, 0.0, ripN.y, 0.0)).xyz;
    const finalN = normalize(baseN.add(ripView.mul(0.65)));
    m.normalNode = finalN;

    // Sample mirrored planar reflection buffer with ripple & normal distortion + grazing Fresnel sheen
    const reflUV = vec2(
      float(1.0).sub(screenUV.x).sub(finalN.x.mul(0.022)).sub(ripN.x.mul(0.028)),
      screenUV.y.add(finalN.z.mul(0.022)).add(ripN.y.mul(0.028))
    );
    const ndotv = clamp(dot(finalN, normalize(positionViewDirection)), 0.0, 1.0);
    const fres = float(0.12).add(float(0.88).mul(pow(float(1.0).sub(ndotv), 3.6)));
    const reflMask = mix(0.28, 0.98, max(soPud, microDamp.mul(0.55)));
    const reflAmt = clamp(
      reflUniforms.uReflOn.mul(clamp(uWet.mul(1.35), 0.0, 1.0)).mul(reflMask).mul(fres).mul(float(1.0).sub(soSnow)),
      0.0,
      0.92
    );
    const reflCol = reflUniforms.tReflNode.sample(clamp(reflUV, vec2(0.002), vec2(0.998))).rgb;
    m.emissiveNode = materialEmissive.add(reflCol.mul(reflAmt));
  }

  return m;
}

export interface PBROpts {
  repeat?: number;
  color?: number;
  rough?: number;
  metal?: number;
  vertexColors?: boolean;
  snow?: boolean;
  puddles?: boolean;
  normalScale?: number;
  ao?: boolean;
  archGI?: boolean;
  wet?: boolean;
}

/** Build a TSL PBR material from a Poly Haven / KTX2 set (diff, nor, arm). */
export function pbr(set: string, o: PBROpts = {}): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({
    map: tex(`${set}_diff`, true),
    normalMap: tex(`${set}_nor`),
    roughnessMap: tex(`${set}_arm`),
    metalnessMap: o.metal ? tex(`${set}_arm`) : null,
    aoMap: o.ao ? tex(`${set}_arm`) : null,
    color: o.color ?? 0xffffff,
    roughness: o.rough ?? 1,
    metalness: o.metal ?? 0,
    vertexColors: !!o.vertexColors,
  });
  const ns = o.normalScale ?? 1;
  m.normalScale.set(ns, ns);
  return patchWeather(m, { snow: o.snow, wet: o.wet, puddles: o.puddles, archGI: o.archGI });
}

export function plain(
  color: number,
  rough = 0.8,
  metal = 0,
  extra: Partial<THREE.MeshStandardMaterialParameters> = {},
  weather = true,
  archGI = false
): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ color, roughness: rough, metalness: metal, ...extra });
  if (weather) patchWeather(m, { archGI });
  return m;
}

/** Canvas texture helper for signs, labels and decals. */
export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  return t;
}
