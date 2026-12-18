// vcap.mjs (verotty, 2026-11-14) - independent network capture of boardxl.html.
// Counts EVERY request of the page (main document, js, json, fonts, images) via CDP Network.* with the cache disabled.
// transfer = loadingFinished.encodedDataLength (bytes on the wire incl. response headers); cl = Content-Length header (body as sent).
import puppeteer from 'puppeteer-core'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const flag = (k) => process.argv.includes('--' + k);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const base = arg('base'), vpn = arg('vp', 'desktop'), q = arg('q', ''), net = arg('net', 'none'), out = arg('out'), play = +arg('play', '0'), settle = +arg('settle', '4');
const VP = { desktop: { width: 1600, height: 900, deviceScaleFactor: 1 }, phone: { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } }[vpn];
const NET = { '4g': { offline: false, latency: 40, downloadThroughput: 10e6 / 8, uploadThroughput: 5e6 / 8 } };
const isEnv = /(^|&)env=new(&|$)/.test(q);
const MARKS = "(() => { const t = { board: null, art: null, env: null, envSettled: null }; window.__vMarks = t;" +
  " const iv = setInterval(() => { try { const now = performance.now();" +
  " if (t.board === null && window.BOARD_XL_READY === true) t.board = now;" +
  " if (t.art === null && window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true) t.art = now;" +
  " if (t.envSettled === null && window.SwoobahEnvWorld && window.SwoobahEnvWorld.census && window.SwoobahEnvWorld.census().settled) t.envSettled = now;" +
  " } catch (e) {} }, 20); })();";
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-first-run', '--no-sandbox'] });
const res = { base, vp: vpn, q, net, when: new Date().toISOString() };
try {
  const ctx = await browser.createBrowserContext(); const page = await ctx.newPage(); await page.setViewport(VP);
  if (VP.isMobile) await page.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
  const cdp = await page.createCDPSession(); await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  if (NET[net]) await cdp.send('Network.emulateNetworkConditions', NET[net]);
  const req = new Map(), rows = [], failed = []; let tStart = null;
  cdp.on('Network.requestWillBeSent', (e) => { req.set(e.requestId, { url: e.request.url }); if (tStart === null) tStart = e.timestamp; });
  cdp.on('Network.responseReceived', (e) => { const r = req.get(e.requestId); if (r) { const h = e.response.headers || {}; r.mime = e.response.mimeType; r.status = e.response.status; r.cl = h['content-length'] || h['Content-Length'] || null; r.ce = h['content-encoding'] || null; r.ct = h['content-type'] || null; } });
  cdp.on('Network.loadingFinished', (e) => { const r = req.get(e.requestId); if (r) { const u = new URL(r.url); rows.push({ path: u.pathname, search: u.search, transfer: e.encodedDataLength, cl: r.cl === null ? null : +r.cl, mime: r.mime, ct: r.ct, status: r.status, ce: r.ce, tEnd: +(e.timestamp - tStart).toFixed(3) }); } });
  cdp.on('Network.loadingFailed', (e) => { const r = req.get(e.requestId); if (r) failed.push({ path: new URL(r.url).pathname, err: e.errorText, canceled: !!e.canceled }); });
  const errs = [], cons = [];
  page.on('pageerror', (e) => errs.push(String(e).slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') cons.push(m.type() + ': ' + m.text().slice(0, 300)); });
  await page.evaluateOnNewDocument(MARKS);
  const url = base + '/boardxl.html' + (q ? '?' + q : ''); res.url = url;
  await page.goto(url, { waitUntil: 'load', timeout: 300000 });
  await page.waitForFunction(isEnv ? 'window.__vMarks.art !== null && window.__vMarks.envSettled !== null' : 'window.__vMarks.art !== null', { timeout: 300000, polling: 100 });
  res.firstPlayableMs = await page.evaluate('({ board: window.__vMarks.board, art: window.__vMarks.art, envSettled: window.__vMarks.envSettled })');
  let last = -1, same = 0; const t0 = Date.now();
  while (same < settle && Date.now() - t0 < 90000) { await new Promise((r) => setTimeout(r, 1000)); if (rows.length === last) same++; else { same = 0; last = rows.length; } }
  res.loadOnlyRows = rows.length;
  if (flag('hash')) {
    await page.evaluate('{ const P = window.SwoobahXLPlay; P.__setManual(true); P.__resetWalker(); window.pinDrift(0); if (window.__envPin) window.__envPin(0); window.SwoobahXLMobile.__pinCamera(1376, 1150); }');
    await page.waitForFunction('!window.SwoobahXLMobile.animating()', { timeout: 30000, polling: 100 }); await new Promise((r) => setTimeout(r, 600));
    await page.evaluate('window.SwoobahXLPlay.__pinClock(1866); window.pinDrift(0);');
    await page.evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))))'); await new Promise((r) => setTimeout(r, 300));
    const d = await page.evaluate("(() => { const c = document.getElementById('screen'); return { w: c.width, h: c.height, png: c.toDataURL('image/png') }; })()");
    const buf = Buffer.from(d.png.split(',')[1], 'base64'); res.hash = { w: d.w, h: d.h, sha256: crypto.createHash('sha256').update(buf).digest('hex') };
    if (arg('shot')) { fs.mkdirSync(path.dirname(arg('shot')), { recursive: true }); fs.writeFileSync(arg('shot'), buf); }
  }
  if (play > 0) {
    await page.keyboard.press('Space'); const tp = Date.now(); const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']; let i = 0;
    while (Date.now() - tp < play * 1000) { await page.keyboard.press(keys[i++ % 4]); await new Promise((r) => setTimeout(r, 700)); if (i % 12 === 0) await page.keyboard.press('Space'); }
    let l2 = -1, s2 = 0; const t1 = Date.now(); while (s2 < 2 && Date.now() - t1 < 20000) { await new Promise((r) => setTimeout(r, 1000)); if (rows.length === l2) s2++; else { s2 = 0; l2 = rows.length; } }
    res.afterPlayRows = rows.length;
  }
  res.tierStats = await page.evaluate('window.SwoobahImgTier ? window.SwoobahImgTier.stats() : null');
  res.nav = await page.evaluate('(() => { const n = performance.getEntriesByType("navigation")[0]; return n ? { dcl: n.domContentLoadedEventEnd, load: n.loadEventEnd } : null; })()');
  const isImg = (r) => /\.(png|webp|jpg|jpeg)$/i.test(r.path);
  const sum = (a, f) => a.reduce((s, r) => s + (f(r) || 0), 0);
  const byExt = {}; for (const r of rows) { const e = (r.path.match(/\.([a-z0-9]+)$/i) || [0, 'none'])[1].toLowerCase(); (byExt[e] = byExt[e] || { n: 0, transfer: 0, cl: 0 }); byExt[e].n++; byExt[e].transfer += r.transfer; byExt[e].cl += r.cl || 0; }
  res.summary = { requests: rows.length, transferBytes: sum(rows, (r) => r.transfer), transferMiB: +(sum(rows, (r) => r.transfer) / 1048576).toFixed(4), bodyBytes: sum(rows, (r) => r.cl), bodyMiB: +(sum(rows, (r) => r.cl) / 1048576).toFixed(4), nullCL: rows.filter((r) => r.cl === null).length,
    images: rows.filter(isImg).length, pngImages: rows.filter((r) => /\.png$/i.test(r.path)).length, webpImages: rows.filter((r) => /\.webp$/i.test(r.path)).length, shipImages: rows.filter((r) => /\/_img\/ship\/[^/]+\.webp$/.test(r.path)).length,
    nonShipImages: rows.filter((r) => isImg(r) && !/\/_img\/ship\/[^/]+\.webp$/.test(r.path)).map((r) => r.path), failed: failed.length, byExt, encodings: [...new Set(rows.map((r) => r.ce))] };
  res.failed = failed; res.pageErrors = errs; res.console = cons; res.rows = rows.map((r) => [r.path + r.search, r.transfer, r.cl, r.mime, r.status, r.tEnd]);
  const s = res.summary; console.log(vpn + ' ?' + q + ' net=' + net + ': ' + s.requests + ' req - transfer ' + s.transferMiB + ' MiB (' + s.transferBytes + ') - body ' + s.bodyMiB + ' MiB - img ' + s.images + ' (png ' + s.pngImages + ', webp ' + s.webpImages + ', ship ' + s.shipImages + ') - failed ' + s.failed + ' - pageErr ' + errs.length + ' - console ' + cons.length + (res.hash ? ' - hash ' + res.hash.sha256.slice(0, 16) : '') + (res.firstPlayableMs ? ' - art ' + Math.round(res.firstPlayableMs.art) + 'ms' + (isEnv ? ' env ' + Math.round(res.firstPlayableMs.envSettled) + 'ms' : '') : ''));
  await ctx.close();
} finally { await browser.close(); }
if (out) { fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify(res, null, 1)); }
