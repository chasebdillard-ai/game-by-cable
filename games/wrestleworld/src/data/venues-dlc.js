// Venues that come with a DLC pack (data.js VENUES[v].dlc = pack id): listed and usable only when that pack is owned.
// e.g. 'nxt' (the NXT Arena 2026). Kept out of data.js so the engine/tests never touch ownership.
import { VENUES, VENUE_LIST } from './data.js';
import { owned } from './dlc.js';
/** true if the venue needs no pack, or its pack is owned */
export function venueUsable(v) { const V = VENUES[v]; return !V || !V.dlc || owned(V.dlc); }
/** [id, name] pairs for the venue pickers (Exhibition, ring editor) */
export function venueList() { return VENUE_LIST.filter(([k]) => venueUsable(k)); }
