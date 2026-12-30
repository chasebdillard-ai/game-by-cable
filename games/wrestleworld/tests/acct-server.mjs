// Test helper: one local HTTP server = the game's src/ files + the REAL account server (online/accounts.js) at /ww-account/*, on in-memory
// Durable Object storage. Lets headless browsers sign up / sign in with real cookies, exactly like game.cable-tv.workers.dev.
// node tests/acct-server.mjs [port]  → also usable by hand (http://localhost:<port>/).
import http from 'http'; import fs from 'fs'; import path from 'path';
import { Accounts } from '../online/accounts.js';
import { memStorage } from './community-fakes.mjs';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

/** start the server; opts: { port, dir, codes: Set|array of paid hashes, now() } → { url, acct, storage, close() } */
export async function startAcctServer(opts = {}) {
  const dir = path.resolve(opts.dir || path.join(ROOT, 'src')); const storage = memStorage();
  const codes = { hashes: [...(opts.codes || [])] };
  const acct = new Accounts(storage, {}, { fetchCodes: async () => codes, now: opts.now });
  const srv = http.createServer(async (q, s) => {
    const u = new URL(q.url, 'http://' + (q.headers.host || 'localhost'));
    if (u.pathname.startsWith('/ww-account/')) {
      const chunks = []; for await (const c of q) chunks.push(c); const body = Buffer.concat(chunks);
      const h = new Headers(); for (const [k, v] of Object.entries(q.headers)) if (typeof v === 'string') h.set(k, v); h.set('cf-connecting-ip', opts.ip || '10.9.9.9');
      const req = new Request(u.href, { method: q.method, headers: h, body: ['GET', 'HEAD'].includes(q.method) ? undefined : body });
      const r = await acct.handle(req, u); const hd = {}; r.headers.forEach((v, k) => { if (k !== 'set-cookie') hd[k] = v; });
      const sc = r.headers.getSetCookie ? r.headers.getSetCookie() : []; if (sc.length) hd['set-cookie'] = sc;
      s.writeHead(r.status, hd); s.end(Buffer.from(await r.arrayBuffer())); return; }
    let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(dir, p);
    if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end('not found'); }
    s.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
  });
  await new Promise(r => srv.listen(opts.port || 0, '127.0.0.1', r)); const port = srv.address().port;
  return { url: `http://127.0.0.1:${port}`, port, acct, storage, codes, close: () => new Promise(r => srv.close(r)) };
}
if (process.argv[1] && process.argv[1].endsWith('acct-server.mjs')) { const s = await startAcctServer({ port: +process.argv[2] || 8140 }); console.log('WrestleWorld + accounts test server: ' + s.url + '/'); }
