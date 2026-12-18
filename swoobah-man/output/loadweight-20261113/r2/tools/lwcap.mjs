// lwcap.mjs — load-weight capture for boardxl.html (r1, 2026-11-13). Extends the 2026-11-11 weigh.mjs:
// same cases, same cache-disabled CDP capture, plus: image tier (?img=), optional network throttle,
// first-playable marks, and a pixel hash of the board at a fixed (pinned) frame.
// usage: node lwcap.mjs --base=http://localhost:5491 --out=<json> [--img=webp90] [--cases=a,b] [--net=none|4g]
//                        [--hash] [--shots=<dir>] [--tag=<label>]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const flag = (k) => process.argv.includes('--' + k);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const base = arg('base', 'http://localhost:5491');
const out = arg('out');
const img = arg('img', '');
const net = arg('net', 'none');
const tag = arg('tag', img || 'png');
const shots = arg('shots', '');
const doHash = flag('hash');
const ALL = {
  'desktop-default': ['', { width: 1600, height: 900, deviceScaleFactor: 1 }],
  'desktop-env': ['env=new', { width: 1600, height: 900, deviceScaleFactor: 1 }],
  'phone-default': ['', { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true }],
  'phone-env': ['env=new', { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true }],
};
const cases = arg('cases', Object.keys(ALL).join(',')).split(',');
// 'none' = what 2026-11-11 used (localhost, cache disabled, no throttle). '4g' = an added, labelled extra:
// 10 Mbit/s down, 5 up, 40 ms RTT — so the byte saving shows up as time.
const NET = { '4g': { offline: false, latency: 40, downloadThroughput: 10e6 / 8, uploadThroughput: 5e6 / 8 } };

const MARKS = `(() => {
  const t = { board: null, art: null, env: null, envSettled: null };
  window.__lwMarks = t;
  const iv = setInterval(() => {
    try {
      const now = performance.now();
      if (t.board === null && window.BOARD_XL_READY === true) t.board = now;
      if (t.art === null && window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true) t.art = now;
      if (t.env === null && typeof window.__envReady === 'function' && window.__envReady()) t.env = now;
      if (t.envSettled === null && window.SwoobahEnvWorld && window.SwoobahEnvWorld.census && window.SwoobahEnvWorld.census().settled) t.envSettled = now;
    } catch (e) { /* not there yet */ }
  }, 20);
})();`;

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-first-run', '--no-sandbox'] });
const result = { tag, img, net, base, when: new Date().toISOString(), cases: {} };
try {
  for (const name of cases) {
    const [envq, vp] = ALL[name];
    const q = [envq, img ? 'img=' + img : ''].filter(Boolean).join('&');
    const ctx = await browser.createBrowserContext();
    const page = await ctx.newPage();
    await page.setViewport(vp);
    if (vp.isMobile) await page.setUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1');
    const cdp = await page.createCDPSession();
    await cdp.send('Network.enable');
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    if (NET[net]) await cdp.send('Network.emulateNetworkConditions', NET[net]);
    const req = new Map(); const rows = []; const failed = [];
    cdp.on('Network.requestWillBeSent', (e) => req.set(e.requestId, { url: e.request.url }));
    cdp.on('Network.responseReceived', (e) => { const r = req.get(e.requestId); if (r) { r.mime = e.response.mimeType; r.status = e.response.status; } });
    cdp.on('Network.loadingFinished', (e) => { const r = req.get(e.requestId); if (r && /^https?:/.test(r.url)) rows.push({ path: new URL(r.url).pathname, bytes: e.encodedDataLength, mime: r.mime, status: r.status }); });
    cdp.on('Network.loadingFailed', (e) => { const r = req.get(e.requestId); if (r && /^https?:/.test(r.url)) failed.push({ path: new URL(r.url).pathname, err: e.errorText, canceled: !!e.canceled }); });
    const errs = []; const cons = [];
    page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') cons.push(m.type() + ': ' + m.text().slice(0, 200)); });
    await page.evaluateOnNewDocument(MARKS);
    const url = base + '/boardxl.html' + (q ? '?' + q : '');
    const tNav = Date.now();
    await page.goto(url, { waitUntil: 'load', timeout: 300000 });
    const isEnv = !!envq;
    await page.waitForFunction(isEnv ? 'window.__lwMarks.art !== null && window.__lwMarks.envSettled !== null' : 'window.__lwMarks.art !== null', { timeout: 300000, polling: 100 });
    // settle: no new finished request for 3 polls of 1 s (max 60 s)
    let last = -1, same = 0; const t0 = Date.now();
    while (same < 3 && Date.now() - t0 < 60000) { await new Promise((r) => setTimeout(r, 1000)); if (rows.length === last) same++; else { same = 0; last = rows.length; } }
    const marks = await page.evaluate('window.__lwMarks');
    const nav = await page.evaluate('(() => { const n = performance.getEntriesByType("navigation")[0]; return n ? { dcl: n.domContentLoadedEventEnd, load: n.loadEventEnd } : null; })()');
    let hash = null, census = null;
    const tierStats = await page.evaluate('window.SwoobahImgTier ? window.SwoobahImgTier.stats() : null');
    if (isEnv) census = await page.evaluate('(() => { const c = window.SwoobahEnvWorld.census(); return { settled: c.settled, total: c.total, totalMiB: c.totalMiB, zones: (c.zones || []).map(z => ({ id: z.id, ready: z.ready })) }; })()').catch((e) => ({ err: String(e) }));
    if (doHash) {
      // fixed frame: manual play, walker back on spawn, drift + env pinned, phone camera pinned at plate (1376,1150)
      // (its dead zone makes the free camera path-dependent: 1 px apart between two loads);
      // then the play clock is pinned and ONE tick is forced after > MAX_FRAME_MS (50) of quiet, so
      // the tick's dt is the clamp and the clock lands on 1866 + 50 in every run.
      await page.evaluate('{ const P = window.SwoobahXLPlay; P.__setManual(true); P.__resetWalker(); window.pinDrift(0); if (window.__envPin) window.__envPin(0); window.SwoobahXLMobile.__pinCamera(1376, 1150); }');
      await page.waitForFunction('!window.SwoobahXLMobile.animating()', { timeout: 30000, polling: 100 });
      await new Promise((r) => setTimeout(r, 600));
      // --scene (comparison sheets only): bring the warden on the board with a fixed-dt walk, so the crops can show him
      if (flag('scene')) await page.evaluate('{ const P = window.SwoobahXLPlay; P.__forceBuster(false, ' + arg('dot', '60') + '); for (let i = 0; i < ' + arg('steps', '40') + '; i++) P.update(50); }');
      await page.evaluate('window.SwoobahXLPlay.__pinClock(1866); window.pinDrift(0);');
      await page.evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))))');
      await new Promise((r) => setTimeout(r, 300));
      const d = await page.evaluate(`(() => { const c = document.getElementById('screen');
        return { w: c.width, h: c.height, png: c.toDataURL('image/png') }; })()`);
      const pngBuf = Buffer.from(d.png.split(',')[1], 'base64');
      hash = { w: d.w, h: d.h, pngSha256: crypto.createHash('sha256').update(pngBuf).digest('hex') };
      if (shots) { fs.mkdirSync(shots, { recursive: true }); const f = path.join(shots, `${tag}-${net}-${name}.png`); fs.writeFileSync(f, pngBuf); hash.file = f; }
    }
    const byExt = {}; let total = 0;
    for (const r of rows) { const ext = (r.path.match(/\.([a-z0-9]+)$/i) || [, '(none)'])[1].toLowerCase(); byExt[ext] = byExt[ext] || { n: 0, bytes: 0 }; byExt[ext].n++; byExt[ext].bytes += r.bytes; total += r.bytes; }
    const imgs = rows.filter((r) => /\.(png|webp)$/i.test(r.path));
    result.cases[name] = {
      url, requests: rows.length, imageRequests: imgs.length, imageBytes: imgs.reduce((s, r) => s + r.bytes, 0),
      totalBytes: total, totalMiB: +(total / 1048576).toFixed(2), byExt, failed, pageErrors: errs, consoleErrors: cons,
      marks, nav, census, hash, tierStats,
      webpMimeOk: rows.filter((r) => r.path.endsWith('.webp')).every((r) => r.mime === 'image/webp'),
      rows: rows.map((r) => [r.path, r.bytes, r.mime, r.status]),
    };
    await ctx.close();
    const c = result.cases[name];
    console.log(`${tag} ${net} ${name}: ${c.requests} req (${c.imageRequests} img) ${c.totalMiB} MiB · board ${Math.round(marks.board)} ms · art ${Math.round(marks.art)} ms` +
      (isEnv ? ` · env ${Math.round(marks.envSettled)} ms` : '') + ` · failed ${failed.length} · errs ${errs.length}/${cons.length}` + (tierStats && tierStats.tier ? ` · tier webp ${tierStats.webp}/${tierStats.mapped} fb ${tierStats.fallback.length}` : '') + (hash ? ` · hash ${hash.pngSha256.slice(0, 12)}` : ''));
  }
} finally { await browser.close(); }
if (out) { fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify(result, null, 1)); }
