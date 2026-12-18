/* browser_frame.mjs -- screenshot a <video> at given frames in headless Chrome (own profile, closed in finally).
 *   node tools/browser_frame.mjs <video rel to work> <W> <H> <outdir> <k1,k2,...> */
import puppeteer from 'puppeteer-core';
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const WORK = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [video, W, H, outdir, ks] = process.argv.slice(2);
const STOPS = [resolve(WORK, '../perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt'), resolve(WORK, 'STOP')];
if (STOPS.some((p) => existsSync(p))) { console.log('STOP flag'); process.exit(3); }
mkdirSync(resolve(WORK, outdir), { recursive: true });
const page_html = join(WORK, 'build-r2', 'browser-probe.html');
writeFileSync(page_html, `<!doctype html><html><body style="margin:0;background:#000"><video id="v" src="${pathToFileURL(resolve(WORK, video)).href}" muted playsinline preload="auto" style="display:block;width:${W}px;height:${H}px"></video></body></html>`);
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  args: ['--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required', '--force-color-profile=srgb'] });
try {
  const p = await b.newPage();
  await p.setViewport({ width: +W, height: +H, deviceScaleFactor: 1 });
  await p.goto(pathToFileURL(page_html).href, { waitUntil: 'load' });
  await p.waitForFunction(() => document.getElementById('v').readyState >= 2, { timeout: 60000 });
  for (const k of ks.split(',').map(Number)) {
    await p.evaluate((t) => new Promise((ok) => { const v = document.getElementById('v'); v.pause(); v.onseeked = () => ok(); v.currentTime = t; }), (k + 0.5) / 60);
    await new Promise((r) => setTimeout(r, 300));
    await p.screenshot({ path: resolve(WORK, outdir, `k${String(k).padStart(4, '0')}.png`), clip: { x: 0, y: 0, width: +W, height: +H } });
  }
  console.log('browser frames ok');
} finally { await b.close(); }
