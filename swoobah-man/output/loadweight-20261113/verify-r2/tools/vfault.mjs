// vfault.mjs (verotty): static server over a root with FAULT RULES and a request log. No gzip, same types as serve.mjs.
// node vfault.mjs <root> <port> [--rule=<regex-on-path>::<mode>[:<arg>]]...   modes: 404 | corrupt | junkhead | zero | trunc:<f> | truncchunk:<f> | hang | halfhang | slow:<ms> | trickle | wrongtype | json:<from>=><to>
// GET /__log -> JSON [{path, q, status, mode}] ; GET /__reset clears the log
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, join } from 'node:path';
const ROOT = process.argv[2], PORT = +process.argv[3];
const RULES = process.argv.filter((a) => a.startsWith('--rule=')).map((a) => { const s = a.slice(7); const i = s.lastIndexOf('::'); return { re: new RegExp(s.slice(0, i)), mode: s.slice(i + 2) }; });
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.css': 'text/css' };
let LOG = [];
createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost'); const rel = decodeURIComponent(url.pathname);
  if (rel === '/__log') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(LOG)); return; }
  if (rel === '/__reset') { LOG = []; res.writeHead(200).end('ok'); return; }
  const rec = { path: url.pathname, q: url.search, status: 0, mode: 'ok', t: Date.now() }; LOG.push(rec);
  try {
    const file = join(ROOT, '.' + rel);
    const rule = RULES.find((r) => r.re.test(url.pathname));
    const type = TYPES[extname(file).toLowerCase()] || 'application/octet-stream';
    if (rule) {
      const [m, arg] = rule.mode.split(':'); rec.mode = rule.mode;
      if (m === '404') { rec.status = 404; res.writeHead(404, { 'content-type': 'text/plain' }).end('not found'); return; }
      if (m === 'hang') { rec.status = -1; return; }
      const body = await readFile(file);
      if (m === 'zero') { rec.status = 200; res.writeHead(200, { 'content-type': type, 'content-length': 0 }).end(); return; }
      if (m === 'corrupt') { const b = Buffer.alloc(body.length); for (let i = 0; i < b.length; i++) b[i] = (i * 131 + 7) & 255; rec.status = 200; res.writeHead(200, { 'content-type': type, 'content-length': b.length }).end(b); return; }
      if (m === 'junkhead') { const b = Buffer.from(body); for (let i = 0; i < Math.min(64, b.length); i++) b[i] = 0x41; rec.status = 200; res.writeHead(200, { 'content-type': type, 'content-length': b.length }).end(b); return; }
      if (m === 'trunc') { const b = body.subarray(0, Math.floor(body.length * (arg ? +arg : 0.5))); rec.status = 200; res.writeHead(200, { 'content-type': type, 'content-length': b.length }).end(b); return; }
      if (m === 'truncchunk') { const b = body.subarray(0, Math.floor(body.length * (arg ? +arg : 0.5))); rec.status = 200; res.writeHead(200, { 'content-type': type }); res.end(b); return; }
      if (m === 'slow') { await new Promise((r) => setTimeout(r, +arg)); rec.status = 200; res.writeHead(200, { 'content-type': type }).end(body); return; }
      if (m === 'trickle') { rec.status = 200; res.writeHead(200, { 'content-type': type, 'content-length': body.length }); let o = 0; const step = () => { if (o >= body.length) { res.end(); return; } res.write(body.subarray(o, o + 4096)); o += 4096; setTimeout(step, 50); }; step(); return; }
      if (m === 'halfhang') { const half = body.subarray(0, Math.floor(body.length * 0.5)); rec.status = 200; res.writeHead(200, { 'content-type': type, 'content-length': body.length }); res.write(half); return; }
      if (m === 'abort') { const half = body.subarray(0, Math.floor(body.length * (arg ? +arg : 0.5))); rec.status = 200; res.writeHead(200, { 'content-type': type, 'content-length': body.length }); res.write(half); setTimeout(() => res.socket && res.socket.destroy(), 50); return; }
      if (m === 'wrongtype') { rec.status = 200; res.writeHead(200, { 'content-type': 'text/html' }).end(body); return; }
      if (m === 'json') { const [a, b] = rule.mode.slice(5).split('=>'); const j = (await readFile(file, 'utf8')).split(a).join(b); rec.status = 200; res.writeHead(200, { 'content-type': type }).end(j); return; }
    }
    const body = await readFile(file); rec.status = 200;
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }).end(body);
  } catch { rec.status = 404; res.writeHead(404, { 'content-type': 'text/plain' }).end('not found'); }
}).listen(PORT, () => console.log('vfault ' + ROOT + ' :' + PORT));
