/* S45 ROUND 9 — WHAT DID THE DEMANDED-BUILD FIX CHANGE ON SCREEN?
 * budgetstall9.mjs proved cam0-f88 and cam3750-f88 move from the DIRECT blit to the CACHED one.
 * A changed md5 is not a measurement, so this dumps the raw RGBA of all 12 keys in the WARM arm
 * (the arm every pixel instrument in this project uses) and writes them to disk; diff-rasterab.mjs
 * then diffs the two trees pixel by pixel. One key per file, no diffing inside the page.
 * Same capture as verify-r8/primary/budgetstall.mjs: pinned trace state, pinned clock, rAF off.
 * usage: node rasterab.mjs <treeDir> <tag> <port>
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/optimization/proof-r9';
const TREE = resolve(process.argv[2]), TAG = process.argv[3] || 'tree', PORT = Number(process.argv[4] || 5213);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const md5 = (b) => createHash('md5').update(b).digest('hex');
const trace = JSON.parse(readFileSync(resolve(G, 'output', 'live-s41', 'trace-live.json'), 'utf8'));
const PICK = [0, 1, 30, 59, 88, 89];
const OUTD = resolve(O, 'raster-' + TAG);
mkdirSync(OUTD, { recursive: true });
const PLAYMS = Number(process.env.PLAYMS || 250);
let srv = null;
async function up() {
  let held = '';
  try { held = execSync('netstat -ano | findstr LISTENING | findstr :' + PORT, { encoding: 'utf8' }).trim(); } catch (e) { held = ''; }
  if (held) throw new Error('port ' + PORT + ' held: ' + held);
  srv = spawn(process.execPath, [TREE + '/serve.mjs', String(PORT)], { cwd: TREE, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) return; } catch (e) { } await sleep(100); }
  throw new Error('server did not come up');
}
const out = { playMs: PLAYMS, tree: TREE, tag: TAG, xlplay: md5(readFileSync(resolve(TREE, 'js', 'xlplay.js'))), frames: {}, census: null, errs: 0 };
const browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
  args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
  defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
try {
  await up();
  const page = (await browser.pages())[0];
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
  await sleep(1000);
  await page.evaluate('window.pinDrift(0)');
  await sleep(300);
  await page.evaluate('window.SwoobahXLPlay.__s41DispWarm && window.SwoobahXLPlay.__s41DispWarm()');
  await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return !c||(c.building===0&&c.queued===0);})()', { timeout: 120000 });
  await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); })()');
  await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
  await sleep(PLAYMS);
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
      return { b64: btoa(s), drawn, w: cv.width, h: cv.height };
    }, trace[f], cam);
    const key = 'cam' + cam + '-f' + f, buf = Buffer.from(r.b64, 'base64');
    writeFileSync(resolve(OUTD, key + '.bin'), buf);
    out.frames[key] = { md5: md5(buf), drawn: r.drawn, w: r.w, h: r.h };
  }
  out.census = await page.evaluate('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache; return {built:c.built,builtEver:c.builtEver,building:c.building,queued:c.queued,oneShotQueued:c.oneShotQueued,syncBuilds:c.syncBuilds,demandSync:c.demandSync===undefined?null:c.demandSync,demandFailed:c.demandFailed===undefined?null:c.demandFailed,demandMsMax:c.demandMsMax===undefined?null:c.demandMsMax,oneShotSync:c.oneShotSync,oneShotAsync:c.oneShotAsync,evicted:c.evictedRecords,paintSeq:c.paintSeq,totalMb:c.totalMb,shotBuildMsMax:c.shotBuildMsMax};})()');
  out.errs = errs.length;
} finally { await browser.close(); if (srv) { try { srv.kill(); } catch (e) { } } }
console.log('[' + TAG + '] errs ' + out.errs + ' | census ' + JSON.stringify(out.census));
writeFileSync(resolve(O, 'raster-' + TAG + '.json'), JSON.stringify(out, null, 1));
