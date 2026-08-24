/* POVSHOT — the board under Tim's camera lock, beside the board under the
 * camera we have, at preview scale AND at real phone scale.
 *
 * `_qa-ruinshot.mjs` stays exactly as it is. It is the control. Judging a new
 * camera against a remembered impression of the old one is how the last three
 * boards passed their numbers and looked wrong; this renders both, same layout,
 * same palette, same frame.
 *
 * WHAT THE TEMPLATE ACTUALLY SAYS, measured by `_qa-povtemplate.mjs` — not
 * inferred from the prose, because the prose and the drawing disagree:
 *
 *   • ONE-POINT, FRONT-ON. Vanishing point 1.1px off the centreline of a 2657px
 *     frame. That is exact. No yaw, so the d-pad mapping survives untouched.
 *   • THE GROUND CONVERGES. Near/far span ratio 1.3125 measured on the outer
 *     slab; the wall-footprint bands give 1.50. They disagree because they are
 *     different features, so K is a TUNABLE here, defaulted to the slab's 1.3125
 *     and rendered at 1.50 too. Do not let either number harden into a fact.
 *   • THE WALL FACE DOES NOT SHRINK. 105px at the far edge, 106px at the near
 *     edge — x1.010 across the whole frame while the ground moves x1.31-1.50.
 *     Tim's template is NOT a pinhole camera. The extrusion is a CONSTANT
 *     screen-space offset. This is the finding that matters: a faithful pinhole
 *     would shrink the far walls to nothing and would not look like his drawing.
 *     It is also the friendlier choice — the back of the board stays readable.
 *   • FACES: lit TOP + the near/SOUTH face only. No east/west faces.
 *
 * WALL HEIGHT IS NOT DERIVED FROM THE TEMPLATE. The face is 105px there, but
 * converting that to tiles needs the template's column count, which is not
 * knowable from the pixels. It stays the shipped 1.75 until Tim says otherwise.
 * A guess here would be learning 21 all over again.
 *
 * Geometry. Row u runs 0 (far/north) to H (near/south).
 *      s(u) = 1 / (1 + k(1 - u/H))          k = K - 1, so s(0)=1/K, s(H)=1
 *      x(col,u) = CX + (col - W/2)*T*s(u)
 *      y(u)     = A + B*s(u)                 screen y is AFFINE in s for a
 *                                            ground plane under a pinhole
 * with A,B fixed by pinning y(0) and y(H) to the same total board height the
 * control uses, so the two panels are the same size and the comparison is fair.
 * Every tile is therefore a TRAPEZOID, not a rect.
 *
 * Usage: node _qa-povshot.mjs [layout.mjs]
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';

const src = process.argv[2] || 'output/ruin/layout-D.mjs';
const L = (await import(pathToFileURL(src).href)).default;

const PAL = {
  sandLit: '#e4ac72', sandShade: '#b46d4f',
  wallTop: '#f4d3ad', wallSun: '#b87c4e', wallShade: '#8a5334', wallFoot: '#432517',
  orb: '#f0b542', orbCore: '#1e1403',
  water: '#4eaba2', waterLit: '#7fd0c4',
  gateJamb: '#3a2418', gateGlow: '#dbe9f2',
  player: '#00F0FF',
  void: '#7a5a3e',
};

/* THE GROUND SQUASH IS THE LOCK'S OWN ~60 DEGREES, and two independent readings
 * agree on it: cos(60deg) = 0.500, and the template's floor quad is 2608 wide by
 * 1397 deep, which for a square-ish maze is 0.484. The earlier 0.68 in
 * `_qa-ruinshot.mjs` was chosen before the lock existed — it is cos(47deg), a
 * shallower camera than the one Tim drew. Both panels use the same value so the
 * A/B still isolates the convergence and nothing else. */
const SQUASH = 0.50;
const WALL_H = 1.75;   // wall height in tile widths — the shipped value, untouched

mkdirSync('output/ruin', { recursive: true });
const b = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const p = await b.newPage();

/* ── the renderer, shared by both projections ─────────────────────────────
 * K = 1 means "no convergence", which IS the control's flat camera, so one
 * function draws both panels and any difference between them is the camera and
 * nothing else. */
const DRAW = (L2, PAL2, T2, S2, WH2, K2, label, KY2) => {
  const { W, H, LAYOUT, GATE, SPAWN } = L2;
  const wallH = WH2 * T2;
  const boardH = H * T2 * S2;
  const pad = Math.ceil(wallH) + 26;
  const c = document.createElement('canvas');
  c.width = Math.ceil(W * T2) + 52;
  c.height = Math.ceil(boardH) + pad + 30;
  const x = c.getContext('2d');
  const CX = c.width / 2, OY = pad;

  /* HORIZONTAL convergence: s(u) is the width magnification at depth u. */
  const k = K2 - 1;
  const s = (u) => 1 / (1 + k * (1 - u / H));

  /* VERTICAL foreshortening, DECOUPLED. A pinhole forces the near/far row-height
   * ratio to be K^2 (1.72 at K=1.3125). The template measures 1.50 — and its
   * constant wall extrusion has already proved it is not a pinhole, so the
   * measurement wins over the model. KY is the near/far ROW HEIGHT ratio; row
   * height is taken linear in depth and integrated, which is the simplest curve
   * that hits the measured endpoints exactly.
   *      h(u) = h0 * (1 + (KY-1)*u/H)
   *      y(u) = boardH * (u + (KY-1)u^2/2H) / (H * (1 + (KY-1)/2))
   * KY defaults to K^2 so an un-passed call is still the honest pinhole. */
  const KY = KY2 || K2 * K2;
  const ky = KY - 1;
  const yDen = H * (1 + ky / 2);
  const gy = (u) => (k === 0 && ky === 0
    ? OY + u * T2 * S2
    : OY + boardH * (u + ky * u * u / (2 * H)) / yDen);
  const gx = (col, u) => CX + (col - W / 2) * T2 * s(u);

  const at = (col, row) => (row < 0 || row >= H || col < 0 || col >= W ? '#' : LAYOUT[row][col]);
  const solid = (col, row) => { const ch = at(col, row); return ch === '#' || ch === '~'; };
  const isWall = (col, row) => at(col, row) === '#';

  /* a ground cell is a trapezoid: narrow at the far edge, wide at the near one */
  const cell = (col, row, dy = 0, bleed = 0.5) => {
    const yT = gy(row) + dy, yB = gy(row + 1) + dy;
    x.beginPath();
    x.moveTo(gx(col, row) - bleed, yT);
    x.lineTo(gx(col + 1, row) + bleed, yT);
    x.lineTo(gx(col + 1, row + 1) + bleed, yB + bleed);
    x.lineTo(gx(col, row + 1) - bleed, yB + bleed);
    x.closePath();
  };

  x.fillStyle = PAL2.void; x.fillRect(0, 0, c.width, c.height);

  /* ── 1. the sand ── */
  for (let r = 0; r < H; r++) for (let col = 0; col < W; col++) {
    if (isWall(col, r)) continue;
    x.fillStyle = at(col, r) === '~' ? PAL2.water : PAL2.sandLit;
    cell(col, r); x.fill();
  }

  /* ── 1b. cast shadows — the block's own silhouette, displaced along the sun
   * ray and clipped to the ground. Displacement is in SCREEN space, so it does
   * not converge; that matches the constant extrusion. ── */
  const SH_X = T2 * 0.55, SH_Y = T2 * S2 * 0.55 + wallH * 0.42;
  x.save(); x.globalAlpha = 0.42; x.fillStyle = '#5c3620';
  for (let r = 0; r < H; r++) for (let col = 0; col < W; col++) {
    if (!solid(col, r)) continue;
    x.save(); x.translate(SH_X, SH_Y); cell(col, r); x.fill(); x.restore();
  }
  x.restore();

  for (let r = 0; r < H; r++) for (let col = 0; col < W; col++) {
    if (at(col, r) !== '~' || at(col, r - 1) === '~') continue;
    x.strokeStyle = PAL2.waterLit; x.lineWidth = 3;
    x.beginPath(); x.moveTo(gx(col, r), gy(r)); x.lineTo(gx(col + 1, r), gy(r)); x.stroke();
  }

  /* ── 2. the stone, back to front. Painter's algorithm is what makes the
   * extrusion read as depth instead of as a pattern, and it is load-bearing
   * here: a near wall must be able to cover the foot of the wall behind it. ── */
  for (let r = 0; r < H; r++) {
    for (let col = 0; col < W; col++) {
      if (!isWall(col, r)) continue;
      const openInFront = !isWall(col, r + 1);
      const yB = gy(r + 1);

      if (openInFront) {
        /* the SOUTH face: the wall's near edge dropped by a CONSTANT wallH.
         * Its left and right edges are the converged ones, so the face is a
         * rectangle in y but a trapezoid's width in x. */
        const xl = gx(col, r + 1), xr = gx(col + 1, r + 1);
        x.fillStyle = PAL2.wallSun;
        x.fillRect(xl - 0.5, yB - wallH, (xr - xl) + 1, wallH);
        x.fillStyle = PAL2.wallShade;
        x.fillRect(xl - 0.5, yB - wallH * 0.34, (xr - xl) + 1, wallH * 0.34);
        const g = x.createLinearGradient(0, yB - 5, 0, yB + 2);
        g.addColorStop(0, 'rgba(67,37,23,0.85)');
        g.addColorStop(1, 'rgba(67,37,23,0)');
        x.fillStyle = g;
        x.fillRect(xl - 0.5, yB - 5, (xr - xl) + 1, 7);
      }
      /* the LIT TOP — the footprint, lifted by the same constant wallH */
      x.fillStyle = PAL2.wallTop;
      cell(col, r, -wallH); x.fill();
      x.strokeStyle = 'rgba(120,78,50,0.35)'; x.lineWidth = 1;
      x.beginPath();
      x.moveTo(gx(col, r + 1), yB - wallH); x.lineTo(gx(col + 1, r + 1), yB - wallH);
      x.stroke();
    }
  }

  /* ── 3. the money ── */
  for (let r = 0; r < H; r++) for (let col = 0; col < W; col++) {
    const ch = at(col, r);
    if (ch !== '.' && ch !== 'o') continue;
    const sc = s(r + 0.5);
    const cx = (gx(col, r + 0.5) + gx(col + 1, r + 0.5)) / 2;
    const cy = (gy(r) + gy(r + 1)) / 2;
    const rowH = gy(r + 1) - gy(r);
    const rad = (ch === 'o' ? 0.30 : 0.19) * T2 * sc;
    x.fillStyle = PAL2.orb;
    x.beginPath(); x.ellipse(cx, cy, rad, Math.max(0.8, rad * (rowH / (T2 * sc))), 0, 0, 7); x.fill();
    x.fillStyle = PAL2.orbCore;
    x.beginPath(); x.ellipse(cx, cy, rad * 0.42, Math.max(0.4, rad * 0.42 * (rowH / (T2 * sc))), 0, 0, 7); x.fill();
  }

  /* ── 4. the GATE ── */
  {
    const r = GATE.row, yB = gy(r + 1);
    const xl = gx(GATE.col, r + 1), xr = gx(GATE.col + 1, r + 1);
    x.fillStyle = PAL2.gateJamb; x.fillRect(xl - 2, yB - wallH, (xr - xl) + 4, wallH);
    x.fillStyle = PAL2.gateGlow; x.fillRect(xl + 3, yB - wallH * 0.82, (xr - xl) - 6, wallH * 0.82);
  }

  /* ── 5. the player, so scale is legible ── */
  {
    const r = SPAWN.row, sc = s(r + 0.5);
    const cx = (gx(SPAWN.col, r + 0.5) + gx(SPAWN.col + 1, r + 0.5)) / 2;
    const cy = (gy(r) + gy(r + 1)) / 2 - T2 * 0.3 * sc;
    x.fillStyle = '#0D0F15';
    x.beginPath(); x.arc(cx, cy, T2 * 0.46 * sc, 0, 7); x.fill();
    x.fillStyle = PAL2.player;
    x.beginPath(); x.arc(cx, cy, T2 * 0.38 * sc, 0.5, 5.9); x.lineTo(cx, cy); x.fill();
  }

  if (label) {
    x.font = '600 13px Geist, system-ui, sans-serif';
    x.fillStyle = 'rgba(255,255,255,0.92)';
    x.textAlign = 'center';
    x.fillText(label, c.width / 2, c.height - 11);
  }
  return c;
};

/* ── the A/B sheet ──────────────────────────────────────────────────────── */
const sheet = await p.evaluate((L2, PAL2, WH2, S2, drawSrc) => {
  const DRAW2 = eval('(' + drawSrc + ')');
  const T = 22;
  /* THE WALL-HEIGHT LADDER. The camera is settled (Kx 1.3125 / Ky 1.500,
   * verified off the real canvas at 1.3093). What is NOT settled is how tall the
   * wall may be, and that is now the whole question: a wall hides
   * POV_WALL / rowHeight rows of ground BEHIND it, so at the shipped 1.75 tiles
   * it swallows ~3.9 rows and every corridor narrower than that vanishes.
   * Tim's own template hides 2.3 rows (105px face over a 45px row), which is
   * what the 0.75 panel is calibrated to. */
  const panels = [
    DRAW2(L2, PAL2, T, S2, 1.75, 1.3125, 'wall 1.75 tiles — AS BUILT. hides 3.9 rows · 34.5% of the board visible', 1.500),
    DRAW2(L2, PAL2, T, S2, 1.00, 1.3125, 'wall 1.00 tile — hides 2.5 rows · 62.7% visible', 1.500),
    DRAW2(L2, PAL2, T, S2, 0.75, 1.3125, "wall 0.75 tile — TIM'S OWN TEMPLATE RATIO. hides 2.0 rows · 80.0% visible", 1.500),
  ];
  const GAP = 16;
  const c = document.createElement('canvas');
  c.width = panels.reduce((a, q) => a + q.width, 0) + GAP * (panels.length + 1);
  c.height = Math.max(...panels.map(q => q.height)) + GAP * 2;
  const x = c.getContext('2d');
  x.fillStyle = '#0b0d11'; x.fillRect(0, 0, c.width, c.height);
  let ox = GAP;
  for (const q of panels) { x.drawImage(q, ox, GAP); ox += q.width + GAP; }
  return c.toDataURL('image/jpeg', 0.94);
}, L, PAL, WALL_H, SQUASH, DRAW.toString());

writeFileSync('output/ruin/POV-AB.jpg', Buffer.from(sheet.split(',')[1], 'base64'));

/* ── THE SHIP-SCALE GATE ──────────────────────────────────────────────────
 * The board is 28 wide and binds to a 412px phone, so the near tile is 412/28 =
 * 14.71px and the far tile is that over K. Judging a camera at 22px preview
 * scale and shipping it at 14.7px is exactly the mistake the masonry gate in
 * HANDOFF warns about, so render it at the real number too. */
const PHONE_W = 412;
const T_PHONE = PHONE_W / L.W;
const phone = await p.evaluate((L2, PAL2, WH2, S2, TP, drawSrc) => {
  const DRAW2 = eval('(' + drawSrc + ')');
  const panels = [
    DRAW2(L2, PAL2, TP, S2, WH2, 1.0000, 'CONTROL @ 412px phone', 1.0),
    DRAW2(L2, PAL2, TP, S2, WH2, 1.3125, "TIM'S LOCK @ 412px phone (as measured)", 1.500),
  ];
  const GAP = 14;
  const c = document.createElement('canvas');
  c.width = panels.reduce((a, q) => a + q.width, 0) + GAP * 3;
  c.height = Math.max(...panels.map(q => q.height)) + GAP * 2;
  const x = c.getContext('2d');
  x.fillStyle = '#0b0d11'; x.fillRect(0, 0, c.width, c.height);
  let ox = GAP;
  for (const q of panels) { x.drawImage(q, ox, GAP); ox += q.width + GAP; }
  return c.toDataURL('image/jpeg', 0.95);
}, L, PAL, WALL_H, SQUASH, T_PHONE, DRAW.toString());

writeFileSync('output/ruin/POV-PHONE.jpg', Buffer.from(phone.split(',')[1], 'base64'));
await b.close();

const K = 1.3125;
console.log();
console.log(`  ${src}   ${L.W} x ${L.H}`);
console.log(`  wrote output/ruin/POV-AB.jpg      3 cameras at 22px preview tile`);
console.log(`  wrote output/ruin/POV-PHONE.jpg   control vs lock at the REAL ${T_PHONE.toFixed(2)}px ship tile`);
console.log();
console.log('  SHIP-SCALE ARITHMETIC (28 cols binding a 412px phone)');
console.log(`    near (row ${L.H - 1}) tile   ${T_PHONE.toFixed(2)}px`);
console.log(`    far  (row 0)  tile   ${(T_PHONE / K).toFixed(2)}px      ${((1 / K - 1) * 100).toFixed(1)}%`);
console.log(`    a plain dot is 0.19 tile across -> ${(T_PHONE * 0.19 * 2).toFixed(2)}px near, ${(T_PHONE / K * 0.19 * 2).toFixed(2)}px far`);
console.log();
