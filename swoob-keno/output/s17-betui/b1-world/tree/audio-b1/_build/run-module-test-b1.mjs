// B1 runner for audio-concept-s9/module-test.html (UNCHANGED page), over http (fetch() cannot read file://, so the S10 file:// runner
// audio-concept-s9/tools/run-module-test.mjs cannot load the B1 files). Same steps as that runner: load, wait for the pre-gesture
// probe, a REAL first tap on #tap, then a real click on #checks. Added: every request is recorded, split into before / after the tap.
// usage: node run-module-test-b1.mjs <port> ["?bedfmt=opus|?bedfmt=aac|?|?music=b"] [out.json]
import { createRequire } from 'node:module';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const ROOT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export';
const puppeteer = createRequire(ROOT + '/package.json')('puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = process.argv[2] || '5455';
const PAGE = `http://127.0.0.1:${PORT}/audio-concept-s9/module-test.html`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const variants = (process.argv[3] || '?bedfmt=opus|?bedfmt=aac|?|?music=b').split('|');
const OUT = process.argv[4];
let browser, prof; const all = [];
try {
  prof = await mkdtemp(join(tmpdir(), 'keno-b1-'));
  browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', userDataDir: prof,
    args: ['--autoplay-policy=no-user-gesture-required', '--no-first-run', '--no-default-browser-check'] });
  for (const v of variants) {
    const page = await browser.newPage(); const errs = []; const reqs = []; let tapped = false;
    await page.setCacheEnabled(false);
    page.on('pageerror', e => errs.push(String(e)));
    page.on('requestfinished', async r => { const res = r.response(); let n = 0; try { n = (await res.buffer()).length; } catch {} reqs.push({ url: r.url().replace(/^https?:\/\/[^/]+/, ''), bytes: n, afterTap: tapped }); });
    await page.goto(PAGE + v, { waitUntil: 'load' });
    const t0 = Date.now();
    while (!(await page.evaluate(() => !!window.__kenoPre)) && Date.now() - t0 < 20000) await sleep(100);
    const pre = await page.evaluate(() => window.__kenoPre);
    // B1 pre-gesture check (the page's own M3c-1 probe waits for data that B1 no longer loads before a gesture): a cannon fired now must be
    // silent, nothing may start, the output stays 0 and no file is requested; read 400 ms later
    const preCue = await page.evaluate(() => { KenoAudio.anchor(performance.now()); return KenoAudio.playCannon().status(); });
    await sleep(400);
    const preState = await page.evaluate(() => ({ data: KenoAudio.state().data, gestured: KenoAudio.state().gestured, files: KenoAudio.state().files, starts: __kenoProbe.starts.length, prePeak: __kenoProbe.prePeak, prePeakReads: __kenoProbe.prePeakFrames, bed: KenoAudio._beds().music }));
    preState.cannon = preCue;
    preState.pass = preCue === 'silent-pre-gesture' && preState.starts === 0 && preState.prePeak === 0 && preState.prePeakReads > 0 && !preState.bed && preState.files.length === 0 && reqs.filter(r => /\/audio-b1\//.test(r.url)).length === 0;
    tapped = true; await page.click('#tap'); await sleep(900);
    await page.click('#checks');
    const t1 = Date.now();
    while (!(await page.evaluate(() => !!window.__kenoChecks)) && Date.now() - t1 < 60000) await sleep(200);
    const out = await page.evaluate(() => window.__kenoChecks || []);
    const st = await page.evaluate(() => { const s = KenoAudio.state(); return { packs: s.packsLoaded, files: s.files, beds: s.beds, data: s.data }; });
    const ft = await page.evaluate(() => window.__kenoFirstTap || null);
    const rows = out.filter(r => !/^rms /.test(r.check)), fail = rows.filter(r => !r.pass);
    const audio = reqs.filter(r => /\/audio-b1\/|keno-audio-data/.test(r.url));
    const rec = { variant: v, pass: rows.length - fail.length, total: rows.length, fails: fail, pre, preState, firstTap: ft, state: st,
      audioBeforeTap: audio.filter(r => !r.afterTap), audioAfterTap: audio.filter(r => r.afterTap), pageerrors: errs, rows };
    all.push(rec);
    console.log(`\n=== ${v} : ${rec.pass}/${rec.total} PASS · formats ${JSON.stringify(st.packs)} · audio requests before tap ${rec.audioBeforeTap.length} (${rec.audioBeforeTap.reduce((a, r) => a + r.bytes, 0)} B) · after ${rec.audioAfterTap.length} (${rec.audioAfterTap.reduce((a, r) => a + r.bytes, 0)} B) · pageerrors ${errs.length}`);
    console.log('pre-probe', JSON.stringify(pre), JSON.stringify(preState));
    console.log('first tap', JSON.stringify(ft));
    rows.filter(r => /^(M3c|S11b)/.test(r.check)).forEach(r => console.log((r.pass ? 'PASS ' : 'FAIL ') + r.check + ' :: ' + String(r.detail).slice(0, 220)));
    fail.filter(r => !/^(M3c|S11b)/.test(r.check)).forEach(r => console.log('FAIL ' + r.check + ' :: ' + String(r.detail).slice(0, 300)));
    errs.forEach(e => console.log('pageerror', e));
    await page.close();
  }
} finally {
  if (browser) await browser.close().catch(() => {});
  if (prof) await rm(prof, { recursive: true, force: true }).catch(() => {});
  if (OUT) await writeFile(OUT, JSON.stringify(all, null, 1));
}
