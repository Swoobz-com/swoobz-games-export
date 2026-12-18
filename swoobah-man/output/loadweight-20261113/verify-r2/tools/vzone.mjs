// vzone.mjs (verotty): env page with zone-2 ship images HUNG. Records when zone 1 is ready and when/if zone 2 is dropped by the env watchdog,
// and whether a PNG fallback was ever requested for zone 2. usage: node vzone.mjs --root=<root> --port=<n> --rule=<rule> --max=<s> --out=<json> [--q=env=new]
import puppeteer from 'puppeteer-core'; import fs from 'node:fs'; import { spawn } from 'node:child_process'; import path from 'node:path';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const root = arg('root'), port = +arg('port'), rule = arg('rule'), max = +arg('max', '470'), out = arg('out'), q = arg('q', 'env=new');
const here = path.dirname(new URL(import.meta.url).pathname.replace(/^[/]([A-Za-z]:)/, '$1'));
const child = spawn('node', ['vfault.mjs', root, String(port), '--rule=' + rule], { cwd: here, stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 1200));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-first-run', '--no-sandbox'] });
const res = { rule, q, samples: [] };
try {
  const page = await browser.newPage(); await page.setViewport({ width: 1600, height: 900 });
  const cons = []; page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') cons.push(Math.round((Date.now() - t0) / 1000) + 's ' + m.text().slice(0, 200)); });
  const t0 = Date.now(); page.goto('http://localhost:' + port + '/boardxl.html?' + q, { waitUntil: 'load', timeout: 0 }).catch(() => {});
  let z1 = null, z2done = null;
  while ((Date.now() - t0) / 1000 < max) {
    await new Promise((r) => setTimeout(r, 4000));
    const c = await page.evaluate("(() => { const E = window.SwoobahEnvWorld; if (!E || !E.census) return null; const c = E.census(); return { ready: c.ready, failed: c.failed, settled: c.settled, inflight: c.inflight, zones: c.zones.map(z => ({ id: z.id, ready: z.ready, failed: z.failed, finished: z.finished, inflight: z.inflight })) }; })()").catch(() => null);
    const t = Math.round((Date.now() - t0) / 1000);
    if (c) { res.samples.push([t, c]); const Z1 = c.zones.find((z) => z.id === 'zone1'), Z2 = c.zones.find((z) => z.id === 'zone2'); if (Z1 && Z1.ready && z1 === null) z1 = t; if (Z2 && (Z2.finished || Z2.failed) && z2done === null) { z2done = t; res.z2 = Z2; break; } }
  }
  res.zone1ReadyS = z1; res.zone2DoneS = z2done; res.console = cons.slice(0, 8);
  const log = await (await fetch('http://localhost:' + port + '/__log')).json();
  const z2 = log.filter((r) => r.path.includes('/zone2/') && /[.](png|webp)$/.test(r.path));
  res.server = { zone2Ship: z2.filter((r) => r.path.includes('/_img/ship/')).length, zone2Png: z2.filter((r) => /[.]png$/.test(r.path)).length, zone2Hung: z2.filter((r) => r.mode !== 'ok').length, total: log.length };
  res.finalCensus = res.samples.length ? res.samples[res.samples.length - 1] : null;
} finally { await browser.close(); child.kill(); }
fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify(res, null, 1));
console.log('zone1 ready at', res.zone1ReadyS, 's | zone2 done at', res.zone2DoneS, 's | server', JSON.stringify(res.server), '| final', JSON.stringify(res.finalCensus && res.finalCensus[1].zones));
