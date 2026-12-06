/* مداقش حروف: سيرفر صغير يقدّم الصفحة ويربط الأجهزة ببعض عبر WebSocket. */
const http = require('http'), fs = require('fs'), path = require('path');
const { WebSocketServer } = require('ws');
const PUB = path.join(__dirname, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

const server = http.createServer((req, res) => {
  let p = decodeURIComponent((req.url || '/').split('?')[0]);
  if (p === '/healthz') { res.writeHead(200); res.end('ok'); return; }
  if (p === '/') p = '/index.html';
  const f = path.normalize(path.join(PUB, p));
  if (!f.startsWith(PUB)) { res.writeHead(403); res.end(); return; }
  fs.readFile(f, (err, buf) => {
    if (err) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(buf);
  });
});

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 64 * 1024 });
const peers = new Map(); // id -> json string (حالة الجهاز)
let timer = null;

function broadcast() {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    const msg = JSON.stringify({ t: 'snap', p: Object.fromEntries(peers) });
    wss.clients.forEach(c => { if (c.readyState === 1) c.send(msg); });
  }, 30);
}

wss.on('connection', ws => {
  const id = 'p' + Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6);
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.send(JSON.stringify({ t: 'hi', id }));
  ws.send(JSON.stringify({ t: 'snap', p: Object.fromEntries(peers) }));
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (m && m.t === 'set' && typeof m.j === 'string' && m.j.length < 40000) { peers.set(id, m.j); broadcast(); }
  });
  ws.on('close', () => { if (peers.delete(id)) broadcast(); });
  ws.on('error', () => {});
});

setInterval(() => {
  wss.clients.forEach(ws => { if (!ws.alive) { ws.terminate(); return; } ws.alive = false; try { ws.ping(); } catch (e) {} });
}, 25000);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('مداقش حروف شغّالة على المنفذ ' + PORT));
