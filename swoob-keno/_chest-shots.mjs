/* Dense MOTION-SPEC-CHEST state captures.
 * Usage: node _chest-shots.mjs [port=5333] [out=output/shots-chest] */
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const puppeteer = createRequire(new URL('../package.json', import.meta.url))('puppeteer-core');
const port = process.argv[2] || 5333, out = process.argv[3] || 'output/shots-chest';
await mkdir(out, { recursive: true });
const profile = await mkdtemp(join(tmpdir(), 'swoob-keno-chest-shots-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, protocolTimeout: 180000, args: ['--no-sandbox'] });
const views = [
  { name: 'desktop', width: 1440, height: 900, deviceScaleFactor: 1 },
  { name: 'pixel7', width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true },
  { name: 'iphone14pro', width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
];
const specs = [
  { name: 'idle', query: '' },
  { name: 'picked-3', query: '', picks: [0, 12, 27] },
  { name: 'hit-transform-mid', query: '?forceDraw=1,2,3,4,5,6,7,8,9,10', picks: [0], action: 'mid' },
  { name: 'chest-closed', query: '?forceDraw=1,2,3,4,5,6,7,8,9,10', picks: [0], action: 'closed' },
  { name: 'miss-spent', query: '?forceDraw=2,3,4,5,6,7,8,9,10,11', picks: [0], action: 'spent' },
  { name: 'win-open', query: '?forceDraw=1,13,28,2,3,4,5,6,7,8', picks: [0, 12, 27], action: 'win' },
  { name: 'nowin-dim', query: '?forceDraw=1,2,3,4,5,6,7,8,9,10', picks: [0, 12, 27], action: 'nowin' },
];
const metrics = [];
try {
  for (const view of views) {
    for (const spec of specs) {
      const page = await browser.newPage();
      await page.setViewport(view);
      await page.goto(`http://127.0.0.1:${port}/${spec.query}`, { waitUntil: 'networkidle0' });
      await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
      await page.reload({ waitUntil: 'networkidle0' });
      await page.evaluate(() => document.fonts.ready);
      if (spec.picks) {
        const cells = await page.$$('.cell');
        for (const i of spec.picks) await cells[i].click();
      }
      if (spec.action === 'mid') {
        const ready = page.evaluate(() => new Promise(resolve => {
          const cell = document.querySelectorAll('.cell')[0];
          const observer = new MutationObserver(() => {
            if (!cell.classList.contains('hit-transform')) return;
            observer.disconnect();
            setTimeout(resolve, 240);
          });
          observer.observe(cell, { attributes: true });
          document.querySelector('#play').click();
        }));
        await ready;
      } else if (spec.action === 'closed') {
        await page.click('#play');
        await page.waitForFunction(() => { const c = document.querySelector('.cell.has-chest'); return c && !c.classList.contains('hit-transform'); }, { timeout: 6000 });
      } else if (spec.action === 'spent') {
        await page.click('#play');
        await page.waitForSelector('.cell.spent', { timeout: 10000 });
      } else if (spec.action === 'win') {
        await page.click('#play');
        await page.waitForFunction(() => document.querySelectorAll('.chest-open').length === 3 && !document.querySelector('#play').disabled && !document.querySelector('.chest-opening, .raft-glow, .chest-coins, .settled-win'), { timeout: 12000 });
        await page.evaluate(() => document.querySelector('#plate').className = 'plate');
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      } else if (spec.action === 'nowin') {
        await page.click('#play');
        await page.waitForFunction(() => document.querySelector('.cell.settled-nowin') && !document.querySelector('#play').disabled, { timeout: 10000 });
        await page.evaluate(() => document.querySelector('#plate').className = 'plate');
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      }
      const stateMetrics = await page.evaluate(() => ({
        overflowX: document.documentElement.scrollWidth - innerWidth,
        overflowY: document.documentElement.scrollHeight - innerHeight,
        minTarget: Math.min(...[...document.querySelectorAll('.btn,.rankchip,.cell')].filter(n => getComputedStyle(n).display !== 'none').map(n => { const r = n.getBoundingClientRect(); return Math.min(r.width, r.height); })),
      }));
      await page.screenshot({ path: `${out}/${view.name}-${spec.name}.png`, fullPage: false });
      metrics.push({ view: view.name, state: spec.name, ...stateMetrics });
      console.log(view.name, spec.name, JSON.stringify(stateMetrics));
      await page.close();
    }
  }
} finally {
  await browser.close();
  await rm(profile, { recursive: true, force: true });
}
console.log('shots →', out, 'count', metrics.length);
