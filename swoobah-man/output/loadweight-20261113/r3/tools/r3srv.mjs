// r3srv.mjs (load weight r3, 2026-11-14): static server over a root, with fault RULES that can be changed at run time,
// a request log that records when a request was CLOSED by the client before the server answered (a cancel that freed
// the socket), and one virtual test page. Read-only on the root. After verify-r2's vfault.mjs.
//   node r3srv.mjs <root> <port>
//   GET /__rules?r=<json [{re, mode, d}]>   mode: ok | 404 | corrupt | zero | hang ; d = ms to wait before answering
//   GET /__log  -> [{path, q, t, status, mode, closed}] ; GET /__reset clears the log
//   GET /__t.html -> a bare page with js/boardxl-map.js + js/boardxl.js (the tier switch reads the page's own ?img=)
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join, normalize } from 'node:path';
const ROOT = process.argv[2], PORT = +process.argv[3];
const JS_OVERRIDE = (process.argv.find((x) => x.startsWith('--boardxl=')) || '').slice(10);   // must-fail control: serve another js/boardxl.js
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.css': 'text/css', '.svg': 'image/svg+xml', '.wav': 'audio/wav', '.ogg': 'audio/ogg' };
const PAGE = '<!doctype html><meta charset="utf-8"><title>r3 tier test</title><body><script src="js/boardxl-map.js"></script><script src="js/boardxl.js"></script></body>';
let RULES = [], LOG = [];
const T0 = Date.now();
createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost'); const rel = decodeURIComponent(url.pathname);
  if (rel === '/__log') { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(LOG)); return; }
  if (rel === '/__reset') { LOG = []; res.writeHead(200, { 'cache-control': 'no-store' }).end('ok'); return; }
  if (rel === '/__now') { res.writeHead(200, { 'cache-control': 'no-store' }).end(String(Date.now() - T0)); return; }
  if (rel === '/__rules') { RULES = JSON.parse(url.searchParams.get('r') || '[]').map((r) => ({ re: new RegExp(r.re), mode: r.mode, d: r.d | 0 })); res.writeHead(200, { 'cache-control': 'no-store' }).end('ok'); return; }
  if (rel === '/__t.html') { res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' }).end(PAGE); return; }
  const rec = { path: url.pathname, q: url.search, t: Date.now() - T0, status: 0, mode: 'ok', closed: null }; LOG.push(rec);
  let finished = false;
  res.on('finish', () => { finished = true; });
  req.socket.on('close', () => { if (!finished && rec.closed === null) rec.closed = Date.now() - T0; });
  res.on('close', () => { if (!finished && rec.closed === null) rec.closed = Date.now() - T0; });
  try {
    const file = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
    if (!file.startsWith(join(ROOT))) { rec.status = 403; res.writeHead(403).end('forbidden'); return; }
    const type = TYPES[extname(file).toLowerCase()] || 'application/octet-stream';
    const rule = RULES.find((r) => r.re.test(url.pathname));
    if (rule) {
      rec.mode = rule.mode + (rule.d ? '@' + rule.d : '');
      if (rule.d) await new Promise((r) => setTimeout(r, rule.d));
      if (rec.closed !== null) { rec.status = -2; return; }        // the client gave up while we waited: nothing is sent
      if (rule.mode === 'hang') { rec.status = -1; return; }
      if (rule.mode === '404') { rec.status = 404; res.writeHead(404, { 'content-type': 'text/plain', 'cache-control': 'no-store' }).end('not found'); return; }
      const body = await readFile(file);
      if (rule.mode === 'zero') { rec.status = 200; res.writeHead(200, { 'content-type': type, 'content-length': 0, 'cache-control': 'no-store' }).end(); return; }
      if (rule.mode === 'corrupt') { const b = Buffer.alloc(body.length); for (let i = 0; i < b.length; i++) b[i] = (i * 131 + 7) & 255; rec.status = 200; res.writeHead(200, { 'content-type': type, 'content-length': b.length, 'cache-control': 'no-store' }).end(b); return; }
      rec.status = 200; res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }).end(body); return;
    }
    const body = await readFile(JS_OVERRIDE && rel === '/js/boardxl.js' ? JS_OVERRIDE : file); rec.status = 200;
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }).end(body);
  } catch { rec.status = 404; if (!res.headersSent) res.writeHead(404, { 'content-type': 'text/plain' }).end('not found'); }
}).listen(PORT, '127.0.0.1', () => console.log('r3srv ' + ROOT + ' :' + PORT));
