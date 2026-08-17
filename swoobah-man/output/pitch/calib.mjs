/* calib.mjs — PICK THE DETECTOR'S TWO THRESHOLDS AGAINST GROUND TRUTH.
 *
 * WHY THIS IS NOT TUNING THE ANSWER. The detector has exactly two per-subject
 * numbers: `thr` (what counts as bright) and `ringRatio` (how much darker the
 * surround must be than the bead itself). On our own render the TRUE row
 * ladder is knowable exactly — it is what povY() returns — so the thresholds
 * can be chosen by how well the detected bands land on the real rows.
 *
 * That objective is INDEPENDENT of the quantity being measured. Band alignment
 * says "did you find the rows"; KY says "how does pitch change across them".
 * Choosing on the first cannot push the second toward either answer, and the
 * run prints KY for every cell of the sweep so that independence is visible
 * rather than asserted.
 *
 * The reference is swept too, for a different reason: to show its numbers sit
 * on a PLATEAU rather than a lucky point. A threshold that only works at one
 * value is a threshold that was fitted.
 *
 *   node output/pitch/calib.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { measureLattice } from './lattice.mjs';
import { grabOurs, grabRef, serveRepo, launch } from './grab.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.argv[2] || 5431);

const { server, ROOT } = serveRepo(PORT);
const browser = await launch();
let out = {};
try {
  const page = await browser.newPage();
  const ours = await grabOurs(page, PORT);
  const ref = await grabRef(page);

  const THR = [0.20, 0.26, 0.32, 0.38, 0.45, 0.52, 0.60];
  const RING = [0.06, 0.09, 0.12, 0.16, 0.22, 0.30];

  /* the TRUE ladder of our render, out of the projection itself */
  const P = ours.P;
  const vis = P.centresDev.filter((y) => y >= 0 && y <= ours.h);
  const truePitch = vis.length > 1 ? vis[1] - vis[0] : NaN;

  const align = (bandY) => {
    if (!bandY || !bandY.length) return { mean: NaN, worst: NaN, n: 0, cover: 0 };
    let sum = 0, worst = 0;
    for (const by of bandY) {
      let best = 1e9;
      for (const v of vis) best = Math.min(best, Math.abs(v - by));
      sum += best; if (best > worst) worst = best;
    }
    /* how many TRUE rows got a band within a third of a row */
    let cover = 0;
    for (const v of vis) if (bandY.some((by) => Math.abs(by - v) < truePitch / 3)) cover++;
    return { mean: sum / bandY.length, worst, n: bandY.length, cover };
  };

  const sweep = (img, tag, withTruth) => {
    const rows = [];
    for (const thr of THR) for (const ring of RING) {
      let R;
      try {
        R = measureLattice(img, { thr, ringRatio: ring, minArea: 8, maxArea: 4000, depths: [0, 0.5, 1] });
      } catch { continue; }
      const a = withTruth ? align(R.bandY) : null;
      rows.push({ thr, ring, beads: R.nDots, bands: R.nBands, KY: R.KY, KX: R.KX,
                  roll: R.roll.degrees, pitch0: R.pitch0,
                  pFar: R.pFar, pNear: R.pNear, ...(a ? { align: a } : {}) });
    }
    console.log(`\n  ${tag}`);
    if (withTruth)
      console.log(`    true ladder: ${vis.length} rows in frame, pitch ${truePitch.toFixed(2)} device px, KY = 1.0000 exactly`);
    console.log('    thr   ring  beads bands   p_far  p_near      KY      KX    roll' +
                (withTruth ? '   cover  mean|dy|  worst' : ''));
    for (const r of rows) {
      const f = (v, n = 3) => (Number.isFinite(v) ? v.toFixed(n) : ' n/a ');
      console.log(`    ${r.thr.toFixed(2)}  ${r.ring.toFixed(2)}  ${String(r.beads).padStart(5)} ` +
        `${String(r.bands).padStart(5)} ${f(r.pFar, 2).padStart(7)} ${f(r.pNear, 2).padStart(7)} ` +
        `${f(r.KY, 4).padStart(7)} ${f(r.KX, 4).padStart(7)} ${f(r.roll, 3).padStart(7)}` +
        (r.align ? `  ${String(r.align.cover).padStart(3)}/${vis.length}  ${f(r.align.mean, 2).padStart(7)}  ${f(r.align.worst, 2).padStart(6)}` : ''));
    }
    return rows;
  };

  const oursRows = sweep({ w: ours.w, h: ours.h, d: ours.d }, 'S2 OURS — swept against the projection\'s own ladder', true);
  const refRows = sweep({ w: ref.w, h: ref.h, d: ref.d }, 'S1 REFERENCE — swept for a PLATEAU, not a best cell', false);

  /* ── THE PICK, and the order of the criteria is the whole point ────────────
   * FIRST a hard admissibility bar: no band may sit further than a quarter of
   * a row from a real row. A setting that finds many bands by splitting rows
   * in half "covers" more rows while measuring something that is not a row, so
   * coverage cannot be the first criterion. THEN, among admissible settings,
   * the one that finds the most real rows. KY is never consulted. */
  const admissible = oursRows.filter((r) => r.align && r.align.n > 0 && r.align.worst < truePitch / 4);
  const best = admissible.sort((a, b) => (b.align.cover - a.align.cover) || (a.align.mean - b.align.mean))[0];
  console.log(`\n  ==> S2 pick: admissible = worst |dy| < ${(truePitch / 4).toFixed(1)} px (a quarter row); ` +
    `${admissible.length} of ${oursRows.length} settings qualify.`);
  console.log(`      thr ${best.thr}  ring ${best.ring}  covers ${best.align.cover}/${vis.length} real rows, ` +
    `mean |dy| ${best.align.mean.toFixed(2)} px, worst ${best.align.worst.toFixed(2)} px of a ${truePitch.toFixed(1)} px row.`);
  console.log(`      It reports KY ${best.KY.toFixed(4)} and p ${best.pFar.toFixed(2)} -> ${best.pNear.toFixed(2)} ` +
    `against a TRUE ${truePitch.toFixed(2)} px constant pitch and a TRUE KY of 1.0000.`);

  /* ── THE REFERENCE HAS NO GROUND TRUTH, SO IT GETS NO SINGLE CELL ──────────
   * Reporting one hand-picked setting for the reference would be exactly the
   * "lucky point" this sweep exists to rule out. What is reported instead is
   * the distribution of KY over every setting where detection actually worked.
   * A number that survives the whole plateau is a measurement; a number that
   * needs one cell is a fit. */
  const plateau = refRows.filter((r) => r.beads >= 150 && r.bands >= 20 && Number.isFinite(r.KY));
  const kys = plateau.map((r) => r.KY).sort((a, b) => a - b);
  const med = kys.length % 2 ? kys[kys.length >> 1] : (kys[(kys.length >> 1) - 1] + kys[kys.length >> 1]) / 2;
  const kxs = plateau.map((r) => r.KX).filter(Number.isFinite).sort((a, b) => a - b);
  const kmed = kxs.length % 2 ? kxs[kxs.length >> 1] : (kxs[(kxs.length >> 1) - 1] + kxs[kxs.length >> 1]) / 2;
  const inBand = kys.filter((v) => Math.abs(v / med - 1) <= 0.05).length;
  console.log(`\n  ==> S1 REFERENCE plateau: ${plateau.length} settings with >=150 beads and >=20 bands.`);
  console.log(`      KY  median ${med.toFixed(4)}   range ${kys[0].toFixed(4)} .. ${kys[kys.length - 1].toFixed(4)}   ` +
    `${inBand}/${kys.length} within +/-5% of the median`);
  console.log(`      KX  median ${kmed.toFixed(4)}   range ${kxs[0].toFixed(4)} .. ${kxs[kxs.length - 1].toFixed(4)}`);
  console.log(`      p_far ${plateau.map((r) => r.pFar).filter(Number.isFinite).reduce((a, b, i, arr) => a + b / arr.length, 0).toFixed(2)} px   ` +
    `p_near ${plateau.map((r) => r.pNear).filter(Number.isFinite).reduce((a, b, i, arr) => a + b / arr.length, 0).toFixed(2)} px  (means over the plateau)`);
  out = { vis: vis.length, truePitch, oursRows, refRows, best,
          refPlateau: { n: plateau.length, KYmedian: med, KYrange: [kys[0], kys[kys.length - 1]],
                        KXmedian: kmed, inBand, cells: plateau } };
} finally {
  await browser.close();
  server.close();
}
writeFileSync(join(HERE, 'CALIB.json'), JSON.stringify(out, null, 2));
console.log('\n  wrote CALIB.json\n');
