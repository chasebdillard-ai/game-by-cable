import * as THREE from 'three/webgpu';
import {
  uniform,
  texture,
  fog,
  Fn,
  positionWorld,
  cameraPosition,
  float,
  max,
  abs,
  exp,
  clamp,
  length,
  normalize,
  dot,
  pow,
  mix,
  select,
} from 'three/tsl';

// Phase 10 Atmosphere, Volumetric Mie Sun Shafts, Wet-Street Reflections & Live Rear-View Mirror (WebGPU + TSL):
//
// 1. Native TSL Height Fog + Directional Mie Sun-Shaft Scattering (scene.fogNode): ray-integrated
//    exponential height fog whose density falls off with altitude (FOG_FALLOFF = 0.035 /m), plus
//    two-lobe forward Mie scattering along the sun vector so looking toward golden-hour sun fills
//    Porto Vero avenues and Pier 9 with luminous amber haze while shadows stay cool coastal slate.
// 2. Planar Reflection: half-res mirrored city render across y = 0 sampled by TSL wet-road shaders
//    with animated rain-ripple distortion and Fresnel angle weighting.
// 3. Live Rear-View Mirror: compact 256x96 rear-facing RenderTarget rendering live street/pursuit
//    reflections onto the first-person cockpit mirror glass.
// 4. City Probe: WebGPU-native CubeRenderTarget + PMREMGenerator capturing live street bounce for
//    clearcoat 1950s car paint, chrome bumpers, and glazing.

export const FOG_FALLOFF = 0.032; // 1/m

/** Shared reactive TSL uniforms driving scene.fogNode height fog + Mie sun-shaft aerial scattering. */
export const fogUniforms = {
  color: uniform(new THREE.Color(0x9fb0c0)),
  density: uniform(0.0028),
  sunDir: uniform(new THREE.Vector3(0.4, 0.25, -0.88)),
  sunTint: uniform(new THREE.Color(0xffbe68)),
  sunStrength: uniform(0.65),
};

/** Build a native TSL ray-integrated exponential height fog node with directional golden Mie scattering. */
export function createHeightFogNode() {
  const uColor = fogUniforms.color;
  const uDensity = fogUniforms.density;
  const uSunDir = fogUniforms.sunDir;
  const uSunTint = fogUniforms.sunTint;
  const uSunStr = fogUniforms.sunStrength;

  const factor = Fn(() => {
    const rd = positionWorld.sub(cameraPosition);
    const dist = length(rd);
    const k = float(FOG_FALLOFF);
    const h0 = max(cameraPosition.y, 0.0);
    const dh = rd.y;
    const integSloped = exp(k.negate().mul(h0)).sub(exp(k.negate().mul(h0.add(dh)))).div(k.mul(dh));
    const integFlat = exp(k.negate().mul(h0));
    const integ = select(abs(dh).greaterThan(0.05), integSloped, integFlat);
    const od = uDensity.mul(dist).mul(clamp(integ, 0.0, 1.0));
    return float(1.0).sub(exp(od.mul(od).mul(-1.05).sub(od.mul(0.24))));
  })();

  const fogCol = Fn(() => {
    const rd = positionWorld.sub(cameraPosition);
    const dir = normalize(rd);
    const align = max(dot(dir, normalize(uSunDir)), 0.0);
    // Broad golden atmospheric glow + tighter forward sun-shaft halo (inspired by physical Mie phase)
    const broad = pow(align, 3.5).mul(0.55);
    const shaft = pow(align, 12.0).mul(0.75);
    const mie = clamp(broad.add(shaft), 0.0, 1.0).mul(uSunStr);
    return mix(uColor, uSunTint, mie);
  })();

  return fog(fogCol, factor);
}

const DUMMY = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
DUMMY.needsUpdate = true;

/** Shared TSL uniforms + texture node for wet-road planar reflections. */
export const reflUniforms = {
  tRefl: { value: DUMMY as THREE.Texture },
  tReflNode: texture(DUMMY),
  uReflOn: uniform(0),
  uReflRes: uniform(new THREE.Vector2(1, 1)),
};

/** Shared live texture for first-person cockpit rear-view mirror reflections. */
/** Low tier (no live mirror render target): a soft painted reflection of the street behind (sky,
 * rooftops, kerbs, wet asphalt) so the rear-view mirror never reads as a black slab. */
function staticMirrorTex(): THREE.Texture {
  try {
    const c = document.createElement('canvas'); c.width = 160; c.height = 56;
    const g = c.getContext('2d')!;
    const sky = g.createLinearGradient(0, 0, 0, 30); sky.addColorStop(0, '#8fa8bf'); sky.addColorStop(1, '#d9cdb8');
    g.fillStyle = sky; g.fillRect(0, 0, 160, 30);
    g.fillStyle = '#5a5048'; for (let x = 0; x < 160; x += 18) { const h = 8 + ((x * 37) % 13); g.fillRect(x, 30 - h, 16, h); }
    g.fillStyle = '#4a4440'; g.fillRect(0, 26, 46, 30); g.fillRect(114, 26, 46, 30);
    const road = g.createLinearGradient(0, 30, 0, 56); road.addColorStop(0, '#6a6660'); road.addColorStop(1, '#2e2c2a');
    g.fillStyle = road; g.beginPath(); g.moveTo(46, 30); g.lineTo(114, 30); g.lineTo(160, 56); g.lineTo(0, 56); g.fill();
    g.fillStyle = 'rgba(230,225,210,0.55)'; g.fillRect(78, 34, 3, 5); g.fillRect(77, 44, 5, 8);
    g.filter = 'blur(1px)'; g.drawImage(c, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  } catch { return DUMMY; }
}
const MIRROR_STATIC = staticMirrorTex();

export const mirrorUniforms = {
  tMirror: { value: MIRROR_STATIC as THREE.Texture },
  uMirrorOn: uniform(0),
};

export const LAYER_FX = 1; // particles, rain, snow: excluded from reflections and env captures

export class PlanarReflection {
  rt: THREE.RenderTarget;
  cam = new THREE.PerspectiveCamera();
  private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private clip = new THREE.Vector4();
  private q = new THREE.Vector4();

  constructor(public scale = 0.5) {
    this.rt = new THREE.RenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 0 });
    reflUniforms.tRefl.value = this.rt.texture;
    reflUniforms.tReflNode.value = this.rt.texture;
    this.cam.layers.set(0);
  }

  resize(w: number, h: number) {
    const rw = Math.max(1, Math.round(w * this.scale));
    const rh = Math.max(1, Math.round(h * this.scale));
    this.rt.setSize(rw, rh);
    reflUniforms.uReflRes.value.set(w, h);
  }

  dispose() {
    this.rt.dispose();
    reflUniforms.tRefl.value = DUMMY;
    reflUniforms.tReflNode.value = DUMMY;
    reflUniforms.uReflOn.value = 0;
  }

  render(renderer: THREE.WebGPURenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, planeY: number) {
    // Mirror the camera across y = planeY
    const c = this.cam;
    c.copy(camera, false);
    c.layers.set(0);
    c.position.copy(camera.position);
    c.position.y = 2 * planeY - camera.position.y;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    fwd.y = -fwd.y;
    up.y = -up.y;
    c.up.copy(up);
    c.lookAt(c.position.clone().add(fwd));
    c.updateMatrixWorld();
    c.matrixWorldInverse.copy(c.matrixWorld).invert();
    c.projectionMatrix.copy(camera.projectionMatrix);

    // Oblique near plane = the reflection plane (Lengyel), preventing below-road bleed
    this.plane.set(new THREE.Vector3(0, 1, 0), -planeY);
    this.plane.applyMatrix4(c.matrixWorldInverse);
    this.clip.set(this.plane.normal.x, this.plane.normal.y, this.plane.normal.z, this.plane.constant);
    const pm = c.projectionMatrix;
    const e = pm.elements;
    this.q.x = (Math.sign(this.clip.x) + e[8]) / e[0];
    this.q.y = (Math.sign(this.clip.y) + e[9]) / e[5];
    this.q.z = -1.0;
    this.q.w = (1.0 + e[10]) / e[14];
    this.clip.multiplyScalar(2.0 / this.clip.dot(this.q));
    e[2] = this.clip.x;
    e[6] = this.clip.y;
    e[10] = this.clip.z + 1.0;
    e[14] = this.clip.w;
    c.projectionMatrixInverse.copy(pm).invert();

    const prevRT = renderer.getRenderTarget();
    const prevShadow = renderer.shadowMap.enabled;
    renderer.shadowMap.enabled = false;
    reflUniforms.uReflOn.value = 0; // roads never reflect themselves recursively
    reflUniforms.tRefl.value = DUMMY;
    reflUniforms.tReflNode.value = DUMMY;
    renderer.setRenderTarget(this.rt);
    renderer.clear();
    renderer.render(scene, c);
    renderer.setRenderTarget(prevRT);
    renderer.shadowMap.enabled = prevShadow;
    reflUniforms.tRefl.value = this.rt.texture;
    reflUniforms.tReflNode.value = this.rt.texture;
  }
}

/** Materials that take the city probe as their own envMap (paint, chrome, glass). The probe never
 *  becomes scene.environment, so diffuse lighting can't feed back into itself. */
export const probeMaterials = new Set<THREE.MeshStandardMaterial | THREE.MeshStandardNodeMaterial>();

/** Captures the city around the player into a CubeRenderTarget, one face per frame, then prefilters
 *  it with WebGPU PMREMGenerator so car paint, chrome, and glass mirror the live street. */
export class CityProbe {
  cube: THREE.CubeRenderTarget;
  cams: THREE.PerspectiveCamera[] = [];
  private face = -1;
  private timer = 0;
  private pmrem: THREE.PMREMGenerator;
  envRT: THREE.RenderTarget | null = null;
  onReady: (t: THREE.Texture) => void = () => {};

  constructor(renderer: THREE.WebGPURenderer, size: number, public interval = 4) {
    this.cube = new THREE.CubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false });
    this.pmrem = new THREE.PMREMGenerator(renderer);
    const dirs: [number[], number[]][] = [
      [[1, 0, 0], [0, -1, 0]],
      [[-1, 0, 0], [0, -1, 0]],
      [[0, 1, 0], [0, 0, 1]],
      [[0, -1, 0], [0, 0, -1]],
      [[0, 0, 1], [0, -1, 0]],
      [[0, 0, -1], [0, -1, 0]],
    ];
    for (const [d, u] of dirs) {
      const c = new THREE.PerspectiveCamera(90, 1, 0.5, 600);
      c.up.set(u[0], u[1], u[2]);
      c.lookAt(d[0], d[1], d[2]);
      c.layers.set(0);
      this.cams.push(c);
    }
  }

  /** Returns true while a capture is in progress. */
  update(dt: number, renderer: THREE.WebGPURenderer, scene: THREE.Scene, at: THREE.Vector3, force = false) {
    if (this.face < 0) {
      this.timer -= dt;
      if (this.timer > 0 && !force) return false;
      this.face = 0;
      this.timer = this.interval;
      for (const c of this.cams) {
        c.position.copy(at);
        c.updateMatrixWorld();
      }
    }
    const prev = renderer.getRenderTarget();
    const prevShadow = renderer.shadowMap.enabled;
    renderer.shadowMap.enabled = false;
    const prevRefl = reflUniforms.uReflOn.value;
    reflUniforms.uReflOn.value = 0;
    const steps = force ? 6 : 1;
    for (let i = 0; i < steps && this.face < 6; i++, this.face++) {
      renderer.setRenderTarget(this.cube, this.face);
      renderer.clear();
      renderer.render(scene, this.cams[this.face]);
    }
    renderer.setRenderTarget(prev);
    renderer.shadowMap.enabled = prevShadow;
    reflUniforms.uReflOn.value = prevRefl;

    if (this.face >= 6) {
      this.face = -1;
      const old = this.envRT;
      this.envRT = this.pmrem.fromCubemap(this.cube.texture);
      this.onReady(this.envRT.texture);
      for (const m of probeMaterials) {
        if (m.envMap !== this.envRT.texture) {
          m.envMap = this.envRT.texture;
          m.needsUpdate = m.version === 0;
        }
      }
      old?.dispose();
    }
    return true;
  }

  dispose() {
    this.cube.dispose();
    this.envRT?.dispose();
    this.pmrem.dispose();
  }
}

/** Live rear-facing mirror render target for first-person 1954 car cockpits. */
export class RearMirror {
  rt: THREE.RenderTarget;
  cam = new THREE.PerspectiveCamera(44, 2.8, 0.5, 220);
  private frame = 0;

  constructor(width = 320, height = 112) {
    this.rt = new THREE.RenderTarget(width, height, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      samples: 0,
    });
    this.cam.layers.set(0);
    mirrorUniforms.tMirror.value = this.rt.texture;
  }

  render(
    renderer: THREE.WebGPURenderer,
    scene: THREE.Scene,
    pos: THREE.Vector3,
    quat: THREE.Quaternion,
    hideObj: THREE.Object3D | null,
    force = false,
  ) {
    this.frame++;
    if (!force && this.frame > 1 && (this.frame % 2) !== 0) return;

    // Position rear-facing camera near rear deck/roofline looking straight back along vehicle -Z
    const back = new THREE.Vector3(0, 0, -1).applyQuaternion(quat);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quat);
    const origin = pos.clone().addScaledVector(up, 1.38).addScaledVector(back, 0.45);
    this.cam.position.copy(origin);
    this.cam.up.copy(up);
    this.cam.lookAt(origin.clone().addScaledVector(back, 24).add(new THREE.Vector3(0, -0.35, 0)));
    this.cam.updateMatrixWorld();

    const prevRT = renderer.getRenderTarget();
    const prevShadow = renderer.shadowMap.enabled;
    const prevVis = hideObj ? hideObj.visible : true;
    if (hideObj) hideObj.visible = false;
    renderer.shadowMap.enabled = false;
    const prevRefl = reflUniforms.uReflOn.value;
    reflUniforms.uReflOn.value = 0;

    renderer.setRenderTarget(this.rt);
    renderer.clear();
    renderer.render(scene, this.cam);

    renderer.setRenderTarget(prevRT);
    renderer.shadowMap.enabled = prevShadow;
    reflUniforms.uReflOn.value = prevRefl;
    if (hideObj) hideObj.visible = prevVis;
    mirrorUniforms.tMirror.value = this.rt.texture;
    mirrorUniforms.uMirrorOn.value = 1;
  }

  dispose() {
    this.rt.dispose();
    mirrorUniforms.tMirror.value = MIRROR_STATIC;
    mirrorUniforms.uMirrorOn.value = 0;
  }
}

