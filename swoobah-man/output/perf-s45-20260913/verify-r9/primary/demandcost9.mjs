/* VERIFY-R9 PRIMARY - brief item 4 (second half) + coordinator item 13: WHAT DOES THE DEMANDED
 * BUILD COST THE PAINT THAT PAYS FOR IT, AND IS ANY FRAME OVER 16.7 ms ATTRIBUTABLE TO IT?
 * The builder's proof-r9/demandcost4x.mjs samples the census once a second; that cannot attribute a
 * spike to a paint. This records EVERY rAF frame at 4x: the frame interval, and the display cache's
 * demandSync / demandFailed / demandMsMax / syncBuilds / built AT THAT FRAME, so a frame that paid
 * for a demanded build is identifiable and its interval readable.
 * LAZY on purpose (no __s41DispWarm) and camera drift left FREE, so the follow-cam walks the figures
 * through new width buckets and one-shot families are queued the way play queues them.
 * usage: node demandcost9.mjs <treeDir> <tag> <port> [throttle] [playMs]
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/verify-r9/primary';
const TREE = resolve(process.argv[2]), TAG = process.argv[3] || 'tree', PORT = Number(process.argv[4] || 5262);
const RATE = Number(process.argv[5] || 4), PLAYMS = Number(process.argv[6] || 20000);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const md5 = (b) => createHash('md5').update(b).digest('hex');
let srv = null;
async function up() {
  let held = '';
  try { held = execSync('netstat -ano | findstr LISTENING | findstr :' + PORT, { encoding: 'utf8' }).trim(); } catch (e) { held = ''; }
  if (held) throw new Error('port ' + PORT + ' held: ' + held);
  srv = spawn(process.execPath, [TREE + '/serve.mjs', String(PORT)], { cwd: TREE, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) return; } catch (e) { } await sleep(100); }
  throw new Error('server did not come up');
}
const RECORDER = `(function(){
  var P = window.SwoobahXLPlay;
  var S = window.__vr9 = { t: [], ds: [], df: [], dm: [], sb: [], bu: [], q: [] };
  var last = performance.now();
  function tick(){
    var now = performance.now();
    var c = P.__castS41().dispCache;
    S.t.push(Math.round((now - last) * 100) / 100);
    S.ds.push(c.demandSync); S.df.push(c.demandFailed); S.dm.push(c.demandMsMax);
    S.sb.push(c.syncBuilds); S.bu.push(c.built); S.q.push(c.oneShotQueued);
    last = now;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  return true;
})()`;
const CENSUS = '(function(){var c=window.SwoobahXLPlay.__castS41().dispCache; return {built:c.built,builtEver:c.builtEver,oneShotQueued:c.oneShotQueued,syncBuilds:c.syncBuilds,demandSync:c.demandSync,demandFailed:c.demandFailed,demandMsMax:c.demandMsMax,shotBuildMsMax:c.shotBuildMsMax,shotSliceMsMax:c.shotSliceMsMax,totalMb:c.totalMb,paintSeq:c.paintSeq};})()';
const out = { tag: TAG, tree: TREE, throttle: RATE, playMs: PLAYMS, xlplay: md5(readFileSync(resolve(TREE, 'js', 'xlplay.js'))), errs: 0 };
const browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
  args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
  defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
try {
  await up();
  const page = (await browser.pages())[0];
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const cdp = await page.target().createCDPSession();
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
  await sleep(1000);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
  out.beforeCensus = await page.evaluate(CENSUS);
  await page.evaluate(RECORDER);
  await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); })()');
  await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 30000 });
  await sleep(PLAYMS);
  out.afterCensus = await page.evaluate(CENSUS);
  out.series = await page.evaluate('window.__vr9');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  out.errs = errs.length;
} finally { await browser.close(); if (srv) { try { srv.kill(); } catch (e) { } } }
const S = out.series, n = S.t.length;
const rows = [];
for (let i = 1; i < n; i++) rows.push({ i, ms: S.t[i], dDemand: S.ds[i] - S.ds[i - 1], dFail: S.df[i] - S.df[i - 1], dBuilt: S.bu[i] - S.bu[i - 1], dmMax: S.dm[i], sync: S.sb[i], queued: S.q[i] });
const sorted = rows.map((r) => r.ms).sort((a, b) => a - b);
const pct = (p) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
const withDemand = rows.filter((r) => r.dDemand > 0);
const over167 = rows.filter((r) => r.ms > 16.7);
out.summary = {
  frames: rows.length, meanMs: Math.round(rows.reduce((a, r) => a + r.ms, 0) / rows.length * 100) / 100,
  p50: pct(0.5), p95: pct(0.95), p99: pct(0.99), max: sorted[sorted.length - 1],
  framesOver167: over167.length, framesOver334: rows.filter((r) => r.ms > 33.4).length,
  demandingFrames: withDemand.length,
  demandingFramesOver167: withDemand.filter((r) => r.ms > 16.7).length,
  worstDemandingFrame: withDemand.length ? withDemand.reduce((a, b) => (a.ms > b.ms ? a : b)) : null,
  demandMsMaxFinal: out.afterCensus.demandMsMax, shotBuildMsMaxFinal: out.afterCensus.shotBuildMsMax,
  demandSyncTotal: out.afterCensus.demandSync, demandFailedTotal: out.afterCensus.demandFailed,
  syncBuildsFinal: out.afterCensus.syncBuilds,
  maxDemandsInOneFrame: withDemand.length ? Math.max.apply(null, withDemand.map((r) => r.dDemand)) : 0,
};
console.log('[' + TAG + ' ' + RATE + 'x ' + PLAYMS + ' ms] pageerrors ' + out.errs);
console.log('  before ' + JSON.stringify(out.beforeCensus));
console.log('  after  ' + JSON.stringify(out.afterCensus));
console.log('  frames ' + out.summary.frames + ' mean ' + out.summary.meanMs + ' P50 ' + out.summary.p50 + ' P95 ' + out.summary.p95 + ' P99 ' + out.summary.p99 + ' max ' + out.summary.max);
console.log('  frames > 16.7 ms: ' + out.summary.framesOver167 + ' | > 33.4 ms: ' + out.summary.framesOver334);
console.log('  DEMANDING frames: ' + out.summary.demandingFrames + ' of which > 16.7 ms: ' + out.summary.demandingFramesOver167);
console.log('  worst demanding frame: ' + JSON.stringify(out.summary.worstDemandingFrame));
console.log('  max demanded builds in ONE frame: ' + out.summary.maxDemandsInOneFrame + ' | demandMsMax ' + out.summary.demandMsMaxFinal + ' | shotBuildMsMax ' + out.summary.shotBuildMsMaxFinal + ' | syncBuilds ' + out.summary.syncBuildsFinal);
writeFileSync(resolve(O, 'demandcost9-' + TAG + '.json'), JSON.stringify(out, null, 1));
