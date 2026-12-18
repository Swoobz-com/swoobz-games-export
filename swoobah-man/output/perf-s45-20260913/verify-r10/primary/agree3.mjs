/* VERIFY-R10 PRIMARY — item 1, THE STRONGER FORM.
 * >=3 fresh loads per cast; in every load each of the 12 ghostpath keys is painted CACHED and
 * DIRECT-forced; extra loads run a THIRD ARM in which ONE label's decode is armed 4000 ms late
 * (the verify-r9 flip, which moved the raster on HEAD as well). Every arm of every load must give
 * the SAME raster md5 for a key. usage: node agree3.mjs <treeDir> <tag> <port>
 */
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/verify-r10/primary';
const ROOT = resolve(process.argv[2] || G), TAG = process.argv[3] || 'new', PORT = Number(process.argv[4] || 5258);
const CASTS = (process.argv[5] || 's41,s38').split(',');
if (PORT < 5200) throw new Error('port >= 5200');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const md5 = (b) => createHash('md5').update(b).digest('hex');
const trace = JSON.parse(readFileSync(resolve(G, 'output', 'live-s41', 'trace-live.json'), 'utf8'));
const PICK = [0, 1, 30, 59, 88, 89], CAMS = [0, 3750];
const NEEDLE_A = '    var arm = function () { d.ready = true; };';
const NEEDLE_B = NEEDLE_A + '\n    (function(){ var L = rec.figure + " " + rec.clip, ms = root.__decodeDelayMs || 0;\n      if (ms && root.__decodeDelayLabel && L.indexOf(root.__decodeDelayLabel) >= 0) { var real = arm; arm = function(){ root.setTimeout(real, ms); }; } })();';
const server = createServer((req, res) => {
  try {
    const path = req.url.split('?')[0];
    const p = join(ROOT, decodeURIComponent(path));
    let b = readFileSync(p);
    if (path === '/js/xlplay.js') {
      let s = b.toString();
      if (!s.includes(NEEDLE_A)) throw new Error('decode-arm needle missing');
      b = Buffer.from(s.replace(NEEDLE_A, NEEDLE_B));
    }
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2', '.css': 'text/css' };
    res.setHeader('Content-Type', types[extname(p)] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-store');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(String(e)); }
});
await new Promise((r, j) => { server.once('error', j); server.listen(PORT, '127.0.0.1', r); });
const out = { tree: ROOT, tag: TAG, xlplay: md5(readFileSync(resolve(ROOT, 'js', 'xlplay.js'))), loads: [], errs: [] };
async function runLoad(cast, delayMs, rep, stallMs) {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = (await browser.pages())[0];
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const rec = { cast, delayMs, rep, stallMs: stallMs || 0, keys: {}, errs: 0, raw: {} };
  try {
    if (delayMs) await page.evaluateOnNewDocument('window.__decodeDelayLabel = "cyan turn"; window.__decodeDelayMs = ' + delayMs + ';');
    await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=' + cast + '&drawn=on', { waitUntil: 'load' });
    await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
    if (cast === 's41') await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
    await sleep(1000);
    await page.evaluate('window.pinDrift(0)'); await sleep(300);
    if (cast === 's41') {
      await page.evaluate('window.SwoobahXLPlay.__s41DispWarm && window.SwoobahXLPlay.__s41DispWarm(true)');
      try {
        await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return !c||(c.building===0&&c.queued===0);})()', { timeout: 45000 });
        rec.quiesced = true;
      } catch (e) {
        rec.quiesced = false;
        rec.censusAtStall = await page.evaluate('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return {building:c.building,queued:c.queued,oneShotQueued:c.oneShotQueued,built:c.built,builtEver:c.builtEver,decodeRejected:c.decodeRejected};})()');
        console.log('  WARM DID NOT QUIESCE in 45 s:', JSON.stringify(rec.censusAtStall));
      }
    }
    if (stallMs) await sleep(stallMs);
    await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); P.__pinClock(8000); })()');
    await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
    await sleep(400);
    await page.evaluate('(function(){ window.__rafReal=window.requestAnimationFrame; window.requestAnimationFrame=function(){return 0;}; })()');
    await sleep(250);
    for (const cam of CAMS) for (const f of PICK) {
      const r = await page.evaluate(async (st, camMs) => {
        const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, cv = document.getElementById('screen');
        const paint = async () => {
          const p = P.__play();
          p.ghosts = JSON.parse(JSON.stringify(st.ghosts)); p.col = st.col; p.row = st.row; p.prog = st.prog;
          p.dir = st.dir; p.want = st.want; p.facing = st.facing; p.walkCells = st.walkCells; p.tik = st.tik;
          P.__pinClock(st.clockMs); B.camClock(camMs);
          const g = cv.getContext('2d');
          if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
          B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
          P.draw(g);
          const bm = await createImageBitmap(cv), sc = document.createElement('canvas');
          sc.width = cv.width; sc.height = cv.height;
          const sg = sc.getContext('2d', { willReadFrequently: true });
          sg.drawImage(bm, 0, 0); bm.close();
          const a = new Uint8Array(sg.getImageData(0, 0, cv.width, cv.height).data.buffer);
          let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
          const drawn = []; for (let i = 0; i < 4; i++) { const x = P.__s41Drawn ? P.__s41Drawn(i) : null;
            drawn.push(x ? [x.figure, x.clip, x.frame, x.disp ? [x.disp.cellW, x.disp.cellH] : null] : null); }
          return { b64: btoa(s), drawn };
        };
        const cached = await paint();
        if (P.__s41DispOff) P.__s41DispOff(true);
        const direct = await paint();
        if (P.__s41DispOff) P.__s41DispOff(false);
        return { cached, direct };
      }, trace[f], cam);
      if (['cam0-f88', 'cam3750-f88'].includes('cam' + cam + '-f' + f)) rec.raw['cam' + cam + '-f' + f] = r.cached.b64;
      rec.keys['cam' + cam + '-f' + f] = {
        cachedMd5: md5(Buffer.from(r.cached.b64, 'base64')), directMd5: md5(Buffer.from(r.direct.b64, 'base64')),
        cachedDrawn: r.cached.drawn, directDrawn: r.direct.drawn };
    }
  } finally { rec.errs = errs.length; await browser.close(); }
  return rec;
}
try {
  for (const cast of CASTS) {
    const plan = cast === 's41' ? [[0, 1, 0], [0, 2, 0], [4000, 1, 0], [0, 'wait45', 45000]] : [[0, 1, 0], [4000, 1, 0]];
    for (const [dly, rep, stall] of plan) {
      const r = await runLoad(cast, dly, rep, stall);
      out.loads.push(r);
      console.log(cast, 'delay', dly, 'rep', rep, 'stall', stall, 'errs', r.errs, 'distinct md5 across arms:',
        Object.keys(r.keys).map((k) => (r.keys[k].cachedMd5 === r.keys[k].directMd5 ? '.' : 'X')).join(''));
    }
  }
} finally { server.close(); }
const verdict = { perKey: {}, mismatches: [] };
for (const cast of CASTS) {
  const loads = out.loads.filter((l) => l.cast === cast);
  for (const key of Object.keys(loads[0].keys)) {
    const set = new Set();
    loads.forEach((l) => { set.add(l.keys[key].cachedMd5); set.add(l.keys[key].directMd5); });
    verdict.perKey[cast + ' ' + key] = { distinct: set.size, arms: loads.length * 2 };
    if (set.size > 1) verdict.mismatches.push(cast + ' ' + key + ': ' + set.size + ' distinct rasters over ' + loads.length * 2 + ' arms');
  }
}
verdict.pass = verdict.mismatches.length === 0;
console.log('AGREEMENT OVER ALL ARMS:', verdict.pass ? 'ONE RASTER PER KEY' : 'MISMATCH');
verdict.mismatches.forEach((m) => console.log('  ', m));
out.verdict = verdict;
const bufDiff = (a, b, W) => { let px = 0, mx = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let i = 0; i < a.length; i += 4) { let d = 0; for (let c = 0; c < 4; c++) { const v = Math.abs(a[i + c] - b[i + c]); if (v > d) d = v; }
    if (d) { px += 1; if (d > mx) mx = d; const p = i / 4, x = p % W, y = (p - x) / W; if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; } }
  return { px, max: mx, bbox: px ? [x0, y0, x1, y1] : null }; };
const s41loads = out.loads.filter((l) => l.cast === 's41');
out.armDiffs = [];
for (const key of ['cam0-f88', 'cam3750-f88']) {
  const base = Buffer.from(s41loads[0].raw[key], 'base64');
  for (let i = 1; i < s41loads.length; i++) {
    const d = bufDiff(base, Buffer.from(s41loads[i].raw[key], 'base64'), 1568);
    out.armDiffs.push({ key, vs: 'delay' + s41loads[i].delayMs + '-rep' + s41loads[i].rep + '-stall' + s41loads[i].stallMs, ...d });
    console.log('ARMDIFF', key, 'base(delay0-rep1) vs', 'delay' + s41loads[i].delayMs + ' rep' + s41loads[i].rep + ' stall' + s41loads[i].stallMs, 'px', d.px, 'max', d.max, JSON.stringify(d.bbox));
  }
}
out.loads.forEach((l) => { l.raw = Object.keys(l.raw || {}); });
writeFileSync(resolve(O, 'agree3-' + TAG + '.json'), JSON.stringify(out, null, 1));
