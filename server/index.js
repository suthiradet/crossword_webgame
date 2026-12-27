// เซิร์ฟเวอร์เว็บ + WebSocket   เริ่มด้วย: npm start   (พอร์ตกำหนดได้ด้วยตัวแปร PORT)
import http from 'node:http';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { WebSocketServer } from 'ws';
import { makeDicts } from '../public/shared/engine.js';
import { Lobby } from './rooms.js';

const ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const TYPE = { '.glb':'model/gltf-binary', '.hdr':'application/octet-stream', '.webp':'image/webp', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json' };

function loadFiles(dir = ROOT, base = '/', map = new Map()) { // โหลดไฟล์เว็บทั้งหมดไว้ในหน่วยความจำ จึงไม่มีทางอ่านไฟล์นอกโฟลเดอร์ public
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) { loadFiles(p, base + f + '/', map); continue; }
    const body = readFileSync(p), type = TYPE[extname(f)] || 'application/octet-stream';
    map.set(base + f, { body, type, gz: /woff2|png|jpeg/.test(type) ? null : gzipSync(body), tag: '"' + createHash('sha1').update(body).digest('base64url').slice(0, 16) + '"' });
  }
  return map;
}

export function createServer({ times } = {}) {
  const files = loadFiles(); files.set('/', files.get('/index.html'));
  const txt = f => files.get('/shared/' + f).body.toString();
  const lobby = new Lobby(makeDicts(txt('full.txt'), txt('common.txt'), txt('avoid.txt')), times);

  const server = http.createServer((req, res) => {
    let path; try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { path = ''; }
    if (path === '/healthz') return res.writeHead(200, { 'content-type': 'text/plain' }).end('ok');
    const f = files.get(path);
    if (!f || (req.method !== 'GET' && req.method !== 'HEAD')) return res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('ไม่พบหน้านี้');
    const head = { 'content-type': f.type, etag: f.tag, 'cache-control': f.type === 'font/woff2' || path.startsWith('/vendor/') || path.startsWith('/real/a/') ? 'public, max-age=604800' : 'no-cache', 'x-app': 'cafe', 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin', vary: 'accept-encoding' };
    if (req.headers['if-none-match'] === f.tag) return res.writeHead(304, head).end();
    const gz = f.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    if (gz) head['content-encoding'] = 'gzip';
    const body = gz ? f.gz : f.body; head['content-length'] = body.length;
    res.writeHead(200, head).end(req.method === 'HEAD' ? undefined : body);
  });

  const wss = new WebSocketServer({
    server, path: '/ws', maxPayload: 4096,
    verifyClient: ({ origin, req }) => { if (!origin) return true; try { return new URL(origin).host === req.headers.host; } catch { return false; } },
  });
  wss.on('connection', ws => {
    const c = { send: o => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); }, name: '', token: '', room: null };
    let budget = 40; const refill = setInterval(() => budget = Math.min(40, budget + 8), 1000);
    ws.alive = true; ws.on('pong', () => ws.alive = true);
    ws.on('message', raw => {
      ws.alive = true; if (--budget < 0) return ws.close(1008, 'rate');
      let m; try { m = JSON.parse(raw); } catch { return; }
      try { lobby.handle(c, m); } catch (e) { console.error('ข้อความผิดพลาด', m?.t, e); }
    });
    ws.on('error', () => {});
    ws.on('close', () => { clearInterval(refill); lobby.gone(c); });
  });
  const beat = setInterval(() => wss.clients.forEach(ws => { if (!ws.alive) return ws.terminate(); ws.alive = false; ws.ping(); }), 20e3);
  server.on('close', () => { clearInterval(beat); lobby.close(); });
  return { server, lobby, wss };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = process.env.PORT || 3000, { server } = createServer();
  server.listen(port, '0.0.0.0', () => console.log(`ครอสเวิร์ดคาเฟ่ พร้อมเล่นที่ http://localhost:${port}`));
}
