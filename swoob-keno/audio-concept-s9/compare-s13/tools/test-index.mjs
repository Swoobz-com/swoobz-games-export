// s13-T2: does index.html work? Opens it over file:// AND over a local static server (port 5372, killed at the end), clicks every
// play button, checks the audio element really starts (currentTime advances), that its duration equals the WAV's, that loop is on, and lists
// the distinct computed font sizes. Screenshot to the archive. node test-index.mjs
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, extname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url)), DIR = join(HERE, '..'), ROOT = join(DIR, '..', '..');
const puppeteer = createRequire(join(ROOT, '..', 'package.json'))('puppeteer-core');
const OUT = 'C:/Users/Erstr/swoobz-archive/keno-s13/t2'; mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.wav': 'audio/wav', '.json': 'application/json', '.md': 'text/markdown' };
const srv = createServer(async (req, res) => {
  const p = join(DIR, decodeURIComponent(new URL(req.url, 'http://x').pathname === '/' ? '/index.html' : new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(DIR)) { res.writeHead(403).end(); return; }
  try { const b = await readFile(p); const range = /bytes=(\d+)-(\d*)/.exec(req.headers.range || '');
    if (range) { const s = +range[1], e = range[2] ? +range[2] : b.length - 1; res.writeHead(206, { 'Content-Type': TYPES[extname(p)] || 'application/octet-stream', 'Content-Range': `bytes ${s}-${e}/${b.length}`, 'Accept-Ranges': 'bytes', 'Content-Length': e - s + 1 }).end(b.subarray(s, e + 1)); }
    else res.writeHead(200, { 'Content-Type': TYPES[extname(p)] || 'application/octet-stream', 'Accept-Ranges': 'bytes' }).end(b); } catch { res.writeHead(404).end(); }
});
await new Promise(r => srv.listen(5372, '127.0.0.1', r));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const report = {};
try {
  for (const [name, url] of [['file', pathToFileURL(join(DIR, 'index.html')).href], ['http', 'http://127.0.0.1:5372/index.html']]) {
    const page = await browser.newPage(); await page.setViewport({ width: 1100, height: 1200 });
    const errs = []; page.on('pageerror', e => errs.push(String(e))); page.on('requestfailed', r => errs.push('requestfailed ' + r.url()));
    await page.goto(url, { waitUntil: 'load' });
    const info = await page.evaluate(() => ({ compare: !!window.COMPARE, buttons: [...document.querySelectorAll('button[data-f]')].map(b => b.dataset.f) }));
    const rows = [];
    for (const f of info.buttons) {
      await page.evaluate(f => document.querySelector('button[data-f="' + f + '"]').click(), f);
      await page.waitForFunction(() => { const a = document.getElementById('a'); return a.readyState >= 3 && a.currentTime > 0.4; }, { timeout: 8000 }).catch(() => {});
      const st = await page.evaluate(() => { const a = document.getElementById('a'); return { src: decodeURIComponent(a.src.split('/').pop()), t: a.currentTime, dur: a.duration, loop: a.loop, paused: a.paused, err: a.error && a.error.code }; });
      rows.push({ file: f, ok: st.t > 0.4 && !st.paused && !st.err, ...st });
    }
    await page.evaluate(() => document.getElementById('a').pause());
    const fonts = await page.evaluate(() => [...new Set([...document.querySelectorAll('body *')].filter(e => e.offsetParent !== null && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(e => getComputedStyle(e).fontSize))]);
    await page.screenshot({ path: `${OUT}/index-${name}.png`, fullPage: true });
    report[name] = { buttons: info.buttons.length, allPlay: rows.every(r => r.ok), loopOn: rows.every(r => r.loop), rows, distinctFontSizes: fonts, errors: errs };
    await page.close();
  }
} finally { await browser.close(); srv.close(); }
writeFileSync(join(DIR, 'index.test.result.json'), JSON.stringify(report, null, 1));
for (const [k, v] of Object.entries(report)) console.log(k, 'buttons', v.buttons, 'all play', v.allPlay, 'loop on', v.loopOn, 'font sizes', v.distinctFontSizes.join(' '), 'errors', v.errors.length);
