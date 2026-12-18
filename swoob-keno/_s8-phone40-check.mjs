// Phones must ALWAYS show 40 tiles (even with ?board=24) and hide the BORD toggle; desktop keeps the toggle.
import { createRequire } from 'node:module';
const puppeteer = createRequire(new URL('../package.json', import.meta.url))('puppeteer-core');
import { mkdtemp, rm } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const profile = await mkdtemp(join(tmpdir(), 'swoob-keno-p40-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, args: ['--no-sandbox'] });
const base = pathToFileURL(process.cwd() + '/preview-s8/keno-s8-motions.html').href;
let fail = 0;
try {
  for (const [name, vp, q, want, btnHidden] of [
    ['phone393', { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, '', 40, true],
    ['phone360 ?board=24', { width: 360, height: 780, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, '?board=24', 40, true],
    ['pixel7', { width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true }, '', 40, true],
    ['desktop', { width: 1440, height: 900 }, '', 40, false],
    ['desktop ?board=24', { width: 1440, height: 900 }, '?board=24', 24, false]]) {
    const page = await browser.newPage(); await page.setViewport(vp);
    const errs = []; page.on('pageerror', e => errs.push(String(e)));
    await page.goto(base + q, { waitUntil: 'load' }); await new Promise(r => setTimeout(r, 1200));
    const r = await page.evaluate(() => ({ tiles: document.querySelectorAll('#board > *').length, hidden: document.getElementById('boardsize').hidden }));
    const ok = r.tiles === want && r.hidden === btnHidden && !errs.length; if (!ok) fail++;
    console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(r), errs.length ? errs : '');
    await page.close();
  }
} finally { await browser.close(); await rm(profile, { recursive: true, force: true }); }
process.exit(fail ? 1 : 0);
