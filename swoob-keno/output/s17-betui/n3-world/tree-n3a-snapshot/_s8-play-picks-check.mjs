// With own picks, PLAY must draw at once with THOSE boats (no CLEAR, no scripted picks), keep the picks, and fire shots.
import { createRequire } from 'node:module';
const puppeteer = createRequire(new URL('../package.json', import.meta.url))('puppeteer-core');
import { mkdtemp, rm } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const profile = await mkdtemp(join(tmpdir(), 'swoob-keno-pp-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, args: ['--no-sandbox'] });
let fail = 0;
try {
  for (const [name, vp] of [['phone393', { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true }], ['desktop', { width: 1440, height: 900 }]]) {
    const page = await browser.newPage(); await page.setViewport(vp);
    const errs = []; page.on('pageerror', e => errs.push(String(e)));
    await page.goto(pathToFileURL(process.cwd() + '/preview-s8/keno-s8-motions.html').href, { waitUntil: 'load' });
    await new Promise(r => setTimeout(r, 1200));
    const mine = [2, 7, 13, 19, 26, 31, 38];
    for (const n of mine) { await page.click(`.cell[data-n="${n}"]`); await new Promise(r => setTimeout(r, 120)); }
    await new Promise(r => setTimeout(r, 600));
    const before = await page.evaluate(() => document.querySelectorAll('#board .cell.picked').length);
    await page.click('#play');
    await new Promise(r => setTimeout(r, 1500)); await page.screenshot({ path: `preview-s8/_frames/play_picks_${name}_mid.png` });
    await new Promise(r => setTimeout(r, 6000)); await page.screenshot({ path: `preview-s8/_frames/play_picks_${name}_end.png` });
    const st = await page.evaluate(() => ({ state: window.S8draw.state(), shots: (window.S8draw.log ? window.S8draw.log() : null), cap: document.getElementById('caption').textContent.slice(0, 60),
      picked: document.querySelectorAll('#board .cell.picked').length }));
    const ok = before >= 7 && st.picked >= 7 && !errs.length && /jouw 7 boten|Trekking klaar/.test(st.cap); if (!ok) fail++;
    console.log(ok ? 'PASS' : 'FAIL', name, 'picked before', before, JSON.stringify(st), errs);
    await page.close();
  }
} finally { await browser.close(); await rm(profile, { recursive: true, force: true }); }
process.exit(fail ? 1 : 0);
