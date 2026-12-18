/* fable r2 verifier: (A) ?shotsync=on must raise syncBuilds; (B) pinned+manual page (live() false),
 * viewport re-sized to a new bucket so one-shots queue and drain under synchronous sync() paints:
 * expect no pageerror, building 0, oneShotQueued 0 after settle, syncBuilds 0. */
import puppeteer from 'puppeteer-core';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 5198;
const browser = await puppeteer.launch({ executablePath: CHROME, headless: false, defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 }, args: ['--window-size=1620,980'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function run(query, pinned, resize) {
  const page = await browser.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41${query}`, { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 30000 });
  if (pinned) await page.evaluate(() => { const P = window.SwoobahXLPlay; P.__setManual(true); P.__ghostsVisible(true); P.__pinClock(8000); window.pinDrift(0); });
  await sleep(1500);
  const c0 = await page.evaluate(() => { const c = window.SwoobahXLPlay.__castS41().dispCache; return { built: c.built, building: c.building, queued: c.oneShotQueued, sync: c.syncBuilds, oneShotSync: c.oneShotSync, sliceMax: c.shotSliceMsMax }; });
  if (resize) { for (const w of [1500, 1400, 1300, 1200, 1100]) { await page.setViewport({ width: w, height: 900, deviceScaleFactor: 1 }); await sleep(120); if (pinned) await page.evaluate(() => window.pinDrift(0)); await sleep(400); } }
  await sleep(2500);
  const c1 = await page.evaluate(() => { const c = window.SwoobahXLPlay.__castS41().dispCache; return { built: c.built, building: c.building, queued: c.oneShotQueued, sync: c.syncBuilds, oneShotSync: c.oneShotSync, sliceMax: c.shotSliceMsMax, buildMax: c.shotBuildMsMax }; });
  console.log(`[${query || 'default'} pinned=${pinned} resize=${resize}] before ${JSON.stringify(c0)} after ${JSON.stringify(c1)} pageerrors ${errs.length} ${errs.slice(0,2).join(' | ')}`);
  await page.close();
}
try {
  await run('&shotsync=on', false, true);
  await run('', true, true);
  await run('', false, true);
} finally { await browser.close(); }
