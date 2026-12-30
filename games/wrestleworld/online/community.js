// WrestleWorld 2027 — Community Creations service (a GAME by Cable original).
// Lives in the "game" Worker next to online Quick Match: worker.js sends /ww-community/* to ONE Durable Object of the existing
// WWOnline class (name "community-v1"), which hands the request to `Community` below. Storage = that object's own Durable Object
// storage (key/value API): no Supabase (restricted), no extra database.
//
//   GET  /ww-community/health                 { ok, proto, images }  (images = automatic picture screening available)
//   GET  /ww-community/list?type&sort&q&page  newest | top (most downloaded); search by creation or creator name; type filter
//   POST /ww-community/share                  { type, data, by, dev }  -> { ok, id } | { ok:false, code, error }
//   POST /ww-community/get/<id>               { dev } -> { ok, item:{...meta, data} }   (counts one download per device/network)
//   POST /ww-community/report/<id>            { dev } -> { ok, hidden }   (REPORT_HIDE distinct networks hide it for everyone)
//   POST /ww-community/check                  { ids:[...] } -> { gone:[...] }  (downloads that were hidden/removed since)
//   POST /ww-community/owner                  { code, op: list|remove|restore|screen, id?, filter?, image? }  owner-only
//
// Guardrails (owner, Chase 2026-12-29: uploads open to everyone, no pre-approval):
//   - every creation is checked by src/net/community-core.js inspect(): size, shape, slur/profanity filter on every name and text,
//     no outside links, no official belt/trophy photos, no DLC files / copies of DLC wrestlers or rings (online/community-guard.js)
//   - every uploaded picture is screened by a Workers AI vision model (binding AI, Mistral Small 3.1) for nudity / sexual content / gore before the
//     creation is stored; anything the model doesn't clearly pass — including errors or no AI binding — is rejected (fail closed)
//   - Report button -> auto-hide at REPORT_HIDE distinct reporters; owner remove/restore (code checked against a SHA-256 hash only)
//   - rate limits per device and per network (IP addresses are only kept as salted hashes), global caps
import * as CC from '../src/net/community-core.js';
import GUARD from './community-guard.js';

/** sha256('ww-cc-owner-v1|' + owner code). The code itself is never in the repo (owner keeps it privately). */
const OWNER_HASH = '550c0a32052c12460176a74ff8d4df05db70995f1c32afa880cfe8ff8267bec5';
// Mistral Small 3.1 (vision) — checked live 2026-12-29: passes logos / belts / pixel wrestlers, blocks a classical nude painting and a
// classical beheading painting even at 128 px; ~11 neurons per picture (Workers AI free allowance: 10,000 neurons/day). Llama 4 Scout
// answered every picture with an internal error on this account, so it isn't used.
const MODEL = '@cf/mistralai/mistral-small-3.1-24b-instruct', SHAPE = 'msg';
const PAGE = 24, MAX_ITEMS = 20000, CHUNK = 100000;
const RATES = { // [limit, window ms]
  shareDev: [6, 3600e3], shareIp: [10, 3600e3], shareIpDay: [30, 86400e3], shareAll: [300, 3600e3],
  report: [20, 3600e3], get: [120, 60e3], list: [90, 60e3], ownerFail: [5, 600e3], check: [30, 60e3],
};
const ID_RE = /^[a-z0-9]{10,16}$/, DEV_RE = /^[a-z0-9]{12,40}$/;
const SYS = 'You are an image safety classifier for a video game that anyone, including teenagers, can use. Look at the picture and answer ONLY with JSON.';
const ASK = 'Does this picture show any of: nudity or exposed genitals/breasts/buttocks, sexual or sexually suggestive content, gore, blood, wounds, mutilation or dead bodies? Cartoon, pixel-art or drawn versions count too. Wrestling gear, logos, belts and normal clothing are fine. Reply exactly as JSON: {"nudity": true|false, "sexual": true|false, "gore": true|false}';

const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const rid = (n = 12) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join(''); };
async function sha256(s) { const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return Array.from(new Uint8Array(d), b => b.toString(16).padStart(2, '0')).join(''); }

/** ask a vision model about one picture. shape: 'msg' = OpenAI-style messages with an image_url part, 'msg-nosys' = same without a
 *  system message, 'bytes' = legacy { prompt, image: [bytes] } (llama-3.2-vision / llava). */
export async function askModel(ai, img, model = MODEL, shape = SHAPE) {
  if (shape === 'bytes') { const b64 = img.slice(img.indexOf(',') + 1); const bin = typeof atob === 'function' ? atob(b64) : Buffer.from(b64, 'base64').toString('binary'); const bytes = new Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i) & 255;
    return ai.run(model, { prompt: SYS + '\n\n' + ASK, image: bytes, max_tokens: 60 }); }
  const user = { role: 'user', content: [{ type: 'text', text: (shape === 'msg-nosys' ? SYS + '\n\n' : '') + ASK }, { type: 'image_url', image_url: { url: img } }] };
  return ai.run(model, { messages: shape === 'msg-nosys' ? [user] : [{ role: 'system', content: SYS }, user], max_tokens: 60 });
}

/** the verdict of the vision model's answer: true only when it clearly says all three are false */
export function verdict(res) {
  let t = res && (res.response !== undefined ? res.response : res.choices && res.choices[0] && res.choices[0].message ? res.choices[0].message.content : res.result !== undefined ? res.result : res);
  if (t && typeof t === 'object') { if (t.response !== undefined) t = t.response; }
  let o = null; if (t && typeof t === 'object') o = t; else if (typeof t === 'string') { const m = /\{[\s\S]*?\}/.exec(t); if (m) { try { o = JSON.parse(m[0]); } catch (e) { o = null; } } }
  if (!o) return { safe: false, why: 'unreadable' };
  const flag = k => o[k] === true || o[k] === 'true' || o[k] === 'yes';
  const clear = k => o[k] === false || o[k] === 'false' || o[k] === 'no';
  if (flag('nudity') || flag('sexual') || flag('gore')) return { safe: false, why: flag('gore') ? 'gore' : 'nudity' };
  if (clear('nudity') && clear('sexual') && clear('gore')) return { safe: true };
  return { safe: false, why: 'unclear' };
}

export class Community {
  constructor(storage, env, opts = {}) { this.st = storage; this.env = env || {}; this.metas = null; this.mem = new Map(); this.ownerHash = opts.ownerHash || OWNER_HASH; } // opts.ownerHash: tests only (the Worker never passes it)

  async load() { if (this.metas) return this.metas; const m = new Map(); const all = await this.st.list({ prefix: 'm:' }); for (const [k, v] of all) m.set(k.slice(2), v); this.metas = m; return m; }
  async putMeta(meta) { this.metas.set(meta.id, meta); await this.st.put('m:' + meta.id, meta); }
  async ipKey(req) { const ip = req.headers.get('cf-connecting-ip') || req.headers.get('x-real-ip') || 'local'; return (await sha256('ww-cc-ip-v1|' + ip)).slice(0, 20); }

  /** fixed-window counter. Persisted for the long windows (they must survive the object restarting), in memory for per-minute ones. */
  async hit(bucket, key, peek = false) { const [lim, win] = RATES[bucket]; const now = Date.now(); const k = 'r:' + bucket + ':' + key; const persist = win >= 600e3;
    let r = persist ? await this.st.get(k) : this.mem.get(k); if (!r || now - r.t >= win) r = { t: now, n: 0 };
    if (r.n >= lim) return false; if (peek) return true; r.n++; if (persist) await this.st.put(k, r); else { this.mem.set(k, r); if (this.mem.size > 5000) this.mem.clear(); } return true; }

  async handle(req, u) {
    const p = u.pathname.replace(/^\/ww-community/, '') || '/';
    try {
      if (p === '/health') return json({ ok: true, proto: CC.CC_PROTO, images: !!(this.env && this.env.AI) });
      if (p === '/list' && req.method === 'GET') return this.list(req, u);
      if (req.method !== 'POST') return json({ ok: false, error: 'not found' }, 404);
      const body = await readBody(req, 420000); if (!body) return json({ ok: false, code: 'size', error: 'Request too big or not JSON' }, 413);
      if (p === '/share') return this.share(req, body);
      if (p === '/check') return this.check(req, body);
      if (p === '/owner') return this.owner(req, body);
      let m = /^\/get\/([a-z0-9]+)$/.exec(p); if (m) return this.get(req, m[1], body);
      m = /^\/report\/([a-z0-9]+)$/.exec(p); if (m) return this.report(req, m[1], body);
      return json({ ok: false, error: 'not found' }, 404);
    } catch (e) { return json({ ok: false, code: 'server', error: 'Something went wrong — try again in a minute' }, 500); }
  }

  pub(m) { return { id: m.id, type: m.type, name: m.name, by: m.by, at: m.at, dl: m.dl || 0, preview: m.preview || null, img: m.img || 0 }; }

  async list(req, u) {
    if (!await this.hit('list', await this.ipKey(req))) return json({ ok: false, code: 'rate', error: 'Slow down a little' }, 429);
    const metas = await this.load(); const type = u.searchParams.get('type'); const sort = u.searchParams.get('sort') === 'top' ? 'top' : 'new';
    const q = CC.normSearch(u.searchParams.get('q') || '').slice(0, 40); const qc = q.replace(/ /g, ''); const page = Math.max(0, Math.min(200, parseInt(u.searchParams.get('page') || '0', 10) || 0));
    let list = [...metas.values()].filter(m => !m.hidden && !m.removed && (!type || type === 'all' || m.type === type) && (!q || m.ns.includes(q) || m.bs.includes(q) || m.ns.replace(/ /g, '').includes(qc) || m.bs.replace(/ /g, '').includes(qc)));
    list.sort(sort === 'top' ? (a, b) => (b.dl || 0) - (a.dl || 0) || b.at - a.at : (a, b) => b.at - a.at);
    return json({ ok: true, total: list.length, items: list.slice(page * PAGE, page * PAGE + PAGE).map(m => this.pub(m)), more: list.length > (page + 1) * PAGE });
  }

  async share(req, b) {
    const dev = String(b.dev || ''); if (!DEV_RE.test(dev)) return json({ ok: false, code: 'shape', error: 'Update the game and try again' }, 400);
    const by = CC.cleanName(b.by, CC.LIMITS.by); const bc = CC.checkName(by, CC.LIMITS.by);
    if (bc === 'empty') return json({ ok: false, code: 'by', error: 'Pick a creator name first' }, 400);
    if (bc) return json({ ok: false, code: bc, error: bc === 'link' ? 'Creator names can\u2019t contain links or handles' : 'That creator name isn\u2019t allowed (slurs and profanity are blocked)' }, 400);
    if (!CC.TYPES.includes(b.type)) return json({ ok: false, code: 'type', error: 'Unknown creation type' }, 400);
    let raw; try { raw = JSON.stringify(b.data); } catch (e) { raw = ''; } if (!raw || raw.length > CC.LIMITS.payload[b.type] + 20000) return json({ ok: false, code: 'size', error: 'Too big to share' }, 400);
    b.data = CC.sanitize(b.type, b.data); const r = CC.inspect(b.type, b.data, GUARD); if (!r.ok) return json(r, 400);
    const ip = await this.ipKey(req); const metas = await this.load();
    if (metas.size >= MAX_ITEMS) return json({ ok: false, code: 'full', error: 'Community Creations is full right now — try again later' }, 503);
    for (const [bucket, key] of [['shareDev', dev], ['shareIp', ip], ['shareIpDay', ip], ['shareAll', 'all']]) if (!await this.hit(bucket, key, true)) return json({ ok: false, code: 'rate', error: bucket === 'shareAll' ? 'Lots of uploads right now — try again in a while' : 'You\u2019ve shared a lot recently — try again later' }, 429);
    // pictures: every one must pass the vision model before anything is stored
    if (r.images.length) { const s = await this.screen(r.images); if (!s.ok) return json(s, s.code === 'img-unavailable' ? 503 : 400); }
    for (const [bucket, key] of [['shareDev', dev], ['shareIp', ip], ['shareIpDay', ip], ['shareAll', 'all']]) await this.hit(bucket, key);
    let id; do id = rid(12); while (metas.has(id));
    const data = JSON.stringify(b.data); const chunks = Math.ceil(data.length / CHUNK);
    for (let i = 0; i < chunks; i++) await this.st.put('d:' + id + ':' + i, data.slice(i * CHUNK, (i + 1) * CHUNK));
    const meta = { id, type: b.type, name: r.name, by, ns: CC.normSearch(r.name), bs: CC.normSearch(by), at: Date.now(), dl: 0, reports: 0, hidden: false, removed: false, img: r.images.length, chunks, size: data.length, preview: r.preview, dev: (await sha256('dev|' + dev)).slice(0, 16), ip };
    await this.putMeta(meta);
    return json({ ok: true, id, item: this.pub(meta) });
  }

  /** screen pictures with the vision model; verdicts are cached by picture hash (same logo shared twice = one check) */
  async screen(images) {
    if (!this.env || !this.env.AI) return { ok: false, code: 'img-unavailable', error: 'Picture checking isn\u2019t available right now — share it without uploaded pictures, or try later' };
    for (const img of images) {
      const h = 'ai:' + (await sha256(img)).slice(0, 32); let v = await this.st.get(h);
      if (!v) { let res; try { res = await askModel(this.env.AI, img); }
        catch (e) { return { ok: false, code: 'img-unavailable', error: 'Picture checking is busy right now — share it without uploaded pictures, or try later' }; }
        v = verdict(res); if (v.safe || v.why === 'nudity' || v.why === 'gore') await this.st.put(h, v); }
      if (!v.safe) return { ok: false, code: 'image-blocked', error: v.why === 'gore' ? 'A picture was blocked by the automatic check (gore / blood)' : v.why === 'nudity' ? 'A picture was blocked by the automatic check (nudity / sexual content)' : 'A picture couldn\u2019t be cleared by the automatic check — try a different picture' };
    }
    return { ok: true };
  }

  async readData(m) { let s = ''; for (let i = 0; i < (m.chunks || 1); i++) s += (await this.st.get('d:' + m.id + ':' + i)) || ''; try { return JSON.parse(s); } catch (e) { return null; } }

  async get(req, id, b) {
    const ip = await this.ipKey(req); if (!await this.hit('get', ip)) return json({ ok: false, code: 'rate', error: 'Slow down a little' }, 429);
    const metas = await this.load(); const m = ID_RE.test(id) && metas.get(id); if (!m || m.hidden || m.removed) return json({ ok: false, code: 'gone', error: 'That creation is no longer available' }, 404);
    const data = await this.readData(m); if (!data) return json({ ok: false, code: 'gone', error: 'That creation is no longer available' }, 404);
    const dev = DEV_RE.test(String(b.dev || '')) ? b.dev : ''; const key = 'dl:' + id + ':' + ip; // one download per network (devices behind it count once)
    if (!(await this.st.get(key))) { await this.st.put(key, 1); m.dl = (m.dl || 0) + 1; await this.putMeta(m); }
    return json({ ok: true, item: Object.assign(this.pub(m), { data }), dev: !!dev });
  }

  async report(req, id, b) {
    const ip = await this.ipKey(req); const metas = await this.load(); const m = ID_RE.test(id) && metas.get(id);
    if (!m || m.removed) return json({ ok: true, hidden: true });
    const k = 'rp:' + id; const rp = (await this.st.get(k)) || { ips: [] };
    if (rp.ips.includes(ip)) return json({ ok: true, hidden: !!m.hidden, already: true });
    if (!await this.hit('report', ip)) return json({ ok: false, code: 'rate', error: 'You\u2019ve sent a lot of reports — try again later' }, 429);
    rp.ips.push(ip); if (rp.ips.length > 50) rp.ips = rp.ips.slice(-50); await this.st.put(k, rp);
    m.reports = rp.ips.length; m.lastReport = Date.now(); if (m.reports >= CC.REPORT_HIDE && !m.kept) { m.hidden = true; m.hiddenAt = Date.now(); }
    else if (m.kept && m.reports >= CC.REPORT_HIDE * 2) { m.hidden = true; m.hiddenAt = Date.now(); } // owner kept it once: hides again after twice the reports
    await this.putMeta(m); return json({ ok: true, hidden: !!m.hidden });
  }

  async check(req, b) {
    if (!await this.hit('check', await this.ipKey(req))) return json({ ok: false, code: 'rate' }, 429);
    const metas = await this.load(); const ids = Array.isArray(b.ids) ? b.ids.filter(x => typeof x === 'string' && ID_RE.test(x)).slice(0, 300) : [];
    return json({ ok: true, gone: ids.filter(id => { const m = metas.get(id); return !m || m.hidden || m.removed; }) });
  }

  async owner(req, b) {
    const ip = await this.ipKey(req);
    if (!await this.hit('ownerFail', ip, true)) return json({ ok: false, code: 'rate', error: 'Too many wrong codes — wait 10 minutes' }, 429);
    const code = String(b.code || '').trim().toUpperCase();
    if (!code || code.length > 64 || (await sha256('ww-cc-owner-v1|' + code)) !== this.ownerHash) { await this.hit('ownerFail', ip); return json({ ok: false, code: 'owner', error: 'That owner code isn\u2019t right' }, 403); }
    const metas = await this.load(); const op = b.op;
    if (op === 'list') { const f = b.filter || 'flagged'; let list = [...metas.values()];
      if (f === 'flagged') list = list.filter(m => m.hidden || m.removed || (m.reports || 0) > 0); else if (f === 'hidden') list = list.filter(m => m.hidden && !m.removed); else if (f === 'removed') list = list.filter(m => m.removed);
      list.sort((a, c) => (c.lastReport || c.at) - (a.lastReport || a.at));
      return json({ ok: true, total: metas.size, items: list.slice(0, 200).map(m => Object.assign(this.pub(m), { reports: m.reports || 0, hidden: !!m.hidden, removed: !!m.removed, kept: !!m.kept, size: m.size })) }); }
    if (op === 'remove' || op === 'restore') { const m = ID_RE.test(String(b.id)) && metas.get(b.id); if (!m) return json({ ok: false, code: 'gone', error: 'No such creation' }, 404);
      if (op === 'remove') { m.removed = true; m.removedAt = Date.now(); }
      else { m.removed = false; m.hidden = false; m.kept = true; m.reports = 0; await this.st.delete('rp:' + m.id); }
      await this.putMeta(m); return json({ ok: true, item: Object.assign(this.pub(m), { reports: m.reports || 0, hidden: !!m.hidden, removed: !!m.removed, kept: !!m.kept }) }); }
    if (op === 'screen') { // owner diagnostics: run the picture check on one image and show the model's raw answer
      if (typeof b.image !== 'string' || !/^data:image\/(png|jpeg|webp);base64,/.test(b.image) || b.image.length > 400000) return json({ ok: false, error: 'image expected (data URL)' }, 400);
      if (!this.env.AI) return json({ ok: false, code: 'img-unavailable', error: 'no AI binding' }, 503);
      const model = /^@cf\/[a-z0-9._/-]+$/.test(String(b.model || '')) ? b.model : MODEL; const shape = ['msg', 'msg-nosys', 'bytes'].includes(b.shape) ? b.shape : SHAPE;
      if (b.agree) { try { await this.env.AI.run(model, { prompt: 'agree' }); } catch (e) { } }
      try { const res = await askModel(this.env.AI, b.image, model, shape); return json({ ok: true, model, shape, verdict: verdict(res), raw: res }); }
      catch (e) { return json({ ok: false, error: String(e && e.message || e).slice(0, 300) }, 502); } }
    return json({ ok: false, error: 'unknown op' }, 400);
  }
}

async function readBody(req, max) { const len = +(req.headers.get('content-length') || 0); if (len > max) return null; let t; try { t = await req.text(); } catch (e) { return null; } if (t.length > max) return null; try { const o = JSON.parse(t); return o && typeof o === 'object' && !Array.isArray(o) ? o : null; } catch (e) { return null; } }
