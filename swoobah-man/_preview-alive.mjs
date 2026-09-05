/* _preview-alive.mjs — real-render GIF of the aliveness pass (S32): 4 s of canvas frames at 12 fps around the player while
 * the round starts, the thief walks, turns, stops (anticipation, lean, settle, breath) and, if it happens, a tik lands.
 * Writes output/blender/ALIVE.gif. Needs the standing server on 5188. */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--force-device-scale-factor=1'] });
const page = await browser.newPage(); await page.setViewport({ width: 1600, height: 900 });
await page.goto('http://127.0.0.1:5188/boardxl.html', { waitUntil: 'load' });
await page.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', { timeout: 30000 });
await page.keyboard.press('Space'); await new Promise(r => setTimeout(r, 200));
const keys = (async () => {
  const hold = async (k, ms) => { await page.keyboard.down(k); await new Promise(r => setTimeout(r, ms)); await page.keyboard.up(k); };
  await new Promise(r => setTimeout(r, 500)); await hold('ArrowRight', 1100); await new Promise(r => setTimeout(r, 700));
  await hold('ArrowUp', 800); await new Promise(r => setTimeout(r, 600)); await hold('ArrowRight', 500);
})();
const frames = await page.evaluate(() => new Promise((resolve) => {
  const P = window.SwoobahXLPlay, cv = document.querySelector('canvas'), out = [], t0 = performance.now();
  const scr = document.createElement('canvas'); scr.width = 360; scr.height = 300; const g = scr.getContext('2d');
  function step(ts) {
    const p = P.__play(); const xy = window.SwoobahBoardXL.cellToScreen(p.col, p.row);
    if (out.length === 0 || ts - out[out.length - 1].ts >= 83) {
      g.clearRect(0, 0, 360, 300); g.drawImage(cv, xy[0] - 180, xy[1] - 200, 360, 300, 0, 0, 360, 300);
      out.push({ ts, url: scr.toDataURL('image/png') });
    }
    if (ts - t0 < 4200) requestAnimationFrame(step); else resolve(out.map(o => o.url));
  }
  requestAnimationFrame(step);
}));
// drive the walk meanwhile: right, then up, then stop, then right again (the browser keeps rendering during evaluate? no — so we
// script the keys with a second page task started before evaluate)
fs.mkdirSync('output/blender/_alive', { recursive: true });
frames.forEach((u, i) => fs.writeFileSync(`output/blender/_alive/f${String(i).padStart(3, '0')}.png`, Buffer.from(u.split(',')[1], 'base64')));
await keys; console.log('frames', frames.length);
await browser.close();
