import type * as THREE from 'three';
import type { PatronSpec } from './venueFurnish';

// Phase 12 venue dressing: scanned Poly Haven props (registers, wine, tableware, produce, crates,
// planters, clocks, lamps, mirrors, sofas) on every surface of every walk-in venue, plus extra adult
// patrons so rooms feel busy. Everything is in the room's local frame (see interiors.ts).

export interface DressCtx {
  g: THREE.Group; fy: number; W: number; D: number; H: number;
  x0: number; x1: number; z0: number; z1: number; cz: number; quality: number;
  scan: (key: string, x: number, y: number, z: number, yaw?: number, s?: number | [number, number, number], tint?: number) => boolean;
  scanH: (key: string, x: number, y: number, z: number, h: number, yaw?: number, tint?: number) => boolean;
  solid: (x: number, y: number, z: number, hx: number, hy: number, hz: number) => void;
  light: (x: number, y: number, z: number) => void;
  has: (key: string) => boolean;
  patron: (p: PatronSpec) => void;
  vl: boolean;
}

const PI = Math.PI;
const TOP = 1.05; // counter top height used by interiors.ts counter()

/** A small still life on a surface: produce on a board, bread in a basket, etc. */
function produce(c: DressCtx, x: number, y: number, z: number, yaw = 0) {
  c.scan('wooden_cutting_board', x, y, z, yaw);
  c.scan('lemon', x - 0.12, y + 0.04, z + 0.03, 0.4); c.scan('lemon', x - 0.04, y + 0.04, z - 0.05, 1.7);
  c.scan('yellow_onion', x + 0.1, y + 0.04, z + 0.02, 0.9);
}
function breadBasket(c: DressCtx, x: number, y: number, z: number, yaw = 0) {
  c.scan('wicker_basket_01', x, y, z, yaw);
  for (let i = 0; i < 3; i++) c.scan('croissant', x - 0.1 + i * 0.1, y + 0.05, z + (i % 2 ? 0.05 : -0.05), yaw + i * 0.7);
}
function frameOn(c: DressCtx, side: 'L' | 'R' | 'B', a: number, y: number, s = 1) {
  if (side === 'L') c.scan('fancy_picture_frame_01', c.x0 + 0.04, y, a, PI / 2, s);
  else if (side === 'R') c.scan('fancy_picture_frame_01', c.x1 - 0.04, y, a, -PI / 2, s);
  else c.scan('fancy_picture_frame_01', a, y, c.z1 - 0.05, PI, s);
}

export function dressVenue(kind: string, c: DressCtx) {
  const { x0, x1, z0, z1, H, cz } = c;
  switch (kind) {
    case 'trattoria': {
      // counter (z1-1.7): register, wine, produce, bread, copper pot
      const kz = z1 - 1.7;
      c.scan('CashRegister_01', x0 + 1.0, TOP, kz, PI, 0.8);
      c.scan('wine_bottles_01', -1.0, TOP, kz + 0.05, PI);
      produce(c, 0.3, TOP, kz - 0.05, 0.1);
      breadBasket(c, -2.0, TOP, kz - 0.06);
      c.scan('brass_pot_01', 1.4, TOP, kz + 0.06, 0.5);
      c.scan('jug_01', 1.85, TOP, kz - 0.1, 2.2);
      // china hutch on the right wall, barrel on the left wall, corner palm, ceiling fan
      if (c.scan('vintage_cabinet_01', x1 - 0.36, 0, 5.35, -PI / 2, 0.98)) c.solid(x1 - 0.36, 1.1, 5.35, 0.34, 1.1, 1.0);
      c.scan('tea_set_01', x1 - 0.42, 1.02, 5.35, -PI / 2, 0.8);
      if (c.scan('wine_barrel_01', x0 + 0.42, 0, 3.3, 0.4, 0.95)) c.solid(x0 + 0.42, 0.45, 3.3, 0.37, 0.45, 0.37);
      c.scan('jug_01', x0 + 0.42, 0.83, 3.25, 1.2); c.scan('ceramic_vase_01', x0 + 0.5, 0.83, 3.45, 0, 0.7);
      c.scanH('potted_plant_02', x0 + 0.55, 0, z0 + 0.55, 1.0, 0.8);
      c.scan('ceiling_fan', 0, H - 0.52, 3.3, 0.3);
      frameOn(c, 'L', 3.2, 1.55, 1.1); frameOn(c, 'R', 3.6, 1.6, 0.9);
      // more diners: a couple at the far-right table, a lone man by the barrel, a regular at the counter
      c.patron({ x: 2.6 - 0.62, z: 4.6, yaw: PI / 2, k: 'Suit_Male', anim: 'Sit', dy: -0.08 });
      c.patron({ x: 2.6 + 0.62, z: 4.6, yaw: -PI / 2, k: 'OldClassy_Female', anim: 'Sit', dy: -0.08 });
      c.patron({ x: -3.5 + 0.62, z: 4.6, yaw: -PI / 2, k: 'Worker_Male', anim: 'Sit', dy: -0.08 });
      c.patron({ x: 0.9, z: kz - 0.75, yaw: 0, k: 'OldClassy_Male', anim: 'Talk' });
      break;
    }
    case 'jazzbar': {
      c.scan('Chandelier_01', -1.4, H - 0.85, 3.6); c.light(-1.4, H - 1.0, 3.6);
      c.scan('Chandelier_01', 2.4, H - 0.85, 5.2, 0.6); c.light(2.4, H - 1.0, 5.2);
      if (c.scan('Sofa_01', x1 - 0.42, 0, 6.8, -PI / 2, 1, 0x7a4a5a)) c.solid(x1 - 0.42, 0.4, 6.8, 0.33, 0.4, 0.8);
      c.scan('Ottoman_01', x1 - 1.35, 0, 6.8, PI / 2, 0.8, 0x5a3a44);
      c.scan('brass_candleholders#2', x1 - 1.35, 0.5, 6.85, 0, 0.6);
      c.scanH('potted_plant_01', -5.55, 0.3, 7.95, 1.4, 0.3); c.scanH('potted_plant_01', 5.6, 0, 7.75, 1.4, 1.9);
      for (const sx of [4.35, 5.25]) c.scan('bar_chair_round_01', sx, 0, 2.15, sx, 1.04);
      c.scan('CashRegister_01', 5.55, TOP, 1.5, PI, 0.7);
      c.scan('wine_bottles_01', 4.4, TOP, 1.45, PI, 0.9);
      c.scan('brass_candleholders#1', -2.4 + 0.35, 1.06 + 0.1, 8.5 - 0.6, 0, 0.7);
      frameOn(c, 'R', 2.4, 1.7, 1.1);
      c.patron({ x: 0.3 - 0.62, z: 5.2, yaw: PI / 2, k: 'Suit_Female', anim: 'Sit', dy: -0.08 });
      c.patron({ x: 0.3 + 0.62, z: 5.2, yaw: -PI / 2, k: 'OldClassy_Male', anim: 'Sit', dy: -0.08 });
      c.patron({ x: 3.6 - 0.62, z: 3.2, yaw: PI / 2, k: 'Casual2_Female', anim: 'Sit', dy: -0.08 });
      c.patron({ x: 4.8, z: 2.35, yaw: PI, k: 'Suit_Male', anim: 'Talk' });
      c.patron({ x: 5.55, z: 6.8, yaw: -PI / 2, k: 'OldClassy_Female', anim: 'Sit', dy: -0.05 });
      break;
    }
    case 'gym': {
      const rx = 1.2, rz = 7.4, half = 2.9;
      for (const [sx, sz] of [[1, 1], [-1, -1]] as const) {
        c.scan('metal_stool_01', rx + sx * (half + 0.45), 0, rz + sz * (half + 0.45), 0.7);
        c.scan('wooden_bucket_01', rx + sx * (half + 0.45) + 0.4 * sx, 0, rz + sz * (half + 0.45), 1.3);
      }
      if (c.scan('painted_wooden_bench', x0 + 0.32, 0, 10.4, PI / 2, 1, 0x7a6a58)) c.solid(x0 + 0.32, 0.45, 10.4, 0.25, 0.45, 0.6);
      c.scan('old_tyre', x0 + 0.2, 0, 11.6, PI / 2, 1.0);
      for (let i = 0; i < 3; i++) c.scan('cardboard_box_01', x1 - 0.45, i * 0.34, 8.55, i * 0.3, 1.0, 0xc8b898);
      c.scan('wooden_crate_02', x1 - 1.4, 0, 12.9, PI / 2, 0.8);
      for (const [wx, wz, yaw] of [[x0 + 0.05, 3.7, PI / 2], [x0 + 0.05, 8.6, PI / 2], [x1 - 0.05, 4.3, -PI / 2], [x1 - 0.05, 7.9, -PI / 2]] as const) c.scan('industrial_wall_lamp', wx, 2.5, wz, yaw);
      c.scan('jug_01', x1 - 0.5, 1.0, 13.1, 0.3);
      // two sparring partners in the ring in kit, cornermen and spectators on the apron
      c.patron({ x: rx - 0.55, z: rz, yaw: PI / 2, k: 'Worker_Male', anim: 'Punch', punch: true, dy: 0.12, kit: true });
      c.patron({ x: rx + 0.55, z: rz + 0.1, yaw: -PI / 2, k: 'Casual_Male', anim: 'Punch', punch: true, dy: 0.12, kit: true });
      c.patron({ x: rx - 1.0, z: rz - half - 0.75, yaw: 0, k: 'OldClassy_Male', anim: 'Look' });
      c.patron({ x: rx + 1.4, z: rz - half - 0.8, yaw: 0.2, k: 'Suit_Male', anim: 'Angry' });
      c.patron({ x: rx + half + 0.8, z: rz + 0.5, yaw: -PI / 2, k: 'Worker_Male', anim: 'Listen' });
      break;
    }
    case 'tavern': {
      const barZ = z1 - 2.0;
      c.scan('mantel_clock_01', x1 - 0.72, 1.42, 4.5, -PI / 2);
      c.scan('brass_candleholders#0', x1 - 0.72, 1.42, 3.8, -PI / 2);
      c.scan('brass_candleholders#0', x1 - 0.72, 1.42, 5.2, -PI / 2);
      c.scan('wooden_bucket_01', x1 - 0.75, 0, 6.0, 0.5);
      c.scan('CashRegister_01', 2.3, TOP, barZ, PI, 0.75);
      c.scan('Lantern_01', -3.0, TOP, barZ - 0.05, 0.3, 1.2);
      c.scan('wine_bottles_01', -1.9, TOP, barZ + 0.05, PI, 0.9);
      if (c.scan('painted_wooden_bench', x0 + 0.3, 0, 6.1, PI / 2, 1, 0x5a3a28)) c.solid(x0 + 0.3, 0.45, 6.1, 0.25, 0.45, 0.6);
      frameOn(c, 'B', 3.9, 1.7, 0.8);
      c.patron({ x: -1.6, z: 3.3, yaw: PI, k: 'Worker_Male', anim: 'Talk' });
      c.patron({ x: -4.1, z: 4.6, yaw: -PI / 2, k: 'Casual_Male', anim: 'Listen' });
      c.patron({ x: x0 + 0.32, z: 5.8, yaw: PI / 2, k: 'OldClassy_Male', anim: 'Sit', dy: -0.05 });
      break;
    }
    case 'pawn': {
      if (c.scan('painted_wooden_cabinet', x1 - 0.32, 0, 4.6, -PI / 2, 1, 0x9a8a70)) c.solid(x1 - 0.32, 0.6, 4.6, 0.31, 0.6, 0.6);
      c.scan('brass_vase_01', x1 - 0.35, 1.18, 4.15, 0, 0.7); c.scan('ceramic_vase_01', x1 - 0.35, 1.18, 4.6); c.scan('jug_01', x1 - 0.32, 1.18, 5.0, -1);
      c.scan('mantel_clock_01', x1 - 0.7, 1.1, z0 + 1.4, -PI / 2);
      c.scan('vintage_oil_lamp', x1 - 0.85, 1.1, z0 + 1.6, 0, 0.6);
      for (let i = 0; i < 3; i++) c.scan('cardboard_box_01', x0 + 0.45, i * 0.33, 5.0, 0.2 + i * 0.4, 1, 0xd8c8a8);
      c.scan('wicker_basket_01', x0 + 1.1, 0, 5.0, 0.4);
      c.scan('old_tyre', x0 + 1.6, 0, z0 + 0.3, 0.2, 0.9);
      c.scan('Lantern_01', -2.0, 1.43, cz, 0.5, 1.3);
      c.patron({ x: 1.8, z: 4.6, yaw: 0, k: 'Casual2_Female', anim: 'Look' });
      break;
    }
    case 'garment': {
      c.scan('CashRegister_01', x0 + 1.0, TOP, z1 - 1.6, PI, 0.75);
      if (c.scan('ArmChair_01', x1 - 0.55, 0, 6.6, -PI / 2, 1, 0xb89a8a)) c.solid(x1 - 0.55, 0.45, 6.6, 0.4, 0.45, 0.4);
      c.scan('Ottoman_01', x1 - 1.5, 0, 6.6, 0, 0.7, 0x6a4a5a);
      c.scanH('potted_plant_01', x0 + 0.45, 0, z0 + 0.6, 1.4); c.scanH('potted_plant_01', x1 - 0.45, 0, z0 + 0.6, 1.3, 1.2);
      c.scan('ornate_mirror_01', x1 - 0.04, 1.2, 4.7, -PI / 2, 1.4);
      frameOn(c, 'L', 7.0, 1.7, 0.9);
      break;
    }
    case 'marina': {
      c.scan('CashRegister_01', 3.0, TOP, z1 - 1.4, PI, 0.7);
      c.scan('Lantern_01', 0.2, TOP, z1 - 1.45, 0.7, 1.2);
      for (let i = 0; i < 2; i++) c.scan('wooden_crate_01', x0 + 1.4, i * 0.35, z0 + 0.7, i * 0.2);
      c.scan('wooden_crate_02', x0 + 2.4, 0, z0 + 0.8, PI / 2, 0.85);
      c.scan('wooden_bucket_01', 0.6, 0, z0 + 0.9, 0.4); c.scan('wooden_bucket_01', 1.0, 0, z0 + 0.7, 2.4, 0.9);
      c.scan('metal_stool_01', 1.6, 0, z1 - 2.15, 0.3);
      c.scan('old_tyre', x1 - 0.2, 0.6, z1 - 0.6, -PI / 2, 0.8);
      c.scan('hanging_industrial_lamp', 0.4, H - 1.36, z1 - 2.6, 0.5);
      break;
    }
    // ---- the original 16 walk-ins ----
    case 'bakery': case 'driveIn': case 'gasShop': {
      c.scan('CashRegister_01', x1 - 1.9, TOP, cz, PI, 0.7);
      if (kind === 'bakery') { breadBasket(c, x0 + 1.2, TOP, cz); breadBasket(c, x0 + 1.8, TOP, cz + 0.05, 0.4); c.scanH('potted_plant_02', x1 - 0.5, 0, z0 + 0.6, 0.9); }
      if (kind === 'gasShop') { for (let i = 0; i < 2; i++) c.scan('cardboard_box_01', x1 - 0.5, i * 0.34, z0 + 0.8, i); c.scan('old_tyre', x0 + 0.3, 0.3, z0 + 1.2, PI / 2, 1); }
      break;
    }
    case 'diner': {
      c.scan('CashRegister_01', x1 - 2.0, TOP, cz + 1, PI, 0.7);
      c.scan('jug_01', (x0 + x1) / 2 + 0.9, TOP, cz + 1.05, 0.4);
      break;
    }
    case 'general': {
      c.scan('CashRegister_01', x1 - 1.4, TOP, z0 + 1.5, -PI / 2, 0.7);
      const fz = z0 + 0.9;
      for (let i = 0; i < 3; i++) {
        const px = x0 + 0.9 + i * 0.95;
        if (px > x1 - 3) break;
        c.scan('wooden_crate_01', px, 0, fz, 0, 1);
        const fruit = ['food_apple_01', 'lemon', 'yellow_onion'][i];
        for (let j = 0; j < 6; j++) c.scan(fruit, px - 0.25 + (j % 3) * 0.22, 0.3, fz - 0.08 + Math.floor(j / 3) * 0.14, j);
      }
      for (let i = 0; i < 3; i++) c.scan('cardboard_box_01', x0 + 0.4, i * 0.34, z1 - 1.2, i * 0.5);
      break;
    }
    case 'gunshop': {
      c.scan('CashRegister_01', 1.2, TOP, cz, PI, 0.7);
      c.scan('wooden_crate_02', x0 + 0.5, 0, z0 + 1.0, 0, 0.9);
      break;
    }
    case 'barber': {
      c.scanH('potted_plant_01', x1 - 0.5, 0, z0 + 0.6, 1.3);
      c.scan('Lantern_01', x0 + 0.5, 0.9, z0 + 0.6, 0.4);
      break;
    }
    case 'clothing': {
      c.scan('CashRegister_01', x0 + 1.1, TOP, z1 - 1.6, PI, 0.7);
      c.scanH('potted_plant_01', x1 - 0.5, 0, z0 + 0.6, 1.3);
      c.scan('Ottoman_01', 0, 0, z0 + 3.2, 0.3, 0.7, 0x6a3a3a);
      break;
    }
    case 'club': {
      c.scan('Chandelier_01', 0, H - 0.85, (z0 + z1) / 2 - 1); c.light(0, H - 1.0, (z0 + z1) / 2 - 1);
      c.scan('wine_bottles_01', -0.8, TOP, z1 - 1.6, PI, 0.9);
      c.scan('CashRegister_01', x1 - 1.0, TOP, z1 - 1.6, PI, 0.7);
      break;
    }
    case 'dealer': {
      if (c.scan('Sofa_01', x1 - 0.5, 0, z0 + 2.2, -PI / 2, 1, 0x8a6a5a)) c.solid(x1 - 0.5, 0.4, z0 + 2.2, 0.33, 0.4, 0.8);
      c.scanH('potted_plant_01', x1 - 0.5, 0, z0 + 0.6, 1.4); c.scanH('potted_plant_02', x0 + 0.5, 0, z0 + 0.6, 1.0);
      c.scan('mantel_clock_01', x0 + 1.4, TOP, z1 - 1.4, PI);
      break;
    }
    case 'cinema': {
      c.scanH('potted_plant_01', x1 - 0.5, 0, z0 + 0.6, 1.4);
      break;
    }
    case 'church': {
      c.scan('brass_candleholders#2', -0.6, 1.5, z1 - 2.2, PI, 0.8); c.scan('brass_candleholders#2', 0.6, 1.5, z1 - 2.2, PI, 0.8);
      break;
    }
    case 'apartment': {
      c.scan('mantel_clock_01', x1 - 0.4, 1.1, (z0 + z1) * 0.4 + 0.3, -PI / 2);
      c.scan('vintage_oil_lamp', x1 - 0.4, 1.1, (z0 + z1) * 0.4 - 0.3, 0, 0.6);
      c.scan('jug_01', 0.15, 0.77, (z0 + z1) * 0.45, 0.8);
      break;
    }
    case 'precinct': {
      c.scan('industrial_wall_lamp', x0 + 0.05, 2.3, (z0 + z1) / 2, PI / 2);
      for (let i = 0; i < 2; i++) c.scan('cardboard_box_01', x1 - 0.5, i * 0.34, cz - 1.2, i * 0.6, 1, 0xc8b898);
      break;
    }
    case 'home': {
      c.scanH('potted_plant_02', x0 + 0.5, 0, z0 + 0.6, 0.9);
      break;
    }
  }
}
