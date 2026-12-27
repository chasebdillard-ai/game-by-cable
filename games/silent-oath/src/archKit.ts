import * as THREE from 'three/webgpu';
import { Batch, rng } from './geo';
import { pbr, plain, canvasTex } from './materials';
import { ZS, RW, SW, type CityData } from './city';

// Phase 2 Sculpted 1950s Italian-American Architectural Kit (30 modular elements):
// Eliminates flat-box silhouettes across Little Calabria & Pier Row while keeping GPU draw calls
// ultra-low via batched static geometry and GPU instancing. Includes baked vertical/crevice
// vertex-AO shading so cornices, corbels, balconies, and stoops read with real architectural relief.

export interface ArchLot {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  face: 'n' | 's' | 'e' | 'w';
  floors: number;
  shop?: string;
  special?: string;
  interior?: string;
  exposed: string;
}

const BLADE_LABELS = [
  ['CAFFÈ', '#1a2b1f', '#f4d38c'],
  ['FORNO', '#4d1f14', '#ffe0a3'],
  ['VINI', '#3c1218', '#f2cf88'],
  ['BARBIERE', '#162840', '#f5efe2'],
  ['FARMACIA', '#143828', '#e8f5e0'],
  ['TABACCHI', '#2a221c', '#f5c768'],
  ['PIZZERIA', '#5e1a16', '#fff0c8'],
  ['SARTORIA', '#1e2030', '#e3c786'],
] as const;

export function buildArchKit(city: CityData, lots: ArchLot[], quality: number) {
  const R = rng(195408);
  const g = new THREE.Group();
  g.name = 'archKit';
  const cast = quality >= 1;

  // Shared TSL materials (baked archGI enabled on stone/brick/trim!)
  const limestoneMat = pbr('stone', { vertexColors: true, archGI: true });
  const brickMat = pbr('brick2', { vertexColors: true, archGI: true });
  const ironMat = plain(0x191b1e, 0.42, 0.85);
  const brassMat = plain(0x3e3326, 0.52, 0.55);
  const bronzeMat = plain(0x4b5c4d, 0.46, 0.72); // weathered patinated piazza bronze
  const terraMat = plain(0xa64e32, 0.86, 0.04, { vertexColors: true });
  const redBoxMat = plain(0x9e1c18, 0.38, 0.45);
  const woodMat = plain(0x523724, 0.75, 0.05, { vertexColors: true });
  const foliageMat = plain(0x36522b, 0.85, 0, { vertexColors: true });
  const festoonMat = new THREE.MeshStandardNodeMaterial({
    color: 0xffe4a8,
    emissive: 0xffb858,
    emissiveIntensity: 0.4,
    roughness: 0.2,
  });
  city.neonMats.push(festoonMat);

  const B = {
    stone: new Batch(2.0),
    brick: new Batch(2.2),
    iron: new Batch(1.0),
    brass: new Batch(1.0),
    terra: new Batch(1.2),
    wood: new Batch(1.5),
    foliage: new Batch(1.0),
  };

  // Palette with baked crevice AO tints (undersides darker, upper ledges lighter)
  const stoneLight = new THREE.Color(0xe4dccb);
  const stoneMid = new THREE.Color(0xcfc5b2);
  const stoneAO = new THREE.Color(0x9a9080);
  const brickDark = new THREE.Color(0x7c4a3c);
  const flowerRed = new THREE.Color(0xb8322a);
  const leafGreen = new THREE.Color(0x3b582e);

  const groundH = 4.2;
  const floorH = 3.4;

  const faceInfo = (face: ArchLot['face']) => {
    switch (face) {
      case 'n': return { nx: 0, nz: -1, rot: Math.PI };
      case 's': return { nx: 0, nz: 1, rot: 0 };
      case 'w': return { nx: -1, nz: 0, rot: -Math.PI / 2 };
      default: return { nx: 1, nz: 0, rot: Math.PI / 2 };
    }
  };

  // Collect GPU-instanced transforms for high-count sculpted pieces (keeps draw calls low!)
  const balconyMatrices: THREE.Matrix4[] = [];
  const pedimentMatrices: THREE.Matrix4[] = [];
  const bladePlacements: { pos: THREE.Vector3; rotY: number; idx: number }[] = [];
  const festoonBulbs: THREE.Vector3[] = [];
  const wallLanterns: THREE.Vector3[] = [];
  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpS = new THREE.Vector3(1, 1, 1);
  const up = new THREE.Vector3(0, 1, 0);

  // ---------- 1. Per-Building Sculpted Masonry: Quoins, Corbels, Pilasters, Stoops, Balconies & Chimneys ----------
  let bladeIdx = 0;
  for (const l of lots) {
    const H = groundH + (l.floors - 1) * floorH;
    const { nx, nz, rot } = faceInfo(l.face);
    const horizontal = l.face === 'n' || l.face === 's';
    const width = horizontal ? l.x1 - l.x0 : l.z1 - l.z0;
    const fx = horizontal ? (l.x0 + l.x1) / 2 : (l.face === 'w' ? l.x0 : l.x1);
    const fz = horizontal ? (l.face === 'n' ? l.z0 : l.z1) : (l.z0 + l.z1) / 2;
    const ax = -nz;
    const az = nx;
    const P = (along: number, y: number, out: number) =>
      new THREE.Vector3(fx + ax * along + nx * out, y, fz + az * along + nz * out);
    tmpQ.setFromAxisAngle(up, rot);

    // 1A. Tiered Corbelled Roof Cornice + Baked-AO Soffit + Carved Corbel Modillions
    const eaveY = H - 0.12;
    const soffit = P(0, eaveY - 0.36, 0.22);
    B.stone.box(soffit.x, soffit.y, soffit.z, horizontal ? width / 2 + 0.14 : 0.22, 0.08, horizontal ? 0.22 : width / 2 + 0.14, 0, stoneAO);
    const crown = P(0, eaveY + 0.08, 0.36);
    B.stone.box(crown.x, crown.y, crown.z, horizontal ? width / 2 + 0.30 : 0.38, 0.11, horizontal ? 0.38 : width / 2 + 0.30, 0, stoneLight);
    const corbelStep = quality >= 2 ? 1.15 : 1.7;
    const nCorbels = Math.max(3, Math.floor((width - 0.8) / corbelStep));
    for (let i = 0; i < nCorbels; i++) {
      const along = -width / 2 + 0.45 + ((width - 0.9) * i) / Math.max(1, nCorbels - 1);
      const cb = P(along, eaveY - 0.18, 0.24);
      B.stone.box(cb.x, cb.y, cb.z, horizontal ? 0.10 : 0.18, 0.16, horizontal ? 0.18 : 0.10, 0, stoneMid);
    }

    // 1B. Upper-story Belt Courses (architectural horizontal moldings between floors)
    for (let f = 2; f < l.floors; f++) {
      const by = groundH + (f - 1) * floorH - 0.18;
      const bc = P(0, by, 0.09);
      B.stone.box(bc.x, bc.y, bc.z, horizontal ? width / 2 + 0.04 : 0.10, 0.07, horizontal ? 0.10 : width / 2 + 0.04, 0, stoneMid);
    }

    // 1C. Rusticated Limestone Corner Quoins (alternating long/short beveled blocks on facade ends)
    for (const sgn of [-1, 1]) {
      const endAlong = sgn * (width / 2 - 0.08);
      for (let qy = 0.75; qy < H - 0.65; qy += 0.68) {
        const longBlock = Math.floor(qy / 0.68) % 2 === 0;
        const bw = longBlock ? 0.34 : 0.20;
        const qp = P(endAlong - sgn * (bw * 0.5 - 0.08), qy, 0.075);
        B.stone.box(
          qp.x,
          qp.y,
          qp.z,
          horizontal ? bw : 0.09,
          0.26,
          horizontal ? 0.09 : bw,
          0,
          qy < 2.2 ? stoneAO : stoneLight
        );
      }
    }

    // 1D. Ground-Floor Fluted Stone Pilasters, Brass Kickplates & Awning Iron Brackets for shops
    if (l.shop && l.special !== 'garage' && l.special !== 'chop') {
      const sw = Math.min(width - 0.9, 9.1);
      for (const sgn of [-1, 1]) {
        const pil = P(sgn * (sw / 2 + 0.16), groundH * 0.5, 0.14);
        B.stone.box(pil.x, pil.y, pil.z, horizontal ? 0.22 : 0.15, groundH * 0.49, horizontal ? 0.15 : 0.22, 0, stoneMid);
        // Pilaster base plinth & Corinthian capital block
        const base = P(sgn * (sw / 2 + 0.16), 0.38, 0.18);
        B.stone.box(base.x, base.y, base.z, horizontal ? 0.28 : 0.19, 0.26, horizontal ? 0.19 : 0.28, 0, stoneAO);
        const cap = P(sgn * (sw / 2 + 0.16), groundH - 0.22, 0.20);
        B.stone.box(cap.x, cap.y, cap.z, horizontal ? 0.29 : 0.21, 0.18, horizontal ? 0.21 : 0.29, 0, stoneLight);
        // Decorative cast-iron awning support arms
        const arm = P(sgn * (sw / 2 - 0.12), 2.52, 0.88);
        B.iron.box(arm.x, arm.y, arm.z, horizontal ? 0.035 : 0.72, 0.035, horizontal ? 0.72 : 0.035);
      }
      // Ribbed brass storefront kickplates under display windows
      const glassW = (sw - 1.6) / 2;
      for (const sgn of [-1, 1]) {
        const kp = P(sgn * (0.8 + glassW / 2), 0.36, 0.23);
        B.brass.box(kp.x, kp.y, kp.z, horizontal ? glassW / 2 : 0.025, 0.20, horizontal ? 0.025 : glassW / 2);
      }
      // Hanging wrought-iron perpendicular blade sign on alternating shops
      if (R.chance(0.55) || l.special) {
        const sideSgn = R.chance(0.5) ? 1 : -1;
        const bp = P(sideSgn * (sw / 2 - 0.35), 3.72, 0.78);
        bladePlacements.push({ pos: bp, rotY: rot, idx: bladeIdx++ % BLADE_LABELS.length });
      }
      // Warm wrought-iron wall lanterns flanking shop doorways
      for (const sgn of [-1, 1]) {
        const lp = P(sgn * (sw / 2 + 0.16), 2.85, 0.34);
        B.iron.box(lp.x, lp.y + 0.14, lp.z, horizontal ? 0.04 : 0.14, 0.03, horizontal ? 0.14 : 0.04);
        B.iron.box(lp.x, lp.y - 0.02, lp.z, 0.09, 0.03, 0.09);
        B.iron.box(lp.x, lp.y + 0.12, lp.z, 0.11, 0.04, 0.11);
        wallLanterns.push(new THREE.Vector3(lp.x, lp.y + 0.05, lp.z));
      }
    } else if (!l.special || l.interior === 'apartment' || l.interior === 'home') {
      // 1E. Arched Stone Door Surround, Keystone & Wrought-Iron Stoop Handrails
      const doorAlong = 0;
      const archTop = P(doorAlong, 2.58, 0.14);
      B.stone.box(archTop.x, archTop.y, archTop.z, horizontal ? 0.92 : 0.15, 0.16, horizontal ? 0.15 : 0.92, 0, stoneLight);
      const keystone = P(doorAlong, 2.66, 0.20);
      B.stone.box(keystone.x, keystone.y, keystone.z, horizontal ? 0.18 : 0.20, 0.24, horizontal ? 0.20 : 0.18, 0, stoneLight);
      for (const sgn of [-1, 1]) {
        const jamb = P(doorAlong + sgn * 0.84, 1.32, 0.12);
        B.stone.box(jamb.x, jamb.y, jamb.z, horizontal ? 0.14 : 0.13, 1.24, horizontal ? 0.13 : 0.14, 0, stoneMid);
        // Wrought-iron stoop handrails
        const post = P(doorAlong + sgn * 0.88, 0.68, 0.88);
        B.iron.box(post.x, post.y, post.z, 0.03, 0.45, 0.03);
        const rail = P(doorAlong + sgn * 0.88, 1.05, 0.48);
        B.iron.box(rail.x, rail.y, rail.z, horizontal ? 0.025 : 0.42, 0.025, horizontal ? 0.42 : 0.025);
      }
      if (R.chance(0.5)) {
        const lp = P(0.95, 2.48, 0.26);
        B.iron.box(lp.x, lp.y + 0.12, lp.z, 0.09, 0.03, 0.09);
        wallLanterns.push(new THREE.Vector3(lp.x, lp.y + 0.04, lp.z));
      }
    }

    // 1F. Upper-Story Juliet Balconies (2nd/3rd floors) & Sculpted Window Pediments
    const cols = Math.max(1, Math.floor((width - 1.6) / 2.9));
    const spacing = width / cols;
    for (let f = 1; f < l.floors; f++) {
      const wy = groundH + (f - 1) * floorH + 1.65;
      for (let c = 0; c < cols; c++) {
        const along = -width / 2 + spacing * (c + 0.5);
        // Sculpted triangular/bracketed window pediments on 2nd story
        if (f === 1) {
          tmpM.compose(P(along, wy + 1.18, 0.14), tmpQ, tmpS);
          pedimentMatrices.push(tmpM.clone());
        }
        // Wrought-iron Juliet balconies with terracotta flower boxes on select upper windows
        if ((f === 1 || f === 2) && R.chance(l.special ? 0.45 : 0.26)) {
          tmpM.compose(P(along, wy - 1.06, 0.04), tmpQ, tmpS);
          balconyMatrices.push(tmpM.clone());
        }
      }
    }

    // 1G. Rooftop 1954 Brick Chimney Clusters with Terracotta Pots & Attic Skylights
    if (R.chance(0.55)) {
      const cx = R.range(l.x0 + 1.4, l.x1 - 1.4);
      const cz = R.range(l.z0 + 1.4, l.z1 - 1.4);
      B.brick.aabb(cx - 0.55, H, cz - 0.38, cx + 0.55, H + 1.9, cz + 0.38, brickDark, 'ny');
      B.stone.aabb(cx - 0.64, H + 1.88, cz - 0.46, cx + 0.64, H + 2.04, cz + 0.46, stoneMid, 'ny');
      for (const ox of [-0.26, 0.26]) {
        B.terra.aabb(cx + ox - 0.10, H + 2.04, cz - 0.10, cx + ox + 0.10, H + 2.48, cz + 0.10, new THREE.Color(0xaa5538), 'ny');
      }
    }
    if (R.chance(0.35)) {
      const sx = (l.x0 + l.x1) * 0.5 + R.range(-2, 2);
      const sz = (l.z0 + l.z1) * 0.5 + R.range(-2, 2);
      B.iron.aabb(sx - 1.1, H, sz - 0.85, sx + 1.1, H + 0.55, sz + 0.85, new THREE.Color(0x282c30), 'ny');
    }
  }

  // ---------- 2. GPU-Instanced Wrought-Iron Juliet Balconies + Terracotta Planters ----------
  if (balconyMatrices.length) {
    const balB = new Batch(1);
    const balStone = new THREE.Color(0xd0c7b4);
    const balIron = new THREE.Color(0x1b1e22);
    const balTerra = new THREE.Color(0xa64e32);
    // Stone floor slab + 2 underside corbel brackets
    balB.box(0, 0, 0.36, 0.94, 0.08, 0.38, 0, balStone);
    balB.box(-0.66, -0.18, 0.24, 0.11, 0.16, 0.24, 0, stoneAO);
    balB.box(0.66, -0.18, 0.24, 0.11, 0.16, 0.24, 0, stoneAO);
    // Wrought-iron top & bottom rails + side bars + balusters
    balB.box(0, 0.92, 0.70, 0.90, 0.032, 0.032, 0, balIron);
    balB.box(0, 0.16, 0.70, 0.90, 0.024, 0.024, 0, balIron);
    for (const sgn of [-1, 1]) {
      balB.box(sgn * 0.88, 0.92, 0.36, 0.03, 0.03, 0.36, 0, balIron);
      balB.box(sgn * 0.88, 0.52, 0.70, 0.03, 0.44, 0.03, 0, balIron);
    }
    for (let k = -6; k <= 6; k++) {
      balB.box(k * 0.135, 0.54, 0.70, 0.014, 0.38, 0.014, 0, balIron);
    }
    // Terracotta flower box with autumn foliage & crimson geranium blooms
    balB.box(0, 0.22, 0.56, 0.56, 0.13, 0.12, 0, balTerra);
    balB.box(0, 0.38, 0.56, 0.52, 0.09, 0.11, 0, leafGreen);
    balB.box(-0.24, 0.45, 0.58, 0.10, 0.06, 0.08, 0, flowerRed);
    balB.box(0.22, 0.46, 0.57, 0.11, 0.06, 0.08, 0, flowerRed);

    const balGeo = balB.build();
    const balMat = plain(0xffffff, 0.62, 0.28, { vertexColors: true }, true, true);
    const balInst = new THREE.InstancedMesh(balGeo, balMat, balconyMatrices.length);
    balconyMatrices.forEach((m, i) => balInst.setMatrixAt(i, m));
    balInst.castShadow = cast;
    balInst.receiveShadow = true;
    balInst.computeBoundingSphere();
    g.add(balInst);
  }

  // ---------- 3. GPU-Instanced Sculpted Stone Window Pediments ----------
  if (pedimentMatrices.length) {
    const pedB = new Batch(1);
    pedB.box(0, 0.04, 0.06, 0.88, 0.07, 0.15, 0, stoneLight);
    pedB.box(0, 0.18, 0.05, 0.64, 0.09, 0.12, 0, stoneMid);
    pedB.box(0, 0.28, 0.04, 0.34, 0.07, 0.10, 0, stoneLight);
    pedB.box(-0.76, -0.10, 0.04, 0.09, 0.14, 0.12, 0, stoneAO);
    pedB.box(0.76, -0.10, 0.04, 0.09, 0.14, 0.12, 0, stoneAO);
    const pedInst = new THREE.InstancedMesh(pedB.build(), limestoneMat, pedimentMatrices.length);
    pedimentMatrices.forEach((m, i) => pedInst.setMatrixAt(i, m));
    pedInst.castShadow = false;
    pedInst.receiveShadow = true;
    pedInst.computeBoundingSphere();
    g.add(pedInst);
  }

  // ---------- 4. Hanging Wrought-Iron Storefront Blade Signs ----------
  const bladeMats = BLADE_LABELS.map(([label, bg, fg]) => {
    const t = canvasTex(256, 96, (c, w, h) => {
      c.fillStyle = bg; c.fillRect(0, 0, w, h);
      c.strokeStyle = fg; c.lineWidth = 5; c.strokeRect(5, 5, w - 10, h - 10);
      c.fillStyle = fg; c.font = 'bold 34px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(label, w / 2, h / 2 + 2);
    });
    const m = new THREE.MeshStandardNodeMaterial({ map: t, emissive: new THREE.Color(fg), emissiveMap: t, emissiveIntensity: 0.45, roughness: 0.45 });
    city.neonMats.push(m);
    return m;
  });
  const bladeGeo = new THREE.BoxGeometry(0.08, 0.48, 1.15);
  const bracketGeo = new THREE.BoxGeometry(0.05, 0.05, 1.28);
  for (const bp of bladePlacements) {
    const grp = new THREE.Group();
    grp.position.copy(bp.pos);
    grp.rotation.y = bp.rotY;
    const arm = new THREE.Mesh(bracketGeo, ironMat);
    arm.position.set(0, 0.30, -0.14);
    const sign = new THREE.Mesh(bladeGeo, bladeMats[bp.idx]);
    sign.castShadow = cast;
    grp.add(arm, sign);
    g.add(grp);
  }

  // ---------- 5. Warm Overhead Edison Festoon Street Garlands (Via Lucella & Piazza Santa Lucella) ----------
  const garlandPts: THREE.Vector3[] = [];
  const addGarland = (a: THREE.Vector3, b: THREE.Vector3, sag = 0.85, bulbs = 9) => {
    const segs = bulbs + 1;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs;
      const t1 = (i + 1) / segs;
      const p0 = a.clone().lerp(b, t0); p0.y -= Math.sin(t0 * Math.PI) * sag;
      const p1 = a.clone().lerp(b, t1); p1.y -= Math.sin(t1 * Math.PI) * sag;
      garlandPts.push(p0, p1);
      if (i > 0 && i < segs) festoonBulbs.push(p0.clone().add(new THREE.Vector3(0, -0.09, 0)));
    }
  };
  // String warm Italian festival lights across Via Lucella (x = -40 and x = 30) and Piazza Santa Lucella
  for (const z of [-12, 6, 24, 58, 76]) {
    addGarland(new THREE.Vector3(-40 - RW - SW + 0.3, 6.2, z), new THREE.Vector3(-40 + RW + SW - 0.3, 6.2, z + 3.2), 0.9, 9);
    addGarland(new THREE.Vector3(30 - RW - SW + 0.3, 6.2, z + 2), new THREE.Vector3(30 + RW + SW - 0.3, 6.2, z - 1.5), 0.9, 9);
  }
  // Crossing festival strands framing Piazza Santa Lucella fountain
  addGarland(new THREE.Vector3(-22, 6.5, 11), new THREE.Vector3(11, 6.5, 25), 1.35, 13);
  addGarland(new THREE.Vector3(-22, 6.5, 25), new THREE.Vector3(11, 6.5, 11), 1.35, 13);

  if (garlandPts.length) {
    const wireG = new THREE.BufferGeometry().setFromPoints(garlandPts);
    g.add(new THREE.LineSegments(wireG, new THREE.LineBasicNodeMaterial({ color: 0x1a1a1c })));
  }
  if (festoonBulbs.length) {
    const bulbG = new THREE.SphereGeometry(0.075, 6, 6);
    const bulbInst = new THREE.InstancedMesh(bulbG, festoonMat, festoonBulbs.length);
    festoonBulbs.forEach((p, i) => {
      tmpM.makeTranslation(p.x, p.y, p.z);
      bulbInst.setMatrixAt(i, tmpM);
    });
    bulbInst.computeBoundingSphere();
    g.add(bulbInst);
  }
  if (wallLanterns.length) {
    const lantMat = new THREE.MeshStandardNodeMaterial({
      color: 0xffd58a,
      emissive: 0xffa63e,
      emissiveIntensity: 1.4,
      roughness: 0.18,
    });
    city.neonMats.push(lantMat);
    const lantG = new THREE.BoxGeometry(0.14, 0.22, 0.14);
    const lantInst = new THREE.InstancedMesh(lantG, lantMat, wallLanterns.length);
    wallLanterns.forEach((p, i) => {
      tmpM.makeTranslation(p.x, p.y, p.z);
      lantInst.setMatrixAt(i, tmpM);
    });
    lantInst.computeBoundingSphere();
    g.add(lantInst);
  }

  // ---------- 6. Sidewalk Café Bistro Sets (Forno Valli & Piazza Santa Lucella) ----------
  const clothTex = canvasTex(64, 64, (c, w, h) => {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      c.fillStyle = (x + y) % 2 ? '#b82420' : '#f4eee2';
      c.fillRect((x * w) / 8, (y * h) / 8, w / 8, h / 8);
    }
  });
  const clothMat = plain(0xffffff, 0.85, 0, { map: clothTex });
  const cafeSpots: [number, number][] = [
    [-16, 17.5], [-16, 22.5], [6, 17.5], [6, 22.5], // Piazza Santa Lucella terrace
    [36.6, 2.0], [36.6, 8.2],                       // Outside Forno Valli bakery
  ];
  const tableTopG = new THREE.CylinderGeometry(0.46, 0.46, 0.05, 14);
  const tablePedG = new THREE.CylinderGeometry(0.05, 0.24, 0.72, 10);
  const chairSeatG = new THREE.CylinderGeometry(0.20, 0.20, 0.04, 10);
  for (const [tx, tz] of cafeSpots) {
    const cg = new THREE.Group();
    cg.position.set(tx, 0.15, tz);
    const ped = new THREE.Mesh(tablePedG, ironMat); ped.position.y = 0.36; ped.castShadow = cast;
    const top = new THREE.Mesh(tableTopG, clothMat); top.position.y = 0.74; top.castShadow = cast; top.receiveShadow = true;
    cg.add(ped, top);
    for (const sgn of [-1, 1]) {
      const seat = new THREE.Mesh(chairSeatG, woodMat); seat.position.set(sgn * 0.78, 0.44, 0); seat.castShadow = cast;
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.34), ironMat); back.position.set(sgn * 0.96, 0.66, 0);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.16, 0.44, 8), ironMat); leg.position.set(sgn * 0.78, 0.22, 0);
      cg.add(seat, back, leg);
    }
    g.add(cg);
  }

  // ---------- 7. 1954 Red Cast-Iron Fire-Alarm Call Boxes & Porto Vero Chronicle Newspaper Boxes ----------
  const newsTex = canvasTex(128, 160, (c, w, h) => {
    c.fillStyle = '#253545'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#eae2cf'; c.fillRect(12, 16, w - 24, 86);
    c.fillStyle = '#181410'; c.font = 'bold 14px Georgia, serif'; c.textAlign = 'center';
    c.fillText('PORTO VERO', w / 2, 34);
    c.fillText('CHRONICLE', w / 2, 50);
    c.fillStyle = '#8a1e18'; c.fillRect(20, 58, w - 40, 3);
    c.fillStyle = '#333'; c.font = '9px Georgia, serif';
    c.fillText('DOCK STRIKE LOOMS', w / 2, 76);
    c.fillText('5¢ · OCTOBER 1954', w / 2, 92);
  });
  const newsMat = plain(0xffffff, 0.55, 0.25, { map: newsTex });
  const alarmGlobeMat = new THREE.MeshStandardNodeMaterial({ color: 0xffa640, emissive: 0xff6a18, emissiveIntensity: 1.6, roughness: 0.2 });
  city.neonMats.push(alarmGlobeMat);

  for (const ix of [-40, 30]) {
    for (const iz of [-30, 40]) {
      // Iconic 1954 red fire-alarm pedestal at NW sidewalk corner
      const fx0 = ix - RW - 1.35;
      const fz0 = iz - RW - 1.35;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.10, 1.45, 8), ironMat);
      post.position.set(fx0, 0.15 + 0.725, fz0); post.castShadow = cast;
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 0.24), redBoxMat);
      box.position.set(fx0, 0.15 + 1.25, fz0); box.castShadow = cast;
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), alarmGlobeMat);
      globe.position.set(fx0, 0.15 + 1.62, fz0);
      g.add(post, box, globe);

      // Porto Vero Chronicle newspaper box at SE sidewalk corner
      const nx0 = ix + RW + 1.4;
      const nz0 = iz + RW + 1.4;
      const nb = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.96, 0.40), newsMat);
      nb.position.set(nx0, 0.15 + 0.48, nz0); nb.castShadow = cast; nb.receiveShadow = true;
      g.add(nb);
    }
  }

  // ---------- 8. Pier Row Industrial Warehouse Architectural Relief ----------
  const warehouseGlowMat = new THREE.MeshStandardNodeMaterial({
    color: 0x20262b,
    emissive: 0xffc478,
    emissiveIntensity: 0.55,
    roughness: 0.15,
    metalness: 0.25,
  });
  city.neonMats.push(warehouseGlowMat);
  const warehouseRanges: [number, number][] = [[-145, -100], [10, 60], [80, 145]];
  const whZ0 = ZS[3] + RW + 8;
  const whZ1 = 121;
  for (const [wx0, wx1] of warehouseRanges) {
    // Corbelled concrete parapet coping along roof edge
    B.stone.aabb(wx0 - 0.2, 8.85, whZ0 - 0.2, wx1 + 0.2, 9.25, whZ1 + 0.2, stoneMid, 'ny');
    // Heavy brick pilasters + loading bay steel lintels + timber dock bumpers facing street & harbor
    for (let px = wx0 + 2; px <= wx1 - 2; px += 7.5) {
      B.brick.aabb(px - 0.42, 0, whZ0 - 0.28, px + 0.42, 9.0, whZ0 + 0.05, brickDark, 'ny');
      B.brick.aabb(px - 0.42, 0, whZ1 - 0.05, px + 0.42, 9.0, whZ1 + 0.28, brickDark, 'ny');
    }
    // Steel cargo doors & multi-pane industrial clerestory factory windows
    for (let bx = wx0 + 6; bx <= wx1 - 6; bx += 12) {
      B.iron.aabb(bx - 2.3, 3.85, whZ0 - 0.18, bx + 2.3, 4.15, whZ0 + 0.04, new THREE.Color(0x242628), 'ny');
      B.wood.aabb(bx - 2.4, 0.55, whZ0 - 0.22, bx + 2.4, 0.85, whZ0 + 0.02, new THREE.Color(0x52402d), 'ny');
      const cw = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.55, 0.08), warehouseGlowMat);
      cw.position.set(bx, 6.7, whZ0 - 0.06);
      g.add(cw);
      const cw2 = cw.clone();
      cw2.position.z = whZ1 + 0.06;
      g.add(cw2);
    }
  }

  // ---------- 9. Piazza Santa Lucella Sculpted Fountain Upgrade (Bronze Lion Spouts & Water Arcs) ----------
  const fX = -5, fZ = 20;
  const jetMat = new THREE.MeshPhysicalNodeMaterial({
    color: 0xd0eef5,
    roughness: 0.06,
    metalness: 0.0,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const dx = Math.cos(a), dz = Math.sin(a);
    // Bronze spout head
    const spout = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), bronzeMat);
    spout.position.set(fX + dx * 0.48, 2.22, fZ + dz * 0.48);
    g.add(spout);
    // Shimmering parabolic water jet arc into the basin
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s <= 8; s++) {
      const t = s / 8;
      pts.push(new THREE.Vector3(fX + dx * (0.55 + t * 1.55), 2.22 + t * 0.22 - t * t * 1.68, fZ + dz * (0.55 + t * 1.55)));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const jet = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.032, 6, false), jetMat);
    g.add(jet);
  }
  // Carved stone piazza bollards framing the central fountain square
  for (const [bx, bz] of [[-12, 13], [2, 13], [-12, 27], [2, 27]]) {
    B.stone.aabb(bx - 0.28, 0.15, bz - 0.28, bx + 0.28, 1.05, bz + 0.28, stoneLight, 'ny');
    B.stone.aabb(bx - 0.34, 1.02, bz - 0.34, bx + 0.34, 1.14, bz + 0.34, stoneMid, 'ny');
  }

  // ---------- 10. Emit Batched Static Meshes ----------
  const emit = (batch: Batch, mat: THREE.Material, castSh = true) => {
    if (batch.empty) return;
    const mesh = new THREE.Mesh(batch.build(), mat);
    mesh.castShadow = castSh && cast;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    g.add(mesh);
  };
  emit(B.stone, limestoneMat, true);
  emit(B.brick, brickMat, true);
  emit(B.iron, ironMat, false);
  emit(B.brass, brassMat, false);
  emit(B.terra, terraMat, true);
  emit(B.wood, woodMat, true);
  emit(B.foliage, foliageMat, false);

  city.group.add(g);
}
