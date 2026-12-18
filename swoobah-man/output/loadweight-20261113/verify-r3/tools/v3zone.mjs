// v3zone.mjs (verotty r3): zone 2 images HUNG on the wire. --fast=1 shrinks ONLY the env watchdog tick (exact delay 25625 ms -> 30 ms).
// node v3zone.mjs --port=5488 --root=<root> --hang=<regex> --fast=1 --max=40 --out=<json>
import puppeteer from 'puppeteer-core'; import fs from 'node:fs'; import { spawn } from 'node:child_process'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const port = +arg('port'), root = arg('root'), hang = arg('hang'), fast = arg('fast', '0') === '1', max = +arg('max', '40'), out = arg('out'), here = path.dirname(fileURLToPath(import.meta.url));
const srv = spawn('node', ['v3srv.mjs', root, String(port), '--hang=' + hang], { cwd: here, stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 1200));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-first-run', '--no-sandbox'] });
const res = { hang, fast, samples: [], cons: [], errs: [] };
const CEN = "(function(){var E=window.SwoobahEnvWorld;if(!E||!E.census)return null;var c=E.census();return {ready:c.ready,failed:c.failed,settled:c.settled,zones:c.zones.map(function(z){return {id:z.id,ready:z.ready,failed:z.failed,finished:z.finished,inflight:z.inflight};})};})()";
const TICK = +arg('tick', '30'); const FASTJS = '(function(){var o=window.setTimeout;window.setTimeout=function(f,d){if(d===25625)d='+TICK+';return o.apply(window,[f,d].concat([].slice.call(arguments,2)));};})()';
try {
  const page = await browser.newPage(); await page.setViewport({ width: 1600, height: 900 });
  if (fast) await page.evaluateOnNewDocument(FASTJS);
  page.on('pageerror', (e) => res.errs.push(String(e.message).slice(0, 160))); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') res.cons.push(m.text().slice(0, 220)); });
  const t0 = Date.now(); page.goto('http://127.0.0.1:' + port + '/boardxl.html?env=new' + arg('q', ''), { waitUntil: 'load', timeout: 0 }).catch(() => {});
  let z1 = null, z2 = null;
  while ((Date.now() - t0) / 1000 < max) {
    await new Promise((r) => setTimeout(r, 500));
    const c = await page.evaluate(CEN).catch(() => null); const t = Math.round((Date.now() - t0) / 100) / 10; if (!c) continue;
    res.samples.push([t, JSON.stringify(c.zones)]);
    const Z1 = c.zones.find((z) => z.id === 'zone1'), Z2 = c.zones.find((z) => z.id === 'zone2');
    if (Z1 && Z1.ready && z1 === null) z1 = t; if (Z2 && (Z2.finished || Z2.failed) && z2 === null) { z2 = t; res.z2 = Z2; }
    if (z2 !== null && t > z2 + 4 && z1 !== null) break; if (z2 !== null && t > z2 + 30) break; if (!fast && z1 !== null && t > z1 + 12) break;
  }
  res.zone1ReadyS = z1; res.zone2DoneS = z2; res.fallbacks = await page.evaluate('window.SwoobahImgTier.stats().fallback.length').catch(() => null);
  const log = await (await fetch('http://127.0.0.1:' + port + '/__state')).json(); const l2 = log.log.filter((r) => r.path.includes('/zone2/') && /[.](png|webp)$/.test(r.path));
  res.server = { zone2Webp: l2.filter((r) => r.path.endsWith('.webp')).length, zone2Hung: l2.filter((r) => r.mode === 'hang').length, hungClosedByClient: l2.filter((r) => r.mode === 'hang' && r.closed !== null).length, zone2Png: l2.filter((r) => r.path.endsWith('.png')).length, total: log.log.length };
  res.zone2PngPaths = l2.filter((r) => r.path.endsWith('.png')).map((r) => r.path.slice(-40)).slice(0, 5);
} finally { await browser.close(); srv.kill(); }
res.samples = res.samples.filter((_, i) => i % 6 === 0 || i === res.samples.length - 1);
fs.writeFileSync(out, JSON.stringify(res, null, 1));
console.log('fast', fast, '| zone1 ready', res.zone1ReadyS, 's | zone2 done', res.zone2DoneS, 's', JSON.stringify(res.z2 || null), '| server', JSON.stringify(res.server), '| fallbacks', res.fallbacks, '| errs', res.errs.length);
