const puppeteer = require('puppeteer-core'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => { const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-first-run'], defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  try { const p = await b.newPage(); await p.goto('http://127.0.0.1:5471/boardxl.html?env=new', { waitUntil: 'load' });
    await p.waitForFunction('window.BOARD_XL_READY === true && window.SwoobahBoardXL.pelletsReady() && window.__envReady && window.__envReady()', { timeout: 120000 }); await sleep(1500);
    await p.evaluate('window.SwoobahXLPlay.__setManual(true); window.pinDrift(1234)'); await sleep(300);
    console.log(JSON.stringify(await p.evaluate(() => { const v = window.SwoobahBoardXL.view; const c = document.getElementById('screen'); const r = c.getBoundingClientRect(); return { x: v.x, y: v.y, s: v.scale, cw: c.width, rect: [r.left, r.top], plate: [(1236 - v.x) / v.scale, (115 - v.y) / v.scale] }; })));
  } finally { await b.close(); } })();
