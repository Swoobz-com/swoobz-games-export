// vfr.mjs (verotty): one fault scenario. Spawns vfault.mjs (own child, killed at the end), loads boardxl.html with a page-side detector,
// reports readiness, the detector log, console messages, tier stats, server log summary and (if ready) the fixed-frame hash.
// usage: node vfr.mjs --root=<scratch root> --port=<n> --q=<query> --scn=<name> --out=<json> [--wait=25] [--net=4g] [--vp=desktop|phone] [--hash] [--rule=<re>::<mode>]...
import puppeteer from 'puppeteer-core'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { spawn } from 'node:child_process';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const flag = (k) => process.argv.includes('--' + k);
const root = arg('root'), port = +arg('port'), q = arg('q', ''), scn = arg('scn', 'x'), out = arg('out'), wait = +arg('wait', '25'), net = arg('net', 'none'), vpn = arg('vp', 'desktop');
const rules = process.argv.filter((a) => a.startsWith('--rule='));
const VP = { desktop: { width: 1600, height: 900, deviceScaleFactor: 1 }, phone: { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } }[vpn];
const NET = { '4g': { offline: false, latency: 40, downloadThroughput: 10e6 / 8, uploadThroughput: 5e6 / 8 } };
const isEnv = /(^|&)env=new(&|$)/.test(q);
const DET = "(() => { const L = window.__det = { badDraw: [], badBm: [], srcSets: [], loadErr: [] };" +
 " const tail = (u) => String(u).slice(-72);" +
 " const dI = CanvasRenderingContext2D.prototype.drawImage; CanvasRenderingContext2D.prototype.drawImage = function (im) { if (im instanceof HTMLImageElement && (!im.complete || !im.naturalWidth)) L.badDraw.push([tail(im.currentSrc || im.src), im.complete, im.naturalWidth]); return dI.apply(this, arguments); };" +
 " const cb = window.createImageBitmap; window.createImageBitmap = function (s) { if (s instanceof HTMLImageElement && (!s.complete || !s.naturalWidth)) L.badBm.push([tail(s.currentSrc || s.src), s.complete, s.naturalWidth]); return cb.apply(this, arguments); };" +
 " const d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');" +
 " Object.defineProperty(HTMLImageElement.prototype, 'src', { get: d.get, set: function (v) { L.srcSets.push([tail(v), Math.round(performance.now()), this.complete, this.naturalWidth]); return d.set.call(this, v); }, configurable: true });" +
 " window.addEventListener('error', (e) => { if (e.target && e.target.tagName === 'IMG') L.loadErr.push(tail(e.target.src)); }, true);" +
 " const t = { board: null, art: null, envSettled: null }; window.__vMarks = t;" +
 " setInterval(() => { try { const now = performance.now();" +
 " if (t.board === null && window.BOARD_XL_READY === true) t.board = now;" +
 " if (t.art === null && window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true) t.art = now;" +
 " if (t.envSettled === null && window.SwoobahEnvWorld && window.SwoobahEnvWorld.census && window.SwoobahEnvWorld.census().settled) t.envSettled = now;" +
 " } catch (e) {} }, 20); })();";
const child = spawn('node', ['vfault.mjs', root, String(port), ...rules], { cwd: path.dirname(new URL(import.meta.url).pathname.replace(/^[/]([A-Za-z]:)/, '$1')), stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1200));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-first-run', '--no-sandbox'] });
const res = { scn, q, net, vp: vpn, rules: rules.map((r) => r.slice(7)), when: new Date().toISOString() };
try {
  const ctx = await browser.createBrowserContext(); const page = await ctx.newPage(); await page.setViewport(VP);
  const cdp = await page.createCDPSession(); await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  if (NET[net]) await cdp.send('Network.emulateNetworkConditions', NET[net]);
  const cons = [], errs = [], netfail = [];
  page.on('pageerror', (e) => errs.push(String(e).slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') cons.push(m.type() + ': ' + m.text().slice(0, 260)); });
  const rq = new Map(); cdp.on('Network.requestWillBeSent', (e) => rq.set(e.requestId, e.request.url));
  cdp.on('Network.loadingFailed', (e) => { netfail.push([new URL(rq.get(e.requestId) || 'http://x/').pathname.slice(-60), e.errorText]); });
  await page.evaluateOnNewDocument(DET);
  const url = 'http://localhost:' + port + '/boardxl.html' + (q ? '?' + q : ''); res.url = url;
  const t0 = Date.now(); let ready = null;
  page.goto(url, { waitUntil: 'load', timeout: 0 }).catch(() => {});
  while (Date.now() - t0 < wait * 1000) {
    await new Promise((r) => setTimeout(r, 500));
    const st = await page.evaluate("(() => { try { const a = window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady ? window.SwoobahXLPlay.__artReady() : null; const e = window.SwoobahEnvWorld && window.SwoobahEnvWorld.census ? window.SwoobahEnvWorld.census().settled : null; return { board: window.BOARD_XL_READY === true, all: a ? a.all : null, env: e }; } catch (x) { return { err: String(x) }; } })()").catch(() => null);
    if (st && st.board && st.all && (!isEnv || st.env)) { ready = Date.now() - t0; break; }
  }
  res.readyMs = ready;
  res.state = await page.evaluate("(() => { try { const P = window.SwoobahXLPlay; const a = P && P.__artReady ? P.__artReady() : null; return { board: window.BOARD_XL_READY === true, art: a ? { player: a.player, hunter: a.hunter, loom: a.loom, ghosts: a.ghosts, rope: a.rope, pellets: a.pellets, clips: a.clips, hunterClips: a.hunterClips, ghostClips: a.ghostClips, all: a.all } : null, env: window.SwoobahEnvWorld ? window.SwoobahEnvWorld.census().settled : null }; } catch (x) { return { err: String(x) }; } })()").catch((e) => ({ evalFail: String(e) }));
  if (arg('shot2')) { fs.mkdirSync(path.dirname(arg('shot2')), { recursive: true }); fs.writeFileSync(arg('shot2'), await page.screenshot({ type: 'png' }).catch(() => Buffer.alloc(0))); }
  if (ready && flag('hash')) {
    await new Promise((r) => setTimeout(r, +arg('settle', '0') * 1000));
    await page.evaluate('{ const P = window.SwoobahXLPlay; P.__setManual(true); P.__resetWalker(); window.pinDrift(0); if (window.__envPin) window.__envPin(0); window.SwoobahXLMobile.__pinCamera(1376, 1150); }');
    await page.waitForFunction('!window.SwoobahXLMobile.animating()', { timeout: 30000, polling: 100 }); await new Promise((r) => setTimeout(r, 600));
    await page.evaluate('window.SwoobahXLPlay.__pinClock(1866); window.pinDrift(0);');
    await page.evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))))'); await new Promise((r) => setTimeout(r, 300));
    const d = await page.evaluate("(() => { const c = document.getElementById('screen'); return { w: c.width, h: c.height, png: c.toDataURL('image/png') }; })()");
    const buf = Buffer.from(d.png.split(',')[1], 'base64'); res.hash = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16);
    if (arg('shot')) { fs.mkdirSync(path.dirname(arg('shot')), { recursive: true }); fs.writeFileSync(arg('shot'), buf); }
  }
  res.det = await page.evaluate('window.__det').catch(() => null);
  res.tier = await page.evaluate('window.SwoobahImgTier ? window.SwoobahImgTier.stats() : null').catch(() => null);
  res.console = cons; res.pageErrors = errs; res.netfail = netfail;
  const log = await (await fetch('http://localhost:' + port + '/__log')).json();
  const imgs = log.filter((r) => /[.](png|webp)$/.test(r.path));
  res.server = { total: log.length, ship: imgs.filter((r) => r.path.includes('/_img/ship/')).length, png: imgs.filter((r) => /[.]png$/.test(r.path)).length,
    faulted: imgs.filter((r) => r.mode !== 'ok').map((r) => r.path.slice(-70) + ' ' + r.mode + ' ' + r.status).slice(0, 40), nFaulted: imgs.filter((r) => r.mode !== 'ok').length,
    pngReqs: imgs.filter((r) => /[.]png$/.test(r.path)).map((r) => r.path).sort() };
  await ctx.close();
} finally { await browser.close(); child.kill(); }
if (out) { fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify(res, null, 1)); }
const D = res.det || {};
console.log(scn + ': ready=' + res.readyMs + 'ms art.all=' + (res.state && res.state.art && res.state.art.all) + ' board=' + (res.state && res.state.board) + ' env=' + (res.state && res.state.env) + ' | ship ' + res.server.ship + ' png ' + res.server.png + ' faulted ' + res.server.nFaulted + ' | badDraw ' + (D.badDraw || []).length + ' badBm ' + (D.badBm || []).length + ' imgErr ' + (D.loadErr || []).length + ' | fallback ' + (res.tier ? res.tier.fallback.length : '-') + ' | console ' + res.console.length + ' pageErr ' + res.pageErrors.length + (res.hash ? ' | hash ' + res.hash : ''));
