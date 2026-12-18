/* WHERE THE 29x31 RESIDUE COMES FROM. One tree, one port, N fresh Chrome loads, the same 90-frame
 * live trace replayed frame-exact; for every captured frame it records the frame md5 AND, per ghost,
 * `__s41Drawn(i).disp` - null means the paint took the DIRECT path (the full-res sheet resampled
 * live), an object means it blitted the pre-scaled display record at that cellW. If one frame has
 * more than one md5 across loads and the loads differ in `disp`, the residue is the s41 DISPLAY
 * CACHE picking a different draw path per load - not the light layer, not the instrument.
 * usage: node ghostpath.mjs <treeDir> <loads> <tag> [port]
 */
import { spawn, execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/verify-r7/primary';
const TREE = resolve(process.argv[2]), LOADS = Number(process.argv[3] || 6), TAG = process.argv[4] || 'tree';
const PORT = Number(process.argv[5] || 5283);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const QUERY = process.env.GP_QUERY || '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const md5 = (b) => createHash('md5').update(b).digest('hex');
let srv = null;
async function up() {
  let held = '';
  try { held = execSync('netstat -ano | findstr LISTENING | findstr :' + PORT, { encoding: 'utf8' }).trim(); } catch (e) { held = ''; }
  if (held) throw new Error('port ' + PORT + ' held: ' + held);
  srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: TREE, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) return; } catch (e) { } await sleep(100); }
  throw new Error('server did not come up');
}
const trace = JSON.parse(readFileSync(resolve(G, 'output', 'live-s41', 'trace-live.json'), 'utf8'));
const PICK = [0, 1, 30, 59, 88, 89];
const out = { tree: TREE, xlplay: md5(readFileSync(resolve(TREE, 'js', 'xlplay.js'))), query: QUERY, loads: [] };
try {
  await up();
  for (let L = 0; L < LOADS; L++) {
    const browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
      args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
      defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
    const page = (await browser.pages())[0];
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41' + QUERY, { waitUntil: 'load' });
    await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
    await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
    await sleep(1000);
    await page.evaluate('window.pinDrift(0)');
    await sleep(300);
    await page.evaluate('window.SwoobahXLPlay.__s41DispWarm && window.SwoobahXLPlay.__s41DispWarm()');
    await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return !c||(c.building===0&&c.queued===0);})()', { timeout: 120000 });
    await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); P.__pinClock(8000); })()');
    await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
    await page.evaluate('(function(){ window.__rafReal=window.requestAnimationFrame; window.requestAnimationFrame=function(){return 0;}; })()');
    await sleep(250);
    await page.evaluate('window.SwoobahXLPlay.__s41Drawn && window.SwoobahXLPlay.__s41Drawn(0)');
    const rec = { load: L, frames: {}, errs: 0 };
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
        for (let i = 0; i < 4; i++) { const x = P.__s41Drawn(i); drawn.push(x ? { fig: x.figure, clip: x.clip, frame: x.frame, sq: Math.round(x.sq * 100) / 100, disp: x.disp ? { cellW: x.disp.cellW, cellH: x.disp.cellH } : null } : null); }
        const c = P.__castS41().dispCache;
        return { b64: btoa(s), drawn, census: { built: c.built, builtEver: c.builtEver, building: c.building, queued: c.queued, oneShotQueued: c.oneShotQueued, evictedRecords: c.evictedRecords, cancelledShots: c.cancelledShots, cancelledQueued: c.cancelledQueued, syncBuilds: c.syncBuilds, oneShotSync: c.oneShotSync, oneShotAsync: c.oneShotAsync } };
      }, trace[f], cam);
      rec.frames['cam' + cam + '-f' + f] = { md5: md5(Buffer.from(r.b64, 'base64')), drawn: r.drawn, census: r.census };
    }
    rec.errs = errs.length;
    out.loads.push(rec);
    const F = rec.frames['cam3750-f88'];
    console.log('load ' + L + ' pageerrors ' + errs.length + ' | f88cam3750 md5 ' + F.md5 + ' disp ' + JSON.stringify(F.drawn.map((d) => d && d.disp && d.disp.cellW)) + ' evicted ' + F.census.evictedRecords + ' built ' + F.census.built);
    await browser.close();
  }
} finally { if (srv) { try { srv.kill(); } catch (e) { } } }
const keys = Object.keys(out.loads[0].frames);
console.log('');
console.log('DISTINCT RASTERS PER FRAME over ' + out.loads.length + ' loads (' + TAG + ', xlplay ' + out.xlplay + ', query ' + JSON.stringify(QUERY) + '):');
out.summary = {};
for (const k of keys) {
  const ms = out.loads.map((l) => l.frames[k].md5);
  const uniq = [...new Set(ms)];
  const disp = out.loads.map((l) => JSON.stringify(l.frames[k].drawn.map((d) => d && d.disp && d.disp.cellW)));
  const uniqDisp = [...new Set(disp)];
  out.summary[k] = { distinctMd5: uniq.length, md5s: ms, distinctDisp: uniqDisp.length, disp: disp };
  console.log('  ' + k + ': ' + uniq.length + ' distinct raster(s), ' + uniqDisp.length + ' distinct disp signature(s) ' + JSON.stringify(uniqDisp));
}
writeFileSync(resolve(O, 'ghostpath-' + TAG + '.json'), JSON.stringify(out, null, 1));
