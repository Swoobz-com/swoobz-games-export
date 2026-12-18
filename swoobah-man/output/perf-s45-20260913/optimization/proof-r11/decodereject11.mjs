/* VERIFY-R10 PRIMARY — coordinator item 15: IS THE DECODE-REJECT HANDLER TERMINAL?
 * js/xlplay.js:2029 marks d.decodeFailed and leaves d.ready false; the drain (:2126) skips an
 * unready pair forever and s41DispQueueShot (:2019) refuses to queue a size that already has a
 * record. So a rejected decode should mean: that sheet is never cached, the entry sits on
 * s41DispShotQueue for the life of the page, and every draw of it pays a scratch resample.
 * Injection: HTMLImageElement.prototype.decode rejects for the chosen sheets. 60 s of live play.
 * usage: node decodereject10.mjs <port> [substr]
 */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/optimization/proof-r11';
const PORT = Number(process.argv[2] || 5370), SUB = process.argv[3] || 'cyan';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: G, stdio: 'ignore' });
let browser = null; const out = { port: PORT, substr: SUB, arms: {} };
async function arm(inject) {
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--no-first-run'],
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = (await browser.pages())[0];
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  if (inject) await page.evaluateOnNewDocument(`(function(){
    var real = HTMLImageElement.prototype.decode;
    window.__rejected = 0;
    HTMLImageElement.prototype.decode = function () {
      if (String(this.src).indexOf(${JSON.stringify(SUB)}) >= 0) { window.__rejected += 1; return Promise.reject(new DOMException('injected', 'EncodingError')); }
      return real.apply(this, arguments);
    };
  })()`);
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41&drawn=on', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
  await page.evaluate('window.SwoobahXLPlay.startRound()');
  const samples = [];
  const read = () => page.evaluate(`(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;
    return {t:Math.round(performance.now()),built:c.built,builtEver:c.builtEver,building:c.building,
      queued:c.queued,oneShotQueued:c.oneShotQueued,decodeRejected:c.decodeRejected,
      scratchBlits:c.scratchBlits,paintSeq:c.paintSeq,totalMb:c.totalMb,rejectedCalls:window.__rejected||0};})()`);
  for (let i = 0; i < 13; i++) { samples.push(await read()); await sleep(5000); }
  const errsN = errs.length; await browser.close(); browser = null;
  const a = samples[1], z = samples[samples.length - 1];
  const dPaints = z.paintSeq - a.paintSeq, dScratch = z.scratchBlits - a.scratchBlits;
  return { samples, errs: errsN, scratchPerPaint: dPaints ? +(dScratch / dPaints).toFixed(3) : null,
    paints: dPaints, scratch: dScratch };
}
try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) break; } catch (e) {} await sleep(100); }
  for (const [tag, inj] of [['clean', false], ['reject', true]]) {
    const r = await arm(inj);
    out.arms[tag] = r;
    const z = r.samples[r.samples.length - 1];
    console.log(tag, 'decodeRejected', z.decodeRejected, 'oneShotQueued', z.oneShotQueued, 'built', z.built,
      'builtEver', z.builtEver, 'building', z.building, 'totalMb', z.totalMb,
      '| scratch/paint over 55 s', r.scratchPerPaint, '(', r.scratch, 'over', r.paints, 'paints )', 'errs', r.errs);
    console.log('   oneShotQueued over time:', r.samples.map((s) => s.oneShotQueued).join(','));
    console.log('   scratchBlits over time :', r.samples.map((s) => s.scratchBlits).join(','));
  }
  writeFileSync(resolve(O, 'decodereject11.json'), JSON.stringify(out, null, 1));
} finally { if (browser) await browser.close().catch(() => {}); srv.kill(); }
