// r4a: debug the synthetic cash-out walker (vlib __VCASH)
import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const LIB = readFileSync(new URL('./vlib.js', import.meta.url), 'utf8');
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox'] });
const p = await b.newPage(); await p.evaluateOnNewDocument(LIB); await p.setViewport({ width: 1600, height: 900 });
await p.goto('http://127.0.0.1:5481/boardxl.html', { waitUntil: 'networkidle0' });
await p.waitForFunction('window.BOARD_XL_READY===true && window.SwoobahXLPlay.__artReady().all === true', { timeout: 90000 });
const r = await p.evaluate(async () => {
  const V = window.__V; V.install(); window.__VCASH = true; const P = window.SwoobahXLPlay, log = [];
  const os = V.sample; V.sample = function (c) { os.call(V, c); if (V.rf % 150 === 0) { const pl = P.__play(), h = P.hud(); log.push([V.rf, V.phase(), pl.eatCalls, JSON.stringify(P.ropeCell()), h && h.ropeLive, P.playerCell().join(','), pl.dir && pl.dir.join(','), pl.hunter && pl.hunter.stage]); } };
  const res = await V.runSynthetic(8, 16.667, 2500, 10);
  return { res, log };
});
console.log(JSON.stringify(r.res)); r.log.forEach((l) => console.log(JSON.stringify(l)));
await b.close();
