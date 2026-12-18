/* S45 ROUND 9 — DOES THE `?shotsync=on` MUST-FAIL STILL BITE AFTER THE DEMANDED BUILD WAS EXEMPTED?
 * js/xlplay.js now counts the demanded build in `demandSync` instead of `syncBuilds`. The comment
 * claims the dev-only `?shotsync=on` control is untouched because it builds a NOT-YET-DECODED shot
 * from s41DispQueueShot, which is not the demand path. A comment is not evidence, so: two loads,
 * same tree, same play, one with the control and one without.
 * PASS: control ON -> syncBuilds > 0 (the must-fail fires); control OFF -> syncBuilds == 0.
 * usage: node shotsync-mustfail.mjs <treeDir> <port>
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/optimization/proof-r10';
const TREE = resolve(process.argv[2]), PORT = Number(process.argv[3] || 5224);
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
const CENSUS = '(function(){var c=window.SwoobahXLPlay.__castS41().dispCache; return {built:c.built,syncBuilds:c.syncBuilds,demandSync:c.demandSync,demandFailed:c.demandFailed,demandMsMax:c.demandMsMax,oneShotSync:c.oneShotSync,oneShotQueued:c.oneShotQueued};})()';
const out = { tree: TREE, xlplay: md5(readFileSync(resolve(TREE, 'js', 'xlplay.js'))), arms: {} };
async function arm(q, label) {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = (await browser.pages())[0];
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  try {
    await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41' + q, { waitUntil: 'load' });
    await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
    await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
    await sleep(1000);
    await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); })()');
    await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 30000 });
    await sleep(6000);
    const c = await page.evaluate(CENSUS);
    out.arms[label] = { query: q, census: c, errs: errs.length };
    console.log(label.padEnd(12) + ' query "' + q + '" -> ' + JSON.stringify(c) + ' errs ' + errs.length);
  } finally { await browser.close(); }
}
try {
  await up();
  await arm('', 'control-off');
  await arm('&shotsync=on', 'shotsync-on');
} finally { if (srv) { try { srv.kill(); } catch (e) { } } }
const on = out.arms['shotsync-on'].census, off = out.arms['control-off'].census;
out.verdict = (on.syncBuilds > 0 && off.syncBuilds === 0) ? 'PASS - the must-fail still bites and the clean arm is still 0' : 'FAIL';
console.log(out.verdict);
writeFileSync(resolve(O, 'shotsync-mustfail.json'), JSON.stringify(out, null, 1));
