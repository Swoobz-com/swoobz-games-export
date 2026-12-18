/* S45 round 7, addendum items 11b and 12.
 * 11b: the ctx TRANSFORM at every 64x64 destination-over touch draw, and the device-space box it
 *      lands in, so the "residue could be the touch draw at the transformed origin" hypothesis can
 *      be checked against the measured residue bbox.
 * 12:  COVERAGE IS NOT RESIDENCY. drawImage on a decoded-but-not-uploaded sheet costs nothing to
 *      call, so warmCovered 12/12 does not prove the 12 sheets are resident. This times the FIRST
 *      GAME-PATH draw of each touch-labelled sheet (a draw whose destination is NOT the 64x64 touch
 *      box) under a 4x CPU throttle, with the touch ON and with ?touch=off. If the residency works,
 *      the ON run's first game draws are ~0 ms and the OFF run's are the 55-85 ms first decodes.
 * usage: node touchcost.mjs <treeDir> <tag> <query> [port] [rate]
 */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const G = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man';
const O = G + '/output/perf-s45-20260913/optimization/proof-r8';
const TREE = process.argv[2], TAG = process.argv[3] || 'tree', QUERY = process.argv[4] || '';
const PORT = Number(process.argv[5] || 5285), RATE = Number(process.argv[6] || 4);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const srv = spawn(process.execPath, [TREE + '/serve.mjs', String(PORT)], { cwd: TREE, stdio: 'ignore' });
let browser = null;
const HOOK = function () {
  window.__touchLog = { touchDraws: [], firstGame: {}, firstTouch: {}, gameDraws: 0 };
  const proto = CanvasRenderingContext2D.prototype, orig = proto.drawImage;
  proto.drawImage = function (im) {
    const label = im && im.__s45TouchLabel;
    if (label === undefined) return orig.apply(this, arguments);
    const a = arguments, dw = a.length >= 9 ? a[7] : (a.length === 5 ? a[3] : im.width), dh = a.length >= 9 ? a[8] : (a.length === 5 ? a[4] : im.height);
    const isTouch = (dw === 64 && dh === 64 && this.globalCompositeOperation === 'destination-over');
    const t0 = performance.now();
    const out = orig.apply(this, arguments);
    const ms = performance.now() - t0;
    const L = window.__touchLog;
    if (isTouch) {
      if (L.touchDraws.length < 24) {
        let m = null; try { const t = this.getTransform(); m = [t.a, t.b, t.c, t.d, t.e, t.f]; } catch (e) { m = 'n/a'; }
        L.touchDraws.push({ label: label, ms: Math.round(ms * 1000) / 1000, transform: m,
          deviceBox: m === 'n/a' ? null : [m[4], m[5], m[4] + 64 * m[0], m[5] + 64 * m[3]],
          canvas: [this.canvas.width, this.canvas.height], alpha: this.globalAlpha, comp: this.globalCompositeOperation });
      }
      if (L.firstTouch[label] === undefined) L.firstTouch[label] = Math.round(ms * 1000) / 1000;
    } else {
      L.gameDraws += 1;
      if (L.firstGame[label] === undefined) L.firstGame[label] = { ms: Math.round(ms * 1000) / 1000, dw: dw, dh: dh, at: Math.round(performance.now()) };
    }
    return out;
  };
};
try {
  for (let i = 0; i < 60; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) break; } catch (e) { } await new Promise((r) => setTimeout(r, 100)); }
  browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 },
    args: ['--window-size=1620,980', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'] });
  const page = (await browser.pages())[0]; const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const cdp = await page.target().createCDPSession();
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
  await page.evaluateOnNewDocument(HOOK);
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s38' + QUERY, { waitUntil: 'load' });
  await page.waitForFunction('window.SwoobahXLPlay && SwoobahXLPlay.__artReady().all', { timeout: 240000 });
  await page.evaluate('SwoobahXLPlay.startRound()');
  await new Promise((r) => setTimeout(r, 9000));
  const r = await page.evaluate(() => ({ log: window.__touchLog, touch: SwoobahXLPlay.__artReady().touch }));
  r.pageerrors = errs; r.rate = RATE; r.query = QUERY; r.tag = TAG;
  const fg = r.log.firstGame, ft = r.log.firstTouch;
  const labels = Object.keys(fg).sort();
  console.log(TAG + ' (rate ' + RATE + ', query ' + JSON.stringify(QUERY) + ') touch.off=' + r.touch.off + ' warmCovered=' + r.touch.warmCovered + ' warmSweeps=' + r.touch.warmSweeps + ' totalDraws=' + r.touch.totalDraws + ' maxMs=' + r.touch.maxMs);
  console.log('  FIRST TOUCH draw ms per label (these are the warm draws):');
  for (const k of Object.keys(ft).sort()) console.log('    ' + k.padEnd(20) + ' ' + ft[k]);
  console.log('  FIRST GAME-PATH draw ms per label (the cost the residency exists to remove):');
  for (const k of labels) console.log('    ' + k.padEnd(20) + ' ' + fg[k].ms + ' ms  dst ' + fg[k].dw + 'x' + fg[k].dh + ' at t=' + fg[k].at + ' ms');
  const vals = labels.map((k) => fg[k].ms).sort((a, b) => a - b);
  console.log('  game first-draw ms: n ' + vals.length + ' min ' + vals[0] + ' median ' + vals[vals.length >> 1] + ' max ' + vals[vals.length - 1] + ' | over 20 ms: ' + vals.filter((v) => v > 20).length);
  const tv = Object.values(ft).sort((a, b) => a - b);
  if (tv.length) console.log('  touch first-draw ms: n ' + tv.length + ' min ' + tv[0] + ' median ' + tv[tv.length >> 1] + ' max ' + tv[tv.length - 1] + ' | over 20 ms: ' + tv.filter((v) => v > 20).length);
  console.log('  TOUCH DRAW TRANSFORMS (first 4): ' + JSON.stringify(r.log.touchDraws.slice(0, 4).map((d) => ({ t: d.transform, box: d.deviceBox, canvas: d.canvas, comp: d.comp }))));
  writeFileSync(O + '/touchcost-' + TAG + '.json', JSON.stringify(r, null, 1));
} finally { if (browser) await browser.close(); srv.kill(); }
