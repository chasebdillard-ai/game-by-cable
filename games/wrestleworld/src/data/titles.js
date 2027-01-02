export function localDate(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
// Championship logic: who holds what, title matches, title changes and lineage. DOM-free (tested in tests/editors.mjs).
// A title's state is { holders: [wrestlerId...], history: [reign...] } where a reign is
// { holders, names, won (ISO date or null), lost, method, from (previous holders' names), defenses, reign (1-based number) }.

/** Does a title change hands on this finish? Titles never change on DQ or count-out (classic rule) unless allowDQ. */
export function changesHands(method, allowDQ = false) { const m = String(method || '').toLowerCase(); if (allowDQ) return true; return !(m.includes('disqual') || m.includes('dq') || m.includes('count-out') || m.includes('count out') || m.includes('countout')); }

/**
 * Apply a finished title match to a title.
 * @param title  { id, name, holders, history }
 * @param r      { winners: [ids], losers: [ids], method, date, names: {id: name}, draw, allowDQ, event }
 * @returns      { title (new object), outcome: 'new' | 'retain' | 'vacant-filled' | 'no-change', reign }
 */
export function applyTitleResult(title, r) {
  const t = JSON.parse(JSON.stringify(title)); t.holders = t.holders || []; t.history = t.history || [];
  const names = r.names || {}; const nm = ids => ids.map(id => names[id] || id);
  const date = r.date || localDate();
  const champIn = t.holders.length > 0 && t.holders.some(h => (r.winners || []).includes(h) || (r.losers || []).includes(h));
  const champWon = t.holders.length > 0 && t.holders.every(h => (r.winners || []).includes(h));
  // seed lineage with the current champions if they have no recorded reign yet
  if (t.holders.length && !t.history.length) t.history.push({ holders: t.holders.slice(), names: nm(t.holders), won: null, lost: null, method: 'Inaugural / pack default', from: [], defenses: 0, reign: 1 });
  const cur = t.history[t.history.length - 1];
  if (r.draw || !(r.winners || []).length) { if (cur && champIn) cur.defenses++; return { title: t, outcome: 'retain', reign: cur }; }
  if (champWon) { if (cur) cur.defenses++; return { title: t, outcome: 'retain', reign: cur }; }
  if (champIn && !changesHands(r.method, r.allowDQ)) { if (cur) cur.defenses++; return { title: t, outcome: 'retain', reign: cur, note: 'Champion lost by ' + r.method + ' — title does not change hands' }; }
  // new champions (or the title was vacant / champion not in the match)
  const prev = t.holders.slice(); if (cur && prev.length) cur.lost = date;
  const prior = t.history.filter(h => sameSet(h.holders, r.winners)).length;
  const reign = { holders: r.winners.slice(), names: nm(r.winners), won: date, lost: null, method: r.method || '', from: cur && prev.length ? cur.names : [], defenses: 0, reign: t.history.length + 1, timesHeld: prior + 1, event: r.event || '' };
  t.history.push(reign); t.holders = r.winners.slice();
  return { title: t, outcome: prev.length ? 'new' : 'vacant-filled', reign };
}
export function vacate(title, date) { const t = JSON.parse(JSON.stringify(title)); const cur = (t.history || [])[t.history.length - 1]; if (cur && t.holders && t.holders.length) cur.lost = date || localDate(); t.holders = []; t.history = t.history || []; t.history.push({ holders: [], names: ['VACANT'], won: date || localDate(), lost: null, method: 'Vacated', from: cur ? cur.names : [], defenses: 0, reign: t.history.length + 1 }); return t; }
/** Titles held by a wrestler id. */
export function titlesOf(titles, wid) { return titles.filter(t => (t.holders || []).includes(wid)); }
/** How many holders a title needs (Tag = 2, Trios = 3, else 1). */
export function holderCount(t) { if (t && [1, 2, 3].includes(+t.teamSize)) return +t.teamSize; const d = String((t && t.division) || '').toLowerCase(); return d.includes('trio') || d.includes('six') ? 3 : d.includes('tag') ? 2 : 1; }
/** Titles that can be on the line: same team size (1v1 singles, 2v2 tag, 3v3 trios); WarCage also allows a smaller title (the fall scorer + partners become champions). */
/** label tag after a title's name in pickers: LEGACY titles (retired designs, e.g. the premium DLC pack's 1988–1998 'Winged Eagle' world title)
 *  have no current champion until someone wins one in this save; every other empty title reads '(vacant)' */
export function titleTag(t) { const v = !(t.holders || []).length; return t.legacy ? (v ? ' (legacy \u00b7 vacant)' : ' (legacy)') : v ? ' (vacant)' : ''; }
export function eligibleTitles(titles, size, type) { return titles.filter(t => holderCount(t) === size || (type === 'warcage' && holderCount(t) < size)); }
function sameSet(a, b) { a = a || []; b = b || []; return a.length === b.length && a.every(x => b.includes(x)); }

/**
 * Title rules per match type (Phase 3: any match type can be a title match). Returns which finishes change the title
 * and a one-line explanation used by the Exhibition menu and the results screen.
 *  - Normal / Submission: DQ and count-out never change the title (classic rule).
 *  - No DQ, FCA, Cage, Ladder, Barbed wire, WarCage, multi-person: no DQ or count-out exists, every decisive finish changes it
 *    (Cage: pin, submission or escape; Ladder: only retrieving the belt; multi-person: the champion does not have to be pinned).
 *  - A draw (time limit, double count-out) never changes the title.
 */
export function titleRules(type, opts = {}) { const sides = opts.sides || 2;
  const finishes = { normal: 'pinfall or submission', nodq: 'pinfall or submission', submission: 'submission', fca: 'pinfall or submission anywhere', cage: 'pinfall, submission or escaping the cage', ladder: 'retrieving the championship from above the ring', warcage: 'pinfall or submission (after every entrant is in)', chamber: 'being the last one left (eliminations by pinfall or submission)', tables: 'putting the opponent through a table', royal: 'being the last one left in the ring (eliminations: over the top rope, both feet on the floor)', rumble: 'being the last one left in the Royal Rumble (timed entries; eliminations: over the top rope, both feet on the floor)', asylum: 'being the first to climb out through the hole in the top of the dome', punjabi: 'being the first to escape both bamboo cages and touch the arena floor' }[type] || 'pinfall or submission';
  const noDQ = type !== 'normal' && type !== 'submission' || opts.barbed || sides > 2;
  let txt = 'Title changes hands on ' + finishes + '.';
  if (!noDQ) txt += ' Not on DQ or count-out.';
  if (sides > 2) txt += type === 'asylum' || type === 'punjabi' ? ' Whoever gets out first wins the title — the champion does not have to be beaten.' : ' The champion does not have to be the one pinned.';
  if (opts.teamSize && opts.holders && opts.teamSize > opts.holders) txt += ` The wrestler who scores the fall (plus ${opts.holders - 1 ? 'a partner' : 'nobody else'}) becomes champion.`;
  return { allowDQ: false, finishes, text: txt, changes: m => changesHands(m) && !/draw/i.test(m) };
}
/** Who gets the title when the winning team is bigger than the title needs (WarCage, 3v3 for a tag title): champions first if they are on it, then the fall scorer, then partners. */
export function newHolders(title, winners, scorer, n) { n = n || holderCount(title); const held = (title.holders || []).filter(h => winners.includes(h));
  const order = []; const add = id => { if (id && winners.includes(id) && !order.includes(id)) order.push(id); };
  if (held.length >= Math.min(n, (title.holders || []).length) && held.length) held.forEach(add); add(scorer); winners.forEach(add); return order.slice(0, n); }
