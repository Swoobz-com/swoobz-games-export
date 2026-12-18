/* S45 ROUND 9 — THE s38 BYTE PIN, ONE FRESH LOAD PER REP.
 * `PIN` and the readiness ladder are lifted verbatim from verify-r7/primary/vis7.mjs (paint A of
 * visual.mjs pinned(): play clock 8000, ghosts hidden, camera clock 0, drift pinned); everything
 * else (the NEW-vs-HEAD pair, the trace replay) is dropped, because the claim under test is only
 * "s38 md5 == the law on every load". Law: 3162599807729f39773c3412faac84f4.
 * usage: node s38pin.mjs <treeDir> <reps> <tag> <port>
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/optimization/proof-r10';
const TREE = resolve(process.argv[2]), REPS = Number(process.argv[3] || 12), TAG = process.argv[4] || 'tree';
const PORT = Number(process.argv[5] || 5217);
const LAW = '3162599807729f39773c3412faac84f4';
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
async function PIN(o) {
  var B = window.SwoobahBoardXL, P = window.SwoobahXLPlay;
  var cv = document.getElementById('screen'), g = cv.getContext('2d');
  P.__pinClock(8000); P.__ghostsVisible(false); B.camClock(o.camMs || 0);
  if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
  B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
  P.draw(g);
  var bm = await createImageBitmap(cv), sc = document.createElement('canvas'); sc.width = cv.width; sc.height = cv.height;
  var sg = sc.getContext('2d', { willReadFrequently: true }); sg.drawImage(bm, 0, 0); bm.close();
  var d = sg.getImageData(0, 0, cv.width, cv.height), a = new Uint8Array(d.data.buffer), s = '';
  for (var i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
  P.__ghostsVisible(true);
  return { w: cv.width, h: cv.height, b64: btoa(s) };
}
const out = { law: LAW, tree: TREE, tag: TAG, xlplay: md5(readFileSync(resolve(TREE, 'js', 'xlplay.js'))), reps: [], match: 0, checks: 0, errs: 0 };
try {
  await up();
  for (let r = 0; r < REPS; r++) {
    const browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
      args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
      defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
    const page = (await browser.pages())[0];
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    try {
      await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s38', { waitUntil: 'load' });
      await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
      await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
      await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
      await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 60000 });
      await sleep(1000);
      await page.evaluate('window.pinDrift(0)');
      await sleep(300);
      const pin = await page.evaluate(PIN, { camMs: 0 });
      const m = md5(Buffer.from(pin.b64, 'base64'));
      out.checks += 1; if (m === LAW) out.match += 1;
      out.errs += errs.length;
      out.reps.push({ rep: r, md5: m, match: m === LAW, errs: errs.length });
      console.log('rep ' + r + ' s38 cam0 pin md5 ' + m + ' lawMatch=' + (m === LAW) + ' pageerrors ' + errs.length);
    } finally { await browser.close(); }
  }
} finally { if (srv) { try { srv.kill(); } catch (e) { } } }
console.log('S38 PIN ' + out.match + '/' + out.checks + ' == ' + LAW + ' | pageerrors ' + out.errs);
writeFileSync(resolve(O, 's38pin-' + TAG + '.json'), JSON.stringify(out, null, 1));
