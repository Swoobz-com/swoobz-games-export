/* Real-render capture with a settled-state assertion.
 *   node _shot.mjs [port=5330] [outdir=output/shots]
 * Every settled screenshot waits on game.js' data-round-state signal. A missing signal throws,
 * closes Chrome, removes the %TEMP% profile and exits non-zero. */
import { createRequire } from 'node:module';
const puppeteer = createRequire(new URL('../package.json', import.meta.url))('puppeteer-core');
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const port = process.argv[2] || 5330;
const out = process.argv[3] || 'output/shots';
const SETTLE_TIMEOUT_MS = 12000;
const DRAW_CAPTURE_DELAY_MS = 1200;
await mkdir(out, { recursive: true });
const profile = await mkdtemp(join(tmpdir(), 'swoob-keno-shot-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, args: ['--no-sandbox'] });
const views = [
  { name: 'desktop', width: 1440, height: 900, dpr: 1, mobile: false },
  { name: 'pixel7', width: 412, height: 915, dpr: 2.625, mobile: true },
  { name: 'iphone14pro', width: 390, height: 844, dpr: 3, mobile: true, safe: 34 },
  { name: 'phone393', width: 393, height: 852, dpr: 3, mobile: true, safe: 34 },
  { name: 'iphone14pro-small', width: 390, height: 745, dpr: 3, mobile: true, safe: 34 },
  { name: 'pixel7-small', width: 412, height: 788, dpr: 2.625, mobile: true },
];

try {
  for (const v of views) {
    const page = await browser.newPage();
    try {
      await page.setViewport({ width: v.width, height: v.height, deviceScaleFactor: v.dpr, isMobile: v.mobile, hasTouch: v.mobile });
      await page.goto(`http://localhost:${port}/?forceDraw=1,13,28,2,3,4,5,6,7,8`, { waitUntil: 'networkidle0' });
      await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
      await page.reload({ waitUntil: 'networkidle0' });
      await page.evaluate(() => document.fonts.ready);
      if (v.safe) await page.evaluate(safe => document.documentElement.style.setProperty('--safe-b', `${safe}px`), v.safe);
      const overflowY = () => page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      const ovRest = await overflowY();
      await page.screenshot({ path: `${out}/${v.name}-idle.png` });
      const cells = await page.$$('.cell');
      for (const index of [0, 12, 27]) await cells[index].click();
      const ovPicked = await overflowY();
      await page.screenshot({ path: `${out}/${v.name}-picked.png` });
      await page.click('#play');
      await page.waitForFunction(() => document.documentElement.dataset.roundState === 'drawing', { timeout: 3000 });
      await new Promise(resolve => setTimeout(resolve, DRAW_CAPTURE_DELAY_MS));
      await page.screenshot({ path: `${out}/${v.name}-drawing.png` });
      await page.waitForFunction(() => document.documentElement.dataset.roundState === 'settled' && document.documentElement.dataset.roundSettled === '0', { timeout: SETTLE_TIMEOUT_MS });
      const signal = await page.evaluate(() => ({ state: document.documentElement.dataset.roundState, nonce: document.documentElement.dataset.roundSettled }));
      if (signal.state !== 'settled' || signal.nonce !== '0') throw new Error(`${v.name}: invalid settle signal ${JSON.stringify(signal)}`);
      await page.screenshot({ path: `${out}/${v.name}-settled.png` });
      const measured = await page.evaluate(() => {
        const rect = selector => document.querySelector(selector).getBoundingClientRect();
        const targets = [...document.querySelectorAll('.btn, .rankchip, .cell')].filter(button => {
          const style = getComputedStyle(button), box = button.getBoundingClientRect();
          return style.display !== 'none' && style.visibility !== 'hidden' && box.width > 0 && box.height > 0;
        });
        return {
          overflowX: document.documentElement.scrollWidth - innerWidth,
          overflowSettled: document.documentElement.scrollHeight - innerHeight,
          cellH: +rect('.cell').height.toFixed(1),
          minBtn: Math.min(...targets.map(button => Math.min(button.getBoundingClientRect().width, button.getBoundingClientRect().height))).toFixed(1),
          settleSignal: `${document.documentElement.dataset.roundState}:${document.documentElement.dataset.roundSettled}`,
        };
      });
      if (ovRest !== 0 || ovPicked !== 0 || measured.overflowX !== 0 || measured.overflowSettled !== 0 || Number(measured.minBtn) < 44) {
        throw new Error(`${v.name}: render assertions failed ${JSON.stringify({ ovRest, ovPicked, ...measured })}`);
      }
      /* S7: TURBO on + AUTO popover open — every run control is a >= 44 px target and stays on screen */
      await page.click('#turbo');
      await page.click('#auto');
      await new Promise(resolve => setTimeout(resolve, 250));
      await page.screenshot({ path: `${out}/${v.name}-auto.png` });
      const run = await page.evaluate(() => {
        const nodes = [...document.querySelectorAll('#turbo, #auto, #autoConfig select, #autoConfig .check')];
        const boxes = nodes.map(n => n.getBoundingClientRect());
        return {
          minRunTarget: Math.min(...boxes.map(b => Math.min(b.width, b.height))).toFixed(1),
          runOnScreen: boxes.every(b => b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight),
          configOpen: !document.querySelector('#autoConfig').hidden,
        };
      });
      if (Number(run.minRunTarget) < 44 || !run.runOnScreen || !run.configOpen) throw new Error(`${v.name}: run-control assertions failed ${JSON.stringify(run)}`);
      /* S7: a turbo autoplay run in flight — STOP + the n / N · net pill are visible, then STOP ends the run */
      await page.select('#autoRounds', '10');
      await page.select('#autoLoss', '25');
      await page.click('#play');
      await new Promise(resolve => setTimeout(resolve, 1600));
      await page.screenshot({ path: `${out}/${v.name}-autorun.png` });
      const live = await page.evaluate(() => {
        const pill = document.querySelector('#autoState'), stop = document.querySelector('#play');
        const pb = pill.getBoundingClientRect(), sb = stop.getBoundingClientRect();
        const hit = document.elementFromPoint(sb.x + sb.width / 2, sb.y + sb.height / 2);
        return { stopText: stop.textContent, stopReachable: hit === stop || stop.contains(hit), pill: pill.textContent, pillVisible: !pill.hidden && getComputedStyle(pill).display !== 'none' && pb.width > 0 && pb.top >= 0 && pb.bottom <= innerHeight };
      });
      if (!/STOP/.test(live.stopText) || !live.stopReachable || !live.pillVisible || !/\d+\/10/.test(live.pill)) throw new Error(`${v.name}: autoplay run assertions failed ${JSON.stringify(live)}`);
      await page.click('#play');
      await page.waitForFunction(() => /AUTO/.test(document.querySelector('#status').textContent) && !document.querySelector('#play').textContent.includes('STOP'), { timeout: SETTLE_TIMEOUT_MS });
      console.log(v.name, JSON.stringify({ ovRest, ovPicked, ...measured, ...run, autorun: live.pill }));
    } finally {
      await page.close();
    }
  }
  console.log('shots →', out);
} finally {
  await browser.close();
  await rm(profile, { recursive: true, force: true });
}
