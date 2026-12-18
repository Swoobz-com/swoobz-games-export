import puppeteer from 'puppeteer-core';
const [html, out, shotdir] = process.argv.slice(2);
import { writeFileSync } from 'node:fs';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  args: ['--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required', '--force-color-profile=srgb'] });
try {
  const p = await b.newPage();
  await p.setViewport({ width: 390, height: 446, deviceScaleFactor: 1 });
  await p.goto('file:///' + html.replace(/\\/g, '/'), { waitUntil: 'load' });
  await p.waitForFunction(() => document.getElementById('v').readyState >= 3, { timeout: 60000 });
  const shots = [];
  const res = await p.evaluate(() => new Promise((ok) => {
    const v = document.getElementById('v'); let n = 0, first = null, last = null, maxgap = 0, prev = null;
    const cb = (now, md) => { n++; if (first === null) first = md.mediaTime; last = md.mediaTime;
      if (prev !== null) maxgap = Math.max(maxgap, now - prev); prev = now; if (!v.ended) v.requestVideoFrameCallback(cb); };
    v.requestVideoFrameCallback(cb);
    v.onended = () => { const q = v.getVideoPlaybackQuality();
      ok({ callbacks: n, firstMediaTime: first, lastMediaTime: last, maxCallbackGapMs: maxgap, totalVideoFrames: q.totalVideoFrames,
           droppedVideoFrames: q.droppedVideoFrames, duration: v.duration }); };
    v.play();
  }));
  await p.evaluate(() => new Promise((ok) => { const v = document.getElementById('v'); v.onseeked = () => ok(); v.currentTime = 2.75; }));
  await p.screenshot({ path: shotdir + '/browser-fixed-crop-t2750.png' });
  writeFileSync(out, JSON.stringify(res, null, 1));
  console.log(JSON.stringify(res));
} finally { await b.close(); }
