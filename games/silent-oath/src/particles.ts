import * as THREE from 'three';
import { LAYER_FX } from './atmosphere';

// Small GPU particle pool for smoke, fire, sparks, flour clouds and splashes.
interface P { pos: THREE.Vector3; vel: THREE.Vector3; life: number; max: number; size: number; grow: number; color: THREE.Color; alpha: number }

export class Particles {
  points: THREE.Points;
  private ps: P[] = [];
  private geo: THREE.BufferGeometry;
  private pos: Float32Array; private col: Float32Array; private size: Float32Array; private alpha: Float32Array;

  constructor(scene: THREE.Scene, private max: number, additive: boolean, texture: THREE.Texture) {
    this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3); this.size = new Float32Array(max); this.alpha = new Float32Array(max);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, vertexColors: true,
      uniforms: { map: { value: texture }, uScale: { value: 600 } },
      vertexShader: `attribute float aSize; attribute float aAlpha; varying vec3 vC; varying float vA; uniform float uScale;
        void main(){ vC = color; vA = aAlpha; vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv; gl_PointSize = aSize * uScale / max(0.5,-mv.z); }`,
      fragmentShader: `uniform sampler2D map; varying vec3 vC; varying float vA; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC * t.rgb, t.a * vA); }`,
    });
    this.points = new THREE.Points(this.geo, mat);
    this.points.frustumCulled = false;
    this.points.layers.set(LAYER_FX);
    this.points.renderOrder = 5;
    scene.add(this.points);
  }

  emit(pos: THREE.Vector3, vel: THREE.Vector3, life: number, size: number, grow: number, color: THREE.Color | number, alpha = 1) {
    if (this.ps.length >= this.max) this.ps.shift();
    this.ps.push({ pos: pos.clone(), vel: vel.clone(), life, max: life, size, grow, color: color instanceof THREE.Color ? color.clone() : new THREE.Color(color), alpha });
  }

  update(dt: number, viewportH: number, gravity = 0, wind?: THREE.Vector3) {
    (this.points.material as THREE.ShaderMaterial).uniforms.uScale.value = viewportH * 0.5;
    let n = 0;
    for (let i = this.ps.length - 1; i >= 0; i--) {
      const p = this.ps[i];
      p.life -= dt;
      if (p.life <= 0) { this.ps.splice(i, 1); continue; }
      p.vel.y += gravity * dt;
      if (wind) p.vel.addScaledVector(wind, dt * 0.3);
      p.pos.addScaledVector(p.vel, dt);
      p.size += p.grow * dt;
    }
    for (const p of this.ps) {
      const t = p.life / p.max;
      this.pos[n * 3] = p.pos.x; this.pos[n * 3 + 1] = p.pos.y; this.pos[n * 3 + 2] = p.pos.z;
      this.col[n * 3] = p.color.r; this.col[n * 3 + 1] = p.color.g; this.col[n * 3 + 2] = p.color.b;
      this.size[n] = p.size; this.alpha[n] = p.alpha * Math.min(1, t * 2.5) * Math.min(1, (1 - t) * 8);
      n++;
    }
    this.geo.setDrawRange(0, n);
    for (const k of ['position', 'color', 'aSize', 'aAlpha']) (this.geo.getAttribute(k) as THREE.BufferAttribute).needsUpdate = true;
  }
}

export function softTex(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
