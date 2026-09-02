/* THE CAST PREVIEW CAMERA v2 — the WHOLE cast (player, hunter, 4 monsters) at REAL size on the REAL board.
 *
 *   node _preview-cast2.mjs <spriteDir> <tag> [--scale 1.3]
 *
 * v2 over _preview-cast.mjs: reads main_*, chaser_* AND ghost1..4_* (U/D/L/R) from the
 * sprite dir, photographs the four monsters flying over the ghost-house lanes, and takes
 * --scale, a multiplier on BOTH engine radii (1.3 = 0.70→0.91, the dot-budget ceiling of
 * HANDOFF S29 §0b item 2). Output dir: output/cast-v2/. Everything else is the v1 camera.
 *
 *
 *   node _preview-cast.mjs output/cast-preview/optA  optA
 *   node _preview-cast.mjs output/cast-preview/optA0 optA0
 *
 * NOT a gate. A CAMERA, and it changes NOTHING: `js/xlplay.js` still draws the
 * placeholder circles, and this script paints the candidate sprites on a
 * SEPARATE overlay canvas laid over the game canvas in the same CSS box at the
 * same DPR. Nothing in the project is edited to look at art.
 *
 * Why it has to be the real board and not a contact sheet: the board is drawn in
 * PERSPECTIVE, so one movement square is a different number of pixels at the top
 * of the plate than at the bottom, and the only question worth asking of a cast
 * plate — "is it still readable at the size it is actually going to be?" — has a
 * different answer per row. The sprite is therefore drawn at the size the engine
 * would draw it, derived from the engine's own numbers:
 *
 *     diameter = 2 * PLAYER_RADIUS_CELLS (0.70) * __cellPx(col, row)
 *     diameter = 2 * HUNTER_RADIUS_CELLS (0.78) * __cellPx(col, row)   [chaser]
 *
 * Both constants and __cellPx are read LIVE off window.SwoobahXLPlay, so this
 * picture cannot drift away from the build the way a hard-coded size would.
 *
 * At each position the four directions are laid out along the lane, 2 cells
 * apart: U at the position itself, then D, L, R at +2, +4, +6. That is the shot
 * that answers Tim's actual fear — "it must walk in 4 directions without
 * becoming ugly" — because the four are side by side under ONE board light, and
 * a light that rotated with the sprite shows up as four different-looking
 * characters in one row.
 *
 * Written per run:
 *   <tag>-desktop.png        1600x900 DPR 1, the whole board
 *   <tag>-crop-<pos>.png     the U sprite, 6x6 movement cells, 4x nearest-neighbour
 *   <tag>-quad-<pos>.png     all four directions at that position, 4x nearest
 *   <tag>-pixel7.png         412x915 DPR 2.625, the whole board
 *   <tag>-pixel7-crop.png    one 4x crop off the phone's DPR canvas
 *   <tag>-measure.json       the measured sprite diameter in CSS px per position
 *
 * The crops are taken from the DPR canvas and magnified with smoothing OFF, so
 * what is on screen is what is in the file — a browser-resampled screenshot
 * would hide exactly the softness this is looking for.
 */

import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'output/cast-v2/';
const SCALE = (() => { const i = process.argv.indexOf('--scale'); return i > 0 ? parseFloat(process.argv[i + 1]) : 1; })();
const VARIANT = (process.argv[2] || 'output/cast-preview/optA').replace(/[\\]/g, '/').replace(/\/+$/, '');
const TAG = (process.argv[3] || 'optA').replace(/[^\w-]/g, '');
const PORT = 5960 + (process.pid % 60);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };

const server = createServer((q, r) => {
  try {
    const rel = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[/\\]+/, '') || 'boardxl.html';
    const body = readFileSync(join(process.cwd(), rel));
    r.writeHead(200, { 'Content-Type': MIME[extname(rel)] || 'application/octet-stream', 'cache-control': 'no-store' });
    r.end(body);
  } catch { r.writeHead(404); r.end('not found'); }
});

/* WHERE THE CAST GETS PHOTOGRAPHED.
 * Every cell below is a lane cell on Tim's own 57x29 route grid except the two
 * tunnel stubs, where the mouth is a dead end by construction and the three
 * companion sprites necessarily sit off-lane. `spawn` is not listed: it is read
 * from playerCell() after the round starts, so it cannot go stale.
 * step = how the four directions march away from the anchor cell. */
const MAIN_SPOTS = [
  { pos: 'far', col: 13, row: 1, step: [2, 0] },       // top ring road, smallest cells
  { pos: 'ghosthouse', col: 13, row: 13, step: [2, 0] }, // the lane under the house
  { pos: 'tunnel', col: 0, row: 13, step: [2, 0] },    // left tunnel mouth
  { pos: 'near', col: 13, row: 27, step: [2, 0] },     // bottom ring road, biggest cells
];
const CHASER_SPOTS = [
  { pos: 'c-far', col: 33, row: 1, step: [2, 0] },
  { pos: 'c-mid', col: 5, row: 20, step: [2, 0] },
  { pos: 'c-tunnel', col: 56, row: 13, step: [-2, 0] },
  { pos: 'c-near', col: 33, row: 27, step: [2, 0] },
  { pos: 'c-spawnrow', col: 36, row: 23, step: [2, 0] },
];

const GHOST_SPOTS = [   // every cell a '1' on characterpacman/route-xl-tim-57x29.json route_rows
  { pos: 'g1-left', col: 1, row: 12, step: [2, 0], who: 'ghost1' },     // upper-left lane (row 20 collides with c-mid)
  { pos: 'g2-house', col: 35, row: 14, step: [2, 0], who: 'ghost2' },   // the lane right of the ghost house
  { pos: 'g3-right', col: 44, row: 20, step: [2, 0], who: 'ghost3' },   // lower-right lane
  { pos: 'g4-top', col: 3, row: 10, step: [2, 0], who: 'ghost4' },      // upper-left lane, small cells
];

/* ── PAGE SIDE ──────────────────────────────────────────────────────────── */

/** Start a round in MANUAL mode and report the square the player stands on. */
const START = `(async function () {
  const P = window.SwoobahXLPlay, R = window.SwoobahXLRound;
  P.__setManual(true);
  const st0 = P.roundState();
  if (st0.phase.kind === 'game' || st0.phase.kind === 'runup') R.forfeitRound(st0);
  await P.startRound();
  P.repaint();
  const st = P.roundState();
  return { cell: P.playerCell(), phase: st.phase.kind,
           playerR: P.PLAYER_RADIUS_CELLS, hunterR: P.HUNTER_RADIUS_CELLS };
})`;

/** Lay the overlay over the game canvas, load the eight sprites, draw every
 *  placement at the engine's own size, and hand back the measurements.
 *
 *  THE OVERLAY IS AN <img>, NOT A SECOND <canvas>, and that is not a style
 *  choice. Appending a second canvas over the game canvas makes headless
 *  Chrome's screenshot compositor hand back a BLACK game canvas — measured:
 *  mean luminance of the board area went 47.9 → 11.7 the moment an EMPTY
 *  overlay canvas was appended, while getImageData on the game canvas still
 *  read 84% inked. The sprites floated on a void and every in-page probe said
 *  the board was fine. So the sprites are drawn on an OFFSCREEN canvas that
 *  never enters the document (kept on window.__castOverlay, which is what the
 *  crops read), and the document only ever gets a decoded <img> of it. */
const DRAW = `(async function (variant, spots, scale) {
  const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL;
  const gc = document.querySelector('canvas');
  const box = gc.getBoundingClientRect();
  const dpr = gc.width / box.width;

  const ov = document.createElement('canvas');
  ov.width = gc.width; ov.height = gc.height;
  window.__castOverlay = ov;

  const load = (n) => new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => rej(new Error('missing sprite: ' + n));
    i.src = '/' + variant + '/' + n + '.png';
  });
  const S = {};
  for (const who of ['main', 'chaser', 'ghost1', 'ghost2', 'ghost3', 'ghost4'])
    for (const d of ['U', 'D', 'L', 'R']) S[who + d] = await load(who + '_' + d);

  const ctx = ov.getContext('2d');
  ctx.clearRect(0, 0, ov.width, ov.height);
  const measured = [];
  for (const sp of spots) {
    const rad = (sp.who === 'chaser' ? P.HUNTER_RADIUS_CELLS : P.PLAYER_RADIUS_CELLS) * scale;
    const cells = [];
    ['U', 'D', 'L', 'R'].forEach((d, i) => {
      const c = sp.col + sp.step[0] * i, r = sp.row + sp.step[1] * i;
      const xy = B.cellToScreen(c, r), s = P.__cellPx(c, r), dia = 2 * rad * s;
      ctx.drawImage(S[sp.who + d], xy[0] - dia / 2, xy[1] - dia / 2, dia, dia);
      cells.push({ dir: d, col: c, row: r, cellPxCanvas: +s.toFixed(2),
                   diameterCanvasPx: +dia.toFixed(2), diameterCssPx: +(dia / dpr).toFixed(2) });
    });
    const anchor = B.cellToScreen(sp.col, sp.row);
    const last = B.cellToScreen(sp.col + sp.step[0] * 3, sp.row + sp.step[1] * 3);
    const s0 = P.__cellPx(sp.col, sp.row);
    measured.push({
      pos: sp.pos, who: sp.who, anchorCell: [sp.col, sp.row],
      cellPxCss: +(s0 / dpr).toFixed(2),
      diameterCssPx: +(2 * rad * s0 / dpr).toFixed(2),
      radiusCells: rad,
      cells: cells,
      /* crop rectangles, in DPR canvas pixels */
      crop6: [Math.round(anchor[0] - 3 * s0), Math.round(anchor[1] - 3 * s0), Math.round(6 * s0), Math.round(6 * s0)],
      quad: [Math.round(Math.min(anchor[0], last[0]) - 3 * s0), Math.round(anchor[1] - 3 * s0),
             Math.round(Math.abs(last[0] - anchor[0]) + 6 * s0), Math.round(6 * s0)],
    });
  }
  const old = document.getElementById('cast-ov-img');
  if (old) old.remove();
  const img = document.createElement('img');
  img.id = 'cast-ov-img';
  img.style.cssText = 'position:fixed;left:' + box.left + 'px;top:' + box.top + 'px;'
    + 'width:' + box.width + 'px;height:' + box.height + 'px;'
    + 'pointer-events:none;z-index:9999;';
  img.src = ov.toDataURL('image/png');
  await img.decode();
  document.body.appendChild(img);

  return { dpr: dpr, canvas: [gc.width, gc.height], cssBox: [box.width, box.height], measured: measured };
})`;

/** Composite game canvas + overlay, cut one rectangle out of the DPR pixels and
 *  blow it up 4x with smoothing OFF. Clamped to the canvas so an edge cell can
 *  still be photographed. */
const CROP = `(function (rect, zoom) {
  const gc = document.querySelector('canvas'), ov = window.__castOverlay;
  let [x, y, w, h] = rect;
  x = Math.max(0, Math.min(gc.width - 1, x)); y = Math.max(0, Math.min(gc.height - 1, y));
  w = Math.max(1, Math.min(gc.width - x, w)); h = Math.max(1, Math.min(gc.height - y, h));
  const c = document.createElement('canvas');
  c.width = w * zoom; c.height = h * zoom;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(gc, x, y, w, h, 0, 0, w * zoom, h * zoom);
  g.drawImage(ov, x, y, w, h, 0, 0, w * zoom, h * zoom);
  return c.toDataURL('image/png');
})`;

/* ── NODE SIDE ──────────────────────────────────────────────────────────── */

const files = [];
function writePng(name, dataUrl) {
  const p = OUT + name;
  writeFileSync(p, Buffer.from(dataUrl.split(',')[1], 'base64'));
  files.push(p);
}

/** Screenshot, then check THE FILE — not the DOM. The in-page inked probe read
 *  84% while the PNG on disk was a black rectangle, because the defect was in
 *  the screenshot compositor and not in the canvas. A flat black 1600x900 PNG
 *  compresses to ~85KB; the lava plate does not go under ~700KB. Judging the
 *  artifact is the only check that could have caught it. */
async function shotFull(page, name, floorKB) {
  const p = OUT + name;
  await page.screenshot({ path: p });
  const kb = Math.round(statSync(p).size / 1024);
  if (kb < floorKB) throw new Error(`${name} is only ${kb}KB (floor ${floorKB}KB) — that is a BLANK board, not a board`);
  files.push(p);
  return kb;
}

async function shoot(browser, viewport, spots, label) {
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
  await page.setViewport(viewport);
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
  await page.waitForFunction('!!window.SwoobahXLPlay', { timeout: 30000 });

  const start = await page.evaluate(`(${START})()`);
  const all = [{ pos: 'spawn', col: start.cell[0], row: start.cell[1], step: [2, 0], who: 'main' }].concat(spots);
  const res = await page.evaluate(`(${DRAW})(${JSON.stringify(VARIANT)}, ${JSON.stringify(all)}, ${SCALE})`);

  /* SETTLE, and do not skip this. The board repaints on a requestAnimationFrame
   * the page schedules itself, so the very first screenshot after the overlay
   * goes up caught a BLACK game canvas with the sprites floating on nothing —
   * the crops, taken a moment later, had the lava plate. A picture of the cast
   * against a black void answers no question anybody asked. */
  await page.evaluate('window.SwoobahXLPlay.repaint()');
  await page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))');
  await new Promise((r) => setTimeout(r, 400));
  const inked = await page.evaluate(`(function () {
    const gc = document.querySelector('canvas');
    const d = gc.getContext('2d').getImageData(0, 0, gc.width, gc.height).data;
    let lit = 0;
    for (let i = 0; i < d.length; i += 4 * 997) if (d[i] + d[i + 1] + d[i + 2] > 40) lit++;
    return lit / Math.ceil(d.length / (4 * 997));
  })()`);
  if (inked < 0.2) throw new Error(`[${label}] the board is DARK (${(inked * 100).toFixed(1)}% inked) — the plate never painted, so this shot would be a lie`);
  console.log(`  [${label}] round phase ${start.phase} · spawn cell [${start.cell}] · canvas ${res.canvas.join('x')} @ DPR ${res.dpr.toFixed(3)} · board ${(inked * 100).toFixed(1)}% inked`);
  return { page, res, errs };
}

let browser;
try {
  if (!existsSync(CHROME)) throw new Error(`Chrome is not at ${CHROME}`);
  if (!existsSync(VARIANT)) throw new Error(`no such variant dir: ${VARIANT}`);
  if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });
  await new Promise((r) => server.listen(PORT, r));
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });

  const SPOTS = MAIN_SPOTS.map((s) => ({ ...s, who: 'main' }))
    .concat(CHASER_SPOTS.map((s) => ({ ...s, who: 'chaser' })))
    .concat(GHOST_SPOTS);

  /* (a) desktop, DPR 1 */
  const d = await shoot(browser, { width: 1600, height: 900, deviceScaleFactor: 1 }, SPOTS, 'desktop');
  console.log(`  [desktop] ${TAG}-desktop.png ${await shotFull(d.page, TAG + '-desktop.png', 700)}KB`);

  /* (b) the 4x nearest-neighbour crops */
  for (const m of d.res.measured) {
    writePng(`${TAG}-crop-${m.pos}.png`, await d.page.evaluate(`(${CROP})(${JSON.stringify(m.crop6)}, 4)`));
    writePng(`${TAG}-quad-${m.pos}.png`, await d.page.evaluate(`(${CROP})(${JSON.stringify(m.quad)}, 4)`));
  }
  const measure = { tag: TAG, variant: VARIANT, scale: SCALE, desktop: { dpr: d.res.dpr, canvas: d.res.canvas, cssBox: d.res.cssBox, measured: d.res.measured } };

  /* (c) the phone */
  const p7 = await shoot(browser, { width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true }, SPOTS, 'pixel7');
  console.log(`  [pixel7]  ${TAG}-pixel7.png ${await shotFull(p7.page, TAG + '-pixel7.png', 250)}KB`);
  const near = p7.res.measured.find((m) => m.pos === 'near') || p7.res.measured[0];
  writePng(`${TAG}-pixel7-crop.png`, await p7.page.evaluate(`(${CROP})(${JSON.stringify(near.quad)}, 4)`));
  measure.pixel7 = { dpr: p7.res.dpr, canvas: p7.res.canvas, cssBox: p7.res.cssBox, measured: p7.res.measured };

  writeFileSync(OUT + TAG + '-measure.json', JSON.stringify(measure, null, 2));
  files.push(OUT + TAG + '-measure.json');

  console.log('\n  MEASURED SPRITE DIAMETER (CSS px, at the anchor cell of each position)');
  console.log('  ' + 'position'.padEnd(13) + 'who'.padEnd(8) + 'cell'.padEnd(11) + 'desktop'.padEnd(11) + 'pixel7');
  for (const m of measure.desktop.measured) {
    const q = measure.pixel7.measured.find((x) => x.pos === m.pos);
    console.log('  ' + m.pos.padEnd(13) + m.who.padEnd(8)
      + `[${m.anchorCell}]`.padEnd(11)
      + `${m.diameterCssPx.toFixed(2)}`.padEnd(11)
      + `${q ? q.diameterCssPx.toFixed(2) : '-'}`);
  }
  const errs = d.errs.concat(p7.errs);
  if (errs.length) console.log('\n  PAGE ERRORS: ' + errs.slice(0, 4).join(' · '));

  console.log('\n  FILES');
  for (const f of files) console.log('    ' + f);
  process.exit(0);
} catch (e) {
  console.error('  PREVIEW ERROR:', (e && e.stack) || e);
  process.exit(1);
} finally {
  if (browser) await browser.close().catch(() => {});
  server.close();
}
