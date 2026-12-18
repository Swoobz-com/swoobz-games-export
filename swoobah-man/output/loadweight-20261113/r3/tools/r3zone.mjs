// r3zone.mjs (load weight r3, 2026-11-14): the REAL env-world abort path. boardxl.html?env=new with every zone-2 image
// held by the server (hang, or answered late: ok / 404 / corrupt after HOLD_MS), so zone 2 is dropped by its own load
// watchdog while its images are in flight; js/envworld.js zoneRelease -> cancelAll -> h.cancel() on each.
// The watchdog period is the code's LOAD_STALL_MS / 16 = 25625 ms; ONLY that one setTimeout delay is shortened (to
// WD_TICK_MS) by a test-side wrapper, so the drop comes in seconds instead of 410 s. Nothing in the game is edited.
// Counts after the drop: zone-2 requests made / closed by the client / answered; zone-2 PNG requests (must be 0 with a
// tier on); SwoobahImgTier fallbacks for zone 2 (must be 0). usage: node r3zone.mjs --port=<r3srv> --img=<ship|sd90|png> --mode=<hang|ok|404|corrupt> --out=<json>
import puppeteer from 'puppeteer-core'; import fs from 'node:fs'; import path from 'node:path';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const PORT = +arg('port'), IMG = arg('img', 'ship'), MODE = arg('mode', 'hang'), OUT = arg('out'), BASE = 'http://127.0.0.1:' + PORT;
const HOLD_MS = 9000, WD_TICK_MS = +arg('tick', '300'), AFTER_MS = 10000;
const get = async (p) => (await fetch(BASE + p)).text();
const re = IMG === 'png' ? '^/assets/env-world/zone2/(?!.*/_img/).*\\.png$' : '^/assets/env-world/zone2/.*/_img/' + IMG + '/.*\\.webp$';
await get('/__reset');
await get('/__rules?r=' + encodeURIComponent(JSON.stringify([{ re, mode: MODE, d: MODE === 'hang' ? 0 : HOLD_MS }])));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-first-run', '--no-sandbox'] });
const res = { img: IMG, mode: MODE, holdMs: HOLD_MS, wdTickMs: WD_TICK_MS };
try {
  const ctx = await browser.createBrowserContext(); const page = await ctx.newPage(); await page.setViewport({ width: 1600, height: 900 });
  const cdp = await page.createCDPSession(); await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  const off = []; page.on('request', (r) => { const u = r.url(); if (!u.startsWith(BASE) && !/^(blob|data):/.test(u)) off.push(u); });
  const errs = []; page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  await page.evaluateOnNewDocument(`(() => { const st = window.setTimeout; window.setTimeout = function (f, ms) { if (ms === 25625) ms = ${WD_TICK_MS}; return st.apply(window, [f, ms].concat([].slice.call(arguments, 2))); }; })();`);
  const t0 = Date.now();
  page.goto(BASE + '/boardxl.html?env=new' + (IMG === 'ship' ? '' : '&img=' + IMG), { waitUntil: 'load', timeout: 0 }).catch(() => {});
  let done = null;
  while (Date.now() - t0 < 120000) {
    await new Promise((r) => setTimeout(r, 500));
    const c = await page.evaluate("(() => { const E = window.SwoobahEnvWorld; if (!E || !E.census) return null; const c = E.census(); return { ready: c.ready, failed: c.failed, aborted: c.aborted, inflight: c.inflight, zones: c.zones.map(z => ({ id: z.id, ready: z.ready, failed: z.failed, finished: z.finished, inflight: z.inflight })) }; })()").catch(() => null);
    const z2 = c && c.zones.find((z) => z.id === 'zone2');
    if (z2 && (z2.finished || z2.failed)) { done = c; break; }
  }
  res.dropAtS = done ? (Date.now() - t0) / 1000 : null; res.atDrop = done;
  res.srvDrop = +(await get('/__now'));
  await new Promise((r) => setTimeout(r, AFTER_MS));         // past HOLD_MS: a late answer would have landed by now
  res.after = await page.evaluate("(() => { const E = window.SwoobahEnvWorld, c = E.census(), IT = window.SwoobahImgTier; return { zones: c.zones.map(z => ({ id: z.id, ready: z.ready, failed: z.failed, finished: z.finished, inflight: z.inflight })), inflight: c.inflight, tier: IT ? IT.stats() : null }; })()");
  res.tierFallbackZone2 = res.after.tier ? res.after.tier.fallback.filter((f) => f.includes('/zone2/')) : [];
  const log = JSON.parse(await get('/__log'));
  const z2 = log.filter((r) => r.path.startsWith('/assets/env-world/zone2/') && /\.(png|webp)$/.test(r.path));
  res.server = {
    zone2Requests: z2.length, zone2Held: z2.filter((r) => r.mode !== 'ok').length,
    zone2ClosedByClient: z2.filter((r) => r.closed !== null).length, zone2Answered: z2.filter((r) => r.status > 0).length,
    zone2PngRequests: z2.filter((r) => /\.png$/.test(r.path)).length, zone2PngAfterDrop: z2.filter((r) => /\.png$/.test(r.path) && r.t >= res.srvDrop).length,
    zone2AnyAfterDrop: z2.filter((r) => r.t >= res.srvDrop).length, total: log.length,
  };
  res.offOrigin = off; res.pageErrors = errs;
  await ctx.close();
} finally { await browser.close(); }
fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(res, null, 1));
const z = res.after && res.after.zones;
console.log(`${IMG} ${MODE}: zone2 dropped at ${res.dropAtS}s | zones ${JSON.stringify(z)} | server ${JSON.stringify(res.server)} | tier fallbacks zone2 ${res.tierFallbackZone2.length} | off-origin ${res.offOrigin.length} | pageErrors ${res.pageErrors.length}`);
