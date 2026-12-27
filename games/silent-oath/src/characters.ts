import * as THREE from 'three/webgpu';
import { vec3, materialColor, materialEmissive, attribute, select, float, uniform, uv, sin } from 'three/tsl';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { loadingManager } from './materials';
import { createGLTFLoader } from './assetLoader';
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
  Cop: ['Police_Male_03'],
};
export type HatStyle = 'none' | 'fedora' | 'flatcap' | 'panama';
export interface CastLook {
  variant: string;
  hatStyle: HatStyle;
  hatColor?: number;
  suitTint?: number;
  emissiveLift?: number;
}
export const CAST_VARIANTS: Record<string, string> = {
  Renzo: 'Business_Male_01',
  Gino: 'Male_Adult_02',
  Rosa: 'Business_Female_03',
  Fausto: 'Business_Male_03',
  'Don Aurelio': 'Male_Adult_03',
  'Teddy Silk': 'Business_Male_05',
  Tavi: 'Male_Adult_14',
  Nino: 'Business_Male_04',
  Bookkeeper: 'Male_Adult_03',
  'Vittorio Ferrante': 'Business_Male_02',
};
export const CAST_LOOKS: Record<string, CastLook> = {
  Renzo: { variant: 'Business_Male_01', hatStyle: 'fedora', hatColor: 0x3a322c },
  Gino: { variant: 'Male_Adult_02', hatStyle: 'none' },
  Rosa: { variant: 'Business_Female_03', hatStyle: 'none' },
  Fausto: { variant: 'Business_Male_03', hatStyle: 'fedora', hatColor: 0x5d646b, suitTint: 0x334766, emissiveLift: 0.08 },
  'Don Aurelio': { variant: 'Male_Adult_03', hatStyle: 'none', suitTint: 0x3f4738, emissiveLift: 0.06 },
  'Teddy Silk': { variant: 'Business_Male_05', hatStyle: 'none', suitTint: 0x7c202c, emissiveLift: 0.14 },
  Tavi: { variant: 'Male_Adult_14', hatStyle: 'flatcap', hatColor: 0x5c4632, suitTint: 0x5a6b54, emissiveLift: 0.08 },
  Nino: { variant: 'Business_Male_04', hatStyle: 'flatcap', hatColor: 0x3b4032, suitTint: 0x6b5239, emissiveLift: 0.10 },
  Bookkeeper: { variant: 'Male_Adult_03', hatStyle: 'panama', hatColor: 0xd8cba8, suitTint: 0x7a654a, emissiveLift: 0.10 },
  'Vittorio Ferrante': { variant: 'Business_Male_02', hatStyle: 'fedora', hatColor: 0x262220, suitTint: 0x2c4738, emissiveLift: 0.10 },
};
export const MALE_SUIT_PALETTE = [
  0x6b5842, // camel tweed
  0x3b4f6b, // slate navy
  0x4b5c42, // olive gabardine
  0x6e2b30, // oxblood burgundy
  0x8a7456, // warm tan wool
  0x4c4c52, // mid charcoal grey
  0x9a8d74, // summer linen sand
  0x3e5958, // coastal teal-grey
  0x6b4b38, // espresso brown
  0x595344, // moss taupe
];
export const HAT_COLORS: Record<Exclude<HatStyle, 'none'>, number[]> = {
  fedora: [0x3d352e, 0x5c5349, 0x6b563f, 0x3d4854, 0x454a3d, 0x736c62],
  flatcap: [0x4f4030, 0x3b4636, 0x3a4352, 0x5c5448, 0x664d36, 0x423a36],
  panama: [0xdfd3b4, 0xd4c59f, 0xcab88e],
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
  const part = (p: 'body' | 'head') => new THREE.MeshStandardNodeMaterial({
    name: p,
    map: tex(`${d}${p}_color.webp`, true),
    normalMap: IS_PHONE ? null : tex(`${d}${p}_normal.webp`, false),
    roughnessMap: tex(`${d}${p}_rough.webp`, false),
    // skin carries a soft oily sheen (lower roughness than fabric); wool and cotton stay matte
    roughness: p === 'head' ? 0.7 : 0.93,
    metalness: 0,
  });
  const body = part('body');
  const head = part('head');
  // Pure TSL skin subsurface warmth & soft brow/cheek wrap light (works on WebGPU & WebGL 2)
  head.emissiveNode = materialEmissive.add(materialColor.rgb.mul(vec3(0.072, 0.024, 0.011)));
  // Subtle wool/fabric micro-lift so dark suits keep tailoring folds visible in shadow
  body.emissiveNode = materialEmissive.add(materialColor.rgb.mul(vec3(0.018, 0.018, 0.022)));
  const opacity = new THREE.MeshStandardNodeMaterial({
    name: 'opacity',
    map: tex(`${d}opacity.webp`, true),
    alphaTest: 0.5,
    transparent: false,
    side: THREE.DoubleSide,
    roughness: 0.92,
    metalness: 0,
  });
  opacity.emissiveNode = materialEmissive.add(materialColor.rgb.mul(vec3(0.015, 0.012, 0.010)));
  const out: Record<string, THREE.Material> = { body, head, opacity };
  if (name === 'Police_Male_03') {
    out.equipment = new THREE.MeshStandardNodeMaterial({
      name: 'equipment',
      map: tex(`${d}equipment_color.webp`, true),
      normalMap: IS_PHONE ? null : tex(`${d}equipment_normal.webp`, false),
      roughnessMap: tex(`${d}equipment_rough.webp`, false),
      roughness: 0.65,
      metalness: 0.15,
    });
  }
  return out;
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
  const loader = createGLTFLoader(loadingManager);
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

export type WeaponKind = 'fists' | 'knuckles' | 'knife' | 'bat' | 'revolver' | 'shotgun' | 'tommy' | 'chloroform' | 'molotov';

function makeWeaponMesh(kind: WeaponKind): THREE.Group | null {
  if (kind === 'fists') return null;
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0x2a2d32, roughness: 0.28, metalness: 0.9 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xdce2e8, roughness: 0.14, metalness: 0.96 });
  const walnut = new THREE.MeshStandardMaterial({ color: 0x5c361e, roughness: 0.7, metalness: 0.05 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd4a64a, roughness: 0.24, metalness: 0.92 });
  const ash = new THREE.MeshStandardMaterial({ color: 0xc29864, roughness: 0.52, metalness: 0.04 });
  const tape = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.9, metalness: 0.0 });
  if (kind === 'revolver') {
    // Classic 1950s snub-nose .38 Special revolver
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.013, 0.13, 10), steel);
    barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.042, 0.095);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.042, 0.09), steel);
    frame.position.set(0, 0.032, 0.015);
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.042, 12), steel);
    cyl.rotation.x = Math.PI / 2; cyl.position.set(0, 0.036, 0.025);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.088, 0.036), walnut);
    grip.position.set(0, -0.018, -0.026); grip.rotation.x = 0.36;
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.012, 0.016), steel);
    sight.position.set(0, 0.056, 0.145);
    const muzzle = new THREE.Object3D(); muzzle.name = 'muzzle'; muzzle.position.set(0, 0.042, 0.17);
    g.add(barrel, frame, cyl, grip, sight, muzzle);
  } else if (kind === 'shotgun') {
    // 1950s 12-gauge trench/riot pump shotgun
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.068, 0.28), walnut);
    stock.position.set(0, 0.002, -0.18); stock.rotation.x = 0.16;
    const recv = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.058, 0.19), steel);
    recv.position.set(0, 0.035, 0.02);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.014, 0.56, 10), steel);
    barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.052, 0.35);
    const magTube = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.42, 10), steel);
    magTube.rotation.x = Math.PI / 2; magTube.position.set(0, 0.026, 0.28);
    const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.15, 10), walnut);
    pump.rotation.x = Math.PI / 2; pump.position.set(0, 0.024, 0.29);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 6), brass);
    bead.position.set(0, 0.068, 0.61);
    const muzzle = new THREE.Object3D(); muzzle.name = 'muzzle'; muzzle.position.set(0, 0.052, 0.65);
    g.add(stock, recv, barrel, magTube, pump, bead, muzzle);
  } else if (kind === 'tommy') {
    // M1928 drum-magazine submachine gun
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.066, 0.26), walnut);
    stock.position.set(0, 0.005, -0.19); stock.rotation.x = 0.14;
    const recv = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.058, 0.25), steel);
    recv.position.set(0, 0.036, 0.01);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.30, 10), steel);
    barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.044, 0.26);
    const comp = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.06, 10), steel);
    comp.rotation.x = Math.PI / 2; comp.position.set(0, 0.044, 0.42);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.042, 16), steel);
    drum.rotation.z = Math.PI / 2; drum.position.set(0, -0.028, 0.075);
    const gripRear = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.095, 0.036), walnut);
    gripRear.position.set(0, -0.025, -0.045); gripRear.rotation.x = 0.26;
    const gripFwd = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.092, 0.032), walnut);
    gripFwd.position.set(0, -0.022, 0.20); gripFwd.rotation.x = -0.14;
    const muzzle = new THREE.Object3D(); muzzle.name = 'muzzle'; muzzle.position.set(0, 0.044, 0.46);
    g.add(stock, recv, barrel, comp, drum, gripRear, gripFwd, muzzle);
  } else if (kind === 'knife') {
    // Italian stiletto switchblade with pearl handle, brass guard & chrome blade
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.13, 0.03), new THREE.MeshStandardMaterial({ color: 0xe6dfd2, roughness: 0.25, metalness: 0.15 }));
    handle.position.set(0, 0.01, 0);
    const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.018, 0.056), brass);
    bolster.position.set(0, 0.078, 0);
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.17, 4), chrome);
    blade.scale.set(0.32, 1.0, 1.25);
    blade.position.set(0, 0.165, 0);
    const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.018, 8), brass);
    pommel.position.set(0, -0.06, 0);
    g.add(handle, bolster, blade, pommel);
  } else if (kind === 'chloroform') {
    // Dampened white linen rag wrapped over small hand + corked amber chemical vial hint
    const clothMat = new THREE.MeshStandardMaterial({ color: 0xdce4e8, roughness: 0.96, metalness: 0.0 });
    const rag = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), clothMat);
    rag.scale.set(1.15, 0.72, 1.3); rag.position.set(0, 0.03, 0.02);
    const fold = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.095, 0.028), clothMat);
    fold.position.set(0.02, -0.03, 0.05); fold.rotation.z = 0.28;
    const vial = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.068, 10), new THREE.MeshStandardMaterial({ color: 0x6a3c16, roughness: 0.18, transparent: true, opacity: 0.85 }));
    vial.position.set(-0.025, 0.01, -0.025);
    g.add(rag, fold, vial);
  } else if (kind === 'molotov') {
    // Lit amber glass bottle with burning cloth rag wick
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x7c3b14, roughness: 0.14, metalness: 0.12, transparent: true, opacity: 0.88 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.18, 12), glassMat);
    body.position.set(0, 0.05, 0);
    const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.042, 0.06, 12), glassMat);
    shoulder.position.set(0, 0.17, 0);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.06, 10), glassMat);
    neck.position.set(0, 0.23, 0);
    const wick = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.075, 0.02), new THREE.MeshStandardMaterial({ color: 0xe6dac4, roughness: 0.95 }));
    wick.position.set(0.008, 0.275, 0); wick.rotation.z = -0.35;
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff8a22 }));
    flame.scale.set(0.85, 1.45, 0.85); flame.position.set(0.02, 0.31, 0);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), new THREE.MeshBasicMaterial({ color: 0xfff0aa }));
    core.position.set(0.02, 0.305, 0);
    g.add(body, shoulder, neck, wick, flame, core);
  } else if (kind === 'bat') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.014, 0.78, 12), ash);
    shaft.position.set(0, 0.34, 0);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.22, 10), tape);
    handle.position.set(0, 0.04, 0);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 10), ash);
    knob.position.set(0, -0.06, 0);
    g.add(shaft, handle, knob);
  } else if (kind === 'knuckles') {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.095, 0.022), brass);
    bar.position.set(0, 0.01, 0.035);
    for (let i = -1.5; i <= 1.5; i += 1) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.013, 0.004, 6, 12), brass);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(0, i * 0.024, 0.022);
      g.add(ring);
    }
    g.add(bar);
  }
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true; });
  return g;
}


// ---------- athletic kit material (shared per avatar + palette) ----------
let _gloveGeo: THREE.BufferGeometry | null = null;
function gloveGeo() {
  if (_gloveGeo) return _gloveGeo;
  const g = new THREE.SphereGeometry(0.07, 18, 14);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), zz = p.getZ(i); p.setXYZ(i, x * 1.3 + (x > 0 ? 0.01 : 0), y * 1.05, zz * (zz > 0 ? 1.1 : 0.95)); }
  g.computeVertexNormals(); _gloveGeo = g; return g;
}
const kitMats = new Map<string, THREE.Material>();
const skinTones = new Map<string, THREE.Color>();
function skinToneOf(avatar: string, head: THREE.MeshStandardMaterial | null): THREE.Color {
  const cached = skinTones.get(avatar); if (cached) return cached;
  let c = new THREE.Color(0xc79478);
  try {
    const img = head?.map?.image as (CanvasImageSource & { width: number; height: number }) | undefined;
    if (img && img.width) {
      const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
      const x = cv.getContext('2d', { willReadFrequently: true })!; x.drawImage(img, 0, 0, 64, 64);
      // the neck/throat band of the Rocketbox head atlas (below the chin, centre)
      const d = x.getImageData(26, 38, 12, 5).data; let r = 0, gg = 0, b = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; }
      if (n) { c = new THREE.Color().setRGB(r / n / 255, gg / n / 255, b / n / 255, THREE.SRGBColorSpace); skinTones.set(avatar, c); }
    }
  } catch { /* tainted or not loaded yet: fall back */ }
  return c;
}
function kitMaterial(avatar: string, look: { trunks?: number; band?: number; tank?: number | null; gloves?: number }, head: THREE.MeshStandardMaterial | null) {
  const key = `${avatar}|${look.trunks}|${look.band}|${look.tank}`;
  let m = kitMats.get(key);
  if (m) return m;
  const skin = skinToneOf(avatar, head);
  const zone = attribute('kitZone', 'float');
  const cSkin = uniform(skin), cTank = uniform(new THREE.Color(look.tank === null ? skin.getHex() : look.tank ?? 0xe9e4d8));
  const cTrunks = uniform(new THREE.Color(look.trunks ?? 0x7a1418)), cBand = uniform(new THREE.Color(look.band ?? 0xefe8da));
  const cBoots = uniform(new THREE.Color(0x141110)), cSocks = uniform(new THREE.Color(0xe6e0d2));
  const rib = sin(uv().x.mul(900.0)).mul(0.04).add(0.96);
  const col: any = select(zone.lessThan(0.5), cSkin as any, select(zone.lessThan(1.5), cTank.mul(rib), select(zone.lessThan(2.5), cTrunks, select(zone.lessThan(3.5), cBand, select(zone.lessThan(4.5), cBoots, cSocks)))));
  const rough: any = (select as any)(zone.lessThan(0.5), float(0.52), select(zone.lessThan(1.5), float(0.92), select(zone.lessThan(2.5), float(0.3), select(zone.lessThan(4.5), float(0.45), float(0.9)))));
  const nm = new THREE.MeshStandardNodeMaterial({ name: 'body', roughness: 0.6, metalness: 0 });
  nm.colorNode = col;
  nm.roughnessNode = rough;
  // skin subsurface warmth on bare arms, chest and legs (matches the face shader); satin sheen on trunks
  nm.emissiveNode = (select as any)(zone.lessThan(0.5), col.mul(vec3(0.07, 0.024, 0.011)), col.mul(0.03));
  kitMats.set(key, nm);
  return nm;
}

export class CharacterModel {
  root = new THREE.Group();
  model: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions = new Map<Anim, THREE.AnimationAction>();
  current: Anim | null = null;
  head: THREE.Bone | null = null;
  jaw: THREE.Bone | null = null;
  rightHand: THREE.Bone | null = null;
  rightUpperArm: THREE.Bone | null = null;
  rightForearm: THREE.Bone | null = null;
  spine: THREE.Bone | null = null;
  pelvis: THREE.Bone | null = null;
  hat: THREE.Group | null = null;
  hatStyle: HatStyle = 'none';
  weaponMount: THREE.Group | null = null;
  weaponMesh: THREE.Group | null = null;
  weaponKind: WeaponKind = 'fists';
  materials = new Map<string, THREE.MeshStandardMaterial>();
  avatar: string;
  /** Set while the character is speaking: the jaw moves (driven by audio amplitude when provided). */
  talking = false;
  talkAmp = 0;
  /** Aiming pose (0..1) and gunshot recoil kick (0..1) applied procedurally after mixer update. */
  aimWeight = 0;
  aimPitch = 0;
  recoil = 0;
  /** Head look-at yaw offset for cutscenes / conversations. */
  lookYaw = 0;
  private talkT = 0;
  private oneShot: Anim | null = null;
  private uniqueBodyMat = false;

  constructor(key: CharKey, opts: { hat?: boolean; hatStyle?: HatStyle; hatColor?: number; castShadow?: boolean; variant?: string } = {}) {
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
      if ((o as THREE.Bone).isBone) {
        const b = o as THREE.Bone;
        if (b.name === 'Bip01_Head') this.head = b;
        else if (b.name === 'Bip01_MJaw') this.jaw = b;
        else if (b.name === 'Bip01_R_Hand') this.rightHand = b;
        else if (b.name === 'Bip01_R_UpperArm') this.rightUpperArm = b;
        else if (b.name === 'Bip01_R_Forearm') this.rightForearm = b;
        else if (b.name === 'Bip01_Spine2') this.spine = b;
        else if (b.name === 'Bip01_Pelvis') this.pelvis = b;
      }
    });
    if (this.rightHand) {
      this.root.updateMatrixWorld(true);
      const ws = this.rightHand.getWorldScale(new THREE.Vector3());
      this.weaponMount = new THREE.Group();
      this.weaponMount.scale.setScalar(1 / Math.max(0.01, ws.x));
      this.weaponMount.position.set(0.04, 0.0, 0.02);
      this.rightHand.add(this.weaponMount);
    }
    this.mixer = new THREE.AnimationMixer(this.model);
    const set = FEMALE(key) ? clips.f : clips.m;
    const pick = (k: string) => set.get(k) || clips.m.get(k);
    const map: [Anim, THREE.AnimationClip | undefined][] = [
      // idle variety: half the population breathes/shifts weight on the longer 'Breathe' take
      ['Idle', (key !== 'Renzo' && variantSeq % 2 === 0 && pick('Breathe')) || pick('Idle')], ['Walk', pick('Walk')], ['Run', pick('Run')], ['Sit', pick('Sit')], ['Talk', pick('Talk')],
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
    for (const a of this.actions.values()) a.time = Math.random() * a.getClip().duration;
    // nobody moves in lockstep: a slightly different tempo per person
    if (key !== 'Renzo') this.mixer.timeScale = 0.95 + Math.random() * 0.1;
    this.mixer.update(0);
    const hStyle = opts.hatStyle ?? (opts.hat ? 'fedora' : 'none');
    if (hStyle !== 'none' && !this.avatar.startsWith('Police_') && this.head) {
      this.hatStyle = hStyle;
      this.addHat(opts.hatColor, hStyle);
    }
  }

  /** Attach a 3D handheld weapon mesh directly to the character's right hand bone. */
  setWeapon(kind: WeaponKind) {
    if (this.weaponKind === kind) return;
    this.weaponKind = kind;
    if (!this.weaponMount) return;
    if (this.weaponMesh) { this.weaponMount.remove(this.weaponMesh); this.weaponMesh = null; }
    const mesh = makeWeaponMesh(kind);
    if (mesh) {
      if (kind === 'revolver') mesh.rotation.set(0.18, -Math.PI / 2, -Math.PI / 2);
      else if (kind === 'shotgun' || kind === 'tommy') {
        mesh.rotation.set(-0.28, -Math.PI / 2, -Math.PI / 2 + 0.22);
        mesh.position.set(0.02, 0.02, -0.02);
      } else if (kind === 'bat') mesh.rotation.set(0, 0, -Math.PI / 2 + 0.35);
      else if (kind === 'knife') { mesh.rotation.set(0.25, 0, -Math.PI / 2 + 0.1); mesh.position.set(0.02, 0, 0.01); }
      else if (kind === 'chloroform') { mesh.position.set(0.01, 0, 0.03); }
      else if (kind === 'molotov') { mesh.rotation.set(0, 0, -Math.PI / 2 + 0.18); mesh.position.set(0.02, 0.01, 0); }
      this.weaponMount.add(mesh);
      this.weaponMesh = mesh;
    }
  }

  /** World position of the equipped revolver's muzzle (or right hand fallback). */
  muzzleWorldPos(fallback: THREE.Vector3): THREE.Vector3 {
    const muz = this.weaponMesh?.getObjectByName('muzzle');
    if (muz) {
      this.root.updateMatrixWorld(true);
      return muz.getWorldPosition(new THREE.Vector3());
    }
    return fallback;
  }

  addHat(color = 0x3b352f, style: Exclude<HatStyle, 'none'> = 'fedora') {
    const hat = new THREE.Group();
    const isPanama = style === 'panama';
    const mat = new THREE.MeshStandardMaterial({
      color: isPanama ? (color === 0x3b352f ? 0xdfd3b4 : color) : color,
      roughness: isPanama ? 0.86 : 0.93,
      metalness: 0.01,
      side: THREE.DoubleSide,
    });
    if (style === 'flatcap') {
      // 1954 Italian newsboy / dockworker flat cap: low sleek crown + forward (+Z) curved stitched peak + top button
      const domeG = new THREE.SphereGeometry(0.112, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.56);
      domeG.scale(1.06, 0.62, 1.26);
      const dome = new THREE.Mesh(domeG, mat);
      dome.position.set(0, -0.002, -0.010);
      dome.rotation.x = 0.05;
      const visorG = new THREE.CircleGeometry(0.104, 22, Math.PI * 1.12, Math.PI * 0.76);
      visorG.rotateX(-Math.PI / 2); // +(-Y) -> +Z (forward over the brow!)
      visorG.scale(1.04, 1, 0.90);
      const visorMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.74), roughness: 0.95, side: THREE.DoubleSide });
      const visor = new THREE.Mesh(visorG, visorMat);
      visor.position.set(0, 0.003, 0.098);
      visor.rotation.x = 0.24;
      const liner = new THREE.Mesh(new THREE.CircleGeometry(0.106, 20), new THREE.MeshStandardMaterial({ color: 0x0b0a0a, roughness: 0.95, side: THREE.DoubleSide }));
      liner.rotation.x = Math.PI / 2; liner.scale.set(1.02, 1.20, 1); liner.position.y = -0.004;
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), visorMat);
      btn.position.set(0, 0.066, -0.010);
      hat.add(dome, visor, liner, btn);
    } else {
      // Classic 1954 snap-brim fedora or coastal ivory straw panama hat
      const brimOuter = isPanama ? 0.168 : 0.156;
      const brimG = new THREE.RingGeometry(0.086, brimOuter, 40, 2);
      const bp = brimG.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < bp.count; i++) {
        const x = bp.getX(i), y = bp.getY(i);
        const r = Math.hypot(x, y);
        const ang = Math.atan2(y, x);
        const edge = (r - 0.086) / (brimOuter - 0.086);
        const curl = isPanama ? 0.012 : (0.008 + 0.020 * Math.max(0, Math.sin(ang)) - 0.008 * Math.max(0, -Math.sin(ang)));
        bp.setZ(i, edge * edge * curl);
        bp.setX(i, x * 1.0);
        bp.setY(i, y * 1.12);
      }
      brimG.rotateX(-Math.PI / 2); brimG.computeVertexNormals();
      const brim = new THREE.Mesh(brimG, mat);
      const crownH = isPanama ? 0.082 : 0.088;
      const crownG = new THREE.CylinderGeometry(0.074, 0.098, crownH, 32, 4, false);
      const cp = crownG.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < cp.count; i++) {
        const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i);
        cp.setZ(i, z * 1.14);
        if (y > crownH * 0.4) { const pinch = Math.max(0, z) / 0.098; cp.setX(i, x * (1 - 0.19 * pinch)); }
      }
      crownG.translate(0, crownH * 0.5, 0); crownG.computeVertexNormals();
      const crown = new THREE.Mesh(crownG, mat);
      const liner = new THREE.Mesh(new THREE.CircleGeometry(0.097, 24), new THREE.MeshStandardMaterial({ color: 0x0b0a0a, roughness: 0.95, side: THREE.DoubleSide }));
      liner.rotation.x = Math.PI / 2; liner.scale.set(1, 1.14, 1); liner.position.y = 0.002;
      const dent = new THREE.Mesh(new THREE.SphereGeometry(0.066, 20, 8, 0, Math.PI * 2, 0, 0.9), mat);
      dent.scale.set(0.88, 0.22, 1.22); dent.position.y = crownH - 0.002; dent.rotation.x = Math.PI;
      const topM = new THREE.Mesh(new THREE.CircleGeometry(0.075, 24), mat);
      topM.rotation.x = -Math.PI / 2; topM.scale.set(1, 1.14, 1); topM.position.y = crownH - 0.001;
      const bandCol = isPanama ? 0x1a2636 : 0x0e0c0b;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0995, 0.0995, isPanama ? 0.026 : 0.022, 32, 1, true), new THREE.MeshStandardMaterial({ color: bandCol, roughness: 0.52, side: THREE.DoubleSide }));
      band.scale.set(1, 1, 1.14); band.position.y = isPanama ? 0.014 : 0.012;
      hat.add(brim, crown, liner, dent, topM, band);
    }
    hat.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true; });
    this.root.updateMatrixWorld(true);
    const head = this.head!;
    const hp = head.getWorldPosition(new THREE.Vector3());
    const fullBox = new THREE.Box3();
    const v = new THREE.Vector3();
    this.model.traverse((o) => {
      const sm = o as THREE.SkinnedMesh;
      if (!sm.isSkinnedMesh) return;
      const pos = sm.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i += 2) {
        sm.getVertexPosition(i, v); v.applyMatrix4(sm.matrixWorld);
        if (Math.abs(v.x - hp.x) < 0.16 && Math.abs(v.z - hp.z) < 0.17 && v.y > hp.y) fullBox.expandByPoint(v);
      }
    });
    const top = fullBox.isEmpty() ? hp.y + 0.21 : fullBox.max.y;
    const upperBox = new THREE.Box3();
    this.model.traverse((o) => {
      const sm = o as THREE.SkinnedMesh;
      if (!sm.isSkinnedMesh) return;
      const pos = sm.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i += 2) {
        sm.getVertexPosition(i, v); v.applyMatrix4(sm.matrixWorld);
        if (Math.abs(v.x - hp.x) < 0.15 && Math.abs(v.z - hp.z) < 0.16 && v.y >= top - 0.085 && v.y <= top + 0.01) upperBox.expandByPoint(v);
      }
    });
    const uc = upperBox.isEmpty() ? new THREE.Vector3(hp.x, top - 0.04, hp.z) : upperBox.getCenter(new THREE.Vector3());
    const us = upperBox.isEmpty() ? new THREE.Vector3(0.18, 0.08, 0.21) : upperBox.getSize(new THREE.Vector3());
    const fitX = THREE.MathUtils.clamp((us.x * 0.50) / 0.092, 1.03, 1.15);
    const fitZ = THREE.MathUtils.clamp((us.z * 0.50) / 0.106, 1.03, 1.15);
    const fit = Math.max(fitX, fitZ);
    const drop = style === 'flatcap' ? 0.050 : 0.082;
    const crownP = new THREE.Vector3(uc.x, top - drop, uc.z);
    const ws = head.getWorldScale(new THREE.Vector3());
    hat.position.copy(head.worldToLocal(crownP.clone()));
    const hq = head.getWorldQuaternion(new THREE.Quaternion()).invert();
    const tiltX = style === 'flatcap' ? -0.04 : -0.04;
    hat.quaternion.copy(hq.multiply(this.root.getWorldQuaternion(new THREE.Quaternion()))).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(tiltX, 0, 0.02)));
    hat.scale.set(fit / ws.x, 0.96 / ws.y, (fit * 1.01) / ws.z);
    head.add(hat);
    this.hat = hat;
  }

  /** Apply real suit / hair tints cleanly by cloning this character's body/head material on first customize. */

  // ---------- Phase 12: athletic kit (boxing trunks, tank, boots, gloves) ----------
  kitOn = false;
  private kitSaved: Map<THREE.Mesh, THREE.Material | THREE.Material[]> | null = null;
  private gloves: THREE.Object3D[] = [];
  /** Change into (or out of) 1950s boxing kit: satin trunks with a waistband, ribbed tank, high boots,
   * bare arms and legs in the avatar's own skin tone, and padded leather gloves on both hands.
   * Built from the avatar's bind-pose shape, so every Rocketbox body can wear it. */
  setKit(on: boolean, look: { trunks?: number; band?: number; tank?: number | null; gloves?: number } = {}) {
    if (on === this.kitOn) return;
    this.kitOn = on;
    if (!on) {
      if (this.kitSaved) for (const [m, mat] of this.kitSaved) m.material = mat;
      this.kitSaved = null;
      for (const gl of this.gloves) gl.parent?.remove(gl);
      this.gloves = [];
      if (this.hat) this.hat.visible = true;
      if (this.weaponMesh) this.weaponMesh.visible = true;
      return;
    }
    this.root.updateMatrixWorld(true);
    const rootInv = this.root.matrixWorld.clone().invert();
    const meshes: THREE.Mesh[] = [];
    this.model.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
    // full bind-pose height (feet .. crown) across body + head
    const v = new THREE.Vector3(); let minY = Infinity, maxY = -Infinity;
    const rel = new Map<THREE.Mesh, THREE.Matrix4>();
    for (const m of meshes) {
      const M = rootInv.clone().multiply(m.matrixWorld); rel.set(m, M);
      const pos = m.geometry.attributes.position;
      for (let i = 0; i < pos.count; i += 7) { v.fromBufferAttribute(pos as THREE.BufferAttribute, i).applyMatrix4(M); minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y); }
    }
    const Hh = Math.max(0.5, maxY - minY);
    const mat = kitMaterial(this.avatar, look, this.materials.get('head') || null);
    this.kitSaved = new Map();
    for (const m of meshes) {
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      if (!mats.some((mm) => mm.name === 'body')) continue;
      const geo = m.geometry;
      if (!geo.attributes.kitZone) {
        const pos = geo.attributes.position, M = rel.get(m)!;
        const z = new Float32Array(pos.count);
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos as THREE.BufferAttribute, i).applyMatrix4(M);
          const t = (v.y - minY) / Hh, ax = Math.abs(v.x);
          z[i] = t < 0.105 ? 4 : t < 0.135 ? 6 : t < 0.40 ? 0 : t < 0.535 ? 2 : t < 0.57 ? 3 : ax > Hh * 0.118 ? 0 : t > 0.795 ? 0 : 1;
        }
        geo.setAttribute('kitZone', new THREE.BufferAttribute(z, 1));
      }
      this.kitSaved.set(m, m.material);
      m.material = Array.isArray(m.material) ? (m.material as THREE.Material[]).map((mm) => (mm.name === 'body' ? mat : mm)) : mat;
    }
    if (this.hat) this.hat.visible = false;
    if (this.weaponMesh) this.weaponMesh.visible = false;
    // padded gloves on both fists
    const gm = new THREE.MeshStandardMaterial({ color: look.gloves ?? 0x8e1814, roughness: 0.34, metalness: 0.02 });
    const lace = new THREE.MeshStandardMaterial({ color: 0xeae2d0, roughness: 0.8 });
    for (const bn of ['Bip01_L_Hand', 'Bip01_R_Hand']) {
      const b = this.model.getObjectByName(bn); if (!b) continue;
      const ws = b.getWorldScale(new THREE.Vector3()).x / Math.max(1e-4, this.root.getWorldScale(new THREE.Vector3()).x);
      const glove = new THREE.Group(); glove.scale.setScalar(1 / Math.max(0.01, ws));
      const fist = new THREE.Mesh(gloveGeo(), gm); fist.position.set(0.075, 0, 0.01); fist.castShadow = true;
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.1, 14), gm); cuff.rotation.z = Math.PI / 2; cuff.position.set(-0.02, 0, 0); cuff.castShadow = true;
      const ties = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.006, 6, 16), lace); ties.rotation.y = Math.PI / 2; ties.position.set(-0.035, 0, 0);
      glove.add(fist, cuff, ties); b.add(glove); this.gloves.push(glove);
    }
  }

  setColor(matName: string, color: number, emissiveLift = 0.05) {
    if (matName !== 'Black' && matName !== 'Hair') return;
    if (!this.uniqueBodyMat) {
      this.uniqueBodyMat = true;
      const cloned = new Map<string, THREE.MeshStandardMaterial>();
      this.model.traverse((o) => {
        const m = o as THREE.SkinnedMesh;
        if (!m.isMesh) return;
        const arr = (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[];
        const next = arr.map((mm) => {
          let c = cloned.get(mm.name);
          if (!c) { c = mm.clone(); cloned.set(mm.name, c); this.materials.set(mm.name, c); }
          return c;
        });
        m.material = Array.isArray(m.material) ? next : next[0];
      });
    }
    if (matName === 'Black') {
      const bm = this.materials.get('body');
      if (bm) {
        // Tint albedo AND apply a subtle cloth-weave emissive lift so dark suits vividly become burgundy, olive, camel, navy & tan!
        const c = new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.36);
        bm.color.copy(c);
        bm.emissive.setHex(color).multiplyScalar(emissiveLift);
      }
    } else if (matName === 'Hair') {
      const op = this.materials.get('opacity');
      if (op) op.color.setHex(color).lerp(new THREE.Color(0xffffff), 0.25);
    }
  }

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
    if (a === 'Death') { this.fallT = 0; act.timeScale = 0.7; }
  }
  /** Articulated directional knockdown crumple: drop hips & buckle torso along impact vector. */
  private fallT = -1;
  private fallSide = 1;
  private fallDir = new THREE.Vector3(0, 0, -1);
  private winterOn = false;
  setFallDir(worldAway: THREE.Vector3) {
    this.fallDir.copy(worldAway).setY(0);
    if (this.fallDir.lengthSq() > 0.001) this.fallDir.normalize();
    this.fallSide = this.fallDir.x >= 0 ? 1 : -1;
  }
  /** Knock the character's fedora flying off on a heavy shotgun or headshot impact! */
  popHat(scene: THREE.Scene, impulse: THREE.Vector3) {
    if (!this.hat || !this.head) return;
    const h = this.hat;
    this.hat = null;
    this.root.updateMatrixWorld(true);
    const wp = h.getWorldPosition(new THREE.Vector3());
    const wq = h.getWorldQuaternion(new THREE.Quaternion());
    h.parent?.remove(h);
    h.position.copy(wp);
    h.quaternion.copy(wq);
    h.scale.setScalar(1);
    scene.add(h);
    const vel = impulse.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.4, 3.2, (Math.random() - 0.5) * 1.4));
    const spin = new THREE.Vector3((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 10);
    let t = 0;
    let last = performance.now();
    const step = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      vel.y -= 11 * dt;
      h.position.addScaledVector(vel, dt);
      h.rotation.x += spin.x * dt; h.rotation.y += spin.y * dt; h.rotation.z += spin.z * dt;
      if (h.position.y < wp.y - 1.55) {
        h.position.y = wp.y - 1.55;
        vel.set(0, 0, 0);
        spin.set(0, 0, 0);
      }
      if (t < 8) requestAnimationFrame(step);
      else scene.remove(h);
    };
    requestAnimationFrame(step);
  }
  /** Darken/cool pedestrian outer clothing subtly in winter snow without touching custom hero outfits. */
  setWinterCoat(cold: boolean) {
    if (this.winterOn === cold) return;
    this.winterOn = cold;
    const bm = this.materials.get('body');
    if (bm && this.uniqueBodyMat) {
      if (cold) bm.color.multiplyScalar(0.76);
      else bm.color.multiplyScalar(1 / 0.76);
    }
  }
  standUp() { this.fallT = -1; this.model.rotation.set(0, 0, 0); this.model.position.set(0, 0, 0); }

  setSpeedScale(s: number) { if (this.current) { const a = this.actions.get(this.current); if (a && !this.oneShot) a.timeScale = s; } }
  get busy() { return this.oneShot !== null; }
  clearOneShot() { this.oneShot = null; this.standUp(); }
  update(dt: number) {
    this.mixer.update(dt);
    // Articulated directional collapse on knockdown/death
    if (this.fallT >= 0) {
      this.fallT = Math.min(1, this.fallT + dt / 0.56);
      const t = this.fallT;
      const buckle = Math.min(1, t / 0.35);
      const drop = t * t * (3 - 2 * t);
      this.model.rotation.x = -drop * (Math.PI / 2) * 0.96;
      this.model.rotation.z = this.fallSide * drop * 0.28;
      this.model.position.y = -0.18 * buckle * (1 - drop) + 0.14 * drop;
      this.model.position.z = -0.24 * drop;
      if (this.spine) { this.spine.rotateZ(drop * 0.38); }
      if (this.rightUpperArm) { this.rightUpperArm.rotateZ(-drop * 0.72); }
    }
    // Procedural gun-aim pose + recoil kick on right arm & spine (revolver / shotgun / tommy)
    const decay = this.weaponKind === 'tommy' ? 14 : this.weaponKind === 'shotgun' ? 4.8 : 6.5;
    this.recoil = Math.max(0, this.recoil - dt * decay);
    const isGun = this.weaponKind === 'revolver' || this.weaponKind === 'shotgun' || this.weaponKind === 'tommy';
    const isLong = this.weaponKind === 'shotgun' || this.weaponKind === 'tommy';
    if (isLong && this.aimWeight < 0.8 && this.fallT < 0) {
      // Natural low-ready hip carry tucked close against waist, barrel angled slightly forward/down
      const cw = 1 - Math.min(1, this.aimWeight * 1.25);
      if (this.rightUpperArm) {
        this.rightUpperArm.rotateZ(-cw * 0.22);
        this.rightUpperArm.rotateY(-cw * 0.14);
      }
      if (this.rightForearm) {
        this.rightForearm.rotateZ(-cw * 0.55);
      }
    }
    if (this.aimWeight > 0.01 && isGun) {
      const w = this.aimWeight;
      const kick = this.weaponKind === 'shotgun' ? 0.34 : this.weaponKind === 'tommy' ? 0.14 : 0.22;
      const pitchBase = this.weaponKind === 'revolver' ? 1.28 : 1.18;
      if (this.rightUpperArm) {
        this.rightUpperArm.rotateZ(-w * (pitchBase + this.aimPitch * 0.55 - this.recoil * kick));
        this.rightUpperArm.rotateY(w * (this.weaponKind === 'revolver' ? 0.25 : 0.18));
      }
      if (this.rightForearm) {
        this.rightForearm.rotateZ(w * (0.18 + this.recoil * (kick + 0.1)));
      }
      if (this.spine) {
        this.spine.rotateY(-w * 0.16);
      }
    }
    // Subtle head look-at for cutscenes / conversations
    if (this.head && Math.abs(this.lookYaw) > 0.005) {
      this.head.rotateX(THREE.MathUtils.clamp(this.lookYaw, -0.7, 0.7));
    }
    // Lip-sync jaw driven by real audio amplitude when available, else organic multi-frequency talk cadence
    if (this.jaw && this.talking) {
      this.talkT += dt;
      const o = this.talkAmp > 0.01
        ? Math.min(1, this.talkAmp * 2.2)
        : Math.max(0, Math.sin(this.talkT * 15.5) * 0.45 + Math.sin(this.talkT * 6.8) * 0.35 + Math.sin(this.talkT * 23) * 0.2);
      this.jaw.rotateZ(-o * 0.19);
    }
  }
}
