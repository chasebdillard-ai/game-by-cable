import * as THREE from 'three/webgpu';
import { Physics, RAPIER, groups, G_STATIC, G_CAR, G_NPC, G_PLAYER } from './physics';
import { Renderer, detectTier, budgetTier, IS_PHONE, type Tier } from './render';
import { Input } from './input';
import { Audio, type Surface } from './audio';
import { HUD, type Blip } from './ui';
import { buildCity, type CityData, type POI } from './city';
import { Environment } from './environment';
import { Weather, type WeatherKind } from './weather';
import { Player, OUTFITS, lerpAngle } from './player';
import { CameraRig } from './cameraRig';
import { Vehicle } from './vehicle';
import { PAINTS, loadCars, pickSpawnType, LEGACY, SPECS, setHeadlightBeamOpacity, type CarType } from './carModel';
import { NPC, groundHeight } from './npc';
import { loadCharacters, CharacterModel, CHAR_KEYS, HAT_COLORS, MALE_SUIT_PALETTE, type CharKey, type HatStyle } from './characters';
import { Particles, softTex } from './particles';
import { driveLoop, drivePursuit } from './traffic';
import { LocalSaveProvider, type SaveData, type SaveProvider } from './save';
import { loadSettings, saveSettings, type Settings } from './settings';
import { loadingManager, setMaxAniso, setTexCap, weatherUniforms } from './materials';
import { initAssetLoaders } from './assetLoader';
import { loadFleetAssets } from './fleetAssets';
import { loadScanKit } from './scanKit';
import { buildStreetDress, type StreetDress } from './streetDress';
import { Missions } from './missions';
import { rng } from './geo';
import { PhotoMode } from './photo';
import { Interiors, type Room } from './interiors';
import { Law } from './law';
import { Voice } from './voice';
import { openVenue, junkLotMenu, ITEMS } from './shops';
import { CityProbe, PlanarReflection, RearMirror, reflUniforms, LAYER_FX, probeMaterials, createHeightFogNode } from './atmosphere';
import { BreakableProps } from './props';
import { CutsceneDirector, type CutsceneActor } from './cutscene';
import { BarkSystem } from './barks';
import { SnowWorld } from './snowWorld';
import { Hustles } from './hustles';
import { TransitSystem } from './transit';
import { WaterWorld } from './waterWorld';
import { SignalSystem } from './signals';
import { PolicePatrols } from './policePatrol';
import { HeavyVehicleSystem } from './heavyVehicles';
import { LivingWorld } from './livingWorld';
import { RainGlass } from './rainGlass';
import { buildStreetClutter, type ClutterHandle } from './streetClutter';
import { MolotovSystem } from './molotov';

export type GameState = 'boot' | 'title' | 'playing' | 'paused' | 'menu' | 'dead';

export class Game {
  canvas = document.getElementById('game') as HTMLCanvasElement;
  r = new Renderer(this.canvas);
  scene = new THREE.Scene();
  phys = new Physics();
  input = new Input(this.canvas);
  audio = new Audio();
  hud = new HUD();
  voice = new Voice(import.meta.env.BASE_URL + 'audio/');
  settings: Settings = loadSettings();
  saves: SaveProvider = new LocalSaveProvider();
  state: GameState = 'boot';
  tier: Tier = 1;
  /** Memory budget tier (phones are clamped; see render.ts). */
  get budget(): Tier { return budgetTier(this.tier); }
  crashNote = false;
  city!: CityData;
  props!: BreakableProps;
  env!: Environment;
  weather!: Weather;
  player!: Player;
  cam!: CameraRig;
  vehicles: Vehicle[] = [];
  peds: NPC[] = [];
  story: NPC[] = [];
  smoke!: Particles; fire!: Particles; dust!: Particles;
  cutscene!: CutsceneDirector;
  missions!: Missions;
  barks!: BarkSystem;
  snow!: SnowWorld;
  hustles!: Hustles;
  signals!: SignalSystem;
  transit!: TransitSystem;
  water!: WaterWorld;
  patrols!: PolicePatrols;
  heavy!: HeavyVehicleSystem;
  living!: LivingWorld;
  molotov!: MolotovSystem;
  hatOn = true;
  hitstopT = 0;
  rainGlass: RainGlass | null = null;
  clutter: ClutterHandle | null = null;
  private decalMesh: THREE.InstancedMesh | null = null;
  private decalIdx = 0;
  private decalDummy = new THREE.Object3D();
  private npcTickFrame = 0;
  car: Vehicle | null = null; // vehicle the player drives
  cash = 120;
  playtime = 0;
  outfit = 'charcoal';
  outfits = ['charcoal'];
  stats: Record<string, number> = { carsStolen: 0, carsSold: 0, fights: 0, gallons: 0 };
  // wanted
  law!: Law;
  get stars() { return this.law ? this.law.stars : 0; }
  set stars(v: number) { if (this.law) this.law.stars = v; }
  get searching() { return this.law ? this.law.searching : false; }
  get police() { return this.law ? this.law.cars : []; }
  /** Where the player is: their car if driving. */
  get focus() { return this.car ? this.car.pos : this.heavy?.driving ? this.heavy.driving.pos : this.player.pos; }
  weapon: 'fists' | 'knuckles' | 'knife' | 'bat' | 'revolver' | 'shotgun' | 'tommy' | 'chloroform' | 'molotov' = 'fists';
  ammo = 0;
  private shotCd = 0;
  private shellShots?: number;
  private smgShots?: number;
  private tonicT = 0;
  private breathT = 0;
  private wiperAudioT = 0;
  private foghornT = 14;
  private stepRight = false;
  private alleyDealers: THREE.Vector3[] = [];
  private camToggleCd = 0;
  private flashes: { m: THREE.Object3D; t: number }[] = [];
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
  private lastRoom: string | null = null;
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
  rearMirror: RearMirror | null = null;
  streetDress: StreetDress | null = null;
  /** Test hook: force the camera to a pose (position, look target). */
  dbgCam: { p: [number, number, number]; t: [number, number, number]; fov?: number } | null = null;

  async boot(progress: (p: number, msg: string) => void) {
    let texDone = 0, texTotal = 1;
    loadingManager.onProgress = (_u, l, t) => { texDone = l; texTotal = t; progress(0.25 + 0.5 * (texDone / Math.max(1, texTotal)), 'Loading textures and people…'); };
    progress(0.03, 'Initializing WebGPU & physics…');
    await Promise.all([this.phys.init(), this.r.init()]);
    await initAssetLoaders(this.r.renderer, loadingManager);
    this.scene.fogNode = createHeightFogNode();
    this.tier = this.settings.quality === 'auto' ? detectTier(this.r.renderer) : this.settings.quality;
    if (new URLSearchParams(location.search).has('q')) this.tier = Number(new URLSearchParams(location.search).get('q')) as Tier;
    // a previous session that died without a clean exit (iOS kills the tab on GPU memory pressure): drop a tier
    try {
      const alive = Number(localStorage.getItem('so-alive') || 0);
      if (alive && Date.now() - alive < 30000 && this.tier > 0) { this.tier = (this.tier - 1) as Tier; this.settings.quality = this.tier; saveSettings(this.settings); this.crashNote = true; }
    } catch { /* private mode */ }
    setMaxAniso(Math.min(this.r.getMaxAnisotropy(), IS_PHONE ? 2 : [2, 4, 8, 16][this.tier]));
    if (IS_PHONE) setTexCap(512);
    { const tc = Number(new URLSearchParams(location.search).get('texcap') || 0); if (tc >= 256) setTexCap(tc); } // low-memory / QA override
    progress(0.10, 'Loading Porto Vero fleet & landmarks…');
    const charP = loadCharacters(CHAR_KEYS);
    const carP = loadCars();
    const fleetP = loadFleetAssets();
    const scanP = loadScanKit();
    await fleetP; await scanP;
    progress(0.28, 'Building Little Calabria…');
    this.city = buildCity(this.phys, this.budget);
    this.clutter = buildStreetClutter(this.city, this.scene, this.tier);
    this.scene.add(this.city.group);
    this.props = new BreakableProps(this.scene, this.phys, this.city.propSpecs, this.city.lamps.length, this.budget, this.city.lampGlassMat);
    this.city.lampAlive = this.props.lampAlive;
    this.cam = new CameraRig(this.phys, innerWidth / innerHeight);
    this.env = new Environment(this.scene, this.r.renderer, this.city, this.budget, this.r.clusteredEnabled);
    this.r.activeLightCount = this.env.activeLights;
    this.weather = new Weather(this.scene, this.env, this.budget);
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
    this.streetDress = buildStreetDress(this.city, this.scene, this.phys, this.tier);
    this.law = new Law(this);
    this.player.onPunch = (dmg, o, d) => this.handlePunch(dmg, o, d);
    this.player.onFootstep = (run) => {
      const sn = this.interiors.current ? 0 : weatherUniforms.uSnow.value;
      const wt = this.interiors.current ? 0 : weatherUniforms.uWet.value;
      this.audio.footstep(run, this.surfaceAt(this.player.pos), sn, wt);
      if (sn > 0.15 && this.snow) {
        this.stepRight = !this.stepRight;
        this.snow.stampFootprint(this.player.pos, this.player.yaw, this.stepRight, sn);
      }
    };
    this.r.setTier(this.tier, this.scene, this.cam.camera);
    this.cam.camera.layers.enable(LAYER_FX);
    this.photo = new PhotoMode(this);
    this.setupFx();
    this.hud.buildMap(this.city.mapRects);
    this.spawnParkedCars();
    this.spawnTraffic();
    this.spawnPeds();
    this.cutscene = new CutsceneDirector(this);
    this.missions = new Missions(this);
    this.barks = new BarkSystem(this);
    this.snow = new SnowWorld(this);
    this.hustles = new Hustles(this);
    this.signals = new SignalSystem(this);
    this.transit = new TransitSystem(this);
    this.water = new WaterWorld(this);
    this.patrols = new PolicePatrols(this);
    this.heavy = new HeavyVehicleSystem(this);
    this.living = new LivingWorld(this);
    this.rainGlass = new RainGlass(this.tier);
    this.molotov = new MolotovSystem(this);
    // Instanced ground decal pool (blood splatter & combat scuff marks under heavy blows/kills)
    {
      const dg = new THREE.CircleGeometry(0.42, 12); dg.rotateX(-Math.PI / 2);
      const dm = new THREE.MeshBasicMaterial({ color: 0x5c0c0a, transparent: true, opacity: 0.68, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
      this.decalMesh = new THREE.InstancedMesh(dg, dm, 200);
      this.decalMesh.frustumCulled = false; this.decalMesh.renderOrder = 3;
      const zm = new THREE.Matrix4().makeScale(0, 0, 0);
      for (let i = 0; i < 200; i++) this.decalMesh.setMatrixAt(i, zm);
      this.decalMesh.instanceMatrix.needsUpdate = true;
      this.scene.add(this.decalMesh);
    }
    // 2 night-only shady alley dealers (17+ adult tonic encounter, zero nudity/explicit content)
    this.alleyDealers = [
      new THREE.Vector3(-46, groundHeight(-46, -65), -65),
      new THREE.Vector3(36, groundHeight(36, -60), -60),
    ];
    for (const dp of this.alleyDealers) {
      const d = new NPC(this.scene, 'Casual_Male', dp, { hat: true, tint: { Black: 0x1e2228 } });
      d.role = 'story'; d.name = 'Alley dealer'; d.mode = 'idle'; d.health = 9999;
      this.story.push(d);
    }
    this.applySettings();
    // player headlights (shared, moved to the player's car)
    if (this.tier >= 1) for (const x of [-0.66, 0.66]) { const s = new THREE.SpotLight(0xfff0d0, 0, 45, 0.5, 0.5, 1.4); s.position.set(x, -50, 0); s.target.position.set(x, -51, 0); this.scene.add(s, s.target); this.headlights.push(s); }
    window.addEventListener('resize', () => this.onResize());
    this.guardGpu();
    // spoken dialogue: every subtitle line is voiced; music and weather duck under it
    this.audio.onUnlock = (ctx, bus) => this.voice.attach(ctx, bus);
    this.audio.onRadioBreak = (call, line) => {
      if (this.state === 'playing' && this.car && !this.cutscene.active) {
        this.hud.showToast(`${call}: “${line}”`, 4.8);
      }
    };
    this.voice.onSpeaking = (on) => this.audio.setDucked(on);
    this.hud.onLine = (who, text) => this.voice.speak(who, text);
    this.hud.onQueue = (who, text) => this.voice.prefetch(who, text);
    this.hud.speaking = () => this.voice.isPlaying();
    this.hud.onClear = () => this.voice.stop();
    this.input.onPauseRequest = () => { if (this.state === 'playing') this.pause(); };
    // warm-up compile so TSL shaders are ready before the player arrives
    this.env.update(0, this.cam.camera, this.player.pos);
    this.cam.updateFoot(0.016, 0, 0, this.player.headPos, false, this.player.collider);
    try { await this.r.renderer.compileAsync(this.scene, this.cam.camera); } catch { /* compile lazily on first frame */ }
    progress(0.97, 'Warming up interiors…');
    try { await this.interiors.prewarm(this.r.renderer as any, this.cam.camera); } catch { /* compile lazily */ }
    progress(1, 'Ready');
    this.state = 'title';
    this.lastT = performance.now();
    requestAnimationFrame((t) => this.frame(t));
  }

  applySettings() {
    const s = this.settings;
    this.input.mouseSens = 0.0022 * s.mouseSens; this.input.stickSens = 2.6 * s.stickSens; this.input.touchSens = 0.006 * s.touchSens; this.input.invertY = s.invertY;
    this.cam.fovFP = s.fovFP; this.cam.fovTP = s.fovTP;
    this.audio.setVolume(s.volume); this.audio.setMusicVolume(s.music); this.audio.setLevels(s.sfx, s.amb, s.voice); this.voice.setVolume(s.voice);
    saveSettings(s);
  }
  setQuality(q: Settings['quality']) {
    this.settings.quality = q; saveSettings(this.settings);
    const t = q === 'auto' ? detectTier(this.r.renderer) : q;
    if (t !== this.tier) { this.tier = t; this.r.setTier(t, this.scene, this.cam.camera); this.setupFx(); }
  }

  onResize() { this.cam.camera.aspect = innerWidth / innerHeight; this.cam.camera.updateProjectionMatrix(); this.r.resize(); this.refl?.resize(innerWidth * this.r.pixelRatio, innerHeight * this.r.pixelRatio); }

  /** Tier-dependent extras: city reflection probe, wet-road planar reflections & live cockpit rear-view mirror (Medium+). */
  setupFx() {
    this.probe?.dispose(); this.probe = null;
    this.refl?.dispose(); this.refl = null;
    this.rearMirror?.dispose(); this.rearMirror = null;
    for (const m of probeMaterials) { m.envMap = null; m.needsUpdate = true; }
    this.env.probeOwnsEnv = false;
    if (this.tier >= 1) {
      this.probe = new CityProbe(this.r.renderer, IS_PHONE ? 64 : [0, 64, 128, 192][this.tier], IS_PHONE ? 8 : [0, 8, 4, 3][this.tier]);
      this.probe.onReady = () => {};
      this.refl = new PlanarReflection(IS_PHONE ? 0.3 : this.tier >= 3 ? 0.65 : this.tier === 2 ? 0.5 : 0.38);
      this.refl.resize(innerWidth * this.r.pixelRatio, innerHeight * this.r.pixelRatio);
      this.rearMirror = new RearMirror(IS_PHONE ? 192 : 320, IS_PHONE ? 72 : 112);
    }
  }

  /** Active animated enter / carjack / exit sequence so Renzo physically opens doors & climbs in/out. */
  carAction: {
    kind: 'enter' | 'exit';
    v: Vehicle;
    phase: 'walk' | 'open' | 'jack' | 'climb' | 'close';
    t: number;
    wasAI: boolean;
    startPos: THREE.Vector3;
    startYaw: number;
  } | null = null;
  private seatedChars: { v: Vehicle; model: CharacterModel; slot: 'driver' | 'passenger' }[] = [];

  // ---------- spawning ----------
  private carColor() { return this.R.pick(PAINTS).hex; }
  spawnVehicle(type: CarType, pos: THREE.Vector3, heading: number, color?: number, fuel?: number) {
    type = (SPECS[type] ? type : LEGACY[type] || 'regent') as CarType;
    if (type === 'taxi' && color === undefined) color = 0xd9b23a;
    if (type === 'patrol' && color === undefined) color = 0x121316;
    const v = new Vehicle(this.phys, this.scene, type, color ?? this.carColor(), pos, heading, this.tier, fuel ?? this.R.range(0.15, 0.85));
    if (type !== 'patrol' && type !== 'taxi') v.condition = this.R.range(35, 100);
    v.onDoorSlam = () => this.audio.carDoor(false);
    v.onBreakdown = (veh, what) => { if (veh !== this.car) return; const msg: Record<string, string> = { flat: 'Flat tire! She pulls to one side — Valli Motors can fix it', overheat: 'Engine overheating — steam everywhere. Let her cool down', stall: 'The engine stalled', seize: 'The engine is shot' }; this.hud.showToast(msg[what] || what, 2.5); if (what === 'stall' || what === 'overheat') this.audio.punch(false); };
    v.onImpact = (veh, dv) => { if (veh === this.car) { this.audio.crash(dv / 15); this.cam.addShake(Math.min(1, dv / 12)); this.input.rumble(Math.min(1, dv / 12), Math.min(0.8, dv / 16), Math.min(340, 80 + dv * 16)); } else if (veh.pos.distanceTo(this.cam.camera.position) < 40) this.audio.crash(dv / 25); if (veh.police && this.car && veh.pos.distanceTo(this.car.pos) < 7 && dv > 4) this.addHeat(1, 'Ramming a police car', true); };
    v.onExplode = (veh) => this.explosion(veh.pos);
    this.vehicles.push(v);
    return v;
  }
  private spawnParkedCars() {
    const n = (IS_PHONE ? [8, 12, 16, 20] : [10, 20, 30, 38])[this.budget];
    const spots = [...this.city.parkSpots];
    for (let i = 0; i < n && spots.length; i++) {
      const s = spots.splice(Math.floor(this.R.next() * spots.length), 1)[0];
      if (s.pos.distanceTo(this.city.pois.pierBase.pos) < 12 || s.pos.distanceTo(this.city.pois.bakery.pos) < 10) { i--; continue; }
      const type: CarType = pickSpawnType(this.R.next);
      const v = this.spawnVehicle(type === 'routevan' || type === 'grandeur' ? 'regent' : type, s.pos, s.heading);
      // Seed realistic occasional items in parked civilian trunks (jerry can, bat, bandages, shovel)
      if (v.hasTrunk && this.R.chance(0.45)) {
        const pick = this.R.pick(['jerrycan', 'bandage', 'bat', 'shovel', 'cigarettes']);
        v.trunkItems[pick] = 1;
        v.syncTrunk();
      }
    }
  }
  private spawnTraffic() {
    const n = IS_PHONE ? [4, 6, 8, 10][this.budget] : [6, 14, 20, 26][this.budget];
    const loops = this.city.trafficLoops;
    const pb = this.city.pois.pierBase.pos;
    let spawned = 0;
    for (let tries = 0; tries < n * 6 && spawned < n; tries++) {
      const loop = loops[tries % loops.length];
      const idx = Math.floor(this.R.next() * loop.length);
      const a = loop[idx], b = loop[(idx + 1) % loop.length];
      const t = this.R.range(0.25, 0.75);
      const p = a.clone().lerp(b, t);
      // Never spawn overlapping another vehicle or crowding Pier 9 homecoming bay
      if (p.distanceTo(pb) < 18) continue;
      if (this.vehicles.some((ev) => ev.pos.distanceToSquared(p) < 10.5 * 10.5)) continue;
      const dir = b.clone().sub(a).normalize();
      const v = this.spawnVehicle(pickSpawnType(this.R.next), p, Math.atan2(dir.x, dir.z), undefined, this.R.range(0.5, 1));
      v.condition = 100;
      v.driver = 'ai'; v.traffic = { loop, idx: (idx + 1) % loop.length };
      this.seatOccupant(v, this.R.pick(['Casual_Male', 'Worker_Male', 'Casual2_Female', 'OldClassy_Male', 'Suit_Male'] as CharKey[]), 1, 'driver', this.R.chance(0.28));
      spawned++;
    }
  }
  /** Seat a real Rocketbox character inside a vehicle (replaces the old capsule dummy!). */
  seatOccupant(v: Vehicle, key: CharKey, side: 1 | -1 = 1, slot: 'driver' | 'passenger' = 'driver', hat = true): THREE.Object3D {
    this.removeOccupant(v, slot);
    const hatStyle: HatStyle = !hat || !key.includes('Male') || v.police ? 'none' : this.R.pick(['flatcap', 'panama', 'fedora'] as Exclude<HatStyle, 'none'>[]);
    const hatColor = hatStyle !== 'none' ? this.R.pick(HAT_COLORS[hatStyle]) : undefined;
    const m = new CharacterModel(key, { hat: hatStyle !== 'none', hatStyle, hatColor, castShadow: false });
    if (key.includes('Male') && !v.police && this.R.chance(0.75)) m.setColor('Black', this.R.pick(MALE_SUIT_PALETTE), 0.06);
    m.play('Sit', 0);
    m.update(0.1);
    const cab = v.model.cabin;
    const g = m.root;
    g.name = slot;
    // Seated Rocketbox avatar top (+fedora) sits ~1.48 m above root origin (1.36 m without hat).
    // Anchor top of head/hat 12 cm below roofY so occupants look through the windshield and never clip the roof.
    const topH = hat ? 1.48 : 1.36;
    const scale = Math.min(0.88, Math.max(0.74, (cab.roofY - cab.floorY + 0.14) / topH));
    g.scale.setScalar(scale);
    g.position.set(cab.seatX * side, (cab.roofY - 0.12) - topH * scale, cab.seatZ - 0.08);
    v.model.group.add(g);
    if (slot === 'driver') v.seatDriver = g;
    else v.seatPassenger = g;
    this.seatedChars.push({ v, model: m, slot });
    return g;
  }
  removeOccupant(v: Vehicle, slot: 'driver' | 'passenger') {
    const existing = v.model.group.getObjectByName(slot);
    if (existing) v.model.group.remove(existing);
    if (slot === 'driver') v.seatDriver = null;
    else v.seatPassenger = null;
    this.seatedChars = this.seatedChars.filter((s) => !(s.v === v && s.slot === slot));
  }
  addDriverDummy(v: Vehicle) {
    return this.seatOccupant(v, v.police ? 'Cop' : 'Casual_Male', 1, 'driver', !v.police);
  }
  private spawnPeds() {
    const n = IS_PHONE ? [14, 18, 24, 28][this.budget] : [20, 52, 76, 94][this.budget];
    const loops: THREE.Vector3[][] = [
      ...this.city.sidewalkLoops,
      // Additional City Park, Harbor Promenade & Civic Plaza loops so Porto Vero feels vibrantly alive!
      [new THREE.Vector3(-190, 0.15, -155), new THREE.Vector3(-130, 0.15, -155), new THREE.Vector3(-130, 0.15, -125), new THREE.Vector3(-190, 0.15, -125)],
      [new THREE.Vector3(-90, 0, 113.5), new THREE.Vector3(140, 0, 113.5), new THREE.Vector3(140, 0, 121), new THREE.Vector3(-90, 0, 121)],
      [new THREE.Vector3(-25, 0.15, -186), new THREE.Vector3(15, 0.15, -186), new THREE.Vector3(15, 0.15, -195), new THREE.Vector3(-25, 0.15, -195)],
      [new THREE.Vector3(-18, 0.15, 11), new THREE.Vector3(8, 0.15, 11), new THREE.Vector3(8, 0.15, 27), new THREE.Vector3(-18, 0.15, 27)],
    ];
    // Weighted toward authentic casual/worker/female citizens so the city isn't a sea of dark business suits
    const keys: CharKey[] = ['Casual_Male', 'Worker_Male', 'Casual2_Female', 'OldClassy_Male', 'Suit_Female', 'Worker_Male', 'Casual_Male', 'OldClassy_Female', 'Suit_Male'];
    const pickHat = (k: CharKey): { hatStyle: HatStyle; hatColor?: number } => {
      if (!k.includes('Male')) return { hatStyle: 'none' };
      const r = this.R.next();
      if (r < 0.70) return { hatStyle: 'none' };
      const st: Exclude<HatStyle, 'none'> = r < 0.83 ? 'flatcap' : r < 0.91 ? 'panama' : 'fedora';
      return { hatStyle: st, hatColor: this.R.pick(HAT_COLORS[st]) };
    };
    for (let i = 0; i < n; i++) {
      const loop = loops[i % loops.length];
      const idx = Math.floor(this.R.next() * loop.length);
      const a = loop[idx], b = loop[(idx + 1) % loop.length];
      const p = a.clone().lerp(b, this.R.next());
      const k = keys[i % keys.length];
      const hs = pickHat(k);
      const tint = k.includes('Male') && this.R.chance(0.75) ? { Black: this.R.pick(MALE_SUIT_PALETTE) } : undefined;
      const npc = new NPC(this.scene, k, p, { hat: hs.hatStyle !== 'none', hatStyle: hs.hatStyle, hatColor: hs.hatColor, shadow: this.tier >= 2, tint, emissiveLift: k === 'Suit_Male' ? 0.08 : 0.04 });
      npc.walkSpeed = this.R.range(1.05, 1.58);
      npc.setPath(loop, (idx + 1) % loop.length, 1);
      if (this.R.chance(0.5)) { npc.pathDir = -1; npc.pathIdx = idx; }
      this.peds.push(npc);
    }
  }

  playerActor(): CutsceneActor {
    return {
      model: this.player.model,
      setPose: (pos, yaw) => {
        this.player.pos.copy(pos);
        this.player.yaw = yaw;
        this.player.model.root.position.copy(pos);
        this.player.model.root.rotation.y = yaw;
      },
      getPos: () => this.player.pos.clone(),
    };
  }

  // ---------- game flow ----------
  newGame() {
    this.cutscene?.skip();
    this.cash = 120; this.outfit = 'charcoal'; this.outfits = ['charcoal']; this.playtime = 0; this.stars = 0; this.inv = {};
    this.player.health = 100; this.player.dead = false; this.player.applyOutfit('charcoal');
    this.env.timeOfDay = 17.75; // golden dusk light rain: glowing lamps, troopship portholes & wet street reflections
    this.weather.set('lightRain', true);
    this.missions.reset();
    this.player.teleport(this.city.pois.pier.pos.clone(), Math.PI);
    this.cam.yaw = 0; this.cam.pitch = -0.1;
    this.startPlaying();
    this.missions.start('offTheBoat');
  }

  loadSave(d: SaveData) {
    this.cutscene?.skip();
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

  /** GPU safety net: a lost WebGL context (iOS under memory pressure) drops a quality tier and restarts
   * from an autosave instead of leaving a dead canvas; a session that vanished without a clean exit
   * (the tab was killed) is detected on the next load in boot(). */
  private guardGpu() {
    const cv = this.r.renderer.domElement;
    let lost = false;
    const restart = () => { location.reload(); };
    cv.addEventListener('webglcontextlost', (e) => {
      e.preventDefault(); if (lost) return; lost = true;
      const was = this.state; this.state = 'paused'; this.input.enabled = false;
      const lower = Math.max(0, this.tier - 1) as Tier;
      this.settings.quality = lower; saveSettings(this.settings);
      try { localStorage.removeItem('so-alive'); localStorage.setItem('so-gpu-note', String(lower)); } catch { /* */ }
      const o = document.createElement('div');
      o.style.cssText = 'position:fixed;inset:0;z-index:99;background:#111;color:#f3ede2;display:flex;align-items:center;justify-content:center;text-align:center;font:16px Georgia,serif;padding:24px';
      o.textContent = 'The graphics ran out of memory. Restarting at a lower quality — your progress is saved.';
      document.body.appendChild(o);
      const go = () => setTimeout(restart, 600);
      if (was === 'playing' && !this.player.dead) this.saveGame('auto').then(go, go); else go();
    });
    cv.addEventListener('webglcontextrestored', () => { if (lost) restart(); });
    const beat = () => { try { if (this.state === 'playing' || this.state === 'dead') localStorage.setItem('so-alive', String(Date.now())); } catch { /* */ } };
    setInterval(beat, 4000);
    const clean = () => { try { localStorage.removeItem('so-alive'); } catch { /* */ } };
    // save when the tab is hidden or closed (phones kill background tabs), but never mid-chase or dead
    const saveOnHide = () => { if ((this.state === 'playing' || this.state === 'paused') && this.stars === 0 && !this.player.dead) this.saveGame('auto').catch(() => { /* */ }); };
    addEventListener('pagehide', () => { saveOnHide(); clean(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { saveOnHide(); clean(); } else beat(); });
  }

  startPlaying() {
    this.state = 'playing';
    try {
      const n = localStorage.getItem('so-gpu-note');
      if (n !== null || this.crashNote) { localStorage.removeItem('so-gpu-note'); this.hud.showToast(`Graphics lowered to ${['Low', 'Medium', 'High', 'Ultra'][this.tier]} to keep the game stable on this device`, 4); this.crashNote = false; }
    } catch { /* */ }
    this.hud.show(true);
    this.input.enabled = true;
    document.getElementById('touch')!.classList.toggle('hidden', this.input.device !== 'touch');
    this.input.lock();
    this.audio.unlock(); this.voice.unlock();
  }
  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused'; this.input.enabled = false; this.input.unlock();
    this.audio.horn(false);
    this.onPauseMenu();
  }
  resume() { this.state = 'playing'; this.input.clearPressed(); this.input.enabled = true; this.input.lock(); }

  // ---------- frame ----------
  /** ?capture=1: deterministic capture mode. Frames advance only when the capture script asks
   * (fixed timestep), never with the wall clock; see capture.ts. */
  readonly capture = new URLSearchParams(location.search).has('capture');
  /** Set by the capture script: the wall-clock loop stops and frames are stepped explicitly. */
  capHold = false;
  /** Capture mode: the player's car drives itself along a traffic loop. */
  autopilot: { loop: number; idx: number; push: number } | null = null;
  private frame(t: number) {
    requestAnimationFrame((tt) => this.frame(tt));
    let dt = (t - this.lastT) / 1000; this.lastT = t;
    if (dt > 0.1) dt = 0.1;
    if (this.capture && this.capHold) return;
    this.step(dt);
  }
  /** One simulation + render step. */
  step(dt: number, render = true) {
    this.input.update(dt);
    let simDt = dt;
    if (this.hitstopT > 0) {
      this.hitstopT = Math.max(0, this.hitstopT - dt);
      simDt = dt * 0.14;
    }
    if (this.city?.expanded?.lighthouseBeam) {
      const bm = this.city.expanded.lighthouseBeam;
      bm.visible = this.env.night > 0.22 || this.env.dusk > 0.45;
      bm.rotation.y += dt * 0.42;
    }
    if (this.state === 'playing' || this.state === 'dead') this.tick(simDt);
    else if (this.state === 'title') { this.titleTick(simDt); }
    weatherUniforms.uTime.value += simDt;
    const focus = this.car ? this.car.pos : this.player ? this.player.pos : new THREE.Vector3();
    if (this.photo?.on) this.photo.update(dt);
    if (this.env) {
      this.env.update(this.state === 'playing' ? dt : 0, this.cam.camera, focus);
      this.weather.update(dt, this.cam.camera, innerHeight * this.r.pixelRatio);
    }
    if (this.smoke) { const wind = this.weather.windDir.clone().multiplyScalar(this.weather.cur.wind * 3); this.smoke.update(dt, innerHeight, 0.2, wind); this.fire.update(dt, innerHeight, 0.5); this.dust.update(dt, innerHeight, -0.3); }
    if (this.probe) this.probe.update(dt, this.r.renderer, this.scene, focus.clone().add(new THREE.Vector3(0, 2.5, 0)));
    if (this.dbgCam) { this.cam.camera.position.set(...this.dbgCam.p); this.cam.camera.lookAt(...this.dbgCam.t); if (this.dbgCam.fov) { this.cam.camera.fov = this.dbgCam.fov; this.cam.camera.updateProjectionMatrix(); } this.cam.camera.updateMatrixWorld(); }
    if (this.env) {
      // Only show volumetric headlight light-cones at true dusk/night/dense fog (zero bright ovals in sunlit daytime!)
      const darkCones = THREE.MathUtils.smoothstep(
        this.env.night + this.env.dusk * 0.42 + (this.weather.cur.fog > 0.01 ? 0.5 : 0),
        0.38,
        0.95,
      );
      setHeadlightBeamOpacity(darkCones * 0.075);

      // Re-project sun screen UV after final camera update (including dbgCam / FP / chase camera)
      const camFwd3 = new THREE.Vector3(0, 0, -1).applyQuaternion(this.cam.camera.quaternion);
      const sunDot = camFwd3.dot(this.env.sunDir);
      const day = 1 - this.env.night;
      if (sunDot > 0.14 && day > 0.12 && this.env.indoor < 0.8) {
        const sw = this.cam.camera.position.clone().addScaledVector(this.env.sunDir, 1000).project(this.cam.camera);
        const facing = THREE.MathUtils.smoothstep(sunDot, 0.16, 0.78);
        const lowSunBoost = 0.45 + 0.55 * THREE.MathUtils.smoothstep(0.55 - this.env.sunDir.y, 0.0, 0.45);
        const amt = facing * day * (1 - this.env.effOvercast * 0.68) * (1 - this.env.indoor) * 0.30 * lowSunBoost;
        this.r.setSunShafts(sw.x * 0.5 + 0.5, 0.5 - sw.y * 0.5, amt, this.env.sunShaftColor);
      } else {
        this.r.setSunShafts(0.5, 0.25, 0, this.env.sunShaftColor);
      }
    }
    if (!render) { this.debugFrame++; return; }
    if (this.rearMirror && this.car && this.cam.carView === 'fp') {
      this.rearMirror.render(this.r.renderer, this.scene, this.car.pos, this.car.quat, this.car.model.group, this.debugFrame < 3);
      if (this.car.model.cockpit.mirrorMat.map !== this.rearMirror.rt.texture) {
        this.car.model.cockpit.mirrorMat.map = this.rearMirror.rt.texture;
        this.car.model.cockpit.mirrorMat.needsUpdate = true;
      }
    }
    this.clutter?.setWet(weatherUniforms.uWet.value);
    if (this.refl && weatherUniforms.uWet.value > 0.04) { this.refl.render(this.r.renderer, this.scene, this.cam.camera, 0.0); reflUniforms.uReflOn.value = 1; } else reflUniforms.uReflOn.value = 0;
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
    while (this.sim.acc >= 1 / 60 && n < 4) { for (const v of this.vehicles) v.snapshot(); this.phys.step(); this.sim.acc -= 1 / 60; n++; }
    if (n === 4) this.sim.acc = 0;
    if (!this.capture) { const alpha = Math.min(1, this.sim.acc * 60); for (const v of this.vehicles) v.interpolate(alpha); }
  }

  private tick(dt: number) {
    const inp = this.input;
    this.playtime += dt;
    if (this.state === 'dead') { this.deadT -= dt; if (this.deadT <= 0) this.respawn(); }
    // global buttons
    if (inp.was('pause')) { this.pause(); return; }
    if (this.cutscene.active) {
      const grip = this.weather.grip;
      const cold = this.weather.cover > 0.2 || this.weather.cur.snow > 0.05;
      for (const v of this.vehicles) {
        if (v.driver === 'ai' && !v.police && v.pos.distanceToSquared(this.focus) < 220 * 220) driveLoop(v, this.phys, dt, []);
        else { v.controls.throttle = 0; v.controls.brake = 0.6; v.controls.steer = 0; }
        const darkCut = this.env.night > 0.32 || this.env.dusk > 0.55 || (this.env.overcast > 0.85 && this.weather.cur.fog > 0.01);
        v.headlights = darkCut && (v.mission || v.driver !== 'none');
        v.update(dt, grip, this.settings.fuelRelaxed);
        if (v.pos.distanceToSquared(this.focus) < 120 * 120) {
          v.emitEffects(dt, (p, vel, black) => this.smoke.emit(p, vel, 2.5, 0.6, 1.4, black ? 0x161616 : 0xb8b8b8, black ? 0.8 : 0.5), (p, vel) => this.fire.emit(p, vel, 0.7, 0.7, 0.4, 0xff7a20, 0.9), cold, (p, vel) => this.smoke.emit(p, vel, 1.1, 0.12, 0.7, 0xe8ecef, 0.28));
        }
      }
      this.props.update(dt, this.vehicles, { fire: this.fire, smoke: this.smoke, dust: this.dust }, this.audio, () => {}, null);
      for (const p of this.peds) {
        if (p.pos.distanceToSquared(this.focus) < 140 * 140) p.update(dt, new THREE.Vector3(9999, 0, 9999), this.city.buildingRects, false);
      }
      this.stepPhysics(dt);
      this.cutscene.update(dt);
      this.interiors.update(dt, this.focus, this.cam.camera.position, [], this.env.night);
      this.env.indoor = this.interiors.indoor; this.weather.indoor = this.interiors.indoor; this.audio.setIndoor(this.interiors.indoor);
      this.audio.setWeather(this.weather.cur.rain, this.weather.cur.wind, 0, Math.max(this.weather.cur.snow, 0));
      const fp = this.focus;
      this.audio.ambience(this.env.night, Math.min(1, Math.max(0, (fp.z - 80) / 35)), this.interiors.current ? this.interiors.current.spec.kind : null, false);
      return;
    }
    if (inp.was('map')) { this.openMap(); return; }
    if (inp.was('jobs')) { this.hustles?.openMenu(); return; }
    if (inp.was('lights') && this.car) {
      this.car.headlights = !this.car.headlights;
      this.hud.showToast(this.car.headlights ? 'Headlights on' : 'Headlights off', 1.2);
    }
    if (this.camToggleCd > 0) this.camToggleCd -= dt;
    if (inp.was('camera') && this.camToggleCd <= 0) {
      this.camToggleCd = 0.26;
      this.cam.toggle(!!this.car);
      const fp = this.cam.view(!!this.car) === 'fp';
      this.hud.showToast(this.car ? (fp ? 'First-person cockpit' : 'Third-person chase') : (fp ? 'First person' : 'Third person'), 1.8);
    }
    const inCar = !!this.car;
    const inSpecialMode = !!(this.transit?.ridingTram || this.transit?.drivingBus || this.water?.piloting || this.water?.swimming || this.heavy?.driving);
    // ---- player / vehicle control ----
    if (inp.was('horn') && this.car) this.barks?.onTraffic();
    if (this.carAction) {
      this.tickCarAction(dt);
    } else if (this.car) {
      const v = this.car;
      if (this.autopilot) { v.traffic = v.traffic || { loop: this.city.trafficLoops[this.autopilot.loop % this.city.trafficLoops.length], idx: this.autopilot.idx }; driveLoop(v, this.phys, dt, [], this.autopilot.push, true, this.signals); }
      else {
      v.controls.throttle = inp.throttle; v.controls.brake = inp.brake;
      v.controls.steer = -inp.moveX; v.controls.handbrake = inp.held.handbrake ? 1 : 0;
      }
      if (inp.device === 'gamepad' || inp.device === 'touch') { /* analog already */ }
      const horn = inp.held.horn;
      if (horn !== this.hornOn) { this.hornOn = horn; this.audio.horn(horn, v.police); if (horn) { this.peds.forEach((p) => { if (p.pos.distanceTo(v.pos) < 12) p.flee(v.pos, 3); }); this.barks?.onTraffic(); } }
      if (inp.was('radio')) {
        const res = this.audio.cycleRadio();
        this.settings.radio = res.on;
        this.hud.showToast(res.label, 1.8);
      }
      if (inp.was('enter') && Math.abs(v.speed) < 12) this.startExitCar();
      this.player.pos.copy(v.pos);
    } else if (!this.player.dead && !inSpecialMode) {
      if (inp.was('weapon')) {
        this.cycleWeapon(inp.wheelDelta < 0 ? -1 : 1);
        inp.wheelDelta = 0;
      }
      if (inp.was('slot1')) this.selectWeapon('fists');
      if (inp.was('slot2')) this.selectWeapon('knuckles');
      if (inp.was('slot3')) this.selectWeapon('knife');
      if (inp.was('slot4')) this.selectWeapon('bat');
      if (inp.was('slot5')) this.selectWeapon('revolver');
      if (inp.was('slot6')) this.selectWeapon('shotgun');
      if (inp.was('slot7')) this.selectWeapon('tommy');
      if (inp.was('slot8')) this.selectWeapon('chloroform');
      if (inp.was('slot9')) this.selectWeapon('molotov');
      this.player.model.setWeapon(this.weapon);
      const isGun = this.weapon === 'revolver' || this.weapon === 'shotgun' || this.weapon === 'tommy';
      if (isGun && (inp.held.aim || this.player.coverPeeking)) {
        const fireTrigger = this.weapon === 'tommy' ? inp.held.attack : inp.was('attack');
        if (fireTrigger) { inp.consume('attack'); this.shoot(); }
      } else if (this.weapon === 'molotov' && inp.was('attack') && this.shotCd <= 0) {
        if ((this.inv.molotov || 0) > 0) {
          this.inv.molotov--;
          this.shotCd = 0.65;
          const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.cam.camera.quaternion);
          const origin = this.player.headPos.clone().addScaledVector(dir, 0.7);
          this.molotov?.throwFrom(origin, dir);
          this.player.model.play('Punch', 0.05, 1.5);
          if ((this.inv.molotov || 0) <= 0) { this.weapon = 'fists'; this.player.model.setWeapon('fists'); }
        } else {
          this.hud.showToast('Out of Molotov cocktails — visit Nino behind Club Corallo', 2.0);
          this.weapon = 'fists';
        }
      }
      const faceCam = this.cam.footView === 'fp' || inp.held.aim;
      this.player.update(dt, inp, this.cam.yaw, faceCam, this.cam.pitch);
      if (inp.was('enter')) {
        if (!this.heavy?.tryBoardNearest(this.player.pos) && !this.transit?.tryBoardNearest(this.player.pos) && !this.water?.tryBoardNearest(this.player.pos)) {
          this.tryEnterCar();
        }
      }
    } else if (!this.player.dead && this.water?.swimming) {
      if (inp.was('enter')) this.water.tryBoardNearest(this.player.pos);
    } else if (!this.player.dead && this.transit?.ridingTram) {
      if (inp.was('enter')) this.transit.exitTram();
    } else if (!this.player.dead && !this.heavy?.driving) this.player.update(dt, inp, this.cam.yaw, false);
    if (this.tonicT > 0) { this.tonicT -= dt; this.player.stamina = Math.min(100, this.player.stamina + 25 * dt); }
    // ---- vehicles ----
    const grip = this.weather.grip;
    const obstacles = this.peds.filter((p) => p.mode !== 'down').map((p) => p.pos);
    if (!this.car) obstacles.push(this.player.pos);
    const cold = this.weather.cover > 0.2 || this.weather.cur.snow > 0.05;
    const precip = Math.max(this.weather.cur.rain, this.weather.cur.snow);
    for (const v of this.vehicles) {
      const near = v.pos.distanceToSquared(this.player.pos) < 220 * 220;
      const beingJacked = this.carAction?.v === v;
      if (beingJacked) { v.controls.throttle = 0; v.controls.brake = 1; }
      else if (v.driver === 'ai' && !v.police && v.traffic) { if (near) driveLoop(v, this.phys, dt, obstacles, 1, false, this.signals); else { v.controls.throttle = 0; v.controls.brake = 1; } }
      if (v !== this.car && v.driver !== 'ai' && !v.police) { v.controls.throttle = 0; v.controls.brake = 0; v.controls.steer = 0; }
      const dark = this.env.night > 0.32 || this.env.dusk > 0.55 || (this.env.overcast > 0.85 && this.weather.cur.fog > 0.01);
      v.headlights = v === this.car ? v.headlights : (dark ? v.driver !== 'none' : false);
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
    // Update seated Rocketbox characters (subtle breathing & real audio-synced talking jaw)
    const vAmp = this.voice.amplitude();
    for (const sc of this.seatedChars) {
      if (sc.v.pos.distanceToSquared(this.focus) < 60 * 60) {
        sc.model.talking = sc.slot === 'passenger' && sc.v === this.car && this.hud.talking;
        sc.model.talkAmp = vAmp;
        sc.model.update(dt);
      }
    }
    // breakable street props (poles, hydrants, trash cans, meters, crates, benches, signs)
    this.props.update(dt, this.vehicles, { fire: this.fire, smoke: this.smoke, dust: this.dust }, this.audio, (s) => this.cam.addShake(s), this.car);
    // dynamic traffic lights, streetcars/buses, heavy machinery, swimming/boats, ambient police patrols, living world & Molotov fires
    this.signals?.update(dt);
    this.transit?.update(dt);
    this.heavy?.update(dt);
    this.water?.update(dt);
    this.patrols?.update(dt);
    this.living?.update(dt);
    this.molotov?.update(dt);
    // police
    this.law.update(dt);
    // dynamic snow world (footprints, tire tracks, AI snowplows, snowbanks)
    this.snow?.update(dt);
    // living reactive pedestrian barks & night alley dealers visibility
    this.barks?.update(dt);
    this.hustles?.update(dt);
    // ---- NPCs (distance-throttled skeleton updates keep FPS locked smooth!) ----
    this.npcTickFrame++;
    const pp = this.focus;
    const isNight = this.env.night > 0.35;
    for (let i = 0; i < this.peds.length; i++) {
      const p = this.peds[i];
      const d2 = p.pos.distanceToSquared(pp);
      const vis = d2 < 145 * 145;
      p.model.root.visible = vis;
      if (vis || p.mode === 'flee') {
        if (d2 < 46 * 46 || p.mode === 'flee' || p.mode === 'fight' || (i + this.npcTickFrame) % 3 === 0) {
          const stepDt = d2 < 46 * 46 || p.mode === 'flee' || p.mode === 'fight' ? dt : dt * 3;
          p.update(stepDt, pp, this.city.buildingRects, this.player.blocking, this.signals);
          p.model.setWinterCoat(cold);
        }
        if (!this.car && d2 < 0.72 * 0.72 && Math.hypot(this.player.vel.x, this.player.vel.z) > 2.8) this.barks?.onBump(p);
      }
    }
    for (const s of this.story) {
      if (s.name === 'Alley dealer') s.model.root.visible = isNight;
      if (s.model.root.visible) s.update(dt, pp, this.city.buildingRects, this.player.blocking, this.signals);
    }
    // Cold-weather / crisp-night breath vapor puffs for Renzo & nearby pedestrians
    if ((cold || this.env.night > 0.65) && this.interiors.indoor < 0.3) {
      this.breathT -= dt;
      if (this.breathT <= 0) {
        this.breathT = cold ? 2.2 : 3.4;
        const emitBreath = (pos: THREE.Vector3, yaw: number) => {
          const mp = pos.clone().add(new THREE.Vector3(Math.sin(yaw) * 0.16, 1.54, Math.cos(yaw) * 0.16));
          const mv = new THREE.Vector3(Math.sin(yaw) * 0.35, 0.25, Math.cos(yaw) * 0.35);
          this.smoke.emit(mp, mv, 0.9, 0.08, 0.26, 0xf0f4f8, cold ? 0.22 : 0.13);
        };
        if (!this.car && !this.player.dead) emitBreath(this.player.pos, this.player.yaw);
        for (const p of this.peds) {
          if (p.mode !== 'down' && p.pos.distanceToSquared(pp) < 16 * 16 && Math.random() < 0.45) emitBreath(p.pos, p.yaw);
        }
      }
    }
    // Subtle windshield wiper rubber sweep in rain/snow when driving inside a car
    if (this.car && precip > 0.15) {
      this.wiperAudioT -= dt;
      if (this.wiperAudioT <= 0) {
        this.wiperAudioT = Math.max(0.55, 1.35 - precip * 0.62);
        this.audio.wiperTick();
      }
    }
    // Phase 11: tire-on-surface roll audio + tire dust (dirt/gravel/grass) and wet-road spray particles
    if (this.car) {
      const v = this.car, sp = Math.abs(v.speed);
      const surf = this.surfaceAt(v.pos);
      const wetR = this.interiors.current ? 0 : weatherUniforms.uWet.value;
      this.audio.tireRoll(dt, v.speed, surf, wetR, this.cam.blend < 0.45);
      if (sp > 5) {
        const back = v.forward.clone().multiplyScalar(-(v.spec.length * 0.36));
        const right = new THREE.Vector3(v.forward.z, 0, -v.forward.x).multiplyScalar(v.spec.width * 0.42);
        const k = Math.min(1, sp / 25);
        const dusty = surf === 'dirt' || surf === 'gravel' || surf === 'grass';
        for (const s of [-1, 1]) {
          const wp = v.pos.clone().add(back).addScaledVector(right, s); wp.y = groundHeight(wp.x, wp.z) + 0.12;
          if (dusty && Math.random() < dt * 22 * k * (this.tier >= 2 ? 1 : 0.5)) this.dust.emit(wp, new THREE.Vector3((Math.random() - 0.5) * 1.6, 0.4 + Math.random() * 1.1, (Math.random() - 0.5) * 1.6).addScaledVector(v.forward, -sp * 0.12), 1.3 + k, 0.35, 1.8, surf === 'grass' ? 0x7a6a48 : surf === 'gravel' ? 0xa89a82 : 0x9b7a52, 0.5);
          else if (!dusty && wetR > 0.35 && Math.random() < dt * 26 * k * wetR * (this.tier >= 2 ? 1 : 0.5)) this.smoke.emit(wp, new THREE.Vector3((Math.random() - 0.5) * 1.2, 0.5 + Math.random() * 0.9, (Math.random() - 0.5) * 1.2).addScaledVector(v.forward, -sp * 0.18), 0.55 + k * 0.4, 0.22, 1.4, 0xdfe6ea, 0.32);
        }
      }
    } else this.audio.tireRoll(dt, 0, 'asphalt', 0, false);
    // Occasional distant coastal freighter foghorn along Porto Vero harbor
    if (this.focus.z > 82 && this.interiors.indoor < 0.5) {
      this.foghornT -= dt;
      if (this.foghornT <= 0) {
        this.foghornT = 28 + Math.random() * 24;
        this.audio.foghorn(this.weather.cur.fog > 0.008 ? 0.24 : 0.14);
      }
    }
    // physics
    this.stepPhysics(dt);
    // ---- camera ----
    if (this.car) {
      const v = this.car;
      this.cam.updateCar(dt, inp.lookX, inp.lookY, v.pos, v.quat, v.speed, v.eyeLocal(), inp.held.lookBack, v.body);
      v.updateCockpit(dt, this.cam.blend < 0.45, this.audio.radioPlaying, precip);
      { const sb = THREE.MathUtils.clamp((Math.abs(v.speed) - 21) / 17, 0, 1); this.r.speedBlur = sb; if (sb > 0.3) this.cam.addShake(dt * 0.12 * sb); }
      this.rainGlass?.update(dt, this.cam.blend < 0.45 && this.interiors.indoor < 0.5 && !this.capture, this.weather.cur.rain + this.weather.cur.snow * 0.3, v.speed, v.wiperSweep);
    } else { this.r.speedBlur = 0; this.rainGlass?.update(dt, false, 0, 0, -1.16); }
    if (!this.car && !this.transit?.ridingTram && !this.transit?.drivingBus && !this.water?.piloting && !this.heavy?.driving) {
      const spd = Math.hypot(this.player.vel.x, this.player.vel.z);
      this.cam.updateFoot(dt, inp.lookX, inp.lookY, this.player.headPos, inp.held.aim, this.player.collider, spd);
    }
    // first-person body: hide head and hat
    const fpFoot = !inCar && this.cam.blend < 0.5;
    if (this.player.model.head) this.player.model.head.scale.setScalar(fpFoot ? 0.001 : 1);
    this.hud.setCrosshair((this.cam.view(!!this.car) === 'fp' || (this.weapon === 'revolver' && inp.held.aim)) && !this.car);
    // headlights on the player's car (positioned cleanly ahead of front bumper so hood chrome never catches bright orbs!)
    if (this.headlights.length) {
      const on = !!this.car && this.car.headlights && this.car.engine > 0;
      const M = this.car ? this.car.model.group.matrixWorld : null;
      const darkBoost = 0.22 + 0.78 * THREE.MathUtils.smoothstep(this.env.night + this.env.dusk * 0.65, 0.15, 0.85);
      this.headlights.forEach((h, i) => {
        const x = i ? 0.66 : -0.66;
        // follow the car without re-parenting (the light count must never change; see boot)
        if (M) { h.position.set(x, 0.72, 3.05).applyMatrix4(M); h.target.position.set(x * 1.4, 0, 24).applyMatrix4(M); h.target.updateMatrixWorld(); }
        h.intensity = on ? 65 * darkBoost : 0;
      });
    }
    // ---- interiors (doors, lights, keepers) ----
    this.interiors.update(dt, this.car ? this.car.pos : this.player.pos, this.cam.camera.position, this.peds.filter((p) => p.pos.distanceToSquared(this.player.pos) < 400).map((p) => p.pos), this.env.night);
    this.env.indoor = this.interiors.indoor; this.weather.indoor = this.interiors.indoor; this.audio.setIndoor(this.interiors.indoor);
    this.tickWorkout(dt);
    this.streetDress?.update(dt, this.car ? this.car.pos : this.player.pos);
    // ---- interactions, missions, HUD ----
    this.updateContext(dt);
    this.missions.update(dt);
    this.audio.setWeather(this.weather.cur.rain, this.weather.cur.wind, inCar ? 0.5 : 0, Math.max(this.weather.cur.snow, 0));
    {
      const fp = this.car ? this.car.pos : this.player.pos;
      const room = this.interiors.current ? this.interiors.current.spec.kind : null;
      if (room !== this.lastRoom) {
        const shopKinds = ['bakery', 'clothing', 'general', 'gunshop', 'barber', 'dealer', 'gasShop', 'tailor', 'diner'];
        if (room && shopKinds.includes(room)) this.audio.fx(Math.random() < 0.5 ? 'shops/shop_bell' : 'shops/shop_bell_2', 0.5);
        else if (room || this.lastRoom) this.audio.fx(Math.random() < 0.5 ? 'shops/door_creak' : 'shops/door_creak_heavy', 0.35);
        this.lastRoom = room;
      }
      this.audio.ambience(this.env.night, Math.min(1, Math.max(0, (fp.z - 80) / 35)), room, inCar);
      if (this.car) {
        const lv = this.car.body.linvel(); const f = this.car.forward;
        const lat = Math.abs(lv.x * f.z - lv.z * f.x); // sideways speed, m/s
        const slide = Math.max(lat - 2.5, 0) / 6 + (this.car.controls.handbrake && Math.abs(this.car.speed) > 6 ? 0.5 : 0);
        this.audio.tires(slide, this.weather.cover);
      } else this.audio.tires(0);
    }
    this.updateHUD(dt);
    this.r.hurt = this.player.health < 30 ? (1 - this.player.health / 30) * 0.6 : 0;
    // death
    if (this.player.dead && this.state === 'playing') this.onDeath();
    // autosave
    this.autosaveT -= dt;
    if (this.autosaveT <= 0) { this.autosaveT = 60; if (this.stars === 0 && !this.player.dead) this.saveGame('auto'); }
    this.shotCd = Math.max(0, this.shotCd - dt);
    for (const f of [...this.flashes]) { f.t -= dt; if (f.t <= 0) { this.scene.remove(f.m); this.flashes.splice(this.flashes.indexOf(f), 1); } }
  }

  // ---------- vehicles: physical door-opening enter / carjack / exit ----------
  private tryEnterCar() {
    if (this.carAction) return;
    let best: Vehicle | null = null, bd = 3.6;
    for (const v of this.vehicles) {
      if (v.exploded) continue;
      if (Math.abs(v.speed) > 9) continue; // too fast to grab the door handle
      const d = Math.min(v.doorPos(1).distanceTo(this.player.pos), v.doorPos(-1).distanceTo(this.player.pos), v.pos.distanceTo(this.player.pos) - 1.0);
      if (d < bd) { bd = d; best = v; }
    }
    if (!best) return;
    this.startEnterCar(best);
  }
  private startEnterCar(v: Vehicle) {
    this.carAction = {
      kind: 'enter',
      v,
      phase: 'walk',
      t: 0,
      wasAI: v.driver === 'ai',
      startPos: this.player.pos.clone(),
      startYaw: this.player.yaw,
    };
    this.player.collider.setEnabled(false);
  }
  private startExitCar() {
    const v = this.car;
    if (!v || this.carAction) return;
    if (Math.abs(v.speed) > 5) {
      // Bail out of a moving car!
      v.setDoor(1, true);
      this.audio.carDoor(true);
      this.exitCar(false);
      this.cam.addShake(0.4);
      setTimeout(() => { if (v.driver === 'none') { v.setDoor(1, false); this.audio.carDoor(false); } }, 800);
      return;
    }
    v.setDoor(1, true);
    this.audio.carDoor(true);
    this.carAction = {
      kind: 'exit',
      v,
      phase: 'open',
      t: 0,
      wasAI: false,
      startPos: v.seatWorld(1),
      startYaw: new THREE.Euler().setFromQuaternion(v.quat, 'YXZ').y,
    };
  }
  private tickCarAction(dt: number) {
    const a = this.carAction!;
    const v = a.v;
    const p = this.player;
    a.t += dt;
    const carYaw = new THREE.Euler().setFromQuaternion(v.quat, 'YXZ').y;
    const doorPt = v.doorPos(1);
    doorPt.y = groundHeight(doorPt.x, doorPt.z);

    if (a.kind === 'enter') {
      if (v.exploded) { p.collider.setEnabled(true); this.carAction = null; return; }
      const faceDoorYaw = carYaw - Math.PI / 2;
      if (a.phase === 'walk') {
        const dist = p.pos.distanceTo(doorPt);
        if (dist > 0.35 && a.t < 0.75) {
          const step = doorPt.clone().sub(p.pos).setY(0);
          const dir = step.normalize();
          const move = Math.min(dist, 4.4 * dt);
          p.pos.addScaledVector(dir, move);
          p.pos.y = groundHeight(p.pos.x, p.pos.z);
          p.yaw = lerpAngle(p.yaw, Math.atan2(dir.x, dir.z), Math.min(1, dt * 14));
          p.model.play(dist > 1.3 ? 'Run' : 'Walk', 0.12);
          p.model.root.position.copy(p.pos); p.model.root.rotation.y = p.yaw; p.model.update(dt);
          return;
        }
        p.pos.copy(doorPt);
        p.yaw = faceDoorYaw;
        a.phase = 'open'; a.t = 0;
        v.setDoor(1, true);
        this.audio.carDoor(true);
      } else if (a.phase === 'open') {
        p.pos.copy(doorPt);
        p.yaw = lerpAngle(p.yaw, faceDoorYaw, Math.min(1, dt * 16));
        p.model.play('Idle', 0.12);
        p.model.root.position.copy(p.pos); p.model.root.rotation.y = p.yaw; p.model.update(dt);
        if (a.t >= 0.34) {
          if (a.wasAI && v.driver === 'ai') {
            a.phase = 'jack'; a.t = 0;
            p.model.play('Punch', 0.06, 1.0);
            this.audio.punch(true);
            this.cam.addShake(0.18);
            // Physically yank the real Rocketbox driver out onto the street!
            this.removeOccupant(v, 'driver');
            const outDir = new THREE.Vector3(1, 0, -0.3).applyQuaternion(v.quat).normalize();
            const pedKey: CharKey = v.police ? 'Cop' : this.R.pick(['Worker_Male', 'Casual_Male', 'OldClassy_Male', 'Suit_Male']);
            const ped = new NPC(this.scene, pedKey, doorPt.clone().addScaledVector(outDir, 0.55), { hat: !v.police });
            ped.role = v.police ? 'cop' : 'civilian';
            ped.hit(12, v.pos);
            ped.vel.copy(outDir).multiplyScalar(4.2);
            if (v.police) {
              ped.mode = 'fight';
              ped.onAttack = (_n, dmg) => { const dealt = this.player.damage(dmg * 0.8, ped.pos); this.audio.punch(dealt > 0); };
              this.story.push(ped);
              this.law.cops.push({ npc: ped, car: null, shootCd: 1.5 });
              this.law.cars = this.law.cars.filter((x) => x.v !== v);
            } else if (this.R.chance(0.25)) {
              // 25% of drivers fight back for their car!
              ped.role = 'enemy'; ped.mode = 'fight';
              ped.onAttack = (_n, dmg) => { const dealt = this.player.damage(dmg * 0.65, ped.pos); this.audio.punch(dealt > 0); };
              this.peds.push(ped);
              this.hud.say('Driver', this.R.pick(['Hey! Get out of my car, you punk!', 'My car! You son of a—', 'What the hell do you think you\'re doing?!']));
            } else {
              ped.flee(p.pos, 12);
              this.peds.push(ped);
              this.hud.say('Driver', this.R.pick(['Take it! Just don\'t hurt me!', 'Help! Somebody call the cops!', 'My car! Stop him!']));
            }
            v.traffic = null;
            v.driver = 'none';
            if (!v.owned && !v.mission) {
              this.law.crime(v.police ? 'Stealing a squad car' : 'Carjacking', v.police ? 2 : 1, v.pos, true, ped);
              this.stats.carsStolen++;
            }
            v.stolen = true;
          } else {
            a.phase = 'climb'; a.t = 0;
            a.startPos.copy(doorPt);
          }
        }
      } else if (a.phase === 'jack') {
        p.pos.copy(doorPt);
        p.model.root.position.copy(p.pos); p.model.root.rotation.y = p.yaw; p.model.update(dt);
        if (a.t >= 0.42) {
          a.phase = 'climb'; a.t = 0;
          a.startPos.copy(doorPt);
        }
      } else if (a.phase === 'climb') {
        const u = Math.min(1, a.t / 0.32);
        const seatPt = v.seatWorld(1).add(new THREE.Vector3(0, -0.75, 0));
        p.pos.lerpVectors(a.startPos, seatPt, u * u * (3 - 2 * u));
        p.yaw = lerpAngle(p.yaw, carYaw, Math.min(1, dt * 14));
        p.model.play('Sit', 0.14);
        p.model.root.position.copy(p.pos); p.model.root.rotation.y = p.yaw; p.model.update(dt);
        if (u >= 1) {
          this.carAction = null;
          this.enterCar(v, true, true);
          // Swing driver door smoothly shut with a heavy 1950s steel slam!
          setTimeout(() => { v.setDoor(1, false); this.audio.carDoor(false); }, 120);
        }
      }
      return;
    }

    // ---- Exit animation: open door -> step onto curb -> close door behind Renzo ----
    if (a.phase === 'open') {
      if (a.t >= 0.28) {
        this.exitCar(true);
        p.collider.setEnabled(false);
        p.pos.copy(doorPt);
        p.yaw = carYaw + Math.PI / 2;
        p.model.root.position.copy(p.pos); p.model.root.rotation.y = p.yaw; p.model.play('Walk', 0.1); p.model.update(dt);
        a.phase = 'close'; a.t = 0;
      }
    } else if (a.phase === 'close') {
      const outDir = new THREE.Vector3(1, 0, 0).applyQuaternion(v.quat).normalize();
      const targetPt = doorPt.clone().addScaledVector(outDir, 0.35);
      targetPt.y = groundHeight(targetPt.x, targetPt.z);
      p.pos.lerp(targetPt, Math.min(1, dt * 8));
      p.model.root.position.copy(p.pos); p.model.root.rotation.y = p.yaw; p.model.update(dt);
      if (a.t >= 0.24) {
        v.setDoor(1, false);
        this.audio.carDoor(false);
        p.collider.setEnabled(true);
        p.teleport(p.pos, p.yaw);
        this.carAction = null;
      }
    }
  }
  /** What the ground under a point is made of, for footsteps (rooms, piers, park grass, beach sand, wharf gravel, cobble, asphalt). */
  surfaceAt(p: THREE.Vector3): Surface {
    const room = this.interiors.current;
    if (room) return ['precinct', 'clothing', 'club', 'apartment', 'home', 'church', 'cinema', 'dealer', 'gunshop', 'tavern', 'jazzbar', 'pawn', 'gym', 'garment', 'marina'].includes(room.spec.kind) ? 'wood' : 'tile';
    const pc = this.city.expanded?.parkCenter;
    if (pc && Math.hypot(p.x - pc.x, p.z - pc.z) < 34) return 'grass';
    if (p.x >= 250 && p.z >= 106 && p.z <= 165) return 'dirt';
    if (((p.x >= 160 && p.x <= 172) || (p.x >= 215 && p.x <= 227)) && p.z >= 115 && p.z <= 195) return 'wood';
    if (p.x >= 168 && p.z >= 70 && p.z <= 129) return 'gravel';
    for (const r of this.city.mapRects) {
      if (p.x < r.x0 || p.x > r.x1 || p.z < r.z0 || p.z > r.z1) continue;
      if (r.kind === 'pier') return 'wood';
      if (r.kind === 'piazza' || r.kind === 'road') return 'cobble';
    }
    return 'asphalt';
  }
  enterCar(v: Vehicle, silent = false, alreadyHandledTheft = false) {
    const p = this.player;
    if (!silent) this.audio.carDoor(true);
    if (!alreadyHandledTheft) {
      if (v.driver === 'ai') {
        this.removeOccupant(v, 'driver');
        const ped = new NPC(this.scene, this.R.pick(['Worker_Male', 'Casual_Male', 'OldClassy_Male'] as CharKey[]), v.doorPos(1), { hat: true });
        ped.flee(p.pos, 10); this.peds.push(ped);
        if (v.police) this.law.cars = this.law.cars.filter((x) => x.v !== v);
        v.traffic = null;
        if (!v.owned && !v.mission) { this.law.crime(v.police ? 'Stealing a squad car' : 'Carjacking', v.police ? 2 : 1, v.pos, true, ped); this.stats.carsStolen++; }
        v.stolen = true;
      } else if (!v.owned && !v.mission && !v.stolen) {
        v.stolen = true; this.stats.carsStolen++;
        if (!silent) this.law.crime('Car theft', 1, v.pos);
      }
    } else if (!v.owned && !v.mission && !v.stolen) {
      v.stolen = true; this.stats.carsStolen++;
      this.law.crime('Car theft', 1, v.pos);
    }
    v.driver = 'player';
    v.sirenOn = false;
    this.car = v;
    p.setInVehicle(true);
    // Seat real Renzo visibly inside the cabin for 3rd-person view (auto-hidden when switching to 1st-person)
    this.seatOccupant(v, 'Renzo', 1, 'driver', true);
    v.updateCockpit(0.016, this.cam.carView === 'fp', this.settings.radio && !v.police, 0);
    if (this.settings.radio && !v.police) this.audio.radioOn(true);
    this.missions.onEnterCar(v);
  }
  exitCar(force = false) {
    if (!force) this.audio.carDoor(false);
    const v = this.car; if (!v) return;
    const p = this.player;
    this.removeOccupant(v, 'driver');
    v.updateCockpit(0, false, false, 0);
    let out = v.doorPos(1);
    const free = (pt: THREE.Vector3) => { let hit = false; this.phys.world.intersectionsWithShape({ x: pt.x, y: pt.y + 1, z: pt.z }, { x: 0, y: 0, z: 0, w: 1 }, new RAPIER.Capsule(0.5, 0.3), () => { hit = true; return false; }, undefined, groups(0xffff, G_STATIC | G_CAR)); return !hit; };
    if (!free(out)) { const o2 = v.doorPos(-1); out = free(o2) ? o2 : v.pos.clone().add(new THREE.Vector3(0, 1.6, 0)); }
    out.y = Math.max(out.y, groundHeight(out.x, out.z));
    if (Math.abs(v.speed) > 5 && !force) p.damage(Math.abs(v.speed) * 1.5);
    v.driver = 'none'; v.controls = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
    this.car = null;
    this.cam.blend = this.cam.footView === 'tp' ? 1 : 0;
    if (p.model.head) p.model.head.scale.setScalar(this.cam.footView === 'fp' ? 0.001 : 1);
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
      if (v === this.car) { this.audio.punch(true); if (p.role === 'civilian') this.law.crime('Hit-and-run', 1, p.pos, false, p); else if (p.role === 'cop') this.law.raise(2, 'Running down a cop'); }
      this.peds.forEach((o) => { if (o.pos.distanceTo(p.pos) < 25) o.flee(p.pos, 6); });
      this.missions.onNpcDown(p);
    }
    if (!this.car && !this.player.dead && test(this.player.pos) && v.driver !== 'player') {
      const away = this.player.pos.clone().sub(v.pos).setY(0).normalize();
      this.player.damage(Math.abs(v.speed) * 3.5, away);
      this.player.vel.addScaledVector(away, 4); this.cam.addShake(0.6);
    }
  }

  private spawnDecal(pos: THREE.Vector3, scale = 1.0) {
    if (!this.decalMesh) return;
    this.decalDummy.position.set(pos.x + (Math.random() - 0.5) * 0.35, Math.max(0.015, groundHeight(pos.x, pos.z) + 0.015), pos.z + (Math.random() - 0.5) * 0.35);
    this.decalDummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    this.decalDummy.scale.setScalar(scale * (0.65 + Math.random() * 0.7));
    this.decalDummy.updateMatrix();
    this.decalMesh.setMatrixAt(this.decalIdx, this.decalDummy.matrix);
    this.decalIdx = (this.decalIdx + 1) % 200;
    this.decalMesh.instanceMatrix.needsUpdate = true;
  }

  private handlePunch(dmg: number, origin: THREE.Vector3, dir: THREE.Vector3) {
    let hitAny = false;
    for (const p of [...this.peds, ...this.story]) {
      if (p.mode === 'down') continue;
      const d = p.pos.clone().add(new THREE.Vector3(0, 1.2, 0)).sub(origin);
      const dist = d.length(); d.y = 0; d.normalize();
      if (dist < 1.85 && d.dot(dir) > 0.32) {
        if (this.weapon === 'chloroform') {
          // Silent stealth chemical knockout — zero gunfire, zero heat if no cop/witness nearby!
          if ((this.inv.chloroform || 0) <= 0) { this.hud.showToast('Out of chloroform — visit Nino behind Club Corallo', 2.0); return; }
          this.inv.chloroform--;
          p.knockDown(dir.clone(), 0.9);
          this.hitstopT = 0.04;
          for (let i = 0; i < 10; i++) this.smoke.emit(p.pos.clone().add(new THREE.Vector3(0, 1.48, 0)), new THREE.Vector3((Math.random() - 0.5) * 0.9, 0.35 + Math.random() * 0.4, (Math.random() - 0.5) * 0.9), 0.7, 0.14, 0.65, 0xd8ecf2, 0.42);
          this.hud.showToast('Silent knockout — lights out', 1.8);
          const witnessed = this.law.cops.some((c) => c.npc.mode !== 'down' && c.npc.pos.distanceTo(p.pos) < 12);
          if (witnessed) this.law.crime('Assault', 1, p.pos, true, p);
          if ((p.mode as string) === 'down') this.missions.onNpcDown(p);
          if (this.inv.chloroform <= 0) { this.weapon = 'fists'; this.player.model.setWeapon('fists'); }
          hitAny = true;
          this.audio.punch(false);
          return;
        }
        const isKnife = this.weapon === 'knife';
        const mult = this.weapon === 'knuckles' ? 1.55 : isKnife ? 2.4 : this.weapon === 'bat' ? 2.1 : 1;
        const total = dmg * mult;
        const heavy = total >= 22 || isKnife || this.weapon === 'bat' || this.weapon === 'knuckles';
        p.hit(total, this.player.pos); hitAny = true;
        // Visceral combat polish: micro-freeze hitstop, flying fedora, crimson mist & ground splatter decal
        if (heavy || (p.mode as string) === 'down') {
          this.hitstopT = (p.mode as string) === 'down' ? 0.056 : 0.038;
          if (!isKnife) p.model.popHat(this.scene, dir.clone().multiplyScalar(4.0));
          this.spawnDecal(p.pos, isKnife ? 1.15 : (p.mode as string) === 'down' ? 1.3 : 0.78);
          if (isKnife) {
            for (let i = 0; i < 10; i++) this.dust.emit(origin.clone().addScaledVector(dir, 0.8), new THREE.Vector3((Math.random() - 0.5) * 2.5 + dir.x * 1.4, 0.4 + Math.random() * 1.6, (Math.random() - 0.5) * 2.5 + dir.z * 1.4), 0.55, 0.16, 0.6, 0x8f0d0a, 0.9);
          }
        }
        if (p.role === 'cop') this.law.raise(isKnife ? 2 : 1, isKnife ? 'Stabbing an officer' : 'Assaulting an officer');
        if (p.role === 'civilian') { this.law.crime(isKnife ? 'Stabbing' : 'Assault', isKnife ? 2 : 1, p.pos, isKnife, p); this.peds.forEach((o) => { if (o !== p && o.pos.distanceTo(p.pos) < 22) o.flee(this.player.pos, 6); }); }
        if ((p.mode as string) === 'down') { this.missions.onNpcDown(p); this.barks?.onPanic(); }
        this.dust.emit(origin.clone().addScaledVector(dir, 0.85), new THREE.Vector3(dir.x * 1.4, 0.75, dir.z * 1.4), 0.48, 0.22, 0.8, heavy ? 0x8f1a14 : 0xffffff, 0.65);
        break;
      }
    }
    this.audio.punch(hitAny);
    if (hitAny) {
      const s = this.weapon === 'bat' ? 0.28 : this.weapon === 'knife' ? 0.20 : this.weapon === 'knuckles' ? 0.22 : 0.16;
      this.cam.addShake(s);
      this.input.rumble(this.weapon === 'bat' ? 0.72 : 0.45, 0.3, this.weapon === 'bat' ? 140 : 95);
    }
  }

  explosion(p: THREE.Vector3) {
    this.audio.explosion();
    this.props.blast(p, 11, { fire: this.fire, smoke: this.smoke, dust: this.dust }, this.audio);
    for (let i = 0; i < 40; i++) this.fire.emit(p.clone().add(new THREE.Vector3(0, 1, 0)), new THREE.Vector3((Math.random() - 0.5) * 8, Math.random() * 7, (Math.random() - 0.5) * 8), 0.9, 1.6, 1.5, 0xff8a30, 1);
    for (let i = 0; i < 30; i++) this.smoke.emit(p.clone().add(new THREE.Vector3(0, 1.5, 0)), new THREE.Vector3((Math.random() - 0.5) * 3, 2 + Math.random() * 3, (Math.random() - 0.5) * 3), 4, 2, 2.5, 0x1a1a1a, 0.8);
    const d = this.player.pos.distanceTo(p);
    if (d < 16) this.input.rumble(Math.min(1, (16 - d) / 12), Math.min(0.9, (16 - d) / 16), 380);
    if (d < 8) { this.player.damage((8 - d) * 12); this.cam.addShake(1); }
    for (const v of this.vehicles) { const dv = v.pos.distanceTo(p); if (dv > 0.5 && dv < 6) { v.applyDamage((6 - dv) * 12); const push = v.pos.clone().sub(p).normalize().multiplyScalar(3000); v.body.applyImpulse({ x: push.x, y: 2000, z: push.z }, true); } }
    for (const n of this.peds) if (n.pos.distanceTo(p) < 7) n.knockDown(n.pos.clone().sub(p).setY(0).normalize(), 5); else if (n.pos.distanceTo(p) < 40) n.flee(p, 8);
    if (this.car && this.car.pos.distanceTo(p) < 0.5) { /* player's own car exploded */ this.exitCar(true); this.player.damage(80); }
  }

  // ---------- wanted level (see law.ts) ----------
  addHeat(n: number, why: string, force = false) { this.law.crime(why, n, this.focus, force); }
  clearHeat(msg = 'Heat is off') { this.law.clear(msg); }

  // ---------- weapons ----------
  cycleWeapon(dir = 1) {
    const order: Game['weapon'][] = ['fists', 'knuckles', 'knife', 'bat', 'revolver', 'shotgun', 'tommy', 'chloroform', 'molotov'];
    const have = order.filter((w) => w === 'fists' || this.inv[w]);
    const idx = (have.indexOf(this.weapon) + dir + have.length) % have.length;
    this.selectWeapon(have[idx]);
  }
  selectWeapon(w: Game['weapon']) {
    if (w !== 'fists' && !this.inv[w]) {
      const nm: Record<string, string> = { knuckles: 'brass knuckles', knife: 'a stiletto switchblade', bat: 'a baseball bat', revolver: 'a .38 revolver', shotgun: 'a 12-gauge shotgun', tommy: 'an M1928 Tommy gun', chloroform: 'chloroform rags (meet Nino)', molotov: 'Molotov cocktails (meet Nino)' };
      this.hud.showToast(`You don't have ${nm[w]}`, 1.6);
      return;
    }
    this.weapon = w;
    this.player.model.setWeapon(this.weapon);
    const revR = this.inv.ammo ? Math.max(0, this.inv.ammo * 24 - (this.ammoShots ?? 0)) : 0;
    const shR = this.inv.shells ? Math.max(0, this.inv.shells * 12 - (this.shellShots ?? 0)) : 0;
    const smgR = this.inv.smgAmmo ? Math.max(0, this.inv.smgAmmo * 50 - (this.smgShots ?? 0)) : 0;
    const labels: Record<Game['weapon'], string> = {
      fists: 'Fists',
      knuckles: 'Brass knuckles',
      knife: 'Stiletto switchblade',
      bat: 'Baseball bat',
      revolver: `.38 revolver (${revR} rounds)`,
      shotgun: `12-ga shotgun (${shR} shells)`,
      tommy: `M1928 Tommy gun (${smgR} rounds)`,
      chloroform: `Chloroform rag (${this.inv.chloroform || 0})`,
      molotov: `Molotov cocktail (${this.inv.molotov || 0})`,
    };
    this.hud.showToast(labels[this.weapon], 1.2);
  }
  muzzle(p: THREE.Vector3, to?: THREE.Vector3) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffe090, transparent: true, opacity: 0.95 }));
    m.position.copy(p); this.scene.add(m); this.flashes.push({ m, t: 0.05 });
    this.smoke.emit(p, new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.7, (Math.random() - 0.5) * 0.4), 0.7, 0.14, 0.65, 0xc8c4bc, 0.45);
    if (to) {
      const geo = new THREE.BufferGeometry().setFromPoints([p.clone(), to.clone()]);
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffe4a0, transparent: true, opacity: 0.85 }));
      this.scene.add(line);
      this.flashes.push({ m: line, t: 0.055 });
    }
  }
  /** Incoming shot from an armed hostile NPC — respects tactical cover protection! */
  npcShoot(n: NPC, origin: THREE.Vector3, target: THREE.Vector3, w: 'revolver' | 'shotgun' | 'tommy') {
    const d = origin.distanceTo(target);
    this.audio.gunshot(d, w);
    const spread = w === 'shotgun' ? 0.85 : w === 'tommy' ? 0.75 : 0.45;
    const hitPt = target.clone().add(new THREE.Vector3((Math.random() - 0.5) * spread, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * spread));
    this.muzzle(origin, hitPt);
    const inCar = !!this.car;
    const covered = !inCar && this.player.isProtectedFrom(n.pos);
    if (covered && Math.random() < 0.88) {
      for (let i = 0; i < 4; i++) this.fire.emit(hitPt, new THREE.Vector3((Math.random() - 0.5) * 2.5, 1.4, (Math.random() - 0.5) * 2.5), 0.2, 0.08, -0.1, 0xffd27a, 0.9);
      return;
    }
    const chance = Math.max(0.12, (w === 'shotgun' ? 0.44 : w === 'tommy' ? 0.28 : 0.32) - d * 0.008);
    if (Math.random() < chance) {
      const dmg = w === 'shotgun' ? 14 : w === 'tommy' ? 6 : 9;
      if (inCar) this.car!.applyDamage(dmg * 0.6); else this.player.damage(dmg, n.pos);
      this.cam.addShake(w === 'shotgun' ? 0.35 : 0.16);
    }
  }
  private shoot() {
    if (this.shotCd > 0) return;
    const w = this.weapon;
    if (w !== 'revolver' && w !== 'shotgun' && w !== 'tommy') return;
    if (w === 'revolver') {
      if (!this.inv.ammo) { this.hud.showToast('Out of .38 ammo — Rizzo sells boxes', 1.6); this.weapon = 'fists'; this.player.model.setWeapon('fists'); return; }
      this.shotCd = 0.42;
      this.ammoShots = (this.ammoShots ?? 0) + 1; if (this.ammoShots >= 24) { this.ammoShots = 0; this.inv.ammo--; this.audio.reload(); }
    } else if (w === 'shotgun') {
      if (!this.inv.shells) { this.hud.showToast('Out of 12-ga shells — Rizzo sells boxes', 1.6); this.weapon = 'fists'; this.player.model.setWeapon('fists'); return; }
      this.shotCd = 0.78;
      this.shellShots = (this.shellShots ?? 0) + 1; if (this.shellShots >= 12) { this.shellShots = 0; this.inv.shells--; this.audio.reload(); }
    } else {
      if (!this.inv.smgAmmo) { this.hud.showToast('Out of .45 ACP drums — Rizzo sells drums', 1.6); this.weapon = 'fists'; this.player.model.setWeapon('fists'); return; }
      this.shotCd = 0.095;
      this.smgShots = (this.smgShots ?? 0) + 1; if (this.smgShots >= 50) { this.smgShots = 0; this.inv.smgAmmo--; this.audio.reload(); }
    }
    const cam = this.cam.camera;
    const baseDir = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    const from = cam.position.clone();
    this.audio.gunshot(0, w);
    this.player.model.recoil = 1.0;
    this.cam.addShake(w === 'shotgun' ? 0.36 : w === 'tommy' ? 0.08 : 0.16);
    this.input.rumble(w === 'shotgun' ? 0.85 : w === 'tommy' ? 0.28 : 0.52, w === 'shotgun' ? 0.6 : 0.25, w === 'shotgun' ? 160 : w === 'tommy' ? 60 : 95);
    const pellets = w === 'shotgun' ? 7 : 1;
    const spread = w === 'shotgun' ? 0.075 : w === 'tommy' ? 0.032 : 0.008;
    const fallbackMuz = this.player.pos.clone().add(new THREE.Vector3(Math.sin(this.player.yaw) * 0.65, 1.38, Math.cos(this.player.yaw) * 0.65));
    const muz = this.player.model.muzzleWorldPos(fallbackMuz);
    let anyHitPerson = false;
    for (let pi = 0; pi < pellets; pi++) {
      const dir = baseDir.clone();
      if (spread > 0) {
        dir.x += (Math.random() - 0.5) * spread;
        dir.y += (Math.random() - 0.5) * spread;
        dir.z += (Math.random() - 0.5) * spread;
        dir.normalize();
      }
      const hit = this.phys.world.castRay(new RAPIER.Ray(from, dir), w === 'shotgun' ? 42 : 120, true, undefined, groups(0xffff, G_STATIC | G_CAR));
      const maxD = hit ? hit.timeOfImpact : (w === 'shotgun' ? 42 : 120);
      let best: NPC | null = null, bd = maxD;
      for (const p of [...this.peds, ...this.story, ...this.law.cops.map((c) => c.npc)]) {
        if (p.mode === 'down') continue;
        for (const h of [1.1, 1.55]) {
          const c = p.pos.clone().add(new THREE.Vector3(0, h, 0));
          const t = c.clone().sub(from).dot(dir); if (t < 0 || t > bd) continue;
          const dist = from.clone().addScaledVector(dir, t).distanceTo(c);
          if (dist < (h > 1.4 ? 0.24 : 0.36)) { bd = t; best = p; }
        }
      }
      const shotAt = from.clone().addScaledVector(dir, bd);
      this.muzzle(muz, shotAt);
      if (best) {
        anyHitPerson = true;
        const head = h2(best, from, dir);
        const dmg = w === 'shotgun' ? (head ? 45 : 26) : w === 'tommy' ? (head ? 48 : 22) : (head ? 120 : 55);
        if (head || w === 'shotgun') best.model.popHat(this.scene, dir.clone().multiplyScalar(w === 'shotgun' ? 5.5 : 3.5));
        best.hit(dmg, this.player.pos);
        this.spawnDecal(best.pos, best.mode === 'down' ? 1.3 : 0.72);
        if (head || w === 'shotgun' || best.mode === 'down') this.hitstopT = 0.042;
        for (let i = 0; i < (w === 'shotgun' ? 4 : 8); i++) this.dust.emit(shotAt, new THREE.Vector3((Math.random() - 0.5) * 2.4, Math.random() * 1.8, (Math.random() - 0.5) * 2.4), 0.65, 0.14, 0.5, 0x7a0a0a, 0.85);
        if (best.mode === 'down') this.missions.onNpcDown(best);
        if (best.role === 'cop') this.law.raise(2, 'Shooting a cop');
        else if (best.role === 'civilian') this.law.crime('Shooting', 2, shotAt, true, best);
      } else if (hit && pi < 2) {
        for (let i = 0; i < 6; i++) this.dust.emit(shotAt, new THREE.Vector3((Math.random() - 0.5) * 1.5, Math.random() * 1.2, (Math.random() - 0.5) * 1.5), 0.55, 0.12, 0.5, 0xc4bca8, 0.7);
        for (let i = 0; i < 5; i++) this.fire.emit(shotAt, new THREE.Vector3((Math.random() - 0.5) * 3.5, 0.8 + Math.random() * 2.2, (Math.random() - 0.5) * 3.5), 0.22, 0.08, -0.1, 0xffd27a, 0.95);
      }
    }
    this.missions.onShot?.(from, baseDir, this.phys.world.castRay(new RAPIER.Ray(from, baseDir), 120, true, undefined, groups(0xffff, G_STATIC | G_CAR))?.timeOfImpact ?? 120);
    if (!anyHitPerson) this.law.crime('Gunfire', 1, this.player.pos);
    this.peds.forEach((o) => { if (o.pos.distanceTo(this.player.pos) < 45) o.flee(this.player.pos, 8); });
    this.barks?.onPanic();
  }
  private ammoShots?: number;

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
    } else if (!this.player.dead && !this.carAction) {
      const it = this.interiors.interactAt(p);
      if (it) ctx = { label: it.label(), act: it.act };
      else if (near(pois.chop, 4)) ctx = { label: 'Tavi\'s Buy-Here Pay-Here (cheap cars)', act: () => junkLotMenu(this) };
      else if (near(pois.garage, 3)) ctx = { label: 'Valli Motors · save game', act: () => { this.saveGame('manual', true); this.saveGame('auto'); } };
      else if (near(pois.church, 3) && this.stars > 0) ctx = { label: 'Seek sanctuary', act: () => this.clearHeat('Father Amato hides you in the sacristy') };
      else {
        // Stand behind any vehicle with a trunk to pop it open & stash/take weapons, jerry cans, or gear
        const trunkCar = this.vehicles.find((v) => !v.exploded && v.hasTrunk && Math.abs(v.speed) < 1.2 && v.trunkPos().distanceTo(p) < 2.25);
        if (trunkCar) {
          ctx = trunkCar.trunkOpen
            ? { label: `Trunk (${trunkCar.spec.name}) · stash / take / close`, act: () => this.openTrunkMenu(trunkCar) }
            : { label: `Open trunk (${trunkCar.spec.name})`, act: () => { trunkCar.setTrunk(true); trunkCar.syncTrunk(); this.audio.carDoor(true); this.hud.showToast(`Trunk open — ${this.input.glyph('interact')} to stash or take gear`, 2.2); } };
        }
      }
      const m = this.missions.contextFor(p);
      if (m) ctx = m;
      if (!ctx && this.hustles) ctx = this.hustles.contextFor(p);
      if (!ctx && this.snow) ctx = this.snow.contextFor(p);
      // 6 new expanded venues + Nino Back-Alley Smuggler + Garment Mile Clothiers
      if (!ctx) {
        for (const key of ['smuggler']) { // venues are walk-in rooms now (Phase 11): their counters open the menus
          const vp = this.city.pois[key];
          if (vp && vp.pos.distanceTo(p) < 3.6) {
            ctx = { label: key === 'smuggler' ? 'Talk to Nino (back-alley goods)' : `Enter ${vp.name}`, act: () => openVenue(this, key, null) };
            break;
          }
        }
      }
      // Outdoor espresso / hot dog / newspaper street kiosks
      if (!ctx && this.city.expanded?.kiosks) {
        const k = this.city.expanded.kiosks.find((x) => x.pos.distanceTo(p) < 2.8);
        if (k) ctx = { label: k.name, act: () => openVenue(this, 'kiosk', { spec: { name: k.name, kind: 'kiosk', id: k.name } } as any) };
      }
      if (!ctx && this.env.night > 0.35) {
        const dp = this.alleyDealers.find((x) => x.distanceTo(p) < 2.8);
        if (dp) ctx = {
          label: 'Alley dealer · buy tonic ($15 · 60 s stamina boost)',
          act: () => {
            if (this.cash < 15) { this.hud.showToast('Not enough cash ($15)'); return; }
            this.cash -= 15; this.audio.cash(); this.tonicT = 60;
            this.hud.showToast('Grit tonic active for 60 seconds', 2.4);
            this.law.crime('Shady deal', 1, dp, false);
          },
        };
      }
    }
    if (this.refuelT > 0) { this.refuelT -= dt; ctx = { label: 'The attendant is filling her up…', act: () => {} }; }
    this.context = ctx;
    const btn = document.getElementById('t-use')!;
    btn.classList.toggle('hidden', !ctx || this.input.device !== 'touch');
    let prompt = ctx ? `${this.input.device === 'touch' ? 'USE' : this.input.glyph('interact')} · ${ctx.label}` : '';
    const heavyPrompt = this.heavy?.promptFor(p);
    const transitPrompt = this.transit?.promptFor(p);
    const boatPrompt = this.water?.promptFor(p);
    if (!ctx && (heavyPrompt || transitPrompt || boatPrompt)) {
      prompt = heavyPrompt || transitPrompt || boatPrompt || '';
    } else if (!ctx && !this.car && !this.player.dead && !this.carAction) {
      const v = this.vehicles.find((v) => !v.exploded && Math.abs(v.speed) < 9 && (v.doorPos(1).distanceTo(p) < 2.8 || v.doorPos(-1).distanceTo(p) < 2.8));
      if (v) prompt = `${this.input.glyph('enter')} · ${v.driver === 'ai' ? 'Carjack' : v.owned || v.mission || v.stolen ? 'Open door & drive' : 'Break in & steal'} ${v.spec.name}`;
    }
    this.hud.setPrompt(prompt);
    if (ctx && this.input.was('interact')) ctx.act();
  }
  /** Open the trunk storage drawer: hide weapons or contraband in the trunk (safe from police searches!). */
  openTrunkMenu(v: Vehicle) {
    const opts: { label: string; disabled?: boolean; act: () => void }[] = [];
    const storedKeys = Object.keys(v.trunkItems).filter((k) => (v.trunkItems[k] || 0) > 0);
    for (const k of storedKeys) {
      const name = ITEMS[k]?.name || k;
      const qty = v.trunkItems[k];
      opts.push({
        label: `Take from trunk: ${name}${qty > 1 ? ` (×${qty})` : ''}`,
        act: () => {
          v.trunkItems[k]--;
          if (v.trunkItems[k] <= 0) delete v.trunkItems[k];
          this.inv[k] = (this.inv[k] || 0) + 1;
          v.syncTrunk();
          this.audio.blip();
          this.hud.showToast(`Took ${name} from trunk`, 1.8);
          this.openTrunkMenu(v);
        },
      });
    }
    const carryKeys = Object.keys(this.inv).filter((k) => (this.inv[k] || 0) > 0);
    for (const k of carryKeys) {
      const name = ITEMS[k]?.name || k;
      const qty = this.inv[k];
      opts.push({
        label: `Stash in trunk: ${name}${qty > 1 ? ` (carrying ${qty})` : ''}`,
        act: () => {
          this.inv[k]--;
          if (this.inv[k] <= 0) {
            delete this.inv[k];
            if (this.weapon === k) this.weapon = 'fists';
          }
          v.trunkItems[k] = (v.trunkItems[k] || 0) + 1;
          v.syncTrunk();
          this.audio.blip();
          this.hud.showToast(`Stashed ${name} in the trunk`, 1.8);
          this.openTrunkMenu(v);
        },
      });
    }
    if (!storedKeys.length && !carryKeys.length) {
      opts.push({ label: 'Trunk is empty (buy weapons or gear in town to stash here)', disabled: true, act: () => {} });
    }
    opts.push({
      label: 'Close trunk lid',
      act: () => {
        v.setTrunk(false);
        this.audio.carDoor(false);
        this.closeShop();
      },
    });
    this.openShop(`${v.spec.name} · Trunk`, 'Hide hot weapons, ammo, jerry cans or loot out of sight. Anything stashed here stays safe if the cops pinch you.', opts);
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
      { label: v.owned ? 'Keep this car (already yours)' : 'Keep this car at the garage — family spot', disabled: v.owned || v.police, act: () => { v.owned = true; this.hud.showToast('Stored at Valli Motors'); } },
      { label: 'Side jobs & Corvo\'s street race…', act: () => { this.hustles?.openMenu(); } },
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
  openTailorMenu(shop: 'bellini' | 'garment' = 'bellini') { this.openTailor(shop); }
  private openTailor(shop: 'bellini' | 'garment' = 'bellini') {
    const title = shop === 'garment' ? 'Garment Mile Clothiers' : 'Sartoria Bellini';
    const sub = shop === 'garment'
      ? 'Ready-to-wear coats, tweeds & evening wear. Every purchase is sent straight to your closet at home.'
      : 'Signor Bellini measures you with his eyes. "A man is his suit." Purchases hang in your closet at home.';
    const list = shop === 'garment' ? OUTFITS.filter((o) => o.shop === 'garment' || o.shop === 'harbor') : OUTFITS;
    const items = list.map((o) => {
      const owned = this.outfits.includes(o.id);
      return {
        label: `${o.name} — ${this.outfit === o.id ? 'wearing' : owned ? 'in closet · wear it' : `$${o.price}`}`,
        disabled: this.outfit === o.id || (!owned && this.cash < o.price),
        act: () => {
          if (!owned) {
            this.cash -= o.price;
            this.outfits.push(o.id);
            this.audio.cash();
            this.hud.showToast(`Bought ${o.name} — stored in your closet at home!`, 2.6);
          }
          this.outfit = o.id;
          this.player.applyOutfit(o.id);
          this.saveGame('auto');
          this.openTailor(shop);
        },
      };
    });
    this.openShop(title, sub, items);
  }
  /** Hooks for later systems to add their own save state (wanted, story, DLC...). */
  extSave(): Record<string, any> { return { hustlesDone: this.hustles?.completedCount || 0, hatOn: this.hatOn }; }
  extLoad(e: Record<string, any>) {
    if (this.hustles && typeof e.hustlesDone === 'number') this.hustles.completedCount = e.hustlesDone;
    if (typeof e.hatOn === 'boolean') { this.hatOn = e.hatOn; if (this.player.model.hat) this.player.model.hat.visible = e.hatOn; }
  }
  reopenVenue() { const v = this.lastVenue; if (v) openVenue(this, v.kind, v.room); }
  setHair(c: number) { this.hair = c; this.player.model.setColor('Hair', c); }
  openWardrobe() {
    const ownedItems = OUTFITS.filter((o) => this.outfits.includes(o.id)).map((o) => ({
      label: `${o.name}${this.outfit === o.id ? ' — wearing now' : ''}`,
      disabled: this.outfit === o.id,
      act: () => { this.outfit = o.id; this.player.applyOutfit(o.id); this.hud.showToast(`Switched to ${o.name}`, 1.8); this.saveGame('auto'); this.openWardrobe(); },
    }));
    ownedItems.push({
      label: `Fedora hat: ${this.hatOn ? 'ON (click to hang up)' : 'OFF (click to wear)'}`,
      disabled: false,
      act: () => {
        this.hatOn = !this.hatOn;
        if (this.player.model.hat) this.player.model.hat.visible = this.hatOn;
        this.hud.showToast(this.hatOn ? 'Hat on' : 'Hat hung in the closet', 1.4);
        this.openWardrobe();
      },
    });
    this.openShop('Home Closet & Wardrobe', `${this.outfits.length}/${OUTFITS.length} outfits hanging here. Buy more at Sartoria Bellini or Garment Mile Clothiers.`, ownedItems);
  }
  sleep() {
    this.closeShop();
    this.fadeSkip(8, 'You sleep like a stone. The radiator knocks all night.', () => { this.player.health = 100; this.player.stamina = 100; this.saveGame('manual', true); this.saveGame('auto'); });
  }
  private kitPending: boolean | null = null;
  workoutT = 0; private workoutPunch = 0;
  /** Short fade in the gym locker room and change Renzo into (or out of) 1950s boxing kit. */
  changeKit(on: boolean, after?: () => void) {
    if (this.kitPending === on || (this.kitPending === null && this.player.model.kitOn === on)) { after?.(); return; }
    this.kitPending = on;
    const f = document.getElementById('fade')!;
    f.classList.add('on'); f.querySelector('p')!.textContent = on ? 'Iron Saint locker room — trunks, boots and gloves laced tight.' : 'Back into your street clothes.';
    setTimeout(() => {
      this.kitPending = null;
      this.player.model.setKit(on, { trunks: 0x6e1216, band: 0xefe8da, tank: 0xe9e4d8, gloves: 0x8e1814 });
      if (on && this.weapon !== 'fists') this.selectWeapon('fists');
      after?.();
    }, 520);
    setTimeout(() => f.classList.remove('on'), 1250);
  }
  /** Speed bag & heavy bag session: change into kit, work the bag for a few seconds, change back. */
  workout() {
    this.closeShop();
    const room = this.interiors.roomOf('gym'); if (!room) return;
    const s = room.spec;
    const p = new THREE.Vector3(-s.width / 2 + 0.3 + 1.75, s.floorY, 0.3 + 2.2 + 2.4 * 2).applyMatrix4(room.group.matrixWorld);
    this.changeKit(true, () => { this.player.teleport(p, s.rotY - Math.PI / 2); this.workoutT = 7.5; this.workoutPunch = 0.3; });
  }
  private tickWorkout(dt: number) {
    if (this.workoutT <= 0) return;
    this.workoutT -= dt; this.workoutPunch -= dt;
    if (this.workoutPunch <= 0 && this.workoutT > 0.6) { this.workoutPunch = 0.55 + Math.random() * 0.25; this.player.model.play('Punch', 0.08, 1.15); this.audio.punch(true); }
    if (this.workoutT <= 0) {
      this.player.health = this.player.maxHealth; this.player.stamina = 100;
      this.changeKit(false, () => this.hud.showToast('Feeling sharp and fast! (full health & stamina)', 2.4));
    }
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
    else if (id === 'tonic') { this.tonicT = 60; }
    else { this.hud.showToast(ITEMS[id].desc); return; }
    this.inv[id]--; this.hud.showToast(`Used: ${ITEMS[id].name}`, 1.5);
  }
  openShop(title: string, sub: string, items: { label: string; disabled?: boolean; act: () => void }[]) {
    this.state = 'menu'; this.input.enabled = false; this.input.unlock();
    this.hud.setPrompt('');
    this.onShop(title, sub, items);
  }
  closeShop() { if (this.state === 'menu') this.resume(); this.lastVenue = null; }

  openMap() {
    this.state = 'menu'; this.input.enabled = false; this.input.unlock();
    this.hud.setPrompt('');
    const el = document.getElementById('bigmap')!; el.classList.remove('hidden');
    this.hud.drawBigMap(document.getElementById('bigmap-c') as HTMLCanvasElement, this.player.pos.x, this.player.pos.z, this.blips(true));
  }

  blips(labels = false): Blip[] {
    const P = this.city.pois; const b: Blip[] = [];
    b.push({ x: P.pumpA.pos.x, z: P.pumpA.pos.z, color: '#e8a33c', kind: 'square', label: labels ? 'Halo Gasoline' : undefined });
    b.push({ x: P.chop.pos.x, z: P.chop.pos.z, color: '#b5651d', kind: 'square', label: labels ? 'Chop shop' : undefined });
    b.push({ x: P.garage.pos.x, z: P.garage.pos.z, color: '#7fbf5f', kind: 'square', label: labels ? 'Valli Motors (save)' : undefined });
    const flash = Math.sin(performance.now() * 0.01) > 0 ? '#ff3333' : '#3366ff';
    for (const c of this.law.cars) b.push({ x: c.v.pos.x, z: c.v.pos.z, color: flash, label: labels ? 'Police' : undefined });
    for (const c of this.law.cops) if (c.npc.mode !== 'down') b.push({ x: c.npc.pos.x, z: c.npc.pos.z, color: '#5a7aff', label: labels ? 'Patrolman' : undefined });
    if (this.law.stars > 0 && this.law.searching) b.push({ x: this.law.lastSeen.x, z: this.law.lastSeen.z, color: 'rgba(80,120,255,0.18)', kind: 'circle', r: this.law.radius });
    const icon: Record<string, [string, string]> = { bakery: ['#e0b070', 'Forno Valli (bakery)'], clothing: ['#9b7bd1', 'Sartoria Bellini (clothes)'], club: ['#c0485a', 'Club Corallo'], diner: ['#e07a50', 'Lucky Star Diner'], general: ['#8ac07a', 'Greco Grocery'], gunshop: ['#8a8a8a', 'Rizzo Sporting Goods'], barber: ['#5ab0a0', 'Barbiere Totò'], dealer: ['#d0c060', 'Moretti Motor Sales'], driveIn: ['#ff8a5a', 'Starlite Burgers'], cinema: ['#d05ad0', 'Bijou Theatre'], apartment: ['#ffffff', 'Your flat (closet / save / sleep)'], precinct: ['#5a7aff', '12th Precinct'], church: ['#e8e2d6', 'Santa Lucella'] };
    for (const r of this.interiors.rooms) { const ic = icon[r.spec.kind]; if (!ic) continue; const d = new THREE.Vector3(0, 0, -1.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), r.spec.rotY).add(r.spec.origin); b.push({ x: d.x, z: d.z, color: ic[0], kind: 'square', label: labels ? ic[1] : undefined }); }
    const newVenues: [string, string, string][] = [
      ['trattoria', '#d97852', 'Trattoria Da Marco'],
      ['tavern', '#58b87a', "O'Malley's Tavern"],
      ['jazzbar', '#5d9eff', 'Blue Note Jazz Bar'],
      ['pawn', '#e2bd56', 'Civic Pawn & Fence'],
      ['gym', '#e85a4a', 'Iron Saint Boxing Gym'],
      ['marina', '#42d4c8', 'Harbor Bait & Charter'],
    ];
    for (const [k, col, lbl] of newVenues) {
      const vp = P[k]; if (vp) b.push({ x: vp.pos.x, z: vp.pos.z, color: col, kind: 'square', label: labels ? lbl : undefined });
    }
    b.push(...this.missions.blips(labels));
    if (this.hustles) b.push(...this.hustles.blips(labels));
    if (this.snow) b.push(...this.snow.blips(labels));
    if (this.transit) b.push(...this.transit.blips(labels));
    if (this.water) b.push(...this.water.blips(labels));
    if (this.patrols) b.push(...this.patrols.blips(labels));
    if (this.heavy) b.push(...this.heavy.blips(labels));
    if (this.living) b.push(...this.living.blips(labels));
    return b;
  }

  private updateHUD(dt: number) {
    const v = this.car;
    const drivingAny = !!(v || this.transit?.drivingBus || this.water?.piloting || this.heavy?.driving);
    const extra = v ? [v.snowedIn ? 'SNOWED IN' : '', v.overheated ? 'OVERHEATED' : v.temp > 0.85 ? 'Running hot' : '', v.flats.some(Boolean) ? 'Flat tire' : '', v.condition < 25 ? 'Needs a service' : ''].filter(Boolean).join(' · ') : '';
    const engineTxt0 = v ? ({ pristine: '', dented: 'Rattling', damaged: 'Engine smoking', critical: 'Engine critical!', fire: 'ENGINE FIRE — GET OUT!', wrecked: v.fuel <= 0 ? '' : 'Wrecked — won\'t start' } as Record<string, string>)[v.damageState] + (v.fuel <= 0 ? 'Out of gas' : v.fuelFrac < 0.15 ? (v.damageState === 'pristine' ? '' : ' · ') + 'Low fuel' : '') : '';
    const order: Game['weapon'][] = ['fists', 'knuckles', 'knife', 'bat', 'revolver', 'shotgun', 'tommy', 'chloroform', 'molotov'];
    const revR = this.inv.ammo ? Math.max(0, this.inv.ammo * 24 - (this.ammoShots ?? 0)) : 0;
    const shR = this.inv.shells ? Math.max(0, this.inv.shells * 12 - (this.shellShots ?? 0)) : 0;
    const smgR = this.inv.smgAmmo ? Math.max(0, this.inv.smgAmmo * 50 - (this.smgShots ?? 0)) : 0;
    const weaponLabel = {
      fists: 'Fists',
      knuckles: 'Brass Knuckles',
      knife: 'Stiletto Knife',
      bat: 'Baseball Bat',
      revolver: `.38 Revolver · ${revR}`,
      shotgun: `12-ga Shotgun · ${shR}`,
      tommy: `M1928 Tommy · ${smgR}`,
      chloroform: `Chloroform · ${this.inv.chloroform || 0}`,
      molotov: `Molotov · ${this.inv.molotov || 0}`,
    }[this.weapon];
    const fx = this.focus.x, fz = this.focus.z;
    const district = fz > 130 && fx < -40 ? 'Pier 9 · Harbor Freighter'
      : fz > 125 && fx > 80 ? 'Pier 11 Marina'
      : fz > 120 ? 'Pier Row Waterfront'
      : fx > 140 && fz > 20 ? 'East Wharf'
      : fx < -145 && fz < -60 ? 'Garment Mile'
      : fx > -60 && fx < 75 && fz < -135 ? 'City Park'
      : fz < -140 ? 'Marble Row · Civic Hall'
      : fx > -36 && fx < 26 && fz > -26 && fz < 36 ? 'Piazza Santa Lucella'
      : 'Little Calabria';
    const mph = v ? Math.abs(v.speed) * 2.237 : 0;
    const gear = !v ? 'P' : !v.engineOn ? 'P' : v.speed < -0.4 ? 'R' : String(Math.min(4, Math.max(1, Math.ceil(mph / 22))));
    this.hud.update(dt, {
      cash: this.cash, health: this.player.health, stamina: this.player.stamina, stars: this.stars, searching: this.searching,
      clock: this.env.clockString, weather: this.weather.label, district,
      inCar: !!v, mph, rpm: v ? v.rpm : 0, gear, fuel: v ? v.fuelFrac : 0,
      engine: [engineTxt0, extra].filter(Boolean).join(' · '), radio: v ? this.audio.radioLabel : '',
      weaponLabel, weaponSlot: order.indexOf(this.weapon), ownedSlots: order.map((w) => w === 'fists' || !!this.inv[w]), inCover: this.player.inCover,
      px: fx, pz: fz, heading: this.cam.yaw, blips: this.blips(), objective: this.hustles?.objective || this.missions.objective,
    });
    document.getElementById('t-foot')!.classList.toggle('hidden', drivingAny);
    document.getElementById('t-car')!.classList.toggle('hidden', !drivingAny);
  }
}

function h2(n: NPC, from: THREE.Vector3, dir: THREE.Vector3) { const c = n.pos.clone().add(new THREE.Vector3(0, 1.62, 0)); const t = c.clone().sub(from).dot(dir); return from.clone().addScaledVector(dir, t).distanceTo(c) < 0.16; }
// keep tree-shaking honest for groups used only in some builds
void G_NPC; void G_PLAYER;
