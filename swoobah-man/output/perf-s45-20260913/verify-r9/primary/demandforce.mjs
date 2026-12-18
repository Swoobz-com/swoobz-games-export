/* VERIFY-R9 PRIMARY - brief item 4 + coordinator items 12/14: EXECUTE THE PATHS THE BUILDER ONLY READ.
 * BUILD-LOG-R9 residual 4: `demandFailed` has never been non-zero, so the THROW path and the
 * UNPROVED-INK path of s41DispBuildDemanded (js/xlplay.js:1984-1996) are untested by execution.
 * Serves the tree with THREE read-only rewrites of the js/xlplay.js RESPONSE (bytes on disk untouched):
 *   s41DispProved   -> false while __forceUnprovedDemand && s41DispInDemandBuild   (unproved ink)
 *   s41DispDrawCopy -> throw while __forceThrowDemand && s41DispInDemandBuild       (the catch)
 *   the census      -> shotQueueProbe (per queued record key/attempt/ready/img) + blit/demand probes
 * The drain is stalled exactly as verify-r8/primary/budgetstall.mjs stalls it (a GROWING
 * performance.now offset), so the DEMAND path is the only builder and every build is attributable.
 * usage: node demandforce.mjs <treeDir> <tag> <port>
 */
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/verify-r9/primary';
const ROOT = resolve(process.argv[2] || G), TAG = process.argv[3] || 'tree', PORT = Number(process.argv[4] || 5250);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const md5 = (b) => createHash('md5').update(b).digest('hex');
const trace = JSON.parse(readFileSync(resolve(G, 'output', 'live-s41', 'trace-live.json'), 'utf8'));
const F88 = trace[88];
const RW1A = '  function s41DispProved(c) {';
const RW1B = '  function s41DispProved(c) {\n    if (root.__forceUnprovedDemand && s41DispInDemandBuild) return false;';
const RW2A = '  function s41DispDrawCopy(rec, d) {';
const RW2B = '  function s41DispDrawCopy(rec, d) {\n    if (root.__forceThrowDemand && s41DispInDemandBuild) throw new Error("verify-r9 forced demand-build throw");';
const RW3A = 'paintDepth: s41DispPaintDepth, draining:';
const RW3B = 'shotQueueProbe: (function(){var o=[],i;for(i=1;i<s41DispShotQueue.length;i+=2){var dd=s41DispShotQueue[i];o.push({key:dd.key,attempt:dd.attempt,ready:!!dd.ready,img:!!dd.img,evicted:!!dd.evicted});}return o;})(), inBlitProbe: s41DispInBlit, inDemandProbe: s41DispInDemandBuild, paintDepth: s41DispPaintDepth, draining:';
const server = createServer((req, res) => {
  try {
    const path = req.url.split('?')[0];
    const p = join(ROOT, decodeURIComponent(path));
    let b = readFileSync(p);
    if (path === '/js/xlplay.js') {
      let s = b.toString(), hit = 0;
      if (s.includes(RW1A)) { s = s.replace(RW1A, RW1B); hit++; }
      if (s.includes(RW2A)) { s = s.replace(RW2A, RW2B); hit++; }
      if (s.includes(RW3A)) { s = s.replace(RW3A, RW3B); hit++; }
      if (hit !== 3) throw new Error('needle miss: only ' + hit + '/3 rewrites applied');
      b = Buffer.from(s);
    }
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };
    res.setHeader('Content-Type', types[extname(p)] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-store');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(String(e)); }
});
await new Promise((r, j) => { server.once('error', j); server.listen(PORT, '127.0.0.1', r); });
const JUMP = '(function(){ var p = window.performance, real = p.now.bind(p), n = 0; p.now = function(){ n += 1000; return real() + n; }; return true; })()';
const REPAINT = "(function(){ var B=window.SwoobahBoardXL,P=window.SwoobahXLPlay,cv=document.getElementById('screen'),g=cv.getContext('2d'); B.draw(g,cv.width,cv.height,{grid:false,gridLava:true,marks:true,t:0,eaten:P.eatenMask()}); P.draw(g); })()";
const CENSUS = '(function(){var c=window.SwoobahXLPlay.__castS41().dispCache; return c.paintDepth;})()';
const out = { tree: ROOT, tag: TAG, xlplay: md5(readFileSync(resolve(ROOT, 'js', 'xlplay.js'))), arms: {} };
async function arm(mode, paints) {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = (await browser.pages())[0];
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const con = []; page.on('console', (m) => { if (m.type() === 'error') con.push(m.text().slice(0, 160)); });
  const rec = { mode, paints: [], errs: [], consoleErrs: [], depthSeries: [] };
  try {
    await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41', { waitUntil: 'load' });
    await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
    await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
    await sleep(1000);
    await page.evaluate('window.pinDrift(0)');
    await sleep(300);
    await page.evaluate(JUMP);
    await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); })()');
    await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
    await sleep(400);
    await page.evaluate("(function(){ window.SwoobahXLPlay.__pinClock(8000); window.__rafReal=window.requestAnimationFrame; window.requestAnimationFrame=function(){return 0;}; })()");
    await sleep(250);
    if (mode === 'unproved') await page.evaluate('window.__forceUnprovedDemand = true');
    if (mode === 'throw') await page.evaluate('window.__forceThrowDemand = true');
    for (let i = 0; i < paints; i++) {
      if (i === 5) await page.evaluate('(function(){ window.__forceUnprovedDemand = false; window.__forceThrowDemand = false; })()');
      const r = await page.evaluate(async (st) => {
        const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play();
        p.ghosts = JSON.parse(JSON.stringify(st.ghosts)); p.col = st.col; p.row = st.row; p.prog = st.prog;
        p.dir = st.dir; p.want = st.want; p.facing = st.facing; p.walkCells = st.walkCells; p.tik = st.tik;
        P.__pinClock(st.clockMs); B.camClock(0);
        const cv = document.getElementById('screen'), g = cv.getContext('2d');
        P.__s41Drawn(0);
        const t0 = performance.now();
        if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
        B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
        P.draw(g);
        const paintMs = performance.now() - t0;
        const c = P.__castS41().dispCache;
        const drawn = [];
        for (let k = 0; k < 4; k++) { const x = P.__s41Drawn(k); drawn.push(x ? [x.figure, x.clip, x.disp ? [x.disp.cellW, x.disp.cellH, x.disp.rim] : null] : null); }
        const bm = await createImageBitmap(cv), sc = document.createElement('canvas'); sc.width = cv.width; sc.height = cv.height;
        const sg = sc.getContext('2d', { willReadFrequently: true }); sg.drawImage(bm, 0, 0); bm.close();
        const d = sg.getImageData(0, 0, cv.width, cv.height), a = new Uint8Array(d.data.buffer); let s = '';
        for (let n = 0; n < a.length; n += 0x8000) s += String.fromCharCode.apply(null, a.subarray(n, n + 0x8000));
        const q = (c.shotQueueProbe || []).filter((e) => e.key === '38x35');
        return { drawn, b64: btoa(s), paintMs: Math.round(paintMs * 100) / 100,
          demandSync: c.demandSync, demandFailed: c.demandFailed, demandMsMax: c.demandMsMax,
          syncBuilds: c.syncBuilds, built: c.built, oneShotQueued: c.oneShotQueued,
          paintDepth: c.paintDepth, inBlit: c.inBlitProbe, inDemand: c.inDemandProbe, q38x35: q };
      }, F88);
      const buf = Buffer.from(r.b64, 'base64'); r.md5 = md5(buf); delete r.b64;
      rec.paints.push(r);
    }
    for (let k = 0; k < 3; k++) {
      rec.depthSeries.push(await page.evaluate(CENSUS));
      if (k < 2) await page.evaluate(REPAINT);
    }
  } finally { rec.errs = errs; rec.consoleErrs = con.slice(0, 8); await browser.close(); }
  return rec;
}
try {
  for (const m of ['control', 'unproved', 'throw']) {
    const r = await arm(m, 9); out.arms[m] = r;
    console.log('--- ' + TAG + ' / ' + m + ' --- pageerrors ' + r.errs.length + ' depthSeries ' + JSON.stringify(r.depthSeries));
    r.paints.forEach((p, i) => console.log('  paint ' + i + ' cyan=' + JSON.stringify(p.drawn[0]) + ' dSync=' + p.demandSync + ' dFail=' + p.demandFailed + ' dMsMax=' + p.demandMsMax + ' sync=' + p.syncBuilds + ' built=' + p.built + ' queued=' + p.oneShotQueued + ' depth=' + p.paintDepth + ' paintMs=' + p.paintMs + ' md5=' + p.md5.slice(0, 8) + ' q=' + JSON.stringify(p.q38x35)));
    if (r.consoleErrs.length) console.log('  console errors (' + r.consoleErrs.length + '): ' + JSON.stringify(r.consoleErrs.slice(0, 2)));
    if (r.errs.length) console.log('  PAGE ERRORS: ' + JSON.stringify(r.errs.slice(0, 3)));
  }
} finally { server.close(); }
writeFileSync(resolve(O, 'demandforce-' + TAG + '.json'), JSON.stringify(out, null, 1));
