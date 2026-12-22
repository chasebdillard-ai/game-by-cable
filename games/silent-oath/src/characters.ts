import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { loadingManager } from './materials';

// CC0 characters from Quaternius' Ultimate Animated Character Pack (see ASSETS.md).
export type CharKey = 'Suit_Male' | 'OldClassy_Male' | 'Worker_Male' | 'Casual_Male' | 'Suit_Female' | 'OldClassy_Female' | 'Casual2_Female';
export const CHAR_KEYS: CharKey[] = ['Suit_Male', 'OldClassy_Male', 'Worker_Male', 'Casual_Male', 'Suit_Female', 'OldClassy_Female', 'Casual2_Female'];

const loaded = new Map<CharKey, GLTF>();
const scaleOf = new Map<CharKey, number>();

export async function loadCharacters(keys: CharKey[] = CHAR_KEYS) {
  const loader = new GLTFLoader(loadingManager);
  await Promise.all(keys.map(async (k) => {
    const g = await loader.loadAsync(`${import.meta.env.BASE_URL}models/${k}.glb`);
    g.scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(g.scene);
    const h = box.max.y - box.min.y;
    scaleOf.set(k, (k.includes('Female') ? 1.68 : 1.8) / (h || 1));
    loaded.set(k, g);
  }));
}

export type Anim = 'Idle' | 'Walk' | 'Run' | 'Jump' | 'Punch' | 'Hit' | 'Death' | 'Sit';
const CLIP: Record<Anim, string> = { Idle: 'Idle', Walk: 'Walk', Run: 'Run', Jump: 'Jump', Punch: 'SwordSlash', Hit: 'RecieveHit', Death: 'Death', Sit: 'SitDown' };

export class CharacterModel {
  root = new THREE.Group();
  model: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions = new Map<Anim, THREE.AnimationAction>();
  current: Anim | null = null;
  head: THREE.Bone | null = null;
  hat: THREE.Group | null = null;
  materials = new Map<string, THREE.MeshStandardMaterial>();
  private oneShot: Anim | null = null;

  constructor(key: CharKey, opts: { hat?: boolean; castShadow?: boolean } = {}) {
    const g = loaded.get(key);
    if (!g) throw new Error('character not loaded ' + key);
    this.model = SkeletonUtils.clone(g.scene);
    const s = scaleOf.get(key)!;
    this.model.scale.setScalar(s);
    this.root.add(this.model);
    this.model.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (m.isMesh) {
        m.castShadow = opts.castShadow !== false; m.receiveShadow = true; m.frustumCulled = false;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        const cloned = mats.map((mm) => { const c = (mm as THREE.MeshStandardMaterial).clone(); c.roughness = Math.max(0.55, c.roughness); c.metalness = 0; this.materials.set(c.name, c); return c; });
        m.material = Array.isArray(m.material) ? cloned : cloned[0];
      }
      if ((o as THREE.Bone).isBone && o.name === 'Head') this.head = o as THREE.Bone;
    });
    this.mixer = new THREE.AnimationMixer(this.model);
    for (const [k, name] of Object.entries(CLIP) as [Anim, string][]) {
      const clip = g.animations.find((a) => a.name === name);
      if (!clip) continue;
      const act = this.mixer.clipAction(clip);
      if (k === 'Jump' || k === 'Punch' || k === 'Hit' || k === 'Death' || k === 'Sit') { act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true; }
      this.actions.set(k, act);
    }
    this.mixer.addEventListener('finished', (e) => { if ((e as any).action === this.actions.get(this.oneShot!)) { const was = this.oneShot; this.oneShot = null; if (was !== 'Death' && was !== 'Sit') this.play('Idle', 0.15); } });
    if (opts.hat && this.head) this.addHat();
    this.play('Idle', 0);
  }

  addHat(color = 0x2a2522) {
    const hat = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.85 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.22, 0.015, 24), mat);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.13, 20), mat);
    crown.position.y = 0.07;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.137, 0.137, 0.03, 20), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 }));
    band.position.y = 0.025;
    const pinch = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.05), mat); pinch.position.set(0, 0.135, 0);
    hat.add(brim, crown, band, pinch);
    hat.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true; });
    // attach in world-ish units: the head bone carries the model scale, so undo it
    const s = 1 / this.model.scale.x;
    hat.scale.setScalar(s * 1.05);
    hat.position.set(0, 0.3 * s, 0.0);
    this.head!.add(hat);
    this.hat = hat;
  }

  setColor(matName: string, color: number) { const m = this.materials.get(matName); if (m) m.color.setHex(color); }

  play(a: Anim, fade = 0.2, timeScale = 1) {
    const act = this.actions.get(a);
    if (!act) return;
    if (this.oneShot && a !== this.oneShot && !(a === 'Hit' || a === 'Death' || a === 'Punch' || a === 'Jump')) return;
    act.timeScale = timeScale;
    if (this.current === a && !(a === 'Punch' || a === 'Hit' || a === 'Jump')) return;
    const prev = this.current ? this.actions.get(this.current) : null;
    act.reset().setEffectiveWeight(1).fadeIn(fade).play();
    if (prev && prev !== act) prev.fadeOut(fade);
    this.current = a;
    if (a === 'Jump' || a === 'Punch' || a === 'Hit' || a === 'Death' || a === 'Sit') this.oneShot = a;
  }

  setSpeedScale(s: number) { if (this.current) { const a = this.actions.get(this.current); if (a && !this.oneShot) a.timeScale = s; } }
  get busy() { return this.oneShot !== null; }
  clearOneShot() { this.oneShot = null; }
  update(dt: number) { this.mixer.update(dt); }
}
