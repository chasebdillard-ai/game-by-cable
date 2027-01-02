// Original move library. Each move = gameplay data + an animation template.
// Frames: t (sec), a/d = attacker/defender pose (name or {$:name, ...overrides}), dx/dy = defender offset (px, attacker frame),
// ax/ay = attacker offset, df = defender facing (-1 facing attacker, 1 same way), af = attacker flips facing (1/-1).
export const PXU = 12; // px per world unit for move offsets
const L = (t, a, d, dx = 12, dy = 0, o = {}) => Object.assign({ t, a, d, dx, dy }, o);
const LY = '$';
const up = (o = {}) => Object.assign({ $: 'lyingUp' }, o), dn = (o = {}) => Object.assign({ $: 'lyingDown' }, o);

// ---------- strike templates (solo animation + hit check) ----------
const STRIKE = {
  punch: s => ({ dur: 0.42 * s, hit: 0.2 * s, reach: 1.25, frames: [L(0, 'stance'), L(0.1 * s, 'punchWind'), L(0.2 * s, 'punch'), L(0.42 * s, 'stance')] }),
  forearm: s => ({ dur: 0.45 * s, hit: 0.22 * s, reach: 1.15, frames: [L(0, 'stance'), L(0.12 * s, 'punchWind'), L(0.22 * s, { $: 'elbow', fe: 95, fs: 95 }), L(0.45 * s, 'stance')] }),
  chop: s => ({ dur: 0.5 * s, hit: 0.26 * s, reach: 1.15, frames: [L(0, 'stance'), L(0.14 * s, 'chopWind'), L(0.26 * s, 'chop'), L(0.5 * s, 'stance')] }),
  elbow: s => ({ dur: 0.45 * s, hit: 0.22 * s, reach: 1.1, frames: [L(0, 'stance'), L(0.12 * s, 'punchWind'), L(0.22 * s, 'elbow'), L(0.45 * s, 'stance')] }),
  uppercut: s => ({ dur: 0.5 * s, hit: 0.25 * s, reach: 1.1, frames: [L(0, 'stance'), L(0.12 * s, { $: 'squat' }), L(0.25 * s, 'uppercut'), L(0.5 * s, 'stance')] }),
  headbutt: s => ({ dur: 0.5 * s, hit: 0.25 * s, reach: 1.05, frames: [L(0, 'stance'), L(0.14 * s, { $: 'stance', t: -14, n: -20 }), L(0.25 * s, 'headbutt'), L(0.5 * s, 'stance')] }),
  kick: s => ({ dur: 0.5 * s, hit: 0.24 * s, reach: 1.5, frames: [L(0, 'stance'), L(0.12 * s, 'kickWind'), L(0.24 * s, 'kick'), L(0.5 * s, 'stance')] }),
  lowKick: s => ({ dur: 0.42 * s, hit: 0.2 * s, reach: 1.4, frames: [L(0, 'stance'), L(0.1 * s, 'kickWind'), L(0.2 * s, 'lowKick'), L(0.42 * s, 'stance')] }),
  highKick: s => ({ dur: 0.6 * s, hit: 0.3 * s, reach: 1.55, frames: [L(0, 'stance'), L(0.15 * s, 'kickWind'), L(0.3 * s, 'highKick'), L(0.6 * s, 'stance')] }),
  spinKick: s => ({ dur: 0.7 * s, hit: 0.38 * s, reach: 1.55, frames: [L(0, 'stance'), L(0.18 * s, { $: 'kickWind' }, null, 0, 0, { af: -1 }), L(0.3 * s, 'stance', null, 0, 0, { af: 1 }), L(0.38 * s, 'highKick'), L(0.7 * s, 'stance')] }),
  // Phase 5: spinning heel kick with a real turn (wind, back to the opponent, heel whips through, recover)
  spinHeel: s => ({ dur: 0.75 * s, hit: 0.4 * s, reach: 1.55, frames: [L(0, 'stance'), L(0.1 * s, { $: 'squat', t: 10 }), L(0.2 * s, { $: 'kickWind', t: -10 }, null, 0, 0, { af: -1 }), L(0.3 * s, { $: 'stance', t: -20, fh: 40 }, null, 0, 0, { af: -1 }),
    L(0.4 * s, { $: 'highKick', t: -40 }, null, 0, 0, { af: 1 }), L(0.55 * s, { $: 'kick', t: -10 }), L(0.75 * s, 'stance')] }),
  // RVD jumping spin kick: crouch, leap, full turn in the air, extended kick at the top, land soft
  jumpSpinKick: s => ({ dur: 0.92 * s, hit: 0.42 * s, reach: 1.85, travel: 1.72, tko: 0.03 * s, frames: [L(0, 'stance'), L(0.08 * s, { $: 'squat', fs: 20, bs: 10, t: 14 }), L(0.14 * s, { $: 'squat', y: 13, t: 26, fs: -20, bs: -30 }),
    // takeoff: arms whip round to start the turn, back to the camera at the apex (sp 180), leg chambered, then the full extended kick lands at 360°
    L(0.2 * s, { $: 'airUp', t: 6, sp: 40 }, null, 0, 0, { ay: 14 }), L(0.27 * s, { $: 'tuck', t: 12, sp: 150 }, null, 0, 0, { ay: 26 }), L(0.35 * s, { $: 'spinKickAir', t: -16, fh: 96, fk: -40, sp: 265 }, null, 0, 0, { ay: 30 }),
    L(0.42 * s, { $: 'spinKickAir', sp: 360 }, null, 0, 0, { ay: 28 }), L(0.52 * s, { $: 'spinKickAir', fh: 112, sp: 368 }, null, 0, 0, { ay: 20 }), L(0.62 * s, { $: 'squat', t: 14, sp: 360 }, null, 0, 0, { ay: 0 }),
    L(0.75 * s, { $: 'squat', y: 16, t: 10, sp: 360 }), L(0.92 * s, { $: 'stance', sp: 360 })] }),
  // cartwheel into a back elbow / kick (handspring family): hands down, legs over, land facing them
  cartwheel: s => ({ dur: 0.95 * s, hit: 0.55 * s, reach: 1.5, frames: [L(0, 'stance'), L(0.1 * s, 'squat', null, 0, 0, { ax: 0 }), L(0.25 * s, { $: 'cartwheel', r: 90 }, null, 0, 0, { ay: 8, ax: 4 }), L(0.38 * s, { $: 'handstand', r: 180 }, null, 0, 0, { ay: 12, ax: 8 }),
    L(0.5 * s, { $: 'cartwheel', r: 300 }, null, 0, 0, { ay: 6, ax: 12 }), L(0.55 * s, { $: 'elbow', r: 360 }, null, 0, 0, { ay: 0, ax: 13 }), L(0.95 * s, { $: 'stance', r: 360 }, null, 0, 0, { ax: 13 })] }),
  handspring: s => ({ dur: 0.9 * s, hit: 0.55 * s, reach: 1.5, frames: [L(0, 'stance'), L(0.12 * s, 'squat'), L(0.28 * s, { $: 'handstand', r: -180 }, null, 0, 0, { ay: 10 }), L(0.42 * s, { $: 'tuck', r: -320 }, null, 0, 0, { ay: 8 }), L(0.55 * s, { $: 'elbow', r: -360 }, null, 0, 0, { ay: 0 }), L(0.9 * s, { $: 'stance', r: -360 })] }),
  bigBoot: s => ({ dur: 0.55 * s, hit: 0.28 * s, reach: 1.6, frames: [L(0, 'stance'), L(0.15 * s, 'kickWind'), L(0.28 * s, 'bigBoot'), L(0.55 * s, 'stance')] }),
  kneeStrike: s => ({ dur: 0.5 * s, hit: 0.25 * s, reach: 1.1, frames: [L(0, 'stance'), L(0.12 * s, 'squat'), L(0.25 * s, 'knee', null, 0, 0, { ay: 4 }), L(0.5 * s, 'stance')] }),
  dropkick: s => ({ dur: 1.1 * s, hit: 0.32 * s, reach: 1.7, aDown: 0.6, frames: [L(0, 'stance'), L(0.14 * s, 'squat'), L(0.32 * s, 'dropkick', null, 0, 0, { ay: 16 }), L(0.55 * s, up(), null, 0, 0, { ay: 0 }), L(1.1 * s, up())] }),
  enzuigiri: s => ({ dur: 1.0 * s, hit: 0.32 * s, reach: 1.4, aDown: 0.5, frames: [L(0, 'stance'), L(0.14 * s, 'squat'), L(0.32 * s, { $: 'highKick', r: -50 }, null, 0, 0, { ay: 12 }), L(0.55 * s, dn(), null, 0, 0, { ay: 0 }), L(1.0 * s, dn())] }),
  lariat: s => ({ dur: 0.6 * s, hit: 0.3 * s, reach: 1.4, frames: [L(0, 'stance'), L(0.15 * s, { $: 'lariat', fs: -40 }), L(0.3 * s, 'lariat'), L(0.6 * s, 'stance')] }),
  spear: s => ({ dur: 1.1 * s, hit: 0.25 * s, reach: 1.3, aDown: 0.3, frames: [L(0, 'spear'), L(0.25 * s, 'spear'), L(0.45 * s, { $: 'lyingDown', fs: 100 }), L(1.1 * s, 'lyingDown')] }),
  tackle: s => ({ dur: 0.6 * s, hit: 0.22 * s, reach: 1.3, frames: [L(0, { $: 'spear', t: 50, y: 17 }), L(0.22 * s, { $: 'spear', t: 40, y: 18 }), L(0.6 * s, 'stance')] }),
  crossbody: s => ({ dur: 1.0 * s, hit: 0.32 * s, reach: 1.6, aDown: 0.4, frames: [L(0, 'squat'), L(0.16 * s, { $: 'spread', r: 80 }, null, 0, 0, { ay: 18 }), L(0.32 * s, { $: 'spread', r: 90 }, null, 0, 0, { ay: 4 }), L(0.5 * s, dn()), L(1.0 * s, dn())] }),
  jumpKnee: s => ({ dur: 0.75 * s, hit: 0.3 * s, reach: 1.4, frames: [L(0, 'squat'), L(0.3 * s, 'knee', null, 0, 0, { ay: 14 }), L(0.5 * s, 'stance', null, 0, 0, { ay: 0 }), L(0.75 * s, 'stance')] }),
  swingWeapon: s => ({ dur: 0.65 * s, hit: 0.32 * s, reach: 1.45, frames: [L(0, 'holdWeapon'), L(0.18 * s, 'swingWind'), L(0.32 * s, 'swing'), L(0.65 * s, 'holdWeapon')] }),
};
// ---------- ground strike templates (pair: defender lying) ----------
const GS = {
  stomp: (dp = 'up') => ({ dur: 0.7, hits: [0.32], frames: [L(0, 'stance', up(), 10), L(0.18, 'stomp', null, 10), L(0.32, 'stompDown', null, 10), L(0.7, 'stance', null, 10)] }),
  stomps: () => ({ dur: 1.3, hits: [0.3, 0.7, 1.05], frames: [L(0, 'stance', up(), 10), L(0.18, 'stomp', null, 10), L(0.3, 'stompDown', null, 10), L(0.55, 'stomp', null, 10), L(0.7, 'stompDown', null, 10), L(0.9, 'stomp', null, 10), L(1.05, 'stompDown', null, 10), L(1.3, 'stance', null, 10)] }),
  elbowDrop: () => ({ dur: 1.4, hits: [0.5], aDown: 0.6, frames: [L(0, 'stance', up(), 6), L(0.25, { $: 'elbow', y: 22 }, null, 6), L(0.5, { $: 'lyingDown', fs: 100, fe: 130, y: 7 }, null, 2), L(1.0, { $: 'lyingDown', y: 4 }, null, 2), L(1.4, 'getup1', null, 2)] }),
  kneeDrop: () => ({ dur: 1.1, hits: [0.45], frames: [L(0, 'stance', up(), 6), L(0.25, { $: 'knee', y: 24 }, null, 6), L(0.45, 'kneel', null, 4), L(1.1, 'stance', null, 8)] }),
  legDrop: () => ({ dur: 1.5, hits: [0.5], aDown: 0.5, frames: [L(0, 'stance', up(), 0), L(0.25, { $: 'sitting', y: 18 }, null, 0), L(0.5, { $: 'sitting', y: 6 }, null, 0), L(1.1, 'sitting', null, 0), L(1.5, 'getup1', null, 0)] }),
  groundPunch: () => ({ dur: 1.4, hits: [0.35, 0.7, 1.05], frames: [L(0, 'kneel', up(), 8), L(0.2, { $: 'kneel', fs: 170 }, null, 8), L(0.35, { $: 'kneel', fs: 80, t: 30 }, null, 8), L(0.55, { $: 'kneel', fs: 170 }, null, 8), L(0.7, { $: 'kneel', fs: 80, t: 30 }, null, 8), L(0.9, { $: 'kneel', fs: 170 }, null, 8), L(1.05, { $: 'kneel', fs: 80, t: 30 }, null, 8), L(1.4, 'stance', null, 8)] }),
  senton: () => ({ dur: 1.5, hits: [0.5], aDown: 0.6, frames: [L(0, 'stance', up(), 0), L(0.25, { $: 'squat', y: 22 }, null, 0), L(0.5, { $: 'lyingUp', y: 8 }, null, 0), L(1.1, 'lyingUp', null, 0), L(1.5, 'getup1', null, 0)] }),
  splash: () => ({ dur: 1.4, hits: [0.45], aDown: 0.5, frames: [L(0, 'stance', up(), 0), L(0.25, { $: 'spread', r: 50, y: 22 }, null, 0), L(0.45, { $: 'lyingDown', y: 9 }, null, 0), L(1.0, { $: 'lyingDown', y: 9 }, null, 0), L(1.4, 'getup1', null, 0)] }),
  soccerKick: () => ({ dur: 0.8, hits: [0.4], frames: [L(0, 'stance', up(), 12), L(0.22, 'kickWind', null, 12), L(0.4, { $: 'kick', fh: 70 }, null, 12), L(0.8, 'stance', null, 12)] }),
  legStomp: () => ({ dur: 0.8, hits: [0.4], frames: [L(0, 'stance', up(), 14), L(0.2, 'stomp', null, 14), L(0.4, 'stompDown', null, 14), L(0.8, 'stance', null, 14)] }),
};
// ---------- grapple templates (pair) ----------
const G = {
  slam: (o = {}) => ({ dur: 1.25, hits: [0.72], frames: [L(0, 'lock', 'lockD', 11), L(0.25, 'liftChest', up({ r: -100 }), 6, 22), L(0.52, 'liftHigh', up(), 6, 34), L(0.72, o.fall ? { $: 'pinCover' } : 'squat', up(), 16, 0), L(1.25, o.fall ? 'getup1' : 'stance', up(), 16, 0)], aEnd: 'stand', dEnd: 'up' }),
  suplex: (o = {}) => { const h = o.hold || 0, s = o.speed || 1; return { dur: (1.45 + h) * s, hits: [(0.95 + h) * s], aDown: 0.55,
    frames: [L(0, 'lock', 'lockD', 11), L(0.3 * s, { $: 'liftHigh', y: 21 }, { $: 'idle', r: o.inv ?? 180, y: 20 }, 4, 34), L((0.45 + h) * s, { $: 'liftHigh', y: 22 }, { $: 'idle', r: o.inv ?? 180, y: 20 }, 2, 36),
      L((0.95 + h) * s, o.bridge ? 'bridge' : up({ y: 5 }), { $: 'lyingUp', r: o.land ?? 270 }, o.ldx ?? -16, o.headDrop ? 6 : 0), L((1.45 + h) * s, o.bridge ? 'bridge' : up(), { $: 'lyingUp', r: 270 }, o.ldx ?? -16, 0)], aEnd: 'down', dEnd: o.dEnd || 'up' }; },
  german: (o = {}) => ({ dur: 1.5, hits: [0.85], aDown: o.bridge ? 0.2 : 0.5, start: 'back',
    frames: [L(0, 'lock', { $: 'dazed' }, 9, 0, { df: 1 }), L(0.35, { $: 'squat', t: -10, fs: 100 }, { $: 'idle', r: -20 }, 8, 6, { df: 1 }), L(0.6, { $: 'bridge', y: 18, r: -80 }, { $: 'idle', r: -130 }, 0, 26, { df: 1 }),
      L(0.85, 'bridge', { $: 'idle', r: o.rot ?? -200 }, -14, 4, { df: 1 }), L(1.5, o.bridge ? 'bridge' : up(), { $: 'lyingDown', r: -270 }, -18, 0, { df: 1 })], aEnd: 'down', dEnd: 'down' }),
  hiptoss: (o = {}) => ({ dur: 1.1, hits: [0.6], frames: [L(0, 'lock', 'lockD', 11), L(0.25, { $: 'squat', t: -5 }, { $: 'idle', r: -60 }, 6, 10), L(0.42, { $: 'stance', t: -10 }, { $: 'idle', r: -160 }, 4, 28), L(0.6, 'stance', up(), o.far ?? -14, 0), L(1.1, 'stance', up(), o.far ?? -14, 0)], aEnd: 'stand', dEnd: 'up' }),
  throwFar: (o = {}) => ({ dur: 1.5, hits: [0.95], aDown: 0.5, frames: [L(0, 'lock', 'lockD', 11), L(0.3, { $: 'liftChest', y: 20 }, up({ r: -100 }), 6, 24), L(0.6, { $: 'bridge', r: -60, y: 18 }, { $: 'idle', r: 200 }, -6, 34),
    L(0.95, up(), { $: 'lyingUp', r: 270 }, o.dist ?? -30, 0), L(1.5, up(), { $: 'lyingUp', r: 270 }, o.dist ?? -30, 0)], aEnd: 'down', dEnd: 'up' }),
  powerbomb: (o = {}) => ({ dur: 1.7, hits: [1.1], aDown: o.sit ? 0.5 : 0, frames: [L(0, 'lock', 'lockD', 11), L(0.3, 'squat', 'bentOver', 9), L(0.7, 'liftHigh', { $: 'sitting', r: o.r ?? -10, y: 8 }, 6, 30), L(0.85, 'liftHigh', { $: 'sitting', r: -10, y: 8 }, 6, o.high ? 44 : 32),
    L(1.1, o.sit ? 'sitting' : 'squat', up(), 14, 0), L(1.7, o.sit ? 'sitting' : 'stance', up(), 14, 0)], aEnd: o.sit ? 'sit' : 'stand', dEnd: 'up' }),
  piledriver: (o = {}) => ({ dur: 1.7, hits: [1.0], aDown: 0.5, frames: [L(0, 'lock', 'lockD', 11), L(0.3, 'squat', 'bentOver', 9), L(0.65, 'carry', { $: 'idle', r: 180, fh: 20, bh: -20 }, 6, 34), L(0.82, { $: 'carry', y: 26 }, { $: 'idle', r: 180 }, 6, 38),
    L(1.0, o.kneel ? 'kneelBoth' : 'sitting', { $: 'idle', r: 180 }, 6, 22), L(1.3, o.kneel ? 'kneelBoth' : 'sitting', up(), 10, 0), L(1.7, 'getup1', up(), 10, 0)], aEnd: 'sit', dEnd: 'up' }),
  ddt: (o = {}) => ({ dur: 1.3, hits: [0.5], aDown: 0.4, frames: [L(0, 'lock', 'lockD', 11), L(0.25, { $: 'lock', fs: 60, fe: 80 }, 'bentOver', 7), L(o.jump ? 0.4 : 0.35, o.jump ? { $: 'spread', r: -40 } : { $: 'fallBack' }, { $: 'bentOver', r: 40 }, 7, o.jump ? 6 : 0, { ay: o.jump ? 10 : 0 }),
    L(0.5, up(), { $: 'idle', r: 150 }, 7, 4), L(1.3, up(), dn(), 9, 0)], aEnd: 'down', dEnd: 'down' }),
  neckbreaker: (o = {}) => ({ dur: 1.2, hits: [0.45], aDown: 0.2, frames: [L(0, 'lock', 'lockD', 11), L(0.22, { $: 'lock', fs: 40 }, { $: 'reel' }, 5, 0, { df: 1 }), L(0.45, o.lie ? up() : 'sitting', up({ r: -70 }), -2, 6, { df: 1 }), L(1.2, o.lie ? up() : 'sitting', up(), -6, 0, { df: 1 })], aEnd: 'sit', dEnd: 'up' }),
  backbreaker: () => ({ dur: 1.5, hits: [0.65], frames: [L(0, 'lock', 'lockD', 11), L(0.3, 'liftChest', up({ r: -100 }), 6, 26), L(0.65, 'kneel', up({ r: -90 }), 4, 12), L(1.0, 'kneel', up({ r: -80 }), 6, 11), L(1.5, 'stance', up(), 14, 0)], aEnd: 'stand', dEnd: 'up' }),
  facebuster: () => ({ dur: 1.4, hits: [0.85], frames: [L(0, 'lock', 'lockD', 11), L(0.3, 'liftChest', dn({ r: 100 }), 6, 24), L(0.6, 'liftHigh', dn(), 6, 34), L(0.85, 'squat', dn(), 14, 0), L(1.4, 'stance', dn(), 14, 0)], aEnd: 'stand', dEnd: 'down' }),
  chokeslam: () => ({ dur: 1.5, hits: [0.95], frames: [L(0, 'lock', 'lockD', 11), L(0.3, { $: 'reach', fs: 120 }, 'dazed', 10), L(0.65, { $: 'liftHigh', bs: 20 }, { $: 'airUp', r: -10 }, 10, 26), L(0.95, 'squat', up(), 16, 0), L(1.5, 'stance', up(), 16, 0)], aEnd: 'stand', dEnd: 'up' }),
  spinebuster: () => ({ dur: 1.35, hits: [0.7], frames: [L(0, 'lock', 'lockD', 11), L(0.25, 'squat', { $: 'idle', r: -40 }, 7, 12), L(0.45, 'liftChest', { $: 'idle', r: -70 }, 7, 18, { af: -1 }), L(0.7, 'kneelBoth', up(), 12, 0, { af: 1 }), L(1.35, 'stance', up(), 12, 0)], aEnd: 'stand', dEnd: 'up' }),
  stunner: () => ({ dur: 1.4, hits: [0.45], frames: [L(0, 'lock', 'lockD', 11), L(0.25, { $: 'stance', t: -4 }, 'dazed', 6, 0, { af: -1 }), L(0.45, 'sitting', { $: 'reel', t: -30, n: -40 }, -6, 0, { af: -1 }), L(0.8, 'sitting', { $: 'fallBack' }, -10, 0), L(1.4, 'getup1', up(), -14, 0, { af: 1 })], aEnd: 'stand', dEnd: 'up' }),
  snapmare: () => ({ dur: 1.0, hits: [0.5], frames: [L(0, 'lock', 'lockD', 11), L(0.25, 'kneel', { $: 'bentOver', r: 40 }, 4, 8, { af: -1 }), L(0.5, 'kneel', { $: 'idle', r: 120 }, -4, 10), L(0.7, 'stance', { $: 'sitting' }, -12, 0, { af: 1, df: 1 }), L(1.0, 'stance', 'sitting', -12, 0, { df: 1 })], aEnd: 'stand', dEnd: 'sit' }),
  hold: (o = {}) => ({ dur: 1.8, hits: [0.6, 1.1, 1.6], frames: [L(0, 'lock', 'lockD', 11), L(0.3, o.a || { $: 'lock', fs: 60, fe: 110 }, o.d || 'bentOver', o.dx ?? 6, 0, { df: o.df || -1 }), L(0.9, o.a2 || { $: 'lock', fs: 70, fe: 120, t: 30 }, o.d2 || { $: 'bentOver', t: 80 }, o.dx ?? 6, 0, { df: o.df || -1 }), L(1.5, o.a || { $: 'lock', fs: 60, fe: 110 }, o.d || 'bentOver', o.dx ?? 6, 0, { df: o.df || -1 }), L(1.8, 'stance', 'reelF', 12)], aEnd: 'stand', dEnd: 'stun' }),
  knees: () => ({ dur: 1.4, hits: [0.35, 0.75, 1.15], frames: [L(0, 'lock', 'lockD', 11), L(0.2, 'lock', 'bentOver', 9), L(0.35, 'knee', 'bentOver', 9), L(0.55, 'lock', 'bentOver', 9), L(0.75, 'knee', 'bentOver', 9), L(0.95, 'lock', 'bentOver', 9), L(1.15, 'knee', 'reelF', 9), L(1.4, 'stance', 'reelF', 12)], aEnd: 'stand', dEnd: 'stun' }),
  shove: () => ({ dur: 0.8, hits: [0.3], frames: [L(0, 'lock', 'lockD', 11), L(0.3, { $: 'reach', bs: 90, be: 0 }, 'reel', 16), L(0.8, 'stance', 'reel', 20)], aEnd: 'stand', dEnd: 'stun' }),
  whipChain: () => ({ dur: 1.2, hits: [0.35, 0.85], frames: [L(0, 'lock', 'lockD', 11), L(0.2, 'chopWind', 'lockD', 11), L(0.35, 'chop', 'reel', 12), L(0.65, 'punchWind', 'reel', 12), L(0.85, 'punch', 'reel', 13), L(1.2, 'stance', 'reel', 14)], aEnd: 'stand', dEnd: 'stun' }),
  sideslam: () => ({ dur: 1.3, hits: [0.65], aDown: 0.4, frames: [L(0, 'lock', 'lockD', 11), L(0.3, 'liftChest', up({ r: -90 }), 4, 22), L(0.65, 'sitting', up(), 8, 0), L(1.3, 'getup1', up(), 10, 0)], aEnd: 'sit', dEnd: 'up' }),
  giantSwing: () => ({ dur: 2.6, hits: [2.1], frames: [L(0, 'lock', up(), 12), L(0.3, { $: 'squat', fs: 80 }, up(), 14), ...[0, 1, 2, 3, 4, 5].map(i => L(0.5 + i * 0.25, { $: 'lock', t: -10, fs: 70 }, up({ r: -90 }), 14, 12, { af: i % 2 ? -1 : 1 })), L(2.1, 'stance', up(), 22, 0, { af: 1 }), L(2.6, 'dazed', up(), 22, 0)], aEnd: 'stand', dEnd: 'up' }),
  armDrag: () => ({ dur: 1.0, hits: [0.45], frames: [L(0, 'lock', 'lockD', 11), L(0.25, { $: 'squat', t: -10 }, { $: 'idle', r: -90 }, 4, 14, { af: -1 }), L(0.45, 'stance', dn(), -12, 0), L(1.0, 'stance', dn(), -12, 0, { af: 1 })], aEnd: 'stand', dEnd: 'down' }),
  // fireman's carry family (One More Run legends pack): lift across the shoulders, then o.end = 'throw' (F-5: swing the legs out,
  // face-first), 'knee' (GTS: drop onto a rising knee), 'face' (Shell Shocked / Mic Check: fall forward face-first), 'roll' (Angle Slam)
  fireman: (o = {}) => { const lift = [L(0, 'lock', 'lockD', 11), L(0.28, 'squat', 'bentOver', 8), L(0.62, { $: 'carry', t: 0 }, dn({ r: 92, fh: 20, bh: -20 }), -1, 40)];
    if (o.end === 'throw') return { dur: 1.75, hits: [1.12], frames: [...lift, L(0.88, { $: 'stance', t: -8, fs: 130, fe: 40, bs: 120 }, dn({ r: 130 }), 4, 36, { af: -1 }), L(1.12, 'squat', dn({ r: 90 }), 15, 2, { af: 1 }), L(1.75, 'stance', dn(), 16, 0)], aEnd: 'stand', dEnd: 'down' };
    if (o.end === 'knee') return { dur: 1.8, hits: [1.02], frames: [...lift, L(0.86, { $: 'stance', fs: 90, bs: 80 }, dn({ r: 70 }), 8, 24), L(1.02, 'knee', { $: 'reelF', t: 60 }, 9, 6), L(1.3, 'stance', { $: 'fallBack' }, 12, 0), L(1.8, 'stance', up(), 15, 0)], aEnd: 'stand', dEnd: 'up' };
    if (o.end === 'takeover') return { dur: 1.9, hits: [1.14], aDown: 0.2, frames: [...lift, L(0.84, { $: 'stance', t: -8, fs: 155, fe: 30, bs: 130, be: 40 }, dn({ r: 160 }), 8, 46), L(0.98, { $: 'stance', t: 14, fs: 120, fe: 10, bs: 100, be: 20 }, { $: 'lyingDown', r: 225 }, 16, 30), L(1.14, { $: 'stance', t: 26, n: -10, fs: 70, fe: 10, bs: 60, be: 20 }, { $: 'lyingUp', r: 270 }, 22, 0), L(1.5, { $: 'stance', t: 18 }, { $: 'lyingUp', r: 270 }, 22, 0), L(1.9, 'stance', { $: 'lyingUp', r: 270 }, 22, 0)], aEnd: 'stand', dEnd: 'up' }; // legs swung up and over the front, he lands flat on his back
    if (o.end === 'roll') return { dur: 1.7, hits: [1.05], aDown: 0.45, frames: [...lift, L(0.85, { $: 'fallBack', r: -30 }, up({ r: -40 }), 2, 32), L(1.05, up(), up(), 8, 0), L(1.7, up(), up(), 10, 0)], aEnd: 'down', dEnd: 'up' };
    return { dur: 1.75, hits: [1.0], aDown: o.spin ? 0.5 : 0.35, frames: [...lift, ...(o.spin ? [L(0.82, { $: 'carry' }, dn({ r: 92 }), -1, 40, { af: -1 }), L(0.9, { $: 'carry' }, dn({ r: 92 }), -1, 40, { af: 1 })] : []), L(1.0, { $: 'fallFwd', r: 60 }, dn({ r: 90 }), 12, 3), L(1.75, dn(), dn(), 14, 0)], aEnd: 'down', dEnd: 'down' }; },
  // vertical suplex held upside-down, then driven down into a pinning powerslam (Jackhammer)
  jackhammer: () => ({ dur: 1.9, hits: [1.3], frames: [L(0, 'lock', 'lockD', 11), L(0.3, { $: 'liftHigh', y: 21 }, { $: 'idle', r: 180, y: 20 }, 4, 34), L(0.95, { $: 'liftHigh', y: 22 }, { $: 'idle', r: 180, y: 20 }, 4, 36),
    L(1.12, { $: 'liftHigh', t: 10 }, { $: 'idle', r: 250 }, 8, 30), L(1.3, 'pinCover', up(), 14, 0), L(1.9, 'getup1', up(), 14, 0)], aEnd: 'stand', dEnd: 'up' }),
  rana: () => ({ dur: 1.5, hits: [0.75], aDown: 0.2, frames: [L(0, 'lock', 'lockD', 11), L(0.3, { $: 'tuck' }, 'dazed', 7, 0, { ay: 22 }), L(0.55, { $: 'tuck', r: -160 }, { $: 'idle', r: -90 }, 6, 10, { ay: 18 }), L(0.75, up(), { $: 'lyingUp', r: -260 }, -10, 0, { ay: 0 }), L(1.5, 'getup1', up(), -12, 0)], aEnd: 'stand', dEnd: 'up' }),
};
// ---------- ground grapples & submissions (pair, defender lying) ----------
const SUB = {
  armbar: { a: up({ fh: 70, bh: 90, fs: 150 }), d: up({ fs: 100 }), dx: 4 },
  crab: { a: { $: 'squat', t: -16, fs: 80, fe: -20, bs: 70 }, d: dn({ fh: -60, bh: -60, fk: 0, bk: 0 }), dx: 10 },
  figure4: { a: up({ fh: 60, fk: -40, bh: 40 }), d: up({ fh: 30, fk: -30 }), dx: 10, ay: 0 },
  sleeper: { a: { $: 'kneel', fs: 80, fe: 110, bs: 80, be: 100 }, d: { $: 'sitting', t: -10, n: 20 }, dx: 5, df: 1 },
  camel: { a: { $: 'sitting', t: -20, fs: 60, fe: 60, bs: 60, be: 70, y: 9 }, d: dn({ t: -40, r: 70 }), dx: 2, df: 1 },
  stf: { a: dn({ fs: 100, fe: 100, fh: 20 }), d: dn({ n: -30 }), dx: 6 },
  crossface: { a: up({ fs: 130, fe: 80, fh: 40 }), d: dn({ n: -30, r: 80 }), dx: 4 },
  anklelock: { a: { $: 'sitting', fs: 70, fe: 90, bs: 70, be: 100, t: -20 }, d: dn({ bh: -40, bk: -20 }), dx: 12 },
  leglock: { a: up({ fh: 50, fk: -50, fs: 60 }), d: up({ fh: 30 }), dx: 12 },
  choke: { a: { $: 'kneel', fs: 70, fe: 80, bs: 70, be: 80, t: 30 }, d: up({ n: 10 }), dx: 4 },
  dragon: { a: { $: 'sitting', fs: 150, fe: 60, t: -20 }, d: { $: 'sitting', n: -40, t: -30 }, dx: 5, df: 1 },
  anaconda: { a: up({ fs: 150, fe: 70, bs: 130, be: 80, fh: 50, fk: -60 }), d: up({ r: -70, n: 20, fs: 120 }), dx: 3 },
  stretch: { a: { $: 'stance', t: 6, fs: 70, fe: 0, bs: 80, be: 0 }, d: up({ r: -40, y: 12, fh: 40 }), dx: 10 },
};
// ---------- dives (engine-driven arc + pose by phase) ----------
export const DIVES = {
  elbowDrop: { pose: [{ $: 'elbow', y: 20 }, { $: 'lyingDown', fs: 100, fe: 140 }], spin: 0, aDown: 1.3 },
  headbutt: { pose: [{ $: 'dive' }, { $: 'lyingDown' }], spin: 0, aDown: 1.6, selfDmg: 4 },
  splash: { pose: [{ $: 'spread', r: 60 }, { $: 'lyingDown' }], spin: 0, aDown: 1.1 },
  frogSplash: { pose: [{ $: 'tuck', r: 40 }, { $: 'spread', r: 90 }], spin: 0, aDown: 1.1 },
  moonsault: { pose: [{ $: 'tuck', r: 0 }, { $: 'lyingDown' }], spin: -360, startBack: true, aDown: 1.2 },
  senton: { pose: [{ $: 'tuck', r: 0 }, { $: 'lyingUp' }], spin: 180, aDown: 1.2 },
  legDrop: { pose: [{ $: 'sitting', y: 10 }, { $: 'sitting' }], spin: 0, aDown: 1.0 },
  starPress: { pose: [{ $: 'tuck' }, { $: 'spread', r: 90 }], spin: 360, aDown: 1.2 },
  fourFifty: { pose: [{ $: 'tuck' }, { $: 'spread', r: 90 }], spin: 450 - 90, aDown: 1.3 },
  corkscrew: { pose: [{ $: 'tuck' }, { $: 'lyingDown' }], spin: -720, startBack: true, aDown: 1.4 },
  kneeDrop: { pose: [{ $: 'knee' }, { $: 'kneel' }], spin: 0, aDown: 0 },
  stomp: { pose: [{ $: 'stomp' }, { $: 'stompDown' }], spin: 0, aDown: 0 },
  missile: { pose: [{ $: 'squat' }, { $: 'dropkick' }], spin: 0, aDown: 0.8, standing: true },
  crossbody: { pose: [{ $: 'spread', r: 40 }, { $: 'spread', r: 90 }], spin: 0, aDown: 0.8, standing: true },
  axe: { pose: [{ $: 'liftHigh' }, { $: 'swing' }], spin: 0, aDown: 0, standing: true },
  clothes: { pose: [{ $: 'lariat' }, { $: 'lariat' }], spin: 0, aDown: 0, standing: true },
  tope: { pose: [{ $: 'spear' }, { $: 'dive' }], spin: 0, aDown: 1.2, standing: true, low: true },
  plancha: { pose: [{ $: 'spread', r: 40 }, { $: 'spread', r: 90 }], spin: 0, aDown: 1.0, standing: true },
  outMoon: { pose: [{ $: 'tuck' }, { $: 'lyingDown' }], spin: -360, startBack: true, aDown: 1.0, standing: true },
};
export const TAUNTS = {
  raise: [L(0, 'idle'), L(0.4, 'taunt1'), L(1.4, 'taunt1'), L(1.8, 'idle')],
  flex: [L(0, 'idle'), L(0.4, 'taunt2'), L(1.4, { $: 'taunt2', t: 6 }), L(1.8, 'idle')],
  point: [L(0, 'idle'), L(0.3, 'taunt3'), L(1.3, 'taunt3'), L(1.7, 'idle')],
  crowd: [L(0, 'idle'), L(0.3, { $: 'taunt1', bs: 20, fe: 90 }), L(1.4, { $: 'taunt1', bs: 20, fe: 100, n: 10 }), L(1.8, 'idle')],
  strut: [L(0, 'idle'), L(0.25, { $: 'stance', t: -14, fs: 60, bs: 40, fh: 22, bh: -10 }), L(0.6, { $: 'stance', t: -14, fs: 40, bs: 60, fh: -6, bh: 18 }), L(0.95, { $: 'stance', t: -14, fs: 60, bs: 40, fh: 22, bh: -10 }), L(1.3, { $: 'taunt1', t: -16 }), L(1.8, 'idle')],
  thumbs: [L(0, 'idle'), L(0.3, { $: 'taunt3', fs: 120, fe: -30, bs: 100, be: -60 }), L(1.1, { $: 'taunt3', fs: 120, fe: -30, bs: 100, be: -60, n: 6 }), L(1.6, 'idle')],
  fistpump: [L(0, 'idle'), L(0.25, { $: 'taunt1', fs: 170, bs: 20, be: 90 }), L(0.5, { $: 'stance', fs: 110, fe: 90 }), L(0.75, { $: 'taunt1', fs: 170, bs: 20, be: 90 }), L(1.0, { $: 'stance', fs: 110, fe: 90 }), L(1.25, { $: 'taunt1', fs: 175, bs: 20, be: 90 }), L(1.7, 'idle')],
  roar: [L(0, 'idle'), L(0.3, { $: 'taunt2', t: 14, n: 12 }), L(1.3, { $: 'taunt2', t: 18, n: 16 }), L(1.7, 'idle')],
  belt: [L(0, 'idle'), L(0.3, { $: 'taunt2', fe: -40, be: -120 }), L(1.4, { $: 'taunt2', fe: -40, be: -120 }), L(1.8, 'idle')],
};

// ---------- real-finisher templates (2026-12-29: moves the real packs needed that had no close match; built from existing poses) ----------
Object.assign(G, {
  // short-arm lariat: hold the wrist, yank the opponent in, lariat (Rainmaker family)
  shortLariat: () => ({ dur: 1.45, hits: [0.72], frames: [L(0, 'lock', 'lockD', 11), L(0.25, { $: 'reach', bs: 90, be: 0, t: -6 }, { $: 'reel', t: 10 }, 15), L(0.48, { $: 'reach', bs: 60, be: 10, t: 4 }, { $: 'stance', t: 20 }, 9, 0, { af: -1 }),
    L(0.6, { $: 'lariat', fs: -40 }, { $: 'reelF' }, 8, 0, { af: 1 }), L(0.72, 'lariat', { $: 'idle', r: -120 }, 9, 14), L(0.95, { $: 'lariat', t: 10 }, up({ r: -40 }), 12, 4), L(1.45, 'stance', up(), 14, 0)], aEnd: 'stand', dEnd: 'up' }),
  // sunset-flip powerbomb (Code Red): leap over, roll through, the opponent folded onto the shoulders for the pin
  sunsetBomb: () => ({ dur: 1.7, hits: [0.85], aDown: 0.6, frames: [L(0, 'lock', 'lockD', 11), L(0.3, { $: 'tuck', r: -60 }, 'dazed', 6, 0, { ay: 26 }), L(0.55, { $: 'tuck', r: -200 }, { $: 'idle', r: -60 }, 0, 6, { ay: 14 }),
    L(0.85, { $: 'lyingUp', fh: 70 }, { $: 'lyingUp', r: -40, fh: 80, bh: 80 }, -8, 4, { ay: 0 }), L(1.3, { $: 'pinCover' }, { $: 'lyingUp', fh: 60, bh: 60 }, -8, 0), L(1.7, 'getup1', up(), -10, 0)], aEnd: 'stand', dEnd: 'up' }),
  // electric chair driver: up on the shoulders, flipped over, sit-out spike (One-Winged Angel family)
  chairDriver: () => ({ dur: 1.8, hits: [1.15], aDown: 0.5, frames: [L(0, 'lock', 'lockD', 11), L(0.3, 'squat', 'bentOver', 8), L(0.62, 'liftHigh', { $: 'sitting', r: 10, y: 6 }, 2, 36), L(0.85, 'liftHigh', { $: 'idle', r: 150 }, 8, 40),
    L(1.15, 'sitting', { $: 'idle', r: 175 }, 10, 12), L(1.4, 'sitting', up(), 12, 0), L(1.8, 'getup1', up(), 12, 0)], aEnd: 'sit', dEnd: 'up' }),
  // spin-out powerbomb (Honor the Legacy Pack: The Prototype's Protobomb): up into powerbomb position, a half turn, thrown down beside him
  spinoutBomb: () => ({ dur: 1.75, hits: [1.12], frames: [L(0, 'lock', 'lockD', 11), L(0.3, 'squat', 'bentOver', 9), L(0.68, 'liftHigh', { $: 'sitting', r: -10, y: 8 }, 6, 32),
    L(0.9, { $: 'liftHigh', t: -10 }, { $: 'sitting', r: -70, y: 8 }, 2, 30, { af: -1 }), L(1.12, { $: 'squat', t: -6 }, up(), -15, 0), L(1.75, 'stance', up(), -15, 0)], aEnd: 'stand', dEnd: 'up' }),
  // spinning side slam (Total Nonstop Pack, Abyss's Black Hole Slam): scooped up side-on, a full turn with him across the chest, then
  // driven down onto his back with the big man's weight on top
  spinSideSlam: () => ({ dur: 1.75, hits: [1.05], aDown: 0.35, frames: [L(0, 'lock', 'lockD', 11), L(0.28, 'liftChest', up({ r: -90 }), 4, 22), L(0.46, { $: 'liftChest', t: -6 }, up({ r: -95 }), 4, 26, { af: -1 }),
    L(0.64, 'liftChest', up({ r: -90 }), 4, 26, { af: 1 }), L(0.82, { $: 'liftChest', t: -6 }, up({ r: -95 }), 4, 24, { af: -1 }), L(1.05, 'pinCover', up(), 10, 0, { af: 1 }), L(1.75, 'getup1', up(), 12, 0)], aEnd: 'stand', dEnd: 'up' }),
  // sitout Argentine backbreaker rack drop (Abyss's Shock Treatment): hoisted face-up across the shoulders, then the big man sits
  // down hard and drops him on his back
  rackDrop: () => ({ dur: 1.8, hits: [1.08], aDown: 0.5, frames: [L(0, 'lock', 'lockD', 11), L(0.28, 'squat', 'bentOver', 8), L(0.62, { $: 'carry', t: 0 }, up({ r: -92, fh: 20, bh: -20 }), -1, 40),
    L(0.86, { $: 'carry', t: 4 }, up({ r: -92, fh: 30, bh: -30 }), -1, 41), L(1.08, 'sitting', up({ r: -20 }), 4, 6), L(1.4, 'sitting', up(), 8, 0), L(1.8, 'getup1', up(), 10, 0)], aEnd: 'sit', dEnd: 'up' }),
  // three rolling vertical suplexes (Honor the Legacy Pack: Eddie Guerrero's Three Amigos): lift, drop, roll up holding on, twice more
  amigos: () => { const fr = []; for (let i = 0; i < 3; i++) { const t0 = i * 0.95; fr.push(L(t0, 'lock', 'lockD', 11), L(t0 + 0.25, { $: 'liftHigh', y: 21 }, { $: 'idle', r: 180, y: 20 }, 4, 34), L(t0 + 0.6, up({ y: 5 }), { $: 'lyingUp', r: 270 }, -16, 0), L(t0 + 0.85, { $: 'squat', t: -8 }, up({ r: -40 }), -4, 6)); }
    fr.push(L(3.05, 'stance', up(), -14, 0)); return { dur: 3.1, hits: [0.6, 1.55, 2.5], aDown: 0.2, frames: fr, aEnd: 'stand', dEnd: 'up' }; },
  // package piledriver: legs hooked under the arms, flipped up, kneeling spike
  packageDriver: () => ({ dur: 1.75, hits: [1.05], aDown: 0.5, frames: [L(0, 'lock', 'lockD', 11), L(0.3, 'squat', { $: 'bentOver', fh: 30, bh: 30 }, 9), L(0.65, 'carry', { $: 'idle', r: 180, fh: 120, fk: -150, bh: 115, bk: -150 }, 6, 34),
    L(0.85, { $: 'carry', y: 26 }, { $: 'idle', r: 180, fh: 120, fk: -150, bh: 115, bk: -150 }, 6, 38), L(1.05, 'kneelBoth', { $: 'idle', r: 180, fh: 110, fk: -140, bh: 110, bk: -140 }, 6, 20), L(1.35, 'kneelBoth', up(), 10, 0), L(1.75, 'getup1', up(), 10, 0)], aEnd: 'sit', dEnd: 'up' }),
});
// curb stomp: leap and drive the foot onto the downed opponent's head
// Rolling Thunder (Phase 5): a forward roll across the ring, spring up off the roll and a flipping senton onto the downed man
// (backs off a couple of steps first so the roll has room — no teleport)
GS.rollingThunder = () => ({ dur: 2.15, hits: [1.4], aDown: 0.7, frames: [L(0, 'stance', up(), 10, 0, { ax: 0 }), L(0.18, { $: 'stance', fh: -20, bh: 20 }, null, 10, 0, { ax: -12 }), L(0.36, { $: 'stance', fh: 20, bh: -20 }, null, 10, 0, { ax: -24 }), L(0.46, 'squat', null, 10, 0, { ax: -23 }),
  L(0.62, { $: 'tuck', r: -120, y: 8 }, null, 10, 0, { ax: -19 }), L(0.8, { $: 'tuck', r: -300, y: 8 }, null, 10, 0, { ax: -13 }), L(0.9, { $: 'squat', r: -360 }, null, 10, 0, { ax: -10 }),
  L(1.1, { $: 'tuck', r: -390, y: 14 }, null, 10, 0, { ax: -6, ay: 28 }), L(1.28, { $: 'tuck', r: -425 }, null, 10, 0, { ax: -2, ay: 14 }), L(1.4, { $: 'lyingUp', r: -450, y: 6 }, null, 10, 0, { ax: 0, ay: 0 }), L(2.15, { $: 'lyingUp', r: -450 }, null, 10, 0, { ax: 0 })] });
GS.curbStomp = () => ({ dur: 0.95, hits: [0.45], frames: [L(0, 'stance', dn(), 9), L(0.2, { $: 'squat' }, null, 9), L(0.32, { $: 'stomp', y: 26 }, null, 8), L(0.45, 'stompDown', null, 8), L(0.95, 'stance', null, 9)] });
// Phase 5 aerial set: proper leg-drop pose, springboards (rope step first — Match.updSpring), corkscrew plancha, shooting star
DIVES.legDrop = { pose: [{ $: 'legDropAir', y: 10 }, { $: 'sitting' }], spin: 0, aDown: 1.0 };
DIVES.springMoon = { pose: [{ $: 'tuck', r: 0 }, { $: 'lyingDown' }], spin: -360, startBack: true, aDown: 1.0, spring: true };
DIVES.springBody = { pose: [{ $: 'spread', r: 40 }, { $: 'spread', r: 90 }], spin: 0, aDown: 0.8, standing: true, spring: true };
DIVES.springDK = { pose: [{ $: 'squat' }, { $: 'dropkick' }], spin: 0, aDown: 0.8, standing: true, spring: true };
DIVES.spring450 = { pose: [{ $: 'tuck' }, { $: 'spread', r: 90 }], spin: 360, aDown: 1.2, spring: true };
DIVES.springLeg = { pose: [{ $: 'legDropAir', y: 10 }, { $: 'sitting' }], spin: 0, aDown: 1.0, spring: true };
DIVES.springTope = { pose: [{ $: 'ropeStep' }, { $: 'spread', r: 85 }], spin: 0, aDown: 1.0, standing: true, spring: true, any: true }; // Air Sabu: off the top rope over to the floor
DIVES.corkPlancha = { pose: [{ $: 'spread', r: 40 }, { $: 'spread', r: 90 }], spin: 360, aDown: 1.1, standing: true, any: true };
DIVES.shootingStar = { pose: [{ $: 'tuck' }, { $: 'spread', r: 90 }], spin: -360, startBack: true, aDown: 1.3 };
DIVES.swanton450 = { pose: [{ $: 'tuck' }, { $: 'lyingUp' }], spin: 540, aDown: 1.4 };
DIVES.sixThirty = { pose: [{ $: 'tuck' }, { $: 'lyingUp' }], spin: 630, aDown: 1.5 };

// ---------- the library ----------
// [id, name, category, tier(1 weak,2 medium,3 strong,4 finisher-class), template, damage, part, extra]
const M = [];
const add = (id, name, cat, tier, tpl, dmg, part, x = {}) => M.push(Object.assign({ id, name, cat, tier, tpl, dmg, part }, x));
// standing strikes
add('jab', 'Jab', 'strike', 1, ['punch', 0.85], 3, 'head');
add('punch', 'Punch', 'strike', 1, ['punch', 1], 4, 'head');
add('forearm', 'Forearm Smash', 'strike', 1, ['forearm', 1], 5, 'head');
add('chop', 'Knife-Edge Chop', 'strike', 1, ['chop', 1], 5, 'body');
add('palm', 'Palm Strike', 'strike', 1, ['punch', 1.05], 5, 'head');
add('elbowStrike', 'Elbow Strike', 'strike', 2, ['elbow', 1], 7, 'head');
add('uppercut', 'European Uppercut', 'strike', 2, ['uppercut', 1], 7, 'head');
add('headbuttS', 'Headbutt', 'strike', 2, ['headbutt', 1], 7, 'head', { selfDmg: 1 });
add('toeKick', 'Toe Kick', 'strike', 1, ['kick', 0.85], 4, 'body');
add('lowKick', 'Low Kick', 'strike', 1, ['lowKick', 1], 4, 'legs');
add('frontKick', 'Front Kick', 'strike', 2, ['kick', 1], 7, 'body');
add('midKick', 'Middle Kick', 'strike', 2, ['kick', 1.05], 8, 'body');
add('highKick', 'High Kick', 'strike', 3, ['highKick', 1], 11, 'head', { knock: 1 });
add('spinKick', 'Spinning Heel Kick', 'strike', 3, ['spinKick', 1], 11, 'head', { knock: 1 });
add('superkick', 'Super Kick', 'strike', 3, ['bigBoot', 0.9], 13, 'head', { knock: 1 });
add('bigBoot', 'Big Boot', 'strike', 3, ['bigBoot', 1.05], 12, 'head', { knock: 1 });
add('dropkickS', 'Dropkick', 'strike', 2, ['dropkick', 1], 9, 'body', { knock: 1 });
add('enzuigiri', 'Enzuigiri', 'strike', 3, ['enzuigiri', 1], 12, 'head', { knock: 1 });
add('discus', 'Discus Lariat', 'strike', 3, ['spinKick', 1.1], 13, 'head', { knock: 1 });
add('kneeStrike', 'Knee Lift', 'strike', 2, ['kneeStrike', 1], 8, 'body');
add('slapS', 'Open Hand Slap', 'strike', 1, ['chop', 0.9], 3, 'head');
add('rollingElbow', 'Rolling Elbow', 'strike', 3, ['spinKick', 0.95], 12, 'head', { knock: 1 });
// front grapples
add('shove', 'Shove Away', 'grapple', 1, ['shove'], 2, 'body');
add('gutKnees', 'Knees to the Gut', 'grapple', 1, ['knees'], 6, 'body');
add('chopChain', 'Chop & Punch Combo', 'grapple', 1, ['whipChain'], 6, 'head');
add('headlock', 'Side Headlock', 'grapple', 1, ['hold', { a: { $: 'lock', fs: 70, fe: 100, t: 10 }, d: { $: 'bentOver', t: 60 }, dx: 5, df: 1 }], 5, 'head');
add('bearhug', 'Bear Hug', 'grapple', 2, ['hold', { a: { $: 'liftChest', fs: 80, fe: 80 }, d: { $: 'idle', n: -30, t: -20 }, dx: 5 }], 7, 'body');
add('snapmare', 'Snapmare', 'grapple', 1, ['snapmare'], 4, 'head');
add('hiptoss', 'Hip Toss', 'grapple', 1, ['hiptoss'], 5, 'body');
add('armDrag', 'Arm Drag', 'grapple', 1, ['armDrag'], 5, 'arms');
add('bodySlam', 'Body Slam', 'grapple', 2, ['slam'], 8, 'body');
add('scoopSlam', 'Scoop Slam', 'grapple', 2, ['slam'], 8, 'body');
add('powerslam', 'Powerslam', 'grapple', 2, ['slam', { fall: 1 }], 10, 'body');
add('suplex', 'Vertical Suplex', 'grapple', 2, ['suplex'], 9, 'body');
add('snapSuplex', 'Snap Suplex', 'grapple', 2, ['suplex', { speed: 0.8 }], 8, 'body');
add('delayedSuplex', 'Delayed Vertical Suplex', 'grapple', 3, ['suplex', { hold: 1.2 }], 12, 'body');
add('brainbuster', 'Brainbuster', 'grapple', 3, ['suplex', { hold: 0.3, land: 200, ldx: -6, headDrop: 1 }], 14, 'head');
add('fishermanBuster', 'Fisherman Buster', 'grapple', 3, ['suplex', { land: 210, ldx: -8, headDrop: 1 }], 13, 'head');
add('fallaway', 'Fallaway Slam', 'grapple', 2, ['throwFar', { dist: -26 }], 10, 'body');
add('bellyToBelly', 'Belly-to-Belly Throw', 'grapple', 3, ['throwFar', { dist: -32 }], 12, 'body');
add('exploder', 'Exploder Suplex', 'grapple', 3, ['throwFar', { dist: -36 }], 13, 'body');
add('northernLights', 'Northern Lights Suplex', 'grapple', 2, ['suplex', { bridge: 1 }], 9, 'body', { pin: 1 });
add('ddt', 'DDT', 'grapple', 2, ['ddt'], 10, 'head');
add('jumpingDDT', 'Jumping DDT', 'grapple', 3, ['ddt', { jump: 1 }], 12, 'head');
add('neckbreaker', 'Neckbreaker', 'grapple', 2, ['neckbreaker'], 8, 'head');
add('jumpNeck', 'Jumping Neckbreaker', 'grapple', 2, ['neckbreaker', { lie: 1 }], 9, 'head');
add('backbreaker', 'Backbreaker', 'grapple', 2, ['backbreaker'], 9, 'body');
add('powerbomb', 'Powerbomb', 'grapple', 3, ['powerbomb'], 14, 'body');
add('sitoutBomb', 'Sitout Powerbomb', 'grapple', 3, ['powerbomb', { sit: 1 }], 15, 'body', { pin: 1 });
add('highBomb', 'Elevated Powerbomb', 'grapple', 4, ['powerbomb', { high: 1 }], 17, 'body');
add('piledriver', 'Piledriver', 'grapple', 4, ['piledriver'], 17, 'head');
add('kneelDriver', 'Kneeling Piledriver', 'grapple', 4, ['piledriver', { kneel: 1 }], 18, 'head');
add('facebuster', 'Fireman Facebuster', 'grapple', 3, ['facebuster'], 12, 'head');
add('chokeslam', 'Chokeslam', 'grapple', 3, ['chokeslam'], 14, 'body');
add('spinebuster', 'Spinebuster', 'grapple', 3, ['spinebuster'], 12, 'body');
add('stunner', 'Jaw Stunner', 'grapple', 3, ['stunner'], 13, 'head');
add('sideSlam', 'Side Slam', 'grapple', 2, ['sideslam'], 9, 'body');
add('uranage', 'Uranage Drop', 'grapple', 3, ['sideslam'], 12, 'body');
add('giantSwing', 'Giant Swing', 'grapple', 3, ['giantSwing'], 11, 'legs');
add('frontRana', 'Frankensteiner', 'grapple', 3, ['rana'], 12, 'head');
add('vertebreaker', 'Spike Driver', 'grapple', 4, ['piledriver', {}], 19, 'head');
add('cobraHold', 'Cobra Twist', 'grapple', 2, ['hold', { a: { $: 'lock', t: -10, fs: 110 }, d: { $: 'reel', t: -30 }, dx: 4, df: 1 }], 8, 'body');
add('guillotine', 'Standing Guillotine', 'grapple', 3, ['hold', { a: { $: 'lock', t: -20, fs: 90, fe: 120 }, d: { $: 'bentOver', t: 85 }, dx: 6 }], 11, 'head');
add('superSuplex', 'Ultimate Suplex', 'grapple', 4, ['suplex', { hold: 0.6, land: 200, ldx: -10, headDrop: 1 }], 18, 'head');
add('deathValley', 'Shoulder Driver', 'grapple', 4, ['facebuster'], 17, 'head');
add('tigerBomb', 'Double Arm Bomb', 'grapple', 4, ['powerbomb', { high: 1, sit: 1 }], 18, 'body', { pin: 1 });
// back grapples
add('backRake', 'Back Rake', 'back', 1, ['hold', { a: { $: 'lock', fs: 100 }, d: 'reelF', dx: 7, df: 1 }], 4, 'body');
add('schoolboy', 'Schoolboy Roll-up', 'back', 1, ['german', { rot: -120 }], 3, 'body', { pin: 1, quickPin: 1 });
add('backSuplex', 'Back Suplex', 'back', 2, ['german', { rot: -180 }], 9, 'body');
add('german', 'German Suplex', 'back', 3, ['german'], 12, 'head');
add('germanHold', 'Bridging German Suplex', 'back', 4, ['german', { bridge: 1 }], 13, 'head', { pin: 1 });
add('dragonSuplex', 'Full Nelson Suplex', 'back', 4, ['german', { bridge: 1, rot: -210 }], 15, 'head', { pin: 1 });
add('atomicDrop', 'Atomic Drop', 'back', 2, ['backbreaker'], 8, 'body');
add('sleeperS', 'Sleeper Hold', 'back', 2, ['hold', { a: { $: 'lock', fs: 110, fe: 120 }, d: { $: 'dazed', n: 20 }, dx: 5, df: 1 }], 8, 'head');
add('reverseDDT', 'Reverse DDT', 'back', 3, ['neckbreaker', { lie: 1 }], 12, 'head');
add('backCracker', 'Back Cracker', 'back', 3, ['neckbreaker', { lie: 1 }], 12, 'body');
add('olympicSlam', 'Rolling Back Slam', 'back', 3, ['sideslam'], 12, 'body');
// running strikes / grapples
add('runLariat', 'Running Lariat', 'runStrike', 3, ['lariat', 1], 12, 'head', { knock: 1 });
add('runElbow', 'Running Elbow', 'runStrike', 2, ['elbow', 1], 9, 'head', { knock: 1 });
add('shoulderTackle', 'Shoulder Tackle', 'runStrike', 2, ['tackle', 1], 8, 'body', { knock: 1 });
add('runKnee', 'Running Knee', 'runStrike', 3, ['jumpKnee', 1], 13, 'head', { knock: 1 });
add('runBoot', 'Running Big Boot', 'runStrike', 3, ['bigBoot', 1], 12, 'head', { knock: 1 });
add('spear', 'Spear', 'runStrike', 4, ['spear', 1], 15, 'body', { knock: 1 });
add('runCrossbody', 'Running Crossbody', 'runStrike', 2, ['crossbody', 1], 9, 'body', { knock: 1, pin: 1 });
add('runDropkick', 'Running Dropkick', 'runStrike', 2, ['dropkick', 0.95], 10, 'head', { knock: 1 });
add('bulldog', 'Running Bulldog', 'runGrapple', 2, ['ddt', { jump: 1 }], 10, 'head');
add('runDDT', 'Running DDT', 'runGrapple', 3, ['ddt', { jump: 1 }], 12, 'head');
add('runRana', 'Running Frankensteiner', 'runGrapple', 3, ['rana'], 12, 'head');
add('runPowerslam', 'Running Powerslam', 'runGrapple', 3, ['slam', { fall: 1 }], 12, 'body', { pin: 1 });
add('runNeck', 'Running Neckbreaker', 'runGrapple', 2, ['neckbreaker', { lie: 1 }], 10, 'head');
add('runCutter', 'Running Cutter', 'runGrapple', 4, ['stunner'], 15, 'head');
// counters vs running opponent
add('backBodyDrop', 'Back Body Drop', 'counterRun', 2, ['hiptoss', { far: -18 }], 9, 'body');
add('dropToehold', 'Drop Toehold', 'counterRun', 1, ['armDrag'], 5, 'legs');
add('catchSlam', 'Catch Powerslam', 'counterRun', 3, ['slam', { fall: 1 }], 12, 'body');
add('catchSpine', 'Catch Spinebuster', 'counterRun', 3, ['spinebuster'], 12, 'body');
add('flapjack', 'Flapjack', 'counterRun', 2, ['facebuster'], 10, 'head');
add('catchSidewalk', 'Sidewalk Slam', 'counterRun', 2, ['sideslam'], 10, 'body');
add('catchArmDrag', 'Arm Drag Takeover', 'counterRun', 1, ['armDrag'], 5, 'arms');
// corner
add('cornerChops', 'Corner Chops', 'corner', 1, ['whipChain'], 7, 'body');
add('cornerPunches', 'Mounted Punches', 'corner', 2, ['knees'], 9, 'head');
add('cornerShoulders', 'Corner Shoulder Thrusts', 'corner', 2, ['knees'], 9, 'body');
add('cornerSuplex', 'Turnbuckle Throw', 'corner', 3, ['throwFar', { dist: -34 }], 13, 'body');
add('cornerBomb', 'Turnbuckle Powerbomb', 'corner', 4, ['powerbomb', { high: 1 }], 16, 'body');
add('cornerSplash', 'Corner Splash', 'cornerRun', 2, ['crossbody', 0.9], 9, 'body');
add('cornerKnee', 'Corner Running Knee', 'cornerRun', 3, ['jumpKnee', 1], 12, 'head');
add('cornerDropkick', 'Corner Dropkick', 'cornerRun', 3, ['dropkick', 1], 12, 'head');
add('cornerLariat', 'Corner Lariat', 'cornerRun', 2, ['lariat', 1], 10, 'head');
add('cornerSpear', 'Corner Spear', 'cornerRun', 3, ['spear', 1], 13, 'body');
// top-rope grapple (opponent on the turnbuckle)
add('superplex', 'Superplex', 'topGrapple', 4, ['suplex', { hold: 0.2 }], 18, 'body', { fromTop: 1 });
add('topRana', 'Top-Rope Frankensteiner', 'topGrapple', 4, ['rana'], 17, 'head', { fromTop: 1 });
add('avalancheBomb', 'Avalanche Powerbomb', 'topGrapple', 4, ['powerbomb', { high: 1 }], 19, 'body', { fromTop: 1 });
// ground (defender lying)
add('stomp', 'Stomp', 'groundStrike', 1, ['stomp'], 4, 'body', { side: 'any' });
add('stomps', 'Mudhole Stomps', 'groundStrike', 2, ['stomps'], 8, 'body', { side: 'any' });
add('elbowDropG', 'Elbow Drop', 'groundStrike', 2, ['elbowDrop'], 8, 'head', { side: 'head' });
add('kneeDropG', 'Knee Drop', 'groundStrike', 2, ['kneeDrop'], 8, 'head', { side: 'head' });
add('legDropG', 'Leg Drop', 'groundStrike', 2, ['legDrop'], 9, 'head', { side: 'any' });
add('groundPunch', 'Ground Punches', 'groundStrike', 1, ['groundPunch'], 7, 'head', { side: 'head' });
add('sentonG', 'Senton', 'groundStrike', 2, ['senton'], 9, 'body', { side: 'any' });
add('splashG', 'Body Splash', 'groundStrike', 2, ['splash'], 9, 'body', { side: 'any' });
add('soccerKick', 'Soccer Kick', 'groundStrike', 3, ['soccerKick'], 11, 'head', { side: 'head' });
add('legStomp', 'Leg Stomp', 'groundStrike', 1, ['legStomp'], 5, 'legs', { side: 'legs' });
add('liftUp', 'Lift Opponent Up', 'groundGrapple', 1, 'liftUp', 0, 'body', { side: 'any' });
add('rollUp', 'Roll Over', 'groundGrapple', 1, 'rollOver', 0, 'body', { side: 'any' });
// submissions
const subs = [['armbar', 'Cross Armbreaker', 'arms', 'armbar', 'head'], ['bostonCrab', 'Boston Crab', 'legs', 'crab', 'legs'], ['halfCrab', 'Half Crab', 'legs', 'crab', 'legs'], ['figureFour', 'Figure-Four Leglock', 'legs', 'figure4', 'legs'],
  ['sleeperG', 'Seated Sleeper', 'head', 'sleeper', 'head'], ['camelClutch', 'Camel Clutch', 'body', 'camel', 'head'], ['stf', 'Stepover Facelock', 'head', 'stf', 'head'], ['crossface', 'Crossface', 'head', 'crossface', 'head'],
  ['ankleLock', 'Ankle Lock', 'legs', 'anklelock', 'legs'], ['kneebar', 'Kneebar', 'legs', 'leglock', 'legs'], ['heelHook', 'Heel Hook', 'legs', 'anklelock', 'legs'], ['triangle', 'Triangle Choke', 'head', 'choke', 'head'],
  ['rearChoke', 'Rear Naked Choke', 'head', 'sleeper', 'head'], ['dragonSleeper', 'Dragon Sleeper', 'head', 'dragon', 'head'], ['scorpionLock', 'Scorpion Leglock', 'legs', 'crab', 'legs'], ['abdominal', 'Abdominal Stretch', 'body', 'stretch', 'any'],
  ['armTriangle', 'Arm Triangle', 'head', 'choke', 'head'], ['indianDeath', 'Indian Deathlock', 'legs', 'figure4', 'legs'], ['octopus', 'Octopus Stretch', 'body', 'stretch', 'any'], ['crippler', 'Crossface Crippler', 'head', 'camel', 'head'],
  ['kimura', 'Kimura Lock', 'arms', 'armbar', 'head'], ['texasCloverleaf', 'Cloverleaf', 'legs', 'crab', 'legs']];
for (const [id, name, part, pose, side] of subs) add(id, name, 'sub', id === 'abdominal' || id === 'halfCrab' ? 2 : 3, ['sub', pose], 3, part, { side, sub: pose });
// top rope dives
const dives = [['diveElbow', 'Diving Elbow Drop', 'elbowDrop', 13, 'head'], ['diveHeadbutt', 'Diving Headbutt', 'headbutt', 15, 'head'], ['diveSplash', 'Diving Splash', 'splash', 14, 'body'], ['frogSplash', 'Frog Splash', 'frogSplash', 15, 'body'],
  ['moonsault', 'Moonsault', 'moonsault', 15, 'body'], ['swanton', 'Senton Bomb', 'senton', 15, 'body'], ['diveLegDrop', 'Top-Rope Leg Drop', 'legDrop', 13, 'head'], ['starPress', 'Star Press', 'starPress', 17, 'body'],
  ['fourFifty', '450 Splash', 'fourFifty', 18, 'body'], ['corkscrew', 'Corkscrew Moonsault', 'corkscrew', 18, 'body'], ['diveKnee', 'Diving Knee Drop', 'kneeDrop', 14, 'head'], ['diveStomp', 'Double Foot Stomp', 'stomp', 15, 'body']];
for (const [id, name, d, dmg, part] of dives) add(id, name, 'topDown', dmg >= 17 ? 4 : 3, ['dive', d], dmg, part, { dive: d });
const sdives = [['missileDK', 'Missile Dropkick', 'missile', 13, 'head'], ['diveCrossbody', 'Diving Crossbody', 'crossbody', 11, 'body'], ['axeHandle', 'Double Axe Handle', 'axe', 10, 'head'], ['diveLariat', 'Diving Lariat', 'clothes', 12, 'head']];
for (const [id, name, d, dmg, part] of sdives) add(id, name, 'topStand', 3, ['dive', d], dmg, part, { dive: d });
const odives = [['tope', 'Tope Suicida', 'tope', 12, 'body'], ['plancha', 'Plancha', 'plancha', 11, 'body'], ['outMoonsault', 'Springboard Moonsault to the Floor', 'outMoon', 14, 'body'], ['topeCon', 'Somersault Dive', 'outMoon', 13, 'body']];
for (const [id, name, d, dmg, part] of odives) add(id, name, 'outsideDive', 3, ['dive', d], dmg, part, { dive: d });
// taunts
for (const [id, name, k] of [['tRaise', 'Arms Raised', 'raise'], ['tFlex', 'Double Biceps', 'flex'], ['tPoint', 'Point to the Crowd', 'point'], ['tCrowd', 'Cup the Ear', 'crowd'], ['tBelt', 'Belt Gesture', 'belt']]) add(id, name, 'taunt', 0, ['taunt', k], 0, 'body');

// ---- One More Run legends pack (2026-12-29): real finishers/signatures of the legends that had no close match in the library.
// Animations are built from the existing templates/poses above (fireman's carry + Jackhammer templates added for them).
add('f5', 'F-5', 'grapple', 4, ['fireman', { end: 'throw' }], 18, 'head');
add('gts', 'GTS (Go To Sleep)', 'grapple', 4, ['fireman', { end: 'knee' }], 18, 'head');
add('shellShocked', 'Shell Shocked', 'grapple', 4, ['fireman', { end: 'face', spin: 1 }], 18, 'head');
add('micCheck', 'Mic Check', 'grapple', 4, ['fireman', { end: 'face' }], 17, 'head');
add('angleSlam', 'Angle Slam', 'grapple', 4, ['fireman', { end: 'roll' }], 18, 'body');
add('steamroller', 'Rolling Fireman\'s Carry Slam', 'grapple', 3, ['fireman', { end: 'roll' }], 12, 'body');
add('jackhammer', 'Jackhammer', 'grapple', 4, ['jackhammer'], 19, 'body', { pin: 1 });
add('batistaBomb', 'Batista Bomb', 'grapple', 4, ['powerbomb', { high: 1, sit: 1 }], 19, 'body', { pin: 1 });
add('unprettier', 'Unprettier (Killswitch)', 'grapple', 4, ['ddt'], 17, 'head');
add('payOff', 'Pay Off (Fisherman Neckbreaker)', 'grapple', 4, ['suplex', { land: 232, ldx: -4, headDrop: 1, speed: 0.85 }], 17, 'head');
add('eyeOfStorm', 'Eye of the Storm', 'grapple', 4, ['throwFar', { dist: -22 }], 16, 'body');
add('closingTime', 'Closing Time (Double Knee Facebreaker)', 'grapple', 3, ['knees'], 12, 'head');
add('russianLegsweep', 'Russian Legsweep', 'grapple', 2, ['neckbreaker', { lie: 1 }], 9, 'head');
add('pendulumBB', 'Pendulum Backbreaker', 'grapple', 3, ['backbreaker'], 11, 'body');
add('pressSlam', 'Military Press Slam', 'grapple', 3, ['slam'], 13, 'body');
add('pressPowerslam', 'Gorilla Press Powerslam', 'grapple', 4, ['slam', { fall: 1 }], 16, 'body', { pin: 1 });
add('carryPowerslam', 'Running Powerslam', 'grapple', 4, ['slam', { fall: 1 }], 17, 'body', { pin: 1 });
add('overheadBelly', 'Overhead Belly-to-Belly', 'grapple', 3, ['throwFar', { dist: -34 }], 14, 'body');
add('rollingGermans', 'Rolling German Suplexes', 'back', 4, ['german', { bridge: 1 }], 16, 'head', { pin: 1 });
add('armTrapNeck', 'Arm-Trap Swinging Neckbreaker', 'grapple', 3, ['neckbreaker', { lie: 1 }], 12, 'head');
add('arabianDriver', 'Arabian Piledriver', 'grapple', 4, ['piledriver'], 17, 'head');
add('lastCall', 'Last Call (Superkick)', 'strike', 4, ['bigBoot', 0.85], 16, 'head', { knock: 1 });
add('vanDaminator', 'Van Daminator (Spinning Wheel Kick)', 'strike', 4, ['spinKick', 0.95], 15, 'head', { knock: 1 });
add('lariatS', 'Short-Range Lariat', 'strike', 3, ['lariat', 1], 12, 'head', { knock: 1 });
add('lowBlow', 'Low Blow', 'strike', 2, ['lowKick', 0.9], 8, 'body');
add('eyePoke', 'Eye Rake', 'strike', 1, ['punch', 0.9], 3, 'head');
add('mongolianChop', 'Mongolian Chop', 'strike', 2, ['chop', 1.05], 7, 'head');
add('roundhouse', 'Roundhouse Kick', 'strike', 3, ['highKick', 0.9], 12, 'head', { knock: 1 });
add('handspringElbow', 'Handspring Back Elbow', 'runStrike', 3, ['elbow', 1.1], 11, 'head', { knock: 1 });
add('meatHook', 'Meat Hook Clothesline', 'runStrike', 3, ['lariat', 0.9], 13, 'head', { knock: 1 });
add('goldbergSpear', 'Spear (charging)', 'runStrike', 4, ['spear', 0.9], 17, 'body', { knock: 1 });
add('slingBlade', 'Sling Blade', 'runGrapple', 3, ['neckbreaker', { lie: 1 }], 12, 'head');
add('cornerFlairFlip', 'Corner Whip (Flair Flip)', 'corner', 2, ['throwFar', { dist: -20 }], 9, 'body');
add('rollingThunder', 'Rolling Thunder', 'groundStrike', 3, ['senton'], 11, 'body', { side: 'any' });
add('kneeDropFlair', 'Running Knee Drop', 'groundStrike', 2, ['kneeDrop'], 9, 'head', { side: 'head' });
add('guillotineLegDrop', 'Guillotine Leg Drop', 'groundStrike', 2, ['legDrop'], 10, 'head', { side: 'any' });
for (const [id, name, part, pose, side, tier] of [['sharpshooter', 'Sharpshooter', 'legs', 'crab', 'legs', 4], ['anacondaVise', 'Anaconda Vise', 'arms', 'anaconda', 'head', 4], ['brockLock', 'Brock Lock', 'legs', 'crab', 'legs', 3],
  ['arabianClutch', 'Arabian Clutch (Camel Clutch)', 'body', 'camel', 'head', 4], ['fujiwara', 'Fujiwara Armbar', 'arms', 'armbar', 'head', 4], ['chickenwing', 'Crossface Chickenwing', 'head', 'camel', 'head', 4], ['armTrapCrossface', 'Arm-Trap Crossface', 'head', 'crossface', 'head', 4]])
  add(id, name, 'sub', tier, ['sub', pose], 3, part, { side, sub: pose });
for (const [id, name, d, dmg, part] of [['fiveStar', 'Five-Star Frog Splash', 'frogSplash', 19, 'body'], ['splitMoonsault', 'Split-Legged Moonsault', 'moonsault', 16, 'body'], ['tripleJumpMoon', 'Triple Jump Moonsault', 'moonsault', 17, 'body'],
  ['arabianFacebuster', 'Arabian Facebuster', 'legDrop', 17, 'head'], ['kentonBomb', 'Kenton Bomb', 'senton', 16, 'body'], ['bigGuySplash', 'Big Guy Splash', 'splash', 16, 'body'], ['airVanDam', 'Air Van Dam', 'senton', 15, 'body']])
  add(id, name, 'topDown', dmg >= 17 ? 4 : 3, ['dive', d], dmg, part, { dive: d });
add('vanTerminator', 'Van Terminator', 'topStand', 4, ['dive', 'missile'], 15, 'head', { dive: 'missile' });
add('airSabu', 'Air Sabu (Springboard Dive)', 'outsideDive', 3, ['dive', 'plancha'], 13, 'body', { dive: 'plancha' });
for (const [id, name, k, say] of [['tStrut', 'Strut + "Wooo!"', 'strut', 'WOOOO!'], ['tThumbs', 'Thumb Point', 'thumbs', ''], ['tFistPump', 'Fist Pump', 'fistpump', ''], ['tRoar', 'Primal Roar', 'roar', ''], ['tFeed', '"Feed Me More"', 'fistpump', 'FEED ME MORE!'], ['tSpinebusterPose', 'Thumbs-Down Pose', 'flex', '']])
  add(id, name, 'taunt', 0, ['taunt', k], 0, 'body', say ? { say } : {});
// real-finisher moves (2026-12-29) — named generically; the real names come from each wrestler's moveNames
add('rainmaker', 'Short-Arm Lariat', 'grapple', 4, ['shortLariat'], 17, 'head');
add('codeRed', 'Sunset Flip Bomb', 'grapple', 4, ['sunsetBomb'], 15, 'body', { pin: 1 });
add('oneWinged', 'Electric Chair Driver', 'grapple', 4, ['chairDriver'], 19, 'head');
add('packageDriver', 'Package Piledriver', 'grapple', 4, ['packageDriver'], 19, 'head');
add('curbStomp', 'Curb Stomp', 'groundStrike', 3, ['curbStomp'], 12, 'head', { side: 'any' });
add('swanton450', 'Senton 450', 'topDown', 4, ['dive', 'swanton450'], 19, 'body', { dive: 'swanton450' });
add('sixThirty', '630 Senton', 'topDown', 4, ['dive', 'sixThirty'], 19, 'body', { dive: 'sixThirty' });
// Passport Pack (paid DLC, 2026-12-29): standing cutter (Diamond Cutter, Twist of Fate) and the double-underhook facebuster (Implant Buster)
add('cutter', 'Cutter', 'grapple', 4, ['stunner'], 15, 'head');
add('underhookBuster', 'Double Underhook Facebuster', 'grapple', 4, ['facebuster'], 16, 'head');
// Honor the Legacy Pack (free DLC, 2026-12-30): double underhook piledriver (Jay Driller), spin-out powerbomb (Protobomb), three rolling vertical suplexes (Three Amigos)
add('underhookDriver', 'Double Underhook Piledriver', 'grapple', 4, ['piledriver'], 19, 'head');
add('spinoutBomb', 'Spin-Out Powerbomb', 'grapple', 4, ['spinoutBomb'], 17, 'body', { pin: 1 });
add('threeAmigos', 'Three Rolling Vertical Suplexes', 'grapple', 4, ['amigos'], 16, 'body');
// Total Nonstop Pack (free DLC, 2026-12-30): Abyss's Black Hole Slam (spinning side slam, also caught on the run) and Shock Treatment (sitout rack drop)
add('blackHoleSlam', 'Spinning Side Slam', 'grapple', 4, ['spinSideSlam'], 18, 'body', { pin: 1 });
add('catchSpinSlam', 'Spinning Side Slam (catch)', 'counterRun', 3, ['spinSideSlam'], 15, 'body', { pin: 1 });
add('shockTreatment', 'Sitout Rack Drop', 'grapple', 4, ['rackDrop'], 18, 'body');

// ---- Phase 5 aerial / athletic moves (own animation) ----
add('jumpSpinKick', 'Jumping Spin Kick', 'strike', 3, ['jumpSpinKick', 1], 12, 'head', { knock: 1, snap: 1 });
add('spinHeelKick', 'Spinning Heel Kick (full turn)', 'strike', 3, ['spinHeel', 1], 11, 'head', { knock: 1 });
add('cartwheelElbow', 'Cartwheel Back Elbow', 'strike', 3, ['cartwheel', 1], 11, 'head', { knock: 1 });
add('handspringKick', 'Handspring Back Elbow', 'strike', 3, ['handspring', 1], 11, 'head', { knock: 1 });
add('springMoonsault', 'Springboard Moonsault', 'springboard', 3, ['dive', 'springMoon'], 14, 'body', { dive: 'springMoon' });
add('springCrossbody', 'Springboard Crossbody', 'springboard', 3, ['dive', 'springBody'], 12, 'body', { dive: 'springBody', pin: 1 });
add('springDropkick', 'Springboard Dropkick', 'springboard', 3, ['dive', 'springDK'], 12, 'head', { dive: 'springDK' });
add('spring450', 'Springboard 450 Splash', 'springboard', 4, ['dive', 'spring450'], 17, 'body', { dive: 'spring450' });
add('springLegDrop', 'Springboard Leg Drop', 'springboard', 3, ['dive', 'springLeg'], 13, 'head', { dive: 'springLeg' });
add('corkPlancha', 'Corkscrew Plancha', 'outsideDive', 3, ['dive', 'corkPlancha'], 14, 'body', { dive: 'corkPlancha' });
add('springTope', 'Springboard Tope to the Floor', 'outsideDive', 3, ['dive', 'springTope'], 13, 'body', { dive: 'springTope', spring: 1 });
add('shootingStar', 'Shooting Star Press', 'topDown', 4, ['dive', 'shootingStar'], 18, 'body', { dive: 'shootingStar' });
add('rollingThunderR', 'Rolling Thunder (rolling senton)', 'groundStrike', 3, ['rollingThunder'], 12, 'body', { side: 'any' });
// ---- DLC wrestlers (owner 2027-01-02): moves named generically here; each wrestler's moveNames gives the real name ----
// fireman's carry takeover: legs swung up and over the front, he lands flat on his back in front (template fireman, end 'takeover')
add('firemanTakeover', "Fireman's Carry Takeover Slam", 'grapple', 4, ['fireman', { end: 'takeover' }], 18, 'body', { pin: 1 });
// taunting fist drop: hand waved in front of the face, dust off the shoulder, shuffle, drop the fist on the face of a man lying down
GS.tauntFist = () => ({ dur: 3.1, hits: [2.62], frames: [L(0, 'stance', up(), 16), L(0.28, { $: 'stance', t: -4, fs: 150, fe: 150, bs: 30, be: 95 }, null, 16),
  L(0.42, { $: 'stance', t: -4, fs: 150, fe: 120, bs: 30, be: 95 }, null, 16), L(0.56, { $: 'stance', t: -4, fs: 150, fe: 150, bs: 30, be: 95 }, null, 16), L(0.7, { $: 'stance', t: -4, fs: 150, fe: 120, bs: 30, be: 95 }, null, 16), L(0.84, { $: 'stance', t: -4, fs: 150, fe: 150, bs: 30, be: 95 }, null, 16),
  L(1.05, { $: 'stance', t: 2, fs: 40, fe: 140, bs: 20, be: 90 }, null, 16), L(1.2, { $: 'stance', t: 2, fs: 70, fe: 150, bs: 20, be: 90 }, null, 16), L(1.35, { $: 'stance', t: 2, fs: 40, fe: 140, bs: 20, be: 90 }, null, 16), L(1.5, { $: 'stance', t: 2, fs: 70, fe: 150, bs: 20, be: 90 }, null, 16),
  L(1.65, { $: 'stance', y: 21, fh: 34, fk: -30, bh: -8, fs: 60, fe: 90, bs: 40, be: 90 }, null, 14), L(1.8, { $: 'stance', y: 21, fh: -6, fk: -10, bh: 24, bk: -40, fs: 40, fe: 90, bs: 60, be: 90 }, null, 12), L(1.95, { $: 'stance', y: 21, fh: 34, fk: -30, bh: -8, fs: 60, fe: 90, bs: 40, be: 90 }, null, 10), L(2.1, { $: 'stance', y: 21, fh: -6, fk: -10, bh: 24, bk: -40, fs: 40, fe: 90, bs: 60, be: 90 }, null, 9),
  L(2.35, { $: 'airUp', fs: 175, fe: 10, bs: 60, be: 40 }, null, 8, 0, { ay: 20 }), L(2.62, { $: 'kneel', t: 34, fs: 95, fe: 0, bs: -10 }, null, 7, 0, { ay: 0 }), L(2.85, { $: 'kneel', t: 20, fs: 60, fe: 10 }, null, 7), L(3.1, 'stance', null, 8)] });
add('tauntFistDrop', 'Taunting Fist Drop', 'groundStrike', 3, ['tauntFist'], 11, 'head', { side: 'head' });
// jumping leg lariat: leap, the near leg swung across the opponent's chest/neck, land sitting out
STRIKE.legLariat = s => ({ dur: 1.0 * s, hit: 0.34 * s, reach: 1.45, aDown: 0.55, frames: [L(0, 'stance'), L(0.14 * s, 'squat'), L(0.34 * s, { $: 'kick', t: -30, r: -25, fh: 100, fk: 0, bh: -30, bk: -20, fs: 90, bs: 60 }, null, 0, 0, { ay: 16 }), L(0.56 * s, { $: 'sitting', y: 6 }, null, 0, 0, { ay: 0 }), L(1.0 * s, 'getup1')] });
add('legLariat', 'Jumping Leg Lariat', 'strike', 3, ['legLariat', 1], 13, 'head', { knock: 1 });
// running face wash in the corner: a running boot across the face of a man seated/slumped in the corner
STRIKE.faceWash = s => ({ dur: 0.75 * s, hit: 0.32 * s, reach: 1.35, frames: [L(0, 'stance'), L(0.18 * s, { $: 'kickWind', fh: 70 }), L(0.32 * s, { $: 'bigBoot', fh: 112, t: -26 }, null, 0, 0, { ay: 4 }), L(0.75 * s, 'stance', null, 0, 0, { ay: 0 })] });
add('cornerFaceWash', 'Corner Face Wash', 'cornerRun', 3, ['faceWash', 1], 11, 'head');
TAUNTS.wave = [L(0, 'idle'), L(0.25, { $: 'stance', t: -4, fs: 150, fe: 150, bs: 20, be: 95 }), L(0.42, { $: 'stance', t: -4, fs: 150, fe: 120, bs: 20, be: 95 }), L(0.59, { $: 'stance', t: -4, fs: 150, fe: 150, bs: 20, be: 95 }), L(0.76, { $: 'stance', t: -4, fs: 150, fe: 120, bs: 20, be: 95 }), L(0.93, { $: 'stance', t: -4, fs: 150, fe: 150, bs: 20, be: 95 }), L(1.4, { $: 'taunt3', n: 8 }), L(1.8, 'idle')];
// salute with the FAR hand at the brow (owner v3 2027-01-02: the near arm used to cross his face): chin up, chest open to the camera
TAUNTS.salute = [L(0, 'idle'), L(0.3, 'salute'), L(1.3, 'salute'), L(1.55, { $: 'salute', bs: 90, be: 30 }), L(1.9, 'idle')];
// "Woo woo woo": the far fist pumps three times while the near hand grips the vest at the chest, then the tongue-out hold (face never covered)
TAUNTS.woo = [L(0, 'idle'), L(0.22, { $: 'vestgrab', bs: 172, be: 10 }), L(0.44, { $: 'vestgrab', bs: 125, be: 85 }), L(0.66, { $: 'vestgrab', bs: 172, be: 10 }), L(0.88, { $: 'vestgrab', bs: 125, be: 85 }), L(1.1, { $: 'vestgrab', bs: 175, be: 8 }),
  L(1.45, 'vestgrab'), L(2.2, 'vestgrab'), L(2.5, 'idle')];
TAUNTS.tongue = [L(0, 'idle'), L(0.3, 'vestgrab'), L(1.6, { $: 'vestgrab', t: -8, n: 12 }), L(1.9, 'idle')];
for (const [id, name, k, say] of [['tWave', 'Hand Wave ("You Can\'t See Me")', 'wave', "YOU CAN'T SEE ME!"], ['tSalute', 'Salute', 'salute', ''], ['tWooWoo', 'Fist Pump + "Woo Woo Woo"', 'woo', 'WOO WOO WOO! YOU KNOW IT!'], ['tTongue', 'Vest Grab + Tongue Out', 'tongue', '']])
  add(id, name, 'taunt', 0, ['taunt', k], 0, 'body', say ? { say } : {});
// ---- DLC wrestler: Umaga (2009) (owner 2027-01-02) ----
// Samoan Spike: grab the head, the taped thumb raised high, driven into the throat; the opponent chokes, staggers and drops
G.thumbThrust = () => ({ dur: 1.7, hits: [0.86], frames: [L(0, 'lock', 'lockD', 11), L(0.22, { $: 'reach', bs: 95, be: 10, t: -4 }, { $: 'reel', t: 8 }, 13),
  L(0.5, { $: 'stance', t: -12, n: 8, fs: 165, fe: 10, bs: 90, be: 10 }, { $: 'stance', t: 10, n: 10 }, 12), L(0.7, { $: 'stance', t: -14, n: 10, fs: 170, fe: 5, bs: 90, be: 10 }, { $: 'stance', t: 12, n: 12 }, 12),
  L(0.86, { $: 'stance', t: 16, n: -4, fs: 95, fe: 0, bs: 60, be: 30, fh: 14, bh: -12 }, { $: 'reelF', t: -10 }, 11, 0), L(1.05, { $: 'stance', t: 12, fs: 92, fe: 0, bs: 40, be: 40 }, { $: 'reel', t: -25, fs: 120, fe: 90, bs: 110, be: 90 }, 13, 0),
  L(1.3, 'stance', { $: 'fallBack' }, 16, 0), L(1.7, 'stance', up(), 18, 0)], aEnd: 'stand', dEnd: 'up' });
add('thumbThrust', 'Thumb Thrust to the Throat', 'grapple', 4, ['thumbThrust'], 18, 'head', { pin: 1 });
// Samoan drop: fireman's carry, falling straight back so the opponent lands flat on his back (template fireman, end 'roll')
add('samoanDrop', 'Samoan Drop', 'grapple', 3, ['fireman', { end: 'roll' }], 14, 'body');
// running hip attack: turns side-on at the last step and drives the hip / backside into the opponent (same move into the corner = the "Samoan wrecking ball")
STRIKE.hipAttack = s => ({ dur: 0.85 * s, hit: 0.34 * s, reach: 1.35, frames: [L(0, 'stance'), L(0.14 * s, { $: 'stance', t: -8, fs: 40, bs: 30 }), L(0.24 * s, { $: 'stance', t: -22, fh: 24, bh: -18, fs: 110, fe: 60, bs: 100, be: 60 }, null, 0, 0, { af: -1, ay: 4 }),
  L(0.34 * s, { $: 'stance', t: -28, fh: 30, bh: -22, fs: 120, fe: 60, bs: 110, be: 60 }, null, 0, 0, { af: -1, ay: 6 }), L(0.6 * s, { $: 'stance', t: -12 }, null, 0, 0, { af: -1, ay: 0 }), L(0.85 * s, 'stance', null, 0, 0, { af: 1 })] });
add('runHipAttack', 'Running Hip Attack', 'runStrike', 3, ['hipAttack', 1], 12, 'body', { knock: 1 });
add('cornerHipAttack', 'Running Hip Attack in the Corner', 'cornerRun', 3, ['hipAttack', 1.05], 12, 'body');
// stomp + head shakes (his entrance): heavy alternate stomps, head thrown side to side, arms spread low
TAUNTS.stompshake = [L(0, 'idle'), L(0.2, { $: 'stance', t: 10, n: 14, fh: 30, fk: -40, fs: 30, bs: 30 }), L(0.38, { $: 'stance', t: 12, n: -12, fs: 30, bs: 30 }), L(0.56, { $: 'stance', t: 10, n: 16, bh: 30, bk: -40, fs: 30, bs: 30 }),
  L(0.74, { $: 'stance', t: 12, n: -14, fs: 30, bs: 30 }), L(0.92, { $: 'stance', t: 10, n: 14, fh: 30, fk: -40, fs: 30, bs: 30 }), L(1.1, { $: 'stance', t: 12, n: -12, fs: 30, bs: 30 }), L(1.3, { $: 'taunt2', t: 16, n: 16 }), L(1.8, 'idle')];
// thumb raised high (the taped thumb), then pointed at the opponent
TAUNTS.thumbup = [L(0, 'idle'), L(0.3, { $: 'stance', t: -6, n: 10, fs: 165, fe: 15, bs: 40, be: 30 }), L(1.0, { $: 'stance', t: -6, n: 12, fs: 168, fe: 12, bs: 40, be: 30 }), L(1.3, { $: 'stance', t: 4, fs: 95, fe: 0, bs: 30 }), L(1.8, 'idle')];
for (const [id, name, k] of [['tStompShake', 'Stomp + Head Shakes', 'stompshake'], ['tThumbUp', 'Raised Thumb', 'thumbup']]) add(id, name, 'taunt', 0, ['taunt', k], 0, 'body', {});
// ---- DLC wrestlers Shawn Michaels (2008) + Ric Flair (2008) (owner 2027-01-02) — generic names here, real names via moveNames ----
// "tuning up the band" into the superkick: the foot stomps on the canvas, faster and faster, then the superkick to the jaw (Sweet Chin Music)
const tuneStomp = (t, s, up) => L(t * s, up ? { $: 'stance', t: 8, n: 10, fs: 40, fe: 70, bs: 30, be: 80, fh: 34, fk: -52 } : { $: 'stance', t: 10, n: 12, fs: 38, fe: 72, bs: 28, be: 82, fh: 6, fk: -8 });
STRIKE.tuneKick = s => ({ dur: 1.75 * s, hit: 1.34 * s, reach: 1.55, frames: [L(0, 'stance'), tuneStomp(0.16, s, 1), tuneStomp(0.34, s), tuneStomp(0.5, s, 1), tuneStomp(0.66, s), tuneStomp(0.78, s, 1), tuneStomp(0.9, s), tuneStomp(0.98, s, 1), tuneStomp(1.06, s),
  L(1.18 * s, { $: 'kickWind', t: -10 }), L(1.34 * s, { $: 'highKick', t: -40, fh: 138 }), L(1.5 * s, { $: 'highKick', t: -34, fh: 128 }), L(1.75 * s, 'stance')] });
add('tuneKick', 'Superkick (after tuning up the band)', 'strike', 4, ['tuneKick', 1], 19, 'head', { knock: 1, snap: 1 });
// flying forearm: a leap at the running man, the forearm across his face, both go down; he lands on his front, rolls over and kips up
STRIKE.flyForearm = s => ({ dur: 1.75 * s, hit: 0.3 * s, reach: 1.55, frames: [L(0, 'squat'), L(0.16 * s, { $: 'spread', r: 70, fs: 100, fe: 80 }, null, 0, 0, { ay: 14 }), L(0.3 * s, { $: 'spread', r: 85, fs: 95, fe: 85 }, null, 0, 0, { ay: 8 }),
  L(0.5 * s, dn(), null, 0, 0, { ay: 0 }), L(0.85 * s, dn()), L(1.05 * s, up({ fh: 30, bh: 30 })), L(1.22 * s, up({ fh: 120, fk: -140, bh: 120, bk: -140, fs: 160, bs: 160 })), L(1.4 * s, { $: 'squat', t: 10 }, null, 0, 0, { ay: 7 }), L(1.75 * s, 'stance', null, 0, 0, { ay: 0 })] });
add('flyForearm', 'Flying Forearm + Kip-Up', 'runStrike', 3, ['flyForearm', 1], 11, 'head', { knock: 1 });
// crotch drop onto the knee (inverted atomic drop / Manhattan drop): lifted from the front, dropped tailbone/crotch-first on the bent knee, he staggers away holding himself
G.kneeDrop08 = (o = {}) => ({ dur: 1.55, hits: [0.72], frames: [L(0, 'lock', 'lockD', 11), L(0.3, { $: 'liftChest', t: -4 }, { $: 'idle', t: 10 }, 7, o.high ? 20 : 16), L(0.55, { $: 'liftHigh', t: -2 }, { $: 'sitting', y: 14, t: 10 }, 7, o.high ? 28 : 22),
  L(0.72, { $: 'kneel', fh: 92, fk: -92 }, { $: 'sitting', y: 12, t: 16 }, 7, 12), L(1.05, 'stance', { $: 'hurtBody', t: 34 }, 12, 0), L(1.55, 'stance', { $: 'hurtBody', t: 28 }, 14, 0)], aEnd: 'stand', dEnd: 'stun' });
add('invAtomicDrop', 'Inverted Atomic Drop', 'grapple', 2, ['kneeDrop08'], 8, 'body');
add('manhattanDrop', 'Manhattan Drop', 'grapple', 2, ['kneeDrop08', { high: 1 }], 9, 'body');
// pulled off the top turnbuckle and slammed (the man on top gets caught — Ric Flair's top-rope climb that never ends well)
add('slamOffTop', 'Slammed Off the Top', 'topGrapple', 3, ['slam'], 12, 'body');
// knife-edge chop with the "WOOO!" (hitSay: the line pops as the chop lands)
add('wooChop', 'Knife-Edge Chop', 'strike', 2, ['chop', 1.1], 7, 'body', { hitSay: 'WOOO!' });
// taunts: tuning up the band (stomping the beat, the crowd stomps with him) / arms spread, then pointing to the crowd (tasteful stand-in for his crotch chop) /
// Flair's robe flare (arms out wide, holding the robe open like wings) — the strut + "WOOO!" is the library's tStrut
TAUNTS.tuneup = [L(0, 'idle'), ...Array.from({ length: 8 }, (_, i) => L(0.18 + i * 0.16, i % 2 ? { $: 'stance', t: 10, n: 12, fs: 38, fe: 72, bs: 28, be: 82, fh: 6, fk: -8 } : { $: 'stance', t: 8, n: 10, fs: 40, fe: 70, bs: 30, be: 80, fh: 34, fk: -52 })), L(1.6, 'stance'), L(1.8, 'idle')];
TAUNTS.hbkpoint = [L(0, 'idle'), L(0.3, { $: 'idle', t: -6, n: 16, fs: 84, fe: 8, bs: -70, be: -8 }), L(0.9, { $: 'idle', t: -8, n: 18, fs: 88, fe: 4, bs: -76, be: -4 }), L(1.15, { $: 'taunt3', fs: 120, fe: 0, n: 10 }), L(1.7, { $: 'taunt3', fs: 125, fe: 0, n: 12 }), L(2.0, 'idle')];
TAUNTS.kneelrain = [L(0, { $: 'kneel', t: 4, n: -16, fs: 30, fe: 40, bs: 20, be: 40 }), L(0.6, { $: 'kneel', t: 0, n: -22, fs: 20, fe: 30, bs: 15, be: 30 }), L(1.3, { $: 'kneel', t: -4, n: 18, fs: 150, fe: 10, bs: 60, be: 10 }), L(1.9, { $: 'kneel', t: -6, n: 22, fs: 160, fe: 6, bs: 70, be: 6 })];
TAUNTS.robeflare = [L(0, 'idle'), L(0.35, { $: 'idle', t: -8, n: 18, fs: 100, fe: 10, bs: -95, be: -10 }), L(1.5, { $: 'idle', t: -10, n: 22, fs: 104, fe: 6, bs: -100, be: -6 }), L(1.85, 'idle')];
for (const [id, name, k, say] of [['tTuneUp', 'Tuning Up the Band', 'tuneup', 'TUNING UP THE BAND!'], ['tHbkPoint', 'Arms Out + Point', 'hbkpoint', ''], ['tKneelRain', 'Kneel (pyro rain)', 'kneelrain', ''], ['tRobeFlare', 'Robe Flare + "WOOO!"', 'robeflare', 'WOOOOO!']])
  add(id, name, 'taunt', 0, ['taunt', k], 0, 'body', say ? { say } : {});
// ---- DLC wrestler (owner 2027-01-02): Hulk Hogan, 1993 ----
// running ("atomic") leg drop: two quick steps in, leap, the near leg swung high and dropped across the throat/chest, land sitting
GS.atomicLegDrop = () => ({ dur: 1.75, hits: [0.78], aDown: 0.62, frames: [L(0, 'stance', up(), 30), L(0.16, { $: 'stance', t: 8, fh: 30, bh: -20 }, null, 24), L(0.32, { $: 'stance', t: 8, fh: -20, bh: 30 }, null, 16),
  L(0.48, { $: 'airUp', t: -10, fh: 60, fk: -10, fs: 120, bs: 60 }, null, 8, 0, { ay: 22 }), L(0.62, { $: 'sitting', y: 16, t: -20, fh: 100, fk: 0, fs: 110, bs: 50 }, null, 2, 0, { ay: 30 }),
  L(0.78, { $: 'sitting', y: 6, fh: 88, fk: 0, fs: 80, bs: 40 }, null, 0, 0, { ay: 0 }), L(1.25, { $: 'sitting', fh: 80 }, null, 0), L(1.75, 'getup1', null, 0)] });
add('atomicLegDrop', 'Running Leg Drop', 'groundStrike', 4, ['atomicLegDrop'], 17, 'head', { side: 'any' });
// axe bomber: running crooked-arm lariat — the forearm bent up at the elbow so the arm hits like an axe
STRIKE.axeBomber = s => ({ dur: 0.62 * s, hit: 0.3 * s, reach: 1.45, frames: [L(0, 'stance'), L(0.15 * s, { $: 'lariat', fs: -40, fe: 80 }), L(0.3 * s, { $: 'lariat', fs: 100, fe: 80, t: 22 }), L(0.62 * s, 'stance')] });
add('axeBomber', 'Crooked-Arm Lariat', 'runStrike', 3, ['axeBomber', 1], 13, 'head', { knock: 1 });
// hulk up: shaking, arms bent in front, fists clenched (no-selling), then the finger point straight at the opponent
TAUNTS.hulkup = [L(0, 'idle'), ...Array.from({ length: 14 }, (_, i) => L(0.1 + i * 0.09, { $: 'stance', t: 4 + (i % 2 ? 3 : -3), n: 4, fs: 55 + (i % 2 ? 10 : -6), fe: 105 + (i % 2 ? -10 : 8), bs: 50 + (i % 2 ? -8 : 10), be: 110, y: 20 })),
  L(1.45, { $: 'taunt3', fs: 92, fe: 0, n: 2 }), L(2.2, { $: 'taunt3', fs: 92, fe: 0, n: 2 }), L(2.45, 'stance')];
// finger point out at the opponent / the fans (arm straight out in front), wagging once
TAUNTS.hulkpoint = [L(0, 'idle'), L(0.25, { $: 'taunt3', fs: 95, fe: 0 }), L(0.6, { $: 'taunt3', fs: 105, fe: 0 }), L(0.9, { $: 'taunt3', fs: 92, fe: 0 }), L(1.4, { $: 'taunt3', fs: 95, fe: 0 }), L(1.7, 'idle')];
// 'most muscular'-style flex: both arms curled down and in, chest squeezed, then the double biceps
TAUNTS.hulkflex = [L(0, 'idle'), L(0.3, { $: 'taunt2', fs: 40, fe: 120, bs: 40, be: 120, t: 10, n: 8 }), L(0.75, { $: 'taunt2', fs: 40, fe: 125, bs: 40, be: 125, t: 12, n: 10 }), L(1.0, 'taunt2'), L(1.4, { $: 'taunt2', t: 4 }), L(1.8, 'idle')];
// shirt rip (entrance): both hands at the collar, pulling the tee apart down the front, arms thrown wide
TAUNTS.shirtrip = [L(0, 'idle'), L(0.25, { $: 'stance', fs: 150, fe: 150, bs: 150, be: 150, t: -4 }), L(0.55, { $: 'stance', fs: 130, fe: 130, bs: 130, be: 130, t: 6, n: 8 }), L(0.75, { $: 'stance', fs: 70, fe: 30, bs: 70, be: 30, t: -8 }),
  L(1.0, { $: 'taunt2', t: -6 }), L(1.4, 'taunt2')];
for (const [id, name, k, say] of [['tHulkUp', 'Hulk Up (shake + finger point)', 'hulkup', ''], ['tHulkPoint', 'Finger Point', 'hulkpoint', ''], ['tHulkFlex', 'Most Muscular + Double Biceps', 'hulkflex', ''], ['tShirtRip', 'Shirt Rip', 'shirtrip', '']])
  add(id, name, 'taunt', 0, ['taunt', k], 0, 'body', say ? { say } : {});
// ---- DLC wrestler Cody Rhodes (2026) (owner 2027-01-02) — generic names here, real names via his moveNames ----
// rolling cutter: front facelock, spin a full turn with the head hooked, then drop into the cutter; he lands face-first (Cross Rhodes)
G.rollCutter = () => ({ dur: 1.65, hits: [0.98], aDown: 0.35, frames: [L(0, 'lock', 'lockD', 11), L(0.2, { $: 'lock', fs: 60, fe: 80 }, 'bentOver', 7),
  L(0.38, { $: 'stance', t: -6, fs: 125, fe: 50, bs: 40 }, { $: 'reel', t: 24 }, 4, 0, { af: -1 }), L(0.56, { $: 'stance', t: 8, fs: 125, fe: 50, bs: 40 }, { $: 'reel', t: -18 }, -1, 0, { af: 1 }),
  L(0.76, { $: 'spread', r: -35 }, { $: 'bentOver', r: 35 }, 3, 3, { ay: 9 }), L(0.98, 'sitting', dn({ r: 90 }), 7, 0, { ay: 0 }), L(1.3, up(), dn(), 8, 0), L(1.65, 'getup1', dn(), 9, 0)], aEnd: 'stand', dEnd: 'down' });
add('rollCutter', 'Rolling Cutter', 'grapple', 4, ['rollCutter'], 18, 'head');
// Dusty-style hopping elbow: two shuffling hops with the elbow cocked, then the elbow to the head (Bionic Elbow)
STRIKE.bionic = s => ({ dur: 1.15 * s, hit: 0.86 * s, reach: 1.15, frames: [L(0, 'stance'), L(0.16 * s, { $: 'stance', fs: 110, fe: 130, bs: 30, be: 60 }, null, 0, 0, { ay: 3 }), L(0.32 * s, { $: 'stance', fs: 110, fe: 130, bs: 30, be: 60 }, null, 0, 0, { ay: 0 }),
  L(0.48 * s, { $: 'stance', fs: 110, fe: 130, bs: 30, be: 60 }, null, 0, 0, { ay: 3 }), L(0.64 * s, { $: 'stance', fs: 110, fe: 130, bs: 30, be: 60 }, null, 0, 0, { ay: 0 }), L(0.74 * s, 'punchWind'), L(0.86 * s, 'elbow'), L(1.15 * s, 'stance')] });
add('bionicElbow', 'Hopping Elbow Strike', 'strike', 2, ['bionic', 1], 9, 'head');
// lifted upside-down over the shoulders, then flipped forward onto his back (Alabama Slam)
add('invDoubleLegSlam', 'Inverted Double Leg Slam', 'grapple', 4, ['powerbomb', { high: 1, r: 170 }], 16, 'body');
// arms spread wide, chin up (entrance / taunt)
TAUNTS.armsout = [L(0, 'idle'), L(0.35, { $: 'idle', t: -6, n: 16, fs: 84, fe: 8, bs: -70, be: -8 }), L(1.45, { $: 'idle', t: -8, n: 20, fs: 88, fe: 4, bs: -76, be: -4 }), L(1.8, 'idle')]; // in profile: near arm out front, far arm swept back, chest out, chin up
add('tArmsOut', 'Arms Spread Wide', 'taunt', 0, ['taunt', 'armsout'], 0, 'body');
// ---- DLC wrestler: Charlotte Flair (2026) (owner 2027-01-02) ----
// Figure-Eight Leglock: the figure-four applied, then she bridges up off the mat (hips high, shoulders on the mat, arms back over her head)
SUB.figure8 = { a: up({ r: -64, y: 11, t: -28, fh: 66, fk: -44, bh: 48, bk: -70, fs: 196, fe: 6, bs: 188, be: 10 }), d: up({ fh: 34, fk: -36, n: 12 }), dx: 10, ay: 6 };
add('figureEight', 'Figure-Eight Leglock', 'sub', 4, ['sub', 'figure8'], 3, 'legs', { side: 'legs', sub: 'figure8' });
// Natural Selection: from the front she leaps into a forward somersault with the opponent's head caught, lands seated and drives them face-first
G.naturalSel = () => ({ dur: 1.6, hits: [0.74], aDown: 0.3, frames: [L(0, 'lock', 'lockD', 11), L(0.2, { $: 'squat', t: 10 }, 'dazed', 8), L(0.42, { $: 'tuck', r: 130 }, { $: 'dazed', t: 20 }, 4, 0, { ay: 22 }),
  L(0.6, { $: 'tuck', r: 260 }, { $: 'reel', t: 45, n: 30 }, -2, 0, { ay: 12 }), L(0.74, { $: 'sitting', t: -6 }, { $: 'fallFwd', r: 60 }, -6, 0, { ay: 0 }), L(1.1, 'sitting', dn(), -8, 0), L(1.6, 'getup1', dn(), -10, 0, { af: 1 })], aEnd: 'stand', dEnd: 'down' });
add('naturalSelection', 'Somersault Cutter', 'grapple', 4, ['naturalSel'], 17, 'head', { pin: 1 });
// turnbuckle pose: arms spread wide, chin up, then one arm raised high ("WOOO!")
TAUNTS.queen = [L(0, 'idle'), L(0.3, { $: 'taunt1', t: -8, n: 10, fs: 100, fe: 0, bs: 95, be: 0 }), L(1.0, { $: 'taunt1', t: -10, n: 14, fs: 100, fe: 0, bs: 95, be: 0 }), L(1.3, { $: 'taunt1', t: -10, n: 14, fs: 175, fe: 5, bs: 95, be: 0 }), L(1.8, 'idle')];
// hair toss: head dipped then thrown back, one hand up through the hair
TAUNTS.hairtoss = [L(0, 'idle'), L(0.25, { $: 'idle', n: -24, t: 8, fs: 150, fe: 140 }), L(0.6, { $: 'idle', n: 22, t: -12, fs: 165, fe: 120 }), L(1.2, { $: 'idle', n: 14, t: -8, fs: 120, fe: 80 }), L(1.6, 'idle')];
for (const [id, name, k, say] of [['tQueen', 'Turnbuckle Pose + "WOOO!"', 'queen', 'WOOOOO!'], ['tHairToss', 'Hair Toss', 'hairtoss', '']]) add(id, name, 'taunt', 0, ['taunt', k], 0, 'body', say ? { say } : {});
// ---- DLC wrestler: Sin Cara (2011) (owner 2027-01-02) ----
// La Mística: tilt-a-whirl headscissors into an armbar — grab the arm, leap up and round the opponent's body (a full turn round him),
// legs scissor the head, he rolls forward and the opponent is flipped over onto his back; the chain then goes straight into a
// Fujiwara/cross armbar (thenSub, engine/match.js) — a submission finisher (or a pin attempt if submissions are off)
G.mistica = () => ({ dur: 1.75, hits: [1.12], frames: [L(0, 'lock', 'lockD', 11), L(0.18, { $: 'squat', fs: 95, fe: 20 }, { $: 'lockD', t: 44 }, 10),
  L(0.34, { $: 'tuck', t: 20, r: -20, fs: 110 }, { $: 'bentOver' }, 8, 0, { ay: 20, ax: 3 }), L(0.52, { $: 'tuck', r: 30, fh: 80, bh: 70 }, { $: 'bentOver', t: 82 }, 4, 0, { ay: 27, ax: 9, af: -1 }),
  L(0.72, { $: 'spread', r: 80, fh: 40, bh: 20 }, { $: 'bentOver', t: 90, n: -40 }, 2, 0, { ay: 24, ax: 13, af: -1 }), L(0.92, { $: 'tuck', r: 160 }, { $: 'fallFwd', r: 100 }, 6, 6, { ay: 14, ax: 14, af: 1 }),
  L(1.12, { $: 'lyingDown', r: 250 }, { $: 'lyingUp', r: -200 }, 14, 0, { ay: 4, ax: 12 }), L(1.4, { $: 'lyingUp', fh: 70, bh: 90, fs: 150 }, up({ fs: 100 }), 4, 0, { ay: 0, ax: 10 }),
  L(1.75, { $: 'lyingUp', fh: 70, bh: 90, fs: 150 }, up({ fs: 100 }), 4, 0, { ay: 0, ax: 10 })], aEnd: 'stand', dEnd: 'up' });
add('laMistica', 'Tilt-a-Whirl Headscissors into an Armbar', 'grapple', 4, ['mistica'], 14, 'arms', { thenSub: 'fujiwara' });
MOVES_PATCH();
function MOVES_PATCH() { const f = id => M.find(m => m.id === id);
  // Rolling Thunder gets the real roll; Air Sabu is a springboard off the top rope to the floor; Van Daminator spins for real
  Object.assign(f('rollingThunder'), { tpl: ['rollingThunder'] }); Object.assign(f('airSabu'), { tpl: ['dive', 'springTope'], dive: 'springTope', spring: 1 }); Object.assign(f('vanDaminator'), { tpl: ['jumpSpinKick', 0.95] });
  Object.assign(f('spinKick'), { tpl: ['spinHeel', 1] }); Object.assign(f('handspringElbow'), { tpl: ['handspring', 1] }); }
export const MOVES = Object.fromEntries(M.map(m => [m.id, m]));
export const MOVE_LIST = M;
export const CATEGORY_NAMES = { strike: 'Standing Strike', grapple: 'Front Grapple', back: 'Back Grapple', runStrike: 'Running Strike', runGrapple: 'Running Grapple', counterRun: 'Running Counter', corner: 'Corner Grapple', cornerRun: 'Running Corner Attack', topGrapple: 'Top-Rope Grapple', groundStrike: 'Ground Strike', groundGrapple: 'Ground Grapple', sub: 'Submission', springboard: 'Springboard', topDown: 'Dive (Downed Opponent)', topStand: 'Dive (Standing Opponent)', outsideDive: 'Dive to the Floor', taunt: 'Taunt' };
// moveset slots: id, label, allowed categories
export const SLOTS = [
  ['strA', 'Strike · Weak', ['strike']], ['strA2', 'Strike · Weak + Dir', ['strike']], ['strB', 'Strike · Medium', ['strike']], ['strB2', 'Strike · Medium + Dir', ['strike']], ['strC', 'Strike · Strong', ['strike']], ['strC2', 'Strike · Strong + Dir', ['strike']],
  ['grA', 'Grapple · Weak', ['grapple']], ['grA2', 'Grapple · Weak + Dir', ['grapple']], ['grB', 'Grapple · Medium', ['grapple']], ['grB2', 'Grapple · Medium + Dir', ['grapple']], ['grC', 'Grapple · Strong', ['grapple']], ['grC2', 'Grapple · Strong + Dir', ['grapple']],
  ['fin', 'FINISHER (Strong when SPECIAL)', ['grapple', 'back']], ['fin2', 'FINISHER 2 (Strong + Dir when SPECIAL)', ['grapple', 'back', 'strike']],
  ['bkA', 'Back Grapple · Weak', ['back']], ['bkB', 'Back Grapple · Medium', ['back']], ['bkC', 'Back Grapple · Strong', ['back']],
  ['runA', 'Running · Weak', ['runStrike', 'runGrapple']], ['runB', 'Running · Medium', ['runStrike', 'runGrapple']], ['runC', 'Running · Strong', ['runStrike', 'runGrapple']], ['ctrRun', 'Counter vs Running', ['counterRun']],
  ['cnA', 'Corner · Weak', ['corner']], ['cnC', 'Corner · Strong', ['corner']], ['cnRun', 'Running into Corner', ['cornerRun']], ['topGr', 'Grapple Opponent on Top Rope', ['topGrapple']],
  ['gHeadA', 'Ground (Head) · Strike', ['groundStrike']], ['gHeadB', 'Ground (Head) · Grapple', ['groundGrapple', 'sub']], ['gHeadC', 'Ground (Head) · Submission', ['sub']],
  ['gLegA', 'Ground (Legs) · Strike', ['groundStrike']], ['gLegB', 'Ground (Legs) · Grapple', ['groundGrapple', 'sub']], ['gLegC', 'Ground (Legs) · Submission', ['sub']],
  ['topDown', 'Top Rope · Downed Opponent', ['topDown']], ['spring', 'Springboard (run at the ropes + USE)', ['springboard']], ['topStand', 'Top Rope · Standing Opponent', ['topStand']], ['outDive', 'Dive to the Floor', ['outsideDive']], ['taunt', 'Taunt', ['taunt']],
];
export const DEFAULT_SET = { strA: 'punch', strA2: 'chop', strB: 'frontKick', strB2: 'elbowStrike', strC: 'bigBoot', strC2: 'dropkickS', grA: 'headlock', grA2: 'snapmare', grB: 'bodySlam', grB2: 'suplex', grC: 'ddt', grC2: 'powerbomb', fin: 'piledriver', fin2: 'brainbuster',
  bkA: 'backRake', bkB: 'backSuplex', bkC: 'german', runA: 'runElbow', runB: 'shoulderTackle', runC: 'runLariat', ctrRun: 'backBodyDrop', cnA: 'cornerChops', cnC: 'cornerSuplex', cnRun: 'cornerSplash', topGr: 'superplex',
  gHeadA: 'stomp', gHeadB: 'liftUp', gHeadC: 'sleeperG', gLegA: 'legStomp', gLegB: 'liftUp', gLegC: 'bostonCrab', topDown: 'diveElbow', topStand: 'missileDK', outDive: 'plancha', spring: 'springCrossbody', taunt: 'tRaise' };
/** Phase 5: style-fitting aerial slots for wrestlers whose data predates them (filled by normWrestler when absent) */
export const STYLE_AIR = { 'High-Flyer': { spring: 'springMoonsault', outDive: 'corkPlancha' }, Luchador: { spring: 'springDropkick', outDive: 'tope' }, Hardcore: { spring: 'springLegDrop' }, 'All-Rounder': { spring: 'springCrossbody' }, Showman: { spring: 'springCrossbody' } };
// Build the playable animation for a move (cached)
const cache = {};
export function anim(id) {
  if (cache[id]) return cache[id]; const m = MOVES[id]; if (!m) return null; let a = null; const tp = m.tpl;
  if (Array.isArray(tp)) {
    const [k, p] = tp;
    if (STRIKE[k]) a = Object.assign({ kind: 'strike' }, STRIKE[k](p || 1));
    else if (k === 'sub') { const s = SUB[p]; a = { kind: 'sub', a: s.a, d: s.d, dx: s.dx, df: s.df || -1, ay: s.ay || 0 }; }
    else if (k === 'dive') a = Object.assign({ kind: 'dive' }, DIVES[p]);
    else if (k === 'taunt') a = { kind: 'taunt', frames: TAUNTS[p], dur: TAUNTS[p][TAUNTS[p].length - 1].t };
    else if (GS[k]) a = Object.assign({ kind: 'pair', ground: true }, GS[k](p));
    else if (G[k]) a = Object.assign({ kind: 'pair' }, G[k](p || {}));
  } else a = { kind: tp };
  return cache[id] = a;
}
export function movesFor(cats) { return M.filter(m => cats.includes(m.cat)); }
