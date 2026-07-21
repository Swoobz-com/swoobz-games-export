import puppeteer from 'puppeteer-core';
const CHROME = String.raw`C:\Program Files\Google\Chrome\Application\chrome.exe`;

async function run() {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
  await page.goto('http://127.0.0.1:8178', { waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 600));
  await page.keyboard.press('Escape');
  await new Promise(r => setTimeout(r, 200));

  // measure tap -> action button text change latency (START RUN tap)
  const b = await page.$('#btn-action');
  const bb = await b.boundingBox();
  const t0 = Date.now();
  await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2);
  let dt1 = null;
  for (let i = 0; i < 100; i++) {
    const txt = await page.evaluate(() => document.getElementById('btn-action')?.textContent || '');
    if (!/START RUN/i.test(txt)) { dt1 = Date.now() - t0; break; }
    await new Promise(r => setTimeout(r, 5));
  }
  console.log('tap START RUN -> action-btn text change:', dt1, 'ms');

  // wait for a tile tap opportunity and measure tap -> visible state change (turn-status or action-btn text)
  for (let i = 0; i < 200; i++) {
    const txt = await page.evaluate(() => document.getElementById('btn-action')?.textContent || '');
    if (/TAP A GLOWING/i.test(txt)) break;
    await new Promise(r => setTimeout(r, 100));
  }
  const canvasBB = await (await page.$('#maze')).boundingBox();
  const t1 = Date.now();
  await page.touchscreen.tap(canvasBB.x + canvasBB.width * 0.5, canvasBB.y + canvasBB.height * 0.4);
  let dt2 = null;
  for (let i = 0; i < 100; i++) {
    const txt = await page.evaluate(() => document.getElementById('btn-action')?.textContent || '');
    if (!/TAP A GLOWING/i.test(txt)) { dt2 = Date.now() - t1; break; }
    await new Promise(r => setTimeout(r, 5));
  }
  console.log('tap tile -> action-btn text change:', dt2, 'ms');

  await browser.close();
}
await run();
