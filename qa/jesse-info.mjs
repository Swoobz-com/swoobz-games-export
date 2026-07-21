import puppeteer from 'puppeteer-core';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
await page.goto('http://localhost:8178', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 400));

// find any button/element that looks like an info/help control
const infoSel = await page.evaluate(() => {
  const candidates = Array.from(document.querySelectorAll('button, [role=button], div, span'));
  for (const el of candidates) {
    const txt = (el.textContent || '').trim();
    if (txt === '?' && el.offsetWidth < 60 && el.offsetHeight < 60) {
      el.setAttribute('data-jesse-info', '1');
      return true;
    }
  }
  return false;
});
console.log('found info control:', infoSel);
if (infoSel) {
  const bb = await (await page.$('[data-jesse-info]')).boundingBox();
  await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await new Promise(r => setTimeout(r, 300));
  await page.screenshot({ path: 'frames-assess/jesse-info-modal.png' });
}
await browser.close();
