// NODE 4 live-drive: HOLLOW PALE wired as node-4 enemy (SNOWFANG PASS).
// Verifies: p2 nameplate = HOLLOW PALE, character <video> srcs actually playing
// hollow-pale/*.webm, mid-fight screenshots VIEWED, money moves to the cent across a settled match.
// Model: qa-boss/wire2-drive.mjs (session-5, eclipse/LK). Node 4 = plain x1.92, roundsToWin 2, no defense.
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { mkdirSync } from 'fs';
const HERE = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(HERE, '..', '..', 'noop.js'));
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SHOTS = join(HERE, 'n4-shots');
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
const shot = (page, name) => page.screenshot({ path: join(SHOTS, name + '.png') });

function probeVideos(page) {
  return page.evaluate(() => {
    const vids = [...document.querySelectorAll('video')].map((v) => ({
      src: (v.currentSrc || v.src || '').split('/assets/')[1] || (v.currentSrc || v.src),
      playing: !v.paused && !v.ended && v.readyState >= 2,
      w: v.videoWidth,
    }));
    const npP2 = document.querySelector('.fr-nameplate-p2 .fr-nameplate-name');
    return { vids, p2Name: npP2 ? npP2.textContent.trim() : null };
  });
}
function readBalance(page) {
  return page.evaluate(() => {
    const el = document.querySelector('.fr-balance, .fr-wallet, [class*="balance"]');
    if (el) { const m = el.textContent.match(/([\d,]+\.\d\d)/); if (m) return m[1]; }
    const m2 = document.body.textContent.match(/\$\s?([\d,]+\.\d\d)/);
    return m2 ? m2[1] : null;
  });
}
function readOutcome(page) {
  return page.evaluate(() => {
    const m = document.body.textContent.match(/(VICTORY|DEFEAT|WIN|LOSS|CONQUERED)/i);
    return m ? m[0].toUpperCase() : null;
  });
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--window-size=1360,900', '--mute-audio'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1360, height: 860 });

  await page.goto(URL, { waitUntil: 'networkidle2' });
  await page.evaluate(() => localStorage.clear());
  await page.goto(URL, { waitUntil: 'networkidle2' });
  await sleep(1200);
  const balStart = await readBalance(page);
  await clickByText(page, 'button', 'PRESS TO BEGIN');
  await sleep(1200);
  await clickByText(page, 'button', 'CONQUEST');
  await sleep(1500);
  // beat nodes 1,2,3 -> node 4 (SNOWFANG PASS) becomes the clickable frontier
  for (let i = 0; i < 3; i++) { await clickByText(page, 'button', 'CONQUER NEXT'); await sleep(700); }
  await sleep(800);
  await shot(page, 'n4-map');

  await clickByText(page, 'button', 'SNOWFANG PASS');
  await sleep(900);
  await shot(page, 'n4-nodecard');
  await clickByText(page, 'button', 'FIGHT');
  await sleep(3500);
  await shot(page, 'n4-intro');

  const probes = [];
  let settled = false;
  for (let i = 0; i < 44 && !settled; i++) {
    const hasPick = await page.$('.fr-pickbar');
    if (hasPick) {
      probes.push(await probeVideos(page));
      await page.evaluate(() => {
        const picks = [...document.querySelectorAll('.fr-pick:not([disabled])')];
        if (picks.length) picks[Math.floor(Math.random() * picks.length)].click();
      });
      await sleep(2600);
      if (probes.length === 2) await shot(page, 'n4-midfight');
    } else {
      const oc = await readOutcome(page);
      if (oc && !(await page.$('.fr-pickbar'))) { settled = true; break; }
      await sleep(1500);
    }
  }
  await shot(page, 'n4-end');
  const balAfter = await readBalance(page);
  const outcome = await readOutcome(page);

  // dedupe probe video srcs across the fight
  const allSrcs = [...new Set(probes.flatMap((p) => p.vids.map((v) => v.src)))];
  const hollowSrcs = allSrcs.filter((s) => /characters\/hollow-pale\//.test(s));
  const p2Names = [...new Set(probes.map((p) => p.p2Name).filter(Boolean))];
  console.log('=== NODE 4 HOLLOW PALE DRIVE ===');
  console.log('p2 nameplate names seen:', JSON.stringify(p2Names));
  console.log('hollow-pale video srcs played:', JSON.stringify(hollowSrcs, null, 1));
  console.log('ALL video srcs:', JSON.stringify(allSrcs, null, 1));
  console.log('balance:', balStart, '->', balAfter, '| outcome:', outcome);
  console.log('EXPECT (stake auto ' + (outcome || '?') + '): x1.92 node -> win nets +stake*0.92, loss nets -stake');
  await browser.close();
})();
