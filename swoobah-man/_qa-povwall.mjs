/* POVWALL — how tall may the wall be before the camera eats the game?
 *
 * The camera is built and verified (`_qa-povverify.mjs`: convergence 1.3093
 * measured off real pixels against the template's 1.3125, no yaw, nothing
 * clipped). It also hides most of the playfield, and that is not a bug in the
 * renderer — it is arithmetic nobody had done:
 *
 *     a wall at row r paints from povY(r) - POV_WALL down to povY(r+1).
 *     ground at row q < r is visible only if povY(q+1) <= povY(r) - POV_WALL.
 *
 * So a wall hides POV_WALL / rowHeight rows BEHIND it. With POV_WALL 14 and a
 * projected row of ~4px, that is 3.5 rows — and a Pac-Man lattice corridor is
 * ONE row. Every east-west corridor disappears.
 *
 * The governing quantity is therefore not the wall height and not the corridor
 * width but their RATIO. This table reports, for each candidate wall height and
 * each board, how many rows are swallowed and which corridor widths survive.
 *
 * THE TEMPLATE'S OWN RATIO, for calibration: its wall face measures 105px and
 * its floor is 1397px deep. Over a ~31-row board that is 45px a row, so Tim's
 * own drawing hides 2.3 rows behind every wall — and it gets away with it
 * because the ruin he drew has 3-5 tile courts, not 1-tile corridors.
 *
 * Usage: node _qa-povwall.mjs
 */
import { pathToFileURL } from 'node:url';

const KX = 1.3125, KY = 1.500, SQUASH = 0.50, TILE = 8;

/* the two candidate boards. The shipped lattice's passage profile is its
 * defining property (1-tile corridors); layout-D's comes off the real bench. */
const D = (await import(pathToFileURL('output/ruin/layout-D.mjs').href)).default;

function povYf(ROWS) {
  const ky = KY - 1, den = ROWS * (1 + ky / 2), H = Math.round(ROWS * TILE * SQUASH);
  return (u) => H * (u + ky * u * u / (2 * ROWS)) / den;
}

/** rows of ground swallowed behind a wall at row r, for a wall of `wall` px */
function hidden(povY, ROWS, wall) {
  let worst = 0, sum = 0, n = 0;
  for (let r = 1; r < ROWS; r++) {
    const top = povY(r) - wall;
    let k = 0;
    for (let q = r - 1; q >= 0; q--) { if (povY(q + 1) > top) k++; else break; }
    worst = Math.max(worst, k); sum += k; n++;
  }
  return { worst, mean: sum / n };
}

/** the passage-thickness histogram of a layout, in the same terms as _qa-layout */
function passages(L) {
  const { W, H, LAYOUT } = L;
  const open = (c, r) => r >= 0 && r < H && c >= 0 && c < W && LAYOUT[r][c] !== '#';
  const hist = new Map(); let tot = 0;
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    if (!open(c, r)) continue;
    let v = 1; for (let k = r - 1; open(c, k); k--) v++; for (let k = r + 1; open(c, k); k++) v++;
    let h = 1; for (let k = c - 1; open(k, r); k--) h++; for (let k = c + 1; open(k, r); k++) h++;
    const t = Math.min(v, h);
    hist.set(t, (hist.get(t) || 0) + 1); tot++;
  }
  return { hist, tot };
}

const line = (s = '') => console.log(s);
line();
line('  POVWALL — the wall height the camera can actually afford');
line('  ' + '─'.repeat(74));
line(`  Kx ${KX}  Ky ${KY}  squash ${SQUASH}  tile ${TILE}px`);
line();
line("  Tim's template, for calibration:  105px face over a 45px row  =  2.3 rows hidden");
line();

for (const B of [{ n: 'SHIPPED lattice', ROWS: 31 }, { n: 'RUIN layout-D', ROWS: D.H }]) {
  const povY = povYf(B.ROWS);
  const rowNear = povY(B.ROWS) - povY(B.ROWS - 1), rowFar = povY(1) - povY(0);
  line(`  ${B.n}   ${B.ROWS} rows   projected row ${rowFar.toFixed(2)}px far .. ${rowNear.toFixed(2)}px near`);
  line('     wall px   = tiles   rows hidden (worst / mean)   corridor width that survives');
  for (const wall of [14, 12, 10, 8, 6, 5, 4, 3]) {
    const h = hidden(povY, B.ROWS, wall);
    line(`      ${String(wall).padStart(5)}     ${(wall / TILE).toFixed(2)}      ${String(h.worst).padStart(2)} / ${h.mean.toFixed(2)}                 > ${h.worst} tiles`);
  }
  line();
}

/* what survives on each board at each wall height, using the real passage mix */
const P = passages(D);
line('  ' + '─'.repeat(74));
line('  RUIN layout-D passage mix (from the real layout), and what each wall height keeps');
line();
const widths = [...P.hist.keys()].sort((a, b) => a - b);
line('     wall px   open tiles in passages WIDER than the hidden depth   share');
const povYD = povYf(D.H);
for (const wall of [14, 12, 10, 8, 6, 5, 4, 3]) {
  const h = hidden(povYD, D.H, wall);
  let keep = 0;
  for (const w of widths) if (w > h.worst) keep += P.hist.get(w);
  line(`      ${String(wall).padStart(5)}     ${String(keep).padStart(5)} of ${P.tot}                                ${(100 * keep / P.tot).toFixed(1)}%`);
}
line();
line('  The shipped lattice is 1-tile corridors throughout, so it keeps ~0% at every');
line('  wall height that still reads as a wall. That is the finding: this camera');
line('  cannot show a 1-tile-corridor maze, and no wall height rescues it.');
line();
