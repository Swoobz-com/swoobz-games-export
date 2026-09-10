/* S45 orchestrator probe: how many requestAnimationFrame callbacks does boardxl.html run per
 * display frame during play, and does the count grow over the round? Records (performance.now, ts)
 * of EVERY rAF callback from the page for 12 s of live play; groups by identical `ts` (one vsync).
 *   node tools/s45/_probe-ticks.mjs [s38|s41] [port] [4x]
 * `4x` = CDP Emulation.setCPUThrottlingRate {rate:4} applied BEFORE navigation (S45 throttle
 * proxy). Under throttle a vsync may be missed, so callbacks/vsync must read <= 1.00, never above.
 */
import puppeteer from 'puppeteer-core';
import { spawn } from 'node:child_process';
const CAST = process.argv[2] || 's38', PORT = Number(process.argv[3] || 5187);
const THROTTLE = process.argv[4] === '4x' ? 4 : 1;
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const srv = spawn('node', ['serve.mjs', String(PORT)], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 800));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
  defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 }, args: ['--window-size=1620,980'] });
try {
  const page = (await browser.pages())[0] || await browser.newPage(); await page.bringToFront();
  await page.evaluateOnNewDocument(() => {
    const o = window.requestAnimationFrame.bind(window);
    const log = window.__tk = { now: [], ts: [], dots: [] };
    window.requestAnimationFrame = cb => o(ts => { log.now.push(performance.now()); log.ts.push(ts);
      try { log.dots.push(window.SwoobahXLPlay ? window.SwoobahXLPlay.roundState().dotsEaten : -1); } catch (e) { log.dots.push(-2); }
      return cb(ts); });
  });
  if (THROTTLE > 1) {
    const cdp = await page.target().createCDPSession();
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
    console.log(`cpu throttle rate ${THROTTLE} applied before navigation`);
  }
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=${CAST}`, { waitUntil: 'load' }); await page.bringToFront();
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 30000 });
  await page.evaluate(() => { window.__tk.now.length = 0; window.__tk.ts.length = 0; window.__tk.dots.length = 0; });
  await page.evaluate(() => window.SwoobahXLPlay.startRound());
  await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
  await page.evaluate(() => { const P = window.SwoobahXLPlay, seq = ['right','down','right','up','left','down','right','right','up']; let k = 0;
    window.__steer = setInterval(() => { if (!P.roundRunning()) return; const pl = P.__play(); if (pl.stalled || !pl.dir) P.setWant(seq[k++ % seq.length]); }, 150); });
  await new Promise(r => setTimeout(r, 12000));
  const r = await page.evaluate(() => { clearInterval(window.__steer); return window.__tk; });
  const t0 = r.now[0]; const perSec = [];
  for (let s = 0; s < 12; s++) {
    const idx = []; for (let i = 0; i < r.now.length; i++) if (r.now[i] - t0 >= s * 1000 && r.now[i] - t0 < (s + 1) * 1000) idx.push(i);
    const distinct = new Set(idx.map(i => r.ts[i])).size;
    perSec.push({ sec: s, callbacks: idx.length, vsyncs: distinct, perFrame: distinct ? +(idx.length / distinct).toFixed(2) : 0, dots: idx.length ? r.dots[idx[idx.length - 1]] : null });
  }
  console.table(perSec);
} finally { await browser.close(); srv.kill(); }
