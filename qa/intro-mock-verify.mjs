// One-off: verify the intro-cinematic MOCKUP v2 (scratchpad html) plays its beats.
// Not part of the game QA suite. Screenshots land in the scratchpad preview folder.
import puppeteer from 'puppeteer-core';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const DIR = 'C:/Users/Erstr/AppData/Local/Temp/claude/C--Users-Erstr-OneDrive-Bureaublad-swoobz-games-export/b6b42a83-6ec1-4c25-a97c-4818b0d35013/scratchpad/preview';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
await page.goto('file:///' + DIR + '/intro-mockup.html', { waitUntil: 'load' });
await page.click('#replay');
const stamps = [[3600,'v3-trapline'],[4700,'v3-dropping'],[5900,'v3-shaft'],[8100,'v3-landing'],[12300,'v3-dialog'],[15800,'v3-floor']];
let prev = 0;
for (const [t, name] of stamps) {
  await new Promise(r => setTimeout(r, t - prev)); prev = t;
  await page.screenshot({ path: `${DIR}/shot-${name}.png` });
}
await browser.close();
console.log('captured', stamps.length, 'frames');
