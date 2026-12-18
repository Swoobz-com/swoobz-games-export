/* Pinned stills of the env board.
 *
 *   NODE_PATH=<repo>/node_modules node shots.cjs --port 5475 --out <dir> --times 4000,12000 [--phone] [--mode new|old] [--crop zone|full] [--thief col,row] [--prefix name]
 *
 * Loads boardxl.html?env=new (or the default URL with --mode old --noenv), waits for every readiness flag,
 * pins the drift (pinDrift), the play clock (__pinClock) and the env clock (__envPin), settles, and writes
 * the canvas (or the zone-1 crop of it, in canvas pixels, i.e. at game size) as PNG. Errors on the page are printed.
 */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const args = process.argv.slice(2);
const arg = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const PORT = Number(arg('--port', 5475));
const OUT = arg('--out', path.join(__dirname, '..', 'stills'));
const TIMES = arg('--times', '4000').split(',').map(Number);
const PHONE = args.includes('--phone');
const MODE = arg('--mode', 'new');
const CROP = arg('--crop', 'zone');
const PREFIX = arg('--prefix', 'still');
const THIEF = arg('--thief', null);
const EXTRA = arg('--q', '');
const NOENV = args.includes('--noenv');
const OPTS = arg('--opt', '');
const RM = args.includes('--rm');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const VW = PHONE ? 390 : 1600, VH = PHONE ? 844 : 900, DPR = PHONE ? 3 : 1;
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: true,
    args: ['--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run', '--disable-background-timer-throttling'],
    defaultViewport: { width: VW, height: VH, deviceScaleFactor: DPR, isMobile: PHONE, hasTouch: PHONE },
  });
  const errs = [];
  try {
    const page = await browser.newPage();
    if (RM) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
    const q = (NOENV ? '' : 'env=new') + (EXTRA ? (NOENV ? '' : '&') + EXTRA : '');
    await page.goto(`http://127.0.0.1:${PORT}/boardxl.html${q ? '?' + q : ''}`, { waitUntil: 'load' });
    await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
    await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 60000 });
    if (!NOENV) await page.waitForFunction('window.__envReady && window.__envReady()', { timeout: 60000 });
    await sleep(600);
    await page.evaluate('document.fonts.ready.then(function(){ window.dispatchEvent(new Event("resize")); })');
    await sleep(500);
    await page.evaluate(`window.SwoobahXLPlay.__setManual(true); window.SwoobahXLPlay.__ghostsVisible(false); window.pinDrift(1234); window.SwoobahXLPlay.__pinClock(7000);`);
    if (THIEF) { const [c, r] = THIEF.split(',').map(Number); await page.evaluate(`window.SwoobahXLPlay.startRound && window.SwoobahXLPlay.__placeAt(${c}, ${r})`); }
    if (!NOENV) await page.evaluate(`window.__envSet('${MODE}')`);
    if (!NOENV && OPTS) for (const kv of OPTS.split(',')) { const [k, v] = kv.split('='); await page.evaluate(`window.SwoobahEnvWorld.setOpt('${k}', ${v === '0' ? 'false' : 'true'})`); }
    if (!NOENV && args.includes('--events')) console.log('events', JSON.stringify(await page.evaluate('window.SwoobahEnvWorld.eventStarts(5)')));
    for (const T of TIMES) {
      if (!NOENV) await page.evaluate(`window.__envPin(${T})`);
      for (let k = 0; k < 14; k++) { await sleep(110); await page.evaluate(`window.pinDrift(1234)`); }
      await sleep(300);
      const info = await page.evaluate(() => {
        const B = window.SwoobahBoardXL, c = document.getElementById('screen');
        return { cw: c.width, ch: c.height, view: { x: B.view.x, y: B.view.y, s: B.view.scale }, env: window.__envMode ? window.__envMode() : null, png: c.toDataURL('image/png') };
      });
      const png = Buffer.from(info.png.split(',')[1], 'base64');
      const name = path.join(OUT, `${PREFIX}-${PHONE ? 'phone' : 'desktop'}-${MODE}-t${T}.png`);
      fs.writeFileSync(name, png);
      fs.writeFileSync(name.replace(/\.png$/, '.json'), JSON.stringify({ T, cw: info.cw, ch: info.ch, view: info.view, env: info.env, errors: errs }, null, 1));
      console.log('wrote', name, info.cw + 'x' + info.ch, JSON.stringify(info.view), info.env);
    }
    if (errs.length) console.log('PAGE MESSAGES:', JSON.stringify(errs.slice(0, 12)));
  } catch (e) { console.log('PAGE MESSAGES AT FAILURE:', JSON.stringify(errs.slice(0, 20))); throw e; } finally { await browser.close(); }
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
