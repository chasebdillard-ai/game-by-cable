import * as THREE from 'three';

// Shared uniforms the weather system drives. Every world material is patched to read them,
// so rain darkens and glosses surfaces and snow settles on upward-facing faces.
export const weatherUniforms = {
  uWet: { value: 0 },      // 0..1 wetness
  uSnow: { value: 0 },     // 0..1 snow cover
  uTime: { value: 0 },
};

const BASE = import.meta.env.BASE_URL;
export const loadingManager = new THREE.LoadingManager();
const texLoader = new THREE.TextureLoader(loadingManager);
let maxAniso = 4;
export function setMaxAniso(a: number) { maxAniso = a; }

const texCache = new Map<string, THREE.Texture>();
export function tex(name: string, srgb = false): THREE.Texture {
  const key = name + srgb;
  let t = texCache.get(key);
  if (!t) {
    t = texLoader.load(`${BASE}tex/${name}.webp`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = maxAniso;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    texCache.set(key, t);
  }
  return t;
}

/** Patch a standard material for wetness and snow. Keeps one program per material kind. */
export function patchWeather(m: THREE.MeshStandardMaterial, opts: { snow?: boolean; wet?: boolean; puddles?: boolean } = {}) {
  const snow = opts.snow !== false, wet = opts.wet !== false, puddles = !!opts.puddles;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWet = weatherUniforms.uWet;
    sh.uniforms.uSnow = weatherUniforms.uSnow;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWN;\nvarying vec3 vWP;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWN = normalize(mat3(modelMatrix) * objectNormal);\nvec4 wpp = modelMatrix * vec4(transformed,1.0);\n#ifdef USE_INSTANCING\nwpp = modelMatrix * instanceMatrix * vec4(transformed,1.0);\nvWN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);\n#endif\nvWP = wpp.xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uWet; uniform float uSnow; varying vec3 vWN; varying vec3 vWP;
float hsh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hsh(i),hsh(i+vec2(1,0)),f.x),mix(hsh(i+vec2(0,1)),hsh(i+vec2(1,1)),f.x),f.y);}
float soFbm(vec2 p){return vn(p)*0.55+vn(p*2.3)*0.3+vn(p*5.1)*0.15;}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
float soUp = clamp(vWN.y, 0.0, 1.0);
float soPud = 0.0;
${wet ? `
${puddles ? 'soPud = smoothstep(0.58, 0.70, soFbm(vWP.xz*0.18)) * smoothstep(0.85,1.0,soUp) * uWet;' : ''}
float soWetAmt = uWet * (0.35 + 0.65*soUp);
diffuseColor.rgb *= mix(1.0, 0.55, soWetAmt) * (1.0 - soPud*0.25);
roughnessFactor = mix(roughnessFactor, 0.12, soWetAmt*0.85);
roughnessFactor = mix(roughnessFactor, 0.02, soPud);
` : ''}
${snow ? `
float soS = uSnow * smoothstep(0.45, 0.85, soUp) * smoothstep(0.25, 0.65, soFbm(vWP.xz*0.6) + uSnow*0.6);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92,0.94,0.98), soS);
roughnessFactor = mix(roughnessFactor, 0.75, soS);
` : ''}`);
    if (wet && puddles) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, normalize(vNormal), soPud));');
    }
  };
  m.customProgramCacheKey = () => `so-${snow}-${wet}-${puddles}`;
  return m;
}

export interface PBROpts { repeat?: number; color?: number; rough?: number; metal?: number; vertexColors?: boolean; snow?: boolean; puddles?: boolean; normalScale?: number; ao?: boolean }

/** Build a PBR material from a Poly Haven set (diff, nor_gl, arm). UVs are expected in world metres / repeat. */
export function pbr(set: string, o: PBROpts = {}): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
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
  patchWeather(m, { snow: o.snow, puddles: o.puddles });
  return m;
}

export function plain(color: number, rough = 0.8, metal = 0, extra: Partial<THREE.MeshStandardMaterialParameters> = {}, weather = true) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
  if (weather) patchWeather(m);
  return m;
}

/** Canvas texture helper for signs, labels and decals. */
export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  return t;
}
