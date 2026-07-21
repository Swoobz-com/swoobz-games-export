import puppeteer from 'puppeteer-core';
const CHROME = String.raw`C:\Program Files\Google\Chrome\Application\chrome.exe`;
const FRAMES = String.raw`C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\maze-runner\qa\frames-assess`;

async function run(devName, vp) {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage();
  await page.setViewport(vp);
  await page.goto('http://127.0.0.1:8178', { waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 400));
  const b = await page.$('#btn-action');
  const bb = await b.boundingBox();
  await page.touchscreen.tap(bb.x + bb.width/2, bb.y + bb.height/2);
  // wait until turn-status shows "YOUR TURN"
  for (let i = 0; i < 150; i++) {
    await new Promise(r => setTimeout(r, 100));
    const s = await page.evaluate(() => document.getElementById('turn-status')?.textContent || '');
    if (/YOUR TURN/i.test(s)) break;
  }
  await new Promise(r => setTimeout(r, 150));
  const rects = await page.evaluate(() => {
    function r(id) { const el = document.getElementById(id); if (!el) return null; const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, right: b.right, bottom: b.bottom }; }
    return { mult: r('hud-mult'), status: r('turn-status'), timer: r('hud-timer') };
  });
  function overlap(a, b) {
    if (!a || !b) return null;
    return !(a.right < b.x || b.right < a.x || a.bottom < b.y || b.bottom < a.y);
  }
  console.log(devName, JSON.stringify(rects));
  console.log(devName, 'mult<->status overlap:', overlap(rects.mult, rects.status));
  console.log(devName, 'status<->timer overlap:', overlap(rects.status, rects.timer));
  await page.screenshot({ path: `${FRAMES}\\mobile-${devName}-hud-overlap.png` });
  await browser.close();
}
await run('pixel7', { width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
await run('iphone14pro', { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
