import RAPIER from '@dimforge/rapier3d-compat';

export { RAPIER };
export type World = RAPIER.World;

// Collision groups (membership << 16 | filter)
export const G_STATIC = 0x0001, G_PLAYER = 0x0002, G_CAR = 0x0004, G_NPC = 0x0008, G_PROP = 0x0010;
export const groups = (member: number, filter: number) => ((member & 0xffff) << 16) | (filter & 0xffff);

export class Physics {
  world!: RAPIER.World;
  events!: RAPIER.EventQueue;
  async init() {
    await RAPIER.init();
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.world.timestep = 1 / 60;
    this.events = new RAPIER.EventQueue(true);
  }
  addStaticBox(cx: number, cy: number, cz: number, hx: number, hy: number, hz: number, rotY = 0, friction = 0.8) {
    const bd = RAPIER.RigidBodyDesc.fixed().setTranslation(cx, cy, cz);
    if (rotY) bd.setRotation({ x: 0, y: Math.sin(rotY / 2), z: 0, w: Math.cos(rotY / 2) });
    const b = this.world.createRigidBody(bd);
    const c = this.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setFriction(friction).setCollisionGroups(groups(G_STATIC, 0xffff)), b);
    return c;
  }
  addStaticCylinder(cx: number, cy: number, cz: number, halfH: number, r: number) {
    const b = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(cx, cy, cz));
    return this.world.createCollider(RAPIER.ColliderDesc.cylinder(halfH, r).setCollisionGroups(groups(G_STATIC, 0xffff)), b);
  }
  step() { this.world.step(this.events); }
}
