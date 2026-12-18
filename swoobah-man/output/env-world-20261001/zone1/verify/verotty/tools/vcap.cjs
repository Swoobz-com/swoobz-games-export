/* verotty real-time capture: CDP screencast frames with compositor timestamps, a real round started with Space, thief steered by keydown events through the page's own handler.
 *   node vcap.cjs <outdir> <new|old> [--phone] [--sec 30] [--headed] */
const puppeteer = require('puppeteer-core'); const fs = require('fs'); const path = require('path');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const a = process.argv.slice(2); const OUTDIR = a[0], MODE = a[1], PHONE = a.includes('--phone'), HEADED = a.includes('--headed');
const SEC = +(a[a.indexOf('--sec') + 1] || 30) || 30;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  fs.mkdirSync(path.join(OUTDIR, 'frames'), { recursive: true });
  const VW = PHONE ? 390 : 1600, VH = PHONE ? 844 : 900, DPR = PHONE ? 3 : 1;
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: !HEADED, args: [...(PHONE ? ['--force-device-scale-factor=3'] : []), '--force-color-profile=srgb', '--no-first-run', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', `--window-size=${VW + 20},${VH + 140}`], defaultViewport: { width: VW, height: VH, deviceScaleFactor: DPR, isMobile: PHONE, hasTouch: PHONE } });
  const page = await browser.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/favicon|status of 404/.test(m.text())) errs.push(m.text()); });
  await page.goto('http://127.0.0.1:5460/boardxl.html' + (MODE === 'new' ? '?env=new' : ''), { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true && window.SwoobahBoardXL.pelletsReady() && window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
  if (MODE === 'new') await page.waitForFunction('window.__envReady && window.__envReady()', { timeout: 60000 });
  await sleep(2500);
  const servedMode = await page.evaluate(() => ({ mode: window.__envMode ? window.__envMode() : 'none', envGlobal: !!window.SwoobahEnvWorld, scripts: Array.from(document.scripts).map((s) => s.src).filter(Boolean).map((s) => s.replace(/^.*\/js\//, 'js/')) }));
  /* page-side frame interval log (rAF) for the whole capture */
  await page.evaluate(() => { const L = window.__fi = []; let last = 0; const f = (ts) => { if (last) L.push(ts - last); last = ts; if (!window.__fiStop) requestAnimationFrame(f); }; requestAnimationFrame(f); });
  const cdp = await page.target().createCDPSession(); const meta = []; let n = 0;
  cdp.on('Page.screencastFrame', async (f) => { const i = n++; fs.writeFileSync(path.join(OUTDIR, 'frames', String(i).padStart(5, '0') + '.jpg'), Buffer.from(f.data, 'base64')); meta.push({ i, ts: f.metadata.timestamp }); try { await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }); } catch (e) {} });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1, maxWidth: VW * DPR, maxHeight: VH * DPR });
  const wall0 = Date.now(); const marks = [];
  const mark = (what) => { marks.push({ what, wallMs: Date.now() - wall0 }); };
  await page.keyboard.press('Space'); mark('space (start round)');
  await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 20000 });
  await page.evaluate(() => window.SwoobahXLPlay.__placeAt(47, 9)); mark('placeAt(47,9) stand');
  await sleep(6000);
  /* walk the zone-1 loop with keydown events through the page's handler */
  await page.evaluate(() => {
    const P = window.SwoobahXLPlay, WP = [[47, 9], [49, 9], [49, 14], [55, 14], [55, 1], [42, 1], [42, 6], [47, 6], [47, 9]];
    const key = (k) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
    const st = window.__walk = { i: 1, done: false, log: [] };
    st.timer = setInterval(() => {
      if (st.done || !P.roundRunning()) return;
      const p = P.__play(), c = p.col, r = p.row, t = WP[st.i];
      if (c === t[0] && r === t[1]) { st.log.push([c, r, Math.round(performance.now())]); st.i++; if (st.i >= WP.length) { st.done = true; return; } return; }
      let k; if (r === t[1]) k = t[0] > c ? 'ArrowRight' : 'ArrowLeft'; else if (c === t[0]) k = t[1] > r ? 'ArrowDown' : 'ArrowUp';
      else k = Math.abs(t[0] - c) > Math.abs(t[1] - r) ? (t[0] > c ? 'ArrowRight' : 'ArrowLeft') : (t[1] > r ? 'ArrowDown' : 'ArrowUp');
      key(k);
    }, 60);
  }); mark('walk start');
  const walkUntil = Date.now() + (SEC - 13) * 1000;
  while (Date.now() < walkUntil) { await sleep(250); if (await page.evaluate('window.__walk.done || !window.SwoobahXLPlay.roundRunning()')) break; }
  await page.evaluate(() => { window.__walk.done = true; clearInterval(window.__walk.timer); });
  const stillRunning = await page.evaluate('window.SwoobahXLPlay.roundRunning()');
  if (stillRunning) await page.evaluate(() => window.SwoobahXLPlay.__placeAt(49, 9));
  mark('walk end; ' + (stillRunning ? 'placeAt(49,9) stand' : 'round over, thief stays where the round ended'));
  await sleep(7000); mark('end');
  await cdp.send('Page.stopScreencast'); await sleep(400);
  const info = await page.evaluate(() => { window.__fiStop = true; const L = window.__fi.slice().sort((x, y) => x - y), n = L.length, q = (p) => L[Math.min(n - 1, Math.floor(p * n))];
    const rs = window.SwoobahXLPlay.roundState(); return { rafFrames: n, fiMean: L.reduce((s, v) => s + v, 0) / n, fiP50: q(0.5), fiP95: q(0.95), fiMax: L[n - 1], walkLog: window.__walk.log, roundPhase: rs.phase.kind, banner: window.SwoobahXLPlay.banner(), census: window.__envCensus ? (({ totalMiB, cacheKey }) => ({ totalMiB, cacheKey }))(window.__envCensus()) : null }; });
  const ts = meta.map((m) => m.ts); const dur = ts.length > 1 ? ts[ts.length - 1] - ts[0] : 0;
  const res = { mode: MODE, phone: PHONE, headed: HEADED, served: servedMode, frames: meta.length, screencastSpanS: dur, screencastFps: (meta.length - 1) / dur, wallS: (Date.now() - wall0) / 1000, marks, info, errors: errs };
  fs.writeFileSync(path.join(OUTDIR, 'frames.json'), JSON.stringify(meta)); fs.writeFileSync(path.join(OUTDIR, 'capture.json'), JSON.stringify(res, null, 1));
  /* concat list with real durations -> real-time video */
  let lst = ''; for (let i = 0; i < meta.length; i++) { const d = i + 1 < meta.length ? meta[i + 1].ts - meta[i].ts : 1 / 30; lst += `file 'frames/${String(meta[i].i).padStart(5, '0')}.jpg'\nduration ${d.toFixed(5)}\n`; }
  fs.writeFileSync(path.join(OUTDIR, 'concat.txt'), lst);
  console.log(JSON.stringify(res));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
