import { createRequire } from 'node:module';
const puppeteer = createRequire(new URL('../package.json', import.meta.url))('puppeteer-core');
import { mkdtemp, rm } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
const profile = await mkdtemp(join(tmpdir(), 'swoob-keno-s8c-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, args: ['--no-sandbox'] });
const url = pathToFileURL(process.cwd() + '/preview-s8/keno-s8-motions.html').href;
try {
  for (const [name, vp] of [['desktop', { width: 1440, height: 900, deviceScaleFactor: 1 }], ['phone393', { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true }]]) {
    const page = await browser.newPage(); await page.setViewport(vp);
    const errs = []; page.on('pageerror', e => errs.push(String(e))); page.on('requestfailed', r => errs.push('reqfail ' + r.url().slice(0, 60)));
    await page.goto(url, { waitUntil: 'load' }); await new Promise(r => setTimeout(r, 1500));
    await page.screenshot({ path: `preview-s8/_frames_v4/clean_${name}.png` });
    console.log(name, 'errors:', errs.length ? errs : 'none', 'animations:', await page.evaluate(() => document.getAnimations().length));
    await page.close();
  }
} finally { await browser.close(); await rm(profile, { recursive: true, force: true }); }
