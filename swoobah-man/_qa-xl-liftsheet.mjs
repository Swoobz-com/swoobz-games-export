/* THE PICTURE TIM PICKS FROM. One sheet, the six levitation notches on the
 * same crop of his own board, flat and then on the plate. Numbers rank; the
 * frames decide -- so the labels carry the height in BOARD pixels (the 1740 px
 * flat board), not in whatever the editor happened to be scaled to.
 *
 * The drift is pinned to phase 0 so the six crops differ by LIFT alone.
 *   node _qa-xl-liftsheet.mjs
 */
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';

const PORT = 5348;
const OUT = 'output/boardxl/tim/';
mkdirSync(OUT, { recursive: true });
const LIFT_STEPS = [0, 0.10, 0.18, 0.26, 0.36, 0.48];
const BOARD_W = 1740, BOARD_H = 1140;   /* the rectified flat board */

const html = readFileSync('tools/mapeditor/mapeditor.html');
const srv = createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end(html); });
await new Promise((r) => srv.listen(PORT, r));

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const settle = (ms = 260) => new Promise((r) => setTimeout(r, ms));

try {
  const p = await browser.newPage();
  await p.setViewport({ width: 1900, height: 1200, deviceScaleFactor: 2 });
  await p.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle0' });
  await p.evaluate(() => localStorage.removeItem('swoobah-board-editor-v1'));
  await p.reload({ waitUntil: 'networkidle0' });
  await p.waitForFunction("document.getElementById('out').value.length>100", { timeout: 20000 });
  await p.click('#lDot'); await settle(250);
  await p.evaluate(() => {
    if (document.getElementById('bPreview').getAttribute('aria-pressed') !== 'true')
      document.getElementById('bPreview').click();
  });
  await p.evaluate(() => window.pinBob(0));
  await settle(400);

  const spec = JSON.parse(await p.$eval('#out', (e) => e.value));
  const MC = spec.movement_grid.cols, MR = spec.movement_grid.rows;

  /* the densest 10 x 6 box of pellets, so the crop shows a real corridor and
   * not a corner of lava */
  const BW = 10, BH = 6;
  const has = new Set(spec.pellets.map((q) => q.route_cell.join(',')));
  let best = null;
  for (let j = 1; j + BH < MR - 1; j++) for (let i = 1; i + BW < MC - 1; i++) {
    let n = 0;
    for (let b = 0; b < BH; b++) for (let a = 0; a < BW; a++) if (has.has((i + a) + ',' + (j + b))) n++;
    if (!best || n > best.n) best = { i, j, n };
  }
  const U0 = best.i / MC, U1 = (best.i + BW) / MC;
  const V0 = best.j / MR, V1 = (best.j + BH) / MR;
  console.log(`  crop: movement cells ${best.i},${best.j} + ${BW}x${BH}  (${best.n} pellets)`);

  const setNotch = async (n) => {
    for (let k = 0; k < LIFT_STEPS.length; k++) await p.click('#lfMinus');
    for (let k = 0; k < n; k++) await p.click('#lfPlus');
    await p.evaluate(() => window.pinBob(0));
    await settle(240);
  };
  /* crop straight out of the canvas backing store, so no page chrome creeps in */
  const crop = (u0, v0, u1, v1) => p.evaluate((u0, v0, u1, v1) => {
    const cv = document.getElementById('board');
    const x = Math.round(u0 * cv.width), y = Math.round(v0 * cv.height);
    const w = Math.round((u1 - u0) * cv.width), h = Math.round((v1 - v0) * cv.height);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d').drawImage(cv, x, y, w, h, 0, 0, w, h);
    return c.toDataURL('image/png');
  }, u0, v0, u1, v1);

  const flat = [], plate = [];
  for (let n = 0; n < LIFT_STEPS.length; n++) { await setNotch(n); flat.push(await crop(U0, V0, U1, V1)); }

  /* the same thing on the plate. The perspective view is the whole plate, so
   * the crop is taken through the same projection the editor draws with. */
  await p.click('#vPersp'); await settle(600);
  const pq = await p.evaluate((u0, v0, u1, v1) => {
    /* four corners of the crop, projected, then their bounding box */
    const cv = document.getElementById('board');
    return { w: cv.width, h: cv.height };
  }, U0, V0, U1, V1);
  for (const n of [0, 2, 4]) {
    await setNotch(n);
    plate.push(await crop(U0 * 0.96 + 0.02, V0 * 0.96 + 0.06, U1 * 0.96 + 0.06, V1 * 0.96 + 0.10));
  }
  await p.click('#vFlat'); await settle(300);

  /* ------------------------------------------------------------ the sheet -- */
  const sheet = await p.evaluate(async (flat, plate, LIFT_STEPS, BOARD_W, BOARD_H, MC, MR) => {
    const load = (u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = u; });
    const F = await Promise.all(flat.map(load));
    const P = await Promise.all(plate.map(load));
    const cellPx = Math.min(BOARD_W / MC, BOARD_H / MR);

    const PAD = 26, GAP = 18, LAB = 46, HEAD = 108, SUB = 54;
    const CW = 380;                                   /* every tile the same width */
    const fs = (im) => CW / im.width;
    const rowH = (ims) => Math.round(Math.max(...ims.map((i) => i.height * fs(i))));
    const h1 = rowH(F), h2 = rowH(P);
    const W = PAD * 2 + CW * 3 + GAP * 2;
    const H = HEAD + (LAB + h1 + GAP) * 2 + SUB + LAB + h2 + PAD;

    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    x.fillStyle = '#0d0f14'; x.fillRect(0, 0, W, H);

    x.fillStyle = '#e9eef5';
    x.font = '600 30px Geist, system-ui, sans-serif';
    x.fillText('SWOOBAH MAN - how high should a dot float?', PAD, 44);
    x.fillStyle = '#8d99ab';
    x.font = '400 17px Geist, system-ui, sans-serif';
    x.fillText('Same crop of your board, same six pellets, drift held still. Only the height changes.', PAD, 72);
    x.fillText('Pick a number. 2 is what is in the tool right now.', PAD, 94);

    const tile = (im, col, top, label, note, on) => {
      const s = fs(im), w = CW, h = Math.round(im.height * s);
      const px = PAD + col * (CW + GAP);
      x.fillStyle = on ? '#7ce8ff' : '#c8d2df';
      x.font = (on ? '600 ' : '400 ') + '19px Geist, system-ui, sans-serif';
      x.fillText(label, px, top + 21);
      x.fillStyle = '#7b8798';
      x.font = '400 15px Geist, system-ui, sans-serif';
      x.fillText(note, px, top + 40);
      x.drawImage(im, px, top + LAB, w, h);
      x.strokeStyle = on ? 'rgba(124,232,255,.85)' : 'rgba(255,255,255,.14)';
      x.lineWidth = on ? 2 : 1;
      x.strokeRect(px + .5, top + LAB + .5, w - 1, h - 1);
      return h;
    };

    let top = HEAD;
    for (let n = 0; n < 6; n++) {
      const col = n % 3;
      if (n === 3) top += LAB + h1 + GAP;
      const px = (LIFT_STEPS[n] * cellPx);
      tile(F[n], col, top, 'notch ' + n,
           n === 0 ? 'flat on the stone' : px.toFixed(1) + ' px above the square',
           n === 2);
    }
    top += LAB + h1 + GAP;
    x.fillStyle = '#e9eef5';
    x.font = '600 21px Geist, system-ui, sans-serif';
    x.fillText('and the same three on the plate', PAD, top + 34);
    top += SUB;
    [0, 2, 4].forEach((n, k) => {
      tile(P[k], k, top, 'notch ' + n,
           n === 0 ? 'flat on the stone' : (LIFT_STEPS[n] * cellPx).toFixed(1) + ' px', n === 2);
    });
    return c.toDataURL('image/png');
  }, flat, plate, LIFT_STEPS, BOARD_W, BOARD_H, MC, MR);

  writeFileSync(OUT + 'LIFT-SHEET.png', Buffer.from(sheet.split(',')[1], 'base64'));
  console.log(`  wrote ${OUT}LIFT-SHEET.png`);
} finally {
  await browser.close();
  srv.close();
}
