import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { AOPass } from './postfx';

// Renderer bootstrap and quality tiers. We use WebGLRenderer (WebGL 2) for correctness on every
// target browser, including iOS Safari; a WebGPU path is planned once three's WebGPURenderer
// post-processing is stable on Safari (see AGENTS.md).

export const TIERS = ['Low', 'Medium', 'High', 'Ultra'] as const;
export type Tier = 0 | 1 | 2 | 3;

/** Phones (and small touch tablets) have tight GPU memory: iOS Safari kills the tab or loses the
 * WebGL context well before desktop limits. Every tier, Ultra included, is clamped on these. */
export const IS_PHONE = /iPhone|iPod|Android.*Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 600);
export const IS_IOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
/** Memory budget tier: what scene-sized resources (lights, shadow maps, crowd and traffic counts) may use. */
export function budgetTier(t: Tier): Tier { return IS_PHONE ? (Math.min(t, 1) as Tier) : t; }

export function detectTier(renderer: THREE.WebGLRenderer): Tier {
  const ua = navigator.userAgent;
  const mobile = /iPhone|iPod|Android.*Mobile/i.test(ua);
  const tablet = /iPad|Android(?!.*Mobile)/i.test(ua) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(ua));
  const gl = renderer.getContext();
  let gpu = '';
  try { const ext = gl.getExtension('WEBGL_debug_renderer_info'); if (ext) gpu = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)); } catch { /* */ }
  const g = gpu.toLowerCase();
  if (/swiftshader|llvmpipe|software/.test(g)) return 0;
  if (mobile) return 0;
  if (tablet) return 1;
  const cores = navigator.hardwareConcurrency || 4;
  if (/rtx|radeon rx|apple m[1-9] (pro|max|ultra)|arc a/.test(g) && cores >= 8) return 3;
  if (/intel(?!.*arc)|mali|adreno|powervr/.test(g) && !/iris xe/.test(g)) return 1;
  return 2;
}

const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVignette: { value: 0.72 }, uGrain: { value: 0.022 }, uFlash: { value: 0 }, uWarm: { value: 0.6 }, uHurt: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uVignette, uGrain, uFlash, uWarm, uHurt; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      // Subtle lens chromatic edge split for cinematic camera realism
      vec2 d = vUv - 0.5;
      float r2 = dot(d, d);
      vec2 ca = d * r2 * 0.0045;
      vec4 c = vec4(
        texture2D(tDiffuse, vUv + ca).r,
        texture2D(tDiffuse, vUv).g,
        texture2D(tDiffuse, vUv - ca).b,
        1.0
      );
      // 1950s noir Technicolor filmic S-curve: deep crisp blacks, rich mids, warm amber highs
      c.rgb = clamp(c.rgb, 0.0, 1.0);
      vec3 scurve = c.rgb * c.rgb * (3.0 - 2.0 * c.rgb);
      c.rgb = mix(c.rgb, scurve, 0.24);
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      vec3 shadowTint = vec3(0.90, 0.96, 1.05), hiTint = vec3(1.07, 1.01, 0.91);
      c.rgb *= mix(shadowTint, hiTint, smoothstep(0.08, 0.85, l) * uWarm + (1.0 - uWarm) * 0.45);
      // Clean color vibrancy (no washed-out grey milk!)
      c.rgb = mix(vec3(l), c.rgb, 1.06);
      float v = smoothstep(0.92, 0.28, length(d) * uVignette);
      c.rgb *= mix(0.76, 1.0, v);
      c.rgb = mix(c.rgb, vec3(0.65, 0.02, 0.02), uHurt * (1.0 - v) * 0.85);
      c.rgb += (h(vUv * 1000.0 + uTime) - 0.5) * uGrain;
      c.rgb += uFlash;
      gl_FragColor = vec4(clamp(c.rgb, 0.0, 1.0), 1.0);
    }`,
};

export class Renderer {
  renderer: THREE.WebGLRenderer;
  composer: EffectComposer | null = null;
  grade: ShaderPass | null = null;
  bloom: UnrealBloomPass | null = null;
  tier: Tier = 1;
  pixelRatio = 1;
  dynScale = 1;
  /** Capture mode: never change the render scale. */
  fixedScale = false;
  private fpsAcc = 0; private fpsN = 0;
  fps = 60;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
  }

  ao: AOPass | null = null;
  setTier(t: Tier, scene: THREE.Scene, camera: THREE.Camera) {
    this.tier = t;
    const dpr = window.devicePixelRatio || 1;
    this.pixelRatio = Math.min(dpr, [1.25, 1.25, 1.6, 2][t]);
    if (IS_PHONE) this.pixelRatio = Math.min(this.pixelRatio, 1.25);
    if (t === 0 || IS_PHONE) { const mp = (innerWidth * innerHeight * this.pixelRatio * this.pixelRatio) / 1e6; if (mp > 1.25) this.pixelRatio *= Math.sqrt(1.25 / mp); }
    this.renderer.shadowMap.enabled = t >= 1;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.composer?.dispose(); this.ao?.dispose();
    this.composer = null; this.grade = null; this.bloom = null; this.ao = null;
    if (t >= 1) {
      const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: t >= 2 && !IS_PHONE ? 4 : 0 });
      rt.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
      this.composer = new EffectComposer(this.renderer, rt);
      this.composer.addPass(new RenderPass(scene, camera));
      if (t >= 2) { this.ao = new AOPass(camera as THREE.PerspectiveCamera, IS_PHONE ? 0.35 : t >= 3 ? 0.65 : 0.5); this.composer.addPass(this.ao); }
      // Tuned bloom threshold (1.24) so headlights, neon signs, streetlamps & specular wet highlights glow cleanly without washing out sky
      this.bloom = new UnrealBloomPass(new THREE.Vector2(IS_PHONE ? 128 : 256, IS_PHONE ? 128 : 256), t >= 2 ? 0.30 : 0.20, 0.48, 1.24);
      this.composer.addPass(this.bloom);
      this.composer.addPass(new OutputPass());
      this.grade = new ShaderPass(GradeShader);
      if (t === 1) this.grade.uniforms.uGrain.value = 0.018;
      this.composer.addPass(this.grade);
      if (t === 1 || t === 3 || (IS_PHONE && t >= 2)) this.composer.addPass(new SMAAPass());
    }
    this.resize();
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setPixelRatio(this.pixelRatio * this.dynScale);
    this.renderer.setSize(w, h, false);
    if (this.composer) { this.composer.setPixelRatio(this.pixelRatio * this.dynScale); this.composer.setSize(w, h); }
  }

  render(scene: THREE.Scene, camera: THREE.Camera, dt: number) {
    if (this.grade) this.grade.uniforms.uTime.value += dt;
    if (this.composer) { (this.composer.passes[0] as RenderPass).camera = camera; this.ao?.setCamera(camera as THREE.PerspectiveCamera); this.composer.render(dt); }
    else this.renderer.render(scene, camera);
    // dynamic resolution: hold a playable frame rate
    this.fpsAcc += dt; this.fpsN++;
    if (this.fpsAcc > 2 && !this.fixedScale) {
      this.fps = this.fpsN / this.fpsAcc; this.fpsAcc = 0; this.fpsN = 0;
      const target = this.tier === 0 ? 30 : 45;
      let s = this.dynScale;
      if (this.fps < target - 4 && s > 0.55) s = Math.max(0.55, s - 0.1);
      else if (this.fps > target + 12 && s < 1) s = Math.min(1, s + 0.05);
      if (s !== this.dynScale) { this.dynScale = s; this.resize(); }
    }
  }
  set flash(v: number) { if (this.grade) this.grade.uniforms.uFlash.value = v; }
  set hurt(v: number) { if (this.grade) this.grade.uniforms.uHurt.value = v; }
}
