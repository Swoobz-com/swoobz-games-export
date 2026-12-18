// r4c: what sits at the first-paint flake box (x 784-803, y 507-531) on the default page at 1600x900?
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, defaultViewport: { width: 1600, height: 900 } });
const p = await b.newPage();
await p.goto('http://127.0.0.1:5491/boardxl.html', { waitUntil: 'load' });
await p.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady().all', { timeout: 60000 });
const r = await p.evaluate(() => { const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL, pl = P.__play();
  const cv = document.getElementById('screen'), rc = cv.getBoundingClientRect();
  return { canvas: [cv.width, cv.height, rc.left, rc.top], thief: [pl.col, pl.row, B.cellToScreen(pl.col, pl.row)], rope: pl.ropeCell ? [pl.ropeCell, B.cellToScreen(pl.ropeCell[0] !== undefined ? pl.ropeCell[0] : pl.ropeCell.col, pl.ropeCell[1] !== undefined ? pl.ropeCell[1] : pl.ropeCell.row)] : null, cell: B.view.scale }; });
console.log(JSON.stringify(r));
await b.close();
