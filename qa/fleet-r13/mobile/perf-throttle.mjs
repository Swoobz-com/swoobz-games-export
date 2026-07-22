// Probe 6 — mobile performance budget. CPU 4x throttle + Slow-3G-ish network via CDP, then count the
// GAME'S OWN requestAnimationFrame-driven frame() loop invocations (js/game.js:979/3869) while a round
// is ACTIVE — R13's drawBoardPlate() draws one extra drawImage+fillRect per frame under the full
// R2/R4 procedural scene, the thing most likely to cost frame budget. Monkey-patches
// window.requestAnimationFrame BEFORE any game script runs (evaluateOnNewDocument) so the counter
// reflects real invocations by the game's loop, not a synthetic decoupled sampler.
import puppeteer from 'puppeteer-core';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL = 'http://127.0.0.1:8305';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });

await page.evaluateOnNewDocument(() => {
  window.__rafCount = 0;
  window.__rafLog = [];
  const orig = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = function (cb) {
    return orig(function (t) { window.__rafCount++; window.__rafLog.push(t); return cb(t); });
  };
});

const client = await page.target().createCDPSession();
await client.send('Network.enable');
await client.send('Network.emulateNetworkConditions', {
  offline: false, latency: 150, downloadThroughput: 1.5 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8,
});
await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });

const navStart = Date.now();
await page.goto(URL, { waitUntil: 'load' });
const loadMs = Date.now() - navStart;

const paintTimes = await page.evaluate(() => {
  const out = {};
  for (const e of performance.getEntriesByType('paint')) out[e.name] = e.startTime;
  return out;
});

await sleep(2200); // doors clear
await page.keyboard.press('Escape'); // single-Escape driver contract -> idle playable game
await sleep(600);
const gm = await page.evaluate(() => { const el = document.getElementById('btn-action'); const r = el.getBoundingClientRect(); return { cx: r.x + r.width / 2, cy: r.y + r.height / 2 }; });
await page.touchscreen.tap(gm.cx, gm.cy); // START RUN
await sleep(900);

// count REAL game-loop rAF invocations over a 3s window during an active round (amber regime, plate draw path)
const before = await page.evaluate(() => ({ count: window.__rafCount, t: performance.now() }));
await sleep(3000);
const after = await page.evaluate(() => ({ count: window.__rafCount, t: performance.now() }));
const frames = after.count - before.count;
const elapsedMs = after.t - before.t;
const fps = frames / (elapsedMs / 1000);

console.log('load ms (4x CPU + slow-3G-ish net, no-cache dev server):', loadMs);
console.log('paint timings (ms):', JSON.stringify(paintTimes));
console.log('GAME-LOOP rAF fps during active round (4x CPU throttle):', JSON.stringify({ frames, elapsedMs: +elapsedMs.toFixed(1), fps: +fps.toFixed(1) }));

await browser.close();
