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
  max,
  min,
  step,
  normalize,
  positionLocal,
  modelViewProjection,
} from 'three/tsl';
import { SkyMesh } from 'three/examples/jsm/objects/SkyMesh.js';
import { CSMShadowNode } from 'three/examples/jsm/csm/CSMShadowNode.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import type { CityData } from './city';
import { fogUniforms } from './atmosphere';
import { IS_PHONE } from './render';

// Phase 2 Environment:
//  - Native TSL SkyMesh with volumetric clouds & soft filmic horizon radiance rolloff
//  - TSL procedural overcast sky veil (zero GLSL ShaderMaterial)
//  - 3-Cascade Shadow Maps (CSMShadowNode) on High/Ultra, 2-Cascade on Medium
//  - Clustered Forward+ Dynamic Lighting: 64-96 active warm 1950s streetlamps + landmark neon spill lights!
//  - WebGPU PMREMGenerator sky IBL + height-fog coupling

export const DAY_MINUTES = 48;

export class Environment {
  sun = new THREE.DirectionalLight(0xffffff, 3);
  hemi = new THREE.HemisphereLight(0xbfd4ff, 0x4a4238, 0.6);
  sky = new SkyMesh();
  csm: CSMShadowNode | null = null;
  timeOfDay = 9.5;
  timeScale = 24 / (DAY_MINUTES * 60); // hours per real second
  paused = false;
  night = 0; // 0 day .. 1 night
  dusk = 0;
  sunDir = new THREE.Vector3();
  fogColor = new THREE.Color();
  sunScreenU = 0.5;
  sunScreenV = 0.25;
  sunShaftAmt = 0;
  sunShaftColor = new THREE.Color(1.0, 0.78, 0.44);
  private pmrem: THREE.PMREMGenerator;
  private envRT: THREE.RenderTarget | null = null;
  private skyScene = new THREE.Scene();
  private lastEnvT = -99;
  private lastEnvWeather = -1;
  private lampLights: THREE.PointLight[] = [];
  private neonLights: { light: THREE.PointLight; baseIntensity: number }[] = [];
  private lampPool: THREE.InstancedMesh | null = null;
  private glow: THREE.InstancedMesh | null = null;
  shadowSize: number;
  shadowR = 40;
  /** 0..1 camera indoors (set by Game from the interiors). */
  indoor = 0;
  /** Set by Game when the city probe owns scene.environment. */
  probeOwnsEnv = false;
  veilMat: THREE.MeshBasicNodeMaterial;
  veil: THREE.Mesh;
  useEnvMap: boolean;
  activeLights = 0;

  // TSL veil uniforms
  private uVeilColor = uniform(new THREE.Color(0x8a9098));
  private uVeilHorizon = uniform(new THREE.Color(0x9aa2aa));
  private uVeilAmt = uniform(0);

  // Weather couplings
  overcast = 0;
  fogDensity = 0.0025;
  lightning = 0;
  /** 0..1 rain or snow falling now (from Weather). */
  precip = 0;
  /** Cloud cover actually used for lighting (overcast, precipitation and fog combined). */
  effOvercast = 0;
  // Photorealistic pure-sky HDRI environment maps & cloud dome (Poly Haven CC0)
  private hdriDay: THREE.Texture | null = null;
  private hdriGolden: THREE.Texture | null = null;
  private hdriSunset: THREE.Texture | null = null;
  private hdriEnvs: Partial<Record<'day' | 'golden' | 'sunset', THREE.RenderTarget>> = {};
  private activeHdriKey: 'day' | 'golden' | 'sunset' | null = null;
  private hdriDome: THREE.Mesh | null = null;
  private hdriMat: THREE.MeshBasicMaterial | null = null;

  constructor(
    private scene: THREE.Scene,
    private renderer: THREE.WebGPURenderer,
    private city: CityData,
    private quality: number,
    private clustered = false
  ) {
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.sky.scale.setScalar(4500);
    this.sky.rayleigh.value = 1.6;
    this.sky.mieCoefficient.value = 0.012;
    this.sky.mieDirectionalG.value = 0.85;
    this.sky.cloudCoverage.value = 0.35;
    this.sky.cloudDensity.value = 0.55;
    this.sky.cloudElevation.value = 0.5;

    // Soft-compress analytic sky radiance in TSL so dusk/sunset stays warm & rich without blinding bloom whiteout,
    // with a deep coastal twilight-indigo floor so night skies never drop to flat pure black.
    const rawSkyNode = this.sky.skyNode;
    (this.sky.material as any).colorNode = Fn(() => {
      const c = rawSkyNode.rgb;
      const comp = c.div(vec3(1.0).add(max(c, vec3(0.0)).mul(0.42)));
      const nightBase = vec3(0.012, 0.022, 0.045);
      return vec4(min(comp.add(nightBase), vec3(1.38)), 1.0);
    })();
    scene.add(this.sky);

    // Pure TSL procedural overcast cloud veil dome (replaces legacy GLSL ShaderMaterial)
    const h2 = Fn(([p]: [any]) => fract(sin(dot(p, vec2(12.9898, 78.233))).mul(43758.5453)));
    const vn = Fn(([p]: [any]) => {
      const i = floor(p);
      const f0: any = fract(p);
      const f: any = f0.mul(f0).mul(vec2(3.0).sub(f0.mul(2.0)));
      return mix(
        mix(h2(i), h2(i.add(vec2(1.0, 0.0))), f.x),
        mix(h2(i.add(vec2(0.0, 1.0))), h2(i.add(vec2(1.0, 1.0))), f.x),
        f.y
      );
    });
    const uVeilColor = this.uVeilColor;
    const uVeilHorizon = this.uVeilHorizon;
    const uVeilAmt = this.uVeilAmt;

    this.veilMat = new THREE.MeshBasicNodeMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    this.veilMat.vertexNode = Fn(() => {
      const p: any = (modelViewProjection as any).toVar();
      p.z.assign(p.w);
      return p;
    })();
    const veilOut = Fn(() => {
      const dir = normalize(positionLocal);
      const y = clamp(dir.y, 0.0, 1.0);
      const uvSky = dir.xz.div(max(0.08, dir.y)).mul(1.5);
      const c = vn(uvSky).mul(0.5).add(vn(uvSky.mul(2.7)).mul(0.3)).add(vn(uvSky.mul(6.1)).mul(0.2));
      const col = mix(uVeilHorizon, uVeilColor, smoothstep(0.0, 0.5, y)).mul(float(0.86).add(c.mul(0.22)));
      const aSky = uVeilAmt.mul(mix(1.0, float(0.92).add(c.mul(0.08)), step(0.001, y)));
      const alpha = clamp(mix(uVeilAmt, aSky, step(0.0, dir.y)), 0.0, 1.0);
      return vec4(col, alpha);
    })();
    this.veilMat.colorNode = veilOut.rgb;
    this.veilMat.opacityNode = veilOut.a;

    const veil = new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 16), this.veilMat);
    veil.renderOrder = -1;
    veil.frustumCulled = false;
    this.veil = veil;
    scene.add(veil);

    // Sun Shadows: 3-Cascade CSMShadowNode on High/Ultra, 2-Cascade on Medium (single crisp frustum on phones)
    this.shadowSize = [0, 1024, 2048, 2048][quality];
    this.useEnvMap = true;
    this.sun.castShadow = quality >= 1;
    if (this.sun.castShadow) {
      this.sun.shadow.mapSize.set(this.shadowSize, this.shadowSize);
      const s = (this.shadowR = [30, 42, 58, 75][quality]);
      const c = this.sun.shadow.camera;
      c.left = -s; c.right = s; c.top = s; c.bottom = -s; c.near = 1; c.far = 420;
      this.sun.shadow.bias = -0.00035;
      this.sun.shadow.normalBias = quality >= 2 ? 0.035 : 0.05;
      this.sun.shadow.radius = 2;

      if (!IS_PHONE && quality >= 1) {
        const cascades = quality >= 2 ? 3 : 2;
        const csm = new CSMShadowNode(this.sun, {
          cascades,
          maxFar: quality >= 3 ? 210 : quality === 2 ? 165 : 115,
          mode: 'practical',
          lightMargin: 120,
        });
        csm.fade = true;
        this.sun.shadow.shadowNode = csm;
        this.csm = csm;
      }
    }
    scene.add(this.sun, this.sun.target, this.hemi);

    // Clustered Forward+ Street Lighting: scale from 4 lights (Low) up to 64-96 real lights (High/Ultra)!
    const nLights = clustered
      ? [4, 28, 64, 92][quality]
      : [2, 4, 8, 12][quality];
    for (let i = 0; i < nLights; i++) {
      const l = new THREE.PointLight(0xffbe72, 0, 24, 1.65);
      l.castShadow = false;
      scene.add(l);
      this.lampLights.push(l);
    }

    // Hero Landmark Neon & Marquee Accent Spill Lights when Clustered Forward+ is active
    if (clustered && quality >= 2) {
      const accentSpecs: { match: string; color: number; intensity: number; dist: number; y: number }[] = [
        { match: 'cinema', color: 0xffd27a, intensity: 34, dist: 24, y: 4.1 },    // Bijou Theatre marquee
        { match: 'club', color: 0xff3b52, intensity: 28, dist: 20, y: 3.4 },      // Club Corallo crimson neon
        { match: 'diner', color: 0x3ef0d8, intensity: 26, dist: 20, y: 3.6 },     // Lucky Star turquoise neon
        { match: 'driveIn', color: 0xff6840, intensity: 24, dist: 20, y: 3.6 },   // Starlite Burgers coral glow
        { match: 'bakery', color: 0xffc670, intensity: 20, dist: 18, y: 3.0 },    // Forno Valli warm oven window
        { match: 'gasShop', color: 0xfff0d4, intensity: 36, dist: 26, y: 4.3 },   // Halo Gasoline canopy flood
        { match: 'precinct', color: 0x5c8cff, intensity: 22, dist: 18, y: 3.2 },  // 12th Precinct blue globe
      ];
      for (const inter of city.interiors) {
        const spec = accentSpecs.find((a) => a.match === inter.kind);
        if (!spec) continue;
        const out = new THREE.Vector3(0, spec.y, -2.4).applyAxisAngle(new THREE.Vector3(0, 1, 0), inter.rotY).add(inter.origin);
        const l = new THREE.PointLight(spec.color, 0, spec.dist, 1.55);
        l.position.copy(out);
        l.castShadow = false;
        scene.add(l);
        this.neonLights.push({ light: l, baseIntensity: spec.intensity });
      }
    }
    this.activeLights = this.lampLights.length + this.neonLights.length;

    // Ground warm light pools + additive lamp glow sprites
    const poolTex = radial(128, 'rgba(255,196,120,0.9)', 'rgba(255,170,90,0)');
    const poolMat = new THREE.MeshBasicNodeMaterial({
      map: poolTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0,
      polygonOffset: true,
      polygonOffsetFactor: -4,
    });
    const poolGeo = new THREE.PlaneGeometry(6.5, 6.5);
    poolGeo.rotateX(-Math.PI / 2);
    this.lampPool = new THREE.InstancedMesh(poolGeo, poolMat, city.lamps.length);

    const glowTex = radial(64, 'rgba(255,220,160,1)', 'rgba(255,180,100,0)');
    const glowMat = new THREE.MeshBasicNodeMaterial({
      map: glowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0,
      fog: true,
    });
    this.glow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.45, 1.45), glowMat, city.lamps.length);
    city.lamps.forEach((p, i) => {
      this.lampPool!.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, 0.162, p.z));
      this.glow!.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z));
    });
    this.lampPool.renderOrder = 1;
    this.glow.renderOrder = 3;
    this.lampPool.frustumCulled = false;
    this.glow.frustumCulled = false;
    scene.add(this.lampPool, this.glow);

    // Lightweight sky-only scene for WebGPU PMREM environment reflections
    const pmremSky = new THREE.Mesh(new THREE.SphereGeometry(20, 16, 8), this.sky.material);
    const pmremVeil = new THREE.Mesh(new THREE.SphereGeometry(18, 16, 8), this.veilMat);
    this.skyScene.add(pmremSky, pmremVeil);

    // Photorealistic pure-sky HDRI dome (blended with analytic sun/fog) + real cloud IBL reflections
    this.hdriMat = new THREE.MeshBasicNodeMaterial({
      side: THREE.BackSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    }) as any;
    const hdriDome = new THREE.Mesh(new THREE.SphereGeometry(4200, 40, 20), this.hdriMat!);
    hdriDome.renderOrder = -2;
    hdriDome.frustumCulled = false;
    this.hdriDome = hdriDome;
    scene.add(hdriDome);
    this.loadHDRIs();
  }

  private loadHDRIs() {
    const loader = new HDRLoader();
    const base = import.meta.env.BASE_URL;
    const loadOne = async (key: 'day' | 'golden' | 'sunset') => {
      try {
        const tex = await loader.loadAsync(`${base}env/${key}.hdr`);
        tex.mapping = THREE.EquirectangularReflectionMapping;
        if (key === 'day') this.hdriDay = tex;
        else if (key === 'golden') this.hdriGolden = tex;
        else this.hdriSunset = tex;
        const rt = this.pmrem.fromEquirectangular(tex);
        this.hdriEnvs[key] = rt;
        // Trigger immediate environment swap if matching current sun elevation
        this.activeHdriKey = null;
      } catch (err) {
        console.warn(`[Environment] HDRI ${key} unavailable:`, err);
      }
    };
    void loadOne('day');
    void loadOne('golden');
    void loadOne('sunset');
  }

  get clockString() {
    const h = Math.floor(this.timeOfDay);
    const m = Math.floor((this.timeOfDay - h) * 60);
    const ap = h >= 12 ? 'PM' : 'AM';
    const hh = ((h + 11) % 12) + 1;
    return `${hh}:${m.toString().padStart(2, '0')} ${ap}`;
  }

  update(dt: number, camera: THREE.Camera, focus: THREE.Vector3) {
    if (!this.paused) this.timeOfDay = (this.timeOfDay + dt * this.timeScale) % 24;
    const t = this.timeOfDay;
    // Sun path: rises ~6:00, sets ~18:30 (autumn in Porto Vero)
    const dayFrac = (t - 6.2) / 12.3;
    const elev = Math.sin(dayFrac * Math.PI) * 52 * (Math.PI / 180);
    const azim = (dayFrac * 180 - 90) * (Math.PI / 180) + 0.4;
    this.sunDir.set(Math.cos(elev) * Math.sin(azim), Math.sin(elev), -Math.cos(elev) * Math.cos(azim));
    const sunUp = this.sunDir.y;
    this.night = THREE.MathUtils.smoothstep(-sunUp, -0.02, 0.18);
    this.dusk = Math.max(0, 1 - Math.abs(sunUp - 0.03) / 0.16);

    // Update TSL SkyMesh uniforms
    const oc = Math.min(1, Math.max(this.overcast, this.precip * 0.98, THREE.MathUtils.smoothstep(this.fogDensity, 0.008, 0.03) * 0.9));
    this.effOvercast = oc;
    this.sky.sunPosition.value.copy(this.sunDir).multiplyScalar(4000);
    this.sky.rayleigh.value = 1.4 + Math.max(this.overcast, this.precip) * 1.6 - this.night * 0.8;
    this.sky.mieCoefficient.value = (0.005 + this.overcast * 0.02) * (1.5 + this.overcast * 7);
    this.sky.cloudCoverage.value = 0.25 + oc * 0.72;
    this.sky.cloudDensity.value = 0.45 + oc * 0.55;

    // Directional Sun / Moon & Hemisphere Bounce
    const day = 1 - this.night;
    const warm = new THREE.Color(1.0, 0.58, 0.32);
    const white = new THREE.Color(1.0, 0.96, 0.89);
    this.sun.color.copy(white).lerp(warm, this.dusk * 0.95);
    const moonI = 0.34 * this.night;
    this.sun.intensity = 3.6 * Math.max(0.05, sunUp) ** 0.35 * day * (1 - oc * 0.62) + moonI;
    this.sun.color.lerp(new THREE.Color(0.76, 0.82, 0.92), oc * 0.68);
    (this.sun.shadow as any).intensity = 1 - oc * 0.48;
    if (this.night > 0.6) this.sun.color.setRGB(0.50, 0.64, 1.0);

    this.hemi.intensity = (0.28 + 0.65 * day) * (0.72 + oc * 0.25) + this.lightning * 6;
    this.hemi.color.setRGB(0.66 + 0.12 * day, 0.74 + 0.06 * day, 0.96).lerp(new THREE.Color(0.56, 0.63, 0.75), oc);
    this.hemi.groundColor.setRGB(0.24, 0.20, 0.17).multiplyScalar(0.55 + day * 0.55);
    if (this.night > 0.5) {
      this.hemi.color.setRGB(0.18, 0.26, 0.44);
      this.hemi.groundColor.setRGB(0.09, 0.07, 0.06);
      this.hemi.intensity = 0.5 + this.lightning * 6;
    }

    const dir = this.night > 0.5
      ? new THREE.Vector3(-this.sunDir.x, 0.6, -this.sunDir.z).normalize()
      : this.sunDir.clone();
    if (dir.y < 0.14) dir.y = 0.14;
    dir.normalize();

    const ind = this.indoor;
    if (ind > 0.001) {
      // indoors: the cold sky fill gives way to a low warm bounce from lamp-lit plaster and wood
      const base = this.hemi.intensity * (1 - 0.8 * ind);
      this.hemi.color.lerp(_warmSky, ind * 0.85); this.hemi.groundColor.lerp(_warmGround, ind * 0.85);
      this.hemi.intensity = base + ind * (0.32 + 0.12 * this.night);
      if (!this.sun.castShadow) this.sun.intensity *= 1 - 0.85 * ind;
    }

    // Position directional light (CSMShadowNode reads sun.position -> target direction automatically)
    const camFwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    camFwd.y = 0;
    if (camFwd.lengthSq() > 1e-4) camFwd.normalize();
    const centre = focus.clone().addScaledVector(camFwd, this.shadowR * 0.45);
    centre.y = 0;
    if (!this.csm) {
      // Snap orthographic shadow box to texels when CSM isn't active
      const texel = (this.shadowR * 2) / Math.max(1, this.shadowSize);
      const lightRot = new THREE.Matrix4().lookAt(new THREE.Vector3(), dir.clone().negate(), new THREE.Vector3(0, 1, 0));
      const inv = lightRot.clone().invert();
      const ls = centre.clone().applyMatrix4(inv);
      ls.x = Math.round(ls.x / texel) * texel;
      ls.y = Math.round(ls.y / texel) * texel;
      centre.copy(ls.applyMatrix4(lightRot));
    }
    this.sun.position.copy(centre).addScaledVector(dir, 200);
    this.sun.target.position.copy(centre);

    // Height Fog + Directional Mie Sun-Shaft TSL uniforms
    const dayFog = new THREE.Color(0x6d86a2).lerp(new THREE.Color(0xd98f58), this.dusk * 0.78).lerp(new THREE.Color(0x727e8d), oc * 0.85);
    const nightFog = new THREE.Color(0x0a101a).lerp(new THREE.Color(0x141a24), oc);
    this.fogColor.copy(dayFog).lerp(nightFog, this.night);
    fogUniforms.color.value.copy(this.fogColor).lerp(new THREE.Color(1, 1, 1), this.lightning * 0.4);
    fogUniforms.density.value = this.fogDensity * (1 - 0.85 * this.indoor);
    fogUniforms.sunDir.value.copy(this.sunDir).normalize();
    fogUniforms.sunTint.value.setRGB(1.0, 0.80 - this.dusk * 0.22, 0.52 - this.dusk * 0.24);
    fogUniforms.sunStrength.value = Math.max(0, day * (1 - oc * 0.72) * (0.24 + this.dusk * 0.24) * (1 - this.indoor));

    // Project sun direction into screen UV for depth-occluded crepuscular sun-shafts
    const camFwd3 = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const sunDot = camFwd3.dot(this.sunDir);
    if (sunDot > 0.15 && day > 0.12 && this.indoor < 0.8) {
      const sunWorld = camera.position.clone().addScaledVector(this.sunDir, 1000);
      sunWorld.project(camera);
      this.sunScreenU = sunWorld.x * 0.5 + 0.5;
      this.sunScreenV = 0.5 - sunWorld.y * 0.5;
      const facing = THREE.MathUtils.smoothstep(sunDot, 0.18, 0.78);
      const lowSunBoost = 0.45 + 0.55 * THREE.MathUtils.smoothstep(0.55 - sunUp, 0.0, 0.45);
      this.sunShaftAmt = facing * day * (1 - oc * 0.68) * (1 - this.indoor) * 0.30 * lowSunBoost;
      this.sunShaftColor.setRGB(1.0, 0.74 - this.dusk * 0.18, 0.36 - this.dusk * 0.16);
    } else {
      this.sunShaftAmt = 0;
    }

    // Overcast cloud veil uniforms
    const veilAmt = Math.min(0.95, THREE.MathUtils.smoothstep(oc, 0.42, 0.98) * 0.88 + THREE.MathUtils.smoothstep(this.fogDensity, 0.008, 0.03) * 0.45);
    this.uVeilAmt.value = veilAmt;
    const skyLum = (0.22 + 0.78 * day) * (1 - this.night * 0.90);
    this.uVeilColor.value
      .setRGB(0.46, 0.52, 0.60)
      .lerp(new THREE.Color(0.75, 0.52, 0.36), this.dusk * 0.55)
      .multiplyScalar(skyLum)
      .lerp(new THREE.Color(1, 1, 1), this.lightning * 0.5);
    this.uVeilHorizon.value.copy(this.fogColor);
    this.veil.position.copy(camera.position);

    this.renderer.toneMappingExposure = 0.94 + this.night * 0.30 + this.dusk * 0.08 + oc * 0.04;

    // Streetlamps, warm glowing multi-pane windows, shop interiors & neon spill lights:
    // Ignite warm amber windows & street lanterns gently during golden hour & overcast for warm-vs-cool cinema depth!
    const lowSun = THREE.MathUtils.smoothstep(0.46 - sunUp, 0.0, 0.34);
    const lampsOn = THREE.MathUtils.smoothstep(this.night + oc * 0.42 + this.dusk * 0.62 + lowSun * 0.36, 0.22, 0.58);
    const winGlow = Math.max(0.28 + lowSun * 0.55, THREE.MathUtils.smoothstep(this.night + oc * 0.35 + this.dusk * 0.55, 0.12, 0.62));
    this.city.lampGlassMat.emissiveIntensity = lampsOn * 4.4;
    this.city.litWindowMat.emissiveIntensity = winGlow * 2.35;
    this.city.shopGlassMat.emissiveIntensity = Math.max(0.42, lampsOn * 1.55);
    this.city.roseMat.emissiveIntensity = Math.max(0.25, lampsOn * 2.0);
    for (const m of this.city.neonMats) m.emissiveIntensity = lampsOn * 1.95;
    (this.lampPool!.material as THREE.MeshBasicNodeMaterial).opacity = lampsOn * (this.clustered ? 0.16 : 0.24);
    (this.glow!.material as THREE.MeshBasicNodeMaterial).opacity = lampsOn * 0.78;

    // Update Clustered Forward+ streetlamps & neon accents
    if (lampsOn > 0.01) {
      const p = focus;
      const alive = this.city.lampAlive;
      const sorted: [number, number][] = [];
      for (let i = 0; i < this.city.lamps.length; i++) {
        if (alive[i] === false) continue;
        sorted.push([this.city.lamps[i].distanceToSquared(p), i]);
      }
      sorted.sort((a, b) => a[0] - b[0]);
      const intensity = lampsOn * (this.clustered ? 32 : 28);
      this.lampLights.forEach((L, k) => {
        const e = sorted[k];
        if (!e) { L.intensity = 0; return; }
        const lp = this.city.lamps[e[1]];
        L.position.set(lp.x, lp.y - 0.3, lp.z);
        L.intensity = intensity;
      });
      for (const n of this.neonLights) {
        n.light.intensity = n.baseIntensity * (0.15 + lampsOn * 0.85);
      }
    } else {
      for (const L of this.lampLights) L.intensity = 0;
      for (const n of this.neonLights) n.light.intensity = n.baseIntensity * 0.08;
    }

    // Lamp glow sprites face the camera; sheared lamps collapse to zero scale
    if (lampsOn > 0.01) {
      const q = camera.quaternion;
      const m = new THREE.Matrix4();
      const one = new THREE.Vector3(1, 1, 1);
      const zero = new THREE.Vector3(0, 0, 0);
      const alive = this.city.lampAlive;
      let poolDirty = false;
      this.city.lamps.forEach((l, i) => {
        const ok = alive[i] !== false;
        m.compose(l, q, ok ? one : zero);
        this.glow!.setMatrixAt(i, m);
        if (!ok) {
          this.lampPool!.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
          poolDirty = true;
        }
      });
      this.glow!.instanceMatrix.needsUpdate = true;
      if (poolDirty) this.lampPool!.instanceMatrix.needsUpdate = true;
    }

    // Photorealistic pure-sky HDRI dome + PMREM IBL reflections (falls back seamlessly to analytic SkyMesh)
    const desiredKey: 'day' | 'golden' | 'sunset' = this.dusk > 0.42 ? 'sunset' : (t < 9.5 || t > 14.8 ? 'golden' : 'day');
    const chosenMap = desiredKey === 'sunset' ? this.hdriSunset : desiredKey === 'golden' ? this.hdriGolden : this.hdriDay;
    const chosenEnv = this.hdriEnvs[desiredKey] ?? this.hdriEnvs.golden ?? this.hdriEnvs.day;
    if (this.hdriDome && this.hdriMat) {
      this.hdriDome.position.copy(camera.position);
      if (chosenMap) {
        if (this.hdriMat.map !== chosenMap) {
          this.hdriMat.map = chosenMap;
          this.hdriMat.needsUpdate = true;
        }
        const skyVis = Math.max(0, 1 - this.night * 0.96) * (1 - oc * 0.65);
        this.hdriMat.opacity = Math.min(0.88, skyVis * 0.88);
        // Scale raw linear HDR down into crisp LDR blue/golden sky (eliminates bloom whiteout!)
        const shade = Math.max(0.10, (0.42 + this.dusk * 0.08) * (1 - this.night * 0.82) * (1 - oc * 0.30));
        this.hdriMat.color.setRGB(
          shade * (desiredKey === 'sunset' ? 1.0 : 0.92),
          shade * (desiredKey === 'sunset' ? 0.88 : 0.96),
          shade * (desiredKey === 'sunset' ? 0.80 : 1.05),
        );
      } else {
        this.hdriMat.opacity = 0;
      }
    }

    // Refresh WebGPU PMREM sky reflection probe when sky lighting shifts noticeably
    if (this.useEnvMap && !this.probeOwnsEnv) {
      if (chosenEnv) {
        if (this.activeHdriKey !== desiredKey) {
          this.activeHdriKey = desiredKey;
          this.scene.environment = chosenEnv.texture;
        }
      } else {
        const key = Math.round(this.overcast * 10);
        if ((Math.abs(t - this.lastEnvT) > 0.25 && Math.abs(t - this.lastEnvT) < 23.75) || key !== this.lastEnvWeather) {
          this.lastEnvT = t;
          this.lastEnvWeather = key;
          const old = this.envRT;
          this.envRT = this.pmrem.fromScene(this.skyScene, 0, 0.1, 100);
          this.scene.environment = this.envRT.texture;
          old?.dispose();
        }
      }
      this.scene.environmentIntensity = (0.20 + 0.26 * day) * (1 - oc * 0.24) + 0.12 * this.night;
    } else if (this.probeOwnsEnv) {
      this.scene.environmentIntensity = 0.62;
    }
    this.scene.environmentIntensity *= 1 - 0.7 * this.indoor;
  }

  dispose() {
    this.csm?.dispose();
    this.envRT?.dispose();
    Object.values(this.hdriEnvs).forEach((rt) => rt?.dispose());
    this.hdriDay?.dispose();
    this.hdriGolden?.dispose();
    this.hdriSunset?.dispose();
    this.pmrem.dispose();
    this.sky.dispose();
  }
}

const _warmSky = new THREE.Color(0xffe2bc), _warmGround = new THREE.Color(0x5a3a26);

function radial(size: number, inner: string, outer: string) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, inner);
  gr.addColorStop(1, outer);
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
