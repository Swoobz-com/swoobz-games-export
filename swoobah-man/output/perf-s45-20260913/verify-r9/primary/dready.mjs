/* VERIFY-R9 PRIMARY - brief item 5 + coordinator item 11: IS `d.ready` LOAD-TIMING DEPENDENT ON A
 * CAPTURED FRAME? r9 takes the WALL CLOCK out of the image-or-null answer (verify-r8 MAJOR 1) and
 * replaces it with the decode-readiness latch armed in s41DispQueueShot (js/xlplay.js:1938-1939).
 * The source comment concedes "a harness can hold it still" - so hold it still.
 * ONE read-only rewrite of the js/xlplay.js RESPONSE delays the arming of ONE label's `d.ready`.
 * Everything else is held equal: same pinned play clock, same camera clock, same trace state, the
 * SAME NUMBER OF PAINTS (so the paint ordinal is identical) and rAF off. The only variable is how
 * long the decode takes. The same needle exists at HEAD (js/xlplay.js:1792-1793 there), so HEAD is
 * run as the control: if HEAD flips too, the dependence is pre-existing, not this patch's.
 * usage: node dready.mjs <treeDir> <tag> <port>
 */
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/verify-r9/primary';
const ROOT = resolve(process.argv[2] || G), TAG = process.argv[3] || 'tree', PORT = Number(process.argv[4] || 5252);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const md5 = (b) => createHash('md5').update(b).digest('hex');
const trace = JSON.parse(readFileSync(resolve(G, 'output', 'live-s41', 'trace-live.json'), 'utf8'));
const F88 = trace[88];
const PAINTS = 6;
const NEEDLE_A = '    var arm = function () { d.ready = true; };';
const NEEDLE_B = '    var arm = function () { d.ready = true; };\n    (function(){ var L = rec.figure + " " + rec.clip, ms = root.__decodeDelayMs || 0;\n      if (ms && root.__decodeDelayLabel && L.indexOf(root.__decodeDelayLabel) >= 0) { var real = arm; arm = function(){ root.setTimeout(real, ms); }; } })();';
const server = createServer((req, res) => {
  try {
    const path = req.url.split('?')[0];
    const p = join(ROOT, decodeURIComponent(path));
    let b = readFileSync(p);
    if (path === '/js/xlplay.js') {
      let s = b.toString();
      if (!s.includes(NEEDLE_A)) throw new Error('decode-arm needle missing');
      s = s.replace(NEEDLE_A, NEEDLE_B);
      b = Buffer.from(s);
    }
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };
    res.setHeader('Content-Type', types[extname(p)] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-store');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(String(e)); }
});
await new Promise((r, j) => { server.once('error', j); server.listen(PORT, '127.0.0.1', r); });
const out = { tree: ROOT, tag: TAG, xlplay: md5(readFileSync(resolve(ROOT, 'js', 'xlplay.js'))), paints: PAINTS, arms: {} };
const PINRAF = "(function(){ window.SwoobahXLPlay.__pinClock(8000); window.__rafReal=window.requestAnimationFrame; window.requestAnimationFrame=function(){return 0;}; })()";
async function runArm(delayMs) {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = (await browser.pages())[0];
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const rec = { delayMs, paints: [], errs: 0 };
  try {
    await page.evaluateOnNewDocument('window.__decodeDelayLabel = "cyan turn"; window.__decodeDelayMs = ' + delayMs + ';');
    await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41', { waitUntil: 'load' });
    await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
    await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
    await sleep(1000);
    await page.evaluate('window.pinDrift(0)');
    await sleep(300);
    await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); })()');
    await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
    await page.evaluate(PINRAF);
    await sleep(200);
    for (let i = 0; i < PAINTS; i++) {
      const r = await page.evaluate(async (st) => {
        const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play();
        p.ghosts = JSON.parse(JSON.stringify(st.ghosts)); p.col = st.col; p.row = st.row; p.prog = st.prog;
        p.dir = st.dir; p.want = st.want; p.facing = st.facing; p.walkCells = st.walkCells; p.tik = st.tik;
        P.__pinClock(st.clockMs); B.camClock(0);
        const cv = document.getElementById('screen'), g = cv.getContext('2d');
        P.__s41Drawn(0);
        if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
        B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
        P.draw(g);
        const c = P.__castS41().dispCache;
        const drawn = [];
        for (let k = 0; k < 4; k++) { const x = P.__s41Drawn(k); drawn.push(x ? [x.figure, x.clip, x.disp ? [x.disp.cellW, x.disp.cellH, x.disp.rim] : null] : null); }
        const bm = await createImageBitmap(cv), sc = document.createElement('canvas'); sc.width = cv.width; sc.height = cv.height;
        const sg = sc.getContext('2d', { willReadFrequently: true }); sg.drawImage(bm, 0, 0); bm.close();
        const d = sg.getImageData(0, 0, cv.width, cv.height), a = new Uint8Array(d.data.buffer); let s = '';
        for (let n = 0; n < a.length; n += 0x8000) s += String.fromCharCode.apply(null, a.subarray(n, n + 0x8000));
        return { drawn, b64: btoa(s), built: c.built, paintSeq: c.paintSeq, oneShotQueued: c.oneShotQueued,
          demandSync: c.demandSync === undefined ? null : c.demandSync, syncBuilds: c.syncBuilds };
      }, F88);
      const buf = Buffer.from(r.b64, 'base64'); r.md5 = md5(buf); delete r.b64;
      rec.paints.push(r);
      await sleep(60);
    }
  } finally { rec.errs = errs.length; await browser.close(); }
  return rec;
}
try {
  for (const dly of [0, 4000]) {
    const r = await runArm(dly);
    out.arms['delay' + dly] = r;
    console.log('--- ' + TAG + ' decodeDelay ' + dly + ' ms --- pageerrors ' + r.errs);
    r.paints.forEach((p, i) => console.log('  paint ' + i + ' seq=' + p.paintSeq + ' cyan=' + JSON.stringify(p.drawn[0]) + ' built=' + p.built + ' queued=' + p.oneShotQueued + ' dSync=' + p.demandSync + ' md5=' + p.md5.slice(0, 10)));
  }
} finally { server.close(); }
const a0 = out.arms.delay0.paints[PAINTS - 1], a1 = out.arms.delay4000.paints[PAINTS - 1];
out.verdict = { md5Delay0: a0.md5, md5Delay4000: a1.md5, identical: a0.md5 === a1.md5,
  dispDelay0: JSON.stringify(a0.drawn), dispDelay4000: JSON.stringify(a1.drawn) };
console.log('LAST PAINT, same ordinal + same pinned clock: identical=' + out.verdict.identical);
console.log('  delay0    disp ' + out.verdict.dispDelay0);
console.log('  delay4000 disp ' + out.verdict.dispDelay4000);
writeFileSync(resolve(O, 'dready-' + TAG + '.json'), JSON.stringify(out, null, 1));
