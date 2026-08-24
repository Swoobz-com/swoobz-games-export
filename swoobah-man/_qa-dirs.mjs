/**
 * _qa-dirs.mjs — the death in all four headings. Not part of the build.
 *
 * The prologue's whole claim is that the revealed dot sits ON ITS TILE, at the
 * same 2×2 every other dot uses. The player's body is centred on his PIXEL
 * position, which is up to 4 px off the tile centre at the moment the eat
 * registers, and that offset points a different way for each heading. So check
 * all four, and check that the seize silhouette lands on the body the prologue
 * was still wearing.
 */
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const PORT = process.argv[2] || '5188';
const OUT = process.argv[3] || 'shots-death';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 1200, deviceScaleFactor: 1 });
const cdp = await page.createCDPSession();
await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 500));

const res = await page.evaluate(() => {
  const G = window.SwoobahGame, M = window.SwoobahMaze, E = window.SwoobahEntities;
  const canvas = document.getElementById('screen');
  const V = window.SwoobahGame.VIEW;            // geometry from the engine, never hardcoded
  const scale = canvas.width / V.W;
  /* `const TILE = 8, MAZE_Y = 24` used to sit here, and BOTH were wrong. TILE
   * is the engine's and always was; MAZE_Y was the board's top margin, which
   * was 1 (not 24) before the camera and is PAD_TOP now — so every crop this
   * probe took was reading the wrong strip of canvas while reporting a result.
   * There is no `MAZE_Y + row * TILE` mapping left at all: a tile's screen box
   * comes from the projection, which is what V.cell() is for. */
  const TILE = V.TILE;

  /* Arrive on (col,row) travelling `dir`, exactly as the engine would: the eat
   * registers on the frame the tile index changes, so the body sits against the
   * tile edge it entered from. */
  const SETUP = {
    left:  { col: 6, row: 5, x: 6 * 8 + 7, y: 5 * 8 + 4 },
    right: { col: 6, row: 5, x: 6 * 8 + 0, y: 5 * 8 + 4 },
    up:    { col: 6, row: 5, x: 6 * 8 + 4, y: 5 * 8 + 7 },
    down:  { col: 6, row: 5, x: 6 * 8 + 4, y: 5 * 8 + 0 },
  };
  const FRAMES = [0, 1, 6, 9, 25, 49, 89];
  const MAG = 14, CROP = 3, cell = CROP * TILE * MAG;
  const dirs = Object.keys(SETUP);

  const sheet = document.createElement('canvas');
  sheet.width = FRAMES.length * (cell + 4) + 4;
  sheet.height = dirs.length * (cell + 18) + 4;
  sheet.id = 'qa-dirs';
  sheet.style.cssText = 'position:absolute;left:0;top:0;z-index:99999;background:#101418';
  document.body.appendChild(sheet);
  const sc = sheet.getContext('2d');
  sc.imageSmoothingEnabled = false;
  sc.fillStyle = '#101418'; sc.fillRect(0, 0, sheet.width, sheet.height);

  const probe = document.createElement('canvas');
  probe.width = V.W; probe.height = V.H;
  const pc = probe.getContext('2d', { willReadFrequently: true });
  pc.imageSmoothingEnabled = false;

  const S = G.state();
  S.paused = true;
  const report = [];

  dirs.forEach((dir, di) => {
    const set = SETUP[dir];
    const s = G.newGame();
    s.hunters = [];
    s.round.phase = { kind: 'active' };
    s.round.rung = 0; s.round.survived = 0; s.round.outcome = null;
    s.round.wagerLamports = 10000000n;
    s.warden = null; s.phase = 'play'; s.idleFrames = 0;
    s.player.x = set.x; s.player.y = set.y;
    s.player.col = set.col; s.player.row = set.row;
    s.player.dir = dir; s.player.wantDir = null;
    s.grid.orbs[M.key(set.col, set.row)] = true;
    G.tick(s);
    if (s.phase !== 'dying') { report.push({ dir, error: 'no death: ' + s.phase }); return; }

    /* A 3x3-tile crop AROUND the tile he dies on, in SCREEN space: the block's
     * far-top-left corner to its near-bottom-right one, lifted by V.WALL so the
     * stone standing in front of the tile is inside the crop rather than
     * cutting it off. Square, because the sheet lays the frames out square. */
    const nw = V.cell(set.col - 1, set.row - 1), se = V.cell(set.col + 1, set.row + 1);
    const cx0 = nw.x0, cy0 = nw.y0 - V.WALL;
    const cw = Math.max(se.x1 - nw.x0, se.y1 - cy0);
    const seen = {};
    for (let f = 0, fi = 0; f <= 100; f++) {
      // render into the REAL canvas so the crop can be read back at 1:1
      G.render(s);
      if (FRAMES.includes(f)) {
        const gx = fi * (cell + 4) + 4, gy = di * (cell + 18) + 16;
        sc.drawImage(canvas, cx0 * scale, cy0 * scale, cw * scale, cw * scale, gx, gy, cell, cell);
        sc.fillStyle = '#8fa'; sc.font = '12px monospace';
        sc.fillText(dir + ' f' + f, gx + 2, gy - 4);
        fi++;
        pc.drawImage(canvas, 0, 0, V.W * scale, V.H * scale, 0, 0, V.W, V.H);
        /* the tile's OWN projected box, not a TILE x TILE square at a flat
         * offset — under the camera a tile is neither square nor 8 px */
        const t = V.cell(set.col, set.row);
        const d = pc.getImageData(Math.round(t.x0), Math.round(t.y0),
                                  Math.max(1, Math.round(t.x1 - t.x0)),
                                  Math.max(1, Math.round(t.y1 - t.y0))).data;
        const h = {};
        for (let i = 0; i < d.length; i += 4) {
          const k = '#' + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
          h[k] = (h[k] || 0) + 1;
        }
        seen['f' + f] = Object.entries(h).sort((a, b) => b[1] - a[1]).slice(0, 4)
          .map(([k, v]) => k + ':' + v).join(' ');
      }
      G.tick(s);
    }
    report.push({ dir, tileColours: seen });
  });
  return { report, sheet: [sheet.width, sheet.height] };
});

mkdirSync(OUT, { recursive: true });
const el = await page.$('#qa-dirs');
await el.screenshot({ path: join(OUT, 'dirs.png') });
await browser.close();

for (const r of res.report) {
  console.log('\n' + r.dir.toUpperCase() + (r.error ? '  ERROR ' + r.error : ''));
  if (r.tileColours) for (const [f, c] of Object.entries(r.tileColours)) console.log('   ' + f.padEnd(5) + c);
}
