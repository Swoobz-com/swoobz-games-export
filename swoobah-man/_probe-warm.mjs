/* S37 diagnostics: the board plane at a square (is the CASHOUT plate really skewed into it?),
 * the lava-bounce answer for a square, and whether the ember copies are in. Read-only. */
import puppeteer from 'puppeteer-core';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.CAM_PORT || 5199);
const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
try {
  const p = (await b.pages())[0];
  await p.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
  await p.goto('http://127.0.0.1:' + PORT + '/boardxl.html', { waitUntil: 'networkidle0' });
  await p.waitForFunction('window.BOARD_XL_READY === true', { timeout: 40000 });
  await p.waitForFunction('window.SwoobahXLPlay.__artReady().all === true', { timeout: 60000 });
  const out = await p.evaluate(() => {
    const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay;
    const cells = [[17, 28], [0, 19], [56, 13], [28, 0], [2, 0], [40, 28]];
    return {
      warm: P.__warmReady(),
      axes: cells.map((c) => {
        const o = B.moveToCanvas(c[0] + 0.5, c[1] + 0.5);
        const a = B.moveToCanvas(c[0] + 1.5, c[1] + 0.5);
        const d = B.moveToCanvas(c[0] + 0.5, c[1] + 1.5);
        const ex = [a[0] - o[0], a[1] - o[1]], ey = [d[0] - o[0], d[1] - o[1]];
        return {
          cell: c,
          ex: ex.map((v) => +v.toFixed(3)), ey: ey.map((v) => +v.toFixed(3)),
          /* the plate's top and bottom edges run along ex: their angle to the canvas edge */
          topEdgeDeg: +(Math.atan2(ex[1], ex[0]) * 180 / Math.PI).toFixed(2),
          foreshorten: +(Math.hypot(ey[0], ey[1]) / Math.hypot(ex[0], ex[1])).toFixed(3),
          bounce: P.__lavaBounce(c[0], c[1]),
        };
      }),
    };
  });
  console.log(JSON.stringify(out, null, 1));
} finally { await b.close(); }
