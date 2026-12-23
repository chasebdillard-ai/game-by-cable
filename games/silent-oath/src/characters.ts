import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { loadingManager } from './materials';
import { IS_PHONE } from './render';

// Realistic people: Microsoft Rocketbox avatars (MIT licence; see ASSETS.md), real-world proportions
// and scanned-style faces, driven by Rocketbox motion-capture clips (walk, run, idles, talking
// gestures, sitting). Punch, hit, jump and death come from the older CC0 rig, retargeted at load
// onto the same Biped skeleton. Gameplay code still asks for the old role keys (Suit_Male, ...),
// each of which maps to a pool of period-plausible avatars.
export type CharKey = 'Suit_Male' | 'OldClassy_Male' | 'Worker_Male' | 'Casual_Male' | 'Suit_Female' | 'OldClassy_Female' | 'Casual2_Female' | 'Cop' | 'Renzo';
export const CHAR_KEYS: CharKey[] = ['Suit_Male', 'OldClassy_Male', 'Worker_Male', 'Casual_Male', 'Suit_Female', 'OldClassy_Female', 'Casual2_Female', 'Cop', 'Renzo'];

const POOLS: Record<CharKey, string[]> = {
  Renzo: ['Business_Male_01'],
  Suit_Male: ['Business_Male_02', 'Business_Male_04', 'Business_Male_05', 'Business_Male_03'],
  OldClassy_Male: ['Business_Male_03', 'Male_Adult_03', 'Male_Adult_02'],
  Worker_Male: ['Delivery_Male_01', 'Male_Adult_14', 'Male_Adult_02'],
  Casual_Male: ['Male_Adult_02', 'Male_Adult_14', 'Male_Adult_03'],
  Suit_Female: ['Business_Female_01', 'Business_Female_03'],
  OldClassy_Female: ['Business_Female_03', 'Female_Adult_04'],
  Casual2_Female: ['Female_Adult_11', 'Female_Adult_09', 'Female_Adult_04'],
  Cop: ['Pilot_Male_01'],
};
const FEMALE = (k: CharKey) => k.includes('Female');
const BASE = import.meta.env.BASE_URL + 'people/';

const avatars = new Map<string, { scene: THREE.Object3D; mats: Record<string, THREE.Material> }>();
const clips = { m: new Map<string, THREE.AnimationClip>(), f: new Map<string, THREE.AnimationClip>() };
let actionClips = new Map<string, THREE.AnimationClip>(); // retargeted Punch/Hit/Jump/Death
const texLoader = new THREE.TextureLoader(loadingManager);

function tex(url: string, srgb: boolean) {
  const t = texLoader.load(url);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function makeMats(name: string): Record<string, THREE.Material> {
  const d = BASE + name + '/';
  const part = (p: 'body' | 'head') => new THREE.MeshStandardMaterial({
    name: p, map: tex(`${d}${p}_color.webp`, true), normalMap: IS_PHONE ? null : tex(`${d}${p}_normal.webp`, false),
    roughnessMap: tex(`${d}${p}_rough.webp`, false), roughness: 1, metalness: 0,
  });
  const body = part('body'), head = part('head');
  // skin: a touch of warmth in the shadows and a softer specular falloff
  head.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.rgb += diffuseColor.rgb * vec3(0.045, 0.012, 0.004);'); };
  const opacity = new THREE.MeshStandardMaterial({ name: 'opacity', map: tex(`${d}opacity.webp`, true), alphaTest: 0.45, transparent: false, side: THREE.DoubleSide, roughness: 0.7, metalness: 0 });
  return { body, head, opacity };
}

function clipFromJson(c: { key: string; d: number; tracks: { n: string; t: number[]; v: number[] }[] }) {
  const tracks: THREE.KeyframeTrack[] = [];
  for (const tr of c.tracks) {
    if (!tr.n.startsWith('Bip01')) continue;
    if (tr.n.endsWith('.quaternion')) tracks.push(new THREE.QuaternionKeyframeTrack(tr.n, tr.t, tr.v));
    else if (tr.n.endsWith('.position')) {
      // in-place: remove the forward travel (keep the bob and a little sway)
      const v = tr.v.slice(); const n = v.length / 3;
      if (n > 1) for (const ax of [0, 2]) { const a = v[ax], b = v[(n - 1) * 3 + ax]; for (let i = 0; i < n; i++) v[i * 3 + ax] -= a + (b - a) * (i / (n - 1)); }
      tracks.push(new THREE.VectorKeyframeTrack(tr.n, tr.t, v));
    }
  }
  return new THREE.AnimationClip(c.key, c.d, tracks);
}

/** Retarget the CC0 rig's action clips (punch, hit, jump, death) onto the Biped skeleton.
 * Per frame: target world rotation = (source world rotation x source rest^-1) x target rest, in a
 * shared frame where both rigs face +Z; the hips' height change is scaled by leg length. */
function retargetActions(src: GLTF, tgtScene: THREE.Object3D) {
  const names: Record<string, string> = {
    Bip01_Pelvis: 'Hips', Bip01_Spine: 'Abdomen', Bip01_Spine2: 'Torso', Bip01_Neck: 'Neck', Bip01_Head: 'Head',
    Bip01_L_Clavicle: 'ShoulderL', Bip01_L_UpperArm: 'UpperArmL', Bip01_L_Forearm: 'LowerArmL', Bip01_L_Hand: 'FistL',
    Bip01_R_Clavicle: 'ShoulderR', Bip01_R_UpperArm: 'UpperArmR', Bip01_R_Forearm: 'LowerArmR', Bip01_R_Hand: 'FistR',
    Bip01_L_Thigh: 'UpperLegL', Bip01_L_Calf: 'LowerLegL', Bip01_L_Foot: 'FootL',
    Bip01_R_Thigh: 'UpperLegR', Bip01_R_Calf: 'LowerLegR', Bip01_R_Foot: 'FootR',
  };
  const sRoot = SkeletonUtils.clone(src.scene); const tWrap = new THREE.Group(); const tRoot = SkeletonUtils.clone(tgtScene); tWrap.add(tRoot);
  const bonesOf = (o: THREE.Object3D) => { const m = new Map<string, THREE.Bone>(); o.traverse((b) => { if ((b as THREE.Bone).isBone) m.set(b.name, b as THREE.Bone); }); return m; };
  const sB = bonesOf(sRoot), tB = bonesOf(tRoot);
  const restPose = (o: THREE.Object3D) => o.traverse((m) => { if ((m as THREE.SkinnedMesh).isSkinnedMesh) (m as THREE.SkinnedMesh).skeleton.pose(); });
  restPose(sRoot); restPose(tRoot); sRoot.updateMatrixWorld(true); tWrap.updateMatrixWorld(true);
  const wq = (b: THREE.Object3D) => b.getWorldQuaternion(new THREE.Quaternion());
  const sRest = new Map<string, THREE.Quaternion>(), tRest = new Map<string, THREE.Quaternion>();
  for (const [t, sN] of Object.entries(names)) { const sb = sB.get(sN), tb = tB.get(t); if (sb && tb) { sRest.set(t, wq(sb).invert()); tRest.set(t, wq(tb)); } }
  const tRestLocal = new Map<string, THREE.Quaternion>(); for (const [n, b] of tB) tRestLocal.set(n, b.quaternion.clone());
  const sHip = sB.get('Hips')!, tHipRoot = tRoot.getObjectByName('Bip01')!, tPelvis = tB.get('Bip01_Pelvis')!;
  if (!sHip || !tHipRoot || !tPelvis) return;
  const sHip0 = sHip.getWorldPosition(new THREE.Vector3()), tHip0 = tPelvis.getWorldPosition(new THREE.Vector3());
  const ratio = tHip0.y / Math.max(1e-3, sHip0.y);
  const bip0 = tHipRoot.position.clone();
  const order: THREE.Bone[] = []; tRoot.traverse((b) => { if ((b as THREE.Bone).isBone) order.push(b as THREE.Bone); });
  const want: Record<string, string> = { Punch: 'SwordSlash', Hit: 'RecieveHit', Jump: 'Jump' };
  for (const [k, n] of Object.entries(want)) {
    const clip = src.animations.find((a) => a.name === n); if (!clip) continue;
    const mixer = new THREE.AnimationMixer(sRoot); const act = mixer.clipAction(clip); act.play();
    const fps = 30, frames = Math.max(2, Math.round(clip.duration * fps) + 1);
    const times: number[] = []; const q: Record<string, number[]> = {}; const pos: number[] = [];
    for (const t of Object.keys(names)) q[t] = [];
    for (let f = 0; f < frames; f++) {
      const time = Math.min(clip.duration, f / fps); times.push(time);
      mixer.setTime(time); sRoot.updateMatrixWorld(true);
      for (const [nm, b] of tB) b.quaternion.copy(tRestLocal.get(nm)!);
      // hips travel: vertical scaled, horizontal kept small
      const d = sHip.getWorldPosition(new THREE.Vector3()).sub(sHip0).multiplyScalar(ratio);
      const par = tHipRoot.parent!; par.updateMatrixWorld(true);
      const local = d.clone().applyQuaternion(wq(par).invert()).divide(par.getWorldScale(new THREE.Vector3()));
      tHipRoot.position.copy(bip0).add(local); pos.push(tHipRoot.position.x, tHipRoot.position.y, tHipRoot.position.z);
      tWrap.updateMatrixWorld(true);
      for (const b of order) {
        const sN = names[b.name]; const sb = sN && sB.get(sN);
        if (sb && sRest.has(b.name)) {
          const w = wq(sb).multiply(sRest.get(b.name)!).multiply(tRest.get(b.name)!);
          const pw = wq(b.parent!); b.quaternion.copy(pw.invert().multiply(w));
          b.updateMatrixWorld(true);
          q[b.name].push(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
        }
      }
    }
    const tracks: THREE.KeyframeTrack[] = [new THREE.VectorKeyframeTrack('Bip01.position', times, pos)];
    for (const [t, v] of Object.entries(q)) if (v.length) tracks.push(new THREE.QuaternionKeyframeTrack(`${t}.quaternion`, times, v));
    actionClips.set(k, new THREE.AnimationClip(k, clip.duration, tracks));
    mixer.stopAllAction();
  }
}

export async function loadCharacters(keys: CharKey[] = CHAR_KEYS) {
  const loader = new GLTFLoader(loadingManager);
  const want = new Set<string>();
  for (const k of keys) { const pool = POOLS[k]; (IS_PHONE ? pool.slice(0, 1) : pool).forEach((a) => want.add(a)); }
  const [am, af] = await Promise.all([fetch(BASE + 'anims_m.json').then((r) => r.json()), fetch(BASE + 'anims_f.json').then((r) => r.json())]);
  for (const c of am) clips.m.set(c.key, clipFromJson(c));
  for (const c of af) clips.f.set(c.key, clipFromJson(c));
  await Promise.all([...want].map(async (a) => {
    const g = await loader.loadAsync(`${BASE}${a}/${a}.glb`);
    avatars.set(a, { scene: g.scene, mats: makeMats(a) });
  }));
  try {
    const src = await loader.loadAsync(`${import.meta.env.BASE_URL}models/Suit_Male.glb`);
    const anyAv = avatars.values().next().value;
    if (anyAv) retargetActions(src, SkeletonUtils.clone(anyAv.scene));
  } catch (e) { console.warn('action clips unavailable', e); }
}

export type Anim = 'Idle' | 'Walk' | 'Run' | 'Jump' | 'Punch' | 'Hit' | 'Death' | 'Sit' | 'Talk' | 'Listen' | 'Angry' | 'Crouch' | 'Look';
const ONE_SHOT: Anim[] = ['Jump', 'Punch', 'Hit', 'Death'];
let variantSeq = 0;

export class CharacterModel {
  root = new THREE.Group();
  model: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions = new Map<Anim, THREE.AnimationAction>();
  current: Anim | null = null;
  head: THREE.Bone | null = null;
  jaw: THREE.Bone | null = null;
  hat: THREE.Group | null = null;
  materials = new Map<string, THREE.MeshStandardMaterial>();
  avatar: string;
  /** Set while the character is speaking: the jaw moves. */
  talking = false;
  private talkT = 0;
  private oneShot: Anim | null = null;

  constructor(key: CharKey, opts: { hat?: boolean; castShadow?: boolean; variant?: string } = {}) {
    const pool = POOLS[key].filter((a) => avatars.has(a));
    const name = opts.variant && avatars.has(opts.variant) ? opts.variant : pool[variantSeq++ % Math.max(1, pool.length)] || [...avatars.keys()][0];
    const av = avatars.get(name);
    if (!av) throw new Error('character not loaded ' + key);
    this.avatar = name;
    this.model = SkeletonUtils.clone(av.scene);
    this.root.add(this.model);
    this.model.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (m.isMesh) {
        m.castShadow = opts.castShadow !== false; m.receiveShadow = true; m.frustumCulled = false;
        const mats = (Array.isArray(m.material) ? m.material : [m.material]).map((mm) => av.mats[mm.name] || av.mats.body);
        m.material = Array.isArray(m.material) ? mats : mats[0];
        for (const mm of mats) this.materials.set(mm.name, mm as THREE.MeshStandardMaterial);
      }
      if ((o as THREE.Bone).isBone && o.name === 'Bip01_Head') this.head = o as THREE.Bone;
      if ((o as THREE.Bone).isBone && o.name === 'Bip01_MJaw') this.jaw = o as THREE.Bone;
    });
    this.mixer = new THREE.AnimationMixer(this.model);
    const set = FEMALE(key) ? clips.f : clips.m;
    const pick = (k: string) => set.get(k) || clips.m.get(k);
    const map: [Anim, THREE.AnimationClip | undefined][] = [
      ['Idle', pick('Idle')], ['Walk', pick('Walk')], ['Run', pick('Run')], ['Sit', pick('Sit')], ['Talk', pick('Talk')],
      ['Listen', pick('Listen')], ['Angry', pick('Angry')], ['Crouch', pick('Crouch')], ['Look', pick('Look')],
      ['Punch', actionClips.get('Punch')], ['Hit', actionClips.get('Hit')], ['Jump', actionClips.get('Jump')], ['Death', actionClips.get('Hit')],
    ];
    for (const [k, clip] of map) {
      if (!clip) continue;
      const act = this.mixer.clipAction(clip);
      if (ONE_SHOT.includes(k)) { act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true; }
      this.actions.set(k, act);
    }
    this.mixer.addEventListener('finished', (e) => { if ((e as any).action === this.actions.get(this.oneShot!)) { const was = this.oneShot; this.oneShot = null; if (was !== 'Death') this.play('Idle', 0.2); } });
    this.play('Idle', 0);
    // desync crowds: start idles and walks at a random phase
    for (const a of this.actions.values()) a.time = Math.random() * a.getClip().duration;
    this.mixer.update(0);
    if (opts.hat && this.head) this.addHat();
  }

  addHat(color = 0x2a2522) {
    // 1950s fedora: snap brim curled up at the back, tapered crown with a centre dent and pinch, grosgrain band
    const hat = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.9, side: THREE.DoubleSide });
    const brimG = new THREE.RingGeometry(0.095, 0.168, 40, 2);
    const bp = brimG.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), y = bp.getY(i); const r = Math.hypot(x, y); const ang = Math.atan2(y, x); const edge = (r - 0.095) / 0.073; bp.setZ(i, edge * edge * (0.012 + 0.03 * Math.max(0, Math.sin(ang)) - 0.012 * Math.max(0, -Math.sin(ang)))); bp.setX(i, x * 1.0); bp.setY(i, y * 1.12); }
    brimG.rotateX(-Math.PI / 2); brimG.computeVertexNormals();
    const brim = new THREE.Mesh(brimG, mat);
    const crownG = new THREE.CylinderGeometry(0.078, 0.1, 0.115, 32, 4, false);
    const cp = crownG.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i); cp.setZ(i, z * 1.14); if (y > 0.05) { const pinch = Math.max(0, z) / 0.1; cp.setX(i, x * (1 - 0.18 * pinch)); } }
    crownG.translate(0, 0.0575, 0); crownG.computeVertexNormals();
    const crown = new THREE.Mesh(crownG, mat);
    const dent = new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 8, 0, Math.PI * 2, 0, 0.9), mat); dent.scale.set(0.9, 0.25, 1.25); dent.position.y = 0.112; dent.rotation.x = Math.PI;
    const topM = new THREE.Mesh(new THREE.CircleGeometry(0.08, 24), mat); topM.rotation.x = -Math.PI / 2; topM.scale.set(1, 1.14, 1); topM.position.y = 0.113;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.1015, 0.1015, 0.024, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0x0e0d0c, roughness: 0.55, side: THREE.DoubleSide })); band.scale.set(1, 1, 1.14); band.position.y = 0.013;
    hat.add(brim, crown, dent, topM, band);
    hat.rotation.z = 0.05; // a slight rake
    hat.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true; });
    this.root.updateMatrixWorld(true);
    const head = this.head!;
    const hp = head.getWorldPosition(new THREE.Vector3());
    const box = new THREE.Box3(); const v = new THREE.Vector3();
    this.model.traverse((o) => {
      const sm = o as THREE.SkinnedMesh;
      if (!sm.isSkinnedMesh) return;
      const pos = sm.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i += 2) { sm.getVertexPosition(i, v); v.applyMatrix4(sm.matrixWorld); if (Math.abs(v.x - hp.x) < 0.14 && Math.abs(v.z - hp.z) < 0.14 && v.y > hp.y) box.expandByPoint(v); }
    });
    const top = box.isEmpty() ? hp.y + 0.2 : box.max.y;
    const crownP = new THREE.Vector3(hp.x, top - 0.075, hp.z + 0.006);
    const ws = head.getWorldScale(new THREE.Vector3());
    hat.position.copy(head.worldToLocal(crownP.clone()));
    const hq = head.getWorldQuaternion(new THREE.Quaternion()).invert();
    hat.quaternion.copy(hq.multiply(this.root.getWorldQuaternion(new THREE.Quaternion()))).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.06, 0, 0.04)));
    hat.scale.setScalar(1 / ws.x);
    head.add(hat);
    this.hat = hat;
  }

  /** Recolouring was for the flat-shaded rig; textured people keep their clothes (hair tint kept as a no-op). */
  setColor(_matName: string, _color: number) { /* textured avatars: outfits come from the avatar itself */ }

  play(a: Anim, fade = 0.2, timeScale = 1) {
    let act = this.actions.get(a);
    if (!act && (a === 'Talk' || a === 'Listen' || a === 'Angry' || a === 'Look' || a === 'Crouch')) act = this.actions.get('Idle');
    if (!act) return;
    if (this.oneShot && a !== this.oneShot && !ONE_SHOT.includes(a)) return;
    act.timeScale = timeScale;
    if (this.current === a && !(a === 'Punch' || a === 'Hit' || a === 'Jump')) return;
    const prev = this.current ? this.actions.get(this.current) : null;
    act.reset().setEffectiveWeight(1).fadeIn(fade).play();
    if (prev && prev !== act) prev.fadeOut(fade);
    this.current = a;
    if (ONE_SHOT.includes(a)) this.oneShot = a;
    if (a === 'Death') { this.fallT = 0; act.timeScale = 0.6; }
  }
  /** Falling down (no death clip on this rig): pivot over the heels onto the back. */
  private fallT = -1;
  standUp() { this.fallT = -1; this.model.rotation.x = 0; this.model.position.y = 0; }

  setSpeedScale(s: number) { if (this.current) { const a = this.actions.get(this.current); if (a && !this.oneShot) a.timeScale = s; } }
  get busy() { return this.oneShot !== null; }
  clearOneShot() { this.oneShot = null; this.standUp(); }
  update(dt: number) {
    this.mixer.update(dt);
    if (this.fallT >= 0) {
      this.fallT = Math.min(1, this.fallT + dt / 0.7);
      const e = this.fallT * this.fallT * (3 - 2 * this.fallT);
      const k = e < 1 ? e : 1;
      this.model.rotation.x = -k * Math.PI / 2 * (k > 0.97 ? 1 : 1 + 0.06 * Math.sin(k * Math.PI));
      this.model.position.y = 0.13 * k; this.model.position.z = -0.1 * k;
    }
    if (this.jaw && this.talking) { this.talkT += dt; const o = Math.max(0, Math.sin(this.talkT * 17) * 0.5 + Math.sin(this.talkT * 7.3) * 0.5); this.jaw.rotateZ(-o * 0.16); }
  }
}
