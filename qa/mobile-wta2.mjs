import puppeteer from 'puppeteer-core';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const FRAMES = 'C:\\Users\\Erstr\\OneDrive\\Bureaublad\\swoobz-games-export\\swoobz-games-export\\maze-runner\\qa\\frames-assess';

async function run(devName, vp) {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage();
  await page.setViewport(vp);
  await page.goto('http://127.0.0.1:8178', { waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 500));
  const wta = await page.$('#mode-wta');
  const bb = await wta.boundingBox();
  await page.touchscreen.tap(bb.x + bb.width/2, bb.y + bb.height/2);
  await new Promise(r => setTimeout(r, 400));
  await page.screenshot({ path: `${FRAMES}\\mobile-${devName}-wta-lobby-fresh.png` });
  const join = await page.$('#lobby-join');
  const jbb = join ? await join.boundingBox() : null;
  console.log(devName, 'lobby-join bbox:', jbb, 'thumb%:', jbb ? (100*(jbb.y+jbb.height/2)/vp.height).toFixed(1) : null);
  const stake = await page.$('.stake-chip');
  const sbb = stake ? await stake.boundingBox() : null;
  console.log(devName, 'stake-chip bbox:', sbb);
  if (jbb) {
    await page.touchscreen.tap(jbb.x + jbb.width/2, jbb.y + jbb.height/2);
    await new Promise(r => setTimeout(r, 400));
    const joinedText = await page.evaluate(() => document.getElementById('lobby-join')?.textContent);
    console.log(devName, 'after tap join, button text:', joinedText);
    await page.screenshot({ path: `${FRAMES}\\mobile-${devName}-wta-joined.png` });
  }
  await browser.close();
}
await run('pixel7', { width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
await run('iphone14pro', { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
