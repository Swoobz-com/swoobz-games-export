// WIRE WAVE 3 live-drive: sora-yari->node1, thorn-warden->node3, hollow-pale->node4.
// Per node (fresh localStorage each): conquer up to the frontier, fight, probe that the enemy's
// OWN character <video>s mount+play, verify p2 nameplate name, money moves across a settled match.
// Model: qa-boss/wire2-drive.mjs + n4-drive.mjs.
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { mkdirSync } from 'fs';
const HERE = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(HERE, '..', '..', 'noop.js'));
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SHOTS = join(HERE, 'wire3-shots');
mkdirSync(SHOTS, { recursive: true });
const URL = 'http://localhost:5340/?dev=1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function clickByText(page, sel, text) {
  const h = await page.evaluateHandle((sel, text) => [...document.querySelectorAll(sel)]
    .find((e) => (e.textContent || '').toUpperCase().includes(text.toUpperCase())) || null, sel, text);
  const el = h.asElement();
  if (!el) throw new Error('no ' + sel + ' :: ' + text);
  await el.click();
  return el;
}
const shot = (page, name) => page.screenshot({ path: join(SHOTS, name + '.png') });
function probe(page) {
  return page.evaluate(() => {
    const vids = [...document.querySelectorAll('video')].map((v) => ({
      src: (v.currentSrc || v.src || '').split('/assets/')[1] || '',
      playing: !v.paused && !v.ended && v.readyState >= 2, w: v.videoWidth,
    }));
    const np = document.querySelector('.fr-nameplate-p2 .fr-nameplate-name');
    return { vids, p2Name: np ? np.textContent.trim() : null };
  });
}
function bal(page) {
  return page.evaluate(() => {
    const m = document.body.textContent.match(/\$\s?([\d,]+\.\d\d)/);
    return m ? m[1] : null;
  });
}
function outcome(page) {
  return page.evaluate(() => { const m = document.body.textContent.match(/(VICTORY|DEFEAT|WIN|LOSS|CONQUERED)/i); return m ? m[0].toUpperCase() : null; });
}

async function driveNode(page, conquers, nodeName, clipPrefix, tag) {
  await page.goto(URL, { waitUntil: 'networkidle2' });
  await page.evaluate(() => localStorage.clear());
  await page.goto(URL, { waitUntil: 'networkidle2' });
  await sleep(1200);
  const bStart = await bal(page);
  await clickByText(page, 'button', 'PRESS TO BEGIN');
  await sleep(1200);
  await clickByText(page, 'button', 'CONQUEST');
  await sleep(1500);
  for (let i = 0; i < conquers; i++) { try { await clickByText(page, 'button', 'CONQUER NEXT'); } catch (e) {} await sleep(700); }
  await sleep(700);
  await shot(page, tag + '-map');
  await clickByText(page, 'button', nodeName);
  await sleep(900);
  await shot(page, tag + '-nodecard');
  await clickByText(page, 'button', 'FIGHT');
  await sleep(3500);
  await shot(page, tag + '-intro');
  const probes = []; let settled = false;
  for (let i = 0; i < 44 && !settled; i++) {
    if (await page.$('.fr-pickbar')) {
      probes.push(await probe(page));
      await page.evaluate(() => { const p = [...document.querySelectorAll('.fr-pick:not([disabled])')]; if (p.length) p[Math.floor(Math.random() * p.length)].click(); });
      await sleep(2600);
      if (probes.length === 2) await shot(page, tag + '-midfight');
    } else {
      const oc = await outcome(page);
      if (oc && !(await page.$('.fr-pickbar'))) { settled = true; break; }
      await sleep(1500);
    }
  }
  await shot(page, tag + '-end');
  const bEnd = await bal(page); const oc = await outcome(page);
  const srcs = [...new Set(probes.flatMap((p) => p.vids.map((v) => v.src).filter(Boolean)))];
  const ownSrcs = srcs.filter((s) => s.includes('characters/' + clipPrefix + '/'));
  const names = [...new Set(probes.map((p) => p.p2Name).filter(Boolean))];
  console.log('=== ' + tag + ' ' + nodeName + ' ===');
  console.log('  p2 names:', JSON.stringify(names));
  console.log('  OWN clip srcs played:', JSON.stringify(ownSrcs));
  console.log('  all srcs:', JSON.stringify(srcs));
  console.log('  balance:', bStart, '->', bEnd, '| outcome:', oc);
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--window-size=1360,900', '--mute-audio'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1360, height: 860 });
  await driveNode(page, 0, 'KUROHAMA DOCKS', 'sora-yari', 'n1');
  await driveNode(page, 2, 'WHISPERING BAMBOO', 'thorn-warden', 'n3');
  await driveNode(page, 3, 'SNOWFANG PASS', 'hollow-pale', 'n4');
  await browser.close();
})();
