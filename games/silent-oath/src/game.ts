import * as THREE from 'three';
import { Physics, RAPIER, groups, G_STATIC, G_CAR, G_NPC, G_PLAYER } from './physics';
import { Renderer, detectTier, type Tier } from './render';
import { Input } from './input';
import { Audio } from './audio';
import { HUD, type Blip } from './ui';
import { buildCity, type CityData, type POI } from './city';
import { Environment } from './environment';
import { Weather, type WeatherKind } from './weather';
import { Player, OUTFITS } from './player';
import { CameraRig } from './cameraRig';
import { Vehicle } from './vehicle';
import { PAINTS, loadCars, pickSpawnType, LEGACY, SPECS, type CarType } from './carModel';
import { NPC, groundHeight } from './npc';
import { loadCharacters, CHAR_KEYS, type CharKey } from './characters';
import { Particles, softTex } from './particles';
import { driveLoop, drivePursuit } from './traffic';
import { LocalSaveProvider, type SaveData, type SaveProvider } from './save';
import { loadSettings, saveSettings, type Settings } from './settings';
import { loadingManager, setMaxAniso, weatherUniforms } from './materials';
import { Missions } from './missions';
import { rng } from './geo';
import { PhotoMode } from './photo';
import { Interiors, type Room } from './interiors';
import { openVenue, junkLotMenu, ITEMS } from './shops';
import { CityProbe, PlanarReflection, reflUniforms, LAYER_FX, probeMaterials } from './atmosphere';

export type GameState = 'boot' | 'title' | 'playing' | 'paused' | 'menu' | 'dead';

export class Game {
  canvas = document.getElementById('game') as HTMLCanvasElement;
  r = new Renderer(this.canvas);
  scene = new THREE.Scene();
  phys = new Physics();
  input = new Input(this.canvas);
  audio = new Audio();
  hud = new HUD();
  settings: Settings = loadSettings();
  saves: SaveProvider = new LocalSaveProvider();
  state: GameState = 'boot';
  tier: Tier = 1;
  city!: CityData;
  env!: Environment;
  weather!: Weather;
  player!: Player;
  cam!: CameraRig;
  vehicles: Vehicle[] = [];
  peds: NPC[] = [];
  story: NPC[] = [];
  smoke!: Particles; fire!: Particles; dust!: Particles;
  missions!: Missions;
  car: Vehicle | null = null; // vehicle the player drives
  cash = 120;
  playtime = 0;
  outfit = 'charcoal';
  outfits = ['charcoal'];
  stats: Record<string, number> = { carsStolen: 0, carsSold: 0, fights: 0, gallons: 0 };
  // wanted
  stars = 0; private seenT = 0; searching = false; private bustT = 0; private heatCd = 0;
  police: { v: Vehicle; stuck: { t: number; rev: number }; driver: THREE.Object3D }[] = [];
  private autosaveT = 60;
  private lastT = 0;
  private context: { label: string; act: () => void } | null = null;
  private refuelT = 0;
  private hornOn = false;
  private deadT = 0;
  private headlights: THREE.SpotLight[] = [];
  private sim = { acc: 0 };
  private R = rng(7);
  onPauseMenu: () => void = () => {};
  onShop: (title: string, sub: string, items: { label: string; disabled?: boolean; act: () => void }[]) => void = () => {};
  debugFrame = 0;
  probe: CityProbe | null = null;
  photo!: PhotoMode;
  interiors!: Interiors;
  inv: Record<string, number> = {};
  hair = 0x2a1a10;
  haggle: Partial<Record<CarType, number>> = {};
  haggleTries: Partial<Record<CarType, number>> = {};
  junkStock: { t: CarType; cond: number; price: number }[] = [];
  lastVenue: { kind: string; room: Room | null } | null = null;
  garage: { type: CarType; color: number; condition: number }[] = [];
  refl: PlanarReflection | null = null;
  /** Test hook: force the camera to a pose (position, look target). */
  dbgCam: { p: [number, number, number]; t: [number, number, number] } | null = null;

  async boot(progress: (p: number, msg: string) => void) {
    let texDone = 0, texTotal = 1;
    loadingManager.onProgress = (_u, l, t) => { texDone = l; texTotal = t; progress(0.25 + 0.5 * (texDone / Math.max(1, texTotal)), 'Loading textures and people…'); };
    progress(0.05, 'Starting physics…');
    await this.phys.init();
    this.tier = this.settings.quality === 'auto' ? detectTier(this.r.renderer) : this.settings.quality;
    if (new URLSearchParams(location.search).has('q')) this.tier = Number(new URLSearchParams(location.search).get('q')) as Tier;
    setMaxAniso(Math.min(this.r.renderer.capabilities.getMaxAnisotropy(), [2, 4, 8, 16][this.tier]));
    progress(0.15, 'Building Little Calabria…');
    this.city = buildCity(this.phys, this.tier);
    this.scene.add(this.city.group);
    const charP = loadCharacters(CHAR_KEYS);
    const carP = loadCars();
    this.cam = new CameraRig(this.phys, innerWidth / innerHeight);
    this.env = new Environment(this.scene, this.r.renderer, this.city, this.tier);
    this.weather = new Weather(this.scene, this.env, this.tier);
    this.weather.onFlash = (v) => { this.hud.doFlash(v); };
    this.weather.onThunder = (d, s) => setTimeout(() => this.audio.thunder(s), d * 1000);
    const tex = softTex();
    this.smoke = new Particles(this.scene, 500, false, tex);
    this.fire = new Particles(this.scene, 300, true, tex);
    this.dust = new Particles(this.scene, 300, false, tex);
    await charP; await carP;
    await new Promise<void>((res) => { if (texDone >= texTotal) res(); else { const prev = loadingManager.onLoad; loadingManager.onLoad = () => { prev?.(); res(); }; setTimeout(res, 15000); } });
    progress(0.85, 'Waking the neighbourhood…');
    this.player = new Player(this.phys, this.scene, this.city.pois.pier.pos);
    this.interiors = new Interiors(this.scene, this.phys, this.city.interiors, this.tier, {
      shop: (kind, room) => openVenue(this, kind, room),
      bed: () => this.sleep(),
      wardrobe: () => this.openWardrobe(),
    });
    this.restockJunk();
    this.player.onPunch = (dmg, o, d) => this.handlePunch(dmg, o, d);
    this.player.onFootstep = (run) => this.audio.footstep(run, 0, weatherUniforms.uSnow.value);
    this.r.setTier(this.tier, this.scene, this.cam.camera);
    this.cam.camera.layers.enable(LAYER_FX);
    this.photo = new PhotoMode(this);
    this.setupFx();
    this.hud.buildMap(this.city.mapRects);
    this.spawnParkedCars();
    this.spawnTraffic();
    this.spawnPeds();
    this.missions = new Missions(this);
    this.applySettings();
    // player headlights (shared, moved to the player's car)
    if (this.tier >= 1) for (const x of [-0.66, 0.66]) { const s = new THREE.SpotLight(0xfff0d0, 0, 45, 0.5, 0.5, 1.4); s.position.set(x, 0.8, 2.6); s.target.position.set(x * 1.4, 0, 22); this.headlights.push(s); }
    window.addEventListener('resize', () => this.onResize());
    this.input.onPauseRequest = () => { if (this.state === 'playing') this.pause(); };
    // warm-up render so shaders compile before the player arrives
    this.env.update(0, this.cam.camera, this.player.pos);
    this.cam.updateFoot(0.016, 0, 0, this.player.headPos, false, this.player.collider);
    this.r.renderer.compile(this.scene, this.cam.camera);
    progress(1, 'Ready');
    this.state = 'title';
    this.lastT = performance.now();
    requestAnimationFrame((t) => this.frame(t));
  }

  applySettings() {
    const s = this.settings;
    this.input.mouseSens = 0.0022 * s.mouseSens; this.input.stickSens = 2.6 * s.stickSens; this.input.touchSens = 0.006 * s.touchSens; this.input.invertY = s.invertY;
    this.cam.fovFP = s.fovFP; this.cam.fovTP = s.fovTP;
    this.audio.setVolume(s.volume); this.audio.setMusicVolume(s.music);
    saveSettings(s);
  }
  setQuality(q: Settings['quality']) {
    this.settings.quality = q; saveSettings(this.settings);
    const t = q === 'auto' ? detectTier(this.r.renderer) : q;
    if (t !== this.tier) { this.tier = t; this.r.setTier(t, this.scene, this.cam.camera); this.setupFx(); }
  }

  onResize() { this.cam.camera.aspect = innerWidth / innerHeight; this.cam.camera.updateProjectionMatrix(); this.r.resize(); this.refl?.resize(innerWidth * this.r.pixelRatio, innerHeight * this.r.pixelRatio); }

  /** Tier-dependent extras: city reflection probe (Medium+) and planar wet-road reflections (High+). */
  setupFx() {
    this.probe?.dispose(); this.probe = null; this.refl?.dispose(); this.refl = null;
    for (const m of probeMaterials) { m.envMap = null; m.needsUpdate = true; }
    this.env.probeOwnsEnv = false;
    if (this.tier >= 1) {
      this.probe = new CityProbe(this.r.renderer, [0, 64, 128, 192][this.tier], [0, 8, 4, 3][this.tier]);
      this.probe.onReady = () => {};
    }
    if (this.tier >= 2) { this.refl = new PlanarReflection(this.tier >= 3 ? 0.6 : 0.5); this.refl.resize(innerWidth * this.r.pixelRatio, innerHeight * this.r.pixelRatio); }
  }

  // ---------- spawning ----------
  private carColor() { return this.R.pick(PAINTS).hex; }
  spawnVehicle(type: CarType, pos: THREE.Vector3, heading: number, color?: number, fuel?: number) {
    type = (SPECS[type] ? type : LEGACY[type] || 'regent') as CarType;
    if (type === 'taxi' && color === undefined) color = 0xd9b23a;
    if (type === 'patrol' && color === undefined) color = 0x121316;
    const v = new Vehicle(this.phys, this.scene, type, color ?? this.carColor(), pos, heading, this.tier, fuel ?? this.R.range(0.15, 0.85));
    if (type !== 'patrol' && type !== 'taxi') v.condition = this.R.range(35, 100);
    v.onBreakdown = (veh, what) => { if (veh !== this.car) return; const msg: Record<string, string> = { flat: 'Flat tire! She pulls to one side — Valli Motors can fix it', overheat: 'Engine overheating — steam everywhere. Let her cool down', stall: 'The engine stalled', seize: 'The engine is shot' }; this.hud.showToast(msg[what] || what, 2.5); if (what === 'stall' || what === 'overheat') this.audio.punch(false); };
    v.onImpact = (veh, dv) => { if (veh === this.car) { this.audio.crash(dv / 15); this.cam.addShake(Math.min(1, dv / 12)); } else if (veh.pos.distanceTo(this.cam.camera.position) < 40) this.audio.crash(dv / 25); if (veh.police && this.car && veh.pos.distanceTo(this.car.pos) < 7 && dv > 4) this.addHeat(1, 'Ramming a police car', true); };
    v.onExplode = (veh) => this.explosion(veh.pos);
    this.vehicles.push(v);
    return v;
  }
  private spawnParkedCars() {
    const n = [8, 14, 22, 28][this.tier];
    const spots = [...this.city.parkSpots];
    for (let i = 0; i < n && spots.length; i++) {
      const s = spots.splice(Math.floor(this.R.next() * spots.length), 1)[0];
      if (s.pos.distanceTo(this.city.pois.pierBase.pos) < 12 || s.pos.distanceTo(this.city.pois.bakery.pos) < 10) { i--; continue; }
      const type: CarType = pickSpawnType(this.R.next);
      if (type === 'routevan' || type === 'grandeur') { this.spawnVehicle('regent', s.pos, s.heading); continue; }
      this.spawnVehicle(type, s.pos, s.heading);
    }
  }
  private spawnTraffic() {
    const n = [3, 5, 8, 10][this.tier];
    const loops = this.city.trafficLoops;
    for (let i = 0; i < n; i++) {
      const loop = loops[i % loops.length];
      const idx = Math.floor(this.R.next() * loop.length);
      const a = loop[idx], b = loop[(idx + 1) % loop.length];
      const t = this.R.range(0.3, 0.7);
      const p = a.clone().lerp(b, t);
      const dir = b.clone().sub(a).normalize();
      const v = this.spawnVehicle(pickSpawnType(this.R.next), p, Math.atan2(dir.x, dir.z), undefined, this.R.range(0.5, 1));
      v.condition = 100;
      v.driver = 'ai'; v.traffic = { loop, idx: (idx + 1) % loop.length };
      this.addDriverDummy(v);
    }
  }
  addDriverDummy(v: Vehicle) {
    const g = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color: 0x2a2a2e, roughness: 0.8 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.4, 4, 8), m); body.position.y = 0.95;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshStandardMaterial({ color: 0xc69c7a, roughness: 0.7 })); head.position.y = 1.38;
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.1, 12), m); hat.position.y = 1.48;
    g.add(body, head, hat); g.position.set(v.spec.seat.x, v.spec.seat.y - 1.42, v.spec.seat.z);
    g.name = 'driver';
    v.model.group.add(g);
    return g;
  }
  private spawnPeds() {
    const n = [10, 16, 26, 34][this.tier];
    const loops = this.city.sidewalkLoops;
    const keys: CharKey[] = ['OldClassy_Male', 'Worker_Male', 'Casual_Male', 'Suit_Female', 'OldClassy_Female', 'Casual2_Female', 'Suit_Male'];
    for (let i = 0; i < n; i++) {
      const loop = loops[i % loops.length];
      const idx = Math.floor(this.R.next() * 4);
      const a = loop[idx], b = loop[(idx + 1) % 4];
      const p = a.clone().lerp(b, this.R.next());
      const k = keys[i % keys.length];
      const npc = new NPC(this.scene, k, p, { hat: k.includes('Male') && this.R.chance(0.6), shadow: this.tier >= 2, tint: k === 'Suit_Male' ? { Black: this.R.pick([0x3a3530, 0x23262e, 0x4a3f33]) } : undefined });
      npc.walkSpeed = this.R.range(1.1, 1.5);
      npc.setPath(loop, (idx + 1) % 4, 1);
      if (this.R.chance(0.5)) { npc.pathDir = -1; npc.pathIdx = idx; }
      this.peds.push(npc);
    }
  }

  // ---------- game flow ----------
  newGame() {
    this.cash = 120; this.outfit = 'charcoal'; this.outfits = ['charcoal']; this.playtime = 0; this.stars = 0; this.inv = {};
    this.player.health = 100; this.player.dead = false; this.player.applyOutfit('charcoal');
    this.env.timeOfDay = 17.2; // late afternoon drizzle for the homecoming
    this.weather.set('lightRain', true);
    this.missions.reset();
    this.player.teleport(this.city.pois.pier.pos.clone(), Math.PI);
    this.cam.yaw = 0; this.cam.pitch = -0.1;
    this.missions.start('offTheBoat');
    this.startPlaying();
  }

  loadSave(d: SaveData) {
    this.cash = d.cash; this.outfit = d.outfit; this.outfits = d.outfits; this.playtime = d.playtime; this.stats = { ...this.stats, ...d.stats };
    this.player.health = Math.max(30, d.health); this.player.dead = false; this.player.applyOutfit(d.outfit);
    this.env.timeOfDay = d.timeOfDay;
    this.weather.set((d.weather as WeatherKind) || 'clear', true);
    this.missions.reset(); this.missions.done = new Set(d.missionsDone);
    if (this.car) this.exitCar(true);
    this.player.teleport(new THREE.Vector3(...d.pos), d.yaw);
    this.cam.yaw = d.yaw + Math.PI;
    if (d.car) {
      const v = this.spawnVehicle(d.car.type as CarType, new THREE.Vector3(...d.car.pos), d.car.heading, d.car.color, d.car.fuel / 17);
      v.fuel = d.car.fuel; v.engine = d.car.engine; v.owned = true;
      if (typeof (d.car as any).condition === 'number') v.condition = (d.car as any).condition; if (Array.isArray((d.car as any).flats)) v.flats = (d.car as any).flats;
    }
    const ext = d.ext || {};
    this.inv = { ...(ext.inv || {}) }; if (typeof ext.hair === 'number') this.setHair(ext.hair);
    this.extLoad(ext);
    if (d.missionStep && !this.missions.done.has(d.missionStep.id)) this.missions.start(d.missionStep.id);
    this.startPlaying();
    this.hud.showToast('Welcome back to Porto Vero');
  }

  makeSave(): SaveData {
    const c = this.car && this.car.owned ? this.car : null;
    const p = this.player.pos;
    return {
      version: 1, savedAt: Date.now(), playtime: this.playtime, cash: this.cash, health: this.player.health,
      pos: [p.x, p.y + 0.1, p.z], yaw: this.player.yaw, timeOfDay: this.env.timeOfDay, weather: this.weather.kind, outfit: this.outfit, outfits: this.outfits,
      missionsDone: [...this.missions.done], missionStep: this.missions.active ? { id: this.missions.active.id, step: 0 } : null,
      car: c ? { type: c.spec.type, color: c.color, fuel: c.fuel, engine: c.engine, condition: c.condition, flats: c.flats, pos: [c.pos.x, 0, c.pos.z], heading: new THREE.Euler().setFromQuaternion(c.quat, 'YXZ').y } : null,
      stats: this.stats,
      ext: { ...this.extSave(), inv: this.inv, hair: this.hair },
    };
  }
  async saveGame(slot = 'auto', announce = false) {
    if (this.player.dead) return;
    await this.saves.save(slot, this.makeSave());
    if (announce) this.hud.showToast('Game saved');
  }

  startPlaying() {
    this.state = 'playing';
    this.hud.show(true);
    this.input.enabled = true;
    document.getElementById('touch')!.classList.toggle('hidden', this.input.device !== 'touch');
    this.input.lock();
    this.audio.unlock();
  }
  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused'; this.input.enabled = false; this.input.unlock();
    this.audio.horn(false);
    this.onPauseMenu();
  }
  resume() { this.state = 'playing'; this.input.enabled = true; this.input.lock(); }

  // ---------- frame ----------
  private frame(t: number) {
    requestAnimationFrame((tt) => this.frame(tt));
    let dt = (t - this.lastT) / 1000; this.lastT = t;
    if (dt > 0.1) dt = 0.1;
    this.input.update(dt);
    if (this.state === 'playing' || this.state === 'dead') this.tick(dt);
    else if (this.state === 'title') { this.titleTick(dt); }
    weatherUniforms.uTime.value += dt;
    const focus = this.car ? this.car.pos : this.player ? this.player.pos : new THREE.Vector3();
    if (this.photo?.on) this.photo.update(dt);
    if (this.env) { this.env.update(this.state === 'playing' ? dt : 0, this.cam.camera, focus); this.weather.update(dt, this.cam.camera, innerHeight * this.r.pixelRatio); }
    if (this.smoke) { const wind = this.weather.windDir.clone().multiplyScalar(this.weather.cur.wind * 3); this.smoke.update(dt, innerHeight, 0.2, wind); this.fire.update(dt, innerHeight, 0.5); this.dust.update(dt, innerHeight, -0.3); }
    if (this.probe) this.probe.update(dt, this.r.renderer, this.scene, focus.clone().add(new THREE.Vector3(0, 2.5, 0)));
    if (this.refl && weatherUniforms.uWet.value > 0.04) { this.refl.render(this.r.renderer, this.scene, this.cam.camera, 0.0); reflUniforms.uReflOn.value = 1; } else reflUniforms.uReflOn.value = 0;
    if (this.dbgCam) { this.cam.camera.position.set(...this.dbgCam.p); this.cam.camera.lookAt(...this.dbgCam.t); this.cam.camera.updateMatrixWorld(); }
    this.r.render(this.scene, this.cam.camera, dt);
    this.debugFrame++;
  }

  private titleTick(dt: number) {
    // slow orbit over the piazza behind the title screen
    const a = performance.now() * 0.00005;
    this.cam.camera.position.set(-5 + Math.sin(a) * 60, 22, 20 + Math.cos(a) * 60);
    this.cam.camera.lookAt(-5, 6, 5);
    this.vehicles.forEach((v) => { if (v.driver === 'ai') driveLoop(v, this.phys, dt, []); v.update(dt, this.weather.grip); });
    this.peds.forEach((p) => p.update(dt, new THREE.Vector3(9999, 0, 9999), this.city.buildingRects, false));
    this.stepPhysics(dt);
  }

  private stepPhysics(dt: number) {
    this.sim.acc += dt;
    let n = 0;
    while (this.sim.acc >= 1 / 60 && n < 4) { this.phys.step(); this.sim.acc -= 1 / 60; n++; }
    if (n === 4) this.sim.acc = 0;
  }

  private tick(dt: number) {
    const inp = this.input;
    this.playtime += dt;
    if (this.state === 'dead') { this.deadT -= dt; if (this.deadT <= 0) this.respawn(); }
    // global buttons
    if (inp.was('pause')) { this.pause(); return; }
    if (inp.was('map')) { this.openMap(); return; }
    if (inp.was('camera')) {
      this.cam.toggle(!!this.car);
      this.hud.showToast(this.cam.view(!!this.car) === 'fp' ? 'First person' : 'Third person', 1);
    }
    const inCar = !!this.car;
    // ---- player / vehicle control ----
    if (this.car) {
      const v = this.car;
      v.controls.throttle = inp.throttle; v.controls.brake = inp.brake;
      v.controls.steer = -inp.moveX; v.controls.handbrake = inp.held.handbrake ? 1 : 0;
      if (inp.device === 'gamepad' || inp.device === 'touch') { /* analog already */ }
      const horn = inp.held.horn;
      if (horn !== this.hornOn) { this.hornOn = horn; this.audio.horn(horn, v.police); if (horn) this.peds.forEach((p) => { if (p.pos.distanceTo(v.pos) < 12) p.flee(v.pos, 3); }); }
      if (inp.was('radio')) { this.settings.radio = !this.settings.radio; this.audio.radioOn(this.settings.radio); this.hud.showToast(this.settings.radio ? 'Radio: WPVR 1340 AM' : 'Radio off', 1.2); }
      if (inp.was('enter') && Math.abs(v.speed) < 12) this.exitCar();
      this.player.pos.copy(v.pos);
    } else if (!this.player.dead) {
      const faceCam = this.cam.footView === 'fp' || inp.held.aim;
      this.player.update(dt, inp, this.cam.yaw, faceCam);
      if (inp.was('enter')) this.tryEnterCar();
    } else this.player.update(dt, inp, this.cam.yaw, false);
    // ---- vehicles ----
    const grip = this.weather.grip;
    const obstacles = this.peds.filter((p) => p.mode !== 'down').map((p) => p.pos);
    if (!this.car) obstacles.push(this.player.pos);
    const cold = this.weather.cover > 0.2 || this.weather.cur.snow > 0.05;
    for (const v of this.vehicles) {
      const near = v.pos.distanceToSquared(this.player.pos) < 220 * 220;
      if (v.driver === 'ai' && !v.police) { if (near) driveLoop(v, this.phys, dt, obstacles); else { v.controls.throttle = 0; v.controls.brake = 1; } }
      if (v !== this.car && v.driver !== 'ai' && !v.police) { v.controls.throttle = 0; v.controls.brake = 0; v.controls.steer = 0; }
      v.headlights = this.env.night > 0.4 || (this.env.overcast > 0.85 && this.weather.cur.fog > 0.01) ? v.driver !== 'none' || v === this.car : false;
      v.update(dt, grip, this.settings.fuelRelaxed);
      if (near) v.emitEffects(dt, (p, vel, black) => this.smoke.emit(p, vel, 2.5, 0.6, 1.4, black ? 0x161616 : 0xb8b8b8, black ? 0.8 : 0.5), (p, vel) => this.fire.emit(p, vel, 0.7, 0.7, 0.4, 0xff7a20, 0.9), cold, (p, vel) => this.smoke.emit(p, vel, 1.1, 0.12, 0.7, 0xe8ecef, 0.28));
      // engine audio for nearby cars
      const d = v.pos.distanceTo(this.cam.camera.position);
      const gain = v === this.car ? 1 : Math.max(0, 1 - d / 35) * 0.5;
      this.audio.engine(v.id, v.engineOn, v.rpm, v === this.car ? v.controls.throttle : 0.3, gain, v.damageState === 'critical' || v.fuelFrac < 0.05);
      if (v.police) this.audio.siren(v.id, v.sirenOn, Math.max(0, 1 - d / 120));
      // run-over checks
      if (Math.abs(v.speed) > 3.5) this.checkRunOver(v);
    }
    // police
    this.updatePolice(dt);
    // ---- NPCs ----
    const pp = this.player.pos;
    for (const p of this.peds) {
      const d2 = p.pos.distanceToSquared(pp);
      const vis = d2 < 140 * 140;
      p.model.root.visible = vis;
      if (vis || p.mode === 'flee') p.update(dt, pp, this.city.buildingRects, this.player.blocking);
    }
    for (const s of this.story) s.update(dt, pp, this.city.buildingRects, this.player.blocking);
    // physics
    this.stepPhysics(dt);
    // ---- camera ----
    if (this.car) {
      const v = this.car;
      this.cam.updateCar(dt, inp.lookX, inp.lookY, v.pos, v.quat, v.speed, v.eyeLocal(), inp.held.lookBack, v.body);
      v.model.group.getObjectByName('cabinHide');
    } else {
      this.cam.updateFoot(dt, inp.lookX, inp.lookY, this.player.headPos, inp.held.aim, this.player.collider);
    }
    // first-person body: hide head and hat
    const fpFoot = !inCar && this.cam.blend < 0.5;
    if (this.player.model.head) this.player.model.head.scale.setScalar(fpFoot ? 0.001 : 1);
    this.hud.setCrosshair(this.cam.view(!!this.car) === 'fp' && !this.car);
    // headlights on the player's car
    if (this.headlights.length) {
      const on = !!this.car && this.car.headlights && this.car.engine > 0;
      for (const h of this.headlights) { if (this.car && h.parent !== this.car.model.group) { this.car.model.group.add(h, h.target); } h.intensity = on ? 60 : 0; }
    }
    // ---- interiors (doors, lights, keepers) ----
    this.interiors.update(dt, this.car ? this.car.pos : this.player.pos, this.cam.camera.position, this.peds.filter((p) => p.pos.distanceToSquared(this.player.pos) < 400).map((p) => p.pos), this.env.night);
    this.env.indoor = this.interiors.indoor; this.weather.indoor = this.interiors.indoor;
    // ---- interactions, missions, HUD ----
    this.updateContext(dt);
    this.missions.update(dt);
    this.audio.setWeather(this.weather.cur.rain, this.weather.cur.wind, inCar ? 0.5 : 0);
    this.updateHUD(dt);
    this.r.hurt = this.player.health < 30 ? (1 - this.player.health / 30) * 0.6 : 0;
    // death
    if (this.player.dead && this.state === 'playing') this.onDeath();
    // autosave
    this.autosaveT -= dt;
    if (this.autosaveT <= 0) { this.autosaveT = 60; if (this.stars === 0 && !this.player.dead) this.saveGame('auto'); }
    this.heatCd = Math.max(0, this.heatCd - dt);
  }

  // ---------- vehicles: enter / exit ----------
  private tryEnterCar() {
    let best: Vehicle | null = null, bd = 3.2;
    for (const v of this.vehicles) {
      if (v.exploded) continue;
      const d = Math.min(v.doorPos(1).distanceTo(this.player.pos), v.doorPos(-1).distanceTo(this.player.pos), v.pos.distanceTo(this.player.pos) - 1.2);
      if (d < bd) { bd = d; best = v; }
    }
    if (!best) return;
    this.enterCar(best);
  }
  enterCar(v: Vehicle, silent = false) {
    const p = this.player;
    // carjack an AI driver
    if (v.driver === 'ai') {
      const dummy = v.model.group.getObjectByName('driver');
      if (dummy) v.model.group.remove(dummy);
      const ped = new NPC(this.scene, this.R.pick(['Worker_Male', 'Casual_Male', 'OldClassy_Male'] as CharKey[]), v.doorPos(1), { hat: true });
      ped.flee(p.pos, 10); this.peds.push(ped);
      if (v.police) this.police = this.police.filter((x) => x.v !== v);
      v.traffic = null;
      if (!v.owned && !v.mission) { this.addHeat(1, 'Carjacking', true); this.stats.carsStolen++; }
      v.stolen = true;
    } else if (!v.owned && !v.mission && !v.stolen) {
      v.stolen = true; this.stats.carsStolen++;
      if (this.witnessed(v.pos)) this.addHeat(1, 'Car theft');
      else if (!silent) this.hud.showToast('Hot-wired — nobody saw', 1.6);
    }
    v.driver = 'player';
    v.sirenOn = false;
    this.car = v;
    p.setInVehicle(true);
    if (this.settings.radio && !v.police) this.audio.radioOn(true);
    this.missions.onEnterCar(v);
  }
  exitCar(force = false) {
    const v = this.car; if (!v) return;
    const p = this.player;
    let out = v.doorPos(1);
    const free = (pt: THREE.Vector3) => { let hit = false; this.phys.world.intersectionsWithShape({ x: pt.x, y: pt.y + 1, z: pt.z }, { x: 0, y: 0, z: 0, w: 1 }, new RAPIER.Capsule(0.5, 0.3), () => { hit = true; return false; }, undefined, groups(0xffff, G_STATIC | G_CAR)); return !hit; };
    if (!free(out)) { const o2 = v.doorPos(-1); out = free(o2) ? o2 : v.pos.clone().add(new THREE.Vector3(0, 1.6, 0)); }
    out.y = Math.max(out.y, groundHeight(out.x, out.z));
    if (Math.abs(v.speed) > 5 && !force) p.damage(Math.abs(v.speed) * 1.5);
    v.driver = 'none'; v.controls = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
    this.car = null;
    p.setInVehicle(false);
    p.teleport(out, new THREE.Euler().setFromQuaternion(v.quat, 'YXZ').y);
    this.audio.radioOn(false); this.audio.horn(false); this.hornOn = false;
    this.audio.stopEngine(v.id);
    this.missions.onExitCar(v);
  }

  private checkRunOver(v: Vehicle) {
    const fwd = v.forward; const side = new THREE.Vector3(fwd.z, 0, -fwd.x);
    const test = (pt: THREE.Vector3) => { const d = pt.clone().sub(v.pos); const a = d.dot(fwd), s = d.dot(side); return Math.abs(a) < v.spec.length / 2 + 0.5 && Math.abs(s) < 1.3 && Math.abs(d.y) < 2; };
    for (const p of [...this.peds, ...this.story]) {
      if (p.mode === 'down' || !test(p.pos)) continue;
      const away = p.pos.clone().sub(v.pos).setY(0).normalize().addScaledVector(fwd, Math.sign(v.speed));
      p.knockDown(away.normalize(), Math.abs(v.speed) * 0.6);
      v.applyDamage(1);
      if (v === this.car) { this.audio.punch(true); if (p.role === 'civilian') this.addHeat(1, 'Hit-and-run', true); }
      this.peds.forEach((o) => { if (o.pos.distanceTo(p.pos) < 25) o.flee(p.pos, 6); });
      this.missions.onNpcDown(p);
    }
    if (!this.car && !this.player.dead && test(this.player.pos) && v.driver !== 'player') {
      const away = this.player.pos.clone().sub(v.pos).setY(0).normalize();
      this.player.damage(Math.abs(v.speed) * 3.5, away);
      this.player.vel.addScaledVector(away, 4); this.cam.addShake(0.6);
    }
  }

  private handlePunch(dmg: number, origin: THREE.Vector3, dir: THREE.Vector3) {
    let hitAny = false;
    for (const p of [...this.peds, ...this.story]) {
      if (p.mode === 'down') continue;
      const d = p.pos.clone().add(new THREE.Vector3(0, 1.2, 0)).sub(origin);
      const dist = d.length(); d.y = 0; d.normalize();
      if (dist < 1.7 && d.dot(dir) > 0.4) {
        p.hit(dmg, this.player.pos); hitAny = true;
        if (p.role === 'civilian') { this.addHeat(1, 'Assault', !this.witnessed(p.pos, p) ? false : true); this.peds.forEach((o) => { if (o !== p && o.pos.distanceTo(p.pos) < 20) o.flee(this.player.pos, 6); }); }
        if ((p.mode as string) === 'down') this.missions.onNpcDown(p);
        this.dust.emit(origin.clone().addScaledVector(dir, 0.8), new THREE.Vector3(0, 0.5, 0), 0.4, 0.25, 0.8, 0xffffff, 0.4);
        break;
      }
    }
    // punching cars dents them a little
    this.audio.punch(hitAny);
    if (hitAny) this.cam.addShake(0.15);
  }

  explosion(p: THREE.Vector3) {
    this.audio.explosion();
    for (let i = 0; i < 40; i++) this.fire.emit(p.clone().add(new THREE.Vector3(0, 1, 0)), new THREE.Vector3((Math.random() - 0.5) * 8, Math.random() * 7, (Math.random() - 0.5) * 8), 0.9, 1.6, 1.5, 0xff8a30, 1);
    for (let i = 0; i < 30; i++) this.smoke.emit(p.clone().add(new THREE.Vector3(0, 1.5, 0)), new THREE.Vector3((Math.random() - 0.5) * 3, 2 + Math.random() * 3, (Math.random() - 0.5) * 3), 4, 2, 2.5, 0x1a1a1a, 0.8);
    const d = this.player.pos.distanceTo(p);
    if (d < 8) { this.player.damage((8 - d) * 12); this.cam.addShake(1); }
    for (const v of this.vehicles) { const dv = v.pos.distanceTo(p); if (dv > 0.5 && dv < 6) { v.applyDamage((6 - dv) * 12); const push = v.pos.clone().sub(p).normalize().multiplyScalar(3000); v.body.applyImpulse({ x: push.x, y: 2000, z: push.z }, true); } }
    for (const n of this.peds) if (n.pos.distanceTo(p) < 7) n.knockDown(n.pos.clone().sub(p).setY(0).normalize(), 5); else if (n.pos.distanceTo(p) < 40) n.flee(p, 8);
    if (this.car && this.car.pos.distanceTo(p) < 0.5) { /* player's own car exploded */ this.exitCar(true); this.player.damage(80); }
  }

  // ---------- wanted level ----------
  witnessed(pos: THREE.Vector3, exclude?: NPC) {
    for (const p of this.peds) if (p !== exclude && p.mode !== 'down' && p.pos.distanceTo(pos) < 28) return true;
    for (const c of this.police) if (c.v.pos.distanceTo(pos) < 50) return true;
    return false;
  }
  addHeat(n: number, why: string, force = false) {
    if (!force && !this.witnessed(this.player.pos)) return;
    if (this.heatCd > 0 && this.stars > 0) { this.seenT = 0; return; }
    const before = this.stars;
    this.stars = Math.min(5, this.stars + n); this.seenT = 0; this.heatCd = 4;
    if (this.stars > before) this.hud.showToast(`${why}: police are looking for you`, 2.5);
  }
  clearHeat(msg = 'Heat is off') {
    if (this.stars === 0) return;
    this.stars = 0; this.searching = false; this.hud.showToast(msg, 2);
    for (const c of this.police) { c.v.sirenOn = false; c.v.driver = 'ai'; c.v.traffic = { loop: this.city.trafficLoops[0], idx: 0 }; c.v.police = true; }
    this.police = [];
  }
  private updatePolice(dt: number) {
    const target = this.car ? this.car.pos : this.player.pos;
    const tvel = this.car ? new THREE.Vector3().copy(this.car.body.linvel() as any) : this.player.vel.clone();
    // despawn idle police far away
    for (const v of [...this.vehicles]) if (v.police && v.driver === 'ai' && !this.police.find((p) => p.v === v) && v.pos.distanceTo(target) > 160) { v.dispose(this.scene); this.vehicles.splice(this.vehicles.indexOf(v), 1); }
    if (this.stars <= 0) return;
    const want = Math.min(4, this.stars + (this.stars >= 3 ? 1 : 0));
    if (this.police.length < want) this.spawnPolice(target);
    let seen = false;
    for (const c of [...this.police]) {
      const v = c.v;
      if (v.exploded || v.engine <= 0) { this.police.splice(this.police.indexOf(c), 1); continue; }
      v.sirenOn = true; v.driver = 'ai';
      drivePursuit(v, target, tvel, dt, c.stuck);
      const d = v.pos.distanceTo(target);
      if (d < 55) {
        const dir = target.clone().sub(v.pos).normalize();
        const hit = this.phys.world.castRay(new RAPIER.Ray({ x: v.pos.x, y: v.pos.y + 1, z: v.pos.z }, dir), d, true, undefined, groups(0xffff, G_STATIC));
        if (!hit || hit.timeOfImpact > d - 1) seen = true;
      }
      if (d > 220) { v.dispose(this.scene); this.vehicles.splice(this.vehicles.indexOf(v), 1); this.police.splice(this.police.indexOf(c), 1); }
    }
    if (seen) this.seenT = 0; else this.seenT += dt;
    this.searching = this.seenT > 2;
    if (this.seenT > 10 + this.stars * 4) this.clearHeat('You lost them');
    // busted: stopped next to a police car
    let close = false;
    for (const c of this.police) { if (c.v.pos.distanceTo(target) < (this.car ? 5.5 : 4.5) && Math.abs(c.v.speed) < 2.5) close = true; }
    const slow = this.car ? Math.abs(this.car.speed) < 1.2 : Math.hypot(this.player.vel.x, this.player.vel.z) < 1.5;
    if (close && slow) { this.bustT += dt; if (this.bustT > 2.5) this.busted(); } else this.bustT = Math.max(0, this.bustT - dt);
  }
  private spawnPolice(target: THREE.Vector3) {
    // pick a lane point 70-120 m away, preferably out of sight
    const cands: { p: THREE.Vector3; dir: THREE.Vector3 }[] = [];
    for (const loop of this.city.trafficLoops) for (let i = 0; i < loop.length; i++) {
      const a = loop[i], b = loop[(i + 1) % loop.length];
      for (let t = 0.2; t < 0.9; t += 0.2) { const p = a.clone().lerp(b, t); const d = p.distanceTo(target); if (d > 60 && d < 120) cands.push({ p, dir: b.clone().sub(a).normalize() }); }
    }
    if (!cands.length) return;
    const c = cands[Math.floor(Math.random() * cands.length)];
    const v = this.spawnVehicle('patrol', c.p, Math.atan2(c.dir.x, c.dir.z), 0x121316, 1);
    v.police = true; v.driver = 'ai';
    const driver = this.addDriverDummy(v);
    (driver.children[0] as THREE.Mesh).material = new THREE.MeshStandardMaterial({ color: 0x1b2240 });
    this.police.push({ v, stuck: { t: 0, rev: 0 }, driver });
  }
  private busted() {
    this.bustT = 0;
    const fine = Math.max(20, Math.floor(this.cash * 0.1));
    this.cash = Math.max(0, this.cash - fine);
    if (this.car) this.exitCar(true);
    this.missions.fail('You were pinched by the police');
    this.clearHeat('');
    this.hud.showBanner('PINCHED', `The desk sergeant took $${fine} to "lose the paperwork".`, 3);
    this.player.teleport(this.city.pois.garage.pos.clone().add(new THREE.Vector3(0, 0.2, -2)));
  }

  private onDeath() {
    this.state = 'dead'; this.deadT = 4;
    this.hud.showBanner('YOU WENT DOWN', 'The neighbourhood carries you to Santa Lucella. The doctor charges $25.', 4);
    if (this.car) this.exitCar(true);
    this.missions.fail('Renzo went down');
  }
  private respawn() {
    this.state = 'playing';
    this.player.dead = false; this.player.health = 100; this.player.model.clearOneShot(); this.player.model.play('Idle', 0);
    this.cash = Math.max(0, this.cash - 25);
    this.clearHeat('');
    this.player.teleport(this.city.pois.church.pos.clone().add(new THREE.Vector3(0, 0.2, 2)), 0);
    this.hud.hideBanner();
  }

  // ---------- context actions (pumps, shops, missions, save) ----------
  private updateContext(dt: number) {
    const p = this.player.pos;
    let ctx: { label: string; act: () => void } | null = null;
    const pois = this.city.pois;
    const near = (poi: POI, r = poi.radius) => poi.pos.distanceTo(this.car ? this.car.pos : p) < r;
    if (this.car) {
      const v = this.car;
      if ((near(pois.pumpA) || near(pois.pumpB)) && Math.abs(v.speed) < 1) {
        const gal = v.spec.tank - v.fuel; const cost = Math.ceil(gal * 0.34 * 100) / 100;
        if (gal > 0.2) ctx = { label: `Fill up · ${gal.toFixed(1)} gal for $${cost.toFixed(2)}`, act: () => this.refuel() };
        else ctx = { label: 'Tank is full', act: () => {} };
      } else if (near(pois.chop) && Math.abs(v.speed) < 1.5) ctx = { label: 'Russo Auto Wrecking', act: () => this.openChopShop() };
      else if (near(pois.garage) && Math.abs(v.speed) < 1.5) ctx = { label: v.engine < 100 || v.flats.some(Boolean) || v.condition < 60 ? 'Valli Motors · repairs and service' : 'Valli Motors', act: () => this.openGarage() };
    } else if (!this.player.dead) {
      const it = this.interiors.interactAt(p);
      if (it) ctx = { label: it.label(), act: it.act };
      else if (near(pois.chop, 4)) ctx = { label: 'Tavi\'s Buy-Here Pay-Here (cheap cars)', act: () => junkLotMenu(this) };
      else if (near(pois.garage, 3)) ctx = { label: 'Valli Motors · save game', act: () => { this.saveGame('manual', true); this.saveGame('auto'); } };
      else if (near(pois.church, 3) && this.stars > 0) ctx = { label: 'Seek sanctuary', act: () => this.clearHeat('Father Amato hides you in the sacristy') };
      const m = this.missions.contextFor(p);
      if (m) ctx = m;
    }
    if (this.refuelT > 0) { this.refuelT -= dt; ctx = { label: 'The attendant is filling her up…', act: () => {} }; }
    this.context = ctx;
    const btn = document.getElementById('t-use')!;
    btn.classList.toggle('hidden', !ctx || this.input.device !== 'touch');
    let prompt = ctx ? `${this.input.device === 'touch' ? 'USE' : this.input.glyph('interact')} · ${ctx.label}` : '';
    if (!ctx && !this.car && !this.player.dead) {
      const v = this.vehicles.find((v) => !v.exploded && v.doorPos(1).distanceTo(p) < 2.6);
      if (v) prompt = `${this.input.glyph('enter')} · ${v.driver === 'ai' ? 'Carjack' : v.owned || v.mission || v.stolen ? 'Get in' : 'Steal'} ${v.spec.name}`;
    }
    this.hud.setPrompt(prompt);
    if (ctx && this.input.was('interact')) ctx.act();
  }
  private refuel() {
    const v = this.car; if (!v) return;
    const gal = v.spec.tank - v.fuel; const cost = Math.ceil(gal * 0.34 * 100) / 100;
    if (this.cash < cost) { const afford = this.cash / 0.34; if (afford < 0.5) { this.hud.showToast('Not enough cash'); return; } v.fuel += afford; this.cash = 0; }
    else { this.cash -= cost; v.fuel = v.spec.tank; }
    this.stats.gallons += gal; this.refuelT = 2.5; this.audio.cash();
    this.hud.say('Attendant', this.R.pick(['Fill her up? You got it, mister. Check the oil too.', 'Regular, all the way. Nice machine.', 'Wiped the windshield for you. Drive safe in this weather.']));
    this.missions.onRefuel();
  }
  repairCost(v: Vehicle) { return Math.ceil((100 - v.engine) * 3 + 10); }
  private openGarage() {
    const v = this.car!;
    const rc = this.repairCost(v), tires = v.flats.filter(Boolean).length, sc = Math.ceil((100 - v.condition) * 1.2 + 15);
    this.openShop('Valli Motors', `Gino's garage. Family rates. ${v.spec.name} · body ${Math.round(v.engine)}% · service ${Math.round(v.condition)}% · ${tires ? tires + ' flat' : 'tires OK'} · ${Math.round(v.odometer / 1609)} mi on this visit`, [
      { label: v.engine < 100 ? `Repair engine and body — $${rc}` : 'Engine and body are fine', disabled: v.engine >= 100 || this.cash < rc, act: () => { this.cash -= rc; v.repair(); this.audio.cash(); this.hud.showToast('Repaired'); this.openGarage(); } },
      { label: tires ? `New tires (${tires}) — $${tires * 15}` : 'Tires are fine', disabled: !tires || this.cash < tires * 15, act: () => { this.cash -= tires * 15; v.fixTires(); this.audio.cash(); this.hud.showToast('New rubber all round'); this.openGarage(); } },
      { label: v.condition < 98 ? `Tune-up and oil change — $${sc}` : 'Tuned up and running sweet', disabled: v.condition >= 98 || this.cash < sc, act: () => { this.cash -= sc; v.service(); this.audio.cash(); this.hud.showToast('Fresh oil, new plugs, timing set'); this.openGarage(); } },
      { label: v.owned ? 'Keep this car (already yours)' : 'Keep this car at the garage — free', disabled: v.owned || v.police, act: () => { v.owned = true; this.hud.showToast('Stored at Valli Motors'); } },
      { label: 'Save game', act: () => { this.saveGame('manual', true); this.saveGame('auto'); } },
    ]);
  }
  private openChopShop() {
    const v = this.car!;
    const value = Math.floor((v.spec.price * 0.12) * (0.4 + 0.6 * v.engine / 100) * (v.police ? 1.5 : 1));
    const items: { label: string; disabled?: boolean; act: () => void }[] = [
      { label: v.owned || v.mission ? 'Tavi won\'t buy family cars' : `Sell to Tavi for parts — $${value}`, disabled: v.owned || v.mission, act: () => { this.cash += value; this.stats.carsSold++; this.audio.cash(); const car = v; this.exitCar(true); car.dispose(this.scene); this.vehicles.splice(this.vehicles.indexOf(car), 1); this.hud.showToast(`Sold for $${value}`); this.closeShop(); } },
    ];
    for (const p of PAINTS.slice(0, 8)) items.push({ label: `Respray: ${p.name} — $40`, disabled: this.cash < 40, act: () => { this.cash -= 40; v.respray(p.hex); this.audio.cash(); if (!this.searching || this.stars === 0) this.clearHeat('Fresh paint. Nobody will know her.'); else this.hud.showToast('Resprayed — but they saw you go in'); } });
    items.push({ label: `Patch it up — $${this.repairCost(v) + 20}`, disabled: v.engine >= 100 || this.cash < this.repairCost(v) + 20, act: () => { this.cash -= this.repairCost(v) + 20; v.repair(); this.audio.cash(); } });
    this.openShop('Russo Auto Wrecking', 'No questions asked. Cash only.', items);
  }
  openTailorMenu() { this.openTailor(); }
  private openTailor() {
    const items = OUTFITS.map((o) => {
      const owned = this.outfits.includes(o.id);
      return { label: `${o.name} — ${this.outfit === o.id ? 'wearing' : owned ? 'owned, wear it' : `$${o.price}`}`, disabled: this.outfit === o.id || (!owned && this.cash < o.price), act: () => { if (!owned) { this.cash -= o.price; this.outfits.push(o.id); this.audio.cash(); } this.outfit = o.id; this.player.applyOutfit(o.id); this.hud.showToast(o.name); this.openTailor(); } };
    });
    this.openShop('Sartoria Bellini', 'Signor Bellini measures you with his eyes. "A man is his suit."', items);
  }
  /** Hooks for later systems to add their own save state (wanted, story, DLC...). */
  extSave(): Record<string, any> { return {}; }
  extLoad(_e: Record<string, any>) { void _e; }
  reopenVenue() { const v = this.lastVenue; if (v) openVenue(this, v.kind, v.room); }
  setHair(c: number) { this.hair = c; this.player.model.setColor('Hair', c); }
  openWardrobe() {
    const items = OUTFITS.filter((o) => this.outfits.includes(o.id)).map((o) => ({ label: `${o.name}${this.outfit === o.id ? ' — wearing' : ''}`, disabled: this.outfit === o.id, act: () => { this.outfit = o.id; this.player.applyOutfit(o.id); this.hud.showToast(o.name, 1.5); this.openWardrobe(); } }));
    this.openShop('Wardrobe', 'Everything you own hangs here. Buy more at Sartoria Bellini.', items);
  }
  sleep() {
    this.closeShop();
    this.fadeSkip(8, 'You sleep like a stone. The radiator knocks all night.', () => { this.player.health = 100; this.player.stamina = 100; this.saveGame('manual', true); this.saveGame('auto'); });
  }
  /** Fade to black, advance the clock, run a callback, fade back. */
  fadeSkip(hours: number, text: string, after?: () => void) {
    const f = document.getElementById('fade')!;
    f.classList.add('on'); f.querySelector('p')!.textContent = text;
    setTimeout(() => { this.env.timeOfDay = (this.env.timeOfDay + hours) % 24; after?.(); }, 900);
    setTimeout(() => f.classList.remove('on'), 2600);
  }
  restockJunk() {
    const types: CarType[] = ['stalwart', 'piccola', 'hauler', 'regent', 'pippa', 'homestead', 'routevan'];
    this.junkStock = Array.from({ length: 4 }, () => { const t = this.R.pick(types); const cond = Math.round(this.R.range(12, 45)); return { t, cond, price: Math.max(60, Math.round(SPECS[t].price * 0.12 * (0.5 + cond / 60) / 5) * 5) }; });
  }
  buyCar(t: CarType, price: number, source: 'dealer' | 'junk', cond = 100) {
    if (this.cash < price) return;
    this.cash -= price; this.audio.cash(); this.closeShop();
    const from = source === 'dealer' ? this.interiors.roomOf('dealer') : null;
    let pos: THREE.Vector3, heading: number;
    if (from) { const out = new THREE.Vector3(0, 0, -6).applyAxisAngle(new THREE.Vector3(0, 1, 0), from.spec.rotY).add(from.spec.origin); pos = out; heading = from.spec.rotY + Math.PI / 2; }
    else { pos = this.city.pois.chop.pos.clone().add(new THREE.Vector3(0, 0, -3)); heading = 0; }
    const v = this.spawnVehicle(t, pos, heading, this.R.pick(PAINTS).hex, source === 'dealer' ? 1 : 0.3);
    v.owned = true; v.condition = cond; if (source === 'junk') { v.engine = Math.round(this.R.range(45, 80)); if (this.R.chance(0.4)) v.flats[2] = true; }
    this.stats.carsBought = (this.stats.carsBought || 0) + 1;
    this.hud.showBanner(source === 'dealer' ? 'NEW CAR' : 'IT RUNS (MOSTLY)', `${v.spec.name} is parked outside. The keys are yours.`, 3);
  }
  useItem(id: string) {
    if (!this.inv[id]) return;
    if (id === 'bandage') { this.player.health = Math.min(100, this.player.health + 35); }
    else if (id === 'jerrycan') { const v = this.car || this.vehicles.find((x) => x.pos.distanceTo(this.player.pos) < 4); if (!v) { this.hud.showToast('Stand next to a car to pour it in'); return; } v.fuel = Math.min(v.spec.tank, v.fuel + 2); }
    else if (id === 'cigarettes') { this.player.stamina = 100; }
    else { this.hud.showToast(ITEMS[id].desc); return; }
    this.inv[id]--; this.hud.showToast(`Used: ${ITEMS[id].name}`, 1.5);
  }
  openShop(title: string, sub: string, items: { label: string; disabled?: boolean; act: () => void }[]) {
    this.state = 'menu'; this.input.enabled = false; this.input.unlock();
    this.onShop(title, sub, items);
  }
  closeShop() { if (this.state === 'menu') this.resume(); this.lastVenue = null; }

  openMap() {
    this.state = 'menu'; this.input.enabled = false; this.input.unlock();
    const el = document.getElementById('bigmap')!; el.classList.remove('hidden');
    this.hud.drawBigMap(document.getElementById('bigmap-c') as HTMLCanvasElement, this.player.pos.x, this.player.pos.z, this.blips(true));
  }

  blips(labels = false): Blip[] {
    const P = this.city.pois; const b: Blip[] = [];
    b.push({ x: P.pumpA.pos.x, z: P.pumpA.pos.z, color: '#e8a33c', kind: 'square', label: labels ? 'Halo Gasoline' : undefined });
    b.push({ x: P.chop.pos.x, z: P.chop.pos.z, color: '#b5651d', kind: 'square', label: labels ? 'Chop shop' : undefined });
    b.push({ x: P.garage.pos.x, z: P.garage.pos.z, color: '#7fbf5f', kind: 'square', label: labels ? 'Valli Motors (save)' : undefined });
    for (const c of this.police) b.push({ x: c.v.pos.x, z: c.v.pos.z, color: Math.sin(performance.now() * 0.01) > 0 ? '#ff3333' : '#3366ff', label: labels ? 'Police' : undefined });
    const icon: Record<string, [string, string]> = { bakery: ['#e0b070', 'Forno Valli (bakery)'], clothing: ['#9b7bd1', 'Sartoria Bellini (clothes)'], club: ['#c0485a', 'Club Corallo'], diner: ['#e07a50', 'Lucky Star Diner'], general: ['#8ac07a', 'Greco Grocery'], gunshop: ['#8a8a8a', 'Rizzo Sporting Goods'], barber: ['#5ab0a0', 'Barbiere Totò'], dealer: ['#d0c060', 'Moretti Motor Sales'], driveIn: ['#ff8a5a', 'Starlite Burgers'], cinema: ['#d05ad0', 'Bijou Theatre'], apartment: ['#ffffff', 'Your flat (save / sleep)'], church: ['#e8e2d6', 'Santa Lucella'] };
    for (const r of this.interiors.rooms) { const ic = icon[r.spec.kind]; if (!ic) continue; const d = new THREE.Vector3(0, 0, -1.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), r.spec.rotY).add(r.spec.origin); b.push({ x: d.x, z: d.z, color: ic[0], kind: 'square', label: labels ? ic[1] : undefined }); }
    b.push(...this.missions.blips(labels));
    return b;
  }

  private updateHUD(dt: number) {
    const v = this.car;
    const extra = v ? [v.overheated ? 'OVERHEATED' : v.temp > 0.85 ? 'Running hot' : '', v.flats.some(Boolean) ? 'Flat tire' : '', v.condition < 25 ? 'Needs a service' : ''].filter(Boolean).join(' · ') : '';
    const engineTxt0 = v ? ({ pristine: '', dented: 'Rattling', damaged: 'Engine smoking', critical: 'Engine critical!', fire: 'ENGINE FIRE — GET OUT!', wrecked: v.fuel <= 0 ? '' : 'Wrecked — won\'t start' } as Record<string, string>)[v.damageState] + (v.fuel <= 0 ? 'Out of gas' : v.fuelFrac < 0.15 ? (v.damageState === 'pristine' ? '' : ' · ') + 'Low fuel' : '') : '';
    this.hud.update(dt, {
      cash: this.cash, health: this.player.health, stamina: this.player.stamina, stars: this.stars, searching: this.searching,
      clock: this.env.clockString, weather: this.weather.label, inCar: !!v, mph: v ? Math.abs(v.speed) * 2.237 : 0, fuel: v ? v.fuelFrac : 0, engine: [engineTxt0, extra].filter(Boolean).join(' · '),
      px: this.player.pos.x, pz: this.player.pos.z, heading: this.cam.yaw, blips: this.blips(), objective: this.missions.objective,
    });
    document.getElementById('t-foot')!.classList.toggle('hidden', !!v);
    document.getElementById('t-car')!.classList.toggle('hidden', !v);
  }
}

// keep tree-shaking honest for groups used only in some builds
void G_NPC; void G_PLAYER;
