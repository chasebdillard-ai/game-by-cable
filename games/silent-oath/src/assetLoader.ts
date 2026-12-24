import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

// Centralized Phase 2 asset loader supporting:
//  - KTX2 (Basis Universal UASTC / ETC1S) GPU-compressed textures via Web Workers
//  - EXT_meshopt_compression quantized GLB geometry via MeshoptDecoder
//  - Automatic fallback to WebP textures when KTX2 packs haven't been built yet (zero 404 noise)

const BASE = import.meta.env.BASE_URL;

let ktx2Loader: KTX2Loader | null = null;
let ktx2Cache = new Map<string, THREE.CompressedTexture>();
let ktx2Ready = false;

/** Initialize KTX2 hardware format detection (BC7/ASTC/ETC2) against the active WebGPU/WebGL2 renderer. */
export async function initAssetLoaders(renderer: THREE.WebGPURenderer, manager: THREE.LoadingManager): Promise<void> {
  if (!ktx2Loader) {
    ktx2Loader = new KTX2Loader(manager);
    ktx2Loader.setTranscoderPath(`${BASE}libs/basis/`);
    ktx2Loader.setWorkerLimit(Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 4) >> 1)));
  }
  try {
    ktx2Loader.detectSupport(renderer as any);
    ktx2Ready = true;
  } catch (err) {
    console.warn('[assetLoader] KTX2 detectSupport unavailable; using WebP textures:', err);
    ktx2Ready = false;
  }
  // Optional manifest of pre-transcoded KTX2 files under public/tex/ — preload directly into GPU VRAM
  if (ktx2Ready && ktx2Loader) {
    try {
      const res = await fetch(`${BASE}tex/ktx2-manifest.json`);
      if (res.ok) {
        const list = (await res.json()) as string[];
        if (Array.isArray(list) && list.length) {
          await Promise.all(list.map(async (name) => {
            try {
              const ct = await ktx2Loader!.loadAsync(`${BASE}tex/${name}.ktx2`);
              ktx2Cache.set(name, ct);
            } catch { /* fallback to WebP per texture */ }
          }));
        }
      }
    } catch {
      // No manifest present yet — WebP fallback stays silent and fast
    }
  }
}

export function getPreloadedKTX2(name: string): THREE.CompressedTexture | null {
  return ktx2Cache.get(name) ?? null;
}

/** Create a GLTFLoader wired with both KTX2Loader (EXT_texture_basisu) and MeshoptDecoder (EXT_meshopt_compression). */
export function createGLTFLoader(manager: THREE.LoadingManager): GLTFLoader {
  const loader = new GLTFLoader(manager);
  loader.setMeshoptDecoder(MeshoptDecoder);
  if (ktx2Loader && ktx2Ready) {
    loader.setKTX2Loader(ktx2Loader);
  }
  return loader;
}

export function disposeAssetLoaders(): void {
  for (const t of ktx2Cache.values()) t.dispose();
  ktx2Cache.clear();
  ktx2Loader?.dispose();
  ktx2Loader = null;
  ktx2Ready = false;
}
