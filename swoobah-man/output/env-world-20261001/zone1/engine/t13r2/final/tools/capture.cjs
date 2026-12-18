/* 20 s screen capture of zone 1 at 1x desktop (1600x900 viewport, dpr 1) while the thief stands, walks the ZONE-1 route and stands again.
 *
 *   NODE_PATH=<repo>/node_modules node capture.cjs --port 5450 --out ../zone1-20s.mp4 [--mode new|old] [--sec 20] [--full]
 *
 * REAL TIME: the real rAF loop and a real round (no pinned clocks); Puppeteer's page.screencast records the box (CDP screencast frames,
 * ffmpeg encode). The thief: stands 0-5 s at (42,6), walks the loop (47,6) (47,9) (49,9) (49,14) (55,14) (55,1) (42,1) (42,6) from 5 s, is put back on (42,6)
 * to stand for the last stretch. Cropped to the zone-1 box in canvas px (--full records the whole canvas). Frame pacing of a
 * screencast on a busy PC is uneven: this is a look at the motion, not a perf measurement.
 */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const args = process.argv.slice(2);
const arg = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const PORT = Number(arg('--port', 5450));
const OUT = arg('--out', path.join(__dirname, '..', 'zone1-20s.mp4'));
const MODE = arg('--mode', 'new');
const SEC = Number(arg('--sec', 20));
const FULL = args.includes('--full');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--force-color-profile=srgb', '--no-first-run', '--disable-background-timer-throttling'],
    defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  try {
    const page = await browser.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errs.push(m.text()); });
    await page.goto(`http://127.0.0.1:${PORT}/boardxl.html${MODE === 'new' ? '?env=new' : ''}`, { waitUntil: 'load' });
    await page.waitForFunction('window.BOARD_XL_READY === true && window.SwoobahBoardXL.pelletsReady() && window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
    if (MODE === 'new') await page.waitForFunction('window.__envReady && window.__envReady()', { timeout: 60000 });
    await sleep(1200);
    await page.evaluate('document.fonts.ready.then(function(){ window.dispatchEvent(new Event("resize")); })');
    await sleep(600);
    const box = await page.evaluate(() => { const B = window.SwoobahBoardXL, c = document.getElementById('screen'), r = c.getBoundingClientRect(), v = B.view;
      return { x: r.left + v.x + 1790 * v.scale, y: r.top + v.y + 56 * v.scale, w: 650 * v.scale, h: 894 * v.scale, mode: window.__envMode && window.__envMode(), cx: r.left, cy: r.top, cw: c.width, ch: c.height }; });
    const crop = FULL ? undefined : { x: Math.floor(box.x), y: Math.floor(box.y), width: Math.floor(box.w) & ~1, height: Math.floor(box.h) & ~1 };
    console.log('box', JSON.stringify(box), 'crop', JSON.stringify(crop));
    /* the round and the thief: stand, then walk the route */
    await page.evaluate('window.SwoobahXLPlay.startRound()');
    await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 20000 });
    await page.evaluate('window.SwoobahXLPlay.__placeAt(42, 6)');
    await page.evaluate(() => {
      const P = window.SwoobahXLPlay, WP = [[42, 6], [47, 6], [47, 9], [49, 9], [49, 14], [55, 14], [55, 1], [42, 1]];
      const st = window.__cap = { walking: false, i: 1, t0: performance.now() };
      st.timer = setInterval(() => {
        if (!st.walking) return;
        if (!P.roundRunning()) return;
        const p = P.__play(), c = p.col, r = p.row, t = WP[st.i];
        if (c === t[0] && r === t[1]) { st.i = (st.i + 1) % WP.length; return; }
        let want;
        if (r === t[1]) want = t[0] > c ? 'right' : 'left'; else if (c === t[0]) want = t[1] > r ? 'down' : 'up';
        else want = Math.abs(t[0] - c) > Math.abs(t[1] - r) ? (t[0] > c ? 'right' : 'left') : (t[1] > r ? 'down' : 'up');
        P.setWant(want);
      }, 100);
    });
    const rec = await page.screencast({ path: OUT, crop, speed: 1 });
    const t0 = Date.now();
    await sleep(5000);
    await page.evaluate('window.__cap.walking = true');
    await sleep(Math.max(1000, (SEC - 5 - 5) * 1000));
    await page.evaluate('window.__cap.walking = false; window.SwoobahXLPlay.__placeAt(42, 6)');
    await sleep(Math.max(1000, SEC * 1000 - (Date.now() - t0)));
    await rec.stop();
    const pos = await page.evaluate('(function(){var p=window.SwoobahXLPlay.__play();return [p.col,p.row,window.SwoobahXLPlay.roundRunning()];})()');
    console.log('done', OUT, 'thief now', JSON.stringify(pos), 'page errors', JSON.stringify(errs.slice(0, 5)), 'elapsed ms', Date.now() - t0);
  } finally { await browser.close(); }
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
