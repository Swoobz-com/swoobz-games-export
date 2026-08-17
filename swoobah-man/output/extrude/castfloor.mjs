/**
 * castfloor.mjs — THE FIGURE AT THE FLOOR OF THE SWING, at 377 CSS px.
 *
 * The verdict on "does the floor still read" is taken by LOOKING, so this makes
 * the pictures: the player on the row that draws the SMALLEST rung and on the
 * row that draws the LARGEST, on both reference phones, at the size the phone
 * hands the eye (377 CSS px) and again at 6x nearest-neighbour so the pixels can
 * be counted. It also prints the figure's height and its contrast against the
 * corridor it is standing in, because "legible" has a floor that is not a taste
 * number: WCAG 3:1 for a non-text graphical object.
 *
 *   node output/extrude/castfloor.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = process.argv[2] || '5188';
const CSS_W = 377;
const PHONES = [
  { id: 'pixel7', dpr: 2.625, rows: [4, 20, 46] },
  { id: 'iphone14pro', dpr: 3, rows: [4, 20, 46] },
];

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text'],
});
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => window.SwoobahGame && window.SwoobahGame.COIN.ready(), { timeout: 15000 });

const out = await page.evaluate(({ CSS_W, PHONES }) => {
  const G = window.SwoobahGame, M = window.SwoobahMaze, V = G.VIEW;
  const T = V.TILE;
  const shots = {}, rows = [];
  const lum = (R, Gg, B) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(R) + 0.7152 * f(Gg) + 0.0722 * f(B); };
  const isW = (g, c, r) => (r < 0 || r >= M.H || c < 0 || c >= M.W) ? true : M.isWall(g, c, r);
  const grid0 = M.build();
  const openNear = (r0) => {
    for (let d = 0; d < 12; d++) for (const c of [12 + d, 12 - d]) if (!isW(grid0, c, r0)) return c;
    return 12;
  };

  for (const ph of PHONES) {
    const devW = Math.round(CSS_W * ph.dpr);
    const cv = document.createElement('canvas');
    cv.width = devW; cv.height = Math.round(devW * V.H / V.W);
    const x = cv.getContext('2d', { willReadFrequently: true });
    G.__setContextsForTest(x, cv);
    const k = cv.width / V.W;
    for (const row of ph.rows) {
      const col = openNear(row);
      /* A and B: the sprite present and the sprite absent, so its own ink can be
       * isolated from the corridor by a differential rather than by a colour. */
      const shot = (present) => {
        V.CAM.zoom(1.62);
        const s = G.newGame();
        s.phase = 'play';
        s.player.x = col * T + T / 2; s.player.y = row * T + T / 2;
        s.player.col = col; s.player.row = present ? row : -1;
        for (const h of s.hunters) { h.row = -1; h.col = -1; h.x = -999; h.y = -999; }
        x.clearRect(0, 0, cv.width, cv.height); G.render(s);
        return x.getImageData(0, 0, cv.width, cv.height).data;
      };
      const A = shot(true), B = shot(false);
      const cell = V.cell(col, row);
      const cx = cell.cx * k, cy = cell.cy * k;
      const box = 14 * k;
      let y0 = 1e9, y1 = -1, n = 0;
      const ink = [], sur = [];
      for (let py = Math.max(0, Math.round(cy - box)); py <= Math.min(cv.height - 1, Math.round(cy + box * 0.4)); py++) {
        for (let px = Math.max(0, Math.round(cx - box)); px <= Math.min(cv.width - 1, Math.round(cx + box)); px++) {
          const i = (py * cv.width + px) * 4;
          if (A[i] === B[i] && A[i + 1] === B[i + 1] && A[i + 2] === B[i + 2]) {
            sur.push(lum(B[i], B[i + 1], B[i + 2]));
            continue;
          }
          n++; if (py < y0) y0 = py; if (py > y1) y1 = py;
          ink.push(lum(A[i], A[i + 1], A[i + 2]));
        }
      }
      ink.sort((p, q) => p - q); sur.sort((p, q) => p - q);
      const at = (v, f) => v[Math.min(v.length - 1, Math.floor(v.length * f))];
      const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      rows.push({ phone: ph.id, row, col,
                  figDevPx: y1 - y0 + 1, figCss: +((y1 - y0 + 1) / ph.dpr).toFixed(2),
                  inkPx: n,
                  contrast: +Math.max(ratio(at(ink, 0.95), at(sur, 0.5)), ratio(at(ink, 0.05), at(sur, 0.5))).toFixed(3) });
      /* The crops: the frame at 377, and the figure at 6x nearest-neighbour. */
      shot(true);
      const small = document.createElement('canvas');
      small.width = CSS_W; small.height = Math.round(CSS_W * V.H / V.W);
      const sx = small.getContext('2d');
      sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'high';
      sx.drawImage(cv, 0, 0, small.width, small.height);
      shots[`CASTFLOOR-${ph.id}-r${row}-ATSIZE377`] = small.toDataURL('image/png');
      const HALF = Math.round(13 * k);
      const qx = Math.max(0, Math.round(cx - HALF)), qy = Math.max(0, Math.round(cy - HALF * 1.6));
      const qw = Math.min(cv.width - qx, HALF * 2), qh = Math.min(cv.height - qy, Math.round(HALF * 2.2));
      const z = document.createElement('canvas');
      z.width = qw * 6; z.height = qh * 6;
      const zx = z.getContext('2d'); zx.imageSmoothingEnabled = false;
      zx.drawImage(cv, qx, qy, qw, qh, 0, 0, z.width, z.height);
      shots[`CASTFLOOR-${ph.id}-r${row}-6x`] = z.toDataURL('image/png');
    }
  }
  return { rows, shots };
}, { CSS_W, PHONES });

await browser.close();
for (const [k, url] of Object.entries(out.shots)) {
  writeFileSync(join(HERE, `${k}.png`), Buffer.from(url.split(',')[1], 'base64'));
}
console.log('\n  THE FIGURE AT EACH RUNG — 377 CSS px\n');
console.log('    phone          row  col   figure px (device / CSS)   ink px   vs corridor');
for (const r of out.rows) {
  console.log(`    ${r.phone.padEnd(13)} ${String(r.row).padStart(3)}  ${String(r.col).padStart(3)}   ` +
    `${String(r.figDevPx).padStart(9)} / ${r.figCss.toFixed(2).padStart(6)}        ` +
    `${String(r.inkPx).padStart(5)}   ${r.contrast.toFixed(2)}:1`);
}
console.log('\n  crops: output/extrude/CASTFLOOR-*.png\n');
