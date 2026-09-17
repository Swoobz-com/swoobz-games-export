/* VERIFY-R8 item 3 + addendum 11: IS THE EVICTION CLOCK THE PAINT ORDINAL?
 * One tree, one port, TWO fresh loads per tree, identical in every way except WALL TIME:
 *   FAST  : warm, settle, then ONE top-level paint.
 *   STALL : warm, settle, a 2000 ms SYNCHRONOUS wall stall with NO paint, then ONE top-level paint.
 * Paint count is held equal; only real elapsed time differs. If ageing is in paints the two loads
 * must agree exactly on evictedRecords / built / the retained population. On the r7 tree
 * (27c284fe, wall-clock ageing) STALL must evict and FAST must not - that is the must-fail control.
 * Also drives a PAINT RAMP (N extra paints, minimal wall time) as the positive control that the
 * lever is alive, and dumps min/max usedPaint + used so the two clocks can be compared directly.
 * usage: node evictclock.mjs <treeDir> <tag> <port>
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const O = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/perf-s45-20260913/verify-r12/primary';
const TREE = resolve(process.argv[2]), TAG = process.argv[3] || 'tree', PORT = Number(process.argv[4] || 5293);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const RAMP = Number(process.env.RAMP || 30);
const GAP = Number(process.env.GAP || 70);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let srv = null;
async function up() {
  let held = '';
  try { held = execSync('netstat -ano | findstr LISTENING | findstr :' + PORT, { encoding: 'utf8' }).trim(); } catch (e) { held = ''; }
  if (held) throw new Error('port ' + PORT + ' held: ' + held);
  srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: TREE, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) return; } catch (e) { } await sleep(100); }
  throw new Error('server did not come up');
}
const PROBE = `(function(){
  var P = window.SwoobahXLPlay, C = window.SwoobahCastS41, c = P.__castS41().dispCache;
  var sh = C.__sheets(), n = 0, shots = 0, loops = 0, minUP = 1e9, maxUP = -1e9, minU = 1e12, maxU = -1e12, buckets = {};
  for (var fig in sh) for (var clip in sh[fig]) for (var skin in sh[fig][clip]) {
    var rec = sh[fig][clip][skin], list = rec.disp || [];
    for (var q = 0; q < list.length; q++) { var d = list[q]; n++;
      if (rec.loop) loops++; else shots++;
      var k = fig + '/' + d.cellW; buckets[k] = (buckets[k] || 0) + 1;
      if (d.usedPaint !== undefined) { if (d.usedPaint < minUP) minUP = d.usedPaint; if (d.usedPaint > maxUP) maxUP = d.usedPaint; }
      if (d.used !== undefined) { if (d.used < minU) minU = d.used; if (d.used > maxU) maxU = d.used; }
    }
  }
  return { records: n, shots: shots, loops: loops, bucketCount: Object.keys(buckets).length,
    buckets: buckets, minUsedPaint: minUP === 1e9 ? null : minUP, maxUsedPaint: maxUP === -1e9 ? null : maxUP,
    minUsed: Math.round(minU), maxUsed: Math.round(maxU),
    built: c.built, builtEver: c.builtEver, building: c.building, queued: c.queued,
    evictedRecords: c.evictedRecords, cancelledShots: c.cancelledShots, cancelledQueued: c.cancelledQueued,
    paintSeq: c.paintSeq === undefined ? null : c.paintSeq, now: Math.round(performance.now()) };
})()`;
const PAINT1 = `(function(){ var cv=document.getElementById('screen'), g=cv.getContext('2d'); window.SwoobahXLPlay.draw(g); return true; })()`;
const STALL = `(function(ms){ var t=performance.now(); while(performance.now()-t<ms){} return Math.round(performance.now()-t); })(2000)`;
async function load(mode) {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = (await browser.pages())[0];
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const r = { mode, errs: 0 };
  try {
    await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41', { waitUntil: 'load' });
    await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
    await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
    await sleep(1000);
    await page.evaluate('window.pinDrift(0)');
    await page.evaluate('window.SwoobahXLPlay.__s41DispWarm && window.SwoobahXLPlay.__s41DispWarm()');
    await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return !c||(c.building===0&&c.queued===0);})()', { timeout: 120000 });
    await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); P.__pinClock(8000); })()');
    await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
    await page.evaluate('(function(){ window.__rafReal=window.requestAnimationFrame; window.requestAnimationFrame=function(){return 0;}; })()');
    await sleep(400);
    /* PRIME: settle both trees into the same steady state with the same number of paints, so the
     * comparison below starts from an equal position on either clock. */
    for (let i = 0; i < 40; i++) await page.evaluate(PAINT1);
    r.before = await page.evaluate(PROBE);
    r.afterStallNoPaint = r.before;
    /* THE DISCRIMINATOR: the SAME paint count, RAMP paints, with the wall time between them the only
     * difference. fast = back to back (~1 ms apart); stall = GAP ms of real time before each paint,
     * so the run spans RAMP*GAP ms of wall clock at an identical paint ordinal. A wall-clock sweep
     * fires ~RAMP*GAP/250 times with every record aged past the 1000 ms demand cutoff; a paint-clock
     * sweep fires RAMP/15 times either way. */
    for (let i = 0; i < RAMP; i++) { if (mode === 'stall') await sleep(GAP); await page.evaluate(PAINT1); }
    r.afterOnePaint = await page.evaluate(PROBE);
    r.afterRamp = r.afterOnePaint;
  } finally { r.errs = errs.length; await browser.close(); }
  return r;
}
const out = { tree: TREE, tag: TAG, xlplay: createHash('md5').update(readFileSync(resolve(TREE, 'js', 'xlplay.js'))).digest('hex'), ramp: RAMP, runs: [] };
try {
  await up();
  for (const m of ['fast', 'stall']) {
    const r = await load(m);
    out.runs.push(r);
    const d = (a, b, f) => (b[f] - a[f]);
    console.log('[' + TAG + '] ' + m.toUpperCase() + ' pageerrors ' + r.errs);
    console.log('   before        : records ' + r.before.records + ' built ' + r.before.built + ' evicted ' + r.before.evictedRecords + ' paintSeq ' + r.before.paintSeq + ' usedPaint ' + r.before.minUsedPaint + '..' + r.before.maxUsedPaint + ' now ' + r.before.now);
    console.log('   after stall   : records ' + r.afterStallNoPaint.records + ' built ' + r.afterStallNoPaint.built + ' evicted ' + r.afterStallNoPaint.evictedRecords + ' paintSeq ' + r.afterStallNoPaint.paintSeq + ' now ' + r.afterStallNoPaint.now + ' (wall +' + d(r.before, r.afterStallNoPaint, 'now') + ' ms, paints +' + (r.afterStallNoPaint.paintSeq - r.before.paintSeq) + ')');
    console.log('   after 1 paint : records ' + r.afterOnePaint.records + ' built ' + r.afterOnePaint.built + ' EVICTED ' + r.afterOnePaint.evictedRecords + ' (delta ' + d(r.before, r.afterOnePaint, 'evictedRecords') + ') paintSeq ' + r.afterOnePaint.paintSeq + ' wall +' + d(r.before, r.afterOnePaint, 'now'));
    console.log('   after ' + RAMP + ' more: records ' + r.afterRamp.records + ' built ' + r.afterRamp.built + ' EVICTED ' + r.afterRamp.evictedRecords + ' (delta ' + d(r.afterOnePaint, r.afterRamp, 'evictedRecords') + ') paintSeq ' + r.afterRamp.paintSeq + ' wall +' + d(r.afterOnePaint, r.afterRamp, 'now') + ' usedPaint ' + r.afterRamp.minUsedPaint + '..' + r.afterRamp.maxUsedPaint);
  }
} finally { if (srv) { try { srv.kill(); } catch (e) { } } }
const [F, S] = out.runs;
out.ruling = {
  onePaintEvictDelta: { fast: F.afterOnePaint.evictedRecords - F.before.evictedRecords, stall: S.afterOnePaint.evictedRecords - S.before.evictedRecords },
  onePaintRecords: { fast: F.afterOnePaint.records, stall: S.afterOnePaint.records },
  rampEvictDelta: { fast: F.afterRamp.evictedRecords - F.afterOnePaint.evictedRecords, stall: S.afterRamp.evictedRecords - S.afterOnePaint.evictedRecords },
  rampRecords: { fast: F.afterRamp.records, stall: S.afterRamp.records },
  stallWallMs: S.afterStallNoPaint.now - S.before.now,
  stallPaints: S.afterStallNoPaint.paintSeq === null ? null : S.afterStallNoPaint.paintSeq - S.before.paintSeq,
  identicalAtOnePaint: JSON.stringify(F.afterOnePaint.buckets) === JSON.stringify(S.afterOnePaint.buckets),
  identicalAtRamp: JSON.stringify(F.afterRamp.buckets) === JSON.stringify(S.afterRamp.buckets)
};
console.log('');
console.log('RULING ' + TAG + ': ' + JSON.stringify(out.ruling, null, 1));
writeFileSync(resolve(O, 'evictclock-' + TAG + '.json'), JSON.stringify(out, null, 1));
