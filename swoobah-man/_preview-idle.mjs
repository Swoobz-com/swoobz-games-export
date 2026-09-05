/* _preview-idle.mjs — real-render capture of the thief's IDLE BREAK (S32 R1): park him, wait for the look-around, snapshot
 * canvas frames at 12 fps around him for 2 s from the moment __playerClip() reports idle_break. Writes output/blender/IDLE-BREAK.gif. */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--force-device-scale-factor=1'] });
const page = await browser.newPage(); await page.setViewport({ width: 1600, height: 900 });
await page.goto('http://127.0.0.1:5188/boardxl.html', { waitUntil: 'load' });
await page.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', { timeout: 30000 });
await page.keyboard.press('Space'); await new Promise(r => setTimeout(r, 200));
await page.keyboard.down('ArrowRight'); await new Promise(r => setTimeout(r, 400)); await page.keyboard.up('ArrowRight');
const frames = await page.evaluate(() => new Promise((resolve) => {
  const P = window.SwoobahXLPlay, cv = document.querySelector('canvas'), out = []; let started = null;
  const scr = document.createElement('canvas'); scr.width = 320; scr.height = 300; const g = scr.getContext('2d');
  const t0 = performance.now();
  function step(ts) {
    const p = P.__play(); const xy = window.SwoobahBoardXL.cellToScreen(p.col, p.row); const cl = P.__playerClip();
    if (started === null && cl && cl.clip === 'idle_break') started = ts;
    if (started !== null && (out.length === 0 || ts - out[out.length - 1].ts >= 83)) {
      g.clearRect(0, 0, 320, 300); g.drawImage(cv, xy[0] - 160, xy[1] - 210, 320, 300, 0, 0, 320, 300);
      out.push({ ts, url: scr.toDataURL('image/png') });
    }
    if ((started === null && ts - t0 < 12000) || (started !== null && ts - started < 1700)) requestAnimationFrame(step); else resolve(out.map(o => o.url));
  }
  requestAnimationFrame(step);
}));
fs.mkdirSync('output/blender/_idle', { recursive: true });
frames.forEach((u, i) => fs.writeFileSync(`output/blender/_idle/f${String(i).padStart(3, '0')}.png`, Buffer.from(u.split(',')[1], 'base64')));
console.log('frames', frames.length);
await browser.close();
