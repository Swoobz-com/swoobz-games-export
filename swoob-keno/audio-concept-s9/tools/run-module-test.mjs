// M3c runner (usage: node run-module-test.mjs ["?v1|?v2"] [autoplay-policy]): file:// module-test.html, wait for the pre-gesture probe, a REAL first tap on #tap, then a real click on #checks.
import { createRequire } from 'node:module';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const ROOT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export';
const puppeteer = createRequire(ROOT + '/package.json')('puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PAGE = 'file:///' + ROOT + '/swoob-keno/audio-concept-s9/module-test.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const variants = (process.argv[2] || '?bedfmt=opus|?bedfmt=aac|?|?music=b').split('|');
const policy = process.argv[3] || 'no-user-gesture-required';
let browser, prof;
try {
  prof = await mkdtemp(join(tmpdir(), 'keno-m3c-'));
  browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', userDataDir: prof,
    args: ['--autoplay-policy=' + policy, '--no-first-run', '--no-default-browser-check'] });
  for (const v of variants) {
    const page = await browser.newPage(); const errs = []; const reqFail = [];
    page.on('pageerror', e => errs.push(String(e))); page.on('requestfailed', r => reqFail.push(r.url()));
    await page.goto(PAGE + v, { waitUntil: 'load' });
    const t0 = Date.now();
    while (!(await page.evaluate(() => !!window.__kenoPre)) && Date.now() - t0 < 20000) await sleep(100);
    const pre = await page.evaluate(() => window.__kenoPre);
    await page.click('#tap'); await sleep(900);
    await page.click('#checks');
    const t1 = Date.now();
    while (!(await page.evaluate(() => !!window.__kenoChecks)) && Date.now() - t1 < 60000) await sleep(200);
    const out = await page.evaluate(() => window.__kenoChecks || []);
    const packs = await page.evaluate(() => window.KenoAudio.state().packsLoaded);
    const rows = out.filter(r => !/^rms /.test(r.check));
    const fail = rows.filter(r => !r.pass);
    console.log(`\n=== ${v} (policy ${policy}) : ${rows.length - fail.length}/${rows.length} PASS · packs ${JSON.stringify(packs)} · pageerrors ${errs.length} · reqfail ${reqFail.length}`);
    console.log('pre-probe', JSON.stringify(pre));
    rows.filter(r => /^(M3c|S11b)/.test(r.check)).forEach(r => console.log((r.pass ? 'PASS ' : 'FAIL ') + r.check + ' :: ' + r.detail));
    fail.filter(r => !/^(M3c|S11b)/.test(r.check)).forEach(r => console.log('FAIL ' + r.check + ' :: ' + r.detail));
    errs.forEach(e => console.log('pageerror', e));
    await page.close();
  }
} finally {
  if (browser) await browser.close().catch(() => {});
  if (prof) await rm(prof, { recursive: true, force: true }).catch(() => {});
}
