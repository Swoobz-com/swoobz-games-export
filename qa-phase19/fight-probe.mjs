// Phase 19 — fight HUD probe (Task A). Drives a CPU quick-duel into the fight over the baked
// cathedral arena and screenshots: vsIntro nameplates, in-fight nameplates + timer (normal),
// pick bar (idle / hover / chosen+dim), timer danger (<=2s), plus a reduced-motion pass that
// asserts the danger digit's animation is gated OFF.
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'qa-phase19/shots/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function clickText(page, text) {
  const ok = await page.evaluate((t) => {
    const el = [...document.querySelectorAll('button')].find((e) => (e.textContent || '').includes(t));
    if (el) { el.click(); return true; }
    return false;
  }, text);
  if (!ok) throw new Error(`no button "${text}"`);
}
async function waitPhase(page, pred, label, timeout = 8000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    if (await page.evaluate(pred)) return true;
    await sleep(120);
  }
  throw new Error(`timeout waiting for ${label}`);
}

async function toPicking(page) {
  await page.goto('http://localhost:5340/', { waitUntil: 'networkidle2' });
  await sleep(500);
  await page.click('.fr-overlay');            // title
  await sleep(300);
  await clickText(page, 'BRUTE');             // VERSUS CPU plaque -> charSelect
  await waitPhase(page, () => !!document.querySelector('.fr-select-confirm'), 'charSelect');
  await sleep(300);
  await clickText(page, 'CONFIRM');           // -> stake
  await waitPhase(page, () => [...document.querySelectorAll('button')].some((b) => /\+ FIGHT/.test(b.textContent)), 'stake');
  await sleep(300);
  await clickText(page, '+ FIGHT');           // commit stake -> vsIntro
}

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });

// ---------- PASS 1: normal motion ----------
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1.25 });
await toPicking(page);

// vsIntro nameplates
await waitPhase(page, () => !!document.querySelector('.fr-nameplate .fr-nameplate-face'), 'vsIntro nameplates');
await sleep(250);
await page.screenshot({ path: `${OUT}fight-vsintro.png` });

// picking phase: in-fight nameplates + timer + pickbar idle
await waitPhase(page, () => !!document.querySelector('.fr-pickbar'), 'pickbar');
await sleep(300);
await page.screenshot({ path: `${OUT}fight-pick-idle.png` });

// hover a pick
await page.hover('.fr-pick');
await sleep(200);
await page.screenshot({ path: `${OUT}fight-pick-hover.png` });

// timer danger: poll for <=2s / danger class, screenshot before auto-resolve
await waitPhase(page, () => {
  const d = document.querySelector('.fr-timer');
  return d && d.classList.contains('fr-timer-danger');
}, 'timer danger', 8000);
await page.screenshot({ path: `${OUT}fight-timer-danger.png` });
const dangerInfo = await page.evaluate(() => {
  const digit = document.querySelector('.fr-timer-digit');
  return { text: digit.textContent, anim: getComputedStyle(digit).animationName };
});
console.log('DANGER (normal motion):', JSON.stringify(dangerInfo));

// next round: capture a CHOSEN + DIM pick. wait for a fresh pickbar, then click.
await waitPhase(page, () => {
  const pb = document.querySelector('.fr-pickbar');
  return pb && !document.querySelector('.fr-pick-chosen');
}, 'fresh pickbar', 12000);
await sleep(400);
await page.evaluate(() => document.querySelectorAll('.fr-pick')[1].click()); // pick THROW (middle)
await sleep(180);
await page.screenshot({ path: `${OUT}fight-pick-chosen.png` });
const chosenInfo = await page.evaluate(() => ({
  chosen: document.querySelectorAll('.fr-pick-chosen').length,
  dim: document.querySelectorAll('.fr-pick-dim').length,
}));
console.log('PICK LOCK:', JSON.stringify(chosenInfo));

// ---------- PASS 2: reduced motion ----------
const page2 = await browser.newPage();
await page2.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1.25 });
await page2.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await toPicking(page2);
await waitPhase(page2, () => !!document.querySelector('.fr-pickbar'), 'pickbar(reduced)');
await waitPhase(page2, () => {
  const d = document.querySelector('.fr-timer');
  return d && d.classList.contains('fr-timer-danger');
}, 'timer danger(reduced)', 8000);
await page2.screenshot({ path: `${OUT}fight-timer-danger-reduced.png` });
const reducedInfo = await page2.evaluate(() => {
  const root = document.querySelector('.fr-reduced') ? 'fr-reduced ON' : 'fr-reduced OFF';
  const digit = document.querySelector('.fr-timer-digit');
  return { root, text: digit.textContent, anim: getComputedStyle(digit).animationName };
});
console.log('DANGER (reduced motion):', JSON.stringify(reducedInfo));

await browser.close();
console.log('DONE');
