/* Capture exact numeral crops against the lit plank/chest state.
 * visible = cream glyph + top bevel + warm cast shadow; background = numeral hidden. */
import { createRequire } from 'node:module';
const puppeteer = createRequire(new URL('../package.json', import.meta.url))('puppeteer-core');
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const port = process.argv[2] || 5333, out = process.argv[3] || 'output/chest-contrast';
await mkdir(out, { recursive: true });
const profile = await mkdtemp(join(tmpdir(), 'swoob-keno-contrast-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, protocolTimeout: 120000, args: ['--no-sandbox'] });
const views = [
  { name: 'desktop', width: 1440, height: 900, deviceScaleFactor: 2 },
  { name: 'pixel7', width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true },
  { name: 'iphone14pro', width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
];
try {
  for (const view of views) {
    const page = await browser.newPage();
    await page.setViewport(view);
    await page.goto(`http://127.0.0.1:${port}/?forceDraw=13,1,2,3,4,5,6,7,8,9`, { waitUntil: 'networkidle0' });
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    await page.reload({ waitUntil: 'networkidle0' });
    await page.evaluate(() => document.fonts.ready);
    await (await page.$$('.cell'))[12].click();
    await page.click('#play');
    await page.waitForFunction(() => { const cell = document.querySelectorAll('.cell')[12]; return cell.classList.contains('has-chest') && !cell.classList.contains('hit-transform'); }, { timeout: 8000 });
    await page.addStyleTag({ content: 'html.gfx .board,html.gfx .chest,html.gfx .chest-shadow{animation-play-state:paused!important}' });
    const cell = (await page.$$('.cell'))[12];
    await cell.screenshot({ path: `${out}/${view.name}-visible.png` });
    await page.addStyleTag({ content: 'html.gfx .cell-number{visibility:hidden!important}' });
    await cell.screenshot({ path: `${out}/${view.name}-background.png` });
    await page.close();
  }
} finally {
  await browser.close();
  await rm(profile, { recursive: true, force: true });
}
console.log('contrast crops →', out);
