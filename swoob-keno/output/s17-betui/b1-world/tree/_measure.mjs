// Height budget audit: per-element heights at rest and after 3 picks. node _measure.mjs [port]
import { createRequire } from 'node:module';
const puppeteer = createRequire(new URL('../package.json', import.meta.url))('puppeteer-core');
const port = process.argv[2] || 5330;
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const views = [{ name: 'desktop', width: 1440, height: 900, dpr: 1, mobile: false }, { name: 'pixel7', width: 412, height: 915, dpr: 2.625, mobile: true }];
const probe = () => {
  const h = s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return +r.height.toFixed(1); };
  const cs = getComputedStyle(document.documentElement);
  return { inner: innerHeight, scroll: document.documentElement.scrollHeight, chromeVar: cs.getPropertyValue('--chrome-h').trim(),
    marquee: h('.marquee'), stage: h('.stage'), stageWrap: h('.stage-wrap'), hint: h('.ladder-hint'), ladder: h('.ladder'), cap: h('.ladder-cap'), controls: h('.controls'), money: h('.money'), cabinet: h('.cabinet'), cell: h('.cell'),
    lucky: h('#lucky'), luckyDisplay: getComputedStyle(document.querySelector('#lucky')).display, gapCab: getComputedStyle(document.querySelector('.cabinet')).rowGap, padCab: getComputedStyle(document.querySelector('.cabinet')).paddingTop };
};
for (const v of views) {
  const page = await browser.newPage();
  await page.setViewport({ width: v.width, height: v.height, deviceScaleFactor: v.dpr, isMobile: v.mobile, hasTouch: v.mobile });
  await page.goto(`http://localhost:${port}/`, { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
  console.log(v.name, 'REST  ', JSON.stringify(await page.evaluate(probe)));
  const cells = await page.$$('.cell'); for (const i of [0, 12, 27]) await cells[i].click();
  console.log(v.name, 'PICKED', JSON.stringify(await page.evaluate(probe)));
  await page.close();
}
await browser.close();
