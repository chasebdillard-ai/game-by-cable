import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import type { CityData } from './city';

// Sun, sky, moon, fog, street lamps and the day/night cycle.
// One in-game day lasts 48 real minutes (GDD). timeOfDay is hours 0..24.

export const DAY_MINUTES = 48;

export class Environment {
  sun = new THREE.DirectionalLight(0xffffff, 3);
  hemi = new THREE.HemisphereLight(0xbfd4ff, 0x4a4238, 0.6);
  sky = new Sky();
  timeOfDay = 9.5;
  timeScale = 24 / (DAY_MINUTES * 60); // hours per real second
  paused = false;
  night = 0; // 0 day .. 1 night
  dusk = 0;
  sunDir = new THREE.Vector3();
  fogColor = new THREE.Color();
  private pmrem: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private skyScene = new THREE.Scene();
  private lastEnvT = -99; private lastEnvWeather = -1;
  private lampLights: THREE.PointLight[] = [];
  private lampPool: THREE.InstancedMesh | null = null;
  private glow: THREE.InstancedMesh | null = null;
  shadowSize: number;
  shadowR = 40;
  /** 0..1 camera indoors (set by Game from the interiors). */
  indoor = 0;
  /** Set by Game when the city probe owns scene.environment. */
  probeOwnsEnv = false;
  veilMat: THREE.ShaderMaterial; veil: THREE.Mesh;
  useEnvMap: boolean;
  // weather couplings
  overcast = 0; fogDensity = 0.0025; lightning = 0;
  /** 0..1 rain or snow falling now (from Weather). */
  precip = 0;
  /** Cloud cover actually used for lighting (overcast, precipitation and fog combined). */
  effOvercast = 0;

  constructor(private scene: THREE.Scene, private renderer: THREE.WebGLRenderer, private city: CityData, private quality: number) {
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.sky.scale.setScalar(4500);
    const u = this.sky.material.uniforms;
    u.rayleigh.value = 1.6; u.mieCoefficient.value = 0.012; u.mieDirectionalG.value = 0.85;
    // keep the analytic sky inside half-float range (the sun disc can overflow and poison bloom with inf/NaN)
    const sm = this.sky.material as THREE.ShaderMaterial;
    sm.fragmentShader = sm.fragmentShader.replace('gl_FragColor = vec4( texColor, 1.0 );', 'gl_FragColor = vec4( min(texColor, vec3(24.0)), 1.0 );');
    scene.add(this.sky);
    // Overcast veil: a dome just inside the sky that fades the clear Preetham sky to a flat grey
    // ceiling as cloud cover builds, so rainy days never show a blue sky.
    this.veilMat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(0x8a9098) }, uAmt: { value: 0 }, uHorizon: { value: new THREE.Color(0x9aa2aa) } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
      fragmentShader: `uniform vec3 uColor; uniform vec3 uHorizon; uniform float uAmt; varying vec3 vDir;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
        float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        void main(){ float y = clamp(vDir.y, 0.0, 1.0);
          vec2 uv = vDir.xz / max(0.08, vDir.y) * 1.5;
          float c = n(uv) * 0.5 + n(uv * 2.7) * 0.3 + n(uv * 6.1) * 0.2;
          vec3 col = mix(uHorizon, uColor, smoothstep(0.0, 0.5, y)) * (0.86 + 0.22 * c);
          float a = uAmt * mix(1.0, 0.92 + 0.08 * c, step(0.001, y));
          if (vDir.y < 0.0) a = uAmt; gl_FragColor = vec4(col, clamp(a, 0.0, 1.0)); }`,
      side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
    });
    const veil = new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 16), this.veilMat);
    veil.renderOrder = -1; veil.frustumCulled = false; this.veil = veil;
    scene.add(veil);
    this.shadowSize = [0, 1024, 2048, 4096][quality];
    this.useEnvMap = true;
    this.sun.castShadow = quality >= 1;
    if (this.sun.castShadow) {
      this.sun.shadow.mapSize.set(this.shadowSize, this.shadowSize);
      const s = this.shadowR = [30, 42, 58, 75][quality];
      const c = this.sun.shadow.camera; c.left = -s; c.right = s; c.top = s; c.bottom = -s; c.near = 1; c.far = 420;
      this.sun.shadow.bias = -0.00025; this.sun.shadow.normalBias = quality >= 2 ? 0.035 : 0.05;
      this.sun.shadow.radius = 2;
    }
    scene.add(this.sun, this.sun.target, this.hemi);
    scene.fog = new THREE.FogExp2(0x9fb0c0, this.fogDensity);
    // real point lights for the lamps nearest the camera
    const nLights = [2, 4, 8, 12][quality];
    for (let i = 0; i < nLights; i++) { const l = new THREE.PointLight(0xffc27a, 0, 22, 1.6); l.castShadow = false; scene.add(l); this.lampLights.push(l); }
    // fake light pools under every lamp (additive decals) + glow sprites
    const poolTex = radial(128, 'rgba(255,196,120,0.9)', 'rgba(255,170,90,0)');
    const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4 });
    const poolGeo = new THREE.PlaneGeometry(9, 9); poolGeo.rotateX(-Math.PI / 2);
    this.lampPool = new THREE.InstancedMesh(poolGeo, poolMat, city.lamps.length);
    const glowTex = radial(64, 'rgba(255,220,160,1)', 'rgba(255,180,100,0)');
    const glowMat = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: true });
    this.glow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.6, 1.6), glowMat, city.lamps.length);
    city.lamps.forEach((p, i) => {
      this.lampPool!.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, 0.17, p.z));
      this.glow!.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z));
    });
    this.lampPool.renderOrder = 2; this.glow.renderOrder = 3;
    this.lampPool.frustumCulled = false; this.glow.frustumCulled = false;
    scene.add(this.lampPool, this.glow);
    this.skyScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 8), this.sky.material));
    this.skyScene.add(new THREE.Mesh(new THREE.SphereGeometry(9, 16, 8), this.veilMat));
  }

  get clockString() {
    const h = Math.floor(this.timeOfDay), m = Math.floor((this.timeOfDay - h) * 60);
    const ap = h >= 12 ? 'PM' : 'AM'; const hh = ((h + 11) % 12) + 1;
    return `${hh}:${m.toString().padStart(2, '0')} ${ap}`;
  }

  update(dt: number, camera: THREE.Camera, focus: THREE.Vector3) {
    if (!this.paused) this.timeOfDay = (this.timeOfDay + dt * this.timeScale) % 24;
    const t = this.timeOfDay;
    // sun path: rises ~6:00, sets ~18:30 (autumn in Porto Vero)
    const dayFrac = (t - 6.2) / 12.3; // 0 sunrise .. 1 sunset
    const elev = Math.sin(dayFrac * Math.PI) * 52 * (Math.PI / 180);
    const azim = (dayFrac * 180 - 90) * (Math.PI / 180) + 0.4;
    this.sunDir.set(Math.cos(elev) * Math.sin(azim), Math.sin(elev), -Math.cos(elev) * Math.cos(azim));
    const sunUp = this.sunDir.y;
    this.night = THREE.MathUtils.smoothstep(-sunUp, -0.02, 0.18);
    this.dusk = Math.max(0, 1 - Math.abs(sunUp - 0.03) / 0.16);
    const u = this.sky.material.uniforms;
    u.sunPosition.value.copy(this.sunDir).multiplyScalar(4000);
    u.rayleigh.value = 1.4 + Math.max(this.overcast, this.precip) * 1.6 - this.night * 0.8;
    u.mieCoefficient.value = (0.005 + this.overcast * 0.02) * (1.5 + this.overcast * 7);
    // lights
    // effective cloud cover: precipitation or thick fog always means a grey sky
    const oc = Math.min(1, Math.max(this.overcast, this.precip * 0.98, THREE.MathUtils.smoothstep(this.fogDensity, 0.008, 0.03) * 0.9));
    const day = 1 - this.night;
    const warm = new THREE.Color(1, 0.62, 0.38), white = new THREE.Color(1, 0.96, 0.9);
    this.sun.color.copy(white).lerp(warm, this.dusk * 0.9);
    const moonI = 0.22 * this.night;
    this.sun.intensity = (3.2 * Math.max(0, sunUp) ** 0.35 * day) * (1 - oc * 0.9) + moonI;
    // grey weather: a dim, desaturated, cooler sun with soft-to-no shadows
    this.sun.color.lerp(new THREE.Color(0.74, 0.79, 0.88), oc * 0.85);
    (this.sun.shadow as any).intensity = 1 - oc * 0.88;
    if (this.night > 0.6) { this.sun.color.setRGB(0.55, 0.65, 1.0); }
    this.hemi.intensity = (0.25 + 0.75 * day) * (0.75 + oc * 0.35) + this.lightning * 6;
    this.hemi.color.setRGB(0.68 + 0.1 * day, 0.75 + 0.05 * day, 0.95).lerp(new THREE.Color(0.6, 0.66, 0.76), oc);
    this.hemi.groundColor.setRGB(0.25, 0.22, 0.2).multiplyScalar(0.5 + day * 0.6);
    if (this.night > 0.5) { this.hemi.color.setRGB(0.22, 0.28, 0.45); this.hemi.groundColor.setRGB(0.1, 0.08, 0.07); this.hemi.intensity = 0.55 + this.lightning * 6; }
    // shadow follows the focus point, sun direction (or moon opposite)
    const dir = this.night > 0.5 ? new THREE.Vector3(-this.sunDir.x, 0.6, -this.sunDir.z).normalize() : this.sunDir.clone();
    if (dir.y < 0.12) dir.y = 0.12;
    dir.normalize();
    // indoors: the room's own lamps take over
    const ind = this.indoor;
    if (ind > 0.001) { this.hemi.intensity *= 1 - 0.8 * ind; if (!this.sun.castShadow) this.sun.intensity *= 1 - 0.85 * ind; }
    // shadow box centred a little ahead of the camera, snapped to whole shadow texels in light space so edges don't crawl
    const camFwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion); camFwd.y = 0;
    if (camFwd.lengthSq() > 1e-4) camFwd.normalize();
    const centre = focus.clone().addScaledVector(camFwd, this.shadowR * 0.45); centre.y = 0;
    const texel = (this.shadowR * 2) / Math.max(1, this.shadowSize);
    const lightRot = new THREE.Matrix4().lookAt(new THREE.Vector3(), dir.clone().negate(), new THREE.Vector3(0, 1, 0));
    const inv = lightRot.clone().invert();
    const ls = centre.clone().applyMatrix4(inv);
    ls.x = Math.round(ls.x / texel) * texel; ls.y = Math.round(ls.y / texel) * texel;
    centre.copy(ls.applyMatrix4(lightRot));
    this.sun.position.copy(centre).addScaledVector(dir, 200);
    this.sun.target.position.copy(centre);
    // fog
    const dayFog = new THREE.Color(0x8a9aab).lerp(new THREE.Color(0xd9a27a), this.dusk * 0.6).lerp(new THREE.Color(0x9a9fa5), oc);
    const nightFog = new THREE.Color(0x10141c).lerp(new THREE.Color(0x1b1d22), oc);
    this.fogColor.copy(dayFog).lerp(nightFog, this.night);
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.copy(this.fogColor).lerp(new THREE.Color(1, 1, 1), this.lightning * 0.4);
    fog.density = this.fogDensity * (1 - 0.85 * this.indoor);
    // sky: Preetham clouds thicken with overcast; the veil takes over beyond ~50% cover
    u.cloudCoverage.value = 0.25 + oc * 0.75; this.effOvercast = oc; u.cloudDensity.value = 0.4 + oc * 0.6;
    const vu = this.veilMat.uniforms;
    vu.uAmt.value = THREE.MathUtils.smoothstep(oc, 0.35, 0.95) * 0.97 + (1 - THREE.MathUtils.smoothstep(this.fogDensity, 0.004, 0.03)) * 0 + THREE.MathUtils.smoothstep(this.fogDensity, 0.006, 0.03) * 0.5;
    vu.uAmt.value = Math.min(1, vu.uAmt.value);
    const skyLum = (0.18 + 0.82 * day) * (1 - this.night * 0.92);
    vu.uColor.value.setRGB(0.55, 0.58, 0.62).multiplyScalar(skyLum).lerp(new THREE.Color(1, 1, 1), this.lightning * 0.5);
    vu.uHorizon.value.copy(this.fogColor);
    this.veil.position.copy(camera.position);
    this.renderer.toneMappingExposure = 0.78 + this.night * 0.35 + oc * 0.05;
    // sky visibility under heavy overcast/fog: dim sky dome toward fog colour
    // street lamps & windows come on at dusk
    const lampsOn = THREE.MathUtils.smoothstep(this.night + oc * 0.35 + this.dusk * 0.4, 0.35, 0.65);
    this.city.lampGlassMat.emissiveIntensity = lampsOn * 3.5;
    this.city.litWindowMat.emissiveIntensity = THREE.MathUtils.smoothstep(this.night + oc * 0.2, 0.3, 0.8) * 1.6;
    this.city.shopGlassMat.emissiveIntensity = lampsOn * 0.9;
    this.city.roseMat.emissiveIntensity = lampsOn * 1.4;
    for (const m of this.city.neonMats) m.emissiveIntensity = lampsOn * 0.9;
    (this.lampPool!.material as THREE.MeshBasicMaterial).opacity = lampsOn * 0.55;
    (this.glow!.material as THREE.MeshBasicMaterial).opacity = lampsOn * 0.9;
    // nearest lamps get real lights
    if (lampsOn > 0.01) {
      const p = focus;
      const sorted = this.city.lamps.map((l, i) => [l.distanceToSquared(p), i] as [number, number]).sort((a, b) => a[0] - b[0]);
      this.lampLights.forEach((L, k) => { const e = sorted[k]; if (!e) { L.intensity = 0; return; } const lp = this.city.lamps[e[1]]; L.position.set(lp.x, lp.y - 0.3, lp.z); L.intensity = lampsOn * 28; });
    } else this.lampLights.forEach((L) => (L.intensity = 0));
    // glow sprites face the camera
    if (lampsOn > 0.01) {
      const q = camera.quaternion; const m = new THREE.Matrix4();
      this.city.lamps.forEach((l, i) => { m.compose(l, q, new THREE.Vector3(1, 1, 1)); this.glow!.setMatrixAt(i, m); });
      this.glow!.instanceMatrix.needsUpdate = true;
    }
    // environment map from the sky, refreshed when the light changes noticeably
    if (this.useEnvMap && !this.probeOwnsEnv) {
      const key = Math.round(this.overcast * 10);
      if (Math.abs(t - this.lastEnvT) > 0.25 && Math.abs(t - this.lastEnvT) < 23.75 || key !== this.lastEnvWeather) {
        this.lastEnvT = t; this.lastEnvWeather = key;
        const old = this.envRT;
        this.envRT = this.pmrem.fromScene(this.skyScene as any, 0, 0.1, 100);
        this.scene.environment = this.envRT.texture;
        old?.dispose();
      }
      this.scene.environmentIntensity = (0.2 + 0.45 * day) * (1 - oc * 0.3) + 0.12 * this.night;
    } else if (this.probeOwnsEnv) this.scene.environmentIntensity = 0.85;
    this.scene.environmentIntensity *= 1 - 0.55 * this.indoor;
  }
}

function radial(size: number, inner: string, outer: string) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, inner); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
