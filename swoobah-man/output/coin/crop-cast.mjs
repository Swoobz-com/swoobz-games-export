/* crop-cast.mjs — the CAST question, at a size a human can answer it at.
 *
 *   node output/coin/crop-cast.mjs [port]
 *
 * COIN-CAST.png shows the whole board, and at whole-board scale "does a
 * floating ball clutter the cast" is unanswerable. This crops the SAME three
 * sprite positions out of every panel of that composite at 2x, and adds the
 * same three crops from COIN-COMPARE.png (no cast) underneath, so the coin
 * field with and without a sprite standing in it can be compared directly.
 *
 * Reads only files this pass already wrote. Writes COIN-CAST-2x.png.
 */
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const PORT = process.argv[2] || '5231';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'output/coin';
const uri = (p) => 'data:image/png;base64,' + readFileSync(p).toString('base64');

const br = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'] });
const page = await br.newPage();
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });

const out = await page.evaluate(async (castU, cmpU) => {
  const V = window.SwoobahGame.VIEW;
  const K = 1040 / V.W;                       // the composite's panels are 1040 wide
  const load = (u) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = u; });
  const cast = await load(castU), cmp = await load(cmpU);
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h;
    return { c, x: c.getContext('2d') }; };

  /* the composite's own layout, from make-coin.mjs: GUT 26, panels 1040 wide,
   * cast sheet body at y 122, compare sheet body at y 132 */
  const PW = 1040, GUT = 26;
  const px = (i) => GUT + i * (PW + GUT);
  const spots = [[12, 44], [10, 33], [16, 30]];
  const names = ['1 — FLAT, AS IT SHIPS', '2 — RING / CORE', '3 — BALL, no anchor',
                 '4 — BALL + SHADOW', '5 — BALL + SHADOW 0.60'];

  const CW = 150, CH = 130, Z = 2;            // crop in device px, then 2x
  const rows = spots.length * 2;
  const W = 30 + 5 * (CW * Z + 30), H = 150 + rows * (CH * Z + 44);
  const A = mk(W, H);
  A.x.fillStyle = '#101318'; A.x.fillRect(0, 0, W, H);
  A.x.textBaseline = 'top';
  A.x.fillStyle = '#ffd166'; A.x.font = '700 26px system-ui, sans-serif';
  A.x.fillText('THE CAST, AT A SIZE THE QUESTION CAN BE ANSWERED AT — three sprite positions, 2x from the real Pixel 7 pixels.', 30, 18);
  A.x.fillStyle = '#8fa0b0'; A.x.font = '19px system-ui, sans-serif';
  A.x.fillText('Each pair of rows is the same board region WITH a sprite standing on a coin tile (upper) and WITHOUT one (lower).', 30, 52);
  A.x.fillText('The sprite is drawn AFTER the coins in every panel, so it covers what it stands on. The question is whether a', 30, 78);
  A.x.fillText('ball floating 1.02 tiles up now hangs in the sprite\u2019s face, or is lost against it.', 30, 104);

  spots.forEach((sp, si) => {
    const cell = V.cell(sp[0], sp[1]);
    const cx = Math.round(cell.cx * K), cy = Math.round(cell.cy * K);
    const sx = Math.max(0, cx - CW / 2), sy = Math.max(0, cy - CH * 0.62);
    for (let p = 0; p < 5; p++) {
      const X = 30 + p * (CW * Z + 30);
      const yA = 150 + (si * 2) * (CH * Z + 44), yB = 150 + (si * 2 + 1) * (CH * Z + 44);
      A.x.imageSmoothingEnabled = false;
      A.x.drawImage(cast, px(p) + sx, 122 + sy, CW, CH, X, yA, CW * Z, CH * Z);
      A.x.drawImage(cmp, px(p) + sx, 132 + sy, CW, CH, X, yB, CW * Z, CH * Z);
      A.x.imageSmoothingEnabled = true;
      A.x.strokeStyle = '#39404a'; A.x.lineWidth = 2;
      A.x.strokeRect(X - 1, yA - 1, CW * Z + 2, CH * Z + 2);
      A.x.strokeRect(X - 1, yB - 1, CW * Z + 2, CH * Z + 2);
      A.x.fillStyle = '#e8ecf2'; A.x.font = '700 18px system-ui, sans-serif';
      if (si === 0) A.x.fillText(names[p], X, yA - 26);
      A.x.fillStyle = '#8fa0b0'; A.x.font = '15px system-ui, sans-serif';
      if (p === 0) {
        A.x.fillText(`tile (${sp[0]},${sp[1]}) — sprite standing on it`, X, yA + CH * Z + 6);
        A.x.fillText(`tile (${sp[0]},${sp[1]}) — same region, no sprite`, X, yB + CH * Z + 6);
      }
    }
  });
  return A.c.toDataURL('image/png');
}, uri(`${OUT}/COIN-CAST.png`), uri(`${OUT}/COIN-COMPARE.png`));

writeFileSync(`${OUT}/COIN-CAST-2x.png`, Buffer.from(out.split(',')[1], 'base64'));
appendFileSync(`${OUT}/COIN-REPORT.txt`,
  '\n  ADDED AFTERWARDS by `node output/coin/crop-cast.mjs ' + PORT + '` (run it AFTER make-coin.mjs, which\n' +
  '  rewrites this file): output/coin/COIN-CAST-2x.png — the three sprite positions cropped out of\n' +
  '  COIN-CAST.png at 2x, each paired with the same region without a sprite. The whole-board cast sheet\n' +
  '  cannot answer "does the ball clutter the cast"; this can.\n');
console.log(`  ${OUT}/COIN-CAST-2x.png`);
await br.close();
