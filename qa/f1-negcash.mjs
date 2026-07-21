// F1 proof (b): a NEGATIVE-profit cash-out must render the banner amount as "-0.04", never "+-0.04".
// Path to a negative profit: in round 1 section 0 You act LAST, so a proven (emerald) tile already
// exists. FOLLOW it (rawMult stays 1.0), then cash out -> displayMult 0.965x -> payout 0.96 on a 1.00
// bet -> profit -0.04. We drive it for real by pixel-sampling the emerald proven tile and tapping it.
import puppeteer from 'puppeteer-core';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = 'frames-f1';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setViewport({ width: 1180, height: 780, deviceScaleFactor: 1.5 });
await page.goto('http://127.0.0.1:8178', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 600)); await page.keyboard.press('Escape'); await new Promise(r => setTimeout(r, 300));

const btnText = () => page.evaluate(() => (document.getElementById('btn-action')?.textContent || '').trim());
async function clickSel(sel) { const h = await page.$(sel); const b = h && await h.boundingBox(); if (b) await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); }
// find the greenest (emerald proven) column in the active-row band, return CSS fraction across the canvas
const greenFrac = () => page.evaluate(() => {
  const cv = document.getElementById('maze'); const ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const y0 = Math.floor(H * 0.40), bandH = Math.floor(H * 0.20);
  const d = ctx.getImageData(0, y0, W, bandH).data;
  const score = new Float64Array(W);
  for (let j = 0; j < bandH; j++) for (let x = 0; x < W; x++) {
    const i = (j * W + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2];
    if (g > 110 && g > r + 40 && g > b + 25) score[x] += (g - Math.max(r, b));
  }
  let bestX = -1, best = 0, total = 0;
  for (let x = 0; x < W; x++) { total += score[x]; if (score[x] > best) { best = score[x]; bestX = x; } }
  return { frac: bestX >= 0 ? bestX / W : -1, best, total };
});
async function tapFrac(frac) { const b = await (await page.$('#maze')).boundingBox(); await page.mouse.click(b.x + b.width * frac, b.y + b.height * 0.5); }

function multFromBtn(t) { const m = t.match(/([0-9]+\.[0-9]+)x/); return m ? parseFloat(m[1]) : null; }

let followed = false, banked = false, result = null;
await clickSel('#btn-action');  // START RUN
for (let i = 0; i < 400 && !banked; i++) {
  await new Promise(r => setTimeout(r, 120));
  const t = await btnText();
  if (!followed && /TAP A GLOWING/i.test(t)) {
    const g = await greenFrac();
    if (g.frac >= 0 && g.best > 40) {           // a proven emerald tile is on the active row -> FOLLOW it
      await tapFrac(g.frac); followed = true;
      console.log('followed at frac', g.frac.toFixed(3), 'green-score', g.best.toFixed(0));
      await new Promise(r => setTimeout(r, 200));
    }
  } else if (followed && /CASH OUT/i.test(t)) {
    const mult = multFromBtn(t);
    if (mult != null && mult <= 1.0) {           // rawMult stayed 1.0 -> cashing here yields negative profit
      await page.screenshot({ path: OUT + '/negcash-button.png' });
      console.log('cash button:', t);
      await clickSel('#btn-action');             // CASH OUT
      // wait through the win-beat for the banner
      for (let k = 0; k < 30; k++) {
        await new Promise(r => setTimeout(r, 120));
        const shown = await page.evaluate(() => { const b = document.getElementById('banner'); return b && !b.hidden; });
        if (shown) break;
      }
      await new Promise(r => setTimeout(r, 250));
      result = await page.evaluate(() => ({
        amt: document.getElementById('banner-amt')?.textContent || '',
        kicker: document.getElementById('banner-kicker')?.textContent || '',
        sub: document.getElementById('banner-sub')?.textContent || '',
      }));
      await page.screenshot({ path: OUT + '/negcash-banner.png' });
      banked = true;
    } else {
      // we accidentally pioneered (mult>1) — abort this attempt, restart on next START/PLAY AGAIN
      followed = false;
    }
  } else if (/START RUN|PLAY AGAIN|BACK TO LOBBY/i.test(t)) {
    followed = false; await clickSel('#btn-action');   // died / stopped -> new round, try again
  }
}
// cross-check the exact string logic against the real money module in the live page
const logic = await page.evaluate(() => {
  const M = window.MazeMath;
  const profit = -4;                                   // 0.96 payout on a 1.00 bet
  return {
    formatMoney_neg: M.formatMoney(profit),
    fixed_expr: (profit >= 0 ? '+' : '') + M.formatMoney(profit),
    old_buggy_expr: '+' + M.formatMoney(profit),
  };
});
console.log('BANNER RESULT:', JSON.stringify(result));
console.log('LOGIC CHECK :', JSON.stringify(logic));
await browser.close();
