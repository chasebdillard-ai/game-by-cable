import * as THREE from 'three';
import { Batch, rng } from './geo';
import { plain, canvasTex } from './materials';
import { XS, ZS, RW, SW, WORLD, type CityData } from './city';

// High-craft 1950s Little Calabria urban detail layer:
// - Crosswalks, stop lines, cast-iron manholes & storm drain grates
// - 4-way 1950s cast-iron traffic signals with glowing red/amber/green lenses
// - Street trees in iron-grated curb planters (Piazza & avenues)
// - Overhead catenary utility wires strung across Little Calabria streets
// - 3D landmark dressing: Bijou Theatre illuminated marquee, spinning barber pole, Diner neon blade
// - Detailed Pier 9 troopship superstructure (lit portholes, lifeboats on davits, cargo masts, mooring hawsers & dock lamps)
// - Rooftop 1954 Yagi TV antennas & exhaust vents

export function decorateCity(city: CityData, quality: number) {
  const R = rng(195402);
  const g = new THREE.Group();
  g.name = 'cityDetail';
  const cast = quality >= 1;

  const ironMat = plain(0x1b1d1f, 0.45, 0.82);
  const darkMetal = plain(0x282b2e, 0.5, 0.78);
  const paintCream = plain(0xd9d0b8, 0.78, 0, { polygonOffset: true, polygonOffsetFactor: -3 });
  const graniteMat = plain(0x3a3834, 0.85, 0.05);

  // ---------- 1. Crosswalks, stop lines, manhole covers & storm drains ----------
  const roadPaint = new Batch(1);
  const whiteCol = new THREE.Color(0xdcd4be);
  const cwOffset = RW + 1.1;
  for (const x of XS) {
    for (const z of ZS) {
      // North & South crosswalks across north-south road
      for (const s of [-1, 1]) {
        const cz = z + s * cwOffset;
        if (cz > ZS[3] + RW + 0.5) continue;
        for (let bx = x - RW + 0.8; bx <= x + RW - 0.8; bx += 1.15) {
          roadPaint.quad([bx - 0.28, 0.014, cz + 1.1], [bx + 0.28, 0.014, cz + 1.1], [bx + 0.28, 0.014, cz - 1.1], [bx - 0.28, 0.014, cz - 1.1], whiteCol);
        }
        // Stop bar
        const sbz = z + s * (cwOffset + 1.8);
        if (sbz < ZS[3] + RW) {
          roadPaint.quad([x - RW + 0.4, 0.014, sbz + 0.22], [x + RW - 0.4, 0.014, sbz + 0.22], [x + RW - 0.4, 0.014, sbz - 0.22], [x - RW + 0.4, 0.014, sbz - 0.22], whiteCol);
        }
      }
      // East & West crosswalks across east-west road
      for (const s of [-1, 1]) {
        const cx = x + s * cwOffset;
        if (cx < WORLD.x0 + 4 || cx > WORLD.x1 - 4) continue;
        for (let bz = z - RW + 0.8; bz <= z + RW - 0.8; bz += 1.15) {
          roadPaint.quad([cx - 1.1, 0.014, bz + 0.28], [cx + 1.1, 0.014, bz + 0.28], [cx + 1.1, 0.014, bz - 0.28], [cx - 1.1, 0.014, bz - 0.28], whiteCol);
        }
      }
    }
  }
  if (!roadPaint.empty) {
    const cwMesh = new THREE.Mesh(roadPaint.build(), paintCream);
    cwMesh.receiveShadow = true;
    g.add(cwMesh);
  }

  // Cast-iron manhole covers along road centers & storm grates at curbs
  const manholes: THREE.Vector3[] = [];
  const drains: { p: THREE.Vector3; ry: number }[] = [];
  for (const x of XS) for (let z = WORLD.z0 + 18; z < ZS[3]; z += 22) {
    if (ZS.some((sz) => Math.abs(z - sz) < 7)) continue;
    manholes.push(new THREE.Vector3(x + R.range(-0.9, 0.9), 0.016, z));
    drains.push({ p: new THREE.Vector3(x - RW + 0.35, 0.016, z + 6), ry: 0 });
    drains.push({ p: new THREE.Vector3(x + RW - 0.35, 0.016, z - 6), ry: 0 });
  }
  const mhGeo = new THREE.CylinderGeometry(0.42, 0.44, 0.02, 16);
  const mhInst = new THREE.InstancedMesh(mhGeo, darkMetal, manholes.length);
  const mTmp = new THREE.Matrix4();
  manholes.forEach((p, i) => { mTmp.makeTranslation(p.x, p.y, p.z); mhInst.setMatrixAt(i, mTmp); });
  mhInst.receiveShadow = true; g.add(mhInst);

  const drGeo = new THREE.BoxGeometry(0.45, 0.02, 0.9);
  const drInst = new THREE.InstancedMesh(drGeo, ironMat, drains.length);
  drains.forEach((d, i) => { mTmp.makeTranslation(d.p.x, d.p.y, d.p.z); drInst.setMatrixAt(i, mTmp); });
  drInst.receiveShadow = true; g.add(drInst);

  // ---------- 2. 1950s Cast-Iron 4-Way Traffic Signals at major intersections ----------
  const sigGreen = new THREE.MeshStandardMaterial({ color: 0x1a3a22, emissive: 0x3cff6a, emissiveIntensity: 2.2, roughness: 0.2 });
  const sigRed = new THREE.MeshStandardMaterial({ color: 0x4a1210, emissive: 0xff3626, emissiveIntensity: 2.4, roughness: 0.2 });
  const sigAmber = new THREE.MeshStandardMaterial({ color: 0x4a3410, emissive: 0xffb830, emissiveIntensity: 0.4, roughness: 0.2 });
  const sigHousing = plain(0x28382c, 0.48, 0.55); // vintage forest-green painted traffic boxes!
  const poleG = new THREE.CylinderGeometry(0.075, 0.11, 5.2, 8); poleG.translate(0, 2.6, 0);
  const armG = new THREE.BoxGeometry(0.07, 0.07, 3.6); armG.translate(0, 5.05, 1.8);
  const boxG = new THREE.BoxGeometry(0.32, 0.88, 0.32);
  const lensG = new THREE.CircleGeometry(0.085, 12);

  for (const x of XS) {
    for (const z of ZS) {
      if (z === ZS[3] && (x === XS[0] || x === XS[3])) continue;
      // Place two diagonally opposite signal poles per intersection
      const corners: [number, number, number][] = [
        [x - RW - 0.65, z - RW - 0.65, Math.PI * 0.25],
        [x + RW + 0.65, z + RW + 0.65, -Math.PI * 0.75],
      ];
      for (const [cx, cz, ry] of corners) {
        if (cz > ZS[3] + RW + 1) continue;
        const sg = new THREE.Group();
        sg.position.set(cx, 0.15, cz);
        sg.rotation.y = ry;
        const p = new THREE.Mesh(poleG, ironMat); p.castShadow = cast;
        const a = new THREE.Mesh(armG, ironMat);
        const h = new THREE.Mesh(boxG, sigHousing); h.position.set(0, 4.7, 3.2);
        sg.add(p, a, h);
        // Illuminated lenses on both faces
        const nsGreen = ((Math.abs(x) + Math.abs(z)) % 20) === 0;
        for (const faceZ of [-0.165, 0.165]) {
          const rot = faceZ < 0 ? Math.PI : 0;
          const rM = new THREE.Mesh(lensG, nsGreen ? sigRed : sigGreen); rM.position.set(0, 4.96, 3.2 + faceZ); rM.rotation.y = rot;
          const yM = new THREE.Mesh(lensG, sigAmber); yM.position.set(0, 4.70, 3.2 + faceZ); yM.rotation.y = rot;
          const gM = new THREE.Mesh(lensG, nsGreen ? sigGreen : sigRed); gM.position.set(0, 4.44, 3.2 + faceZ); gM.rotation.y = rot;
          sg.add(rM, yM, gM);
        }
        g.add(sg);
      }
    }
  }

  // ---------- 3. Coastal / Mediterranean Street Trees in Wrought-Iron Planters ----------
  const treeSpots: THREE.Vector3[] = [
    // Piazza Santa Lucella ring (framing the fountain & church steps)
    new THREE.Vector3(-19, 0.15, 11), new THREE.Vector3(9, 0.15, 11),
    new THREE.Vector3(-19, 0.15, 25), new THREE.Vector3(9, 0.15, 25),
    new THREE.Vector3(-25, 0.15, -6), new THREE.Vector3(14, 0.15, -6),
    // Harbor promenade & avenue accents
    new THREE.Vector3(-82, 0, 113.5), new THREE.Vector3(-22, 0, 113.5),
    new THREE.Vector3(14, 0, 113.5), new THREE.Vector3(68, 0, 113.5),
    new THREE.Vector3(-48.5 - 2.0, 0.15, -55), new THREE.Vector3(38.5 + 2.0, 0.15, -55),
    new THREE.Vector3(-48.5 - 2.0, 0.15, 18), new THREE.Vector3(-101.5 + 2.0, 0.15, 12),
  ];
  const barkMat = plain(0x4a392a, 0.92, 0);
  const foliageMats = [
    plain(0x3a4f2d, 0.85, 0),
    plain(0x4c5a32, 0.85, 0),
    plain(0x6e592d, 0.85, 0), // October autumn bronze-gold tint!
  ];
  const trunkG = new THREE.CylinderGeometry(0.16, 0.26, 2.8, 8); trunkG.translate(0, 1.4, 0);
  const limbG = new THREE.CylinderGeometry(0.07, 0.13, 1.5, 6); limbG.translate(0, 0.75, 0);
  const crownG = new THREE.IcosahedronGeometry(1.35, 1);
  const planterG = new THREE.BoxGeometry(1.6, 0.18, 1.6);

  treeSpots.forEach((tp, idx) => {
    const tg = new THREE.Group();
    tg.position.copy(tp);
    const planter = new THREE.Mesh(planterG, graniteMat); planter.position.y = 0.09; planter.receiveShadow = true;
    const soil = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.19, 1.35), plain(0x2d241b, 0.96, 0)); soil.position.y = 0.095;
    const tr = new THREE.Mesh(trunkG, barkMat); tr.castShadow = cast; tr.receiveShadow = true;
    tg.add(planter, soil, tr);
    // 3 spreading boughs + layered autumn/olive foliage clusters
    const fm = foliageMats[idx % foliageMats.length];
    for (let b = 0; b < 3; b++) {
      const a = (b / 3) * Math.PI * 2 + idx * 0.7;
      const limb = new THREE.Mesh(limbG, barkMat);
      limb.position.set(0, 2.35, 0);
      limb.rotation.set(Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55);
      limb.castShadow = cast;
      tg.add(limb);
      const cl = new THREE.Mesh(crownG, fm);
      cl.position.set(Math.sin(a) * 0.95, 3.55 + (b % 2) * 0.45, Math.cos(a) * 0.95);
      cl.scale.set(0.95 + (b % 2) * 0.18, 0.78, 0.95);
      cl.castShadow = cast; cl.receiveShadow = true;
      tg.add(cl);
    }
    const topCl = new THREE.Mesh(crownG, foliageMats[(idx + 1) % foliageMats.length]);
    topCl.position.set(0, 4.35, 0); topCl.scale.set(1.15, 0.85, 1.15); topCl.castShadow = cast; topCl.receiveShadow = true;
    tg.add(topCl);
    g.add(tg);
  });

  // ---------- 4. Overhead Catenary Street Wires (signature 1950s Little Italy atmosphere) ----------
  const wireMat = new THREE.LineBasicMaterial({ color: 0x161719, transparent: true, opacity: 0.75 });
  const wirePts: THREE.Vector3[] = [];
  const addWire = (a: THREE.Vector3, b: THREE.Vector3, sag = 0.65) => {
    const segs = 7;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs;
      const p0 = a.clone().lerp(b, t0); p0.y -= Math.sin(t0 * Math.PI) * sag;
      const p1 = a.clone().lerp(b, t1); p1.y -= Math.sin(t1 * Math.PI) * sag;
      wirePts.push(p0, p1);
    }
  };
  for (const x of [-40, 30]) {
    for (let z = -85; z <= 85; z += 28) {
      if (ZS.some((sz) => Math.abs(z - sz) < 9)) continue;
      addWire(new THREE.Vector3(x - RW - SW, 7.2, z), new THREE.Vector3(x + RW + SW, 7.2, z + 2.5), 0.72);
      addWire(new THREE.Vector3(x - RW - SW, 7.6, z + 1), new THREE.Vector3(x + RW + SW, 7.6, z - 2), 0.58);
    }
  }
  for (const z of [-30, 40]) {
    for (let x = -95; x <= 85; x += 30) {
      if (XS.some((sx) => Math.abs(x - sx) < 9)) continue;
      addWire(new THREE.Vector3(x, 7.4, z - RW - SW), new THREE.Vector3(x + 2, 7.4, z + RW + SW), 0.7);
    }
  }
  if (wirePts.length) {
    const wg = new THREE.BufferGeometry().setFromPoints(wirePts);
    g.add(new THREE.LineSegments(wg, wireMat));
  }

  // ---------- 5. Building Foundation Plinths & 1954 Rooftop TV Antennas ----------
  const plinth = new Batch(2);
  const antPts: THREE.Vector3[] = [];
  for (const r of city.buildingRects) {
    plinth.aabb(r.x0 - 0.05, 0.14, r.z0 - 0.05, r.x1 + 0.05, 0.55, r.z1 + 0.05, new THREE.Color(0.28, 0.27, 0.25), 'ny');
    if (R.chance(0.42)) {
      antPts.push(new THREE.Vector3((r.x0 + r.x1) * 0.5 + R.range(-2, 2), 14.4 + R.int(0, 2) * 3.4, (r.z0 + r.z1) * 0.5 + R.range(-2, 2)));
    }
  }
  if (!plinth.empty) {
    const pm = new THREE.Mesh(plinth.build(), graniteMat);
    pm.receiveShadow = true; g.add(pm);
  }
  // 1954 rooftop Yagi TV aerials
  const mastG = new THREE.CylinderGeometry(0.025, 0.03, 3.2, 6); mastG.translate(0, 1.6, 0);
  const crossG = new THREE.BoxGeometry(1.4, 0.03, 0.03); crossG.translate(0, 2.9, 0);
  if (antPts.length) {
    const masts = new THREE.InstancedMesh(mastG, darkMetal, antPts.length);
    const cross = new THREE.InstancedMesh(crossG, darkMetal, antPts.length);
    antPts.forEach((p, i) => {
      mTmp.makeTranslation(p.x, p.y, p.z);
      masts.setMatrixAt(i, mTmp);
      cross.setMatrixAt(i, mTmp);
    });
    g.add(masts, cross);
  }

  // ---------- 6. Iconic Landmark 3D Signs (Bijou Marquee, Barber Pole, Diner Neon) ----------
  for (const inter of city.interiors) {
    const loc = new THREE.Group();
    loc.position.copy(inter.origin);
    loc.rotation.y = inter.rotY;
    if (inter.kind === 'cinema') {
      // Bijou Theatre protruding 1950s cinema marquee with glowing chasing bulbs!
      const marqTex = canvasTex(512, 128, (c, w, h) => {
        c.fillStyle = '#f8f0d4'; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#9e1c1c'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10);
        c.fillStyle = '#181410'; c.font = 'bold 34px Georgia, serif'; c.textAlign = 'center';
        c.fillText('BIJOU THEATRE', w / 2, 46);
        c.fillStyle = '#9e1c1c'; c.font = 'bold 26px Georgia, serif';
        c.fillText('THE HARBOR NEVER SLEEPS', w / 2, 92);
      });
      const marqMat = new THREE.MeshStandardMaterial({ map: marqTex, emissive: 0xffe8b0, emissiveMap: marqTex, emissiveIntensity: 1.5, roughness: 0.3 });
      city.neonMats.push(marqMat);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(Math.min(7.5, inter.width - 0.6), 1.05, 2.2), [marqMat, marqMat, darkMetal, darkMetal, marqMat, marqMat]);
      canopy.position.set(0, 3.85, -1.1);
      canopy.castShadow = cast;
      loc.add(canopy);
      const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffd27a, emissiveIntensity: 2.6, roughness: 0.2 });
      city.neonMats.push(bulbMat);
      for (let bx = -3.2; bx <= 3.2; bx += 0.64) {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 6), bulbMat);
        b.position.set(bx, 3.28, -2.05);
        loc.add(b);
      }
    } else if (inter.kind === 'barber') {
      // Classic red/white/blue glowing barber pole mounted right beside the door!
      const poleTex = canvasTex(64, 128, (c, w, h) => {
        c.fillStyle = '#f4f0e8'; c.fillRect(0, 0, w, h);
        for (let y = -64; y < h + 64; y += 26) {
          c.fillStyle = '#c82020'; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + 24); c.lineTo(w, y + 34); c.lineTo(0, y + 10); c.fill();
          c.fillStyle = '#1e3e8a'; c.beginPath(); c.moveTo(0, y + 13); c.lineTo(w, y + 37); c.lineTo(w, y + 46); c.lineTo(0, y + 22); c.fill();
        }
      });
      const bpMat = new THREE.MeshStandardMaterial({ map: poleTex, emissive: 0xffffff, emissiveMap: poleTex, emissiveIntensity: 0.9, roughness: 0.2 });
      city.neonMats.push(bpMat);
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.85, 14), bpMat);
      cyl.position.set(1.25, 1.95, -0.25);
      const cap1 = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), darkMetal); cap1.position.set(1.25, 2.4, -0.25);
      const cap2 = cap1.clone(); cap2.position.y = 1.5;
      loc.add(cyl, cap1, cap2);
    } else if (inter.kind === 'diner' || inter.kind === 'driveIn') {
      // Glowing retro crimson-and-amber vertical neon blade sign
      const nt = canvasTex(64, 256, (c, w, h) => {
        c.fillStyle = '#140c0c'; c.fillRect(0, 0, w, h);
        c.strokeStyle = '#ff9c38'; c.lineWidth = 4; c.strokeRect(4, 4, w - 8, h - 8);
        c.fillStyle = '#ff5442'; c.font = 'bold 34px Georgia, serif'; c.textAlign = 'center';
        const letters = inter.kind === 'diner' ? 'DINER' : 'FOOD';
        letters.split('').forEach((ch, idx) => c.fillText(ch, w / 2, 46 + idx * 44));
      });
      const nm = new THREE.MeshStandardMaterial({ map: nt, emissive: 0xffffff, emissiveMap: nt, emissiveIntensity: 1.4, roughness: 0.35 });
      city.neonMats.push(nm);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.6, 0.72), nm);
      blade.position.set(inter.width * 0.4, 5.2, -0.5);
      loc.add(blade);
    }
    if (loc.children.length) g.add(loc);
  }

  // ---------- 7. Detailed Pier 9 & 1954 Troopship Dressing ----------
  const shipG = new THREE.Group();
  const portholeMat = new THREE.MeshStandardMaterial({ color: 0xffe4aa, emissive: 0xffbe60, emissiveIntensity: 2.2, roughness: 0.2 });
  city.neonMats.push(portholeMat);
  const boatMat = plain(0xd9682c, 0.55, 0.1);
  const railMat = plain(0xd8d4c8, 0.6, 0.4);
  const ropeMat = plain(0x6e5d46, 0.95, 0);

  // Glowing rows of ship portholes along the hull & superstructure facing Pier 9 (x = -50)
  const portGeo = new THREE.CircleGeometry(0.28, 12);
  for (let z = 142; z <= 194; z += 4.2) {
    const p1 = new THREE.Mesh(portGeo, portholeMat); p1.position.set(-50.06, 2.8, z); p1.rotation.y = -Math.PI / 2; shipG.add(p1);
    const p2 = new THREE.Mesh(portGeo, portholeMat); p2.position.set(-50.06, 1.2, z + 2.1); p2.rotation.y = -Math.PI / 2; shipG.add(p2);
  }
  // Bridge windows (warm cabin glow)
  const bWin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.2, 8.2), portholeMat);
  bWin.position.set(-45.05, 13.6, 170.5);
  shipG.add(bWin);
  // Lifeboats slung on steel davits along the deck edge
  const lifeboatG = new THREE.CapsuleGeometry(0.65, 2.8, 6, 10);
  lifeboatG.rotateX(Math.PI / 2);
  for (const lz of [155, 162, 184, 191]) {
    const lb = new THREE.Mesh(lifeboatG, boatMat);
    lb.position.set(-49.6, 5.6, lz);
    lb.castShadow = cast;
    shipG.add(lb);
    for (const dz of [-1.4, 1.4]) {
      const dav = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.8, 0.14), railMat);
      dav.position.set(-49.1, 5.4, lz + dz);
      shipG.add(dav);
    }
  }
  // Cargo masts & derrick booms rising over the troopship
  for (const mz of [148, 189]) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 18, 10), railMat);
    mast.position.set(-40, 13.5, mz); mast.castShadow = cast;
    const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 10, 8), railMat);
    yard.rotation.z = Math.PI / 2; yard.position.set(-40, 18.5, mz);
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 12, 8), darkMetal);
    boom.position.set(-44, 10.5, mz - 2); boom.rotation.z = 0.62; boom.rotation.x = -0.35;
    shipG.add(mast, yard, boom);
  }
  // Thick hemp mooring hawsers tying the ship hull to Pier 9 bollards!
  for (const [hz, pz] of [[140, 136], [156, 152], [178, 174]] as const) {
    const a = new THREE.Vector3(-50, 3.2, hz);
    const b = new THREE.Vector3(-54.4, 0.85, pz);
    const len = a.distanceTo(b);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, len, 6), ropeMat);
    rope.position.copy(a).lerp(b, 0.5);
    rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    shipG.add(rope);
  }
  // Pier 9 warm dockside floodlight poles illuminating the homecoming walk!
  for (const lz of [130, 146, 164]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 5.2, 8), ironMat);
    p.position.set(-65.2, 0.35 + 2.6, lz); p.castShadow = cast;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.06), ironMat);
    arm.position.set(-64.65, 5.45, lz);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), city.lampGlassMat);
    globe.position.set(-64.1, 5.25, lz);
    shipG.add(p, arm, globe);
    city.lamps.push(new THREE.Vector3(-64.1, 5.1, lz));
    city.lampAlive.push(true);
  }
  g.add(shipG);

  city.group.add(g);
}
