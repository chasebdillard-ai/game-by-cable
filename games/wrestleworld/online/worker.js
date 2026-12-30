// WrestleWorld 2027 — online Quick Match service (a GAME by Cable original).
// Runs inside the "game" Cloudflare Worker (wrangler.jsonc: main + Durable Object WWOnline). The Worker only runs for
// /ww-online/* (assets.run_worker_first); every other request is the static site exactly as before.
//
//   /ww-online/health        GET  -> { ok, proto }
//   /ww-online/q             WebSocket: matchmaking queue (one Durable Object named "lobby")
//   /ww-online/m/<matchId>   WebSocket: one match room (one Durable Object per match) — relays the two players' messages
//                             (game state, inputs, WebRTC signalling) and tells a player when the other one left.
//
// Privacy / safety (owner 2026-12-29): online matches use no account data, no chat, no names typed by players. The server keeps nothing on disk:
// everything lives in memory / socket attachments and is gone when the sockets close. Player tags ("Player 4821") are made
// here. Messages are size- and rate-limited; anything malformed is dropped.
//
// 2026-12-29: Community Creations (players share rings/promotions/belts/wrestlers) also lives here: /ww-community/* goes to ONE
// object of this same class named "community-v1", which hands it to online/community.js (Durable Object storage; Workers AI
// binding AI screens uploaded pictures). See that file and games/wrestleworld/AGENTS.md "Community Creations".
import { Community } from './community.js';
import { Accounts } from './accounts.js';
const PROTO = 1; // keep in step with src/net/proto.js PROTO (only handlers + the Durable Object class may be exported from a Worker module)
const ID_RE = /^[a-z0-9]{16,32}$/;
const WID_RE = /^[A-Za-z0-9_.:\-]{1,64}$/;
const SID_RE = /^[a-z0-9]{8,24}$/;
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*' } });
const rid = (n = 20) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join(''); };
const tagNo = () => { const a = new Uint32Array(1); crypto.getRandomValues(a); return 1000 + (a[0] % 9000); };

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (u.pathname.startsWith('/ww-online/')) return online(req, env, u);
    if (u.pathname.startsWith('/ww-community/')) return community(req, env, u);
    if (u.pathname.startsWith('/ww-account/')) return account(req, env, u);
    return env.ASSETS ? env.ASSETS.fetch(req) : new Response('Not found', { status: 404 });
  },
};

async function online(req, env, u) {
  const p = u.pathname;
  if (p === '/ww-online/health') return json({ ok: true, proto: PROTO });
  if (!env.WW_ONLINE) return json({ ok: false, error: 'not configured' }, 503);
  if (p === '/ww-online/q' || p === '/ww-online/stats') return env.WW_ONLINE.get(env.WW_ONLINE.idFromName('lobby-v' + PROTO)).fetch(req);
  const m = /^\/ww-online\/m\/([a-z0-9]+)$/.exec(p);
  if (m && ID_RE.test(m[1])) return env.WW_ONLINE.get(env.WW_ONLINE.idFromName('m:' + m[1])).fetch(req);
  return json({ ok: false, error: 'not found' }, 404);
}

async function community(req, env, u) {
  if (!env.WW_ONLINE) return json({ ok: false, error: 'not configured' }, 503);
  return env.WW_ONLINE.get(env.WW_ONLINE.idFromName('community-v1')).fetch(req);
}

// 2026-12-30: WrestleWorld player accounts + cloud saves: /ww-account/* goes to ONE object of this class named "accounts-v1", which hands
// it to online/accounts.js (Durable Object storage; separate WrestleWorld accounts, not the Cable site's login). See AGENTS.md "Accounts".
async function account(req, env, u) {
  if (u.pathname === '/ww-account/health') return json({ ok: true, proto: 1, stored: !!env.WW_ONLINE });
  if (!env.WW_ONLINE) return json({ ok: false, error: 'not configured' }, 503);
  return env.WW_ONLINE.get(env.WW_ONLINE.idFromName('accounts-v1')).fetch(req);
}

/** One class for both kinds of object: the lobby (name "lobby-v1") and match rooms (name "m:<id>"). Uses the WebSocket
 *  Hibernation API (ctx.acceptWebSocket + webSocketMessage/Close) so an idle lobby costs nothing. */
export class WWOnline {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; this.rate = new Map(); }

  async fetch(req) {
    const u = new URL(req.url);
    if (u.pathname.startsWith('/ww-account/')) { if (!this.acct) this.acct = new Accounts(this.ctx.storage, this.env); return this.acct.handle(req, u); }
    if (u.pathname.startsWith('/ww-community/')) { if (!this.cc) this.cc = new Community(this.ctx.storage, this.env); return this.cc.handle(req, u); }
    if (u.pathname === '/ww-online/stats') { const q = this.ctx.getWebSockets('q').filter(ws => (this.att(ws).st === 'q')).length; return json({ ok: true, searching: q }); }
    if ((req.headers.get('Upgrade') || '').toLowerCase() !== 'websocket') return json({ ok: false, error: 'websocket expected' }, 426);
    const pair = new WebSocketPair(); const [client, server] = Object.values(pair);
    const r = this.accept(server, u); if (r) return r;
    return new Response(null, { status: 101, webSocket: client });
  }

  /** take a server-side socket (split out of fetch so tests can drive it without the Workers runtime). Returns a Response to refuse. */
  accept(ws, u) {
    if (u.pathname === '/ww-online/q') { this.ctx.acceptWebSocket(ws, ['q']); this.setAtt(ws, { st: 'new', at: Date.now() }); return null; }
    const m = /^\/ww-online\/m\/([a-z0-9]+)$/.exec(u.pathname); const role = u.searchParams.get('r');
    if (!m || (role !== 'h' && role !== 'g')) return json({ ok: false }, 400);
    // a room holds exactly one host and one guest; a second socket for a role replaces a dead one only
    for (const old of this.ctx.getWebSockets(role)) { try { old.close(4000, 'replaced'); } catch (e) {} }
    this.ctx.acceptWebSocket(ws, [role, 'room']); this.setAtt(ws, { role, at: Date.now(), room: m[1] });
    const other = this.peer(role);
    if (other) { this.send(ws, { t: 'ready' }); this.send(other, { t: 'ready' }); }
    else this.ctx.storage && this.ctx.storage.setAlarm && this.ctx.storage.setAlarm(Date.now() + 20000).catch(() => {}); // no-show check
    return null;
  }

  att(ws) { try { return ws.deserializeAttachment() || {}; } catch (e) { return {}; } }
  setAtt(ws, a) { try { ws.serializeAttachment(a); } catch (e) {} }
  send(ws, o) { try { ws.send(typeof o === 'string' ? o : JSON.stringify(o)); } catch (e) {} }
  peer(role) { return this.ctx.getWebSockets(role === 'h' ? 'g' : 'h')[0] || null; }

  /** sliding one-second budget per socket; returns false when the message should be dropped (and closes floods) */
  allow(ws, perSec) { const now = Date.now(); let r = this.rate.get(ws); if (!r || now - r.t >= 1000) { r = { t: now, n: 0, over: r ? r.over : 0 }; this.rate.set(ws, r); }
    r.n++; if (r.n <= perSec) return true; if (r.n === perSec + 1) r.over++; if (r.over > 5) { try { ws.close(4008, 'rate'); } catch (e) {} } return false; }

  async webSocketMessage(ws, msg) {
    if (typeof msg !== 'string') return; // binary is not part of the protocol
    const a = this.att(ws);
    if (a.role) return this.roomMessage(ws, a, msg);
    return this.lobbyMessage(ws, a, msg);
  }

  // ---------------- lobby ----------------
  lobbyMessage(ws, a, msg) {
    if (msg.length > 512 || !this.allow(ws, 10)) return;
    let o; try { o = JSON.parse(msg); } catch (e) { return; } if (!o || typeof o !== 'object') return;
    if (o.t === 'ping') return this.send(ws, { t: 'pong', c: typeof o.c === 'number' ? o.c : 0 });
    if (o.t === 'cancel') { this.setAtt(ws, Object.assign(a, { st: 'gone' })); try { ws.close(1000, 'cancel'); } catch (e) {} return; }
    if (o.t !== 'hello' || a.st !== 'new') return;
    if (o.p !== PROTO) { this.send(ws, { t: 'err', m: 'update' }); try { ws.close(4001, 'proto'); } catch (e) {} return; }
    if (typeof o.w !== 'string' || !WID_RE.test(o.w) || typeof o.s !== 'string' || !SID_RE.test(o.s)) { this.send(ws, { t: 'err', m: 'bad' }); return; }
    const me = { st: 'q', at: Date.now(), w: o.w, s: o.s, x: typeof o.x === 'string' && SID_RE.test(o.x) ? o.x : '', tag: 'Player ' + tagNo() };
    this.setAtt(ws, me);
    this.send(ws, { t: 'queued', tag: me.tag });
    this.pairUp();
  }

  /** pair waiting players: oldest first. Someone who just asked for a NEW opponent isn't paired with the last one again unless
   *  both have been waiting 15 s (two players online = they get each other again rather than waiting forever). */
  pairUp() {
    const now = Date.now();
    const q = this.ctx.getWebSockets('q').map(ws => ({ ws, a: this.att(ws) })).filter(e => e.a.st === 'q').sort((x, y) => x.a.at - y.a.at);
    const used = new Set();
    for (let i = 0; i < q.length; i++) { if (used.has(i)) continue;
      for (let j = i + 1; j < q.length; j++) { if (used.has(j)) continue; const A = q[i], B = q[j];
        if (A.a.s === B.a.s) continue; // same tab twice
        const avoid = A.a.x === B.a.s || B.a.x === A.a.s; if (avoid && (now - A.a.at < 15000 || now - B.a.at < 15000)) continue;
        used.add(i); used.add(j); const id = rid(20);
        this.setAtt(A.ws, Object.assign(A.a, { st: 'm' })); this.setAtt(B.ws, Object.assign(B.a, { st: 'm' }));
        // the player who waited longest hosts (runs the match); both get the other's wrestler + tag, never anything else
        this.send(A.ws, { t: 'match', id, host: true, tag: A.a.tag, opp: { tag: B.a.tag, w: B.a.w, s: B.a.s } });
        this.send(B.ws, { t: 'match', id, host: false, tag: B.a.tag, opp: { tag: A.a.tag, w: A.a.w, s: A.a.s } });
        break; } }
  }

  // ---------------- match room ----------------
  roomMessage(ws, a, msg) {
    const host = a.role === 'h';
    if (msg.length > (host ? 32768 : 4096) || !this.allow(ws, host ? 90 : 75)) return;
    if (msg === '{"t":"hb"}') return; // keep-alive
    if (msg.charCodeAt(0) !== 123) return; // must look like a JSON object; the receiving game validates the rest
    const other = this.peer(a.role); if (other) this.send(other, msg);
  }

  async webSocketClose(ws, code, reason) { this.gone(ws); }
  async webSocketError(ws) { this.gone(ws); }
  gone(ws) { this.rate.delete(ws); const a = this.att(ws);
    if (a.role) { const other = this.peer(a.role); if (other && other !== ws) this.send(other, { t: 'left' }); }
    else if (a.st === 'q') this.setAtt(ws, Object.assign(a, { st: 'gone' }));
    try { ws.close(1000, 'bye'); } catch (e) {} }

  async alarm() { // room no-show: one player never arrived -> tell the one who did
    const h = this.ctx.getWebSockets('h')[0], g = this.ctx.getWebSockets('g')[0];
    if (h && !g) this.send(h, { t: 'left', noshow: true }); if (g && !h) this.send(g, { t: 'left', noshow: true });
  }
}
