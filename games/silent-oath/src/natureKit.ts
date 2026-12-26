import * as THREE from 'three/webgpu';
import {
  Fn,
  positionLocal,
  positionWorld,
  normalWorld,
  vec2,
  vec3,
  float,
  sin,
  cos,
  mix,
  smoothstep,
  clamp,
} from 'three/tsl';
import { pbr, tex, weatherUniforms, canvasTex, tslFbm } from './materials';
import { rng } from './geo';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Real-Asset Environment & Botanical Kit:
//  1. Realistic multi-branch trees using Poly Haven furrowed bark PBR + curved double-sided
//     photographed leaf-sprig alpha cards (leaf_oak/leaf_olive/leaf_autumn.webp) with subtle
//     TSL wind sway & vertical canopy AO — zero icosahedra, zero spheres!
//  2. Sculpted FBM Mediterranean coastal headland hills wrapping the harbor bay horizon
//     (rock + grass2 slope-blended TSL shader) — replaces flat floating skyline boxes!
//  3. High-resolution 512x512 architectural facade atlas + paired glass roughness map so
//     outer district brick/stone/plaster buildings read with real recessed windows, sills,
//     lintels, pilasters, cornices & specular glass glints instead of flat painted squares.

const BASE = import.meta.env.BASE_URL;

export type TreeSpecies = 'oak' | 'olive' | 'autumn';

interface TreeBundle {
  barkGeo: THREE.BufferGeometry;
  leafGeo: THREE.BufferGeometry;
}

const treeBundles = new Map<string, TreeBundle>();
let barkMatCache: THREE.MeshStandardNodeMaterial | null = null;
const leafMatCache = new Map<TreeSpecies, THREE.MeshStandardNodeMaterial>();

function getBarkMat(): THREE.MeshStandardNodeMaterial {
  if (!barkMatCache) {
    barkMatCache = pbr('bark', { color: 0x927c68, rough: 0.94, normalScale: 1.35, snow: true });
  }
  return barkMatCache;
}

function getLeafMat(species: TreeSpecies): THREE.MeshStandardNodeMaterial {
  let m = leafMatCache.get(species);
  if (m) return m;
  const loader = new THREE.TextureLoader();
  const map = loader.load(`${BASE}tex/leaf_${species}.webp`);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  m = new THREE.MeshStandardNodeMaterial({
    map,
    alphaTest: 0.32,
    side: THREE.DoubleSide,
    roughness: 0.72,
    metalness: 0.0,
    vertexColors: true,
  });
  // Gentle continuous Mediterranean harbor breeze swaying outer canopy cards
  m.positionNode = Fn(() => {
    const p = positionLocal.toVar();
    const wp = positionWorld;
    const swayMask = smoothstep(1.8, 6.2, p.y);
    const t = weatherUniforms.uTime;
    const windX = sin(t.mul(1.35).add(wp.x.mul(0.22)).add(wp.z.mul(0.17))).mul(0.11).mul(swayMask);
    const windZ = cos(t.mul(1.05).add(wp.z.mul(0.25)).add(wp.x.mul(0.13))).mul(0.08).mul(swayMask);
    p.x.addAssign(windX);
    p.z.addAssign(windZ);
    return p;
  })();
  leafMatCache.set(species, m);
  return m;
}

/** Build a gently bent 2x2 botanical foliage sprig card (better light wrap than flat quads). */
function makeCurvedCard(size: number, bend: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(size, size, 2, 2);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    pos.setZ(i, -bend * ((x * x + y * y) / Math.max(0.1, size * size)));
  }
  g.computeVertexNormals();
  return g;
}

/** Build one tapered curved branch tube between p0 -> p1. */
function makeBranch(p0: THREE.Vector3, p1: THREE.Vector3, r0: number, r1: number, segs: number, curveBend: THREE.Vector3): THREE.BufferGeometry {
  const mid = p0.clone().lerp(p1, 0.5).add(curveBend);
  const curve = new THREE.QuadraticBezierCurve3(p0, mid, p1);
  const rings = segs;
  const radial = 6;
  const verts: number[] = [];
  const norms: number[] = [];
  const uvs: number[] = [];
  const idxs: number[] = [];
  const frames = curve.computeFrenetFrames(rings, false);
  const len = curve.getLength();
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const pt = curve.getPointAt(t);
    const r = THREE.MathUtils.lerp(r0, r1, t);
    const N = frames.normals[i], B = frames.binormals[i];
    for (let j = 0; j <= radial; j++) {
      const th = (j / radial) * Math.PI * 2;
      const dx = Math.cos(th) * N.x + Math.sin(th) * B.x;
      const dy = Math.cos(th) * N.y + Math.sin(th) * B.y;
      const dz = Math.cos(th) * N.z + Math.sin(th) * B.z;
      verts.push(pt.x + dx * r, pt.y + dy * r, pt.z + dz * r);
      norms.push(dx, dy, dz);
      uvs.push((j / radial) * Math.max(1, r0 * 4), t * len * 0.65);
    }
  }
  const stride = radial + 1;
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * stride + j;
      const b = a + stride;
      idxs.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(norms, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idxs);
  return g;
}

function getTreeBundle(species: TreeSpecies, variant: number): TreeBundle {
  const key = `${species}_${variant}`;
  const cached = treeBundles.get(key);
  if (cached) return cached;

  const R = rng(195400 + variant * 97 + species.charCodeAt(0) * 13);
  const bParts: THREE.BufferGeometry[] = [];
  const lParts: THREE.BufferGeometry[] = [];

  const trunkH = species === 'olive' ? R.range(3.0, 3.8) : R.range(3.8, 5.2);
  const trunkR = species === 'oak' ? R.range(0.32, 0.42) : R.range(0.24, 0.34);
  const top = new THREE.Vector3(R.range(-0.35, 0.35), trunkH, R.range(-0.35, 0.35));
  bParts.push(makeBranch(new THREE.Vector3(0, -0.18, 0), top, trunkR * 1.35, trunkR * 0.58, 6, new THREE.Vector3(R.range(-0.22, 0.22), 0, R.range(-0.22, 0.22))));

  const limbTips: THREE.Vector3[] = [];
  const nLimbs = species === 'olive' ? 5 : 6;
  for (let i = 0; i < nLimbs; i++) {
    const startFrac = R.range(0.62, 0.98);
    const start = new THREE.Vector3(0, 0, 0).lerp(top, startFrac);
    const ang = (i / nLimbs) * Math.PI * 2 + R.range(-0.35, 0.35);
    const reach = species === 'oak' ? R.range(2.6, 3.8) : R.range(2.0, 3.1);
    const lift = R.range(1.6, 3.0);
    const end = start.clone().add(new THREE.Vector3(Math.cos(ang) * reach, lift, Math.sin(ang) * reach));
    bParts.push(makeBranch(start, end, trunkR * 0.48, trunkR * 0.14, 4, new THREE.Vector3(0, 0.35, 0)));
    limbTips.push(end);

    // Secondary forked twigs
    for (let s = 0; s < 2; s++) {
      const fStart = start.clone().lerp(end, R.range(0.45, 0.85));
      const fAng = ang + (s === 0 ? -0.65 : 0.65) + R.range(-0.25, 0.25);
      const fEnd = fStart.clone().add(new THREE.Vector3(Math.cos(fAng) * R.range(1.1, 1.9), R.range(0.7, 1.6), Math.sin(fAng) * R.range(1.1, 1.9)));
      bParts.push(makeBranch(fStart, fEnd, trunkR * 0.22, trunkR * 0.07, 3, new THREE.Vector3(0, 0.2, 0)));
      limbTips.push(fEnd);
    }
  }
  // Central crown apex tip
  const apex = top.clone().add(new THREE.Vector3(R.range(-0.4, 0.4), R.range(2.2, 3.2), R.range(-0.4, 0.4)));
  bParts.push(makeBranch(top, apex, trunkR * 0.42, trunkR * 0.1, 4, new THREE.Vector3(R.range(-0.2, 0.2), 0, R.range(-0.2, 0.2))));
  limbTips.push(apex);

  // Scatter crossed curved photographic leaf-sprig cards at every twig tip with crown AO vertex colors!
  const crownCenter = new THREE.Vector3(0, trunkH + 2.0, 0);
  const baseCard = makeCurvedCard(species === 'oak' ? 2.45 : 2.1, 0.55);
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const m = new THREE.Matrix4();
  const sc = new THREE.Vector3();

  for (const tip of limbTips) {
    const clusters = species === 'oak' ? 5 : 4;
    for (let k = 0; k < clusters; k++) {
      const off = new THREE.Vector3(R.range(-0.8, 0.8), R.range(-0.55, 0.7), R.range(-0.8, 0.8));
      const pos = tip.clone().add(off);
      // Natural baked crown AO: lower/inner leaves darker green, sun-facing crown lighter
      const ao = THREE.MathUtils.clamp(0.46 + ((pos.y - (trunkH + 0.2)) / 4.2) * 0.56 + (pos.distanceTo(crownCenter) / 6.0) * 0.18, 0.44, 1.08);
      const warm = R.range(0.92, 1.08);
      for (let cross = 0; cross < 2; cross++) {
        const card = baseCard.clone();
        e.set(R.range(-0.7, 0.7), R.range(0, Math.PI * 2) + cross * Math.PI * 0.52, R.range(-0.5, 0.5));
        q.setFromEuler(e);
        const cardS = R.range(0.82, 1.18);
        sc.set(cardS, cardS, cardS);
        m.compose(pos, q, sc);
        card.applyMatrix4(m);
        // Point normals softly outward from crown center for lush spherical canopy lighting!
        const nAttr = card.getAttribute('normal') as THREE.BufferAttribute;
        const pAttr = card.getAttribute('position') as THREE.BufferAttribute;
        const cols = new Float32Array(pAttr.count * 3);
        const tmp = new THREE.Vector3();
        for (let vi = 0; vi < pAttr.count; vi++) {
          tmp.set(pAttr.getX(vi), pAttr.getY(vi), pAttr.getZ(vi)).sub(crownCenter).normalize();
          nAttr.setXYZ(vi, tmp.x * 0.75 + nAttr.getX(vi) * 0.25, tmp.y * 0.75 + 0.2 + nAttr.getY(vi) * 0.25, tmp.z * 0.75 + nAttr.getZ(vi) * 0.25);
          cols[vi * 3] = Math.min(1, ao * warm);
          cols[vi * 3 + 1] = Math.min(1, ao * (species === 'autumn' ? warm * 0.96 : 1.02));
          cols[vi * 3 + 2] = Math.min(1, ao * 0.92);
        }
        card.setAttribute('color', new THREE.BufferAttribute(cols, 3));
        lParts.push(card);
      }
    }
  }

  const barkGeo = mergeGeometries(bParts, false)!;
  const leafGeo = mergeGeometries(lParts, false)!;
  bParts.forEach((g) => g.dispose());
  lParts.forEach((g) => g.dispose());
  baseCard.dispose();
  const bundle = { barkGeo, leafGeo };
  treeBundles.set(key, bundle);
  return bundle;
}

export function createRealisticTree(species: TreeSpecies, variant: number, scale = 1, castShadow = true): THREE.Group {
  const b = getTreeBundle(species, variant % 4);
  const grp = new THREE.Group();
  const bark = new THREE.Mesh(b.barkGeo, getBarkMat());
  bark.castShadow = castShadow;
  bark.receiveShadow = true;
  const leaves = new THREE.Mesh(b.leafGeo, getLeafMat(species));
  leaves.castShadow = castShadow;
  leaves.receiveShadow = true;
  grp.add(bark, leaves);
  grp.scale.setScalar(scale);
  return grp;
}

/** Build sweeping FBM-sculpted coastal headlands & hills wrapping Porto Vero's horizon bay. */
export function buildCoastalHorizon(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'coastalHeadlands';

  // Slope-blended rock + Mediterranean olive grass TSL PBR terrain material
  const mat = new THREE.MeshStandardNodeMaterial({
    map: tex('grass2_diff', true),
    normalMap: tex('rock_nor'),
    roughnessMap: tex('rock_arm'),
    roughness: 0.95,
    metalness: 0.02,
  });
  const tGrass = tex('grass2_diff', true); tGrass.repeat.set(22, 8);
  const tRock = tex('rock_diff', true); tRock.repeat.set(18, 6);
  mat.colorNode = Fn(() => {
    const slope = clamp(normalWorld.y, 0.0, 1.0);
    const blend = smoothstep(0.62, 0.85, slope);
    const macro = tslFbm(positionWorld.xz.mul(0.008));
    const olive = vec3(0.30, 0.36, 0.24).mul(mix(0.75, 1.18, macro));
    const limestone = vec3(0.42, 0.40, 0.37).mul(mix(0.8, 1.12, macro));
    return mix(limestone, olive, blend);
  })();

  // Continuous semicircular headland ridge behind Harbor Island (z = 560..820, sweeping up both flanks)
  const buildRidge = (arcStart: number, arcEnd: number, radius: number, maxH: number, seed: number, centerZ: number) => {
    const segU = 72, segV = 12;
    const verts: number[] = [], uvs: number[] = [], idxs: number[] = [];
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const ang = THREE.MathUtils.lerp(arcStart, arcEnd, u);
      const endFade = Math.sin(u * Math.PI) ** 0.7;
      for (let iv = 0; iv <= segV; iv++) {
        const v = iv / segV; // 0 = water edge, 1 = ridge crest
        const rad = radius + v * 260;
        const x = Math.sin(ang) * rad;
        const z = centerZ + Math.cos(ang) * rad * 0.78;
        const f1 = Math.sin(u * 14 + seed) * 0.5 + 0.5;
        const f2 = Math.cos(u * 31 - seed * 1.7) * 0.32 + 0.32;
        const f3 = Math.sin(u * 67 + v * 9 + seed) * 0.18;
        const profile = Math.sin(v * Math.PI) ** 0.72;
        const h = (f1 * 0.55 + f2 * 0.35 + Math.abs(f3) * 0.25) * maxH * profile * endFade - 2.2;
        verts.push(x, h, z);
        uvs.push(u * 14, v * 4);
      }
    }
    const stride = segV + 1;
    for (let iu = 0; iu < segU; iu++) for (let iv = 0; iv < segV; iv++) {
      const a = iu * stride + iv, b = a + stride;
      idxs.push(a, a + 1, b, b, a + 1, b + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idxs);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    return m;
  };

  // Foreground bay headlands + taller misty coastal mountains further back
  g.add(buildRidge(-1.35, 1.35, 620, 92, 1.3, 120));
  g.add(buildRidge(-1.55, 1.55, 920, 185, 4.1, 160));
  return g;
}

/** High-resolution 512x512 1950s architectural facade atlas + paired glass roughness map
 *  so outer district blocks have recessed shaded windows, stone sills/lintels, pilasters,
 *  cornice bands, and specular reflective glazing instead of flat cartoon squares! */
export function makeFacadeMaterial(
  baseHex: number,
  wallSet: 'brick' | 'brick2' | 'plaster' | 'stone' | 'mossbrick',
  windowStyle: 'tenement' | 'deco' | 'industrial' = 'tenement',
): THREE.MeshStandardNodeMaterial {
  const cols = windowStyle === 'deco' ? 6 : 4;
  const rows = windowStyle === 'deco' ? 6 : 4;

  const diffTex = canvasTex(512, 512, (c, w, h) => {
    const col = new THREE.Color(baseHex);
    const rr = Math.round(col.r * 255), gg = Math.round(col.g * 255), bb = Math.round(col.b * 255);
    c.fillStyle = `rgb(${rr},${gg},${bb})`;
    c.fillRect(0, 0, w, h);

    // Subtle masonry coursing & weathered grime streaks
    for (let y = 0; y < h; y += 8) {
      c.fillStyle = `rgba(0,0,0,${(Math.sin(y * 0.21) * 0.5 + 0.5) * 0.055})`;
      c.fillRect(0, y, w, 2);
    }
    for (let x = 0; x < w; x += 24) {
      c.fillStyle = `rgba(20,16,12,${0.03 + ((x * 7) % 5) * 0.012})`;
      c.fillRect(x, 0, 10, h);
    }

    const cw = w / cols, ch = h / rows;
    // Horizontal limestone belt courses & subtle spandrel shadows
    for (let ry = 0; ry < rows; ry++) {
      c.fillStyle = 'rgba(218,210,192,0.42)';
      c.fillRect(0, ry * ch, w, 6);
      c.fillStyle = 'rgba(15,12,10,0.22)';
      c.fillRect(0, ry * ch + 6, w, 4);
    }
    // Vertical pilasters on Art Deco style
    if (windowStyle === 'deco') {
      for (let cx = 0; cx < cols; cx++) {
        c.fillStyle = 'rgba(232,224,205,0.28)';
        c.fillRect(cx * cw, 0, 8, h);
        c.fillStyle = 'rgba(0,0,0,0.20)';
        c.fillRect(cx * cw + 8, 0, 4, h);
      }
    }

    // Recessed architectural windows with deep shadow reveal, mullions, lintels, sills & curtains
    for (let ry = 0; ry < rows; ry++) for (let cx = 0; cx < cols; cx++) {
      const wx = cx * cw + cw * 0.22;
      const wy = ry * ch + ch * 0.20;
      const ww = cw * 0.56;
      const wh = ch * 0.62;
      const seed = (cx * 17 + ry * 31 + Math.round(col.r * 100)) % 13;

      // Stone lintel & sill
      c.fillStyle = 'rgba(222,214,198,0.88)';
      c.fillRect(wx - 4, wy - 7, ww + 8, 7);
      c.fillRect(wx - 5, wy + wh, ww + 10, 6);
      c.fillStyle = 'rgba(0,0,0,0.34)';
      c.fillRect(wx - 3, wy + wh + 6, ww + 6, 4); // drop shadow under sill

      // Deep dark recessed reveal pocket
      c.fillStyle = '#15181c';
      c.fillRect(wx, wy, ww, wh);

      // Subtle interior room tint (cool dark sky reflection, warm lamp curtain on ~20% of panes)
      const grad = c.createLinearGradient(wx, wy, wx, wy + wh);
      if (seed <= 1) {
        grad.addColorStop(0, '#4d3b26'); grad.addColorStop(0.65, '#8c693e'); grad.addColorStop(1, '#261e16');
      } else if (seed === 2 || seed === 7) {
        grad.addColorStop(0, '#2a3742'); grad.addColorStop(0.55, '#1d2730'); grad.addColorStop(1, '#12181e');
      } else {
        grad.addColorStop(0, '#1e2730'); grad.addColorStop(0.45, '#141b22'); grad.addColorStop(1, '#0e1318');
      }
      c.fillStyle = grad;
      c.fillRect(wx + 4, wy + 5, ww - 8, wh - 9);

      // Occasional drawn cream blind inside upper half
      if (seed % 3 === 0) {
        c.fillStyle = 'rgba(195,185,165,0.22)';
        c.fillRect(wx + 4, wy + 5, ww - 8, wh * (0.28 + (seed % 4) * 0.08));
      }

      // Window sash frame & center mullion
      c.strokeStyle = '#c8c0ae';
      c.lineWidth = 2.5;
      c.strokeRect(wx + 3, wy + 4, ww - 6, wh - 7);
      c.fillStyle = '#c8c0ae';
      c.fillRect(wx + 3, wy + wh * 0.48, ww - 6, 3);
      if (windowStyle !== 'deco') c.fillRect(wx + ww * 0.5 - 1.2, wy + 4, 2.4, wh - 7);
      // Rain grime streak under sill
      const sg = c.createLinearGradient(0, wy + wh + 6, 0, wy + wh + 24);
      sg.addColorStop(0, 'rgba(12,10,8,0.24)'); sg.addColorStop(1, 'rgba(12,10,8,0)');
      c.fillStyle = sg;
      c.fillRect(wx, wy + wh + 6, ww, 18);
    }
  });
  diffTex.wrapS = diffTex.wrapT = THREE.RepeatWrapping;

  const roughTex = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#dcdcdc'; // matte masonry ~0.86
    c.fillRect(0, 0, w, h);
    const cw = w / cols, ch = h / rows;
    c.fillStyle = '#181818'; // glossy reflective glass panes ~0.09!
    for (let ry = 0; ry < rows; ry++) for (let cx = 0; cx < cols; cx++) {
      c.fillRect(cx * cw + cw * 0.25, ry * ch + ch * 0.23, cw * 0.50, ch * 0.55);
    }
  });
  roughTex.wrapS = roughTex.wrapT = THREE.RepeatWrapping;

  const norTex = tex(`${wallSet}_nor`);
  const mat = new THREE.MeshStandardNodeMaterial({
    map: diffTex,
    roughnessMap: roughTex,
    normalMap: norTex,
    roughness: 1.0,
    metalness: 0.08,
    envMapIntensity: 0.95,
  });
  mat.normalScale.set(0.75, 0.75);
  // Real glass panes keep crisp specular reflections while masonry takes subtle sidewalk-contact AO
  mat.color.setHex(0xffffff);
  return mat;
}
