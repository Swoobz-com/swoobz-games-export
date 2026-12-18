/* P0: read B.cellSize over every walkable square, per viewport, off the UNMODIFIED product (served read-only),
 * and derive the display-cache key width per figure exactly as js/xlplay.js does:
 *   cellPx = min(B.cellSize)                         (xlplay.js:4036-4039)
 *   keyScale = cellPx * view.baseW / view.w / 27.5    (xlplay.js:2045-2049)
 *   cw = max(1, round(cellBoard[0] * keyScale))       (xlplay.js:2192-2194), cellBoard[0] = 60 for all 40 sheets
 *   cacheable = cw <= cell[0] * 0.5 = 60              (xlplay.js:2182-2184)
 * Also samples the camera breath: view.w/baseW and the key over 16 s of live clock at one square. */
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { OUT, CHROME, CHROME_ARGS, serve, log, assertProduct } from './lib.mjs';

const PORT = 5471;
const VIEWPORTS = [
  { tag: '1600x900@1', width: 1600, height: 900, dpr: 1 },
  { tag: '1600x1000@1', width: 1600, height: 1000, dpr: 1 },
  { tag: '1920x1080@1', width: 1920, height: 1080, dpr: 1 },
  { tag: '1920x1080@1.5', width: 1920, height: 1080, dpr: 1.5 },
  { tag: '2560x1440@1', width: 2560, height: 1440, dpr: 1 },
  { tag: '1366x768@1', width: 1366, height: 768, dpr: 1 },
  { tag: 'phone412x915@2.625', width: 412, height: 915, dpr: 2.625, mobile: true },
];
assertProduct('P0 before');
const srv = await serve(PORT);
let browser;
const rows = [];
try {
  browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: CHROME_ARGS, protocolTimeout: 300000 });
  for (const vp of VIEWPORTS) {
    const page = await browser.newPage();
    await page.setViewport({ width: vp.width, height: vp.height, deviceScaleFactor: vp.dpr, isMobile: !!vp.mobile, hasTouch: !!vp.mobile });
    await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41`, { waitUntil: 'load', timeout: 180000 });
    await page.waitForFunction('window.BOARD_XL_READY===true', { timeout: 180000 });
    await page.waitForFunction('window.SwoobahXLPlay && window.SwoobahXLPlay.__castS41 && window.SwoobahXLPlay.__castS41().ready', { timeout: 240000 });
    const r = await page.evaluate(async () => {
      const B = window.SwoobahBoardXL, v = B.view, C = window.SwoobahCastS41, sh = C.__sheets();
      const snapView = () => ({ w: v.w, baseW: v.baseW, scale: v.scale, x: v.x, y: v.y });
      const sq = [];
      for (let row = 0; row < B.MOVE.rows; row++) for (let col = 0; col < B.MOVE.cols; col++) {
        if (!B.isWalkable(col, row)) continue;
        const s = B.cellSize(col, row);
        sq.push([col, row, Math.min(s[0], s[1]), s[0], s[1]]);
      }
      const view0 = snapView();
      /* breath sample: the key at the board's centre square over 16 s of live clock (the page feeds B.camClock) */
      const mid = [(B.MOVE.cols / 2) | 0, (B.MOVE.rows / 2) | 0];
      const breath = [];
      const t0 = performance.now();
      while (performance.now() - t0 < 16000) {
        await new Promise((res) => requestAnimationFrame(res));
        const s = B.cellSize(mid[0], mid[1]), px = Math.min(s[0], s[1]);
        breath.push([+(performance.now() - t0).toFixed(0), v.w / v.baseW, px, px * v.baseW / v.w]);
      }
      const sheets = [];
      for (const fig in sh) for (const clip in sh[fig]) for (const skin in sh[fig][clip]) {
        const rec = sh[fig][clip][skin];
        sheets.push({ fig, clip, skin, cell: rec.cell, cellBoard: rec.cellBoard, rootBoard: rec.rootBoard, scale: rec.scale, frames: rec.frames, loop: rec.loop, rim: !!rec.rim });
      }
      const cam = B.camera();
      return { view: view0, cam: { on: cam.on, zoom: cam.zoom }, canvas: [document.querySelector('canvas').width, document.querySelector('canvas').height], dpr: devicePixelRatio,
        tile: (C.manifest() && C.manifest().tile_board_px) || 27.5, squares: sq, breath, sheets, mid };
    });
    r.vp = vp;
    rows.push(r);
    log(`P0 geometry ${vp.tag}: canvas ${r.canvas.join('x')} view.w ${r.view.w.toFixed(2)} baseW ${r.view.baseW.toFixed(2)} cam.on ${r.cam.on} zoom ${r.cam.zoom} walkable ${r.squares.length} breath samples ${r.breath.length}`);
    await page.close();
  }
} finally {
  try { if (browser) await browser.close(); } catch {}
  await srv.close();
  assertProduct('P0 after');
}
writeFileSync(join(OUT, 'p0-geometry-raw.json'), JSON.stringify(rows));
log('P0 raw written p0-geometry-raw.json');
