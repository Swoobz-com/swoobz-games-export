// v3play.mjs (verotty r3): line 4. Load boardxl.html[?q], wait art (+env), play a round, record every request, page errors, tier stats.
// node v3play.mjs --port=5486 --q=env=new --secs=20 --out=<json> [--vp=phone]
import puppeteer from 'puppeteer-core'; import fs from 'node:fs';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const port = +arg('port'), q = arg('q', ''), secs = +arg('secs', '20'), out = arg('out'), vp = arg('vp', 'desktop');
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-first-run', '--no-sandbox'] });
const res = { q, port, vp, errs: [], cons: [] };
try {
  const page = await browser.newPage();
  await page.setViewport(vp === 'phone' ? { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { width: 1600, height: 900 });
  const cdp = await page.createCDPSession(); await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  const reqs = new Map(); cdp.on('Network.requestWillBeSent', (e) => reqs.set(e.requestId, { url: e.request.url, status: 0 }));
  cdp.on('Network.responseReceived', (e) => { const r = reqs.get(e.requestId); if (r) r.status = e.response.status; });
  cdp.on('Network.loadingFinished', (e) => { const r = reqs.get(e.requestId); if (r) r.bytes = e.encodedDataLength; });
  cdp.on('Network.loadingFailed', (e) => { const r = reqs.get(e.requestId); if (r) { r.failed = e.errorText; r.cancelled = !!e.canceled; } });
  page.on('pageerror', (e) => res.errs.push(String(e && e.message).slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') res.cons.push(m.type() + ': ' + m.text().slice(0, 200)); });
  await page.goto('http://127.0.0.1:' + port + '/boardxl.html' + (q ? '?' + q : ''), { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', { timeout: 60000, polling: 200 }).catch(() => { res.artTimeout = true; });
  if (/env=new/.test(q)) await page.waitForFunction('window.SwoobahEnvWorld && window.SwoobahEnvWorld.census && window.SwoobahEnvWorld.census().settled', { timeout: 60000, polling: 200 }).catch(() => { res.envTimeout = true; });
  res.beforePlay = await page.evaluate('({ phase: window.SwoobahXLPlay.roundState().phase.kind })');
  res.started = await page.evaluate('window.SwoobahXLPlay.startRound().then(function (v) { return v; }, function (e) { return "ERR " + e; })');
  const t0 = Date.now(); const dirs = ['L', 'D', 'R', 'U']; let i = 0;
  while (Date.now() - t0 < secs * 1000) { await page.evaluate("window.SwoobahXLPlay.setWant('" + dirs[Math.floor(Math.random() * 4)] + "')").catch(() => {}); await new Promise((r) => setTimeout(r, 120)); }
  res.afterPlay = await page.evaluate('({ phase: window.SwoobahXLPlay.roundState().phase.kind, rung: window.SwoobahXLPlay.roundState().runupRung, stalled: window.SwoobahXLPlay.__play().stalled, col: window.SwoobahXLPlay.__play().col })');
  res.tier = await page.evaluate('window.SwoobahImgTier ? Object.assign({ active: window.SwoobahImgTier.active }, window.SwoobahImgTier.stats()) : null');
  res.census = await page.evaluate('window.SwoobahEnvWorld && window.SwoobahEnvWorld.census ? (function () { var c = window.SwoobahEnvWorld.census(); return { ready: c.ready, settled: c.settled, failed: c.failed, aborted: c.aborted, zones: (c.zones || []).map(function (z) { return { id: z.id, ready: z.ready, failed: z.failed }; }) }; })() : null');
  const org = 'http://127.0.0.1:' + port + '/'; const all = [...reqs.values()].filter((r) => r.url.startsWith(org)); res.n = all.length;
  const img = all.filter((r) => /[.](png|webp)$/.test(new URL(r.url).pathname));
  res.webp = img.filter((r) => r.url.endsWith('.webp')).length; res.webpShip = img.filter((r) => r.url.includes('/_img/ship/')).length; res.webpOther = img.filter((r) => r.url.endsWith('.webp') && !r.url.includes('/_img/ship/')).map((r) => r.url.slice(-60));
  res.png = img.filter((r) => r.url.endsWith('.png')).map((r) => new URL(r.url).pathname); res.bad = all.filter((r) => r.status >= 400 || r.failed).map((r) => r.url.slice(-70) + ' ' + (r.status || r.failed));
  res.offOrigin = [...reqs.values()].filter((r) => /^https?:/.test(r.url) && !r.url.startsWith(org)).map((r) => r.url.slice(0, 80));
  res.paths = all.map((r) => new URL(r.url).pathname);
} finally { await browser.close(); }
fs.writeFileSync(out, JSON.stringify(res, null, 1));
console.log(q || '(default)', '| started', res.started, '| phase', JSON.stringify(res.afterPlay), '| n', res.n, 'webp', res.webp, 'shipWebp', res.webpShip, 'png', res.png.length, '| fallbacks', res.tier && res.tier.fallback.length, '| errs', res.errs.length, '| bad', res.bad.length, '| env', JSON.stringify(res.census));
