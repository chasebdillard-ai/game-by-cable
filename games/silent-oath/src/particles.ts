import * as THREE from 'three/webgpu';
import { instancedBufferAttribute, texture, uv } from 'three/tsl';
import { LAYER_FX } from './atmosphere';

// Phase 2 GPU Instanced Billboard Particle Pool (SpriteNodeMaterial):
// Works identically at full world-space sizes on both WebGPU and WebGL 2 (avoiding WebGPU's 1px point primitive cap).

interface P { pos: THREE.Vector3; vel: THREE.Vector3; life: number; max: number; size: number; grow: number; color: THREE.Color; alpha: number }

export class Particles {
  sprite: THREE.Sprite;
  private ps: P[] = [];
  private pos: Float32Array;
  private col: Float32Array;
  private size: Float32Array;
  private alpha: Float32Array;
  private posAttr: THREE.InstancedBufferAttribute;
  private colAttr: THREE.InstancedBufferAttribute;
  private sizeAttr: THREE.InstancedBufferAttribute;
  private alphaAttr: THREE.InstancedBufferAttribute;

  constructor(scene: THREE.Scene, private max: number, additive: boolean, texMap: THREE.Texture) {
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.alpha = new Float32Array(max);

    this.posAttr = new THREE.InstancedBufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.colAttr = new THREE.InstancedBufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage);
    this.sizeAttr = new THREE.InstancedBufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage);
    this.alphaAttr = new THREE.InstancedBufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage);

    const aPos: any = instancedBufferAttribute(this.posAttr);
    const aCol: any = instancedBufferAttribute(this.colAttr);
    const aSize: any = instancedBufferAttribute(this.sizeAttr);
    const aAlpha: any = instancedBufferAttribute(this.alphaAttr);
    const sample = texture(texMap, uv());

    const mat = new THREE.SpriteNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    mat.positionNode = aPos;
    mat.scaleNode = aSize;
    mat.colorNode = aCol.mul(sample.rgb);
    mat.opacityNode = sample.a.mul(aAlpha);

    this.sprite = new THREE.Sprite(mat);
    this.sprite.count = 0;
    this.sprite.visible = false;
    this.sprite.frustumCulled = false;
    this.sprite.layers.set(LAYER_FX);
    this.sprite.renderOrder = 5;
    scene.add(this.sprite);
  }

  emit(pos: THREE.Vector3, vel: THREE.Vector3, life: number, size: number, grow: number, color: THREE.Color | number, alpha = 1) {
    if (this.ps.length >= this.max) this.ps.shift();
    this.ps.push({
      pos: pos.clone(),
      vel: vel.clone(),
      life,
      max: life,
      size,
      grow,
      color: color instanceof THREE.Color ? color.clone() : new THREE.Color(color),
      alpha,
    });
  }

  update(dt: number, _viewportH: number, gravity = 0, wind?: THREE.Vector3) {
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
      this.pos[n * 3] = p.pos.x;
      this.pos[n * 3 + 1] = p.pos.y;
      this.pos[n * 3 + 2] = p.pos.z;
      this.col[n * 3] = p.color.r;
      this.col[n * 3 + 1] = p.color.g;
      this.col[n * 3 + 2] = p.color.b;
      this.size[n] = Math.max(0.02, p.size * 0.85);
      this.alpha[n] = p.alpha * Math.min(1, t * 2.5) * Math.min(1, (1 - t) * 8);
      n++;
    }
    this.sprite.count = n;
    this.sprite.visible = n > 0;
    if (n > 0) {
      this.posAttr.needsUpdate = true;
      this.colAttr.needsUpdate = true;
      this.sizeAttr.needsUpdate = true;
      this.alphaAttr.needsUpdate = true;
    }
  }
}

export function softTex(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.5, 'rgba(255,255,255,0.5)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
