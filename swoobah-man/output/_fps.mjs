import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: false, args: ['--no-sandbox', '--window-size=1600,900'] });
const page = await browser.newPage(); await page.setViewport({ width: 1600, height: 900 });
await page.goto('http://127.0.0.1:5188/boardxl.html', { waitUntil: 'load' });
await page.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', { timeout: 30000 });
await page.keyboard.press('Space'); await new Promise(r => setTimeout(r, 300)); await page.keyboard.down('ArrowRight');
const m = await page.evaluate(() => new Promise((resolve) => {
  const t0 = performance.now(), ts = []; let last = t0;
  function step(now) { ts.push(now - last); last = now; if (now - t0 < 4000) requestAnimationFrame(step); else resolve(ts.slice(5)); }
  requestAnimationFrame(step);
}));
await page.keyboard.up('ArrowRight');
const avg = m.reduce((a, b) => a + b, 0) / m.length, sorted = [...m].sort((a, b) => a - b), p95 = sorted[Math.floor(sorted.length * 0.95)], mx = sorted[sorted.length - 1];
console.log(JSON.stringify({ frames: m.length, avg_ms: +avg.toFixed(2), fps: +(1000 / avg).toFixed(1), p95_ms: +p95.toFixed(2), worst_ms: +mx.toFixed(2), long_frames_over_20ms: m.filter(x => x > 20).length }));
await browser.close();
