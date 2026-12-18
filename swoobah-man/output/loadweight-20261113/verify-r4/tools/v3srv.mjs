// v3srv.mjs (verotty r3; r4 copy adds tier=slow): read-only static server over a root, with a controllable fault/hold layer and a request log.
//   node v3srv.mjs <root> <port> [--ovr=/urlpath=filepath ...]
//   /__cfg?hold=0|1&tier=ok|404|corrupt|zero&png=ok|404   (hold: asset requests under /assets/ wait until /__release)
//   /__release  answers every held request now (and sets hold=0)      /__state  -> {cfg, held:[paths], log:[...]}      /__reset  clears the log
//   /__v.html  bare page: boardxl-map.js + boardxl.js (+ counters for createObjectURL / revokeObjectURL)
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join, normalize } from 'node:path';
import { readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const ROOT = process.argv[2], PORT = +process.argv[3];
const OVR = {}; for (const a of process.argv.filter((x) => x.startsWith('--ovr='))) { const s = a.slice(6); const i = s.indexOf('='); OVR[s.slice(0, i)] = s.slice(i + 1); }
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.css': 'text/css', '.svg': 'image/svg+xml', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.bmp': 'image/bmp' };
let CFG = { hold: 0, tier: 'ok', png: 'ok', cc: 0 }, LOG = [], HELD = [], SEQ = 0;
const HANG = process.argv.filter((x) => x.startsWith('--hang=')).map((x) => new RegExp(x.slice(7)));
const RULES = process.argv.filter((x) => x.startsWith('--rule=')).map((x) => { const v = x.slice(7); const i = v.lastIndexOf('::'); return { re: new RegExp(v.slice(0, i)), mode: v.slice(i + 2) }; });
const T0 = Date.now();
const isTier = (p) => p.includes('/_img/') && p.endsWith('.webp');
const HOOK = readFileSync(fileURLToPath(new URL('./v3srv.page.js', import.meta.url)), 'utf8');
const PAGE = '<!doctype html><meta charset="utf-8"><title>v3</title><body><script>' + HOOK + '</script><script src="js/boardxl-map.js"></script><script src="js/boardxl.js"></script></body>';
const CC = () => (CFG.cc ? 'max-age=600' : 'no-store');
function answer(h) {
  const { rec, res, mode, file, type } = h; if (res.writableEnded || res.destroyed) { rec.status = -2; return; }
  if (mode === 'slow') { setTimeout(() => answer({ ...h, mode: 'ok' }), 700); return; }   // r4: the tier file answers late (ok after 700 ms)
  rec.answeredAt = Date.now() - T0;
  if (mode === '404') { rec.status = 404; res.writeHead(404, { 'content-type': 'text/plain', 'cache-control': 'no-store' }).end('not found'); return; }
  if (mode === 'zero') { rec.status = 200; res.writeHead(200, { 'content-type': type, 'content-length': 0, 'cache-control': CC() }).end(); return; }
  readFile(file).then((body) => {
    if (mode === 'corrupt') { const b = Buffer.alloc(body.length); for (let i = 0; i < b.length; i++) b[i] = (i * 131 + 7) & 255; rec.status = 200; res.writeHead(200, { 'content-type': type, 'content-length': b.length, 'cache-control': CC() }).end(b); return; }
    rec.status = 200; res.writeHead(200, { 'content-type': type, 'cache-control': CC() }).end(body);
  }).catch(() => { rec.status = 404; res.writeHead(404).end('nf'); });
}
createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost'); const rel = decodeURIComponent(url.pathname);
  const J = (o) => res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(o));
  if (rel === '/__state') return J({ cfg: CFG, held: HELD.map((h) => h.rec.path), log: LOG });
  if (rel === '/__reset') { LOG = []; HELD = []; return J({ ok: 1 }); }
  if (rel === '/__cfg') { if (url.searchParams.has('hold')) CFG.hold = +url.searchParams.get('hold'); if (url.searchParams.has('cc')) CFG.cc = +url.searchParams.get('cc'); for (const k of ['tier', 'png']) if (url.searchParams.has(k)) CFG[k] = url.searchParams.get(k); return J(CFG); }
  if (rel === '/__release') { const only = url.searchParams.get('only'); const pick = (h) => !only || (only === 'tier') === isTier(h.rec.path); const hs = HELD.filter(pick); HELD = HELD.filter((h) => !pick(h)); if (!only) CFG.hold = 0; hs.forEach(answer); return J({ released: hs.length }); }
  if (rel === '/__e.html') { res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' }).end(PAGE.replace('<script src="js/boardxl.js"></script>', '<script src="js/boardxl.js"></script><script src="js/envworld.js"></script>')); return; }
  if (rel === '/__v.html') { res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' }).end(PAGE); return; }
  const rec = { n: ++SEQ, path: url.pathname, q: url.search, t: Date.now() - T0, status: 0, mode: 'ok', held: false, answeredAt: null, closed: null }; LOG.push(rec);
  let finished = false;
  res.on('finish', () => { finished = true; });
  const onClose = () => { if (!finished && rec.closed === null) { rec.closed = Date.now() - T0; HELD = HELD.filter((h) => h.rec !== rec); } };
  req.socket.on('close', onClose); res.on('close', onClose);
  if (rel.split('/').includes('..')) { rec.status = 403; res.writeHead(403).end('forbidden'); return; }
  const file = OVR[rel] || join(ROOT, normalize(rel).replace(/^[/]+/, ''));
  const type = TYPES[extname(file).toLowerCase()] || 'application/octet-stream';
  let mode = 'ok';
  if (rel.startsWith('/assets/')) { if (isTier(rel)) mode = CFG.tier; else if (rel.endsWith('.png')) mode = CFG.png; }
  rec.mode = mode;
  if (HANG.some((r) => r.test(rel))) { rec.mode = 'hang'; rec.status = -1; return; }
  const rl = RULES.find((r) => r.re.test(rel)); if (rl) { rec.mode = 'json'; const [a, b] = rl.mode.slice(5).split('=>'); readFile(file, 'utf8').then((t) => { rec.status = 200; res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }).end(t.split(a).join(b)); }); return; }
  const h = { rec, res, mode, file, type };
  if (CFG.hold && rel.startsWith('/assets/') && (isTier(rel) || rel.endsWith('.png'))) { rec.held = true; HELD.push(h); return; }
  answer(h);
}).listen(PORT, '127.0.0.1', () => console.log('v3srv ' + ROOT + ' :' + PORT));
