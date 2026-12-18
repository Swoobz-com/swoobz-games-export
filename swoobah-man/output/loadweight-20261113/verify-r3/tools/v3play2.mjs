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
  await page.evaluate("(function(){var B=window.SwoobahBoardXL,P=window.SwoobahXLPlay,COLS=B.MOVE.cols,ROWS=B.MOVE.rows,DIRS=[['left',-1,0],['right',1,0],['up',0,-1],['down',0,1]],walkCur=null,walkCell=null;\nfunction legal(c,r,d){var nc=c+d[1],nr=r+d[2];if(nr<0||nr>=ROWS)return null;if(nc<0||nc>=COLS){if(!P.TUNNEL_ROWS[nr])return null;nc=nc<0?COLS-1:0;}return B.isWalkable(nc,nr)?[nc,nr]:null;}\nfunction hasPellet(i,j){var d=B.pelletAt(i,j);return (d==='o'||d==='O')&&!P.eatenMask()[j*COLS+i];}\nfunction chooseDir(c,r,cur){var opts=[],i,n;for(i=0;i<DIRS.length;i++)if(legal(c,r,DIRS[i]))opts.push(DIRS[i]);if(!opts.length)return null;var fwd=[];for(i=0;i<opts.length;i++){if(cur&&opts[i][1]===-cur[1]&&opts[i][2]===-cur[2])continue;fwd.push(opts[i]);}\nvar pool=fwd.length?fwd:opts,hungry=[];for(i=0;i<pool.length;i++){n=legal(c,r,pool[i]);if(n&&hasPellet(n[0],n[1]))hungry.push(pool[i]);}var pick=hungry.length?hungry:pool;var h=((c*73856093)^(r*19349663))>>>0;return pick[h%pick.length];}\nfunction walkTick(){var pl=P.__play(),pc=P.playerCell(),target=pc,cur=null;if(pl.dir){cur=['x',pl.dir[0],pl.dir[1]];var n=legal(pc[0],pc[1],cur);if(n)target=n;}\nif(!walkCell||target[0]!==walkCell[0]||target[1]!==walkCell[1]||!pl.dir){walkCell=target;var d=chooseDir(target[0],target[1],cur||walkCur);if(d&&!(cur&&d[1]===-cur[1]&&d[2]===-cur[2])){walkCur=d;P.setWant(d[0]);}}}\nwindow.__v3walk=setInterval(function(){try{walkTick();}catch(e){window.__v3walkErr=String(e&&e.message);}},25);})()");
  res.timeline = []; const t0 = Date.now();
  while (Date.now() - t0 < secs * 1000) { await new Promise((r) => setTimeout(r, 5000)); res.timeline.push(await page.evaluate('({ t: Math.round(performance.now() / 1000), phase: window.SwoobahXLPlay.roundState().phase.kind, rung: window.SwoobahXLPlay.roundState().runupRung, fb: window.SwoobahImgTier.stats().fallback.length, we: window.__v3walkErr || null })').catch(() => null)); }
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
