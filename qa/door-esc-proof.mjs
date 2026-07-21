/* Single-Escape driver contract with the shoji doors present. Escape at ~600ms (doors possibly
 * mid-slide) must INSTANTLY clear the doors AND the entry to the idle playable game. Then prove the
 * game is live by starting a run. Frame -> frames-doors/d-escape.png. Run from qa/ with serve.mjs on :8178. */
import puppeteer from 'puppeteer-core';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
await page.goto('http://localhost:8178', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 600));           // doors possibly mid-animation
await page.keyboard.press('Escape');                  // SINGLE Escape → clear doors + dismiss entry → idle
await new Promise(r => setTimeout(r, 250));
const afterEsc = await page.evaluate(() => {
  const d = document.getElementById('shoji-doors'); const e = document.getElementById('entry-overlay');
  const help = document.getElementById('help-modal');
  return { doorsHidden: !!(d && d.hidden), entryHidden: !!(e && e.hidden), helpHidden: !!(help && help.hidden) };
});
await page.screenshot({ path: 'frames-doors/d-escape.png' });
// prove the game is PLAYABLE: click START RUN and confirm a round goes live (turn-status appears)
const b = await (await page.$('#btn-action')).boundingBox();
await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
await new Promise(r => setTimeout(r, 900));
const live = await page.evaluate(() => {
  const ts = document.getElementById('turn-status'); const tv = document.getElementById('timer-val');
  return { turnStatusShown: !!(ts && !ts.hidden), timer: tv ? tv.textContent : null };
});
await page.screenshot({ path: 'frames-doors/d-escape-playing.png' });
console.log('after Escape@600ms:', JSON.stringify(afterEsc), '(expect all true)');
console.log('after START RUN   :', JSON.stringify(live), '(expect turnStatusShown:true → game is live)');
await browser.close();
