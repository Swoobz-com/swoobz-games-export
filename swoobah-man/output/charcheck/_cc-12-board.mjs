/* _cc-12-board.mjs — the eight PNGs ON THE REAL BOARD at real device truth, a
 * non-overlapping 6x magnifier of the shipped 43px tiles, and the REPROJECT test
 * (the vertical scale that would carry the art's measured brim ratio up to the
 * board's 0.50) shown at full size and at 43px.
 * READ-ONLY on input/.  Usage: node _cc-12-board.mjs [port]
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
await new Promise((r) => setTimeout(r, 900));

const out = await page.evaluate(async (NAMES) => {
  const G = window.SwoobahGame, V = G.VIEW;
  const cv = document.getElementById('screen');
  const k = cv.width / V.W;                                   // device px per logical px
  const imgs = {};
  for (const n of NAMES) imgs[n] = await createImageBitmap(await (await fetch(`/input/charcater/${n}.png`)).blob());
  const pngs = {}, info = {};

  /* ---------- 1. ON THE REAL BOARD ---------- */
  const B = new OffscreenCanvas(cv.width, cv.height), b = B.getContext('2d');
  b.drawImage(cv, 0, 0);
  b.imageSmoothingEnabled = true; b.imageSmoothingQuality = 'high';
  /* one sprite per row band, walked down the board so both extremes of depth show */
  const placed = [];
  NAMES.forEach((n, i) => {
    const row = 3 + i * 6, col = 2 + (i % 5) * 4;
    const c = V.cell(col, row);
    const wDev = (c.x1 - c.x0) * k * 1.05;                    // 1.05 cells wide, the shipped ratio
    const im = imgs[n], s = wDev / Math.max(im.width, im.height);
    const cx = c.cx * k, cy = c.cy * k;
    b.drawImage(im, cx - im.width * s / 2, cy - im.height * s * 0.62, im.width * s, im.height * s);
    placed.push({ n, col, row, spriteDevPx: +wDev.toFixed(2) });
  });
  info.placed = placed;
  pngs['12-on-board'] = Array.from(new Uint8Array(await (await B.convertToBlob({ type: 'image/png' })).arrayBuffer()));

  /* the same plate with NO sprites, for the A/B */
  const P = new OffscreenCanvas(cv.width, cv.height); P.getContext('2d').drawImage(cv, 0, 0);
  pngs['12-board-clean'] = Array.from(new Uint8Array(await (await P.convertToBlob({ type: 'image/png' })).arrayBuffer()));

  /* ---------- 2. NON-OVERLAPPING 6x MAGNIFIER of the 43px and 33px tiles ---------- */
  const MAG = 6, S1 = 43, S2 = 33, GAP = 14;
  const cellW = S1 * MAG + GAP, rowH = S1 * MAG + 34;
  const A = new OffscreenCanvas(cellW * 4 + GAP, rowH * 4 + 40), a = A.getContext('2d');
  a.fillStyle = '#081a23'; a.fillRect(0, 0, A.width, A.height);
  a.font = '15px monospace';
  const tile = (im, S) => {
    const t = new OffscreenCanvas(S, S), tc = t.getContext('2d');
    tc.imageSmoothingEnabled = true; tc.imageSmoothingQuality = 'high';
    tc.fillStyle = '#081a23'; tc.fillRect(0, 0, S, S);
    const s = S / Math.max(im.width, im.height);
    tc.drawImage(im, (S - im.width * s) / 2, (S - im.height * s) / 2, im.width * s, im.height * s);
    return t;
  };
  NAMES.forEach((n, i) => {
    const gx = (i % 4) * cellW + GAP, gy = Math.floor(i / 4) * rowH * 2 + 24;
    a.fillStyle = '#f0b542'; a.fillText(`${n}  43px`, gx, gy - 6);
    a.imageSmoothingEnabled = false;
    a.drawImage(tile(imgs[n], S1), gx, gy, S1 * MAG, S1 * MAG);
    a.fillStyle = '#8fa6b0'; a.fillText(`${n}  33px`, gx, gy + rowH - 6);
    a.drawImage(tile(imgs[n], S2), gx, gy + rowH, S2 * MAG, S2 * MAG);
    a.imageSmoothingEnabled = true;
  });
  pngs['12-magnified'] = Array.from(new Uint8Array(await (await A.convertToBlob({ type: 'image/png' })).arrayBuffer()));

  /* ---------- 3. THE REPROJECT TEST ---------- */
  /* The board's ground squash is 0.50; the art's brim measures 0.2512 (main) and
   * 0.1849 (chaser). A pure vertical scale multiplies the brim's minor axis and
   * therefore its ratio, so the factor that would land it on the board is
   * 0.50/0.2512 = 1.99 (main) and 0.50/0.1849 = 2.70 (chaser). Apply exactly that
   * and LOOK at what happens to the ball. */
  const FACT = { main: 1.99, chaser: 2.70 };
  const RW = 340;
  const Rc = new OffscreenCanvas(RW * 4 + 40, RW + 300), r = Rc.getContext('2d');
  r.fillStyle = '#081a23'; r.fillRect(0, 0, Rc.width, Rc.height);
  r.imageSmoothingEnabled = true; r.imageSmoothingQuality = 'high';
  r.font = '16px monospace';
  const pair = [['main_B', 1.99], ['chaser_B', 2.70]];
  pair.forEach(([n, f], i) => {
    const im = imgs[n], base = i * RW * 2 + 10;
    const s = RW / Math.max(im.width, im.height);
    r.fillStyle = '#8fa6b0'; r.fillText(`${n} as delivered`, base, 20);
    r.drawImage(im, base, 30, im.width * s, im.height * s * 1);
    r.fillStyle = '#f0b542'; r.fillText(`${n} x${f} vertical`, base + RW + 10, 20);
    r.drawImage(im, base + RW + 10, 30, im.width * s, im.height * s * f);
  });
  /* and the same two at 43px, side by side, plain vs stretched */
  const yy = RW * 1.6 + 60;
  r.fillStyle = '#8fa6b0'; r.fillText('at the shipped 43px, 6x magnified:  delivered | x-vertical', 10, yy - 10);
  pair.forEach(([n, f], i) => {
    const im = imgs[n];
    for (const [lab, fy] of [['delivered', 1], [`x${f}`, f]]) {
      const t = new OffscreenCanvas(43, 43), tc = t.getContext('2d');
      tc.imageSmoothingEnabled = true; tc.imageSmoothingQuality = 'high';
      tc.fillStyle = '#081a23'; tc.fillRect(0, 0, 43, 43);
      const s = 43 / Math.max(im.width, im.height);
      tc.drawImage(im, (43 - im.width * s) / 2, (43 - im.height * s * fy) / 2, im.width * s, im.height * s * fy);
      const gx = 10 + (i * 2 + (fy === 1 ? 0 : 1)) * (43 * 6 + 20);
      r.imageSmoothingEnabled = false; r.drawImage(t, gx, yy, 43 * 6, 43 * 6); r.imageSmoothingEnabled = true;
      r.fillStyle = fy === 1 ? '#8fa6b0' : '#f0b542'; r.fillText(`${n} ${lab}`, gx, yy + 43 * 6 + 18);
    }
  });
  pngs['12-reproject'] = Array.from(new Uint8Array(await (await Rc.convertToBlob({ type: 'image/png' })).arrayBuffer()));

  info.deviceTruth = { canvasDevW: cv.width, canvasDevH: cv.height, dpr: devicePixelRatio, logicalPerDev: +k.toFixed(4),
    nearTileDevW: +((V.cell(1, V.ROWS - 1).x1 - V.cell(1, V.ROWS - 1).x0) * k).toFixed(2),
    farTileDevW: +((V.cell(1, 0).x1 - V.cell(1, 0).x0) * k).toFixed(2) };
  return { pngs, info };
}, NAMES);

for (const k of Object.keys(out.pngs)) { await writeFile(OUT + `${k}.png`, Buffer.from(out.pngs[k])); console.log('wrote ' + OUT + `${k}.png`); }
console.log(JSON.stringify(out.info, null, 1));
await browser.close();
