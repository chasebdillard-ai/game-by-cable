// Zero-dependency static server for local play: node tools/serve.mjs [port] [dir]
import http from 'http'; import fs from 'fs'; import path from 'path';
const port = +process.argv[2] || 8080; const dir = path.resolve(process.argv[3] || path.join(path.dirname(new URL(import.meta.url).pathname), '../src'));
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml' };
http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(dir, p); if (!f.startsWith(dir) || !fs.existsSync(f)) { s.writeHead(404); return s.end('not found'); } s.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); }).listen(port, () => console.log(`WrestleWorld dev server: http://localhost:${port}/`));
