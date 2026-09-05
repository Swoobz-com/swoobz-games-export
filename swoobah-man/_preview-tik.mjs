/* _preview-tik.mjs — real-render proof of the ghost TIK strike (S32): three canvas snapshots at 120 / 480 / 900 ms
 * into a tik (dive, strike, return), taken INSIDE the page at rAF time so they are exact frames, cropped around the
 * player. Writes output/blender/TIK-FRAMES.png. Needs the standing server on 5188. Not a gate: a picture for Tim. */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--force-device-scale-factor=1'] });
const page = await browser.newPage(); await page.setViewport({ width: 1600, height: 900 });
await page.goto('http://127.0.0.1:5188/boardxl.html', { waitUntil: 'load' });
await page.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', { timeout: 30000 });
await page.keyboard.press('Space'); await new Promise(r => setTimeout(r, 300));
const dirs = ['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown']; let k = 0; await page.keyboard.down(dirs[0]);
let t0 = Date.now(), lastSwitch = Date.now(), got = null;
while (Date.now() - t0 < 100000 && !got) {
  await new Promise(r => setTimeout(r, 25));
  const st = await page.evaluate(() => { const P = window.SwoobahXLPlay, p = P.__play(); return { tik: !!p.tik, running: P.roundRunning() }; });
  if (!st.running) { await page.keyboard.up(dirs[k % 4]); await page.keyboard.press('Space'); await new Promise(r => setTimeout(r, 300)); await page.keyboard.down(dirs[k % 4]); }
  if (Date.now() - lastSwitch > 2200) { await page.keyboard.up(dirs[k % 4]); k++; await page.keyboard.down(dirs[k % 4]); lastSwitch = Date.now(); }
  if (st.tik) {
    got = await page.evaluate(() => new Promise((resolve) => {
      const P = window.SwoobahXLPlay, marks = [60, 260, 520, 780], out = [];
      const cv = document.querySelector('canvas');
      function step() {
        const p = P.__play(); if (!p.tik) { resolve(out); return; }
        const t = p.clockMs - p.tik.atMs;
        if (out.length < marks.length && t >= marks[out.length]) {
          const xy = window.SwoobahBoardXL.cellToScreen(p.col, p.row);
          out.push({ t: Math.round(t), url: cv.toDataURL('image/png'), px: xy, cw: cv.width, ch: cv.height, rect: cv.getBoundingClientRect().toJSON() });
        }
        if (out.length >= marks.length) resolve(out); else requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }));
  }
}
if (!got || !got.length) { console.log('no tik captured'); await browser.close(); process.exit(1); }
got.forEach((f, i) => fs.writeFileSync(`output/blender/_tik-${i}.png`, Buffer.from(f.url.split(',')[1], 'base64')));
fs.writeFileSync('output/blender/_tik-meta.json', JSON.stringify(got.map(f => ({ t: f.t, px: f.px, cw: f.cw, ch: f.ch, rect: f.rect }))));
console.log('captured', got.map(f => f.t));
await browser.close();
