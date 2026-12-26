import * as THREE from 'three/webgpu';
import { loadingManager } from './materials';
import { createGLTFLoader } from './assetLoader';
import { probeMaterials } from './atmosphere';

// Centralized loader & template cloner for weathered CC0 1.0 sculpted 3D assets:
//  - public/fleet/*.glb      (heavy machinery, motorcycle, transit, boats, cargo ship)
//  - public/landmarks/*.glb  (lighthouse, city hall, art deco tower, boathouse, warehouse, fountain, kiosks, barricade)
//  - public/props/*.glb      (Poly Haven scanned concrete barrier, barrel, grass tuft, coastal fern)
// Loaded once in parallel during boot; cloned cheaply with shared geometries & materials.

const BASE = import.meta.env.BASE_URL;

export const FLEET_KEYS = [
  'bulldozer', 'excavator', 'forklift', 'dump-truck', 'tow-truck', 'motorcycle',
  'city-bus', 'tram',
  'speedboat', 'motorboat', 'fishing-boat', 'tugboat', 'cargo-ship',
] as const;

export const LANDMARK_KEYS = [
  'construction-barricade', 'hot-dog-cart', 'newsstand-kiosk', 'fountain',
  'lighthouse', 'harbor-warehouse', 'harbor-boathouse', 'city-hall', 'art-deco-skyscraper',
] as const;

export const PROP_KEYS = [
  'concrete_road_barrier', 'barrel_03', 'grass_medium_01', 'fern_02',
] as const;

export type FleetKey = (typeof FLEET_KEYS)[number];
export type LandmarkKey = (typeof LANDMARK_KEYS)[number];
export type PropKey = (typeof PROP_KEYS)[number];

const templates = new Map<string, THREE.Group>();

function tuneLoadedMaterials(root: THREE.Object3D, isVehicle: boolean) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = true;
    m.receiveShadow = true;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const raw of mats) {
      const mat = raw as THREE.MeshStandardMaterial;
      if (!mat || !('roughness' in mat)) continue;
      const nm = (mat.name || '').toLowerCase();
      // Tune glass, chrome, enamel, rubber & stone so HDRI reflections sing naturally
      if (/glass|window|windshield/.test(nm)) {
        mat.roughness = 0.06;
        mat.metalness = 0.12;
        mat.transparent = true;
        mat.opacity = Math.min(mat.opacity || 1, 0.52);
        mat.envMapIntensity = 1.6;
        if (isVehicle) probeMaterials.add(mat);
      } else if (/chrome|metal|steel|brass|pipe|exhaust/.test(nm)) {
        mat.roughness = Math.min(mat.roughness, 0.30);
        mat.metalness = Math.max(mat.metalness, 0.72);
        mat.envMapIntensity = 1.3;
        if (isVehicle) probeMaterials.add(mat);
      } else if (/tire|rubber|track/.test(nm)) {
        mat.roughness = 0.90;
        mat.metalness = 0.04;
      } else if (/headlight|beacon|lamp|lens/.test(nm)) {
        mat.roughness = 0.14;
      } else if (/water/.test(nm)) {
        mat.roughness = 0.06;
        mat.metalness = 0.25;
        mat.envMapIntensity = 1.4;
      } else if (isVehicle) {
        // Satin worn 1954 painted steel enamel catches subtle coastal HDRI highlights
        mat.roughness = Math.max(0.28, Math.min(mat.roughness, 0.56));
        mat.envMapIntensity = 0.95;
        probeMaterials.add(mat);
      } else {
        mat.envMapIntensity = 0.75;
      }
    }
  });
}

let loadPromise: Promise<void> | null = null;

export function loadFleetAssets(onProgress?: (done: number, total: number) => void): Promise<void> {
  if (loadPromise) return loadPromise;
  const loader = createGLTFLoader(loadingManager);
  const jobs: { key: string; url: string; isVehicle: boolean }[] = [
    ...FLEET_KEYS.map((k) => ({ key: `fleet/${k}`, url: `${BASE}fleet/${k}.glb`, isVehicle: true })),
    ...LANDMARK_KEYS.map((k) => ({ key: `landmarks/${k}`, url: `${BASE}landmarks/${k}.glb`, isVehicle: false })),
    ...PROP_KEYS.map((k) => ({ key: `props/${k}`, url: `${BASE}props/${k}.glb`, isVehicle: false })),
  ];
  let done = 0;
  loadPromise = Promise.all(
    jobs.map(async (j) => {
      try {
        const gltf = await loader.loadAsync(j.url);
        tuneLoadedMaterials(gltf.scene, j.isVehicle);
        templates.set(j.key, gltf.scene);
      } catch (err) {
        console.warn(`[fleetAssets] failed to load ${j.url}:`, err);
      } finally {
        done++;
        onProgress?.(done, jobs.length);
      }
    }),
  ).then(() => undefined);
  return loadPromise;
}

export function hasAsset(key: string): boolean {
  return templates.has(key);
}

export function cloneAsset(key: string, opts: { targetHeight?: number; targetLength?: number; castShadow?: boolean } = {}): THREE.Group | null {
  const tpl = templates.get(key);
  if (!tpl) return null;
  const clone = tpl.clone(true);
  clone.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  let s = 1;
  if (opts.targetHeight && size.y > 0.01) s = opts.targetHeight / size.y;
  else if (opts.targetLength && Math.max(size.x, size.z) > 0.01) s = opts.targetLength / Math.max(size.x, size.z);

  const wrapper = new THREE.Group();
  clone.scale.setScalar(s);
  // Ground bottom cleanly at y = 0 and center horizontally on X/Z
  clone.position.set(-center.x * s, -box.min.y * s, -center.z * s);
  if (opts.castShadow === false) {
    clone.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = false; });
  }
  wrapper.add(clone);
  return wrapper;
}

/** Extract the raw instancing mesh geometry+material from a loaded Poly Haven prop (grass, fern). */
export function getPropMeshSample(key: PropKey): { geometry: THREE.BufferGeometry; material: THREE.Material }[] {
  const tpl = templates.get(`props/${key}`);
  if (!tpl) return [];
  const out: { geometry: THREE.BufferGeometry; material: THREE.Material }[] = [];
  tpl.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial;
      if (mat && 'alphaTest' in mat) {
        mat.side = THREE.DoubleSide;
        if (key === 'grass_medium_01' || key === 'fern_02') {
          mat.alphaTest = 0.35;
          mat.transparent = false;
        }
      }
      out.push({ geometry: m.geometry, material: mat });
    }
  });
  return out;
}
