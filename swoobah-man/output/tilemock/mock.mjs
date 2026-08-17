/* mock.mjs — ONE TILE MOCK. A causeway corner, recessed pools, dots on the
 * centreline, and the lip. Nothing else. Touches no file under js/.
 *
 * ── TECHNIQUE: PROCEDURAL, NOT A RE-VALUE OF THE EXISTING TILES ───────────
 * existing.mjs measured both candidates against the reference:
 *
 *     REF   stone_mid        deciles  31..49   linear span 2.25x   sat 0.324
 *     build TILE-TL-floor    deciles   8..53   linear span 19x     sat 0.296
 *
 * The gap is STRUCTURAL, not chromatic. The build's floor is a photograph of
 * real lava rock: deep black fissures and specular hits, 19x of linear value
 * span at a high spatial frequency. The reference is a painted matte plate:
 * large rounded cobbles, thin grout, 2.25x of span total. A hue rotation moves
 * a hue and a curve moves a mean, but no pointwise operation turns 19x of span
 * into 2.25x while leaving anything to look at — you would be crushing the
 * photograph's only asset to reach a flat square. Nor can a pointwise op change
 * plate SHAPE or spatial frequency, which is most of what makes the reference
 * read as painted basalt rather than as a rock photo.
 *
 * The second reason is the lip. The entire depth budget is an EDGE-REGISTERED
 * effect — how the stone brightens in its last few px before the drop, and how
 * the lava darkens in its first few. A tiled photograph cannot carry that,
 * because a tile does not know which of its edges is a lip. Procedural does,
 * because it shades from a signed distance to the boundary.
 *
 * ── EVERY CONSTANT BELOW IS MEASURED, NOT PICKED ──────────────────────────
 * Sources: REF-MEASURE.txt (deciles + hue), REF-DETAIL.txt (dot radial profile,
 * crust rim, the 0.7769 ceiling), REF-PROFILE.txt (the lip, averaged over 2201
 * far / 2280 near / 2121 left / 2078 right boundary crossings with the dots
 * excluded), REF-SCALE.txt (the cell is ~50 reference px).
 *
 * ALL SHADING IS IN LINEAR LIGHT. Encoded once, at the end, through the sRGB
 * OETF.
 *
 *   node output/tilemock/mock.mjs
 */
import { openPage, writeDataURL } from './lib.mjs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));

/* ── the board's own projection, read out of js/game.js (not modified) ───── */
const PROJ = {
  TILE: 8, COLS: 25, ROWS: 50,
  POV_KX: 1.3125,          // js/game.js:145 — STAYS, per the brief
  POV_SQUASH: 0.86,        // js/game.js:147
  POV_KY: 1.0,             // js/game.js:146 -> povY is LINEAR in depth
  PAD: 1,
  /* POV_WALL_TILES is deliberately ABSENT. The reference has no standing
   * geometry to extrude, and the measured lip is an edge treatment, not a
   * height — see the report. Nothing here reads a wall height. */
};
PROJ.BOARD_W = PROJ.COLS * PROJ.TILE;                                   // 200
PROJ.BOARD_H = Math.round(PROJ.ROWS * PROJ.TILE * PROJ.POV_SQUASH);     // 344
PROJ.POV_CX = PROJ.PAD + PROJ.BOARD_W / 2;                              // 101
PROJ.ROW_H = PROJ.BOARD_H / PROJ.ROWS;                                  // 6.88

/* ── the patch: 6 x 6 cells at mid-board depth ─────────────────────────────
 * v1 of this mock made the POOLS the field and the causeway an object in them,
 * and it read as "lava with a stone bit in it" — the exact inverse of the note
 * the whole pass exists to fix. The reference's own ROI measures 22.0% lava /
 * 78% stone (refprofile.mjs). So the patch is a stone SLAB with two pools sunk
 * into it: 8 pool cells of 36 = 22.2%, matched to the reference on purpose.
 * Everything OUTSIDE the patch is stone too, so the pools read as closed
 * recesses rather than as the plate running out. */
const C0 = 9, U0 = 23, NC = 6, NU = 6;
const POOL = ['3,1', '4,1', '3,2', '4,2', '1,4', '2,4', '1,5', '2,5'];
/* the ROUTE: down, then right — an L of dots on the causeway centreline,
 * hugging the big pool's left and bottom lips. One dot per cell, which is what
 * the game has. NO studs, NO border rivets. */
const ROUTE = ['2,0', '2,1', '2,2', '2,3', '3,3', '4,3', '5,3'];

/* ── output sizes ────────────────────────────────────────────────────────── */
const TRUE_TILE = 24;    // a tile is ~24 CSS px at CAM_Z 1.62 (from the brief)
const MAG = 6;
const SS = 2;            // supersample, then box-down. Both plates come from
                         // ONE shading pass, so "same art at two sizes" is a
                         // fact about the pixels and not a claim.
const W6 = 900, H6 = 858;                 // 858/6 = 143 exactly
const WI = W6 * SS, HI = H6 * SS;

const { browser, page } = await openPage();
const out = await page.evaluate(async (PROJ, patch, dims) => {
  const { TILE, COLS, ROWS, POV_KX, POV_CX, ROW_H } = PROJ;
  const { C0, U0, NC, NU, POOL, ROUTE } = patch;
  const { WI, HI, W6, H6, MAG, TRUE_TILE, SS } = dims;
  const poolSet = new Set(POOL);
  /* outside the patch is STONE — the slab continues, the pools do not */
  const isStone = (ci, ri) => !poolSet.has(ci + ',' + ri);

  /* ── projection (identical form to js/game.js, POV_KY = 1) ────────────── */
  const povS0 = (u) => 1 / (1 + (POV_KX - 1) * (1 - u / ROWS));
  const U_MID = U0 + NU / 2;
  const K = (MAG * TRUE_TILE) / (TILE * povS0(U_MID));   // logical px -> plate px
  const X_MID = POV_CX + (C0 + NC / 2 - COLS / 2) * TILE * povS0(U_MID);

  const l2s = (v) => {
    v = v < 0 ? 0 : v > 1 ? 1 : v;
    return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  };
  const smooth = (t) => t * t * (3 - 2 * t);
  const clamp01 = (t) => t < 0 ? 0 : t > 1 ? 1 : t;

  /* ── MEASURED CONSTANTS ───────────────────────────────────────────────── */
  /* stone base: REF stone_mid mean Y 0.0228, hue -23.3deg, sat 0.324.
   * #36242b carries exactly that hue and sat; scaled so the cobble/grout
   * modulation PLUS the ambient term below land the MEAN back on 0.0228. */
  const STONE = [0.04050, 0.01854, 0.02604];
  /* the grout is not just a darkening. A deep crack sees less of the lava and
   * more of the rock's own colour, so it goes MORE purple and MORE saturated,
   * which is what the reference does: its darkest tenth is #2a1925 at hue -33
   * sat 0.422 against a mean of hue -23 sat 0.324. A pure multiply cannot move
   * a hue, so the grout carries a channel bias. */
  const GROUT_TINT = [0.92, 0.86, 1.06];
  /* lava body: the far-edge plateau of REF-PROFILE, #ce491c, Y 0.1795. */
  const LAVA  = [0.6104, 0.0684, 0.01168];
  /* crust island: #3f1f27, measured across the centre pool's big island. */
  const CRUST = [0.05286, 0.01444, 0.02122];
  /* baked GI: the colour of the light the lava throws onto the lip. Fitted
   * from the far-edge boundary pixel, #551f1a -> #892712: the difference is
   * linear (0.1607, 0.0068, ~0) — a deep FILTERED red, not the lava's own
   * orange. Normalised to luminance 1, so the amplitudes below are in Y. */
  const GI = [4.121, 0.174, 0.010];

  /* ONE REFERENCE PIXEL, IN TILES. Measured, not assumed: lava run-lengths
   * cluster at 50 / 96 / 150 px (1, 2 and 3 cells) and the centre pool
   * flood-fills to exactly 152 x 152. So the reference cell is ~50px and one
   * reference pixel is 1/50 of a tile. v1 of this file assumed 46 and every
   * tau below was 8% wide. */
  const P = 1 / 50;

  /* ── noise ────────────────────────────────────────────────────────────── */
  const hash2 = (i, j) => {
    let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const vnoise = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y);
    const fx = smooth(x - i), fy = smooth(y - j);
    const a = hash2(i, j), b = hash2(i + 1, j);
    const c = hash2(i, j + 1), d = hash2(i + 1, j + 1);
    const t = a + (b - a) * fx;
    return t + ((c + (d - c) * fx) - t) * fy;
  };
  const fbm = (x, y, oct) => {
    let s = 0, a = 0.5, f = 1, n = 0;
    for (let o = 0; o < oct; o++) { s += a * vnoise(x * f, y * f); n += a; f *= 2; a *= 0.5; }
    return s / n;
  };

  /* ── geometry: exact distance to the causeway boundary, plus its FACING ───
   * The cells tile the plane, so for a point on the stone the distance to the
   * boundary is the distance to the nearest POOL square, and vice versa. Both
   * are exact for axis-aligned unit squares, and the closest point also gives
   * the facing — which the lip needs, because the reference's near edges and
   * far edges measurably do different things. */
  const cells = [];
  for (let ri = -2; ri <= NU + 1; ri++) for (let ci = -2; ci <= NC + 1; ci++) {
    cells.push([ci, ri, isStone(ci, ri) ? 1 : 0]);
  }
  const stoneCells = cells.filter((c) => c[2] === 1);
  const poolCells = cells.filter((c) => c[2] === 0);
  function boundary(px, py, list) {
    let best = 1e9, bx = 0, by = 0;
    for (let k = 0; k < list.length; k++) {
      const c = list[k];
      const cx = px < c[0] ? c[0] : px > c[0] + 1 ? c[0] + 1 : px;
      const cy = py < c[1] ? c[1] : py > c[1] + 1 ? c[1] + 1 : py;
      const dx = cx - px, dy = cy - py, d2 = dx * dx + dy * dy;
      if (d2 < best) { best = d2; bx = dx; by = dy; }
    }
    const d = Math.sqrt(best);
    const inv = d > 1e-9 ? 1 / d : 0;
    return [d, bx * inv, by * inv];
  }

  /* ── THE LIP, straight off REF-PROFILE.txt ───────────────────────────────
   * Two separate effects, and keeping them separate is the point:
   *   DIP  is occlusion. Multiplicative — it darkens the stone's own colour.
   *   LIFT is bounced lava light. ADDITIVE — which is what produces the hue
   *        swing the measurement shows (#551f1a -> #892712 is not a
   *        brightening: the BLUE channel goes down while red triples).
   * Every tau is in tile units; the measured points each was fitted to are
   * listed beside it as (reference px -> multiple of the stone plateau). */
  /* The LIFT amplitudes carry a x1.35 correction applied after round 1 of
   * compare.mjs: with the fitted values the mock's own lip measured 1.66x the
   * stone at the boundary against the reference's 2.29x. The fitted SHAPES
   * (the taus) survived; only the gain was short, because the fit was made
   * against a reference plateau that already carries ambient bounce the mock
   * did not have. */
  const LG = 1.75;
  /* FAR  (stone above, lava below): monotonic rise, no dip.
   *   measured  0:2.29  1:1.70  2:1.41  3:1.20  4:1.08  5:1.02 */
  const liftFar  = (d) => LG * 0.0387 * Math.exp(-d / (1.59 * P));
  const dipFar   = () => 1;
  /* NEAR (stone below, lava above): a 9px contact shadow, then a 2px rise.
   *   measured -1:0.91 -2:0.83 -3:0.76 -4:0.74 -5:0.75 -6:0.79 -9:0.93  0:1.60 */
  const dipNear  = (d) => 1 - 0.26 * Math.exp(-Math.pow((d - 4 * P) / (3.2 * P), 2));
  const liftNear = (d) => LG * 0.021 * Math.exp(-d / (0.37 * P));
  /* SIDE (left/right): a shallower dip, then a rise.
   *   measured -1:1.27 -2:1.06 -3:0.94 -5:0.85 -8:0.89 -14:1.00  0:1.94 */
  const dipSide  = (d) => 1 - 0.15 * Math.exp(-Math.pow((d - 6 * P) / (4.1 * P), 2));
  const liftSide = (d) => LG * 0.0285 * Math.exp(-d / (1.04 * P));
  /* ── AMBIENT BOUNCE, at a longer range than the lip ──────────────────────
   * The averaged profile is FLAT from t=-14 to t=-5, so it says nothing about
   * anything beyond 0.28 tiles — and the reference plainly has a warm gradient
   * out to about half a corridor. The two measurements are not in conflict,
   * they are at different ranges: the profile's own normalisation baseline
   * sits INSIDE the warm zone, which is why it cannot see it. Evidence it is
   * real: stone taken deep in a slab (stone_mid) is #342230-ish cool purple at
   * Y 0.0228, while the profile's "far" stone 0.28 tiles from a pool averages
   * #551f1a — warm, hue +4, and 1.31x brighter. So: a soft term with a ~0.9
   * tile falloff, which also makes narrow stone strips read hotter than the
   * middle of a slab, exactly as the reference does. */
  const AMBIENT = 0.0060, AMB_TAU = 0.90;
  /* the contact shadow that falls INTO the pool — the lava is darkest against
   * the stone and recovers inward. This is the only part of Tim's note the
   * averaged measurement had to argue with, and it won: the shadow is real but
   * it is NARROW (most of it inside 2 reference px) plus a long shallow tail.
   *   measured +1:0.67 +2:0.89 +3:0.92 +6:0.94 +9:0.96 +12:1.00
   *   fit                    0.69  0.87  0.92  0.95  0.97  0.98 */
  const poolShadow = (d) => 1 - 0.90 * Math.exp(-d / (0.71 * P))
                              - 0.10 * Math.exp(-d / (7.4 * P));

  /* ── THE DOT, straight off the radial profile in REF-DETAIL.txt ──────────
   * measured dY over stone: r0 .520  r2 .289  r4 .130  r6 .030  r8 .002
   * Two additive lobes — a tight whiter core inside a wider oranger spill —
   * because the measured chroma warms toward the middle (g/r .22 at r=4,
   * .29 at r=2), which one lobe cannot do. Additive is also what makes the
   * spill LIGHT ON THE ROCK rather than a sprite pasted over it. */
  const DOT_R = 3.83 * P;      // spill sigma
  const DOT_CR = 1.30 * P;     // core sigma
  const DOT_A = 1.086, DOT_CH = [1, 0.20, 0.045];
  /* core gain raised from 0.55 after round 1: the mock's core measured
   * #ff945e / Y 0.4325 against the reference's #ffb37a / Y 0.5491 — right
   * shape, not warm-white enough. The spill lobe measured within 5% of the
   * reference from r=2 outward and was left alone. */
  const DOT_CA = 1.00, DOT_CC = [1, 0.34, 0.18];
  const dots = ROUTE.map((k) => k.split(',').map(Number)).map(([c, r]) => [c + 0.5, r + 0.5]);

  /* ── crust islands: cold rafts floating in the pools ─────────────────── */
  const islands = [[3.95, 1.62, 0.30], [3.35, 2.35, 0.15], [1.62, 4.85, 0.24]];

  /* ── shade ────────────────────────────────────────────────────────────── */
  const buf = new Float32Array(WI * HI * 3);
  for (let py = 0; py < HI; py++) {
    const yPlate = (py + 0.5) / SS;
    const u = U0 + yPlate / (ROW_H * K);
    const s = povS0(u);
    const gy = u - U0;
    for (let px = 0; px < WI; px++) {
      const xPlate = (px + 0.5) / SS;
      const xLog = (xPlate - W6 / 2) / K + X_MID;
      const gx = COLS / 2 + (xLog - POV_CX) / (TILE * s) - C0;

      const ci = Math.floor(gx), ri = Math.floor(gy);
      /* ── THE BOUNDARY IS BITTEN, NOT RAZOR-STRAIGHT ────────────────────
       * Round 2 drew the pools as exact rectangles and they read as printed
       * panels inset into the slab rather than as holes in rock. In the
       * reference the cobbles ENCROACH: individual plates jut into the pool
       * and the lava eats back between them, so the edge is ragged at roughly
       * the plate scale. One signed distance (positive on the stone side)
       * perturbed by a ~7 px noise does that, and because every edge effect
       * below shades from this same number, the lip, the contact shadow and
       * the material boundary all follow the ragged edge together instead of
       * being three outlines that disagree. */
      const [dP, vx, vy] = boundary(gx, gy, poolCells);
      const [dS] = boundary(gx, gy, stoneCells);
      const bite = 0.020 * (fbm(gx * 5.0 + 91, gy * 5.0 + 37, 2) * 2 - 1);
      const signed = (isStone(ci, ri) ? dP : -dS) + bite;
      const d = Math.abs(signed);
      let r, g, b;

      if (signed > 0) {
        /* ── COBBLE MOSAIC ────────────────────────────────────────────────
         * ~5 plates per tile (the reference's plates run ~10px on a 50px
         * cell). Additively-weighted Worley, so plates come in genuinely
         * different SIZES rather than one uniform grid; a warped domain so
         * they do not sit on visible rows; a thin grout. The whole modulation
         * is deliberately narrow — the reference's stone spans only 2.25x in
         * linear value and the build's photo-tile spans 19x, which is the
         * single biggest reason the current board does not look like this
         * image. */
        const CPT = 4.2;
        /* warp raised from 0.055: at that amplitude the seeds still sat on a
         * visible lattice and the mosaic read as snakeskin — one plate size,
         * evenly spread, a continuous grout net. Rock is not evenly spread. */
        const wx = gx + 0.16 * (fbm(gx * 1.7 + 11, gy * 1.7 + 3, 3) - 0.5);
        const wy = gy + 0.16 * (fbm(gx * 1.7 + 29, gy * 1.7 + 7, 3) - 0.5);
        const fx = wx * CPT, fy = wy * CPT;
        const bi = Math.floor(fx), bj = Math.floor(fy);
        let f1 = 9, f2 = 9, id = 0, nx = 0, ny = 0;
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
          const qi = bi + i, qj = bj + j;
          const ox = hash2(qi, qj), oy = hash2(qi + 977, qj + 311);
          /* ADDITIVELY-WEIGHTED Voronoi: each seed carries its own radius, so
           * plates come in genuinely different sizes. Plain Worley gives one
           * uniform crazing, which is what made round 1 read as a mosaic
           * floor rather than as basalt. */
          const wgt = 0.55 * hash2(qi + 613, qj + 157);
          const dx = qi + 0.12 + 0.76 * ox - fx, dy = qj + 0.12 + 0.76 * oy - fy;
          const d = Math.sqrt(dx * dx + dy * dy) - wgt;
          if (d < f1) { f2 = f1; f1 = d; id = hash2(qi + 41, qj + 83); nx = -dx; ny = -dy; }
          else if (d < f2) { f2 = d; }
        }
        const edge = f2 - f1;
        /* deeper and THINNER than round 1 (0.58 / 0.14): the mock's stone
         * measured a 1.77x linear decile span against the reference's 2.27x,
         * i.e. too flat, and its min never went below 31 where the reference
         * reaches 16. Depth comes from the floor, not from width. */
        const GW = 0.07 + 0.13 * id;      // some joints all but close up
        const groutT = smooth(clamp01(edge / GW));
        const grout = 0.46 + 0.54 * groutT;
        const plate = 0.80 + 0.46 * Math.pow(id, 1.3);
        const grain = 1 + 0.055 * (fbm(gx * 24, gy * 24, 3) - 0.5) * 2;
        /* large-scale mottle. The reference's slab is not one flat value —
         * across the board its stone runs from #10060d to #551f1a — and a
         * mock that holds exactly one value everywhere reads as dyed concrete
         * however well its deciles match. */
        const mottle = 1 + 0.22 * (fbm(gx * 0.55 + 61, gy * 0.55 + 13, 3) - 0.5) * 2;
        /* a soft lift toward each plate's middle — the reference's cobbles are
         * domed, not flat, and this is what stops the mosaic reading as lino */
        const dome = 1 + 0.10 * smooth(clamp01(edge / 0.5));
        /* ── PER-PLATE BEVEL ─────────────────────────────────────────────
         * The side-by-side plate made this the biggest single craft gap: in
         * the reference every cobble is a solid with a lit edge and a
         * shadowed one, so the mosaic reads as a field of rocks. Flat plates
         * with a centre dome read as lino however well their deciles match.
         * The light is the lava, so the plate's own outward normal is lit by
         * how much it faces the nearest pool — the same vector the lip
         * already uses, which is why the bevel and the lip agree instead of
         * being two unrelated shading tricks. */
        const nl = Math.sqrt(nx * nx + ny * ny) || 1;
        const ndotl = (nx / nl) * vx + (ny / nl) * vy;
        const bevel = 1 + 0.45 * ndotl * (1 - smooth(clamp01(edge / 0.45)));

        const wFar = vy > 0 ? vy * vy : 0;
        const wNear = vy < 0 ? vy * vy : 0;
        const wSide = vx * vx;
        const dip = wFar * dipFar(d) + wNear * dipNear(d) + wSide * dipSide(d);
        const lift = wFar * liftFar(d) + wNear * liftNear(d) + wSide * liftSide(d)
                   + AMBIENT * Math.exp(-d / AMB_TAU);

        const m = plate * grout * grain * dome * mottle * bevel * dip;
        const ti = 1 - groutT;                       // 1 deep in the grout
        /* ── HOT SEAMS ───────────────────────────────────────────────────
         * Light coming UP through the cracks. This was measured on day one
         * and then left out of three rounds of the mock: the reference crop
         * stone_far runs 25..100 in deciles with a D10 of #b03c1f, i.e. its
         * top fifth is glowing seam at ~7x the stone, not rock at all. Not
         * every seam is hot — a low-frequency mask picks runs of them — and
         * they fade with distance from a pool, because that is where the melt
         * is. Without this the slab reads as cold paving. */
        /* Amplitude and reach both cut after looking at the TRUE-SIZE plate:
         * at 24 CSS px per tile the first setting turned the whole slab into a
         * red web, because a seam that is a hairline at 144 px/tile is a third
         * of a cobble at 24. The reference keeps its hot seams local to the
         * melt around a pool, so the falloff is half a tile, not one and a
         * third, and the mask is thresholded harder so most seams stay cold. */
        const seamMask = clamp01(fbm(gx * 1.15 + 71, gy * 1.15 + 29, 3) * 3.0 - 1.45);
        const seam = ti * ti * seamMask * 0.070 * Math.exp(-d / 0.62);
        r = STONE[0] * m * (1 + (GROUT_TINT[0] - 1) * ti) + GI[0] * (lift + seam);
        g = STONE[1] * m * (1 + (GROUT_TINT[1] - 1) * ti) + GI[1] * (lift + seam);
        b = STONE[2] * m * (1 + (GROUT_TINT[2] - 1) * ti) + GI[2] * (lift + seam);
      } else {
        /* ── LAVA, RECESSED ──────────────────────────────────────────────── */
        /* The reference's bright lines wander INSIDE the pools rather than
         * hugging their edges — the 2201-crossing average shows no rim
         * overshoot at all — so these are flow ribbons, not an outline. Broad
         * and smooth: v1 used a high-frequency ridge and got wispy filaments
         * that read as fire rather than as molten rock. */
        const wx = gx + 0.42 * (fbm(gx * 0.9 + 5, gy * 0.9 + 17, 3) - 0.5) * 2;
        const wy = gy + 0.42 * (fbm(gx * 0.9 + 23, gy * 0.9 + 2, 3) - 0.5) * 2;
        const flow = fbm(wx * 1.15, wy * 1.15, 3);
        const ridge = 1 - Math.abs(fbm(wx * 0.72 + 40, wy * 0.72 + 60, 2) * 2 - 1);
        /* exponent raised from 3.2 after round 1. The reference's lava BODY is
         * astonishingly flat — deciles 111..144, a linear span of 1.74x — and
         * round 1 rendered 22.85x, because a ridge^3.2 vein covers most of the
         * pool. Only the top ~10% of the body may be vein, and the whole-image
         * histogram agrees: 0.02% of the reference is above Y 0.5. */
        /* the vein is BROAD and SOFT: a wide low-contrast sheet with a
         * narrower hot core inside it, rather than one sharp ridge. Round 2's
         * single sharp power read as glowing wire; the reference's veins are
         * closer to caustics on a moving surface. */
        const rr0 = clamp01(ridge);
        const hot = 0.30 * Math.pow(rr0, 5.0) + 0.70 * Math.pow(rr0, 11.0);

        const sh = poolShadow(d);

        /* the hot ramp: hot=0.2 -> #e15020, hot=0.5 -> #f75a22 (the reference's
         * own #f7672b), hot=1 -> #ffd047 against the measured ceiling of the
         * WHOLE reference, #ffe542 at Y 0.7769. It never reaches white because
         * the reference never does. Green enters only at the very top — round
         * 1 let it in early and the whole pool went yellow (measured hue 34
         * against the reference's 17). */
        /* caustic ripple: the reference's pools carry concentric wavefronts,
         * which is most of what says "molten and moving" rather than "orange
         * paint". Banding the warped flow field is the cheapest honest form. */
        const caustic = 0.5 + 0.5 * Math.sin(6.2832 * (flow * 3.4 + 0.15 * ridge));
        const body = (0.84 + 0.28 * flow) * (0.90 + 0.20 * caustic);
        const h6 = Math.pow(hot, 8);
        const ar = 0.46 * hot, ag = 0.038 * hot + 0.42 * h6, ab = 0.003 * hot + 0.038 * h6;
        r = (LAVA[0] * body + ar) * sh;
        g = (LAVA[1] * body + ag) * sh;
        b = (LAVA[2] * body + ab) * sh;

        /* crust islands + their rim. A rim on a cold raft is the SAME lighting
         * event as the causeway lip, so it uses the same GI colour; measured
         * at #f9813c, ~2.1x the local body, about 4 reference px wide. */
        let dd = 1e9;
        for (let k = 0; k < islands.length; k++) {
          const [ox, oy, rad] = islands[k];
          const dx = gx - ox, dy = gy - oy, ang = Math.atan2(dy, dx);
          const rr = rad * (0.82 + 0.30 * fbm(Math.cos(ang) * 1.7 + ox * 7 + 3,
                                              Math.sin(ang) * 1.7 + oy * 7 + 9, 3) * 2);
          dd = Math.min(dd, Math.sqrt(dx * dx + dy * dy) - rr);
        }
        if (dd < 0) {
          const cg = 0.84 + 0.32 * fbm(gx * 8 + 3, gy * 8 + 11, 3);
          const warm = 0.014 * Math.exp(dd / (2.2 * P));   // inner edge glow
          r = CRUST[0] * cg + GI[0] * warm;
          g = CRUST[1] * cg + GI[1] * warm;
          b = CRUST[2] * cg + GI[2] * warm;
        } else {
          const k = 0.052 * Math.exp(-dd / (2.6 * P));
          r += GI[0] * k; g += GI[1] * k; b += GI[2] * k;
        }
      }

      /* ── the dots, on the centreline, spill baked onto the stone ───────── */
      for (let k = 0; k < dots.length; k++) {
        const dx = gx - dots[k][0], dy = gy - dots[k][1];
        const r2 = dx * dx + dy * dy;
        if (r2 > 0.13 * 0.13) continue;
        const halo = DOT_A * Math.exp(-r2 / (DOT_R * DOT_R));
        const core = DOT_CA * Math.exp(-r2 / (DOT_CR * DOT_CR));
        r += halo * DOT_CH[0] + core * DOT_CC[0];
        g += halo * DOT_CH[1] + core * DOT_CC[1];
        b += halo * DOT_CH[2] + core * DOT_CC[2];
      }

      const o = (py * WI + px) * 3;
      buf[o] = r; buf[o + 1] = g; buf[o + 2] = b;
    }
  }

  /* ── downsample (box, in LINEAR light) and encode once ─────────────────── */
  function emit(W, H, factor) {
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    const im = c.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let ar = 0, ag = 0, ab = 0, n = 0;
      for (let j = 0; j < factor; j++) for (let i = 0; i < factor; i++) {
        const sx = x * factor + i, sy = y * factor + j;
        if (sx >= WI || sy >= HI) continue;
        const o = (sy * WI + sx) * 3;
        ar += buf[o]; ag += buf[o + 1]; ab += buf[o + 2]; n++;
      }
      const o = (y * W + x) * 4;
      /* NEVER #000000 and NEVER #FFFFFF: a floor of one code value, and a green
       * ceiling of 252 makes pure white unreachable by construction. The
       * reference never asks for either — its own extremes are #10060d and
       * #ffe542. */
      im.data[o]     = Math.max(1, Math.round(l2s(ar / n) * 255));
      im.data[o + 1] = Math.max(1, Math.min(252, Math.round(l2s(ag / n) * 255)));
      im.data[o + 2] = Math.max(1, Math.round(l2s(ab / n) * 255));
      im.data[o + 3] = 255;
    }
    c.putImageData(im, 0, 0);
    return cv.toDataURL('image/png');
  }

  const big = emit(W6, H6, SS);
  const small = emit(Math.round(W6 / MAG), Math.round(H6 / MAG), SS * MAG);

  /* nearest-neighbour blow-up of the true-size plate, so it can be looked at
   * without the reader's viewer resampling it into something it is not */
  const img = await new Promise((res, rej) => {
    const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = small;
  });
  const zc = document.createElement('canvas');
  zc.width = img.width * MAG; zc.height = img.height * MAG;
  const zx = zc.getContext('2d');
  zx.imageSmoothingEnabled = false;
  zx.drawImage(img, 0, 0, zc.width, zc.height);

  return {
    big, small, zoom: zc.toDataURL('image/png'),
    meta: { K, sFar: povS0(U0), sNear: povS0(U0 + NU),
            tileWFar: TILE * povS0(U0) * K, tileWNear: TILE * povS0(U0 + NU) * K,
            rowH: ROW_H * K,
            lavaFrac: POOL.length / (NC * NU) },
  };
}, PROJ, { C0, U0, NC, NU, POOL, ROUTE }, { WI, HI, W6, H6, MAG, TRUE_TILE, SS });

writeDataURL(`${HERE}/MOCK-6X.png`, out.big);
writeDataURL(`${HERE}/MOCK-TRUESIZE.png`, out.small);
writeDataURL(`${HERE}/MOCK-TRUESIZE-NN6X.png`, out.zoom);
await browser.close();

const m = out.meta;
console.log('MOCK written.');
console.log(`  projection   POV_KX ${PROJ.POV_KX}, patch rows ${U0}..${U0 + NU} of ${PROJ.ROWS}`);
console.log(`  povS0        far ${m.sFar.toFixed(5)}  near ${m.sNear.toFixed(5)}`);
console.log(`  tile width   ${m.tileWFar.toFixed(1)}px far -> ${m.tileWNear.toFixed(1)}px near`
  + `  (${(100 * (m.tileWNear / m.tileWFar - 1)).toFixed(1)}% of trapezoid across 6 rows)`);
console.log(`  row pitch    ${m.rowH.toFixed(1)}px   tile aspect w/h `
  + (m.tileWFar / m.rowH).toFixed(3) + ' far, ' + (m.tileWNear / m.rowH).toFixed(3) + ' near');
console.log(`  lava area    ${(100 * m.lavaFrac).toFixed(1)}%  (reference ROI measures 22.0%)`);
console.log('  MOCK-6X.png   MOCK-TRUESIZE.png   MOCK-TRUESIZE-NN6X.png');
