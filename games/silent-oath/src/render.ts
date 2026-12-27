import * as THREE from 'three/webgpu';
import {
  pass,
  renderOutput,
  uniform,
  vec2,
  vec3,
  vec4,
  float,
  int,
  uv,
  dot,
  mix,
  clamp,
  smoothstep,
  length,
  fract,
  sin,
  Fn,
  select,
  isBackgroundDepth,
} from 'three/tsl';
import { ClusteredLighting } from 'three/examples/jsm/lighting/ClusteredLighting.js';
import { ao } from 'three/examples/jsm/tsl/display/GTAONode.js';
import { boxBlur } from 'three/examples/jsm/tsl/display/boxBlur.js';
import { bloom } from 'three/examples/jsm/tsl/display/BloomNode.js';
import { smaa } from 'three/examples/jsm/tsl/display/SMAANode.js';
import { chromaticAberration } from 'three/examples/jsm/tsl/display/ChromaticAberrationNode.js';

// Phase 2 Renderer: Three.js WebGPURenderer + TSL RenderPipeline with automatic WebGL 2 fallback.
// Desktop tiers run Clustered Forward+ lighting (64-128 simultaneous dynamic streetlamps/neon/headlights),
// GTAO contact shadows, selective HDR bloom, SMAA, and 1954 Noir Technicolor filmic grading.

export const TIERS = ['Low', 'Medium', 'High', 'Ultra'] as const;
export type Tier = 0 | 1 | 2 | 3;

/** Phones (and small touch tablets) have tight GPU memory: iOS Safari kills the tab or loses the
 * GPU context well before desktop limits. Every tier, Ultra included, is clamped on these. */
export const IS_PHONE =
  /iPhone|iPod|Android.*Mobile/i.test(navigator.userAgent) ||
  (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 600);
export const IS_IOS =
  /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));

/** Memory budget tier: what scene-sized resources (lights, shadow maps, crowd and traffic counts) may use. */
export function budgetTier(t: Tier): Tier {
  return IS_PHONE ? (Math.min(t, 1) as Tier) : t;
}

export function detectTier(renderer: THREE.WebGPURenderer): Tier {
  const ua = navigator.userAgent;
  const mobile = /iPhone|iPod|Android.*Mobile/i.test(ua);
  const tablet = /iPad|Android(?!.*Mobile)/i.test(ua) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(ua));
  const backend = (renderer as any).backend;
  let gpu = '';
  try {
    if (backend?.isWebGPUBackend && backend.device?.adapterInfo) {
      const info = backend.device.adapterInfo;
      gpu = `${info.vendor || ''} ${info.architecture || ''} ${info.description || ''}`;
    } else if (backend?.gl) {
      const gl = backend.gl as WebGL2RenderingContext;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      if (ext) gpu = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
    }
  } catch { /* ignore */ }
  const g = gpu.toLowerCase();
  if (/swiftshader|llvmpipe|software/.test(g)) return 0;
  if (mobile) return 0;
  if (tablet) return 1;
  const cores = navigator.hardwareConcurrency || 4;
  if (/rtx|radeon rx|apple m[1-9] (pro|max|ultra)|arc a/.test(g) && cores >= 8) return 3;
  if (/intel(?!.*arc)|mali|adreno|powervr/.test(g) && !/iris xe/.test(g)) return 1;
  return 2;
}

export class Renderer {
  renderer: THREE.WebGPURenderer;
  pipeline: THREE.RenderPipeline | null = null;
  private scenePass: any = null;
  private aoNode: any = null;
  private bloomNode: any = null;
  tier: Tier = 1;
  pixelRatio = 1;
  dynScale = 1;
  /** Capture mode: never change the render scale. */
  fixedScale = false;
  private fpsAcc = 0;
  private fpsN = 0;
  fps = 60;
  initialized = false;
  isWebGPU = false;
  backendName = 'WebGPU';
  clusteredEnabled = false;
  activeLightCount = 0;

  // Reactive TSL post-processing uniforms
  private uTime = uniform(0);
  private uVignette = uniform(0.76);
  private uGrain = uniform(0.016);
  private uFlash = uniform(0);
  private uWarm = uniform(0.72);
  private uHurt = uniform(0);
  private uSpeedBlur = uniform(0);
  private uSunScreen = uniform(new THREE.Vector2(0.5, 0.25));
  private uSunShaft = uniform(0);
  private uSunColor = uniform(new THREE.Color(1.0, 0.78, 0.44));

  constructor(canvas: HTMLCanvasElement) {
    const forceWebGL = new URLSearchParams(location.search).has('webgl') || IS_IOS;
    this.renderer = new THREE.WebGPURenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
      forceWebGL,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
  }

  /** Async GPU device bootstrap (WebGPU preferred, automatic WebGL 2 fallback). */
  async init() {
    if (this.initialized) return;
    try {
      await this.renderer.init();
    } catch (err) {
      // If WebGPU adapter creation fails on an unusual browser, retry cleanly on WebGL 2 backend
      console.warn('[Renderer] WebGPU init failed, falling back to WebGL 2 backend:', err);
      const canvas = this.renderer.domElement;
      this.renderer = new THREE.WebGPURenderer({
        canvas,
        antialias: false,
        powerPreference: 'high-performance',
        forceWebGL: true,
      });
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.04;
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
      await this.renderer.init();
    }
    this.initialized = true;
    const backend = (this.renderer as any).backend;
    this.isWebGPU = backend?.isWebGPUBackend === true;
    this.backendName = this.isWebGPU ? 'WebGPU' : 'WebGL 2';

    // Enable Clustered Forward+ Lighting on desktop & native WebGPU so 64-128 streetlamps,
    // neon spill lights, headlights, and gun flashes illuminate wet Porto Vero without shader stalls.
    const isSoftware = (() => {
      try {
        if (!backend?.gl) return false;
        const ext = backend.gl.getExtension('WEBGL_debug_renderer_info');
        return ext ? /swiftshader|llvmpipe|software/i.test(String(backend.gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))) : false;
      } catch { return false; }
    })();
    if (!IS_PHONE && (this.isWebGPU || !isSoftware)) {
      try {
        this.renderer.lighting = new ClusteredLighting(128, 32, 24, 32);
        this.clusteredEnabled = true;
      } catch (err) {
        console.warn('[Renderer] ClusteredLighting unavailable, using standard lighting:', err);
        this.clusteredEnabled = false;
      }
    }
  }

  getMaxAnisotropy(): number {
    try {
      return this.renderer.getMaxAnisotropy();
    } catch {
      return 4;
    }
  }

  setTier(t: Tier, scene: THREE.Scene, camera: THREE.Camera) {
    this.tier = t;
    const dpr = window.devicePixelRatio || 1;
    this.pixelRatio = Math.min(dpr, [1.25, 1.25, 1.6, 2][t]);
    if (IS_PHONE) this.pixelRatio = Math.min(this.pixelRatio, 1.25);
    if (t === 0 || IS_PHONE) {
      const mp = (innerWidth * innerHeight * this.pixelRatio * this.pixelRatio) / 1e6;
      if (mp > 1.25) this.pixelRatio *= Math.sqrt(1.25 / mp);
    }
    this.renderer.shadowMap.enabled = t >= 1;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;

    this.pipeline?.dispose();
    this.aoNode?.dispose?.();
    this.bloomNode?.dispose?.();
    this.pipeline = null;
    this.scenePass = null;
    this.aoNode = null;
    this.bloomNode = null;

    if (t >= 1) {
      this.pipeline = new THREE.RenderPipeline(this.renderer);
      // We apply tone mapping + sRGB via renderOutput() before the 1954 Noir filmic grade
      this.pipeline.outputColorTransform = false;

      const scenePass = pass(scene, camera);
      this.scenePass = scenePass;
      const sceneColor = scenePass.getTextureNode('output');
      const sceneDepth = scenePass.getTextureNode('depth');

      let litHDR: any = sceneColor;

      // Ground-Truth Ambient Occlusion (GTAO) on High & Ultra tiers for grounded tires, shoes & curbs
      if (t >= 2 && !IS_PHONE) {
        const aoPass = ao(sceneDepth, null as any, camera as THREE.PerspectiveCamera);
        aoPass.resolutionScale = t >= 3 ? 0.55 : 0.45;
        aoPass.radius.value = 0.72;
        aoPass.thickness.value = 1.0;
        aoPass.scale.value = t >= 3 ? 1.2 : 1.1;
        aoPass.samples.value = t >= 3 ? 12 : 8;
        this.aoNode = aoPass;

        const aoBlurred = boxBlur(aoPass.getTextureNode(), { size: int(1), separation: int(2) });
        const aoStrength = float(t >= 3 ? 0.82 : 0.68);
        const skyMask = isBackgroundDepth(sceneDepth.r);
        const aoTerm = mix(float(1.0), clamp(aoBlurred.r, 0.22, 1.0), aoStrength);
        const aoFactor = select(skyMask, float(1.0), aoTerm);
        litHDR = vec4(sceneColor.rgb.mul(aoFactor), sceneColor.a);
      }

      // Screen-space depth-occluded crepuscular golden sun-shafts with Interleaved Gradient Noise jitter (zero ghost bands!)
      const uSunUV = this.uSunScreen;
      const uSunAmt = this.uSunShaft;
      const uSunCol = this.uSunColor;
      const sunShaftNode = Fn(() => {
        const st = uv();
        const delta = st.sub(uSunUV);
        const distSun = length(delta);
        const radialFade = smoothstep(0.84, 0.04, distSun);
        const stepVec = delta.mul(0.82 / 12.0);
        // Interleaved Gradient Noise per-pixel jitter smooths 12 raymarch steps into silky volumetric rays
        const ign = fract(float(52.9829189).mul(fract(dot(st.mul(vec2(1280.0, 720.0)), vec2(0.06711056, 0.00583715)))));
        let acc: any = float(0.0);
        let w = 0.16;
        for (let i = 0; i < 12; i++) {
          const sampleUV = clamp(st.sub(stepVec.mul(float(i).add(ign))), vec2(0.002), vec2(0.998));
          const isSky = select(isBackgroundDepth(sceneDepth.sample(sampleUV).r), float(1.0), float(0.0));
          acc = acc.add(isSky.mul(w));
          w *= 0.88;
        }
        const glow = clamp(acc.mul(radialFade).mul(uSunAmt), 0.0, 0.42);
        return vec4(uSunCol.mul(glow), 0.0);
      })();

      // Phase 11: radial speed blur at the frame edges when driving fast (High/Ultra desktop only)
      if (t >= 2 && !IS_PHONE) {
        const uSB = this.uSpeedBlur;
        const baseHDR = litHDR;
        litHDR = Fn(() => {
          const st = uv();
          const dir = st.sub(0.5);
          let acc: any = vec3(0.0);
          for (let i = 1; i <= 6; i++) acc = acc.add(sceneColor.sample(clamp(st.sub(dir.mul(float(i * 0.011).mul(uSB))), vec2(0.002), vec2(0.998))).rgb);
          const m = smoothstep(0.16, 0.62, length(dir)).mul(clamp(uSB, 0.0, 1.0));
          return vec4(mix(baseHDR.rgb, acc.div(6.0), m), baseHDR.a);
        })();
      }

      // Selective HDR Bloom: warm halation around street lanterns, tail-lamps, neon & golden highlights
      const bloomPass = bloom(litHDR, t >= 2 ? 0.21 : 0.13, 0.46, 1.52);
      this.bloomNode = bloomPass;
      const hdrCombined = litHDR.add(bloomPass).add(sunShaftNode);

      // ACES Filmic tone mapping + sRGB conversion
      let ldrNode: any = renderOutput(hdrCombined);

      // Anti-aliasing via SMAA on desktop tiers
      if ((t === 1 || t >= 2) && !IS_PHONE) {
        ldrNode = smaa(ldrNode);
      }

      // Whisper-subtle optical edge chromatic split (keeps hats, text & mullions tack-sharp)
      if (t >= 2 && !IS_PHONE) {
        ldrNode = chromaticAberration(ldrNode, float(0.015), vec2(0.5, 0.5), float(1.01));
      }

      // 1954 Porto Vero Noir Technicolor Filmic Color Grading TSL Node
      this.uGrain.value = t === 1 ? 0.011 : 0.014;
      const uTime = this.uTime;
      const uVig = this.uVignette;
      const uGr = this.uGrain;
      const uFl = this.uFlash;
      const uWm = this.uWarm;
      const uHt = this.uHurt;

      const gradeNode = Fn(() => {
        const st = uv();
        const d = st.sub(0.5);
        const base = ldrNode;
        let rgb: any = clamp(base.rgb, 0.0, 1.0);

        // Cinema filmic S-curve for deep grounded blacks & sculpted luminous midtones
        const scurve = rgb.mul(rgb).mul(float(3.0).sub(rgb.mul(2.0)));
        rgb = mix(rgb, scurve, 0.40);

        // Rich warm-vs-cool cinema split-tone: deep coastal slate-blue shadows, warm golden-amber highlights
        const luma = dot(rgb, vec3(0.299, 0.587, 0.114));
        const shadowTint = vec3(0.84, 0.93, 1.08);
        const hiTint = vec3(1.11, 1.01, 0.87);
        const tintMix = smoothstep(0.06, 0.82, luma).mul(uWm).add(float(1.0).sub(uWm).mul(0.38));
        rgb = rgb.mul(mix(shadowTint, hiTint, tintMix));

        // Crisp cinematic saturation (warm Italian stone, emerald foliage, deep slate cobbles)
        rgb = mix(vec3(luma), rgb, 1.14);

        // Soft optical cinema vignette + combat hurt crimson edge pulse
        const vig = smoothstep(0.94, 0.26, length(d).mul(uVig));
        rgb = rgb.mul(mix(float(0.68), float(1.0), vig));
        rgb = mix(rgb, vec3(0.65, 0.02, 0.02), uHt.mul(float(1.0).sub(vig)).mul(0.85));

        // Fine 35mm film grain + lightning flash
        const grain = fract(sin(dot(st.mul(1000.0).add(uTime), vec2(12.9898, 78.233))).mul(43758.5453)).sub(0.5).mul(uGr);
        rgb = rgb.add(grain).add(uFl);

        return vec4(clamp(rgb, vec3(0.0), vec3(1.0)), 1.0);
      })();

      this.pipeline.outputNode = gradeNode;
      this.pipeline.needsUpdate = true;
    }

    this.resize();
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setPixelRatio(this.pixelRatio * this.dynScale);
    this.renderer.setSize(w, h, false);
  }

  setCaptureSize(w: number, h: number) {
    this.renderer.domElement.style.width = `${w}px`;
    this.renderer.domElement.style.height = `${h}px`;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
  }

  render(scene: THREE.Scene, camera: THREE.Camera, dt: number) {
    this.uTime.value += dt;
    if (this.pipeline && this.scenePass) {
      this.scenePass.camera = camera;
      if (this.aoNode) this.aoNode.camera = camera;
      this.pipeline.render();
    } else {
      this.renderer.render(scene, camera);
    }

    // Dynamic resolution scaling to hold a smooth frame rate
    this.fpsAcc += dt;
    this.fpsN++;
    if (this.fpsAcc > 2 && !this.fixedScale) {
      this.fps = this.fpsN / this.fpsAcc;
      this.fpsAcc = 0;
      this.fpsN = 0;
      const target = this.tier === 0 ? 30 : 45;
      let s = this.dynScale;
      if (this.fps < target - 4 && s > 0.55) s = Math.max(0.55, s - 0.1);
      else if (this.fps > target + 12 && s < 1) s = Math.min(1, s + 0.05);
      if (s !== this.dynScale) {
        this.dynScale = s;
        this.resize();
      }
    }
  }

  set flash(v: number) { this.uFlash.value = v; }
  set hurt(v: number) { this.uHurt.value = v; }
  set speedBlur(v: number) { this.uSpeedBlur.value = v; }
  set warm(v: number) { this.uWarm.value = v; }

  setSunShafts(u: number, v: number, amount: number, color: THREE.Color) {
    this.uSunScreen.value.set(u, v);
    this.uSunShaft.value = amount;
    this.uSunColor.value.copy(color);
  }
}
