/* R20 proof — keyed true-alpha boss cutout renders correctly on every surface that shows him.
 * Own serve on :8324 (spawned + killed here). Asserts:
 *  (a) entry trailer state: .entry-cine-boss hidden (is-cine-video) — R17 behaviour unchanged
 *  (b) procedural pane state (video removed): boss loom visible, NEW asset (1140x1180) loaded, no mask/blend
 *  (c) DOM intro reduced-motion static frame: intro-boss visible over the veils
 * Frames -> qa/frames-r20/. Whitelisted console noise: the benign intro.mp4 unload abort.
 */
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const qaDir = dirname(fileURLToPath(import.meta.url));
const root = dirname(qaDir);
const outDir = join(qaDir, 'frames-r20');
mkdirSync(outDir, { recursive: true });

const server = spawn(process.execPath, [join(qaDir, 'serve-8323.mjs')], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 900));

const fails = [];
const browser = await puppeteer.launch({ executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', headless: 'new', defaultViewport: { width: 1180, height: 780, deviceScaleFactor: 1.5 } });
try {
  const page = await browser.newPage();
  page.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/intro\.mp4(\?v=\d+)? :: net::ERR_ABORTED/.test(t) && !/ERR_ABORTED/.test(t)) fails.push('console: ' + t.slice(0, 160)); });
  page.on('requestfailed', r => { if (!/intro\.mp4/.test(r.url())) fails.push('REQFAIL: ' + r.url() + ' :: ' + (r.failure() || {}).errorText); });

  await page.goto('http://127.0.0.1:8323/', { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise(r => setTimeout(r, 2600));
  await page.keyboard.press('Escape'); // doors/modal discipline
  await new Promise(r => setTimeout(r, 900));

  // (a) entry with trailer: boss must be display:none
  const a = await page.evaluate(() => {
    const boss = document.querySelector('.entry-cine-boss');
    const cine = document.querySelector('.entry-cine');
    return { hasVideoClass: cine && cine.classList.contains('is-cine-video'), bossDisplay: boss ? getComputedStyle(boss).display : 'missing' };
  });
  if (!(a.hasVideoClass && a.bossDisplay === 'none')) fails.push('a: trailer state wrong ' + JSON.stringify(a));
  await page.screenshot({ path: join(outDir, '01-entry-trailer.png') });

  // (b) procedural pane: remove video class + element -> boss loom with NEW asset
  const b = await page.evaluate(() => {
    const cine = document.querySelector('.entry-cine');
    cine.classList.remove('is-cine-video', 'needs-play');
    const v = document.getElementById('entry-cine-video'); if (v) v.remove();
    const boss = document.querySelector('.entry-cine-boss');
    const cs = getComputedStyle(boss);
    return { display: cs.display, blend: cs.mixBlendMode, mask: cs.webkitMaskImage || cs.maskImage, nw: boss.naturalWidth, nh: boss.naturalHeight, src: boss.src.split('/').pop() };
  });
  if (b.display === 'none') fails.push('b: boss hidden in procedural state');
  if (b.blend !== 'normal') fails.push('b: mix-blend-mode still ' + b.blend);
  if (b.mask && b.mask !== 'none') fails.push('b: mask still present: ' + String(b.mask).slice(0, 60));
  if (!(b.nw === 1140 && b.nh === 1180)) fails.push('b: wrong asset dims ' + b.nw + 'x' + b.nh + ' (' + b.src + ')');
  await new Promise(r => setTimeout(r, 700));
  await page.screenshot({ path: join(outDir, '02-entry-procedural-loom.png') });

  // (c) DOM intro, reduced-motion static frame
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  const cOpen = await page.evaluate(() => { try { window.MazeIntro.play(function () {}); return true; } catch (e) { return 'err:' + e.message; } });
  if (cOpen !== true) fails.push('c: intro open failed ' + cOpen);
  await new Promise(r => setTimeout(r, 1800));
  const c = await page.evaluate(() => {
    const boss = document.getElementById('intro-boss');
    if (!boss) return { missing: true };
    const cs = getComputedStyle(boss); const r = boss.getBoundingClientRect();
    return { opacity: cs.opacity, blend: cs.mixBlendMode, mask: cs.webkitMaskImage || cs.maskImage, w: Math.round(r.width), nw: boss.naturalWidth, nh: boss.naturalHeight };
  });
  if (c.missing) fails.push('c: intro-boss missing');
  else {
    if (parseFloat(c.opacity) < 0.5) fails.push('c: boss not visible, opacity ' + c.opacity);
    if (c.blend !== 'normal') fails.push('c: blend still ' + c.blend);
    if (c.mask && c.mask !== 'none') fails.push('c: mask still present');
    if (!(c.nw === 1140 && c.nh === 1180)) fails.push('c: wrong asset dims ' + c.nw + 'x' + c.nh);
  }
  await page.screenshot({ path: join(outDir, '03-intro-reduced-boss.png') });

  console.log(JSON.stringify({ a, b, c }, null, 1));
} finally {
  await browser.close();
  server.kill();
}
if (fails.length) { console.log('FAILS:\n' + fails.join('\n')); process.exit(1); }
console.log('R20 PROOF: all assertions PASS');
