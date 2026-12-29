// WrestleWorld 2027 — online connections: matchmaking queue + match room (WebSocket to the game's own Cloudflare Worker,
// games/wrestleworld/online/worker.js) and an optional WebRTC peer-to-peer data channel set up through the room.
// While the P2P channel is open the game data goes straight between the two players; otherwise the room relays it.
// A GAME by Cable original.
import { PROTO, parseMsg } from './proto.js';
const ICE = [{ urls: 'stun:stun.cloudflare.com:3478' }, { urls: 'stun:stun.l.google.com:19302' }];
/** endpoint: same site (/ww-online); tests / local dev can point it elsewhere with window.WW_NET */
export function netBase() { if (typeof window !== 'undefined' && window.WW_NET) return String(window.WW_NET).replace(/\/$/, '');
  return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ww-online'; }
export const httpBase = () => netBase().replace(/^ws/, 'http');
/** how many players are searching right now (null when the service can't be reached) */
export async function searchingNow() { try { const r = await fetch(httpBase() + '/stats', { cache: 'no-store' }); if (!r.ok) return null; const j = await r.json(); return typeof j.searching === 'number' ? j.searching : null; } catch (e) { return null; } }

/** Matchmaking: hello -> queued (tag) -> match {id, host, tag, opp}. Callbacks: onQueued(tag), onMatch(info), onError(code). */
export class Queue {
  constructor(h) { this.h = h; this.ws = null; this.closed = false; }
  start(wid, sid, avoid) { this.closed = false; let ws; try { ws = new WebSocket(netBase() + '/q'); } catch (e) { this.h.onError && this.h.onError('connect'); return; }
    this.ws = ws; let opened = false;
    ws.onopen = () => { opened = true; ws.send(JSON.stringify({ t: 'hello', p: PROTO, w: wid, s: sid, x: avoid || undefined })); this.ka = setInterval(() => { try { ws.send('{"t":"ping","c":0}'); } catch (e) {} }, 20000); };
    ws.onmessage = e => { const o = parseMsg(e.data, 2048); if (!o) return;
      if (o.t === 'queued' && typeof o.tag === 'string') this.h.onQueued && this.h.onQueued(o.tag.slice(0, 16));
      else if (o.t === 'match' && typeof o.id === 'string' && /^[a-z0-9]{16,32}$/.test(o.id) && o.opp && typeof o.opp.w === 'string') { this.stop(true); this.h.onMatch && this.h.onMatch({ id: o.id, host: !!o.host, tag: String(o.tag || '').slice(0, 16), opp: { tag: String(o.opp.tag || 'Opponent').slice(0, 16), w: o.opp.w.slice(0, 64), s: String(o.opp.s || '').slice(0, 24) } }); }
      else if (o.t === 'err') { this.h.onError && this.h.onError(o.m === 'update' ? 'update' : 'bad'); this.stop(); } };
    ws.onclose = () => { clearInterval(this.ka); if (!this.closed) { this.closed = true; this.h.onError && this.h.onError(opened ? 'lost' : 'connect'); } };
    ws.onerror = () => {}; }
  stop(silent) { this.closed = true; clearInterval(this.ka); const ws = this.ws; this.ws = null; if (ws) { try { if (!silent && ws.readyState === 1) ws.send('{"t":"cancel"}'); ws.close(); } catch (e) {} } }
}

/** One match room. Handlers: onReady(), onMsg(obj), onPeerLeft(noshow), onLost(), onRoute(kind) — kind 'relay' | 'p2p'.
 *  send(obj) goes over P2P when it's open, else through the room. Pings every second give rtt (ms). */
export class Room {
  constructor(info, h, opts = {}) { this.info = info; this.h = h; this.host = info.host; this.p2pWanted = opts.p2p !== false && typeof RTCPeerConnection !== 'undefined';
    this.route = 'relay'; this.rtt = null; this.lastPeer = 0; this.closed = false; this.peerReady = false; this.pc = null; this.dc = null; this.sent = 0; this.recv = 0; }
  open() { const ws = new WebSocket(netBase() + '/m/' + this.info.id + '?r=' + (this.host ? 'h' : 'g')); this.ws = ws; let opened = false;
    ws.onopen = () => { opened = true; };
    ws.onmessage = e => this.incoming(e.data, 'ws');
    ws.onclose = () => { if (!this.closed) { this.closed = true; this.stopTimers(); this.h.onLost && this.h.onLost(opened ? 'lost' : 'connect'); } };
    ws.onerror = () => {};
    this.tick = setInterval(() => this.beat(), 1000); }
  beat() { if (this.closed) return; const now = performance.now();
    if (this.peerReady) { this.send({ t: 'pi', c: Math.round(now) }); if (this.lastPeer && now - this.lastPeer > 8000) { this.peerGone(false); return; } }
    else if (this.ws && this.ws.readyState === 1) { try { this.ws.send('{"t":"hb"}'); } catch (e) {} } }
  incoming(data, via) { const o = parseMsg(data, this.host ? 4096 : 32768); if (!o) return; this.lastPeer = performance.now(); this.recv++;
    if (o.t === 'ready' && via === 'ws') { if (!this.peerReady) { this.peerReady = true; this.h.onReady && this.h.onReady(); if (this.p2pWanted && this.host) this.startP2P(); } return; }
    if (o.t === 'left' && via === 'ws') { this.peerGone(!!o.noshow); return; }
    if (o.t === 'pi') { this.send({ t: 'po', c: o.c }); return; }
    if (o.t === 'po') { if (typeof o.c === 'number') { const r = performance.now() - o.c; if (r >= 0 && r < 20000) this.rtt = this.rtt == null ? r : this.rtt * 0.7 + r * 0.3; } return; }
    if (o.t === 'rtc' && via === 'ws') { this.onSignal(o); return; }
    this.h.onMsg && this.h.onMsg(o); }
  send(o) { if (this.closed) return; const s = typeof o === 'string' ? o : JSON.stringify(o); this.sent++;
    if (this.dc && this.dc.readyState === 'open') { try { this.dc.send(s); return; } catch (e) {} }
    if (this.ws && this.ws.readyState === 1) { try { this.ws.send(s); } catch (e) {} } }
  peerGone(noshow) { if (this.closed) return; this.closed = true; this.stopTimers(); this.closeSockets(); this.h.onPeerLeft && this.h.onPeerLeft(noshow); }
  leave() { if (this.closed) return; this.closed = true; this.stopTimers(); try { this.send({ t: 'bye' }); } catch (e) {} this.closeSockets(); }
  stopTimers() { clearInterval(this.tick); clearTimeout(this.p2pT); }
  closeSockets() { try { this.dc && this.dc.close(); } catch (e) {} try { this.pc && this.pc.close(); } catch (e) {} try { this.ws && this.ws.close(); } catch (e) {} this.dc = null; this.pc = null; }

  // ---- optional peer-to-peer upgrade (WebRTC data channel, signalled through the room). Falls back to the relay. ----
  mkPC() { const pc = new RTCPeerConnection({ iceServers: ICE }); this.pc = pc;
    pc.onicecandidate = e => { if (e.candidate) this.sig({ ice: e.candidate.toJSON ? e.candidate.toJSON() : e.candidate }); };
    pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) this.dropP2P(); };
    this.p2pT = setTimeout(() => { if (this.route !== 'p2p') this.dropP2P(); }, 10000); return pc; }
  sig(o) { if (this.ws && this.ws.readyState === 1) try { this.ws.send(JSON.stringify(Object.assign({ t: 'rtc' }, o))); } catch (e) {} }
  async startP2P() { try { const pc = this.mkPC(); const dc = pc.createDataChannel('ww', { ordered: true }); this.bindDC(dc);
      await pc.setLocalDescription(await pc.createOffer()); this.sig({ sdp: pc.localDescription.toJSON ? pc.localDescription.toJSON() : pc.localDescription }); } catch (e) { this.dropP2P(); } }
  async onSignal(o) { if (!this.p2pWanted) return; try {
      if (o.sdp && typeof o.sdp.sdp === 'string' && o.sdp.sdp.length < 12000 && (o.sdp.type === 'offer' || o.sdp.type === 'answer')) {
        if (o.sdp.type === 'offer' && !this.host) { const pc = this.pc || this.mkPC(); pc.ondatachannel = e => this.bindDC(e.channel); await pc.setRemoteDescription(o.sdp); await pc.setLocalDescription(await pc.createAnswer()); this.sig({ sdp: pc.localDescription.toJSON ? pc.localDescription.toJSON() : pc.localDescription }); }
        else if (o.sdp.type === 'answer' && this.host && this.pc) await this.pc.setRemoteDescription(o.sdp); }
      else if (o.ice && typeof o.ice.candidate === 'string' && o.ice.candidate.length < 1000 && this.pc) await this.pc.addIceCandidate(o.ice);
    } catch (e) { /* bad or late signal: stay on the relay */ } }
  bindDC(dc) { this.dc = dc; dc.onopen = () => { this.route = 'p2p'; clearTimeout(this.p2pT); this.h.onRoute && this.h.onRoute('p2p'); };
    dc.onmessage = e => this.incoming(e.data, 'dc'); dc.onclose = () => { if (this.dc === dc) this.dropP2P(); }; }
  dropP2P() { const was = this.route; this.route = 'relay'; const dc = this.dc, pc = this.pc; this.dc = null; this.pc = null; try { dc && dc.close(); } catch (e) {} try { pc && pc.close(); } catch (e) {} if (was === 'p2p' && !this.closed) this.h.onRoute && this.h.onRoute('relay'); }
}
