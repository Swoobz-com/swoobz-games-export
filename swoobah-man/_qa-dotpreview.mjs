/* DOTPREVIEW â€” the four candidate boards, at TRUE PHONE SCALE, side by side.
 *
 * "Show how big the maps will be" only means something if all four are drawn at
 * the size they would actually ship at. Width is pinned at 28 columns, so every
 * board here is exactly as wide as the others and as wide as a 412px phone â€” the
 * only thing that changes is how far back the board runs. That is the honest
 * comparison: these panels are the same width because the real thing is.
 *
 * Camera: the verified lock (Kx 1.3125, Ky 1.500, squash 0.50, near edge pinned).
 * Wall: 0.75 tile â€” Tim's own template ratio, and the height that keeps 80% of
 * the board visible instead of 34.5%. Both settled by measurement, not taste.
 *
 * The number under each panel that matters is the LAST one: how tall the board
 * card becomes in CSS px on a 412x915 phone. The chassis needs roughly 380px for
 * the ladder, the stake row and the profile buttons, so a board taller than
 * ~530px starts pushing the controls off the screen.
 *
 * Usage: node _qa-dotpreview.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import { makeRuin, searchHeight } from './output/ruin/gen-ruin.mjs';

/* Explicit (W,H) candidates rather than a dot target, because "square" has two
 * answers and the point is to see them side by side.
 *
 * The camera squashes the ground by 0.50, so a board that is square IN TILES
 * draws 2:1 landscape on screen. Screen-square wants H = 2W. Both are here. */
const CANDIDATES = [
  { W: 28, H: 36, note: "today's width, layout-D's scale" },
  { W: 28, H: 76, note: '505 dots at 28 wide: the hallway' },
  { W: 35, H: 70, note: 'SQUARE ON SCREEN' },
  { W: 57, H: 57, note: 'square in TILES, draws 2:1' },
];
const PHONE_W = 412, PHONE_H = 915, CHASSIS = 380;
const KX = 1.3125, KY = 1.500, SQUASH = 0.50, WALL_TILES = 0.75;

const PAL = {
  sandLit: '#e4ac72', wallTop: '#f4d3ad', wallSun: '#b87c4e', wallShade: '#8a5334',
  orb: '#f0b542', orbCore: '#1e1403', water: '#4eaba2', waterLit: '#7fd0c4',
  gateJamb: '#3a2418', gateGlow: '#dbe9f2', player: '#00F0FF', void: '#0b0d11',
};

const boards = CANDIDATES.map((k) => {
  const b = makeRuin(k.H, k.W);
  const T = PHONE_W / b.W;         // the real ship tile: the board always binds the width
  const boardH = b.H * T * SQUASH;
  /* NB `b.wall` is the board's WALL TILE COUNT and must not be shadowed by the
   * extrusion height in px â€” they are different quantities and spreading `b`
   * first makes that mistake silent. */
  const wallPx = WALL_TILES * T;
  return { note: k.note, ...b, T, boardH, wallPx, cssH: boardH + wallPx + 2 };
});

mkdirSync('output/ruin', { recursive: true });
const br = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const p = await br.newPage();

const DRAW = (B, PAL2, KX2, KY2, SQ, WT) => {
  const { W, H, LAYOUT, GATE, SPAWN, T } = B;
  const wallH = WT * T, boardH = H * T * SQ;
  const pad = Math.ceil(wallH) + 4;
  const c = document.createElement('canvas');
  c.width = Math.ceil(W * T); c.height = Math.ceil(boardH) + pad + 4;
  const x = c.getContext('2d');
  const CX = c.width / 2, OY = pad;
  const kx = KX2 - 1, ky = KY2 - 1, yDen = H * (1 + ky / 2);
  const s = (u) => 1 / (1 + kx * (1 - u / H));
  const gy = (u) => OY + boardH * (u + ky * u * u / (2 * H)) / yDen;
  const gx = (col, u) => CX + (col - W / 2) * T * s(u);
  const at = (col, row) => (row < 0 || row >= H || col < 0 || col >= W ? '#' : LAYOUT[row][col]);
  const isWall = (col, row) => at(col, row) === '#';
  const cell = (col, row, dy) => {
    const yT = gy(row) + (dy || 0), yB = gy(row + 1) + (dy || 0);
    x.beginPath();
    x.moveTo(gx(col, row) - 0.4, yT); x.lineTo(gx(col + 1, row) + 0.4, yT);
    x.lineTo(gx(col + 1, row + 1) + 0.4, yB + 0.4); x.lineTo(gx(col, row + 1) - 0.4, yB + 0.4);
    x.closePath();
  };

  x.fillStyle = PAL2.void; x.fillRect(0, 0, c.width, c.height);
  for (let r = 0; r < H; r++) for (let col = 0; col < W; col++) {
    if (isWall(col, r)) continue;
    x.fillStyle = at(col, r) === '~' ? PAL2.water : PAL2.sandLit;
    cell(col, r); x.fill();
  }
  /* back to front: coins of a row, then that row's stone, so the stone can
   * occlude what lies behind it â€” the whole reason this camera needs an order */
  for (let r = 0; r < H; r++) {
    for (let col = 0; col < W; col++) {
      const ch = at(col, r);
      if (ch !== '.' && ch !== 'o') continue;
      const sc = s(r + 0.5);
      const cx = (gx(col, r + 0.5) + gx(col + 1, r + 0.5)) / 2;
      const cy = gy(r + 0.5), rowH = gy(r + 1) - gy(r);
      const rad = (ch === 'o' ? 0.30 : 0.19) * T * sc;
      x.fillStyle = PAL2.orb;
      x.beginPath(); x.ellipse(cx, cy, rad, Math.max(0.5, rad * (rowH / (T * sc))), 0, 0, 7); x.fill();
    }
    for (let col = 0; col < W; col++) {
      if (!isWall(col, r)) continue;
      const yB = gy(r + 1), xl = gx(col, r + 1), xr = gx(col + 1, r + 1);
      if (!isWall(col, r + 1)) {
        x.fillStyle = PAL2.wallSun; x.fillRect(xl - 0.4, yB - wallH, (xr - xl) + 0.8, wallH);
        x.fillStyle = PAL2.wallShade; x.fillRect(xl - 0.4, yB - wallH * 0.34, (xr - xl) + 0.8, wallH * 0.34);
      }
      x.fillStyle = PAL2.wallTop; cell(col, r, -wallH); x.fill();
    }
  }
  { const r = GATE.row, yB = gy(r + 1), xl = gx(GATE.col, r + 1), xr = gx(GATE.col + 1, r + 1);
    x.fillStyle = PAL2.gateJamb; x.fillRect(xl - 1, yB - wallH, (xr - xl) + 2, wallH);
    x.fillStyle = PAL2.gateGlow; x.fillRect(xl + 1, yB - wallH * 0.8, (xr - xl) - 2, wallH * 0.8); }
  { const r = SPAWN.row, sc = s(r + 0.5);
    const cx = (gx(SPAWN.col, r + 0.5) + gx(SPAWN.col + 1, r + 0.5)) / 2, cy = gy(r + 0.5);
    x.fillStyle = PAL2.player;
    x.beginPath(); x.arc(cx, cy, T * 0.38 * sc, 0.5, 5.9); x.lineTo(cx, cy); x.fill(); }
  return c;
};

const sheet = await p.evaluate((BS, PAL2, KX2, KY2, SQ, WT, PH, CH, src) => {
  const D = eval('(' + src + ')');
  const GAP = 22, LBL = 78;
  const panels = BS.map((B) => D(B, PAL2, KX2, KY2, SQ, WT));
  const c = document.createElement('canvas');
  c.width = panels.reduce((a, q) => a + q.width, 0) + GAP * (panels.length + 1);
  c.height = Math.max(...panels.map((q) => q.height)) + GAP + LBL;
  const x = c.getContext('2d');
  x.fillStyle = '#0b0d11'; x.fillRect(0, 0, c.width, c.height);
  let ox = GAP;
  panels.forEach((q, i) => {
    const B = BS[i];
    x.drawImage(q, ox, GAP);
    /* the line where a 412x915 phone runs out of room for the chassis */
    const room = PH - CH;
    if (q.height > room) {
      x.strokeStyle = '#ff5470'; x.lineWidth = 2; x.setLineDash([7, 5]);
      x.beginPath(); x.moveTo(ox - 6, GAP + room); x.lineTo(ox + q.width + 6, GAP + room); x.stroke();
      x.setLineDash([]);
      x.fillStyle = '#ff5470'; x.font = '600 12px Geist, system-ui, sans-serif'; x.textAlign = 'left';
      x.fillText('phone runs out here', ox + 4, GAP + room - 6);
    }
    x.textAlign = 'center';
    x.fillStyle = '#E8ECF1'; x.font = '700 19px Geist, system-ui, sans-serif';
    x.fillText(`${B.dots} dots`, ox + q.width / 2, c.height - 52);
    x.fillStyle = q.height > room ? '#ff5470' : '#8ba0b6';
    x.font = '400 13px Geist, system-ui, sans-serif';
    x.fillText(`${B.W} x ${B.H}   tile ${B.T.toFixed(2)}px   draws ${q.width} x ${Math.round(q.height)}`, ox + q.width / 2, c.height - 30);
    x.fillStyle = '#8ba0b6'; x.font = '600 13px Geist, system-ui, sans-serif';
    x.fillText(B.note, ox + q.width / 2, c.height - 12);
    ox += q.width + GAP;
  });
  return c.toDataURL('image/jpeg', 0.94);
}, boards.map((b) => ({ W: b.W, H: b.H, LAYOUT: b.LAYOUT, GATE: b.GATE, SPAWN: b.SPAWN, T: b.T, dots: b.dots, note: b.note })),
   PAL, KX, KY, SQUASH, WALL_TILES, PHONE_H, CHASSIS, DRAW.toString());

writeFileSync('output/ruin/DOT-PREVIEW.jpg', Buffer.from(sheet.split(',')[1], 'base64'));
await br.close();

const line = (s = '') => console.log(s);
line();
line('  DOTPREVIEW - the candidate boards, at the real ship tile');
line('  ' + '-'.repeat(84));
line(`  wall ${WALL_TILES} tile · squash ${SQUASH} · Kx ${KX} Ky ${KY}`);
line(`  a 412 x 915 phone leaves ${PHONE_H - CHASSIS}px for the board once the chassis has its ${CHASSIS}px`);
line();
line('   board      dots   tile     screen      aspect  fits?   what it is');
for (const b of boards) {
  const h = Math.round(b.cssH), w = Math.round(b.W * b.T);
  const fits = h <= PHONE_H - CHASSIS;
  line(`   ${String(b.W).padStart(2)} x ${String(b.H).padStart(3)}  ${String(b.dots).padStart(6)}  ${b.T.toFixed(2)}px  ${String(w).padStart(4)} x ${String(h).padStart(3)}   ${(w / h).toFixed(2)}   ${(fits ? 'yes' : 'OVER').padEnd(6)}  ${b.note}`);
}
line();
line('  wrote output/ruin/DOT-PREVIEW.jpg');
line();
