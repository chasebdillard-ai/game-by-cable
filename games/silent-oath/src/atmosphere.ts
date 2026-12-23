import * as THREE from 'three';

// Atmosphere and wet-street reflections.
//
// 1. Height fog: three's exponential fog is replaced (globally, through the shader chunks) by fog
//    integrated along the view ray with density falling off with altitude, so streets sit in haze
//    while rooftops and the skyline rise out of it. Uses only built-in uniforms, so every material
//    (including instanced and skinned ones) picks it up.
// 2. Planar reflection: on High/Ultra, a half-resolution mirrored render of the city across the
//    road plane, sampled by wet road materials (see materials.ts) with ripple distortion.

export const FOG_FALLOFF = 0.035; // 1/m

THREE.ShaderChunk.fog_pars_vertex = `
#ifdef USE_FOG
  varying float vFogDepth;
  varying vec3 vFogWorld;
#endif`;
THREE.ShaderChunk.fog_vertex = `
#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  vFogWorld = transpose(mat3(viewMatrix)) * (mvPosition.xyz - viewMatrix[3].xyz);
#endif`;
THREE.ShaderChunk.fog_pars_fragment = `
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  varying vec3 vFogWorld;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
#endif`;
THREE.ShaderChunk.fog_fragment = `
#ifdef USE_FOG
  #ifdef FOG_EXP2
    vec3 soRd = vFogWorld - cameraPosition;
    float soDist = length(soRd);
    float soK = ${FOG_FALLOFF.toFixed(4)};
    float soH0 = max(cameraPosition.y, 0.0);
    float soDh = soRd.y;
    float soInteg = abs(soDh) > 0.05 ? (exp(-soK * soH0) - exp(-soK * (soH0 + soDh))) / (soK * soDh) : exp(-soK * soH0);
    float soOd = fogDensity * soDist * clamp(soInteg, 0.0, 1.0);
    float fogFactor = 1.0 - exp(-soOd * soOd * 1.15 - soOd * 0.12);
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`;

/** Shared uniforms for wet-road reflections. */
export const reflUniforms = {
  tRefl: { value: null as THREE.Texture | null },
  uReflOn: { value: 0 },
  uReflRes: { value: new THREE.Vector2(1, 1) },
};

const DUMMY = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); DUMMY.needsUpdate = true;
export const LAYER_FX = 1; // particles, rain, snow: excluded from reflections and env captures

export class PlanarReflection {
  rt: THREE.WebGLRenderTarget;
  cam = new THREE.PerspectiveCamera();
  private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private clip = new THREE.Vector4();
  private q = new THREE.Vector4();
  constructor(public scale = 0.5) {
    this.rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 0 });
    reflUniforms.tRefl.value = this.rt.texture;
    this.cam.layers.set(0);
  }
  resize(w: number, h: number) { const rw = Math.max(1, Math.round(w * this.scale)), rh = Math.max(1, Math.round(h * this.scale)); this.rt.setSize(rw, rh); reflUniforms.uReflRes.value.set(w, h); }
  dispose() { this.rt.dispose(); reflUniforms.tRefl.value = null; reflUniforms.uReflOn.value = 0; }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, planeY: number) {
    // mirror the camera across y = planeY
    const c = this.cam;
    c.copy(camera, false); c.layers.set(0);
    c.position.copy(camera.position); c.position.y = 2 * planeY - camera.position.y;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    fwd.y = -fwd.y; up.y = -up.y;
    c.up.copy(up);
    c.lookAt(c.position.clone().add(fwd));
    c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    c.projectionMatrix.copy(camera.projectionMatrix);
    // oblique near plane = the reflection plane (Lengyel), so nothing below the road leaks in
    this.plane.set(new THREE.Vector3(0, 1, 0), -planeY);
    this.plane.applyMatrix4(c.matrixWorldInverse);
    this.clip.set(this.plane.normal.x, this.plane.normal.y, this.plane.normal.z, this.plane.constant);
    const pm = c.projectionMatrix, e = pm.elements;
    this.q.x = (Math.sign(this.clip.x) + e[8]) / e[0];
    this.q.y = (Math.sign(this.clip.y) + e[9]) / e[5];
    this.q.z = -1.0;
    this.q.w = (1.0 + e[10]) / e[14];
    this.clip.multiplyScalar(2.0 / this.clip.dot(this.q));
    e[2] = this.clip.x; e[6] = this.clip.y; e[10] = this.clip.z + 1.0; e[14] = this.clip.w;
    c.projectionMatrixInverse.copy(pm).invert();
    const prevRT = renderer.getRenderTarget();
    const prevShadow = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    reflUniforms.uReflOn.value = 0; // roads don't reflect themselves recursively
    reflUniforms.tRefl.value = DUMMY; // and never sample the target being drawn
    renderer.setRenderTarget(this.rt);
    renderer.clear();
    renderer.render(scene, c);
    renderer.setRenderTarget(prevRT);
    renderer.shadowMap.autoUpdate = prevShadow;
    reflUniforms.tRefl.value = this.rt.texture;
  }
}

/** Materials that take the city probe as their own envMap (paint, chrome, glass). The probe never
 *  becomes scene.environment, so diffuse lighting can't feed back into itself. */
export const probeMaterials = new Set<THREE.MeshStandardMaterial>();

/** Captures the city around the player into a cube map, one face per frame, then prefilters it
 *  into the scene environment (reflections on cars, glass and wet paint pick up the real street). */
export class CityProbe {
  cube: THREE.WebGLCubeRenderTarget;
  cams: THREE.PerspectiveCamera[] = [];
  private face = -1;
  private timer = 0;
  private pmrem: THREE.PMREMGenerator;
  envRT: THREE.WebGLRenderTarget | null = null;
  onReady: (t: THREE.Texture) => void = () => {};
  constructor(renderer: THREE.WebGLRenderer, size: number, public interval = 4) {
    this.cube = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false });
    this.pmrem = new THREE.PMREMGenerator(renderer);
    const dirs: [number[], number[]][] = [[[1, 0, 0], [0, -1, 0]], [[-1, 0, 0], [0, -1, 0]], [[0, 1, 0], [0, 0, 1]], [[0, -1, 0], [0, 0, -1]], [[0, 0, 1], [0, -1, 0]], [[0, 0, -1], [0, -1, 0]]];
    for (const [d, u] of dirs) {
      const c = new THREE.PerspectiveCamera(90, 1, 0.5, 600);
      c.up.set(u[0], u[1], u[2]); c.lookAt(d[0], d[1], d[2]); c.layers.set(0);
      this.cams.push(c);
    }
  }
  /** Returns true while a capture is in progress. */
  update(dt: number, renderer: THREE.WebGLRenderer, scene: THREE.Scene, at: THREE.Vector3, force = false) {
    if (this.face < 0) { this.timer -= dt; if (this.timer > 0 && !force) return false; this.face = 0; this.timer = this.interval; for (const c of this.cams) { c.position.copy(at); c.updateMatrixWorld(); } }
    const prev = renderer.getRenderTarget();
    const prevShadow = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
    const prevRefl = reflUniforms.uReflOn.value; reflUniforms.uReflOn.value = 0;
    const steps = force ? 6 : 1;
    for (let i = 0; i < steps && this.face < 6; i++, this.face++) {
      renderer.setRenderTarget(this.cube, this.face);
      renderer.clear();
      renderer.render(scene, this.cams[this.face]);
    }
    renderer.setRenderTarget(prev); renderer.shadowMap.autoUpdate = prevShadow; reflUniforms.uReflOn.value = prevRefl;
    if (this.face >= 6) {
      this.face = -1;
      const old = this.envRT;
      this.envRT = this.pmrem.fromCubemap(this.cube.texture);
      this.onReady(this.envRT.texture);
      for (const m of probeMaterials) { if (m.envMap !== this.envRT.texture) { m.envMap = this.envRT.texture; m.needsUpdate = m.version === 0; } }
      old?.dispose();
    }
    return true;
  }
  dispose() { this.cube.dispose(); this.envRT?.dispose(); this.pmrem.dispose(); }
}
