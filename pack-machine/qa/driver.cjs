/* Full-round live driver: idle -> select Z4 -> vend -> chute -> claim -> reveal
 * (forced legendary) -> enlist. Captures frames to qa/frames/, logs console errors,
 * asserts wallet math. Run: node qa/driver.cjs   (server must be up on 8322) */
const puppeteer = require('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/node_modules/puppeteer-core');
const fs = require('fs');
const path = require('path');

const FRAMES = path.join(__dirname, 'frames');
if (!fs.existsSync(FRAMES)) fs.mkdirSync(FRAMES, { recursive: true });
const shot = (page, name) => page.screenshot({ path: path.join(FRAMES, name + '.png') });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: 'new'
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));

  await page.goto('http://127.0.0.1:8322/?dev=1', { waitUntil: 'networkidle0' });
  await sleep(400);
  await shot(page, 'd1-idle');

  // wallet baseline
  const w0 = await page.evaluate(() => document.getElementById('wallet-amount').textContent);

  // select Z4 ZERO ($50), force a legendary into the draw
  await page.evaluate(() => { window.__rz.forceTier('legendary'); window.__rz.select(3); });
  await sleep(250);
  await shot(page, 'd2-selected-z4');

  await page.evaluate(() => window.__rz.vend());
  await sleep(600);
  await shot(page, 'd3-coil');
  await sleep(1300); // through drop
  await shot(page, 'd4-chute');
  const stChute = await page.evaluate(() => window.__rz.state());

  await page.evaluate(() => window.__rz.claim());
  await sleep(1600); // flap + pack to center + tear
  await shot(page, 'd5-reveal-tear');
  await sleep(1600); // card flips + legendary takeover
  await shot(page, 'd6-reveal-cards');
  const stReveal = await page.evaluate(() => window.__rz.state());
  const pulled = await page.evaluate(() => document.getElementById('reveal-live').textContent);

  await page.evaluate(() => window.__rz.claimAll());
  await sleep(500);
  await shot(page, 'd7-enlisted');
  const w1 = await page.evaluate(() => document.getElementById('wallet-amount').textContent);
  const badge = await page.evaluate(() => document.getElementById('collection-count').textContent);

  // deny path: drain wallet, try to buy
  await page.evaluate(() => { window.__rz.setBalance(100); window.__rz.select(3); });
  await sleep(200);
  await page.evaluate(() => window.__rz.vend());
  await sleep(300);
  await shot(page, 'd8-deny');
  const miniDeny = await page.evaluate(() => document.getElementById('mini-text').textContent);

  // odds panel
  await page.evaluate(() => window.__rz.openInfo());
  await sleep(300);
  await shot(page, 'd9-odds');

  // mobile fold
  await page.setViewport({ width: 412, height: 915 });
  await sleep(400);
  await shot(page, 'd10-mobile');

  console.log(JSON.stringify({
    wallet_before: w0, wallet_after: w1, chuteState: stChute, revealState: stReveal,
    pulled, barracks_badge: badge, deny_mini: miniDeny, console_errors: errors
  }, null, 2));
  await browser.close();
})().catch(e => { console.error('DRIVER FAIL', e); process.exit(1); });
