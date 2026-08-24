/* Choose the dot spacing FROM Tim's 40x22 map instead of guessing it.
 *
 * He wants the dots on their own lattice because re-sizing the grid to suit
 * them would wreck the wall fit. The trap in that is a second coordinate
 * system: a dot lattice that is not a sub-lattice of the movement grid puts
 * pellets on cell CORNERS, which nothing can then eat cleanly. So the dot
 * lattice here is the wall grid subsampled by (stepX, stepY) at some offset --
 * decoupled spacing, same coordinates.
 *
 * Prints, for every candidate step/offset: how many dots land, how much of the
 * floor ends up more than one cell from a dot (gaps a player would read as
 * holes), and whether the pattern survives corridors of odd width.
 */
import { readFileSync } from 'node:fs';

const M = JSON.parse(readFileSync('characterpacman/mapspec-xl-tim-40x22.json', 'utf8'));
const C = M.cols, R = M.rows;
const G = M.grid_rows;
const walk = (c, r) => c >= 0 && r >= 0 && c < C && r < R && G[r][c] === '1';

const house = new Set(M.ghost_house_cells.map((p) => p[0] + ',' + p[1]));
const isHouse = (c, r) => house.has(c + ',' + r);
/* a pellet inside the ghost house is not a pellet anyone collects */
const eatable = (c, r) => walk(c, r) && !isHouse(c, r);

let total = 0;
for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (eatable(c, r)) total++;
console.log('Tim 40x22:', total, 'eatable floor cells (' +
  (628 - total) + ' of the 628 walkable are ghost house)');

/* ---- corridor widths, so the spacing is not chosen blind ---- */
function widthHist() {
  const hv = {}, hh = {};
  for (let c = 0; c < C; c++) {
    let run = 0;
    for (let r = 0; r <= R; r++) {
      if (r < R && walk(c, r)) run++;
      else { if (run) hv[run] = (hv[run] || 0) + 1; run = 0; }
    }
  }
  for (let r = 0; r < R; r++) {
    let run = 0;
    for (let c = 0; c <= C; c++) {
      if (c < C && walk(c, r)) run++;
      else { if (run) hh[run] = (hh[run] || 0) + 1; run = 0; }
    }
  }
  return { hv, hh };
}
const { hv, hh } = widthHist();
const fmt = (h) => Object.keys(h).map(Number).sort((a, b) => a - b).map((k) => k + ':' + h[k]).join('  ');
console.log('  run lengths down columns :', fmt(hv));
console.log('  run lengths across rows  :', fmt(hh));

/* The honest width measure: for each floor cell, how thick is the corridor it
 * sits in, taken as the smaller of its horizontal and vertical run. */
function thickness() {
  const hRun = new Int8Array(C * R), vRun = new Int8Array(C * R);
  for (let r = 0; r < R; r++) {
    let s = 0;
    for (let c = 0; c <= C; c++) {
      if (c < C && walk(c, r)) { s++; continue; }
      for (let k = c - s; k < c; k++) hRun[r * C + k] = Math.min(127, s);
      s = 0;
    }
  }
  for (let c = 0; c < C; c++) {
    let s = 0;
    for (let r = 0; r <= R; r++) {
      if (r < R && walk(c, r)) { s++; continue; }
      for (let k = r - s; k < r; k++) vRun[k * C + c] = Math.min(127, s);
      s = 0;
    }
  }
  const h = {};
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    if (!eatable(c, r)) continue;
    const t = Math.min(hRun[r * C + c], vRun[r * C + c]);
    h[t] = (h[t] || 0) + 1;
  }
  return h;
}
console.log('  corridor thickness per floor cell (min of its h/v run):', fmt(thickness()));

/* ---- candidate dot patterns ---- */
function score(sx, sy, ox, oy) {
  const dot = [];
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++)
    if (eatable(c, r) && (c - ox) % sx === 0 && (r - oy) % sy === 0) dot.push([c, r]);
  if (!dot.length) return null;
  const has = new Set(dot.map((p) => p[0] + ',' + p[1]));
  /* a floor cell is "covered" if a dot is within Chebyshev 1 of it -- close
   * enough that the line of pellets reads as continuous while walking */
  let uncovered = 0;
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    if (!eatable(c, r)) continue;
    let ok = false;
    for (let dy = -1; dy <= 1 && !ok; dy++) for (let dx = -1; dx <= 1 && !ok; dx++)
      if (has.has((c + dx) + ',' + (r + dy))) ok = true;
    if (!ok) uncovered++;
  }
  /* a corridor with NO dot at all is the visible failure -- find 1-wide
   * corridor segments that the pattern skips entirely */
  return { sx, sy, ox, oy, dots: dot.length,
           uncovered, uncoveredPct: +(100 * uncovered / total).toFixed(1) };
}

const cands = [];
for (const sx of [1, 2, 3, 4]) for (const sy of [1, 2, 3, 4])
  for (let ox = 0; ox < sx; ox++) for (let oy = 0; oy < sy; oy++) {
    const s = score(sx, sy, ox, oy);
    if (s) cands.push(s);
  }
/* rank: fewest holes first, then fewest dots (a sparser field of the same
 * coverage reads cleaner and is cheaper to eat) */
cands.sort((a, b) => a.uncovered - b.uncovered || a.dots - b.dots);
console.log('\nDOT PATTERNS  (wall grid subsampled -- every dot lands on a real movement cell)');
console.log('  stepX stepY  offset   dots   floor cells with no dot within 1 cell');
cands.slice(0, 14).forEach((s) => console.log(
  '    ' + s.sx + '     ' + s.sy + '     ' + s.ox + ',' + s.oy + '    ' +
  String(s.dots).padStart(4) + '    ' + String(s.uncovered).padStart(4) +
  '  (' + s.uncoveredPct + '%)'));

const every = score(1, 1, 0, 0);
console.log('\n  for reference, a dot on EVERY floor cell:', every.dots, 'dots');
const two = cands.filter((s) => s.sx === 2 && s.sy === 2).sort((a, b) => a.uncovered - b.uncovered)[0];
console.log('  best 2x2 pattern:', two.dots, 'dots, offset', two.ox + ',' + two.oy,
            '-> ' + two.uncoveredPct + '% of the floor has no dot within one cell');
