import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { mkdirSync } from 'fs';
const HERE = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(HERE, '..', '..', 'noop.js'));
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SHOTS = join(HERE, 'shots');
mkdirSync(SHOTS, { recursive: true });
const URL = 'http://localhost:5340/?dev=1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function clickByText(page, sel, text) {
  const h = await page.evaluateHandle((sel, text) => {
    return [...document.querySelectorAll(sel)].find((e) => (e.textContent || '').toUpperCase().includes(text.toUpperCase())) || null;
  }, sel, text);
  const el = h.asElement();
  if (!el) throw new Error('no ' + sel + ' :: ' + text);
  await el.click();
  return el;
}
async function shot(page, name) { await page.screenshot({ path: join(SHOTS, name + '.png') }); }

// Read the HUD identity + stage bg during a fight.
function readFightHud(page) {
  return page.evaluate(() => {
    const stage = document.querySelector('.fr-stage');
    const bg = stage ? getComputedStyle(stage).backgroundImage : '';
    const npP2 = document.querySelector('.fr-nameplate-p2 .fr-nameplate-name');
    const npP1 = document.querySelector('.fr-nameplate-p1 .fr-nameplate-name');
    const frames = document.querySelectorAll('.fr-portrait-frame');
    const p2img = frames[1] ? frames[1].querySelector('img') : null;
    const p1img = frames[0] ? frames[0].querySelector('img') : null;
    return {
      bg,
      p1Name: npP1 ? npP1.textContent.trim() : null,
      p2Name: npP2 ? npP2.textContent.trim() : null,
      frameCount: frames.length,
      p2ImgSrc: p2img ? p2img.getAttribute('src') : null,
      p1ImgSrc: p1img ? p1img.getAttribute('src') : null,
      pickbar: !!document.querySelector('.fr-pickbar'),
    };
  });
}

// From a fight/stake, drive random picks until at least one round resolves; capture a mid-fight HUD.
async function playRound(page, tag) {
  let captured = false;
  let clickVerified = false;
  for (let i = 0; i < 16; i++) {
    const hasPick = await page.$('.fr-pickbar');
    if (hasPick) {
      if (!captured) { await shot(page, tag + '-midfight'); captured = true; }
      // random enabled pick
      const before = await page.$('.fr-pickbar');
      await page.evaluate(() => {
        const picks = [...document.querySelectorAll('.fr-pick:not([disabled])')];
        if (picks.length) picks[Math.floor(Math.random() * picks.length)].click();
      });
      await sleep(250);
      const after = await page.$('.fr-pickbar');
      if (before && !after) clickVerified = true; // learning 41: pickbar unmounts after a real click
      await sleep(2300); // resolve window
    } else {
      await sleep(400);
    }
  }
  return { captured, clickVerified };
}

async function run() {
  const results = {};
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: 'new',
    args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox', '--window-size=1600,900'],
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1.25 },
  });
  const page = await browser.newPage();

  // ---- 9a: campaign node 1 (docks) ----
  await page.goto(URL, { waitUntil: 'networkidle2' }); await sleep(400);
  await page.click('.fr-overlay'); await sleep(300);
  await clickByText(page, 'button', 'CONQUEST MAP');
  await page.waitForSelector('.fr-map-node'); await sleep(500);
  // frontier (node 1 on a fresh headless profile)
  await page.click('.fr-map-node.fr-map-frontier');
  await page.waitForSelector('.fr-nodecard'); await sleep(400);
  await shot(page, 'a-stake');
  const stakeCardA = await page.evaluate(() => ({
    node: (document.querySelector('.fr-nodecard-node')?.textContent || '').trim(),
    enemy: (document.querySelector('.fr-nodecard-title')?.textContent || '').trim(),
    pfp: document.querySelector('.fr-nodecard-pfp')?.getAttribute('src') || null,
  }));
  await clickByText(page, 'button', 'FIGHT');
  await sleep(4600); // vsIntro + round banner + fight banner
  const playA = await playRound(page, 'a');
  const hudA = await readFightHud(page);
  results.a = { stakeCardA, playA, hudA };

  // ---- 9b: campaign node 10 (sanctum) via 9x CONQUER NEXT ----
  await page.goto(URL, { waitUntil: 'networkidle2' }); await sleep(400);
  await page.click('.fr-overlay'); await sleep(300);
  await clickByText(page, 'button', 'CONQUEST MAP');
  await page.waitForSelector('.fr-map-node'); await sleep(400);
  for (let i = 0; i < 9; i++) { await clickByText(page, 'button', 'CONQUER NEXT'); await sleep(160); }
  await sleep(500);
  await page.click('.fr-map-node.fr-map-frontier');
  await page.waitForSelector('.fr-nodecard'); await sleep(400);
  await shot(page, 'b-stake');
  const stakeCardB = await page.evaluate(() => ({
    node: (document.querySelector('.fr-nodecard-node')?.textContent || '').trim(),
    enemy: (document.querySelector('.fr-nodecard-title')?.textContent || '').trim(),
    pfp: document.querySelector('.fr-nodecard-pfp')?.getAttribute('src') || null,
  }));
  await clickByText(page, 'button', 'FIGHT');
  await sleep(4600);
  const playB = await playRound(page, 'b');
  const hudB = await readFightHud(page);
  results.b = { stakeCardB, playB, hudB };

  // ---- 9c: quick duel — pick a NON-default arena (bamboo), regression + persistence ----
  // step 1: quick duel, choose bamboo arena
  await page.goto(URL, { waitUntil: 'networkidle2' }); await sleep(400);
  await page.click('.fr-overlay'); await sleep(300);
  await clickByText(page, 'button', 'BRUTE'); // one of the personality plaques -> charSelect
  await page.waitForSelector('.fr-arena-tile'); await sleep(300);
  const arenaPick = await page.evaluate(() => {
    const tiles = [...document.querySelectorAll('.fr-arena-tile')];
    // pick the tile labelled BAMBOO STREAM
    const t = tiles.find((el) => (el.querySelector('.fr-arena-name')?.textContent || '').includes('BAMBOO'));
    if (t) t.click();
    return { count: tiles.length, picked: (t?.querySelector('.fr-arena-name')?.textContent || '').trim() };
  });
  await sleep(200);
  await clickByText(page, 'button', 'CONFIRM');
  await sleep(300);
  await clickByText(page, 'button', 'FIGHT');
  await sleep(4600);
  await playRound(page, 'c-quick');
  const hudC1 = await readFightHud(page);
  await shot(page, 'c-quickduel-cathedral-arena');

  // step 2: reload -> campaign node 1, assert docks (persisted arena NOT used)
  await page.goto(URL, { waitUntil: 'networkidle2' }); await sleep(400);
  await page.click('.fr-overlay'); await sleep(300);
  await clickByText(page, 'button', 'CONQUEST MAP');
  await page.waitForSelector('.fr-map-node'); await sleep(400);
  await page.click('.fr-map-node.fr-map-frontier');
  await page.waitForSelector('.fr-nodecard'); await sleep(300);
  await clickByText(page, 'button', 'FIGHT');
  await sleep(4600);
  await playRound(page, 'c-campaign');
  const hudC2 = await readFightHud(page);

  // step 3: reload -> quick duel again, assert persisted bamboo tile still selected + renders
  await page.goto(URL, { waitUntil: 'networkidle2' }); await sleep(400);
  await page.click('.fr-overlay'); await sleep(300);
  await clickByText(page, 'button', 'BRUTE');
  await page.waitForSelector('.fr-arena-tile'); await sleep(300);
  const persisted = await page.evaluate(() => {
    const sel = document.querySelector('.fr-arena-tile.fr-arena-selected .fr-arena-name');
    return sel ? sel.textContent.trim() : null;
  });
  await clickByText(page, 'button', 'CONFIRM'); await sleep(300);
  await clickByText(page, 'button', 'FIGHT'); await sleep(4600);
  await playRound(page, 'c-quick2');
  const hudC3 = await readFightHud(page);

  results.c = { arenaPick, hudC1_quickBamboo: hudC1, hudC2_campaignDocks: hudC2, persistedTile: persisted, hudC3_quickBambooAgain: hudC3 };

  await browser.close();
  console.log(JSON.stringify(results, null, 2));
  console.log('PROBE-DONE');
}
run().catch((e) => { console.error('PROBE-FAIL', e); process.exit(1); });
