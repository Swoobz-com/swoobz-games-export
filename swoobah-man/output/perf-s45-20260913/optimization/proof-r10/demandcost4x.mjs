/* S45 ROUND 9 — WHAT DOES THE SYNCHRONOUS DEMANDED BUILD COST THE PAINT THAT PAYS FOR IT, AT 4x?
 * BRIEF-R9: "measure the ms the synchronous build adds to the demanding paint at desktop-4x
 * (report max ms added; if > 2 ms on any paint, slice it or say so)".
 * LAZY on purpose (no __s41DispWarm): the warm path masks the whole question, which is the blind
 * spot verify-r8 named. Real rAF paints, real round, camera drift left FREE so the follow-cam walks
 * the figures through new width buckets and one-shot families are queued the way play queues them.
 * `demandMsMax` is the longest single demanded build; `demandSync` how many ran; `syncBuilds` must
 * stay 0 (the demanded build is counted apart, by construction).
 * usage: node demandcost4x.mjs <treeDir> <tag> <port> [throttle] [playMs]
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/optimization/proof-r10';
const TREE = resolve(process.argv[2]), TAG = process.argv[3] || 'tree', PORT = Number(process.argv[4] || 5219);
const RATE = Number(process.argv[5] || 4), PLAYMS = Number(process.argv[6] || 12000);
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
const CENSUS = '(function(){var c=window.SwoobahXLPlay.__castS41().dispCache; return {built:c.built,builtEver:c.builtEver,building:c.building,queued:c.queued,oneShotQueued:c.oneShotQueued,syncBuilds:c.syncBuilds,demandSync:c.demandSync,demandFailed:c.demandFailed,demandMsMax:c.demandMsMax,oneShotSync:c.oneShotSync,oneShotAsync:c.oneShotAsync,evicted:c.evictedRecords,paintSeq:c.paintSeq,totalMb:c.totalMb,shotBuildMsMax:c.shotBuildMsMax,shotSliceMsMax:c.shotSliceMsMax};})()';
const out = { tag: TAG, tree: TREE, throttle: RATE, playMs: PLAYMS, xlplay: md5(readFileSync(resolve(TREE, 'js', 'xlplay.js'))), samples: [], errs: 0 };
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
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });   // desktop-4x, from here on
  out.beforeCensus = await page.evaluate(CENSUS);
  await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); })()');
  await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 30000 });
  for (let t = 0; t < PLAYMS; t += 1000) { await sleep(1000); out.samples.push(await page.evaluate(CENSUS)); }
  out.afterCensus = await page.evaluate(CENSUS);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  out.errs = errs.length;
} finally { await browser.close(); if (srv) { try { srv.kill(); } catch (e) { } } }
console.log('[' + TAG + ' ' + RATE + 'x] errs ' + out.errs);
console.log('  before ' + JSON.stringify(out.beforeCensus));
console.log('  after  ' + JSON.stringify(out.afterCensus));
writeFileSync(resolve(O, 'demandcost-' + TAG + '.json'), JSON.stringify(out, null, 1));
