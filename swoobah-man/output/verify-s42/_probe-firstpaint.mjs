/* VERIFIER: why did the page's first two paints differ? Paint ONE state every 250 ms from the moment
 * __castS41().ready is true, recording the canvas hash, the S38 warm-copy count and the s41 warm-copy
 * count, until the hash has been stable for 6 paints.   node output/verify-s42/_probe-firstpaint.mjs */
import puppeteer from 'puppeteer-core';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.PORT_XL || 5188);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
  args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text'],
  defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
const page = (await browser.pages())[0];
await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41&drawn=on`, { waitUntil: 'load' });
await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 30000 });
await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 60000 });
await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 60000 });
const t0 = Date.now();
await page.evaluate('window.pinDrift(0); window.SwoobahXLPlay.startRound();');
await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
await page.evaluate('window.requestAnimationFrame = function(){ return 0; };');
const paint = () => page.evaluate(() => {
  const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play(); if (!p.ghosts) P.update(16); const g = p.ghosts[0];
  Object.assign(g, { dir: [1, 0], pdir: [0, 1], prog: 0, step: 4, strikeAtMs: -1e9, spookAtMs: -1e9, tauntAtMs: -1e9 }); p.tik = null;
  P.__pinClock(24000);
  const cv = document.getElementById('screen'), c = cv.getContext('2d');
  B.draw(c, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
  P.draw(c);
  const d = c.getImageData(0, 0, cv.width, cv.height).data;
  let h = 2166136261 >>> 0; for (let i = 0; i < d.length; i++) { h ^= d[i]; h = Math.imul(h, 16777619) >>> 0; }
  const S = window.SwoobahCastS41.__sheets().cyan; let warm = 0, want = 0;
  for (const clip in S) for (const skin in S[clip]) { if (clip === 'idle' || clip === 'move') { want++; if (S[clip][skin].warm) warm++; } }
  const wr = P.__warmReady();
  return { hash: h.toString(16), s41warm: warm + '/' + want, s38ghostWarm: wr.ghosts, warmAll: JSON.stringify(wr).slice(0, 120), font: P.__artReady().font, drawn: (P.__s41Drawn(0) || {}).clip };
});
let last = null, stable = 0, n = 0;
while (stable < 6 && n < 40) {
  const r = await paint(); n++;
  console.log(`${String(Date.now() - t0).padStart(5)} ms  paint#${n}  hash ${r.hash}  s41warm ${r.s41warm}  s38ghostWarm ${r.s38ghostWarm}  clip ${r.drawn}  warmReady ${r.warmAll}`);
  stable = r.hash === last ? stable + 1 : 0; last = r.hash;
  await sleep(250);
}
await browser.close();
