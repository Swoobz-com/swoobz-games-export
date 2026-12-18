/* VERIFY-R8 addendum 13: CAN THE ONE-SHOT BUILD BUDGET (js/xlplay.js:1935-1967, performance.now,
 * unchanged since r6) STILL MAKE THE DRAWN RASTER A FUNCTION OF WALL TIME?
 * Budget by name, selection by effect: if a paint's wall deadline expires before a queued one-shot
 * is built, the record stays img:null, s41Display returns null (:1887) and the blit takes the
 * DIRECT path (:2238) - the same 657-px shape class round 7 blocked on.
 * Three arms on ONE tree, ONE port, all state-pinned and captured identically:
 *   warm      - __s41DispWarm() + wait for building/queued 0 (what ghostpath does: masks the budget)
 *   lazy      - NO warm: the one-shots are built by the budgeted slice over real rAF paints
 *   lazystall - the same, with performance.now() jumped +10000 ms at round start so EVERY drain
 *               returns at its deadline check (:1937) and builds nothing. The worst case.
 * usage: node budgetstall.mjs <treeDir> <tag> <port>
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/optimization/proof-r10';   /* R9: verifier harness copied verbatim, output repointed (BRIEF-R9 rules) */
const TREE = resolve(process.argv[2]), TAG = process.argv[3] || 'tree', PORT = Number(process.argv[4] || 5304);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const md5 = (b) => createHash('md5').update(b).digest('hex');
const trace = JSON.parse(readFileSync(resolve(G, 'output', 'live-s41', 'trace-live.json'), 'utf8'));
const PICK = [0, 1, 30, 59, 88, 89];
let srv = null;
async function up() {
  let held = '';
  try { held = execSync('netstat -ano | findstr LISTENING | findstr :' + PORT, { encoding: 'utf8' }).trim(); } catch (e) { held = ''; }
  if (held) throw new Error('port ' + PORT + ' held: ' + held);
  srv = spawn(process.execPath, [TREE + '/serve.mjs', String(PORT)], { cwd: TREE, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) return; } catch (e) { } await sleep(100); }
  throw new Error('server did not come up');
}
/* A GROWING offset, not a constant one: a constant shifts t0 and the deadline together (:1936) and
 * stalls nothing. +1000 ms per call means the deadline check at :1942 is past the budget on the
 * SECOND iteration of every drain, so a paint can build at most the one allowance at :1950. */
const JUMP = `(function(){ var p = window.performance, real = p.now.bind(p), n = 0;
  p.now = function(){ n += 1000; return real() + n; }; return true; })()`;
const PLAYMS = Number(process.env.PLAYMS || 2500);
const out = { playMs: Number(process.env.PLAYMS || 2500), tree: TREE, tag: TAG, xlplay: md5(readFileSync(resolve(TREE, 'js', 'xlplay.js'))), arms: {} };
async function arm(mode) {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = (await browser.pages())[0];
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const rec = { mode, frames: {}, errs: 0 };
  try {
    await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41', { waitUntil: 'load' });
    await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
    await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
    await sleep(1000);
    await page.evaluate('window.pinDrift(0)');
    await sleep(300);
    if (mode === 'warm') {
      await page.evaluate('window.SwoobahXLPlay.__s41DispWarm && window.SwoobahXLPlay.__s41DispWarm()');
      await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return !c||(c.building===0&&c.queued===0);})()', { timeout: 120000 });
    }
    if (mode === 'lazystall') await page.evaluate(JUMP);
    await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); })()');
    await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
    await sleep(PLAYMS);                                 // real rAF paints: the budgeted slice's window
    rec.censusAfterPlay = await page.evaluate('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache; return {built:c.built,builtEver:c.builtEver,building:c.building,queued:c.queued,oneShotQueued:c.oneShotQueued,syncBuilds:c.syncBuilds,oneShotSync:c.oneShotSync,oneShotAsync:c.oneShotAsync,evicted:c.evictedRecords,paintSeq:c.paintSeq===undefined?null:c.paintSeq,shotBuildMsMax:c.shotBuildMsMax===undefined?null:c.shotBuildMsMax};})()');
    await page.evaluate('(function(){ window.SwoobahXLPlay.__pinClock(8000); window.__rafReal=window.requestAnimationFrame; window.requestAnimationFrame=function(){return 0;}; })()');
    await sleep(250);
    await page.evaluate('window.SwoobahXLPlay.__s41Drawn && window.SwoobahXLPlay.__s41Drawn(0)');
    for (const cam of [0, 3750]) for (const f of PICK) {
      const r = await page.evaluate(async (st, camMs) => {
        const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play();
        p.ghosts = JSON.parse(JSON.stringify(st.ghosts)); p.col = st.col; p.row = st.row; p.prog = st.prog;
        p.dir = st.dir; p.want = st.want; p.facing = st.facing; p.walkCells = st.walkCells; p.tik = st.tik;
        P.__pinClock(st.clockMs); B.camClock(camMs);
        const cv = document.getElementById('screen'), g = cv.getContext('2d');
        if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
        B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
        P.draw(g);
        const bm = await createImageBitmap(cv), sc = document.createElement('canvas'); sc.width = cv.width; sc.height = cv.height;
        const sg = sc.getContext('2d', { willReadFrequently: true }); sg.drawImage(bm, 0, 0); bm.close();
        const d = sg.getImageData(0, 0, cv.width, cv.height), a = new Uint8Array(d.data.buffer); let s = '';
        for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
        const drawn = [];
        for (let i = 0; i < 4; i++) { const x = P.__s41Drawn(i); drawn.push(x ? [x.figure, x.clip, x.disp ? [x.disp.cellW, x.disp.cellH, x.disp.rim] : null] : null); }
        return { b64: btoa(s), drawn };
      }, trace[f], cam);
      rec.frames['cam' + cam + '-f' + f] = { md5: md5(Buffer.from(r.b64, 'base64')), drawn: r.drawn };
    }
  } finally { rec.errs = errs.length; await browser.close(); }
  return rec;
}
try {
  await up();
  for (const m of ['warm', 'lazy', 'lazystall']) {
    const r = await arm(m); out.arms[m] = r;
    const nullDisp = Object.values(r.frames).reduce((a, f) => a + f.drawn.filter((d) => d && d[2] === null).length, 0);
    console.log('[' + TAG + '] ' + m + ' errs ' + r.errs + ' | census ' + JSON.stringify(r.censusAfterPlay) + ' | DIRECT-path ghost draws over the 12 keys: ' + nullDisp + '/24');
  }
} finally { if (srv) { try { srv.kill(); } catch (e) { } } }
const keys = Object.keys(out.arms.warm.frames);
let dW = 0, dS = 0;
for (const k of keys) {
  if (out.arms.lazy.frames[k].md5 !== out.arms.warm.frames[k].md5) dW += 1;
  if (out.arms.lazystall.frames[k].md5 !== out.arms.lazy.frames[k].md5) dS += 1;
}
out.summary = { keysDifferingLazyVsWarm: dW, keysDifferingStallVsLazy: dS,
  dispWarm: keys.map((k) => JSON.stringify(out.arms.warm.frames[k].drawn)),
  dispStall: keys.map((k) => JSON.stringify(out.arms.lazystall.frames[k].drawn)) };
out.summary.dispIdenticalWarmVsStall = JSON.stringify(out.summary.dispWarm) === JSON.stringify(out.summary.dispStall);
console.log('keys differing lazy-vs-warm ' + dW + '/12 | stall-vs-lazy ' + dS + '/12 | disp signature identical warm-vs-stall: ' + out.summary.dispIdenticalWarmVsStall);
writeFileSync(resolve(O, 'budgetstall-' + TAG + '.json'), JSON.stringify(out, null, 1));
