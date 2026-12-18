/* VERIFY-R9 PRIMARY - coordinator item 13 / brief item 5: THE `d.ready` LATCH IS ARMED BY FAILURE.
 * js/xlplay.js:1938-1939
 *     var arm = function () { d.ready = true; };
 *     if (typeof rec.img.decode === 'function') { rec.img.decode().then(arm, arm); } else { arm(); }
 * `arm` is BOTH the fulfil and the reject handler, so `d.ready` goes true when the decode FAILS as
 * well as when it succeeds. The round-9 docblock (js/xlplay.js:1960-1966) claims the demanded build
 * "builds only a record whose own decode has already resolved ... so it can never be the 60-180 ms
 * decode-inside-drawImage class". This harness makes ONE label's decode() reject and asks whether
 * the record is still built - synchronously, inside the demanding paint.
 * The arming line is identical at HEAD, so HEAD is the control: at HEAD the wrongly-armed record is
 * built by the BUDGETED PREWARM SLICE; on r9 it is built inside the paint that asks for it.
 * usage: node decodereject.mjs <treeDir> <tag> <port>
 */
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/verify-r9/primary';
const ROOT = resolve(process.argv[2] || G), TAG = process.argv[3] || 'tree', PORT = Number(process.argv[4] || 5256);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const md5 = (b) => createHash('md5').update(b).digest('hex');
const trace = JSON.parse(readFileSync(resolve(G, 'output', 'live-s41', 'trace-live.json'), 'utf8'));
const F88 = trace[88];
const PAINTS = 5;
const NEEDLE_A = '    if (typeof rec.img.decode === \'function\') { rec.img.decode().then(arm, arm); } else { arm(); }';
const NEEDLE_B = '    (function(){ var L = rec.figure + " " + rec.clip;\n      if (root.__rejectLabel && L.indexOf(root.__rejectLabel) >= 0) { root.__rejectSeen = (root.__rejectSeen||0) + 1; Promise.reject(new Error("verify-r9 forced decode rejection")).then(arm, arm); return; }\n      if (typeof rec.img.decode === \'function\') { rec.img.decode().then(arm, arm); } else { arm(); } })();';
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
const PINRAF = "(function(){ window.SwoobahXLPlay.__pinClock(8000); window.__rafReal=window.requestAnimationFrame; window.requestAnimationFrame=function(){return 0;}; })()";
const out = { tree: ROOT, tag: TAG, xlplay: md5(readFileSync(resolve(ROOT, 'js', 'xlplay.js'))), paints: [] };
const browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
  args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
  defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
const errs = [];
try {
  const page = (await browser.pages())[0];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluateOnNewDocument('window.__rejectLabel = "cyan turn";');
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
      return { drawn, rejectSeen: window.__rejectSeen || 0, built: c.built, oneShotQueued: c.oneShotQueued,
        demandSync: c.demandSync === undefined ? null : c.demandSync, demandFailed: c.demandFailed === undefined ? null : c.demandFailed,
        demandMsMax: c.demandMsMax === undefined ? null : c.demandMsMax, shotBuildMsMax: c.shotBuildMsMax, syncBuilds: c.syncBuilds };
    }, F88);
    out.paints.push(r);
    console.log('  paint ' + i + ' rejectSeen=' + r.rejectSeen + ' cyan=' + JSON.stringify(r.drawn[0]) + ' built=' + r.built + ' queued=' + r.oneShotQueued + ' dSync=' + r.demandSync + ' dFail=' + r.demandFailed + ' dMsMax=' + r.demandMsMax + ' shotMsMax=' + r.shotBuildMsMax);
    await sleep(60);
  }
} finally { out.errs = errs.length; await browser.close(); server.close(); }
const last = out.paints[out.paints.length - 1];
out.verdict = { rejectionsArmed: last.rejectSeen, cyanDisp: JSON.stringify(last.drawn[0]),
  builtDespiteRejectedDecode: !!(last.drawn[0] && last.drawn[0][2]), demandSync: last.demandSync,
  demandMsMax: last.demandMsMax, pageerrors: out.errs };
console.log('VERDICT ' + TAG + ': decode rejections armed=' + out.verdict.rejectionsArmed +
  ' | record BUILT anyway=' + out.verdict.builtDespiteRejectedDecode + ' | demandSync=' + out.verdict.demandSync +
  ' | demandMsMax=' + out.verdict.demandMsMax + ' | pageerrors=' + out.verdict.pageerrors);
writeFileSync(resolve(O, 'decodereject-' + TAG + '.json'), JSON.stringify(out, null, 1));
