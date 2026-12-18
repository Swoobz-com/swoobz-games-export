// vprobe-scale.mjs (verotty): on-screen scale of a sprite frame (128 px file box) at desktop and phone, from the game's own cellPx
import puppeteer from 'puppeteer-core';
const VPS = { desktop: { width: 1600, height: 900, deviceScaleFactor: 1 }, phone: { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } };
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-first-run', '--no-sandbox'] });
for (const [n, vp] of Object.entries(VPS)) {
  const page = await browser.newPage(); await page.setViewport(vp);
  await page.goto('http://localhost:5871/boardxl.html', { waitUntil: 'load' });
  await page.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', { timeout: 60000, polling: 100 });
  await new Promise((r) => setTimeout(r, 1500));
  const r = await page.evaluate("(() => { const B = window.SwoobahBoardXL; const cv = document.getElementById('screen'); const out = { canvas: [cv.width, cv.height], css: [Math.round(cv.getBoundingClientRect().width), Math.round(cv.getBoundingClientRect().height)], dpr: window.devicePixelRatio, keys: Object.keys(B).filter((k) => /cell|view|scale|zoom|pt|px/i.test(k)) }; try { out.cellPx = [[10, 10], [28, 14], [50, 20]].map((c) => B.cellSize(c[0], c[1])); } catch (e) { out.err = String(e); } return out; })()");
  console.log(n, JSON.stringify(r)); await page.close();
}
await browser.close();
