/* PACSHOT â€” the Pac-Man board under the camera, at three wall heights, with the
 * visibility MEASURED rather than judged by eye.
 *
 * The three-way tension this resolves:
 *
 *     pitch  x  wall height  x  corridor width  â€”  pick two.
 *
 * Tim's lock fixes the pitch at ~60deg, so the ground squashes to 0.50 and one
 * row of board draws HALF a tile tall. A wall of height h therefore hides
 * h / (0.5 * tile) rows behind it. A Pac-Man corridor is ONE tile wide. So:
 *
 *     wall 0.75 tile -> hides 1.5 rows -> every east-west corridor is gone
 *     wall 0.50 tile -> hides 1.0 row  -> east-west corridors are exactly buried
 *     wall 0.35 tile -> hides 0.7 rows -> 30% of each corridor survives
 *
 * That is the whole reason the shipped lattice looked like vertical slots under
 * this camera. It is not a rendering bug and no amount of art fixes it; it is
 * the wall being taller than the ground it stands on.
 *
 * VISIBILITY IS COMPUTED PER TILE, not estimated: for each open tile, find the
 * nearest wall SOUTH of it in the same column and ask how much of the tile's
 * own ground band that wall's top edge covers.
 *
 * Usage: node _qa-pacshot.mjs [W] [H]
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import { makePac } from './output/ruin/gen-pac.mjs';

const W = Number(process.argv[2] || 22), H = Number(process.argv[3] || 44);
const PHONE_W = 412;
const KX = 1.3125, KY = 1.500, SQUASH = 0.50;
/* 1.15 IS TIM'S OWN TEMPLATE, and it belongs at the head of this ladder.
 * `input/template how dimenson work.png` measures a 105px wall face over a 45px
 * row â€” a ratio of 2.3 â€” and at the 0.50 squash that is a wall of 1.15 tiles.
 * Every shorter entry below is a compromise AWAY from the drawing he handed us,
 * so the drawing has to be on the sheet or the comparison is rigged. */
/* THE LADDER RUNS UPWARD FROM TIM'S TEMPLATE, not down from it.
 * `input/template how dimenson work.png` measures a 105px wall face over a 45px
 * row â€” ratio 2.3 â€” which at the 0.50 squash is 1.15 tiles. That is the FLOOR of
 * this ladder, not its target: Tim asked for taller after seeing it, and the
 * character clearance that would normally cap wall height is deferred ("i will
 * add the correct characters later"), so the cast no longer constrains the
 * choice. What still constrains it is the board reading as a maze at all. */
const WALLS = [0.15, 0.35, 0.75, 1.15];

const PAL = {
  sandLit: '#e4ac72', wallTop: '#f4d3ad', wallSun: '#b87c4e', wallShade: '#8a5334',
  orb: '#f0b542', water: '#4eaba2', gateJamb: '#3a2418', gateGlow: '#dbe9f2',
  player: '#00F0FF', void: '#0b0d11',
};

const B = makePac(W, H);
const T = PHONE_W / W;

/* â”€â”€ visibility, per tile, in board terms â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
function visibility(wallTiles) {
  const ky = KY - 1, boardH = H * T * SQUASH, yDen = H * (1 + ky / 2);
  const gy = (u) => boardH * (u + ky * u * u / (2 * H)) / yDen;
  const wall = wallTiles * T;
  const isWall = (c, r) => r < 0 || r >= H || c < 0 || c >= W || B.LAYOUT[r][c] === '#';
  let seen = 0, tot = 0, fully = 0;
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) {
      if (isWall(c, r)) continue;
      tot++;
      const top = gy(r), bot = gy(r + 1), h = bot - top;
      let cover = 0;
      for (let q = r + 1; q < H; q++) {
        if (!isWall(c, q)) continue;
        cover = Math.max(0, Math.min(bot, gy(q) - wall) < top ? h : bot - Math.max(top, gy(q) - wall));
        break;
      }
      const vis = Math.max(0, Math.min(1, 1 - cover / h));
      seen += vis;
      if (vis > 0.99) fully++;
    }
  }
  return { pct: 100 * seen / tot, fully: 100 * fully / tot, tot };
}

/* â”€â”€ DOT visibility, which is the constraint that actually matters â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
 * Tim: "all dots have to be seen and the character eventually also."
 *
 * A dot sits at its tile's CENTRE, so it is half a row behind the tile's south
 * edge, and a row draws only `squash` of a tile tall. The wall in front of it
 * rises from that south edge. So the dot clears the wall only while
 *
 *     wall  <  0.5 * rowH - dotRy      with rowH = T*squash, dotRy = 0.20*T*squash
 *     wallTiles < 0.30 * squash        =  0.15 tiles at squash 0.50
 *
 * 0.15 tiles is 2.5px at this scale â€” a lip, not a wall. That is the collision:
 * under a 60-degree camera, "every dot visible" and "walls with real height"
 * cannot both be true, and no maze layout changes it, because the dot that is
 * hidden is the one with stone DIRECTLY south of it. */
function dotVisibility(wallTiles) {
  const ky = KY - 1, boardH = H * T * SQUASH, yDen = H * (1 + ky / 2);
  const gy = (u) => boardH * (u + ky * u * u / (2 * H)) / yDen;
  const wall = wallTiles * T;
  const isWall = (c, r) => r < 0 || r >= H || c < 0 || c >= W || B.LAYOUT[r][c] === '#';
  let full = 0, part = 0, hid = 0, tot = 0;
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const ch = B.LAYOUT[r][c];
    if (ch !== '.' && ch !== 'o') continue;
    tot++;
    const cy = gy(r + 0.5), ry = (ch === 'o' ? 0.32 : 0.20) * T * SQUASH;
    let top = Infinity;
    for (let q = r + 1; q < H; q++) { if (isWall(c, q)) { top = gy(q) - wall; break; } }
    if (top >= cy + ry) full++;
    else if (top > cy - ry) part++;
    else hid++;
  }
  return { full: 100 * full / tot, part: 100 * part / tot, hid: 100 * hid / tot, tot };
}

const rows = WALLS.map((w) => ({
  w, ...visibility(w), hides: (w * T) / (T * SQUASH), dot: dotVisibility(w),
}));

/* â”€â”€ render â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
mkdirSync('output/ruin', { recursive: true });
const br = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const p = await br.newPage();

const DRAW = (Bd, PAL2, KX2, KY2, SQ, WT, T2) => {
  const { W: w, H: h, LAYOUT, GATE, SPAWN } = Bd;
  const wallH = WT * T2, boardH = h * T2 * SQ, pad = Math.ceil(wallH) + 4;
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * T2); c.height = Math.ceil(boardH) + pad + 4;
  const x = c.getContext('2d');
  const CX = c.width / 2, OY = pad;
  const kx = KX2 - 1, ky = KY2 - 1, yDen = h * (1 + ky / 2);
  const s = (u) => 1 / (1 + kx * (1 - u / h));
  const gy = (u) => OY + boardH * (u + ky * u * u / (2 * h)) / yDen;
  const gx = (col, u) => CX + (col - w / 2) * T2 * s(u);
  const at = (col, row) => (row < 0 || row >= h || col < 0 || col >= w ? '#' : LAYOUT[row][col]);
  const isW = (col, row) => at(col, row) === '#';
  const cell = (col, row, dy) => {
    const yT = gy(row) + (dy || 0), yB = gy(row + 1) + (dy || 0);
    x.beginPath();
    x.moveTo(gx(col, row) - 0.4, yT); x.lineTo(gx(col + 1, row) + 0.4, yT);
    x.lineTo(gx(col + 1, row + 1) + 0.4, yB + 0.4); x.lineTo(gx(col, row + 1) - 0.4, yB + 0.4);
    x.closePath();
  };
  x.fillStyle = PAL2.void; x.fillRect(0, 0, c.width, c.height);
  for (let r = 0; r < h; r++) for (let col = 0; col < w; col++) {
    if (isW(col, r)) continue;
    x.fillStyle = PAL2.sandLit; cell(col, r); x.fill();
  }

  /* THE CAST SHADOW, and at this wall height it is not decoration â€” it is the
   * only thing that separates one island's lifted top from the next one's. The
   * comparison sheet had no shadow, which is most of why 2.6 tiles read as one
   * pale field there. Length is proportional to WALL HEIGHT, because that is
   * what a shadow is: a taller stone throws a longer one, so the cue grows with
   * the very thing that makes the board harder to read. */
  const SH_X = T2 * 0.30, SH_Y = wallH * 0.42;
  x.save(); x.globalAlpha = 0.34; x.fillStyle = '#5c3620';
  for (let r = 0; r < h; r++) for (let col = 0; col < w; col++) {
    if (!isW(col, r)) continue;
    x.save(); x.translate(SH_X, SH_Y); cell(col, r); x.fill(); x.restore();
  }
  x.restore();
  for (let r = 0; r < h; r++) {
    for (let col = 0; col < w; col++) {
      if (!isW(col, r)) continue;
      const yB = gy(r + 1), xl = gx(col, r + 1), xr = gx(col + 1, r + 1);
      if (!isW(col, r + 1)) {
        x.fillStyle = PAL2.wallSun; x.fillRect(xl - 0.4, yB - wallH, (xr - xl) + 0.8, wallH);
        x.fillStyle = PAL2.wallShade; x.fillRect(xl - 0.4, yB - wallH * 0.34, (xr - xl) + 0.8, wallH * 0.34);
      }
      x.fillStyle = PAL2.wallTop; cell(col, r, -wallH); x.fill();
      /* the top's own front lip â€” a one-value course line where the top meets
       * the face. Without it a tall wall's top and face are two flat fields
       * meeting at nothing and the block loses its edge. */
      if (!isW(col, r + 1)) {
        x.strokeStyle = 'rgba(120,78,50,0.45)'; x.lineWidth = 1;
        x.beginPath();
        x.moveTo(gx(col, r + 1) - 0.4, yB - wallH); x.lineTo(gx(col + 1, r + 1) + 0.4, yB - wallH);
        x.stroke();
      }
    }
  }
  /* ── THE MONEY IS NEVER OCCLUDED ──────────────────────────────────────────
   * Tim: "all dots have to be seen and the character eventually also."
   *
   * Measured, that is impossible by geometry: at his template's 1.15-tile wall
   * 34.7% of dots — 175 of 505 — never reach the screen, and the only height
   * that hides none is 0.15 tiles, which is a 2.5px lip rather than a wall.
   *
   * So the walls stop being allowed to hide them. Stone occludes STONE and
   * GROUND, in strict painter's order, which is what carries the depth; the
   * dots and the cast are drawn AFTER all of it and always reach the screen.
   * A dot that a wall would have covered is drawn THROUGH the stone — same
   * position, dimmed, with a dark ring so it reads as "behind that block"
   * rather than floating on top of it. Standard x-ray silhouette; it is what
   * every 3D game with collectibles behind geometry does, and it decouples
   * wall height from readability completely. Wall height becomes a free art
   * choice again, which is the whole point. */
  for (let r = 0; r < h; r++) {
    for (let col = 0; col < w; col++) {
      const ch = at(col, r);
      if (ch !== '.' && ch !== 'o') continue;
      const sc = s(r + 0.5);
      const cx = (gx(col, r + 0.5) + gx(col + 1, r + 0.5)) / 2, cy = gy(r + 0.5);
      const rowH = gy(r + 1) - gy(r);
      const rad = (ch === 'o' ? 0.32 : 0.20) * T2 * sc;
      const ry = Math.max(0.6, rad * (rowH / (T2 * sc)));
      /* is there stone between this dot and the camera? */
      let top = Infinity;
      for (let q = r + 1; q < h; q++) { if (isW(col, q)) { top = gy(q) - wallH; break; } }
      const behind = top < cy + ry;
      x.save();
      if (behind) {
        x.globalAlpha = 0.62;
        x.fillStyle = PAL2.orb;
        x.beginPath(); x.ellipse(cx, cy, rad, ry, 0, 0, 7); x.fill();
        x.globalAlpha = 0.85;
        x.strokeStyle = '#4a2c18'; x.lineWidth = Math.max(0.7, rad * 0.22);
        x.beginPath(); x.ellipse(cx, cy, rad, ry, 0, 0, 7); x.stroke();
      } else {
        x.fillStyle = PAL2.orb;
        x.beginPath(); x.ellipse(cx, cy, rad, ry, 0, 0, 7); x.fill();
      }
      x.restore();
    }
  }

  { const r = GATE.row, yB = gy(r + 1), xl = gx(GATE.col, r + 1), xr = gx(GATE.col + 1, r + 1);
    x.fillStyle = PAL2.gateJamb; x.fillRect(xl - 1, yB - wallH, (xr - xl) + 2, wallH);
    x.fillStyle = PAL2.gateGlow; x.fillRect(xl + 1, yB - wallH * 0.8, (xr - xl) - 2, wallH * 0.8); }
  { const r = SPAWN.row, sc = s(r + 0.5);
    const cx = (gx(SPAWN.col, r + 0.5) + gx(SPAWN.col + 1, r + 0.5)) / 2, cy = gy(r + 0.5);
    x.fillStyle = PAL2.player;
    x.beginPath(); x.arc(cx, cy, T2 * 0.40 * sc, 0.5, 5.9); x.lineTo(cx, cy); x.fill(); }
  return c;
};

const sheet = await p.evaluate((Bd, PAL2, KX2, KY2, SQ, T2, ROWS, src) => {
  const D = eval('(' + src + ')');
  const GAP = 22, LBL = 62;
  const panels = ROWS.map((q) => D(Bd, PAL2, KX2, KY2, SQ, q.w, T2));
  const c = document.createElement('canvas');
  c.width = panels.reduce((a, q) => a + q.width, 0) + GAP * (panels.length + 1);
  c.height = Math.max(...panels.map((q) => q.height)) + GAP + LBL;
  const x = c.getContext('2d');
  x.fillStyle = '#0b0d11'; x.fillRect(0, 0, c.width, c.height);
  let ox = GAP;
  panels.forEach((q, i) => {
    x.drawImage(q, ox, GAP);
    x.textAlign = 'center';
    x.fillStyle = '#E8ECF1'; x.font = '700 18px Geist, system-ui, sans-serif';
    x.fillText(`wall ${ROWS[i].w} tile`, ox + q.width / 2, c.height - 38);
    x.fillStyle = ROWS[i].pct > 70 ? '#7fd0c4' : '#ff5470';
    x.font = '400 13px Geist, system-ui, sans-serif';
    x.fillText(`hides ${ROWS[i].hides.toFixed(2)} rows`, ox + q.width / 2, c.height - 20);
    x.fillText(`${ROWS[i].pct.toFixed(1)}% of the floor visible`, ox + q.width / 2, c.height - 5);
    ox += q.width + GAP;
  });
  return c.toDataURL('image/jpeg', 0.95);
}, B, PAL, KX, KY, SQUASH, T, rows, DRAW.toString());

writeFileSync('output/ruin/PAC-WALL.jpg', Buffer.from(sheet.split(',')[1], 'base64'));

/* â”€â”€ THE HERO. One board, one wall height, at 2x the ship tile so the structure
 * can actually be seen. The comparison sheet answers "which height"; this one
 * answers "what am I getting". Same geometry, same palette, just bigger. */
const HERO_WALL = Number(process.env.HERO_WALL || 2.10);
const hero = await p.evaluate((Bd, PAL2, KX2, KY2, SQ, WT, T2, src) => {
  const D = eval('(' + src + ')');
  const q = D(Bd, PAL2, KX2, KY2, SQ, WT, T2);
  const c = document.createElement('canvas');
  c.width = q.width + 56; c.height = q.height + 56;
  const x = c.getContext('2d');
  x.fillStyle = '#0b0d11'; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(q, 28, 28);
  return c.toDataURL('image/jpeg', 0.95);
}, B, PAL, KX, KY, SQUASH, HERO_WALL, T * 2, DRAW.toString());
writeFileSync('output/ruin/PAC-HERO.jpg', Buffer.from(hero.split(',')[1], 'base64'));

await br.close();

const line = (s = '') => console.log(s);
line();
line(`  PACSHOT â€” ${W} x ${H}   ${B.dots} dots   ${B.wallPct.toFixed(1)}% wall   ${B.deadEnds} dead ends   ${B.junctions} junctions`);
line(`  tile ${T.toFixed(2)}px on a 412 phone (today's board is 14.71px) Â· draws 412 x ${Math.round(H * T * SQUASH)}`);
line('  ' + '-'.repeat(70));
line();
line('   wall    hides       floor     DOTS fully   partly    HIDDEN');
for (const r of rows) {
  line(`   ${r.w.toFixed(2)}    ${r.hides.toFixed(2)} rows    ${r.pct.toFixed(1)}%      ${r.dot.full.toFixed(1)}%      ${r.dot.part.toFixed(1)}%     ${r.dot.hid.toFixed(1)}%`);
}
line();
line(`   ${rows[0].dot.tot} dots. HIDDEN means the wall's top edge clears the whole dot â€”`);
line('   no part of it ever reaches the screen.');
line();
line('  wrote output/ruin/PAC-WALL.jpg');
line();
