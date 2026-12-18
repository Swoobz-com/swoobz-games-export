const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-first-run'], defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:5460/boardxl.html?env=new', { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true && window.__envReady && window.__envReady()', { timeout: 120000 });
  await sleep(1500);
  const r = await page.evaluate(() => {
    const B = window.SwoobahBoardXL, v = B.view, E = window.SwoobahEnvWorld;
    const toPlate = (c, r) => { const p = B.moveToCanvas(c, r); return [Math.round((p[0] - v.x) / v.scale), Math.round((p[1] - v.y) / v.scale)]; };
    const cells = {}; [[42,6],[47,6],[47,9],[49,9],[49,14],[55,14],[55,1],[42,1],[44,14],[52,14]].forEach(([c, r]) => { cells[c + ',' + r] = { plate: toPlate(c + 0.5, r + 0.5), lane: B.laneAt(c, r) }; });
    /* nearest lane cell polygon distance from E1 and bubbles */
    const pts = { E1: [2039, 746], b1: [1950, 300], b2: [2120, 380], b3: [2205, 868], vent: [2330, 255] };
    const near = {};
    for (const k in pts) { let best = 1e9, bc = null;
      for (let rr = 0; rr < B.MOVE.rows; rr++) for (let cc = 0; cc < B.MOVE.cols; cc++) { if (!B.laneAt(cc, rr)) continue;
        const a = toPlate(cc, rr), b = toPlate(cc + 1, rr + 1);
        const dx = Math.max(a[0] - pts[k][0], 0, pts[k][0] - b[0]), dy = Math.max(a[1] - pts[k][1], 0, pts[k][1] - b[1]); const d = Math.hypot(dx, dy); if (d < best) { best = d; bc = [cc, rr]; } }
      near[k] = { dist: Math.round(best), cell: bc }; }
    return { view: { x: v.x, y: v.y, scale: v.scale, baseW: v.baseW }, move: [B.MOVE.cols, B.MOVE.rows], cells, near, overlap: E.overlapReport().filter((o) => o.laneCellsTouched > 0), census: (({ totalMiB, loadMs, cacheKey }) => ({ totalMiB, loadMs, cacheKey }))(E.census()) };
  });
  console.log(JSON.stringify(r, null, 1));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
