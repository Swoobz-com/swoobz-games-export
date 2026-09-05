import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage(); await page.setViewport({ width: 1600, height: 900 });
await page.goto('http://127.0.0.1:5188/boardxl.html', { waitUntil: 'load' });
await page.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', { timeout: 30000 });
await page.keyboard.press('Space'); await new Promise(r => setTimeout(r, 300));
const dirs = ['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown']; let k = 0; await page.keyboard.down(dirs[0]);
let t0 = Date.now(), done = false, lastSwitch = Date.now();
while (Date.now() - t0 < 100000 && !done) {
  await new Promise(r => setTimeout(r, 30));
  const st = await page.evaluate(() => { const P = window.SwoobahXLPlay, p = P.__play(); return { tik: p.tik, running: P.roundRunning() }; });
  if (!st.running) { await page.keyboard.up(dirs[k % 4]); await page.keyboard.press('Space'); await new Promise(r => setTimeout(r, 300)); await page.keyboard.down(dirs[k % 4]); }
  if (Date.now() - lastSwitch > 2200) { await page.keyboard.up(dirs[k % 4]); k++; await page.keyboard.down(dirs[k % 4]); lastSwitch = Date.now(); }
  if (st.tik) {
    for (let k = 0; k < 8; k++) {
      const s = await page.evaluate(() => { const P = window.SwoobahXLPlay, p = P.__play(); const g = p.tik ? P.__ghostScreen(p.tik.ghost) : null; const xy = window.SwoobahBoardXL.cellToScreen(p.col, p.row); return { t: p.tik ? p.clockMs - p.tik.atMs : -1, ghost: g && [Math.round(g.x), Math.round(g.y), g.strike, +g.lift.toFixed(2), g.dir], player: [Math.round(xy[0]), Math.round(xy[1])], from: p.tik && p.tik.from.map(Math.round) }; });
      console.log(JSON.stringify(s)); await new Promise(r => setTimeout(r, 150));
    }
    done = true;
  }
}
await browser.close();
