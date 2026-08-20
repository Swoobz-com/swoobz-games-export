/* pickedge.mjs — WHICH causeway edge the mock is built on, chosen in the open.
 *
 * OUR BOARD'S GEOMETRY, seen before choosing: the maze is a lattice of VERTICAL
 * one-cell pools separated by one-cell causeways, so a CAMERA-FACING edge (stone
 * above, lava below) is the TOP of a pool and is about one cell wide. ONE
 * CAUSEWAY EDGE is therefore a horizontal BAND: the south edge of one horizontal
 * causeway, which is the row of pool-tops beneath it, broken by the vertical
 * stone between the pools. That is the subject; a single 50-px pool-top is too
 * small for an eye verdict at 377.
 *
 * Prints the bands, their lengths, their own band widths and the pool depth in
 * front of them. Nothing is painted here. */
import { loadSubjects, oursRoi, f, median } from './dflib.mjs';
import { prepare } from './facedet.mjs';
import { anchorFrom, causewayEdges, poolDepthBelow } from './mocklib.mjs';
import { FK } from './facedet.mjs';

const CONE = process.argv[2] === 'alt' ? FK.CONE_ALT : FK.CONE;
const { S, ours } = loadSubjects();
console.log('OURS', ours.w, 'x', ours.h, 'fp', S.ours.fp.slice(0, 16), 'camHash', S.ours.camHash, 'cone', CONE);
const OR = oursRoi(ours);
const P = prepare(ours, OR.roi);
const anchorAt = anchorFrom(P);
const { runs, allS } = causewayEdges(ours, P, anchorAt, CONE);
console.log('camera-facing boundary px', allS.length, ' runs >= 12 px', runs.length);

/* group the runs into horizontal BANDS: runs whose median y is within 20 px */
const cand = runs.map((r) => ({ r, y: median(r.map((v) => v.y)) })).sort((a, b) => a.y - b.y);
const bands = [];
for (const c of cand) {
  const b = bands.find((q) => Math.abs(q.y - c.y) <= 20);
  if (b) { b.runs.push(c.r); b.y = median(b.runs.flat().map((v) => v.y)); }
  else bands.push({ y: c.y, runs: [c.r] });
}
bands.sort((a, b) => b.runs.flat().length - a.runs.flat().length);
console.log('  band-y   runs   px   spanX        bandW   0.458*bandW  poolDepth p50/p10   cellW  rowsBelow');
for (const b of bands.slice(0, 12)) {
  const all = b.runs.flat();
  const bw = 2 * median(all.map((v) => P.BC.hb[v.y * ours.w + v.x]).filter((q) => q > 0));
  const pd = all.map((v) => poolDepthBelow(P, ours.w, ours.h, v.x, v.y)).sort((a, b2) => a - b2);
  const cw = OR.cellPxRow[Math.round(b.y)] || 0;
  console.log(`  ${String(Math.round(b.y)).padStart(6)} ${String(b.runs.length).padStart(6)} ${String(all.length).padStart(4)}` +
    `   ${String(Math.min(...all.map((v) => v.x))).padStart(4)}-${String(Math.max(...all.map((v) => v.x))).padStart(4)}` +
    `  ${f(bw, 1).padStart(7)}  ${f(0.458 * bw, 1).padStart(10)}` +
    `   ${String(pd[Math.floor(pd.length * 0.5)]).padStart(4)}/${String(pd[Math.floor(pd.length * 0.1)]).padStart(4)}` +
    `   ${f(cw, 1).padStart(6)}  ${f(bw / cw, 2)}`);
}
