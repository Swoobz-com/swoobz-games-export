// Follow-up probe: does the entry screen's <960px stacked layout (cine 34vh + full panel) survive a
// LANDSCAPE mobile viewport where total height is only ~393-412px? (predicted overflow risk — the
// panel alone runs ~580-600px of content in the portrait math). Real Chrome, no Escape — let the entry
// screen render as a first-time visitor would see it.
import puppeteer from 'puppeteer-core';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL = 'http://127.0.0.1:8305';
const OUT = 'C:\\Users\\Erstr\\OneDrive\\Bureaublad\\swoobz-games-export\\swoobz-games-export\\maze-runner\\qa\\fleet-r13\\mobile';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const DEVICES = [
  { name: 'pixel7-landscape', width: 915, height: 412, dsf: 2.625 },
  { name: 'iphone14pro-landscape', width: 852, height: 393, dsf: 3 },
];

for (const dev of DEVICES) {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage();
  await page.setViewport({ width: dev.width, height: dev.height, deviceScaleFactor: dev.dsf, isMobile: true, hasTouch: true });
  await page.goto(URL, { waitUntil: 'load' });
  await sleep(2200);
  await page.screenshot({ path: `${OUT}\\${dev.name}-00-entry-landscape.png` });
  const info = await page.evaluate(() => {
    const shell = document.querySelector('.entry-shell');
    const cine = document.getElementById('entry-cine');
    const panel = document.querySelector('.entry-panel');
    const cta = document.getElementById('entry-start');
    const diff = document.querySelector('.entry-diff');
    const skipRow = document.getElementById('entry-skip-row');
    const r = (el) => el ? (({ top, bottom, left, right, height, width }) => ({ top, bottom, left, right, height, width }))(el.getBoundingClientRect()) : null;
    return {
      viewportH: window.innerHeight, viewportW: window.innerWidth,
      shellDisplay: shell ? getComputedStyle(shell).gridTemplateColumns : null,
      shell: r(shell), cine: r(cine), panel: r(panel), cta: r(cta), diff: r(diff), skipRow: r(skipRow),
      overlayOverflowCS: getComputedStyle(document.getElementById('entry-overlay')).overflow,
    };
  });
  console.log(dev.name, JSON.stringify(info, null, 2));
  await browser.close();
}
