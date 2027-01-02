// WrestleWorld 2027 — online protocol helpers (DOM-free: used by the game and by tests in Node). A GAME by Cable original.
// Model: host-authoritative. The host runs the real Match at 60 Hz and sends compact state snapshots (net/snap.js) ~20/s;
// the guest sends its controller state and renders the host's state, interpolated. See ARCHITECTURE.md "Online".
import { VENUES, ARENA_SIZES } from '../data/data.js';
export const PROTO = 1; // bump on any change to messages or snapshots (the server only pairs players with the same number; online/worker.js PROTO)
/** same order as input/input.js ACTIONS (input.js touches window, so it can't be imported in Node; tests/online.mjs checks they match) */
export const ACTIONS = ['up', 'down', 'left', 'right', 'weak', 'med', 'strong', 'run', 'pin', 'use', 'taunt', 'pause'];
export const SNAP_EVERY = 3; // host sends a snapshot every 3 sim steps = 20 per second
/** singles-friendly match types for Quick Match (owner 2026-12-29: no battle royal / multi-man) */
export const ONLINE_TYPES = ['normal', 'nodq', 'submission', 'fca', 'cage'];
/** Steel Cage look the host may pick (optional `cage` in the setup; missing = 'steel', so older peers still match) — keep in step with CAGE_STYLES in data.js.
 * A guest that does not know the host's style (an older build) plays the standard steel cage instead of refusing the match. */
export const ONLINE_CAGES = ['steel', 'blue', 'reaper'];
export const ONLINE_VENUES = Object.keys(VENUES).filter(v => v !== 'cruise' && !VENUES[v].dlc); /* DLC venues (the NXT Arena) never online */ // cruise rolls the camera; keep the view steady online
export const ONLINE_SIZES = ARENA_SIZES.map(s => s[0]).filter(s => s !== 'tiny');
export const SEARCH_CPU_OFFER = 45; // seconds of searching before "Play the CPU while you wait"

// -------- controller state: 12 actions as bits, direction as 0..8 --------
export function encodeInput(p) { let h = 0, pr = 0; ACTIONS.forEach((a, i) => { if (p.held && p.held[a]) h |= 1 << i; if (p.pressed && p.pressed[a]) pr |= 1 << i; });
  return { d: (clampDir(p.dx) + 1) + (clampDir(p.dy) + 1) * 3, h, p: pr }; }
export function decodeInput(o) { const d = o.d | 0, held = {}, pressed = {}; ACTIONS.forEach((a, i) => { held[a] = !!(o.h & (1 << i)); if (o.p & (1 << i)) pressed[a] = true; });
  return { dx: (d % 3) - 1, dy: Math.floor(d / 3) % 3 - 1, held, pressed }; }
const clampDir = v => v > 0 ? 1 : v < 0 ? -1 : 0;
export const validInput = o => !!o && Number.isInteger(o.d) && o.d >= 0 && o.d <= 8 && Number.isInteger(o.h) && o.h >= 0 && o.h < 4096 && Number.isInteger(o.p) && o.p >= 0 && o.p < 4096 && (o.c === undefined || (typeof o.c === 'number' && Number.isFinite(o.c)));

/** parse + sanity-check one network message; returns null for anything malformed (dropped silently) */
export function parseMsg(s, maxLen = 32768) { if (typeof s !== 'string' || s.length > maxLen || s.charCodeAt(0) !== 123) return null; let o; try { o = JSON.parse(s); } catch (e) { return null; }
  if (!o || typeof o !== 'object' || Array.isArray(o) || typeof o.t !== 'string' || o.t.length > 12) return null; return o; }

/** the match the host picked, checked on the guest before it builds anything (ids must exist in the shipped packs) */
export function validSetup(s, has) { return !!s && Array.isArray(s.teams) && s.teams.length === 2 && s.teams.every(t => Array.isArray(t) && t.length === 1 && typeof t[0] === 'string' && has.wrestler(t[0]))
  && typeof s.arenaId === 'string' && has.arena(s.arenaId) && ONLINE_TYPES.includes(s.type) && ONLINE_VENUES.includes(s.venue) && ONLINE_SIZES.includes(s.size) && (s.cage === undefined || (typeof s.cage === 'string' && s.cage.length <= 24)); } // unknown cage style = standard steel (startNetMatch)

export const randomSid = () => Array.from({ length: 12 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
