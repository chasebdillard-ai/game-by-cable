// Win/loss records and per-wrestler title history (pure, DOM-free; stored in the save file's `records` section).
// A record: { w, l, d, matches, titles: [{ title, name, won, lost, method }], last: [{ date, opp, res, method, type, title }] }
export function emptyRecord() { return { w: 0, l: 0, d: 0, matches: 0, titles: [], last: [] }; }
/**
 * @param recs   records object (id -> record), mutated + returned
 * @param entry  { date, type, method, title (name or null), teams: [[id...], ...], names: {id: name}, winTeam (-1 draw),
 *                 titleChange: { titleId, titleName, newHolders: [ids], oldHolders: [ids] } | null }
 */
export function applyRecords(recs, entry) { recs = recs || {}; const { teams, names = {}, winTeam } = entry; const nm = ids => ids.map(i => names[i] || i).join(' & ');
  teams.forEach((tm, ti) => { const opp = teams.filter((_, k) => k !== ti).map(nm).join(' vs ');
    for (const id of tm) { const r = Object.assign(emptyRecord(), recs[id] || {}); r.matches++; const res = winTeam < 0 ? 'D' : winTeam === ti ? 'W' : 'L'; if (res === 'W') r.w++; else if (res === 'L') r.l++; else r.d++;
      r.last = [{ date: entry.date, opp, res, method: entry.method, type: entry.type, title: entry.title || null }, ...(r.last || [])].slice(0, 10);
      const tc = entry.titleChange; if (tc) { if ((tc.newHolders || []).includes(id) && !(tc.oldHolders || []).includes(id)) r.titles = [...(r.titles || []), { title: tc.titleId, name: tc.titleName, won: entry.date, lost: null, method: entry.method }];
        if ((tc.oldHolders || []).includes(id) && !(tc.newHolders || []).includes(id)) { const open = (r.titles || []).slice().reverse().find(t => t.title === tc.titleId && !t.lost); if (open) open.lost = entry.date; else r.titles = [...(r.titles || []), { title: tc.titleId, name: tc.titleName, won: null, lost: entry.date, method: 'held before this save' }]; } }
      recs[id] = r; } });
  return recs; }
/** days between two YYYY-MM-DD dates (reign length); open reigns count to today */
export function daysBetween(a, b) { if (!a) return null; const p = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return Date.UTC(y, m - 1, d); }; return Math.max(0, Math.round((p(b) - p(a)) / 86400000)); }
