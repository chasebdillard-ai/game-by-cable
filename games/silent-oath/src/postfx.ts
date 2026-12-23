import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

// Screen-space ambient occlusion for the High and Ultra tiers. Half-resolution AO from the scene
// depth buffer (normals reconstructed from depth), a depth-aware blur, then a multiply over the
// lit colour. Written for three r188, whose examples no longer ship an AO pass for WebGL.

const AOShader = {
  uniforms: {
    tDepth: { value: null as THREE.Texture | null },
    uProjInv: { value: new THREE.Matrix4() },
    uProj: { value: new THREE.Matrix4() },
    uRadius: { value: 0.75 },
    uIntensity: { value: 1.25 },
    uSize: { value: new THREE.Vector2(1, 1) },
    uFrame: { value: 0 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: /* glsl */`
    precision highp float;
    uniform sampler2D tDepth; uniform mat4 uProjInv; uniform mat4 uProj; uniform float uRadius; uniform float uIntensity; uniform vec2 uSize; uniform float uFrame;
    varying vec2 vUv;
    vec3 viewPos(vec2 uv){ float d = texture2D(tDepth, uv).x; vec4 p = uProjInv * vec4(uv*2.0-1.0, d*2.0-1.0, 1.0); return p.xyz / p.w; }
    float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
    void main(){
      float d = texture2D(tDepth, vUv).x;
      if (d >= 0.99999) { gl_FragColor = vec4(1.0); return; }
      vec3 P = viewPos(vUv);
      vec2 px = 1.0 / uSize;
      vec3 pr = viewPos(vUv + vec2(px.x, 0.0)), pl = viewPos(vUv - vec2(px.x, 0.0));
      vec3 pu = viewPos(vUv + vec2(0.0, px.y)), pd = viewPos(vUv - vec2(0.0, px.y));
      vec3 dx = abs(pr.z - P.z) < abs(P.z - pl.z) ? pr - P : P - pl;
      vec3 dy = abs(pu.z - P.z) < abs(P.z - pd.z) ? pu - P : P - pd;
      vec3 N = normalize(cross(dx, dy));
      float rot = ign(gl_FragCoord.xy + uFrame * 5.588) * 6.2831853;
      float occ = 0.0; const int S = 12;
      float rad = uRadius * clamp(-P.z / 6.0, 0.6, 2.5);
      for (int i = 0; i < S; i++) {
        float fi = float(i);
        float a = rot + fi * 2.39996323;
        float r = sqrt((fi + 0.5) / float(S));
        vec3 t = normalize(abs(N.y) < 0.99 ? cross(N, vec3(0,1,0)) : cross(N, vec3(1,0,0)));
        vec3 b = cross(N, t);
        float h = 0.25 + 0.75 * fract(fi * 0.618 + rot);
        vec3 dir = normalize((t * cos(a) + b * sin(a)) * r + N * h);
        vec3 S3 = P + dir * rad * (0.3 + 0.7 * fract(fi * 0.371 + rot * 0.13));
        vec4 c = uProj * vec4(S3, 1.0); vec2 suv = c.xy / c.w * 0.5 + 0.5;
        if (suv.x < 0.0 || suv.x > 1.0 || suv.y < 0.0 || suv.y > 1.0) continue;
        float sz = viewPos(suv).z;
        float range = smoothstep(0.0, 1.0, rad / abs(P.z - sz));
        occ += (sz >= S3.z + 0.03 ? 1.0 : 0.0) * range;
      }
      float ao = clamp(1.0 - occ / float(S) * uIntensity, 0.0, 1.0);
      gl_FragColor = vec4(ao, ao, ao, 1.0);
    }`,
};

const BlurComposite = {
  uniforms: { tDiffuse: { value: null as THREE.Texture | null }, tAO: { value: null as THREE.Texture | null }, tDepth: { value: null as THREE.Texture | null }, uTexel: { value: new THREE.Vector2() }, uNear: { value: 0.1 }, uFar: { value: 1000 }, uStrength: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform sampler2D tAO; uniform sampler2D tDepth; uniform vec2 uTexel; uniform float uNear; uniform float uFar; uniform float uStrength; varying vec2 vUv;
    float lin(float d){ float z = d * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
    void main(){
      vec4 col = texture2D(tDiffuse, vUv);
      float d0 = lin(texture2D(tDepth, vUv).x);
      float sum = 0.0, wsum = 0.0;
      for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) {
        vec2 o = vec2(float(x), float(y)) * uTexel;
        float w = 1.0 / (1.0 + abs(lin(texture2D(tDepth, vUv + o).x) - d0) * 8.0);
        sum += texture2D(tAO, vUv + o).r * w; wsum += w;
      }
      float ao = sum / max(wsum, 1e-4);
      col.rgb *= mix(1.0, ao, uStrength);
      gl_FragColor = col;
    }`,
};

export class AOPass extends Pass {
  private aoRT: THREE.WebGLRenderTarget;
  private aoQuad: FullScreenQuad; private compQuad: FullScreenQuad;
  private aoMat: THREE.ShaderMaterial; private compMat: THREE.ShaderMaterial;
  frame = 0;
  constructor(private camera: THREE.PerspectiveCamera, public scale = 0.5) {
    super();
    this.aoRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.UnsignedByteType, depthBuffer: false });
    this.aoMat = new THREE.ShaderMaterial({ ...AOShader, uniforms: THREE.UniformsUtils.clone(AOShader.uniforms), depthTest: false, depthWrite: false });
    this.compMat = new THREE.ShaderMaterial({ ...BlurComposite, uniforms: THREE.UniformsUtils.clone(BlurComposite.uniforms), depthTest: false, depthWrite: false });
    this.aoQuad = new FullScreenQuad(this.aoMat); this.compQuad = new FullScreenQuad(this.compMat);
  }
  setCamera(c: THREE.PerspectiveCamera) { this.camera = c; }
  setSize(w: number, h: number) {
    const aw = Math.max(1, Math.round(w * this.scale)), ah = Math.max(1, Math.round(h * this.scale));
    this.aoRT.setSize(aw, ah);
    this.aoMat.uniforms.uSize.value.set(aw, ah);
    this.compMat.uniforms.uTexel.value.set(1 / aw, 1 / ah);
  }
  render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget) {
    const depth = readBuffer.depthTexture; if (!depth) return;
    const u = this.aoMat.uniforms;
    u.tDepth.value = depth; u.uProj.value.copy(this.camera.projectionMatrix); u.uProjInv.value.copy(this.camera.projectionMatrixInverse); u.uFrame.value = (this.frame++ % 64);
    renderer.setRenderTarget(this.aoRT); this.aoQuad.render(renderer);
    const c = this.compMat.uniforms;
    c.tDiffuse.value = readBuffer.texture; c.tAO.value = this.aoRT.texture; c.tDepth.value = depth; c.uNear.value = this.camera.near; c.uFar.value = this.camera.far;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.compQuad.render(renderer);
  }
  dispose() { this.aoRT.dispose(); this.aoMat.dispose(); this.compMat.dispose(); this.aoQuad.dispose(); this.compQuad.dispose(); }
}
