/* scratch (t13): reduced ON -> OFF 100 ms later (inside the 400 ms fade) -> ON again 100 ms later: the transient weight tw must be continuous at every toggle (no jump up to 1). Writes rm-again.json */
const puppeteer = require('puppeteer-core'); const fs = require('fs'); const path = require('path'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => { const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-first-run'], defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  try { const p = await b.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto('http://127.0.0.1:5471/boardxl.html?env=new', { waitUntil: 'load' });
    await p.waitForFunction('window.BOARD_XL_READY === true && window.SwoobahBoardXL.pelletsReady() && window.SwoobahXLPlay.__artReady().all && window.__envReady && window.__envReady()', { timeout: 120000 }); await sleep(900);
    await p.evaluate('SwoobahXLPlay.__setManual(true); SwoobahXLPlay.__ghostsVisible(false); window.pinDrift(1234); SwoobahXLPlay.__pinClock(7000); window.__envPin(null);');
    const media = async (v) => { await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: v }]); await sleep(250); };
    const st = (dt) => p.evaluate((dt) => { window.__envStep(dt); window.pinDrift(1234); const c = window.SwoobahEnvWorld.census().clock; return [Math.round(c.now), Math.round(c.mt), +c.tw.toFixed(4), c.reduced]; }, dt);
    await media('no-preference'); await p.evaluate('SwoobahEnvWorld.restartMotion(4100, 4100, 3500)');
    const log = []; const rec = async (label, dt) => { log.push([label].concat(await st(dt))); };
    await rec('pre', 0); await rec('pre', 50);
    await media('reduce'); await rec('on@toggle', 0); await rec('on', 50); await rec('on', 50);        // tw 1 -> 0.875 -> 0.75
    await media('no-preference'); await rec('off@toggle', 0); await rec('off', 50); await rec('off', 50);   // resume from 0.75: must rise, never exceed 1, no jump
    await media('reduce'); await rec('on2@toggle', 0); await rec('on2', 50); await rec('on2', 50); await rec('on2', 50); await rec('on2', 50); await rec('on2', 50); await rec('on2', 50); await rec('on2', 50); await rec('on2', 50);
    const tws = log.map((r) => r[3]); let maxJump = 0; for (let i = 1; i < tws.length; i++) maxJump = Math.max(maxJump, Math.abs(tws[i] - tws[i - 1]));
    const res = { log, maxAdjacentTwJump: +maxJump.toFixed(4), finalTw: tws[tws.length - 1], pageErrors: errs }; fs.writeFileSync(path.join(__dirname, '..', 'rm-again.json'), JSON.stringify(res)); console.log(JSON.stringify(res));
  } finally { await b.close(); } })();
