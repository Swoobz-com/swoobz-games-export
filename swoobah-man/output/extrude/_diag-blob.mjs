/* One-off: the same crop with the coin layer ON and OFF, so a dark ellipse can
 * be attributed to the coin layer or to the board rather than guessed at. */
import puppeteer from 'puppeteer-core';
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = process.argv[2] || '5188';
const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text'],
});
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => window.SwoobahGame && window.SwoobahGame.COIN.ready(), { timeout: 15000 });
const shots = await page.evaluate(() => {
  const G = window.SwoobahGame, V = G.VIEW, T = V.TILE;
  const cv = document.createElement('canvas');
  cv.width = 1131; cv.height = Math.round(1131 * V.H / V.W);
  const x = cv.getContext('2d', { willReadFrequently: true });
  G.__setContextsForTest(x, cv);
  const k = cv.width / V.W;
  const out = {};
  for (const noOrbs of [false, true]) {
    V.CAM.zoom(1.62);
    const s = G.newGame();
    s.player.x = 4 * T + T / 2; s.player.y = 2 * T + T / 2; s.player.col = 4; s.player.row = 2;
    for (const h of s.hunters) { h.row = -1; h.col = -1; h.x = -999; h.y = -999; }
    s.phase = 'play';
    if (noOrbs) for (let i = 0; i < s.grid.orbs.length; i++) { s.grid.orbs[i] = false; s.grid.power[i] = false; }
    x.clearRect(0, 0, cv.width, cv.height); G.render(s);
    const cell = V.cell(9, 1);
    const HALF = 11 * k;
    const sx = Math.max(0, Math.round(cell.cx * k - HALF)), sy = Math.max(0, Math.round(cell.cy * k - HALF));
    const sw = Math.round(HALF * 2), sh = Math.round(HALF * 2);
    const z = document.createElement('canvas');
    z.width = sw * 8; z.height = sh * 8;
    const zx = z.getContext('2d'); zx.imageSmoothingEnabled = false;
    zx.drawImage(cv, sx, sy, sw, sh, 0, 0, z.width, z.height);
    out[noOrbs ? 'BLOB-COINS-OFF' : 'BLOB-COINS-ON'] = z.toDataURL('image/png');
  }
  return out;
});
await browser.close();
for (const [k, url] of Object.entries(shots)) {
  writeFileSync(join(HERE, `${k}.png`), Buffer.from(url.split(',')[1], 'base64'));
}
console.log('wrote', Object.keys(shots).join(' '));
