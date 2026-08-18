/* _cc-11-atsize.mjs — DOES THE ART READ AT THE SIZE IT SHIPS AT?
 *
 * The board is opened at real device truth (Pixel 7: 412 CSS px, DPR 2.625), the
 * REAL canvas is read back, and the eight dropped PNGs are drawn over it at the
 * measured on-screen sprite widths: 43 device px (near row) and 33 (far row).
 * Three panels: flat corridor floor #081a23, the real board plate, and a 6x
 * magnifier of the 43px tiles so the actual pixels are visible.
 * READ-ONLY on input/.  Usage: node _cc-11-atsize.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { writeFile } from 'node:fs/promises';

const PORT = process.argv[2] || '5231';
const OUT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/charcheck/';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const NAMES = ['main_F', 'main_B', 'main_L', 'main_R', 'chaser_F', 'chaser_B', 'chaser_L', 'chaser_R'];

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'] });
const page = await browser.newPage();
await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 800));

const out = await page.evaluate(async (NAMES) => {
  const G = window.SwoobahGame;
  const cv = document.getElementById('screen');
  const info = { canvasDevW: cv.width, canvasDevH: cv.height, cssW: cv.style.width, dpr: window.devicePixelRatio,
                 VIEW: { W: G.VIEW.W, H: G.VIEW.H }, dscale: cv.width / G.VIEW.W };
  /* real board plate, straight off the live canvas */
  const plate = new OffscreenCanvas(cv.width, cv.height);
  plate.getContext('2d').drawImage(cv, 0, 0);

  const imgs = {};
  for (const n of NAMES) imgs[n] = await createImageBitmap(await (await fetch(`/input/charcater/${n}.png`)).blob());

  const S1 = 43, S2 = 33;
  /* ---- PANEL A : flat corridor floor, both sizes, plus a 6x magnifier ---- */
  const padL = 96, cellW = 150, rowH = 120;
  const A = new OffscreenCanvas(padL + cellW * 8, rowH * 2 + 30 + S1 * 6 + 40);
  const a = A.getContext('2d');
  a.imageSmoothingEnabled = true; a.imageSmoothingQuality = 'high';
  a.fillStyle = '#081a23'; a.fillRect(0, 0, A.width, A.height);
  a.font = '13px monospace'; a.fillStyle = '#8fa6b0';
  a.fillText('43 device px', 6, 30); a.fillText('(near row)', 6, 46);
  a.fillText('33 device px', 6, 30 + rowH); a.fillText('(far row)', 6, 46 + rowH);
  NAMES.forEach((n, i) => {
    const im = imgs[n], cx = padL + i * cellW + cellW / 2;
    a.fillStyle = '#5b7683'; a.font = '12px monospace';
    a.fillText(n, padL + i * cellW + 8, 14);
    for (const [S, y] of [[S1, 34], [S2, 34 + rowH]]) {
      const k = S / Math.max(im.width, im.height);
      a.drawImage(im, cx - im.width * k / 2, y + (S1 - im.height * k) / 2, im.width * k, im.height * k);
    }
  });
  /* 6x magnifier of the 43px row: draw each at 43 to an offscreen, then blow up NEAREST */
  const magY = rowH * 2 + 30;
  a.fillStyle = '#8fa6b0'; a.font = '13px monospace';
  a.fillText('the same 43px sprites, magnified 6x NEAREST — this is exactly what ships', 6, magY + 16);
  NAMES.forEach((n, i) => {
    const im = imgs[n];
    const t = new OffscreenCanvas(S1, S1), tc = t.getContext('2d');
    tc.imageSmoothingEnabled = true; tc.imageSmoothingQuality = 'high';
    tc.fillStyle = '#081a23'; tc.fillRect(0, 0, S1, S1);
    const k = S1 / Math.max(im.width, im.height);
    tc.drawImage(im, (S1 - im.width * k) / 2, (S1 - im.height * k) / 2, im.width * k, im.height * k);
    a.imageSmoothingEnabled = false;
    a.drawImage(t, padL + i * cellW + (cellW - S1 * 6) / 2, magY + 26, S1 * 6, S1 * 6);
    a.imageSmoothingEnabled = true;
  });

  /* ---- PANEL B : on the REAL board plate ---- */
  const B = new OffscreenCanvas(plate.width, plate.height);
  const b = B.getContext('2d');
  b.drawImage(plate, 0, 0);
  b.imageSmoothingEnabled = true; b.imageSmoothingQuality = 'high';
  /* park sprites down the middle of the board at a spread of depths */
  const spots = [];
  const V = G.VIEW, k = plate.width / V.W;
  for (let i = 0; i < 8; i++) {
    const u = 4 + i * 5.5;                                   // row
    const col = 3 + (i % 4) * 6;
    const p = G.__povForTest ? G.__povForTest(col, u) : null;
    spots.push({ col, u, p });
  }
  return { info, plate: Array.from(new Uint8Array(await (await plate.convertToBlob({ type: 'image/png' })).arrayBuffer())),
           panelA: Array.from(new Uint8Array(await (await A.convertToBlob({ type: 'image/png' })).arrayBuffer())) };
}, NAMES);

await writeFile(OUT + '11-atsize-flat.png', Buffer.from(out.panelA));
await writeFile(OUT + '11-board-plate.png', Buffer.from(out.plate));
console.log(JSON.stringify(out.info, null, 1));
console.log('wrote 11-atsize-flat.png, 11-board-plate.png');
await browser.close();
