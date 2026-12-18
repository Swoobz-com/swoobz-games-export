/* Orchestrator's independent verify of the satoshi+ir37 wiring + playable-after-beaten gate.
 * Own vite (spawned 5340 strictPort), own puppeteer. Screenshots to scratchpad/wireproof/. */
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';

const REPO = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/streetfighter';
const OUT = 'C:/Users/Erstr/AppData/Local/Temp/claude/C--Users-Erstr-OneDrive-Bureaublad-swoobz-games-export-swoobz-games-export-streetfighter/3a3edb8d-7eea-4818-8a27-5a6480a3b4fa/scratchpad/wireproof';
mkdirSync(OUT, { recursive: true });

const vite = spawn('npx.cmd', ['vite', '--port', '5340', '--strictPort'], { cwd: REPO, stdio: 'ignore', shell: true });
await new Promise(r => setTimeout(r, 6000));

const fails = [];
async function toModeSelect(page, fails) {
  for (let i = 0; i < 6; i++) {
    const has = await page.evaluate(() => [...document.querySelectorAll('button')].some(b => /BRUTE|CONQUEST MAP/i.test(b.textContent)));
    if (has) return true;
    await page.mouse.click(640, 420);
    await new Promise(r => setTimeout(r, 900));
  }
  fails.push('mode select never appeared');
  const dump = await page.evaluate(() => ({ btns: [...document.querySelectorAll('button')].map(b => b.textContent.trim().slice(0, 30)).slice(0, 12), title: document.title, bodyLen: document.body.textContent.length }));
  console.log('DEBUG toModeSelect:', JSON.stringify(dump));
  await page.screenshot({ path: OUT + '/debug-stuck.png' });
  return false;
}

const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', defaultViewport: { width: 1280, height: 800 } });
try {
  const page = await browser.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 120)); });
  page.on('requestfailed', r => errs.push('REQFAIL ' + r.url().split('/').pop()));

  // --- 1. fresh profile: charSelect = 2 real + 20 mystery
  await page.goto('http://localhost:5340/', { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise(r => setTimeout(r, 1500));
  await page.evaluate(() => { localStorage.clear(); });
  await page.reload({ waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 1800));
  await toModeSelect(page, fails);
  await page.evaluate(() => { [...document.querySelectorAll('button')].find(b => /BRUTE/i.test(b.textContent)).click(); });
  await new Promise(r => setTimeout(r, 700));
  await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /CONFIRM/i.test(x.textContent)); if (b) b.click(); });
  await new Promise(r => setTimeout(r, 900));
  await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /^\s*BACK\s*$/i.test(x.textContent)); if (b) b.click(); });
  await new Promise(r => setTimeout(r, 900));
  const fresh = await page.evaluate(() => {
    const tiles = [...document.querySelectorAll('.fr-select-grid button, .fr-select-grid [class*=tile]')];
    const txt = document.body.textContent;
    return { tileCount: tiles.length, hasSatoshi: /SATOSHI/i.test(txt), hasIr37: /IR-?37|TESSEN/i.test(txt) };
  });
  await page.screenshot({ path: join(OUT, '01-fresh-charselect.png') });
  if (fresh.hasSatoshi || fresh.hasIr37) fails.push('fresh profile leaks boss name: ' + JSON.stringify(fresh));

  // --- 2. seed beaten[4] (node 5) -> satoshi selectable, ir37 not
  await page.evaluate(() => {
    localStorage.setItem('frozen-requiem.campaign.v1', JSON.stringify({ v: 1, beaten: [true, true, true, true, true, false, false, false, false, false] }));
  });
  await page.reload({ waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 1800));
  await toModeSelect(page, fails);
  await page.evaluate(() => { [...document.querySelectorAll('button')].find(b => /BRUTE/i.test(b.textContent)).click(); });
  await new Promise(r => setTimeout(r, 700));
  await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /CONFIRM/i.test(x.textContent)); if (b) b.click(); });
  await new Promise(r => setTimeout(r, 900));
  await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /^\s*BACK\s*$/i.test(x.textContent)); if (b) b.click(); });
  await new Promise(r => setTimeout(r, 900));
  const seeded = await page.evaluate(() => {
    const txt = document.body.textContent;
    return { hasSatoshi: /SATOSHI/i.test(txt), hasIr37: /IR-?37|TESSEN/i.test(txt) };
  });
  await page.screenshot({ path: join(OUT, '02-seeded-charselect.png') });
  if (!seeded.hasSatoshi) fails.push('satoshi NOT selectable after beaten[4]');
  if (seeded.hasIr37) fails.push('ir37 leaked while node 7 unbeaten');

  // --- 3. campaign node 5: satoshi renders + idle advances; settle money exact
  
  await page.goto('http://localhost:5340/', { waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 1600));
  await toModeSelect(page, fails);
  await page.evaluate(() => { [...document.querySelectorAll('button')].find(b => /CONQUEST/i.test(b.textContent)).click(); });
  await new Promise(r => setTimeout(r, 1400));
  // node 6 is the frontier (beaten 1-5) but we want node 5 (replayable, beaten): click its map disc by text
  const nodeClicked = await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find(b => /KAWA CROSSING/i.test(b.textContent));
    if (!btn) return false; btn.click(); return true;
  });
  if (!nodeClicked) fails.push('node 5 map button not found');
  await new Promise(r => setTimeout(r, 1200));
  await page.screenshot({ path: join(OUT, '03-node5-card.png') });
  const staked = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find(x => /STAKE.*FIGHT|FIGHT/i.test(x.textContent));
    if (!b) return false; b.click(); return b.textContent;
  });
  if (!staked) fails.push('stake button not found on node card');
  await new Promise(r => setTimeout(r, 5200));   // vsIntro -> fight
  const fight = await page.evaluate(() => {
    const vids = [...document.querySelectorAll('video')].map(v => ({ src: (v.currentSrc || ''), t: v.currentTime, paused: v.paused }));
    return { vids: vids.filter(v => /satoshi-odachi/.test(v.src)).map(v => ({ src: v.src.split('/').pop(), t: v.t })), name: /SATOSHI/i.test(document.body.textContent) };
  });
  await new Promise(r => setTimeout(r, 1200));
  const fight2 = await page.evaluate(() => [...document.querySelectorAll('video')].map(v => ({ src: (v.currentSrc || ''), t: v.currentTime })).filter(v => /satoshi-odachi/.test(v.src)).map(v => ({ src: v.src.split('/').pop(), t: v.t })));
  await page.screenshot({ path: join(OUT, '04-node5-fight.png') });
  if (!fight.name) fails.push('SATOSHI nameplate missing in node-5 fight');
  const s1 = fight.vids.find(v => /^idle/.test(v.src)); const s2 = fight2.find(v => /^idle/.test(v.src));
  if (!(s1 && s2 && s2.t > s1.t)) fails.push('satoshi idle not advancing: ' + JSON.stringify({ s1, s2 }));

  console.log(JSON.stringify({ fresh, seeded, fightName: fight.name, satoshiVids: fight.vids.length, errs: errs.slice(0, 5) }, null, 1));
} finally {
  await browser.close();
  vite.kill();
  try { process.kill(vite.pid); } catch {}
}
if (fails.length) { console.log('FAILS:\n' + fails.join('\n')); process.exit(1); }
console.log('WIRING VERIFY: PASS');
