// B1 payload meter. node tools/payload.mjs <port> <treeDir> <out.json> [vp,vp,...]
// CDP Network, cache disabled, one fresh browser context per viewport (headless Chrome, puppeteer-core via the export root).
// (a) first load  = bytes finished before any gesture (networkidle0 + fonts + 1.6 s quiet)
// (b) after round = (a) + one tap on a cell + 6 more picks + FIRE + settle/rearm + 2 s quiet
// raw = CDP encodedDataLength (serve.mjs has no gzip, so this is file bytes + headers)
// gzipHost = text types (js/css/html/json/svg/atlas/txt) at gzip -9 of the file on disk, binary = raw; external hosts = raw (already compressed)
// audio = js/keno-audio*.js and any audio folder / media type (owned by the audio maker), reported apart
import { createRequire } from 'node:module';
import { mkdtemp, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
const puppeteer = createRequire('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json')('puppeteer-core');
const [port, treeDir, outFile, vpList] = process.argv.slice(2);
const BASE = `http://127.0.0.1:${port}/`;
const VPS = {
  iphone: { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  pixel7: { width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true },
  'iphone-small': { width: 375, height: 664, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  d1440: { width: 1440, height: 900, deviceScaleFactor: 1 },
  d1920: { width: 1920, height: 1080, deviceScaleFactor: 1 },
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TEXT = /\.(js|mjs|css|html?|json|svg|atlas|txt)$/i;
const isAudio = u => /\/js\/keno-audio[^/]*\.js$/.test(u) || /\/(audio|sfx|sound)[^/]*\//i.test(u) || /\.(ogg|opus|mp3|m4a|aac|wav|webm)$/i.test(u);
const gzCache = new Map();
async function gzipHost(url, raw, type) {
  const u = new URL(url); if (u.host !== `127.0.0.1:${port}`) return raw;
  let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
  if (!TEXT.test(p) && !/^(Document|Script|Stylesheet)$/.test(type)) return raw;
  if (gzCache.has(p)) return gzCache.get(p);
  try { const buf = await readFile(join(treeDir, p)); const g = gzipSync(buf, { level: 9 }).length + 200; gzCache.set(p, g); return g; } catch { return raw; }
}
function ext(url) { const u = new URL(url); if (u.protocol === 'data:') return 'data'; const m = u.pathname.match(/\.([a-z0-9]+)$/i); return m ? m[1].toLowerCase() : (u.host.includes('fonts.g') ? 'font-css' : 'other'); }
async function measure(vpName) {
  const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', protocolTimeout: 300000,
    userDataDir: await mkdtemp(join(tmpdir(), 'b1pay-')), args: ['--no-sandbox'] });
  const errors = [];
  try {
    const page = await browser.newPage(); const v = VPS[vpName];
    await page.setViewport(v);
    await page.evaluateOnNewDocument(() => { try { localStorage.clear(); } catch { /* none */ }
      window.__trace = []; addEventListener('swoob:presentation-trace', e => window.__trace.push(e.detail)); addEventListener('swoob:ui', e => window.__trace.push({ ui: e.detail.type })); });
    page.on('pageerror', e => errors.push('pageerror ' + String(e).slice(0, 160)));
    page.on('console', m => { if (m.type() === 'error') errors.push('console ' + m.text().slice(0, 160)); });
    const cdp = await page.createCDPSession();
    await cdp.send('Network.enable'); await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
    const reqs = new Map(); let phase = 'first';
    cdp.on('Network.requestWillBeSent', e => { if (!reqs.has(e.requestId)) reqs.set(e.requestId, { url: e.request.url, type: e.type, phase }); });
    cdp.on('Network.responseReceived', e => { const r = reqs.get(e.requestId); if (r) { r.status = e.response.status; r.mime = e.response.mimeType; } });
    cdp.on('Network.loadingFinished', e => { const r = reqs.get(e.requestId); if (r) { r.bytes = e.encodedDataLength; r.donePhase = phase; } });
    cdp.on('Network.loadingFailed', e => { const r = reqs.get(e.requestId); if (r) { r.failed = e.errorText; r.bytes = 0; r.donePhase = phase; } });
    await page.goto(BASE + '?look=n', { waitUntil: 'networkidle0', timeout: 90000 });
    await page.waitForFunction(() => window.__v2 && window.__lkn && document.fonts.status === 'loaded', { timeout: 45000 });
    await sleep(1600);
    const snapFirst = [...reqs.values()].filter(r => r.bytes != null).map(r => ({ ...r }));
    phase = 'round';
    const tap = async sel => { const b = await page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
      if (!b) throw new Error('no ' + sel); if (v.hasTouch) await page.touchscreen.tap(b.x, b.y); else await page.mouse.click(b.x, b.y); await sleep(160); };
    for (const n of [2, 7, 13, 19, 26, 31, 38]) await tap(`#board .cell[data-n="${n}"]`);
    await tap('#v2Fire');
    const t0 = Date.now(); let settled = false;
    while (Date.now() - t0 < 40000) { if (await page.evaluate(() => window.__trace.some(t => t.type === 'round-settled' || t.ui === 'rearm'))) { settled = true; break; } await sleep(200); }
    await sleep(2000);
    const all = [...reqs.values()].filter(r => r.bytes != null);
    for (const r of all) r.gz = await gzipHost(r.url, r.bytes, r.type);
    const sum = (list, pred = () => true) => list.filter(pred).reduce((a, r) => a + r.bytes, 0);
    const sumG = (list, pred = () => true) => list.filter(pred).reduce((a, r) => a + r.gz, 0);
    const firstIds = new Set(snapFirst.map(r => r.url + '|' + r.type));
    const first = all.filter(r => r.phase === 'first' && r.donePhase === 'first');
    const block = list => {
      const byType = {}; for (const r of list) { const k = isAudio(r.url) ? 'audio' : ext(r.url); byType[k] = byType[k] || { n: 0, raw: 0, gz: 0 }; byType[k].n++; byType[k].raw += r.bytes; byType[k].gz += r.gz; }
      return { requests: list.length, raw: sum(list), gzipHost: sumG(list), audioRaw: sum(list, r => isAudio(r.url)), audioGzipHost: sumG(list, r => isAudio(r.url)),
        nonAudioRaw: sum(list, r => !isAudio(r.url)), nonAudioGzipHost: sumG(list, r => !isAudio(r.url)), byType,
        all: [...list].sort((a, b) => b.bytes - a.bytes).map(r => ({ url: r.url.replace(BASE, '/'), raw: r.bytes, gz: r.gz, type: r.type })),
        top: [...list].sort((a, b) => b.bytes - a.bytes).slice(0, 25).map(r => ({ url: r.url.replace(BASE, '/'), raw: r.bytes, gz: r.gz, status: r.status, failed: r.failed })) };
    };
    const non200 = all.filter(r => r.failed || (r.status && r.status >= 400)).map(r => ({ url: r.url.replace(BASE, '/'), status: r.status, failed: r.failed }));
    return { vp: vpName, viewport: v, settled, errors, non200, firstSnapshotCount: firstIds.size, first: block(first), afterRound: block(all) };
  } finally { await browser.close(); }
}
const names = (vpList || 'iphone,pixel7,iphone-small,d1440,d1920').split(',');
const res = { base: BASE, tree: treeDir, at: new Date().toISOString(), viewports: {} };
for (const n of names) { res.viewports[n] = await measure(n); const f = res.viewports[n];
  console.log(`${n}: first ${(f.first.raw / 1e6).toFixed(3)} MB raw / ${(f.first.gzipHost / 1e6).toFixed(3)} gz (non-audio ${(f.first.nonAudioGzipHost / 1e6).toFixed(3)} gz, audio ${(f.first.audioRaw / 1e6).toFixed(3)}) ${f.first.requests} req | round ${(f.afterRound.raw / 1e6).toFixed(3)} raw / ${(f.afterRound.gzipHost / 1e6).toFixed(3)} gz settled=${f.settled} err=${f.errors.length} non200=${f.non200.length}`); }
await writeFile(outFile, JSON.stringify(res, null, 1));
