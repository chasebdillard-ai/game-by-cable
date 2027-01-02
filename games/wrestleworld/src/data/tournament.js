// Tournaments (pure, DOM-free — tested in tests/tournament.mjs). Stored in the save file's `tournaments` section.
//
// A tournament: { id, name, purpose, titleId, trophyId, format, teamSize, bracketSize, blocks, seeding,
//   entrants: [{ key, members: [wrestlerId...], name, seed }], rounds: [{ type }] (one per elimination round, last = final),
//   blockType, finalType, status: 'setup'|'running'|'done', created, year, matches: [...], champion: entrantIndex|null, applied }
// A match: { id, stage: 'bracket'|'block'|'final', round, slot, block, a, b (entrant index, null = bye / empty, undefined = TBD),
//   winner (entrant index), status: 'pending'|'done'|'bye', method, mode: 'play'|'watch'|'sim', date }
//
// Purposes: 'trophy' (winner's name goes into the trophy's history), 'vacant' (title is vacated when the tournament starts,
// the winner becomes champion — lineage method "Won tournament"), 'contender' (winner gets the #1 Contender tag for a title),
// 'none' (bragging rights). No draws anywhere (Chase, 2026-12-28): the engine always produces a winner and so does quickSim.
export const PURPOSES = [['trophy', 'Trophy / cup tournament'], ['vacant', 'Crown a VACANT championship'], ['contender', 'Crown a #1 contender'], ['none', 'Just for glory']];
export const FORMATS = [['single', 'Single elimination bracket'], ['blocks', 'Round robin blocks (points) + final'], ['royal', 'Battle Royal (over the top rope; heats of up to 6 + final)']];
/** Battle Royal format: singles only, 3–36 entrants. Up to 6 = one battle royal. More = heats of up to 6 (snake by seed); the final takes
 *  the last two in the ring of each heat when there are 2–3 heats, the heat winners when there are 4–6. Royal matches carry `ents` (entrant indices). */
export const ROYAL_MAX = 36, ROYAL_HEAT = 6;
export const SEEDINGS = [['manual', 'Manual (entry order)'], ['random', 'Random draw'], ['record', 'By W-L record']];
export const BRACKET_SIZES = [4, 8, 16, 32];
export const POINTS = { win: 2, loss: 0 };

const nextPow2 = n => { let p = 1; while (p < n) p *= 2; return p; };
/** standard bracket order of seeds: 1 v N, and 1 and 2 can only meet in the final (e.g. 8 → 1,8,4,5,2,7,3,6) */
export function seedOrder(n) { let a = [1, 2]; while (a.length < n) { const L = a.length * 2 + 1; a = a.flatMap(s => [s, L - s]); } return a; }
export function roundCount(t) { return Math.round(Math.log2(t.bracketSize || nextPow2(t.entrants.length))); }
export function roundName(t, r, total) { total = total || roundCount(t); const left = total - r; return left === 0 ? 'Final' : left === 1 ? 'Semifinals' : left === 2 ? 'Quarterfinals' : 'Round of ' + Math.pow(2, left + 1); }
export function entrantName(t, i, nameOf = id => id) { if (i === null) return 'BYE'; if (i === undefined) return 'TBD'; const e = t.entrants[i]; return e ? (e.name || e.members.map(nameOf).join(' & ')) : '?'; }

export function newTournament(o = {}) { const ts = o.teamSize || 1; return Object.assign({ id: o.id || 'tourney-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: 'New Tournament', purpose: 'trophy', titleId: null, trophyId: null, format: 'single', teamSize: ts, bracketSize: 8, blocks: 2, seeding: 'manual',
  entrants: [], rounds: [], blockType: 'normal', finalType: 'normal', status: 'setup', created: null, year: null, matches: [], champion: null, applied: false, control: {} }, o); }
/** keep `rounds` as long as the bracket has rounds (default match type normal) */
export function fitRounds(t) { const n = roundCount(t); const r = (t.rounds || []).slice(0, n); while (r.length < n) r.push({ type: 'normal' }); t.rounds = r; return t; }

/** apply the seeding rule; rating(entrant) → number (W-L based) for 'record'; rng for 'random' */
export function seedEntrants(t, { rating, rng = Math.random } = {}) { const E = t.entrants.slice();
  if (t.seeding === 'random') { for (let i = E.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [E[i], E[j]] = [E[j], E[i]]; } }
  else if (t.seeding === 'record' && rating) E.sort((a, b) => rating(b) - rating(a));
  E.forEach((e, i) => e.seed = i + 1); t.entrants = E; return t; }

/** build the matches (bracket or blocks) and start the tournament */
export function startTournament(t, opts = {}) { if (t.entrants.length < 2) throw new Error('A tournament needs at least 2 entrants');
  seedEntrants(t, opts); t.status = 'running'; t.created = opts.date || t.created; t.year = t.year || (t.created ? +String(t.created).slice(0, 4) : null); t.matches = []; t.champion = null; t.applied = false;
  if (t.format === 'royal' && (t.entrants.length < 3 || t.teamSize !== 1)) throw new Error('A battle royal tournament needs 3+ singles entrants');
  if (t.format === 'blocks') buildBlocks(t); else if (t.format === 'royal') buildRoyal(t); else buildBracket(t); resolve(t); return t; }

function buildRoyal(t) { const N = Math.min(ROYAL_MAX, t.entrants.length); t.entrants.length = N; const H = Math.ceil(N / ROYAL_HEAT);
  if (H <= 1) { const ents = t.entrants.map((_, i) => i); t.matches.push({ id: 'final', stage: 'final', round: 1, ents, a: ents[0], b: ents[1], winner: null, status: 'pending' }); return; }
  const heats = Array.from({ length: H }, () => []); for (let i = 0; i < N; i++) { const row = Math.floor(i / H), col = i % H; heats[row % 2 ? H - 1 - col : col].push(i); }
  heats.forEach((ents, k) => t.matches.push({ id: 'h' + k, stage: 'heat', heat: k, round: 1, ents, a: ents[0], b: ents[1], winner: null, status: 'pending' }));
  t.matches.push({ id: 'final', stage: 'final', round: 2, ents: undefined, a: undefined, b: undefined, winner: null, status: 'pending' }); }
/** who qualifies for the battle royal final from the finished heats */
export function royalQualifiers(t) { const hs = t.matches.filter(m => m.stage === 'heat'); const two = hs.length <= 3; return hs.flatMap(m => two && m.runnerUp != null ? [m.winner, m.runnerUp] : [m.winner]); }

function buildBracket(t) { const N = Math.max(2, Math.min(32, Math.max(t.bracketSize || 0, nextPow2(t.entrants.length)))); t.bracketSize = N; fitRounds(t); const R = roundCount(t);
  const order = seedOrder(N); const idx = s => s <= t.entrants.length ? s - 1 : null; // seed → entrant index, beyond the field = bye
  for (let i = 0; i < N / 2; i++) t.matches.push({ id: `r1m${i}`, stage: 'bracket', round: 1, slot: i, a: idx(order[2 * i]), b: idx(order[2 * i + 1]), winner: null, status: 'pending' });
  for (let r = 2; r <= R; r++) for (let i = 0; i < N / Math.pow(2, r); i++) t.matches.push({ id: `r${r}m${i}`, stage: r === R ? 'final' : 'bracket', round: r, slot: i, a: undefined, b: undefined, winner: null, status: 'pending' }); }

function buildBlocks(t) { const B = Math.max(1, Math.min(2, t.blocks || 1, Math.floor(t.entrants.length / 2))); t.blocks = B; const blocks = Array.from({ length: B }, () => []);
  t.entrants.forEach((e, i) => { const row = Math.floor(i / B), col = i % B; blocks[row % 2 ? B - 1 - col : col].push(i); }); // snake by seed
  t.blockOf = {}; blocks.forEach((bl, k) => { for (const i of bl) t.blockOf[i] = k; let n = 0; for (let x = 0; x < bl.length; x++) for (let y = x + 1; y < bl.length; y++) t.matches.push({ id: `b${k}m${n++}`, stage: 'block', block: k, round: 1, a: bl[x], b: bl[y], winner: null, status: 'pending' }); });
  t.matches.push({ id: 'final', stage: 'final', round: 2, a: undefined, b: undefined, winner: null, status: 'pending' }); }

export const blockName = k => 'Block ' + String.fromCharCode(65 + k);
/** block standings: [{ i, pts, w, l, played }] sorted by points, head-to-head, wins, seed */
export function standings(t, k) { const ids = Object.keys(t.blockOf || {}).map(Number).filter(i => t.blockOf[i] === k); const row = Object.fromEntries(ids.map(i => [i, { i, pts: 0, w: 0, l: 0, played: 0 }]));
  for (const m of t.matches) if (m.stage === 'block' && m.block === k && m.status === 'done') { const lo = m.winner === m.a ? m.b : m.a; row[m.winner].w++; row[m.winner].pts += POINTS.win; row[lo].l++; row[lo].pts += POINTS.loss; row[m.winner].played++; row[lo].played++; }
  const h2h = (x, y) => { const m = t.matches.find(q => q.stage === 'block' && q.status === 'done' && ((q.a === x && q.b === y) || (q.a === y && q.b === x))); return m ? (m.winner === x ? -1 : 1) : 0; };
  return Object.values(row).sort((p, q) => q.pts - p.pts || h2h(p.i, q.i) || q.w - p.w || t.entrants[p.i].seed - t.entrants[q.i].seed); }

/** fill later rounds from earlier winners, auto-advance byes; finish the tournament when the final is decided */
export function resolve(t) { let changed = true;
  while (changed) { changed = false;
    for (const m of t.matches) { if (m.status !== 'pending') continue;
      if (t.format === 'royal') { if (m.stage === 'final' && m.ents === undefined && t.matches.every(q => q.stage !== 'heat' || q.status === 'done')) { m.ents = royalQualifiers(t); m.a = m.ents[0]; m.b = m.ents[1]; changed = true; } continue; }
      if (m.stage !== 'block' && t.format !== 'blocks' && m.round > 1) { const fa = t.matches.find(q => q.round === m.round - 1 && q.slot === 2 * m.slot), fb = t.matches.find(q => q.round === m.round - 1 && q.slot === 2 * m.slot + 1);
        if (m.a === undefined && fa && fa.status !== 'pending') { m.a = fa.winner; changed = true; } if (m.b === undefined && fb && fb.status !== 'pending') { m.b = fb.winner; changed = true; } }
      if (t.format === 'blocks' && m.stage === 'final' && m.a === undefined && t.matches.every(q => q.stage !== 'block' || q.status === 'done')) { const B = t.blocks; if (B === 1) { const s = standings(t, 0); m.a = s[0].i; m.b = s[1] ? s[1].i : null; } else { m.a = standings(t, 0)[0].i; m.b = standings(t, 1)[0].i; } changed = true; }
      if (m.a !== undefined && m.b !== undefined && (m.a === null || m.b === null)) { m.winner = m.a === null ? m.b : m.a; m.status = 'bye'; changed = true; } } }
  const fin = t.matches.find(m => m.stage === 'final'); if (fin && fin.status !== 'pending' && fin.winner !== null && fin.winner !== undefined) { t.status = 'done'; t.champion = fin.winner; }
  return t; }

/** the next match that can be played (both entrants known) */
export function nextMatch(t) { return t.matches.find(m => m.status === 'pending' && m.a !== undefined && m.b !== undefined && m.a !== null && m.b !== null) || null; }
export function playable(t) { return t.matches.filter(m => m.status === 'pending' && m.a != null && m.b != null); }
/** match type for a match: per elimination round, or block / final type */
export function matchType(t, m) { if (t.format === 'royal') return 'royal'; if (t.format === 'blocks') return m.stage === 'final' ? (t.finalType || 'normal') : (t.blockType || 'normal'); fitRounds(t); return (t.rounds[m.round - 1] || {}).type || 'normal'; }
export function matchLabel(t, m) { if (t.format === 'royal') return m.stage === 'heat' ? 'Heat ' + (m.heat + 1) : t.matches.length > 1 ? 'Battle Royal Final' : 'Battle Royal'; return t.format === 'blocks' ? (m.stage === 'final' ? 'Final' : blockName(m.block)) : roundName(t, m.round); }

/** record a finished tournament match. side: 'a' | 'b' (no draws). */
export function reportResult(t, matchId, side, info = {}) { const m = t.matches.find(x => x.id === matchId); if (!m || m.status !== 'pending') return t;
  if (side !== 'a' && side !== 'b') throw new Error('tournament matches always have a winner'); m.winner = side === 'a' ? m.a : m.b; m.status = 'done'; m.method = info.method || ''; m.mode = info.mode || ''; m.date = info.date || ''; m.matchType = info.type || matchType(t, m);
  return resolve(t); }

/** record a finished battle royal: winner = entrant index, order = entrant indices in elimination order (last = runner-up) */
export function reportRoyal(t, matchId, winner, info = {}) { const m = t.matches.find(x => x.id === matchId); if (!m || m.status !== 'pending') return t; if (!m.ents || !m.ents.includes(winner)) throw new Error('battle royal winner must be in the match');
  const order = (info.order || []).filter(i => m.ents.includes(i) && i !== winner); for (const i of m.ents) if (i !== winner && !order.includes(i)) order.unshift(i);
  m.winner = winner; m.order = order; m.runnerUp = order[order.length - 1]; m.status = 'done'; m.method = info.method || 'Battle Royal'; m.mode = info.mode || ''; m.date = info.date || ''; m.matchType = 'royal'; return resolve(t); }
/** instant battle royal: each elimination removes someone weighted toward the weaker ratings; always a winner */
export function quickSimRoyal(t, m, rating, rng = Math.random) { const left = m.ents.slice(); const order = [];
  while (left.length > 1) { const w = left.map(i => Math.exp(-rating(t.entrants[i]) / 9)); const tot = w.reduce((a, b) => a + b, 0); let r = rng() * tot, k = 0; while (k < left.length - 1 && (r -= w[k]) > 0) k++; order.push(left.splice(k, 1)[0]); }
  return { winner: left[0], order, method: 'Battle Royal (sim)' }; }
/** instant simulation: a weighted coin from each side's rating (stats + record); always a winner */
export function quickSim(t, m, rating, rng = Math.random) { const ra = rating(t.entrants[m.a]), rb = rating(t.entrants[m.b]); const pa = 1 / (1 + Math.exp(-(ra - rb) / 9)); const type = matchType(t, m);
  const meth = { ladder: ['Ladder Retrieval'], cage: ['Pinfall', 'Escaped through the Door', 'Escaped over the Cage'], submission: ['Submission'], warcage: ['Pinfall', 'Submission'], chamber: ['Pinfall', 'Submission'], tables: ['Tables'], asylum: ['Escaped through the Dome'], punjabi: ['Escaped the Punjabi Prison'] }[type] || ['Pinfall', 'Pinfall', 'Submission'];
  return { side: rng() < pa ? 'a' : 'b', method: meth[Math.floor(rng() * meth.length)] + ' (sim)' }; }

/** what the tournament win means, for the store to apply (pure: returns a description) */
export function outcome(t, nameOf = id => id) { if (t.status !== 'done' || t.champion === null || t.champion === undefined) return null; const e = t.entrants[t.champion]; const fin = t.matches.find(m => m.stage === 'final');
  const loser = fin ? t.entrants[fin.ents ? fin.runnerUp : fin.winner === fin.a ? fin.b : fin.a] : null;
  return { purpose: t.purpose, titleId: t.titleId, trophyId: t.trophyId, members: e.members.slice(), name: entrantName(t, t.champion, nameOf), runnerUp: loser ? loser.members.slice() : [], method: fin && fin.method, tournament: t.name, year: t.year }; }
