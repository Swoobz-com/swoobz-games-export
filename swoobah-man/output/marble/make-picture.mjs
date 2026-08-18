/* THE PICTURE — a real portion of the REAL board, built out of the REAL marble
 * pieces, in the REAL camera, at REAL phone scale, beside the game as it draws
 * today.  Read-only on everything; writes only into output/marble/.
 *
 * MAPPING (the only one that can draw this board — see the report):
 *   the kit's 85px BAR CROSS-SECTION is ONE GAME TILE.
 *   Each wall tile takes an 85x85 TOP-FACE crop chosen by its 4-neighbour
 *   signature, plus an 85x130 SOUTH-FACE crop when the tile south of it is
 *   floor.  The two are scaled SEPARATELY, because the game's ground squashes
 *   with depth while its extrusion is CONSTANT — one uniform scale cannot do
 *   both.  That split IS the named cost.
 *
 * Every source rect below was MEASURED (probe3), not read off a filename.
 *
 * Usage: node output/marble/make-picture.mjs [port]     (default 5231)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const PORT = process.argv[2] || '5231';
const P = (f) => 'data:image/png;base64,' + readFileSync('input/carrara-marble/' + f).toString('base64');
const KIT = {
  vbar: P('straight-long-vertical.png'),
  hbar: P('straight-long-horizontal.png'),
  cNW: P('corner-l-open-top-left.png'),
  cNE: P('corner-l-open-top-right.png'),
  cES: P('corner-7-open-bottom-right.png'),
  cSW: P('corner-thick-open-bottom-left.png'),
  tN: P('tee-stem-down.png'),
  tS: P('tee-stem-up.png'),
  tE: P('tee-stem-left.png'),
  tW: P('tee-stem-right.png'),
  plus: P('plus.png'),
};
/* mask -> { top:[file,sx,sy], face:[file,sx,sy] | null }   85x85 top, 85x130 face
 * mask bits: 1=N 2=E 4=S 8=W  (wall = 1). face only when S is FLOOR. */
const SIG = {
  5:  { top: ['vbar', 1, 254], face: null },                  // N.S.  straight NS
  4:  { top: ['vbar', 1, 2], face: null },                    // ..S.  cap facing N
  1:  { top: ['vbar', 1, 507], face: ['vbar', 1, 592] },      // N...  cap facing S
  10: { top: ['hbar', 254, 0], face: ['hbar', 254, 86] },     // .E.W  straight EW
  9:  { top: ['cNW', 211, 211], face: ['cNW', 211, 296] },    // N..W  elbow NW
  3:  { top: ['cNE', 0, 212], face: ['cNE', 0, 297] },        // NE..  elbow NE
  6:  { top: ['cES', 0, 0], face: null },                     // .ES.  elbow ES
  12: { top: ['cSW', 211, 1], face: null },                   // ..SW  elbow SW
  14: { top: ['tN', 254, 0], face: null },                    // .ESW  tee open N
  11: { top: ['tS', 254, 211], face: ['tS', 254, 296] },      // NE.W  tee open S
  13: { top: ['tE', 211, 254], face: null },                  // N.SW  tee open E
  7:  { top: ['tW', 1, 254], face: null },                    // NES.  tee open W
  15: { top: ['plus', 254, 254], face: null },                // NESW  cross / interior
  0:  { top: ['plus', 254, 254], face: ['hbar', 254, 86] },   // isolated (absent here)
  2:  { top: ['hbar', 1, 0], face: ['hbar', 1, 86] },
  8:  { top: ['hbar', 507, 0], face: ['hbar', 507, 86] },
};

const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const p = await b.newPage();
await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 1000));

/* ── PANEL A: the game exactly as it draws today ── */
const shotB64 = await p.evaluate(() => {
  const cv = document.getElementById('screen');
  return cv.toDataURL('image/png');
});
writeFileSync('output/marble/PANEL-A-today.png', Buffer.from(shotB64.split(',')[1], 'base64'));

/* ── PANEL B / C: the marble, in the game's camera ── */
const outs = await p.evaluate(async (KIT2, SIG2, todayURI) => {
  const G = window.SwoobahGame, V = G.VIEW, PAL = G.PAL, M = window.SwoobahMaze;
  const { COLS, ROWS, TILE } = V;
  const ds = V.scale();
  const cw = document.getElementById('screen').width, ch = document.getElementById('screen').height;

  const load = async (u) => { const im = new Image(); await new Promise((r, j) => { im.onload = r; im.onerror = j; im.src = u; }); return im; };
  const IM = {};
  for (const k of Object.keys(KIT2)) IM[k] = await load(KIT2[k]);
  const today = await load(todayURI);

  const LAY = M.LAYOUT;
  const wall = (c, r) => (c < 0 || c >= COLS || r < 0 || r >= ROWS) ? false : LAY[r][c] === '#';
  const maskAt = (c, r) => (wall(c, r - 1) ? 1 : 0) | (wall(c + 1, r) ? 2 : 0) | (wall(c, r + 1) ? 4 : 0) | (wall(c - 1, r) ? 8 : 0);

  /* the board's projected outline, in DEVICE px */
  const X = (col, u) => V.povX(col, u) * ds, Y = (u) => V.povY(u) * ds;

  const drawBoard = (wallTiles, flipX) => {
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const x = c.getContext('2d');
    const WALLD = V.WALL * ds * (wallTiles / 0.50);   // 0.50 is POV_WALL_TILES today

    /* ── the ground: the slab, flat, in the game's own floor colour ── */
    x.fillStyle = PAL.floor;
    x.beginPath();
    x.moveTo(X(0, 0), Y(0)); x.lineTo(X(COLS, 0), Y(0));
    x.lineTo(X(COLS, ROWS), Y(ROWS)); x.lineTo(X(0, ROWS), Y(ROWS));
    x.closePath(); x.fill();

    /* ── the stone, FAR TO NEAR, exactly the game's order: per row the south
     *    faces first, then the top faces (game.js drawWallRow 2a then 3) ── */
    for (let r = 0; r < ROWS; r++) {
      const yB = Y(r + 1), yT = yB - WALLD, yTopA = Y(r) - WALLD, yTopB = yB - WALLD;
      for (let c2 = 0; c2 < COLS; c2++) {
        if (!wall(c2, r) || wall(c2, r + 1)) continue;
        const s = SIG2[maskAt(c2, r)]; if (!s || !s.face) continue;
        const [f, sx, sy] = s.face;
        const x0 = X(c2, r + 1), x1 = X(c2 + 1, r + 1);
        x.save();
        if (flipX) { x.translate(x0 + x1, 0); x.scale(-1, 1); x.drawImage(IM[f], sx, sy, 85, 130, x0, yT, x1 - x0, WALLD); }
        else x.drawImage(IM[f], sx, sy, 85, 130, x0, yT, x1 - x0, WALLD);
        x.restore();
      }
      for (let c2 = 0; c2 < COLS; c2++) {
        if (!wall(c2, r)) continue;
        const s = SIG2[maskAt(c2, r)]; if (!s) continue;
        const [f, sx, sy] = s.top;
        const x0 = X(c2, r + 0.5), x1 = X(c2 + 1, r + 0.5);
        x.save();
        if (flipX) { x.translate(x0 + x1, 0); x.scale(-1, 1); }
        x.drawImage(IM[f], sx, sy, 85, 85, x0, yTopA, (x1 - x0) + 0.6, (yTopB - yTopA) + 0.6);
        x.restore();
      }
    }

    /* ── the money, AFTER all stone (the NEVER-OCCLUDE rule) ── */
    for (let r = 0; r < ROWS; r++) for (let c2 = 0; c2 < COLS; c2++) {
      const ch2 = LAY[r][c2]; if (ch2 !== '.' && ch2 !== 'o') continue;
      const cell = V.cell(c2, r);
      const rad = (ch2 === 'o' ? 2.3 : 1.45) * cell.s * ds;
      x.fillStyle = PAL.coin || '#f0b542';
      x.beginPath(); x.ellipse(cell.cx * ds, cell.cy * ds, rad, rad * 0.5, 0, 0, 7); x.fill();
    }
    return c;
  };

  const panelB = drawBoard(0.50, false);
  const panelC = drawBoard(1.53, false);
  const panelD = drawBoard(0.50, true);

  /* ── compose PICTURE 1: four panels side by side ── */
  const LBL = 96, GUT = 26;
  const c1 = document.createElement('canvas');
  c1.width = GUT + 4 * (cw + GUT); c1.height = LBL + ch + 74;
  const g = c1.getContext('2d');
  g.fillStyle = '#101418'; g.fillRect(0, 0, c1.width, c1.height);
  g.fillStyle = '#e8ecf2'; g.font = 'bold 30px system-ui, sans-serif';
  g.fillText('SWOOBAH MAN — the real 25x50 board at real Pixel 7 scale (412 CSS px, DPR 2.625, 8px stage rail). Carrara marble feasibility.', 24, 42);
  g.font = '19px system-ui, sans-serif'; g.fillStyle = '#98a8b8';
  g.fillText(`canvas ${cw} x ${ch} device px  ·  dscale ${V.scale().toFixed(3)} device px per logical px  ·  near tile 41.19 x 24.63 device px  ·  wall extrusion constant`, 24, 74);
  const panels = [
    [today, 'A — THE GAME TODAY', 'procedural trapezoids, teal placeholder palette. POV_WALL_TILES 0.50.'],
    [panelB, 'B — MARBLE, wall 0.50 tiles', "kit bar = 1 tile. Top face + south face scaled SEPARATELY. Kit light is N+E; game lights N+W."],
    [panelC, 'C — MARBLE, wall 1.53 tiles', "the kit's OWN authored proportion (130px face / 85px bar). Template target is 1.15."],
    [panelD, 'D — MARBLE, wall 0.50, X-FLIPPED', 'every piece mirrored so the key light lands N+W, the way the game lights it.'],
  ];
  panels.forEach(([im, t1, t2], i) => {
    const px = GUT + i * (cw + GUT);
    g.fillStyle = '#000'; g.fillRect(px, LBL, cw, ch);
    g.drawImage(im, px, LBL);
    g.fillStyle = '#e8ecf2'; g.font = 'bold 22px system-ui, sans-serif';
    g.fillText(t1, px, LBL + ch + 32);
    g.fillStyle = '#8fa0b0'; g.font = '17px system-ui, sans-serif';
    g.fillText(t2, px, LBL + ch + 56);
  });

  /* ── compose PICTURE 2: the NEAR band, 2x, today vs marble ── */
  const r0 = 36, r1 = 50;
  const cy0 = Math.max(0, Math.floor(V.povY(r0) * ds) - 40), cy1 = Math.ceil(V.povY(r1) * ds);
  const bh = cy1 - cy0, Z = 2;
  const c2c = document.createElement('canvas');
  c2c.width = 40 + cw * Z; c2c.height = 100 + 3 * (bh * Z + 56);
  const h = c2c.getContext('2d');
  h.fillStyle = '#101418'; h.fillRect(0, 0, c2c.width, c2c.height);
  h.fillStyle = '#e8ecf2'; h.font = 'bold 30px system-ui, sans-serif';
  h.fillText(`DETAIL — board rows ${r0}..49 (the NEAR end, biggest tiles), magnified 2x from the device-pixel render.`, 24, 44);
  h.font = '19px system-ui, sans-serif'; h.fillStyle = '#98a8b8';
  h.fillText('One game tile is 41 x 25 device px here = 16 x 9 CSS px on the phone. This is the size the marble actually has to work at.', 24, 74);
  [[today, 'A — TODAY'], [panelB, 'B — MARBLE, wall 0.50 tiles'], [panelC, 'C — MARBLE, wall 1.53 tiles (the kit\'s own)']].forEach(([im, t], i) => {
    const py = 100 + i * (bh * Z + 56);
    h.imageSmoothingEnabled = false;
    h.drawImage(im, 0, cy0, cw, bh, 20, py, cw * Z, bh * Z);
    h.imageSmoothingEnabled = true;
    h.fillStyle = '#e8ecf2'; h.font = 'bold 22px system-ui, sans-serif';
    h.fillText(t, 20, py + bh * Z + 32);
  });

  return { p1: c1.toDataURL('image/png'), p2: c2c.toDataURL('image/png'), cw, ch, dscale: V.scale() };
}, KIT, SIG, shotB64);

await b.close();
const wr = (n, u) => writeFileSync('output/marble/' + n, Buffer.from(u.split(',')[1], 'base64'));
wr('PICTURE-1-board.png', outs.p1);
wr('PICTURE-2-detail.png', outs.p2);
console.log(`wrote output/marble/PICTURE-1-board.png and PICTURE-2-detail.png  (canvas ${outs.cw}x${outs.ch}, dscale ${outs.dscale.toFixed(4)})`);
