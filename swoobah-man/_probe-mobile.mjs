/* S37d diagnostic: what the board actually is at a phone viewport. Read-only. */
import puppeteer from 'puppeteer-core';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.CAM_PORT || 5199);
const W = Number(process.env.CAM_W || 412), H = Number(process.env.CAM_H || 915), DPR = Number(process.env.CAM_DPR || 2.625);
const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', `--window-size=${W + 20},${H + 100}`, `--force-device-scale-factor=${DPR}`] });
try {
  const p = (await b.pages())[0];
  await p.setViewport({ width: W, height: H, deviceScaleFactor: DPR, isMobile: DPR > 1, hasTouch: DPR > 1 });
  await p.goto('http://127.0.0.1:' + PORT + '/boardxl.html', { waitUntil: 'networkidle0' });
  await p.waitForFunction('window.BOARD_XL_READY === true', { timeout: 40000 });
  await p.waitForFunction('window.SwoobahXLPlay.__artReady().all === true', { timeout: 60000 });
  console.log(JSON.stringify(await p.evaluate(() => {
    const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay;
    const cv = document.getElementById('screen');
    const r = cv.getBoundingClientRect();
    const dpr = cv.width / r.width;
    const cells = [[28, 23], [0, 19], [17, 28], [40, 5]];
    return {
      innerWH: [window.innerWidth, window.innerHeight],
      canvasAttr: [cv.width, cv.height],
      canvasRect: [Math.round(r.width), Math.round(r.height), Math.round(r.x), Math.round(r.y)],
      dpr: +dpr.toFixed(3),
      cssSize: [Math.round(cv.width / dpr), Math.round(cv.height / dpr)],
      view: B.view,
      cellToScreen: cells.map((c) => [c, B.cellToScreen(c[0], c[1]).map((v) => Math.round(v))]),
      cellPx: cells.map((c) => +P.__cellPx(c[0], c[1]).toFixed(2)),
    };
  }), null, 1));
} finally { await b.close(); }
