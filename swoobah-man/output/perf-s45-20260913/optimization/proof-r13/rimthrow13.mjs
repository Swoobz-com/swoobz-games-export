/* VERIFY-R12 PRIMARY — item "the third s41DispLandRim call site".
 * js/xlplay.js:2973 calls s41DispLandRim INSIDE s41Blit with no try, while :2478 and :2885 wrap it.
 * drawGhosts (:6664) does ctx.save() at :6666 and ctx.restore() at :6759 with no try/finally, and
 * s41Blit is called from drawGhostS41 inside that pair — so an escaping throw leaves the 2d context
 * state unbalanced for the rest of the page.
 * Arm: a tree whose s41DispLandRim throws when root.__rimThrowArm is set. To guarantee the BLIT
 * site is the one that fires, every resident record's rim strip is detached first (d.rim = null)
 * while rec.dispRimReady stays true, which is exactly the state :2973 exists for.
 *   node rimthrow12v.mjs <port> <arm|control>
 */
import { spawn, execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const TREE = 'C:/Users/Erstr/AppData/Local/Temp/r13rimthrow/swoobah-man';
const O = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/perf-s45-20260913/optimization/proof-r13';
const PORT = Number(process.argv[2] || 5265), TAG = process.argv[3] || 'arm';
if (PORT < 5200) throw new Error('port >= 5200');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function listening(p) { try { return execSync('netstat -ano | findstr LISTENING | findstr :' + p, { encoding: 'utf8' }).trim().split(/\r?\n/).filter(Boolean); } catch (e) { return []; } }
if (listening(PORT).length) throw new Error('port held ' + PORT);
const srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: TREE, stdio: 'ignore' });
let browser = null; const out = { tag: TAG, port: PORT, errs: [] };
try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) break; } catch (e) {} await sleep(100); }
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--no-first-run'],
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = (await browser.pages())[0];
  page.on('pageerror', (e) => out.errs.push(e.message));
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41&drawn=on', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
  await page.evaluate('window.SwoobahXLPlay.startRound()');
  await sleep(6000);
  out.before = await page.evaluate(`(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;
    var cv=document.getElementById('screen'), g=cv.getContext('2d');
    return { paintSeq:c.paintSeq, rimRecords:c.rimRecords, rimDeferred:c.rimDeferred, building:c.building,
      paintDepth:c.paintDepth, alpha:g.globalAlpha, comp:g.globalCompositeOperation, smoothing:g.imageSmoothingEnabled,
      transform:(g.getTransform?[g.getTransform().a,g.getTransform().b,g.getTransform().c,g.getTransform().d,g.getTransform().e,g.getTransform().f]:null) };})()`);
  /* detach every rim strip so the blit's rim branch takes the :2973 path on the next paint */
  out.detached = await page.evaluate(`(function(){var S=window.SwoobahCastS41.__sheets(),n=0;
    for(var f in S) for(var c in S[f]) for(var s in S[f][c]){var r=S[f][c][s];
      for(var q=0;r.disp&&q<r.disp.length;q++){ if(r.disp[q].rim){ r.disp[q].rim=null; r.disp[q].rimG=null; r.disp[q].rimCells=null; r.disp[q].rimFilled=0; n++; } } }
    return n;})()`);
  if (TAG === 'arm') await page.evaluate('window.__rimThrowArm = true;');
  await sleep(5000);
  out.after = await page.evaluate(`(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;
    var cv=document.getElementById('screen'), g=cv.getContext('2d');
    return { fired: window.__rimThrowFired||0, paintSeq:c.paintSeq, rimRecords:c.rimRecords, rimDeferred:c.rimDeferred,
      building:c.building, paintDepth:c.paintDepth, alpha:g.globalAlpha, comp:g.globalCompositeOperation,
      smoothing:g.imageSmoothingEnabled,
      transform:(g.getTransform?[g.getTransform().a,g.getTransform().b,g.getTransform().c,g.getTransform().d,g.getTransform().e,g.getTransform().f]:null) };})()`);
  out.verdict = { fired: out.after.fired, pageErrors: out.errs.length, firstErr: out.errs[0] || null,
    detachedRims: out.detached,
    paintsBefore: out.before.paintSeq, paintsAfter: out.after.paintSeq,
    paintsAdvanced: out.after.paintSeq - out.before.paintSeq,
    paintDepth: [out.before.paintDepth, out.after.paintDepth],
    ctxBefore: { alpha: out.before.alpha, comp: out.before.comp, smoothing: out.before.smoothing, transform: out.before.transform },
    ctxAfter: { alpha: out.after.alpha, comp: out.after.comp, smoothing: out.after.smoothing, transform: out.after.transform } };
  console.log(TAG, JSON.stringify(out.verdict, null, 1));
  writeFileSync(O + '/rimthrow13-' + TAG + '.json', JSON.stringify(out, null, 1));
} finally { if (browser) await browser.close().catch(() => {}); srv.kill(); }
