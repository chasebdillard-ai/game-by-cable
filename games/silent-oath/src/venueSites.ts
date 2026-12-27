import * as THREE from 'three';

// Phase 11: the six outer venues and Garment Mile Clothiers are real walk-in storefronts.
// Each site is the centre of the doorway on a building face (street level), the room's rotY
// (local +z points into the room) and its inner size. worldExpand carves the ground storey of the
// host building around the room; interiors.ts furnishes it. `pois[kind]` sits just outside the door.

export interface VenueSite {
  kind: string; name: string; color: string;
  door: THREE.Vector3; rotY: number; width: number; depth: number; height: number;
  /** freestanding: no host building; worldExpand builds the whole shack shell. */
  freestanding?: boolean;
}

export const VENUE_SITES: VenueSite[] = [
  // East face of the Pier Row block (x = 170.5), street side at x≈177
  { kind: 'trattoria', name: 'Trattoria Da Marco', color: '#d97852', door: new THREE.Vector3(170.5, 0, 18), rotY: -Math.PI / 2, width: 11, depth: 9.2, height: 3.7 },
  { kind: 'pawn', name: 'Civic Pawn & Fence', color: '#e2bd56', door: new THREE.Vector3(170.5, 0, -52), rotY: -Math.PI / 2, width: 9, depth: 8.6, height: 3.5 },
  // West face of the Garment Mile east blocks (x = -200.5), facing the avenue at x≈-210
  { kind: 'tavern', name: "O'Malley's Tavern", color: '#58b87a', door: new THREE.Vector3(-200.5, 0, 18), rotY: Math.PI / 2, width: 11, depth: 10, height: 3.7 },
  { kind: 'gym', name: 'Iron Saint Boxing Gym', color: '#e85a4a', door: new THREE.Vector3(-200.5, 0, -52), rotY: Math.PI / 2, width: 16, depth: 14, height: 4.6 },
  // East face of the Garment Mile west blocks (x = -219.5)
  { kind: 'jazzbar', name: 'The Blue Note Jazz Bar', color: '#5d9eff', door: new THREE.Vector3(-219.5, 0, -52), rotY: -Math.PI / 2, width: 13, depth: 12, height: 4.0 },
  { kind: 'garment', name: 'Garment Mile Clothiers', color: '#c292d4', door: new THREE.Vector3(-219.5, 0, -8), rotY: -Math.PI / 2, width: 10, depth: 9.5, height: 3.7 },
  // Timber bait shack on the East Wharf quay, door facing the water and Pier 11
  { kind: 'marina', name: 'Harbor Bait & Charter', color: '#42d4c8', door: new THREE.Vector3(240, 0, 117.6), rotY: Math.PI, width: 9, depth: 6.6, height: 3.2, freestanding: true },
];

/** World point a metre and a half outside the venue's door (where the map blip and POI sit). */
export function outsideDoor(s: VenueSite, d = 1.6): THREE.Vector3 {
  return new THREE.Vector3(-Math.sin(s.rotY) * d, 0, -Math.cos(s.rotY) * d).add(s.door);
}

/** Local (x along facade, y, z inward) -> world. */
export function siteToWorld(s: VenueSite, x: number, y: number, z: number): THREE.Vector3 {
  const c = Math.cos(s.rotY), sn = Math.sin(s.rotY);
  return new THREE.Vector3(s.door.x + x * c + z * sn, s.door.y + y, s.door.z - x * sn + z * c);
}

/** Axis-aligned world rect covered by the room footprint. */
export function siteRect(s: VenueSite) {
  const pts = [siteToWorld(s, -s.width / 2, 0, 0), siteToWorld(s, s.width / 2, 0, 0), siteToWorld(s, -s.width / 2, 0, s.depth), siteToWorld(s, s.width / 2, 0, s.depth)];
  return { x0: Math.min(...pts.map((p) => p.x)), x1: Math.max(...pts.map((p) => p.x)), z0: Math.min(...pts.map((p) => p.z)), z1: Math.max(...pts.map((p) => p.z)) };
}

/** World centre of the Iron Saint ring canvas (local 1.2, 7.4 in the gym room). */
export function gymRingCenter(): THREE.Vector3 {
  const s = VENUE_SITES.find((v) => v.kind === 'gym')!;
  return siteToWorld(s, 1.2, 0.15, 7.4);
}
