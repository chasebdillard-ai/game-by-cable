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
export function holderCount(t) { const d = String(t.division || '').toLowerCase(); return d.includes('trio') ? 3 : d.includes('tag') ? 2 : 1; }
function sameSet(a, b) { a = a || []; b = b || []; return a.length === b.length && a.every(x => b.includes(x)); }
