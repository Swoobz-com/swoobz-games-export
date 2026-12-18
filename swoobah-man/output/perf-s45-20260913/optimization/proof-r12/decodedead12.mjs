/* PROOF-R12 (verify-r11/primary/decodedead11.mjs, repointed) - MAJOR 2: THE DEAD-DECODE PATH, WHICH THE BUILDER'S INJECTION NEVER RAN.
 * js/xlplay.js:2345-2352 returns true WITHOUT exportSprite, so the release at :2366 is skipped; the
 * record was already spliced off the shot queue by its claimer (:2225 / :2304), so s41DispDrop's
 * queue-walk release (:1895-1900) cannot fire either. Injection: decode() rejects for the chosen
 * sheets AND their off-screen draws are blanked, so the ink proof can never rescue them.
 *   node decodedead11.mjs <port> [substr] [secs]
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/optimization/proof-r12';
const PORT = Number(process.argv[2] || 5290), SUB = process.argv[3] || 'cyan', SECS = Number(process.argv[4] || 90);
const TAG = process.argv[5] || 'dead';
const NOINJECT = TAG === 'control';
if (PORT < 5200) throw new Error('port >= 5200');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function listening(p) { try { return execSync('netstat -ano | findstr LISTENING | findstr :' + p, { encoding: 'utf8' }).trim().split(/\r?\n/).filter(Boolean); } catch (e) { return []; } }
if (listening(PORT).length) throw new Error('port held ' + PORT);
const srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: G, stdio: 'ignore' });
let browser = null; const out = { port: PORT, substr: SUB, secs: SECS, samples: [], errs: [] };
try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) break; } catch (e) {} await sleep(100); }
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--no-first-run'],
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = (await browser.pages())[0];
  page.on('pageerror', (e) => out.errs.push(e.message));
  if (!NOINJECT) await page.evaluateOnNewDocument(`(function(){
    var SUB = ${JSON.stringify(SUB)};
    window.__inj = { rejected: 0, blanked: 0 };
    var real = HTMLImageElement.prototype.decode;
    HTMLImageElement.prototype.decode = function () {
      if (String(this.src).indexOf(SUB) >= 0 && String(this.src).indexOf('data:') !== 0) {
        window.__inj.rejected += 1; return Promise.reject(new DOMException('injected', 'EncodingError'));
      }
      return real.apply(this, arguments);
    };
    var dr = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (img) {
      if (img && img.src && String(img.src).indexOf(SUB) >= 0 && String(img.src).indexOf('data:') !== 0
          && this.canvas && this.canvas.id !== 'screen') { window.__inj.blanked += 1; return; }
      return dr.apply(this, arguments);
    };
  })()`);
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41&drawn=on', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
  await page.evaluate('window.SwoobahXLPlay.startRound()');
  const read = () => page.evaluate(`(function(){ var c = window.SwoobahXLPlay.__castS41().dispCache;
    return { t: Math.round(performance.now()), building: c.building, queued: c.queued, oneShotQueued: c.oneShotQueued,
      built: c.built, builtEver: c.builtEver, decodeRejected: c.decodeRejected, decodeRetried: c.decodeRetried,
      decodeDead: c.decodeDead, decodeOptional: c.decodeOptional, evictBy: c.evictBy, scratchBlits: c.scratchBlits,
      rimRecords: c.rimRecords, paintSeq: c.paintSeq, injected: (window.__inj||{}).rejected||0, blanked: (window.__inj||{}).blanked||0 };})()`);
  const n = Math.ceil(SECS / 5);
  for (let i = 0; i < n; i++) { out.samples.push(await read()); await sleep(5000); }
  /* QUIESCE: kill rAF so no new build can start, let every in-flight build finish, then read
   * `building`. Under the law it must return to 0; a record dropped by the dead-decode path at
   * :2350 never reaches the release at :2366 and is not on the shot queue for s41DispDrop's
   * release at :1898, so each one should leave `building` one higher, for ever. */
  await page.evaluate('(function(){ window.__rafReal = window.requestAnimationFrame; window.requestAnimationFrame = function(){ return 0; }; })()');
  await sleep(8000);
  out.quiesce = await read();
  await sleep(7000);
  out.quiesce2 = await read();
  /* THE RECORD STATE OF EVERY INJECTED SHEET, after the dead path has run */
  out.sheets = await page.evaluate(`(function(){ var S = window.SwoobahCastS41.__sheets(), sub = ${JSON.stringify(SUB)}, o = [];
    for (var f in S) for (var c in S[f]) for (var s in S[f][c]) { var r = S[f][c][s];
      if (String(f).indexOf(sub) < 0 && String(r.img && r.img.src).indexOf(sub) < 0) continue;
      o.push({ fig: f, clip: c, skin: s, loop: !!r.loop, dead: !!r.dispDecodeDead, optional: !!r.dispDecodeOptional,
        fails: r.dispDecodeFails || 0,
        records: (r.disp || []).map(function (d) { return { key: d.key, hasImg: !!d.img, building: !!d.building,
          evicted: !!d.evicted, attempt: d.attempt === undefined ? null : d.attempt, ready: !!d.ready,
          decodeOptional: !!d.decodeOptional, hasRim: !!d.rim }; }) });
    } return o; })()`);
  out.final = await read();
  const dead = out.sheets.filter((s) => s.dead);
  out.quiesceVerdict = { buildingAfterRafOff: [out.quiesce.building, out.quiesce2.building],
    decodeDead: out.quiesce2.decodeDead, builtEverStill: [out.quiesce.builtEver, out.quiesce2.builtEver],
    paintSeqStill: [out.quiesce.paintSeq, out.quiesce2.paintSeq], queued: out.quiesce2.queued,
    oneShotQueued: out.quiesce2.oneShotQueued };
  const blankCached = out.sheets.flatMap((s) => s.records.filter((r) => r.hasImg && s.dead).map((r) => s.fig + ' ' + s.clip + ' ' + r.key));
  out.verdict = { deadSheets: dead.length, buildingAtEnd: out.final.building, decodeDead: out.final.decodeDead,
    evictDecode: out.final.evictBy.decode, recordsLeftOnDeadSheets: dead.reduce((a, s) => a + s.records.length, 0),
    possiblyBlankRecordsOnDeadSheets: blankCached.length,
    buildingSeries: out.samples.map((s) => s.building), oneShotQueuedSeries: out.samples.map((s) => s.oneShotQueued),
    scratchPerPaint: +(((out.final.scratchBlits - out.samples[1].scratchBlits) / (out.final.paintSeq - out.samples[1].paintSeq)) || 0).toFixed(3) };
  console.log(JSON.stringify({ verdict: out.verdict, quiesce: out.quiesceVerdict }, null, 1));
  writeFileSync(resolve(O, 'decodedead11-' + TAG + '.json'), JSON.stringify(out, null, 1));
} finally { if (browser) await browser.close().catch(() => {}); srv.kill(); }
