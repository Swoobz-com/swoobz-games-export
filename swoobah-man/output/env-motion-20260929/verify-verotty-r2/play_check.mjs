/* verotty: does each r2 MP4 load and play in (headless) Chrome? own profile, closed in finally. */
import puppeteer from 'puppeteer-core';
import { writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url));
const WORK = resolve(HERE, '..');
const STOPS = [resolve(WORK, '../perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt'), resolve(WORK, 'STOP')];
if (STOPS.some((p) => existsSync(p))) { console.log('STOP'); process.exit(3); }
const out = {};
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  userDataDir: resolve(process.env.TEMP, 'verotty-play-profile'),
  args: ['--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'] });
console.log('chrome pid', b.process() && b.process().pid);
try {
  for (const name of ['phone-full', 'phone-reduced', 'desktop-full', 'desktop-reduced']) {
    const html = resolve(HERE, `_play-${name}.html`);
    writeFileSync(html, `<!doctype html><video id="v" src="${pathToFileURL(resolve(WORK, 'video-r2', name + '.mp4')).href}" muted playsinline loop autoplay style="width:390px"></video>`);
    const p = await b.newPage();
    await p.goto(pathToFileURL(html).href, { waitUntil: 'load' });
    const r = await p.evaluate(() => new Promise((ok) => {
      const v = document.getElementById('v'); const t0 = performance.now();
      const done = (why) => { const q = v.getVideoPlaybackQuality ? v.getVideoPlaybackQuality() : {};
        ok({ why, readyState: v.readyState, w: v.videoWidth, h: v.videoHeight, currentTime: +v.currentTime.toFixed(2), wall_s: +((performance.now() - t0) / 1000).toFixed(2),
             total: q.totalVideoFrames, dropped: q.droppedVideoFrames, error: v.error ? v.error.code : null, paused: v.paused, canPlay: v.canPlayType('video/mp4; codecs="avc1.640033"') }); };
      v.onerror = () => done('error');
      setTimeout(() => done('timeout-sample'), 14000);
    }));
    out[name] = r; console.log(name, JSON.stringify(r));
    await p.close();
  }
} finally { await b.close(); }
writeFileSync(resolve(HERE, 'play-check.json'), JSON.stringify(out, null, 1));
