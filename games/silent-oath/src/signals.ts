import * as THREE from 'three';
import type { Game } from './game';

// Dynamic 1954 Traffic Signal Controller:
//  - Synchronized N-S vs E-W Green -> Amber -> Red cycles across Little Calabria & outer boulevards.
//  - Exposes canCarPass() for AI cars/buses and canPedCross() for pedestrians at crosswalks!
//  - Also updates live emissive traffic light lenses placed right at intersections.

export type LightPhase = 'ns_green' | 'ns_amber' | 'ew_green' | 'ew_amber';

interface SignalNode {
  x: number;
  z: number;
  offset: number;
  nsR: THREE.MeshStandardMaterial;
  nsY: THREE.MeshStandardMaterial;
  nsG: THREE.MeshStandardMaterial;
  ewR: THREE.MeshStandardMaterial;
  ewY: THREE.MeshStandardMaterial;
  ewG: THREE.MeshStandardMaterial;
}

const INTER_X = [-210, -110, -40, 30, 100, 180];
const INTER_Z = [-180, -100, -30, 40, 105];
const CYCLE = 26; // 10s NS green, 3s amber, 10s EW green, 3s amber

export class SignalSystem {
  private nodes: SignalNode[] = [];
  private time = 0;

  constructor(private g: Game) {
    const housingMat = new THREE.MeshStandardMaterial({ color: 0x26382b, roughness: 0.45, metalness: 0.65 });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1b1d1f, roughness: 0.45, metalness: 0.85 });
    const poleG = new THREE.CylinderGeometry(0.06, 0.08, 4.9, 6); poleG.translate(0, 2.45, 0);
    const boxG = new THREE.BoxGeometry(0.32, 0.88, 0.32);
    const lensG = new THREE.CircleGeometry(0.095, 10);

    for (const ix of INTER_X) {
      for (const iz of INTER_Z) {
        // Skip far northern intersections outside main sightline to keep draw count super light
        if (Math.abs(ix) > 200 && iz < -140) continue;
        const makeMat = (col: number, em: number) => new THREE.MeshStandardMaterial({ color: col, emissive: em, emissiveIntensity: 0.1, roughness: 0.2 });
        const node: SignalNode = {
          x: ix, z: iz,
          offset: ((Math.abs(ix) + Math.abs(iz)) % 40) * 0.32,
          nsR: makeMat(0x3a1010, 0xff2e22),
          nsY: makeMat(0x3a2e10, 0xffb82c),
          nsG: makeMat(0x103a1e, 0x38ff68),
          ewR: makeMat(0x3a1010, 0xff2e22),
          ewY: makeMat(0x3a2e10, 0xffb82c),
          ewG: makeMat(0x103a1e, 0x38ff68),
        };
        // Mount dual dynamic signal heads on diagonally opposite corners above the road!
        const grp = new THREE.Group();
        grp.position.set(ix - 5.6, 0.15, iz - 5.6);
        const pole = new THREE.Mesh(poleG, poleMat);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 3.6), poleMat);
        arm.position.set(1.6, 4.7, 1.6); arm.rotation.y = Math.PI * 0.25;
        const box = new THREE.Mesh(boxG, housingMat); box.position.set(2.8, 4.4, 2.8);
        grp.add(pole, arm, box);
        // N-S lenses (+z / -z faces)
        for (const fz of [-0.168, 0.168]) {
          const rot = fz < 0 ? Math.PI : 0;
          const lr = new THREE.Mesh(lensG, node.nsR); lr.position.set(2.8, 4.66, 2.8 + fz); lr.rotation.y = rot;
          const ly = new THREE.Mesh(lensG, node.nsY); ly.position.set(2.8, 4.40, 2.8 + fz); ly.rotation.y = rot;
          const lg = new THREE.Mesh(lensG, node.nsG); lg.position.set(2.8, 4.14, 2.8 + fz); lg.rotation.y = rot;
          grp.add(lr, ly, lg);
        }
        // E-W lenses (+x / -x faces)
        for (const fx of [-0.168, 0.168]) {
          const rot = fx < 0 ? -Math.PI / 2 : Math.PI / 2;
          const lr = new THREE.Mesh(lensG, node.ewR); lr.position.set(2.8 + fx, 4.66, 2.8); lr.rotation.y = rot;
          const ly = new THREE.Mesh(lensG, node.ewY); ly.position.set(2.8 + fx, 4.40, 2.8); ly.rotation.y = rot;
          const lg = new THREE.Mesh(lensG, node.ewG); lg.position.set(2.8 + fx, 4.14, 2.8); lg.rotation.y = rot;
          grp.add(lr, ly, lg);
        }
        g.scene.add(grp);
        this.nodes.push(node);
      }
    }
  }

  private phaseOf(n: SignalNode): LightPhase {
    const t = (this.time + n.offset) % CYCLE;
    if (t < 10) return 'ns_green';
    if (t < 13) return 'ns_amber';
    if (t < 23) return 'ew_green';
    return 'ew_amber';
  }

  /** Returns false if an approaching AI car/bus should stop smoothly at a red or amber stop bar. */
  canCarPass(pos: THREE.Vector3, fwd: THREE.Vector3): boolean {
    const movingNS = Math.abs(fwd.z) > Math.abs(fwd.x);
    for (const n of this.nodes) {
      const dx = n.x - pos.x, dz = n.z - pos.z;
      const ahead = dx * fwd.x + dz * fwd.z;
      if (ahead < 5.2 || ahead > 13.5) continue;
      const lat = Math.abs(dx * fwd.z - dz * fwd.x);
      if (lat > 5.0) continue;
      const ph = this.phaseOf(n);
      if (movingNS && ph !== 'ns_green') return false;
      if (!movingNS && ph !== 'ew_green') return false;
    }
    return true;
  }

  /** Returns false if a pedestrian stepping into a crosswalk should wait for their WALK light. */
  canPedCross(pos: THREE.Vector3, moveDir: THREE.Vector3): boolean {
    const crossingEW = Math.abs(moveDir.x) > Math.abs(moveDir.z); // walking across a N-S road
    for (const n of this.nodes) {
      if (Math.abs(pos.x - n.x) > 10 || Math.abs(pos.z - n.z) > 10) continue;
      const distCenter = Math.hypot(pos.x - n.x, pos.z - n.z);
      if (distCenter < 4.5 || distCenter > 9.5) continue;
      const ph = this.phaseOf(n);
      // Pedestrians cross safely parallel to green traffic flow!
      if (crossingEW && ph !== 'ew_green') return false;
      if (!crossingEW && ph !== 'ns_green') return false;
    }
    return true;
  }

  update(dt: number) {
    this.time += dt;
    for (const n of this.nodes) {
      const ph = this.phaseOf(n);
      const nsG = ph === 'ns_green', nsY = ph === 'ns_amber', nsR = ph === 'ew_green' || ph === 'ew_amber';
      const ewG = ph === 'ew_green', ewY = ph === 'ew_amber', ewR = ph === 'ns_green' || ph === 'ns_amber';
      n.nsG.emissiveIntensity = nsG ? 3.2 : 0.08;
      n.nsY.emissiveIntensity = nsY ? 3.0 : 0.08;
      n.nsR.emissiveIntensity = nsR ? 3.2 : 0.08;
      n.ewG.emissiveIntensity = ewG ? 3.2 : 0.08;
      n.ewY.emissiveIntensity = ewY ? 3.0 : 0.08;
      n.ewR.emissiveIntensity = ewR ? 3.2 : 0.08;
    }
  }
}
