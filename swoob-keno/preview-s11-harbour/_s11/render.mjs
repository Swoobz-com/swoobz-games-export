// S11 harbour · real renders of THIS folder's game (node serve.mjs 5341 must be up). Usage: node _s11/render.mjs <tag> [layout ...]
// States per layout: idle (fresh load) · picks (7 boats placed through the programmatic click path, idle 1.5 s) · result
// (the same 7 picks played with the DEV seed lastHit → 3 hits, frozen 2.5 s after the round state is 'settled', chests open).
// Output: renders/<tag>/<layout>-<state>.png (full device pixels). Read-only on the game.
import { createRequire } from 'node:module';
import { mkdtemp, rm, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = dirname(dirname(fileURLToPath(import.meta.url)));
const puppeteer = createRequire(join(HERE, '..', '..', 'package.json'))('puppeteer-core');
const PORT = +(process.env.KENO_S11_PORT || 5341);
const SEED = '8669e90226c24f161a939dae8470861a222eddb835b2fc34215ba26011b91249', PICKS = [2, 7, 13, 19, 26, 31, 38];
const VIEWS = {
  d1920: { width: 1920, height: 1080, deviceScaleFactor: 1 }, d1440: { width: 1440, height: 900, deviceScaleFactor: 1 },
  pixel7: { width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true }, iphone14pro: { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const [tag, ...only] = process.argv.slice(2);
const out = join(HERE, 'renders', tag); await mkdir(out, { recursive: true });
const profile = await mkdtemp(join(tmpdir(), 'keno-s11-render-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, args: ['--no-sandbox', '--hide-scrollbars'] });
try {
  for (const name of (only.length ? only : Object.keys(VIEWS))) {
    const page = await browser.newPage(); await page.setViewport(VIEWS[name]);
    const load = async () => { await page.goto(`http://localhost:${PORT}/index.html?serverSeeds=${SEED}&clientSeed=int-c1`, { waitUntil: 'networkidle0' });
      await page.waitForFunction(() => document.documentElement.dataset.roundState === 'idle' && /^(spine|procedural|procedural-fallback)$/.test(document.documentElement.dataset.rig || ''), { timeout: 30000 });
      await page.evaluate(() => document.fonts.ready); await sleep(1500); };
    await load(); await page.screenshot({ path: join(out, `${name}-idle.png`) });
    await page.evaluate(p => p.forEach(i => document.querySelector(`#board .cell[data-index="${i}"]`).click()), PICKS); await sleep(1500);
    await page.screenshot({ path: join(out, `${name}-picks.png`) });
    await page.evaluate(() => document.querySelector('#play').click());
    await page.waitForFunction(() => document.documentElement.dataset.roundState !== 'idle', { timeout: 10000 }).catch(() => {});
    await page.waitForFunction(() => document.documentElement.dataset.roundState === 'settled', { timeout: 60000 });
    await sleep(2500); await page.screenshot({ path: join(out, `${name}-result.png`) });
    const bg = await page.evaluate(() => getComputedStyle(document.querySelector('.ground')).backgroundImage.slice(0, 160));
    console.log(name, 'ok', bg);
    await page.close();
  }
} finally { await browser.close(); await rm(profile, { recursive: true, force: true }); }
