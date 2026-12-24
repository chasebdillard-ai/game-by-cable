#!/usr/bin/env node
/**
 * Silent Oath — Phase 2 GPU Asset Compression Pipeline (KTX2 + Meshopt)
 *
 * Converts scanned PBR textures (public/tex/*.webp) into GPU-compressed KTX2
 * (Basis Universal UASTC for normals/hero maps, ETC1S for city albedo/ARM) and
 * optimizes GLB meshes (public/cars/*.glb, public/models/*.glb) with
 * EXT_meshopt_compression + weld/dedup/prune via gltf-transform.
 *
 * Usage:
 *   node tools/optimize-assets.mjs --audit          # Report raw RGBA vs KTX2 VRAM budgets
 *   node tools/optimize-assets.mjs --textures       # Encode public/tex/*.webp -> .ktx2 + ktx2-manifest.json
 *   node tools/optimize-assets.mjs --models         # Compress GLBs with Meshopt (+ KTX2 if toktx available)
 *   node tools/optimize-assets.mjs --all            # Run full texture + model pipeline
 *
 * Requirements for encoding:
 *   - KTX-Software CLI (`toktx` or `ktx`) on PATH for KTX2 Basis Universal encoding
 *   - `@gltf-transform/cli` (via npx or devDependency) for Meshopt GLB optimization
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEX_DIR = path.join(ROOT, 'public/tex');
const CARS_DIR = path.join(ROOT, 'public/cars');
const MODELS_DIR = path.join(ROOT, 'public/models');
const MANIFEST_PATH = path.join(TEX_DIR, 'ktx2-manifest.json');

const args = new Set(process.argv.slice(2));
const doAudit = args.has('--audit') || args.size === 0;
const doTex = args.has('--textures') || args.has('--all');
const doModels = args.has('--models') || args.has('--all');

function hasBin(cmd) {
  const r = spawnSync('which', [cmd], { encoding: 'utf8' });
  return r.status === 0;
}

function listFiles(dir, ext) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith(ext)).sort().map((f) => path.join(dir, f));
}

function fmtMB(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function auditAssets() {
  const texFiles = listFiles(TEX_DIR, '.webp');
  const ktxFiles = listFiles(TEX_DIR, '.ktx2');
  const carGlbs = listFiles(CARS_DIR, '.glb');
  const modelGlbs = listFiles(MODELS_DIR, '.glb');

  const texDisk = texFiles.reduce((s, f) => s + fs.statSync(f).size, 0);
  // Assuming 1024x1024 RGBA + mipchain = ~5.33 MB uncompressed in GPU VRAM per WebP texture
  const estRawVRAM = texFiles.length * 1024 * 1024 * 4 * 1.333;
  // KTX2 BC7/ASTC/ETC2 stays compressed in VRAM (~0.5–1.0 byte/texel with mips -> ~6.5x smaller)
  const estKtxVRAM = texFiles.reduce((s, f) => s + (f.includes('_nor') ? 1024 * 1024 * 1.333 : 1024 * 1024 * 0.67), 0);

  const carDisk = carGlbs.reduce((s, f) => s + fs.statSync(f).size, 0);
  const modelDisk = modelGlbs.reduce((s, f) => s + fs.statSync(f).size, 0);

  console.log('\n=== Silent Oath Phase 2 Asset & VRAM Audit ===');
  console.log(`World PBR Textures (.webp): ${texFiles.length} files (${fmtMB(texDisk)} on disk)`);
  console.log(`Pre-encoded KTX2 Textures:  ${ktxFiles.length} files`);
  console.log(`  -> Estimated Uncompressed GPU VRAM (WebP): ${fmtMB(estRawVRAM)}`);
  console.log(`  -> Estimated Compressed GPU VRAM (KTX2):   ${fmtMB(estKtxVRAM)} (${(estRawVRAM / Math.max(1, estKtxVRAM)).toFixed(1)}x reduction)`);
  console.log(`Vehicle GLBs:               ${carGlbs.length} files (${fmtMB(carDisk)})`);
  console.log(`Character Rig GLBs:         ${modelGlbs.length} files (${fmtMB(modelDisk)})`);
  console.log(`Tools available:            toktx=${hasBin('toktx') ? 'YES' : 'no'}, ktx=${hasBin('ktx') ? 'YES' : 'no'}, ffmpeg=${hasBin('ffmpeg') ? 'YES' : 'no'}`);
  console.log('==============================================\n');
}

function encodeTextures() {
  const hasToktx = hasBin('toktx');
  const hasFfmpeg = hasBin('ffmpeg');
  if (!hasToktx) {
    console.error('[optimize-assets] Missing `toktx` (KTX-Software). Install from https://github.com/KhronosGroup/KTX-Software/releases and re-run.');
    process.exitCode = 1;
    return;
  }
  const texFiles = listFiles(TEX_DIR, '.webp');
  const manifest = [];
  for (const src of texFiles) {
    const base = path.basename(src, '.webp');
    const out = path.join(TEX_DIR, `${base}.ktx2`);
    const isNormal = base.endsWith('_nor');
    const isArm = base.endsWith('_arm');
    const tmpPng = path.join('/tmp', `so_${base}.png`);
    if (hasFfmpeg) {
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, tmpPng]);
    } else {
      throw new Error('ffmpeg (or sharp) is required to decode .webp -> .png for toktx');
    }
    const flags = isNormal
      ? ['--t2', '--encode', 'uastc', '--uastc_quality', '2', '--zcmp', '18', '--genmipmap', '--assign_oetf', 'linear', '--normal_mode', out, tmpPng]
      : isArm
        ? ['--t2', '--encode', 'uastc', '--uastc_quality', '2', '--zcmp', '18', '--genmipmap', '--assign_oetf', 'linear', out, tmpPng]
        : ['--t2', '--encode', 'etc1s', '--clevel', '3', '--qlevel', '192', '--genmipmap', '--assign_oetf', 'srgb', out, tmpPng];
    execFileSync('toktx', flags, { stdio: 'inherit' });
    fs.unlinkSync(tmpPng);
    manifest.push(base);
    console.log(`  [KTX2] ${base}.ktx2 (${isNormal ? 'UASTC normal' : isArm ? 'UASTC ORM' : 'ETC1S sRGB'})`);
  }
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`Wrote ${MANIFEST_PATH} (${manifest.length} textures)`);
}

function optimizeModels() {
  const glbs = [...listFiles(CARS_DIR, '.glb'), ...listFiles(MODELS_DIR, '.glb')];
  const hasToktx = hasBin('toktx');
  console.log(`Optimizing ${glbs.length} GLBs with @gltf-transform/cli (Meshopt${hasToktx ? ' + KTX2' : ''})...`);
  for (const file of glbs) {
    const tmp = `${file}.opt.glb`;
    const cliArgs = [
      '@gltf-transform/cli', 'optimize', file, tmp,
      '--compress', 'meshopt',
      '--texture-compress', hasToktx ? 'ktx2' : 'webp',
    ];
    const r = spawnSync('npx', cliArgs, { stdio: 'inherit' });
    if (r.status === 0 && fs.existsSync(tmp)) {
      const before = fs.statSync(file).size;
      const after = fs.statSync(tmp).size;
      fs.renameSync(tmp, file);
      console.log(`  [GLB] ${path.basename(file)}: ${fmtMB(before)} -> ${fmtMB(after)}`);
    } else {
      console.warn(`  [GLB] skipped ${path.basename(file)} (install @gltf-transform/cli if offline)`);
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    }
  }
}

if (doAudit) auditAssets();
if (doTex) encodeTextures();
if (doModels) optimizeModels();
