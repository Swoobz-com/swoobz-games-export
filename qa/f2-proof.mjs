// F2 proof: (a) fairness (i) opens pre-round for a fresh player, (b) negative cash-out reads as loss.
import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: 'new' });
const page = await browser.newPage();
await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
await page.goto('http://localhost:8178', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 700)); await page.keyboard.press('Escape'); await new Promise(r => setTimeout(r, 300));

// (a) fairness (i) pre-round
await page.click('#rail-fair-info');
await new Promise(r => setTimeout(r, 400));
const fair = await page.evaluate(() => {
  const m = document.getElementById('fair-modal');
  return { open: !(m.hidden), hash: document.getElementById('fair-hash').textContent, seed: document.getElementById('fair-seed').textContent };
});
console.log('FAIR-PRE-ROUND:', JSON.stringify(fair));
await page.screenshot({ path: 'frames-f2/fair-preround.png' });
await page.keyboard.press('Escape'); await new Promise(r => setTimeout(r, 300));

// (b) follow -> early cash -> negative banner
const btn = () => page.evaluate(() => (document.getElementById('btn-action')?.textContent || '').trim());
await page.click('#btn-action'); // START RUN
const t0 = Date.now();
let done = false;
while (Date.now() - t0 < 90000 && !done) {
  await new Promise(r => setTimeout(r, 250));
  const t = await btn();
  if (/TAP A GLOWING/i.test(t)) {
    // click a PROVEN (follow) tile if one exists, else any glowing tile
    const p = await page.evaluate(() => {
      const S = null; // no debug hook; tap geometrically: click center of the active row band
      return true;
    });
    const box = await (await page.$('#maze')).boundingBox();
    // active row sits roughly mid-canvas; sweep taps across the row until state changes
    for (const fx of [0.32, 0.45, 0.58, 0.71, 0.84]) {
      await page.mouse.click(box.x + box.width * fx, box.y + box.height * 0.475);
      await new Promise(r => setTimeout(r, 350));
      const t2 = await btn();
      if (!/TAP A GLOWING/i.test(t2)) break;
    }
  } else if (/CASH OUT/i.test(t)) {
    await page.click('#btn-action'); // cash immediately (likely 0.96x if we followed)
    await new Promise(r => setTimeout(r, 2600));
    const b = await page.evaluate(() => {
      const el = document.getElementById('banner');
      return { hidden: el.hidden, cls: el.className, kicker: document.getElementById('banner-kicker').textContent,
               amt: document.getElementById('banner-amt').textContent, recHidden: document.getElementById('banner-record')?.hidden };
    });
    console.log('CASH-BANNER:', JSON.stringify(b));
    await page.screenshot({ path: 'frames-f2/cash-banner.png' });
    done = true;
  } else if (/PLAY AGAIN|RUN THE MAZE|START/i.test(t)) {
    const bn = await page.evaluate(() => !document.getElementById('banner').hidden);
    if (bn) { // busted before cashing; log and finish
      const b = await page.evaluate(() => ({ cls: document.getElementById('banner').className, kicker: document.getElementById('banner-kicker').textContent, amt: document.getElementById('banner-amt').textContent, recHidden: document.getElementById('banner-record')?.hidden }));
      console.log('BUST-BANNER:', JSON.stringify(b));
      await page.screenshot({ path: 'frames-f2/bust-banner.png' });
      done = true;
    }
  }
}
await browser.close();
console.log('done');
