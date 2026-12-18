// r4a: where the ropeLive cue rises vs hud().ropeLive / ropeCell, seed 2 no cash
import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const LIB = readFileSync(new URL('./vlib.js', import.meta.url), 'utf8');
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox'] });
const p = await b.newPage(); await p.evaluateOnNewDocument(LIB); await p.setViewport({ width: 1600, height: 900 });
await p.goto('http://127.0.0.1:5481/boardxl.html', { waitUntil: 'networkidle0' });
await p.waitForFunction('window.BOARD_XL_READY===true && window.SwoobahXLPlay.__artReady().all === true', { timeout: 90000 });
const r = await p.evaluate(async () => {
  const V = window.__V; V.install(); window.__VCASH = false; const P = window.SwoobahXLPlay, log = []; let pk = '';
  const os = V.sample; V.sample = function (c) { os.call(V, c); const pl = P.__play(), h = P.hud(), k = [P.cues().ropeLive, h.ropeLive, h.whole, !!pl.ropeCell, pl.hunter ? pl.hunter.stage : '', !!pl.hudHold, V.phase()].join('|'); if (k !== pk) { log.push(V.rf + ' ' + k); pk = k; } };
  await V.runSynthetic(2, 16.667, 16000, 20); return log;
});
r.forEach((l) => console.log(l)); await b.close();
