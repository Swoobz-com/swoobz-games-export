/* castsheet.mjs — THE CAST AT TRUE PIXEL-7 SIZE, FOR TIM'S EYE.
 *
 * castfloor.mjs measures where the DISTINCTION dies. Where it stops READING is
 * a look decision and this project sends look decisions to Tim, so this writes
 * the thing he judges: the whole crew, on the real board, at the real device
 * scale, at each rung the width fork actually produces — with no upscaling, no
 * crop zoom and no re-rendering at a convenient size.
 *
 * The strip is written at DEVICE resolution (2.625x on a Pixel 7) so that
 * viewing it 1:1 on a desktop shows it 2.625x LARGER than the phone does. The
 * true CSS size of every cell is printed on the sheet, and a 2.625x downscale
 * of this file is what the phone shows.
 *
 *   node output/mapround/castsheet.mjs [port]
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scaffold } from './board.mjs';
import { serve, assertTook } from './serve.mjs';
import { launch, openPage, DEVICES, LAYOUT_PROBE } from './pose.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const SHOTS = join(HERE, 'frames');
mkdirSync(SHOTS, { recursive: true });
const PORT = Number(process.argv[2] || 5844);

/* all six on ONE row, all on EVEN columns so castPose's (col+row)&1 parity —
 * and therefore the hunters' pose — is the same for every one of them, and all
 * of them more than CAST_DANGER_TILES (5) from the player so none is posed FLAT
 * while the others are not. */
const SHEET = `(function (o) {
  const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze;
  const S = G.state();
  S.paused = true;
  S.round.phase = { kind: 'active' };
  S.round.survived = 1e9; S.round.rung = 0; S.round.outcome = null;
  S.warden = null; S.idleFrames = 0; S.phase = 'play'; S.justAte = 0;
  G.COIN.draw(false);
  V.CAM.zoom(o.zoom);
  /* ⚠ THE ROW MUST BE THE MID ROW, NOT THE FIRST OPEN ONE. The cast is scaled by
   * povSCast(row), which is ~1/KX at the far edge and 1 at the mid row — so a
   * sheet shot on the outer ring shows the cast a third smaller than the same
   * board's mid-row cast AND can land on a different snap rung, which is how the
   * first version of this sheet showed 27 and 28 at visibly different sizes when
   * CASTFLOOR.txt measures both on the same 72 px rung. Search outward from the
   * middle for a row that is open all the way across. */
  let row = -1;
  const mid = Math.round(V.ROWS / 2);
  for (let d = 0; d < V.ROWS && row < 0; d++) {
    for (const r of [mid - d, mid + d]) {
      if (r < 1 || r >= V.ROWS - 1 || row >= 0) continue;
      let open = 0;
      for (let c = 1; c < V.COLS - 1; c++) if (!M.isWall(S.grid, c, r)) open++;
      if (open >= V.COLS - 2) row = r;
    }
  }
  if (row < 0) throw new Error('no fully open row');
  /* even step so castPose's (col+row)&1 parity is the same for every hunter.
   * ⚠ EVERY HUNTER IS WITHIN CAST_DANGER_TILES (5) OF THE PLAYER ON THIS ROW —
   * six characters more than 5 apart needs 31+ columns — so they are all in the
   * FLAT (danger) pose. That is a real in-game pose and it is the same for all
   * of them, so the comparison is fair; it is simply not the resting pose. */
  const step = 2 * Math.floor((V.COLS - 4) / 12);
  const cols = [];
  for (let i = 0; i < 6; i++) cols.push(2 + i * step);
  const put = (e, c) => { e.col = c; e.row = row; e.x = c * V.TILE + V.TILE / 2; e.y = row * V.TILE + V.TILE / 2; };
  put(S.player, cols[0]); S.player.dir = 'up';
  S.hunters.forEach((h, i) => { h.eaten = false; h.mode = 'patrol'; put(h, cols[i + 1]); });
  S.frame = 0;
  G.render(S);                    // the CUT (setZoom cleared camReady)
  S.frame = 0;
  S.paused = false; G.render(S); S.paused = true;
  const cv = document.querySelector('canvas');
  const k = cv.width / V.W;
  const pts = cols.map((c) => V.point(c * V.TILE + V.TILE / 2, row * V.TILE + V.TILE / 2));
  return { png: cv.toDataURL('image/png'), k, row, cols,
           anchors: pts.map((p) => ({ x: p.x * k, y: p.y * k })),
           canvas: { w: cv.width, h: cv.height } };
})`;

const CASES = [
  { tag: 'SHIPPED 25x50 @1.62 — what ships today', W: 25, H: 50, scaf: false, z: 1.62 },
  { tag: '27x31 whole-board @1.01', W: 27, H: 31, scaf: true, z: 1.01 },
  { tag: '28x31 whole-board @1.01', W: 28, H: 31, scaf: true, z: 1.01 },
  { tag: '29x31 whole-board @1.01', W: 29, H: 31, scaf: true, z: 1.01 },
];

let browser = null, server = null;
const strips = [];
try {
  browser = await launch();
  for (const c of CASES) {
    server = await serve(PORT, c.scaf ? { mazeSrc: (await scaffold(c.W, c.H)).src } : {});
    try {
      const page = await openPage(browser, PORT, DEVICES.pixel7);
      try {
        await assertTook(page, { COLS: c.W, ROWS: c.H, scaffold: c.scaf || undefined });
        const lay = await page.evaluate(LAYOUT_PROBE);
        const r = await page.evaluate(`${SHEET}({ zoom: ${c.z} })`);
        strips.push({ ...c, ...r, tileCSS: lay.tileCSS * c.z, dpr: lay.dpr });
      } finally { await page.close(); }
    } finally { await new Promise((x) => server.close(x)); server = null; }
  }

  /* compose in a page: crop a band around each strip's anchors and stack them */
  const cp = await browser.newPage();
  const png = await cp.evaluate(async (data) => {
    const imgs = await Promise.all(data.map((s) => new Promise((res, rej) => {
      const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = s.png;
    })));
    /* ONE crop window for every row, in DEVICE px. Not per-row: a window sized
     * to each board's own tile makes a 72 px sprite in a narrow window look
     * smaller than the same 72 px sprite in a wide one, which is exactly the
     * illusion the first two versions of this sheet produced. Same window, same
     * scale, no resampling — the only thing that differs between rows is the
     * sprite. */
    const CROP_W = 132, CROP_H = 168;
    const BAND = data.map(() => CROP_H);
    const LABEL = 34, PADX = 16;
    const W = 1100;
    const H = data.reduce((a, s, i) => a + BAND[i] + LABEL + 14, 24);
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const x = cv.getContext('2d');
    x.imageSmoothingEnabled = false;
    x.fillStyle = '#0b0d12'; x.fillRect(0, 0, W, H);
    let y = 12;
    for (let i = 0; i < data.length; i++) {
      const s = data[i], im = imgs[i];
      x.fillStyle = '#FFC83D';
      x.font = '600 15px Consolas, monospace';
      /* NO cast-cell number on the label: the DRAWN cell is castSnapH's snapped
       * multiple of 24, not 13*dscale*z, and printing the unsnapped figure here
       * would contradict CASTFLOOR.txt by up to 20%. The snapped cell is in
       * CASTFLOOR.txt and this sheet is for the EYE. */
      x.fillText(`${s.tag}   tile ${s.tileCSS.toFixed(2)} CSS px   ` +
                 `[drawn at ${s.dpr}x device scale — the phone shows this ${s.dpr}x SMALLER · mid row · FLAT pose]`, PADX, y + 17);
      y += LABEL;
      const bh = BAND[i];
      /* one crop per character, laid out left to right at 1:1 device px */
      /* one crop per character, at 1:1 device px, no wider than the gap between
       * two characters on the board — otherwise each cell shows its neighbour too */
      const cw = CROP_W, slot = Math.round(W / 6);
      for (let j = 0; j < 6; j++) {
        const a = s.anchors[j];
        const sx = Math.round(a.x - cw / 2), sy = Math.round(a.y - bh * 0.86);
        x.drawImage(im, sx, sy, cw, bh, j * slot + Math.round((slot - cw) / 2), y, cw, bh);
        x.strokeStyle = '#ffffff22'; x.lineWidth = 1;
        x.strokeRect(j * slot + Math.round((slot - cw) / 2) + 0.5, y + 0.5, cw - 1, bh - 1);
      }
      y += bh + 14;
    }
    return cv.toDataURL('image/png');
  }, strips.map((s) => ({ png: s.png, anchors: s.anchors, tag: s.tag, tileCSS: s.tileCSS,
                          k: s.k, z: s.z, dpr: s.dpr, cellCSS: 13 * s.k * s.z / s.dpr })));
  await cp.close();
  writeFileSync(join(SHOTS, 'CAST-AT-TRUE-SIZE.png'), Buffer.from(png.split(',')[1], 'base64'));
  for (const s of strips)
    writeFileSync(join(SHOTS, `castrow-${s.W}x${s.H}-z${s.z}.png`), Buffer.from(s.png.split(',')[1], 'base64'));
  console.log('  wrote frames/CAST-AT-TRUE-SIZE.png and 4 full castrow frames');
} catch (e) {
  console.log('FAILED: ' + e.stack);
  process.exitCode = 1;
} finally {
  if (server) await new Promise((r) => server.close(r));
  if (browser) await browser.close();
}
