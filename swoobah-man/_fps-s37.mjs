import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage(); await page.setViewport({ width: 1600, height: 900 });
await page.goto('http://127.0.0.1:' + (process.env.CAM_PORT || 5188) + '/boardxl.html', { waitUntil: 'load' });
await page.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__artReady && window.SwoobahXLPlay.__artReady().all === true', { timeout: 30000 });
await page.keyboard.press('Space'); await new Promise(r => setTimeout(r, 300));
async function measure(label) {
  await page.keyboard.down('ArrowRight');
  const m = await page.evaluate(() => new Promise((resolve) => { const t0 = performance.now(), ts = []; let last = t0; function step(now) { ts.push(now - last); last = now; if (now - t0 < 3000) requestAnimationFrame(step); else resolve(ts.slice(5)); } requestAnimationFrame(step); }));
  await page.keyboard.up('ArrowRight');
  const avg = m.reduce((a, b) => a + b, 0) / m.length, s = [...m].sort((a, b) => a - b);
  console.log(label.padEnd(28), JSON.stringify({ avg_ms: +avg.toFixed(2), p95_ms: +s[Math.floor(s.length * 0.95)].toFixed(2), worst: +s[s.length - 1].toFixed(1), over20: m.filter(x => x > 20).length, n: m.length }));
}
await measure('all on');
await page.keyboard.press('KeyM'); await measure('marks off (pellets+lights)');
await page.keyboard.press('KeyM'); await page.keyboard.press('KeyD'); await measure('drift frozen');
await page.keyboard.press('KeyD');
await page.evaluate(() => window.SwoobahXLPlay.__ghostsVisible(false)); await measure('ghosts hidden');
await page.evaluate(() => window.SwoobahXLPlay.__ghostsVisible(true));
await browser.close();
