/* PROOF-R12 - MAJOR 2, the RIM half (verify-r11 finding 4): a rejected RIM decode must not be
 * terminal, and after S41_DISP_DECODE_TRIES rejections it must go quiet at NO growth.
 *
 * Round 11: `s41DispWantRimDecode` set `rec.dispRimAsked = true` before the ask and never cleared
 * it, so ONE rejection put that sheet on `s41DispRimScratch` for the life of the page - one kernel
 * resample per sprite per frame, which is the cost the round-11 rim record existed to remove.
 * Round 12 clears the ask on rejection so the next record that wants a rim asks again, bounded at
 * S41_DISP_DECODE_TRIES per SHEET, then marks the sheet `dispRimDead` for good.
 *
 * ARM A (inject):   rim Images reject decode() for the chosen figure. Expect rimDecodeRejected to
 *                   climb to exactly TRIES per rim-bearing sheet and then STOP, rimDecodeDead to
 *                   equal the number of those sheets, and rimScratchBlits/paint to be the cost.
 * ARM B (control):  no injection. Expect rimDecodeRejected 0, rimDecodeDead 0, rim records present.
 * Neither arm may move a pixel: the rim is drawn through the same kernel either way, so the run
 * also captures the board and compares the two arms' own md5 against a third, clean load.
 *
 *   node rimreject12.mjs <port> [substr] [secs] [inject|control]
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import puppeteer from 'puppeteer-core';

const G = 'C:/Users/Erstr/AppData/Local/Temp/vr12r11';
const O = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/perf-s45-20260913/verify-r12/primary';
const PORT = Number(process.argv[2] || 5245), SUB = process.argv[3] || 'cyan', SECS = Number(process.argv[4] || 45);
const TAG = process.argv[5] || 'inject';
const INJECT = TAG !== 'control';
if (PORT < 5200) throw new Error('port >= 5200 (dev-server hygiene)');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const md5 = (b) => createHash('md5').update(b).digest('hex');
function listening(p) { try { return execSync('netstat -ano | findstr LISTENING | findstr :' + p, { encoding: 'utf8' }).trim().split(/\r?\n/).filter(Boolean); } catch (e) { return []; } }
if (listening(PORT).length) throw new Error('port held ' + PORT);
const srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: G, stdio: 'ignore' });
let browser = null;
const out = { tag: TAG, port: PORT, substr: SUB, secs: SECS, inject: INJECT, samples: [], errs: [] };

/* The RIM Image is the sheet's S43 bake, which is produced in-page by s41RimSprite and handed back
 * through exportSprite - so its src is a data: URL, not a file path. It is reachable only through
 * the sheet table, so the injection patches THOSE Images' decode by identity, once the cast is in. */
const ARM = `(function (sub) {
  var C = window.SwoobahCastS41, sh = C.__sheets(), n = 0;
  for (var fig in sh) { if (fig.indexOf(sub) < 0) continue;
    for (var clip in sh[fig]) for (var skin in sh[fig][clip]) {
      var rec = sh[fig][clip][skin];
      if (!rec || !rec.rim || rec.__rimPatched) continue;
      rec.__rimPatched = true;
      rec.rim.decode = function () { window.__inj.rejected += 1; return Promise.reject(new DOMException('injected', 'EncodingError')); };
      n += 1;
    } }
  return n;
})`;

const SHOT = `(async function(){
  var cv = document.getElementById('screen');
  var bm = await createImageBitmap(cv), sc = document.createElement('canvas');
  sc.width = cv.width; sc.height = cv.height;
  var sg = sc.getContext('2d', { willReadFrequently: true });
  sg.drawImage(bm, 0, 0); bm.close();
  var a = new Uint8Array(sg.getImageData(0, 0, cv.width, cv.height).data.buffer);
  var s = ''; for (var i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
  return btoa(s);
})()`;
const PAINT = `(function(){ var P=window.SwoobahXLPlay,B=window.SwoobahBoardXL,cv=document.getElementById('screen'),g=cv.getContext('2d');
  P.__pinClock(8000); B.camClock(0);
  if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
  B.draw(g, cv.width, cv.height, {grid:false,gridLava:true,marks:true,t:0,eaten:P.eatenMask()}); P.draw(g); })()`;

try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) break; } catch (e) { /* not yet */ } await sleep(100); }
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = (await browser.pages())[0];
  page.on('pageerror', (e) => out.errs.push(e.message));
  await page.evaluateOnNewDocument('window.__inj = { rejected: 0 };');
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41&drawn=on', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
  out.patchedSheets = INJECT ? await page.evaluate('(' + ARM + ')(' + JSON.stringify(SUB) + ')') : 0;
  await page.evaluate('window.SwoobahXLPlay.startRound()');
  const read = () => page.evaluate(`(function(){ var c = window.SwoobahXLPlay.__castS41().dispCache;
    return { t: Math.round(performance.now()), building: c.building, rimRecords: c.rimRecords,
      rimDeferred: c.rimDeferred, rimDecodeRejected: c.rimDecodeRejected, rimDecodeDead: c.rimDecodeDead,
      rimUnproved: c.rimUnproved, rimScratchBlits: c.rimScratchBlits, rimCellFills: c.rimCellFills,
      scratchBlits: c.scratchBlits, builtEver: c.builtEver, rebuilt: c.rebuilt, paintSeq: c.paintSeq,
      totalMb: c.totalMb, injected: (window.__inj||{}).rejected||0 };})()`);
  const n = Math.max(2, Math.ceil(SECS / 5));
  for (let i = 0; i < n; i++) { out.samples.push(await read()); await sleep(5000); }
  /* quiesce: rAF off, let everything land, read twice */
  await page.evaluate('(function(){ window.__rafReal = window.requestAnimationFrame; window.requestAnimationFrame = function(){ return 0; }; })()');
  await sleep(4000); out.quiesce = await read();
  await sleep(4000); out.quiesce2 = await read();
  /* the pixels: one pinned paint on this arm */
  await page.evaluate('if (window.pinDrift) window.pinDrift(0);');
  await page.evaluate(PAINT);
  out.shotMd5 = md5(Buffer.from(await page.evaluate(SHOT), 'base64'));
  out.sheets = await page.evaluate(`(function(){
    var sh = window.SwoobahCastS41.__sheets(), out = [];
    for (var fig in sh) for (var clip in sh[fig]) for (var skin in sh[fig][clip]) {
      var rec = sh[fig][clip][skin];
      if (!rec || !rec.rim) continue;
      var recs = (rec.disp || []).map(function (d) { return { key: d.key, hasRim: !!d.rim, rimFilled: d.rimFilled || 0 }; });
      out.push({ fig: fig, clip: clip, skin: skin, rimAsked: !!rec.dispRimAsked, rimReady: !!rec.dispRimReady,
                 rimDead: !!rec.dispRimDead, rimFails: rec.dispRimFails || 0, records: recs });
    }
    return out;
  })()`);
  const a = out.samples[1] || out.samples[0], z = out.quiesce2;
  const rimBearing = out.sheets.length;
  const deadSheets = out.sheets.filter((s) => s.rimDead).length;
  const askedStuck = out.sheets.filter((s) => s.rimAsked && !s.rimReady && !s.rimDead).length;
  out.verdict = {
    rimBearingSheets: rimBearing, patchedSheets: out.patchedSheets,
    rimDecodeRejected: z.rimDecodeRejected, rimDecodeDead: z.rimDecodeDead, deadSheetsSeen: deadSheets,
    rejectionsStopped: out.quiesce.rimDecodeRejected === out.quiesce2.rimDecodeRejected,
    rimRecordsAtEnd: z.rimRecords, buildingAtEnd: z.building,
    askedButNeitherReadyNorDead: askedStuck,
    rimScratchPerPaint: +(((z.rimScratchBlits - a.rimScratchBlits) / Math.max(1, z.paintSeq - a.paintSeq)).toFixed(3)),
    shotMd5: out.shotMd5, pageErrors: out.errs.length };
  writeFileSync(resolve(O, 'rimreject12v-' + TAG + '.json'), JSON.stringify(out, null, 1));
  console.log(TAG, JSON.stringify(out.verdict));
} finally {
  if (browser) await browser.close().catch(() => {});
  srv.kill();
}
