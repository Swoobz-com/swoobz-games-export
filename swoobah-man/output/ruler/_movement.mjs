/* _movement.mjs — WHAT MOVED, IN NUMBERS, ON THE REAL REFERENCE.
 *
 * The sweep replaced a constant ruler with a measured per-depth one. That MOVES
 * reported numbers, and "expect some, they are findings" is not a report — this
 * file computes the movement on the actual subject so both values can be quoted.
 *
 * BROWSER-FREE AND SERVER-FREE. It reads output/stonescale/resolve/REF.bin, the
 * pinned raw-RGBA copy of characterpacman/map new.jpg whose sha256 is recorded
 * in that round's SUBJECTS.json (2d5948e2...). Nothing is re-rendered, nothing
 * is re-solved, no gate is re-run, and no banked number is refreshed.
 *
 * BOARD ART ONLY: the statistic is LAVA POOL AREA. No cast, no camera solve.
 *
 *   node output/ruler/_movement.mjs
 *
 * RULER SWEEP, 2026-08-22.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isLavaPx, median, quant } from '../tilemock2/lib2.mjs';
import { cc } from '../tilemock2/metric.mjs';
import { refCellPx } from './ruler.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const RES = join(HERE, '..', 'stonescale', 'resolve');
const L = [];
const say = (s = '') => { L.push(s); console.log(s); };
const f = (v, n = 3) => (Number.isFinite(v) ? v.toFixed(n) : ' n/a ');

const S = JSON.parse(readFileSync(join(RES, 'SUBJECTS.json'), 'utf8'));
const img = { w: S.ref.w, h: S.ref.h, d: new Uint8ClampedArray(readFileSync(join(RES, 'REF.bin'))) };
const REF_CELL = refCellPx();
const RETIRED = 50;                       // ✗ output/tilemock2/metric.mjs:9, struck 2026-08-22

/* output/recess/reftarget.mjs's own ROI and classifier, verbatim */
const ROI = { x: 110, y: 80, w: 1060 - 110, h: 560 - 80 };
const W = img.w, H = img.h, N = W * H;
const roi = new Uint8Array(N), warm = new Uint8Array(N);
for (let y = ROI.y; y < ROI.y + ROI.h; y++) for (let x = ROI.x; x < ROI.x + ROI.w; x++) roi[y * W + x] = 1;
for (let i = 0; i < N; i++) warm[i] = isLavaPx(img.d[i * 4], img.d[i * 4 + 1], img.d[i * 4 + 2]) ? 1 : 0;
const { lab, sizes } = cc(warm, W, H);
const pool = new Uint8Array(N);
for (let i = 0; i < N; i++) if (warm[i] && sizes[lab[i]] > 400) pool[i] = 1;

let nRoi = 0;
const px = new Map(), cells = new Map();
for (let i = 0; i < N; i++) {
  if (!roi[i]) continue;
  nRoi++;
  if (!pool[i]) continue;
  const c = REF_CELL.at((i / W) | 0);
  px.set(lab[i], (px.get(lab[i]) || 0) + 1);
  cells.set(lab[i], (cells.get(lab[i]) || 0) + 1 / (c * c));
}
const OLD = [...px.values()].map((v) => v / (RETIRED * RETIRED)).sort((a, b) => b - a);
const NEW = [...cells.values()].sort((a, b) => b - a);
let roiCellsNew = 0;
for (let y = ROI.y; y < ROI.y + ROI.h; y++) { const c = REF_CELL.at(y); roiCellsNew += ROI.w / (c * c); }
const roiCellsOld = nRoi / (RETIRED * RETIRED);

say('WHAT MOVED — THE REFERENCE, MEASURED WITH THE OLD RULER AND THE NEW ONE');
say('='.repeat(112));
say(`subject           output/stonescale/resolve/REF.bin  ${W}x${H}  sha256 ${S.ref.fp.slice(0, 16)}`);
say(`                  = ${S.ref.path}`);
say(`statistic         LAVA POOL AREA IN CELLS^2, output/recess/reftarget.mjs:38-48, ROI ${ROI.w}x${ROI.h} at ${ROI.x},${ROI.y}`);
say('');
say('THE RULER ITSELF');
say('-'.repeat(112));
say(`  ✗ RETIRED   ${RETIRED}.000 px/cell, FLAT   — output/tilemock2/metric.mjs:9, no derivation site`);
say(`  ✓ DERIVED   quadW(y)/N,  N = ${f(REF_CELL.N, 4)} cells MEASURED over ${REF_CELL.nRuns} of the reference's own`);
say(`              horizontal dot runs (output/stonescale/ssfit.mjs -> RULER-FIT.json)`);
say('      image y     derived px/cell     retired      ratio (retired/derived)');
for (const y of [ROI.y, 200, 300, 361, 450, ROI.y + ROI.h])
  say(`       ${String(y).padStart(4)}          ${f(REF_CELL.at(y), 3).padStart(7)}          ${RETIRED}.000        ${f(RETIRED / REF_CELL.at(y), 4)}x`);
say('');
say('THE STATISTIC');
say('-'.repeat(112));
say(`  pools found (unchanged — the CLASSIFIER did not move, only the ruler)   ${OLD.length}`);
say(`  ROI area in cells        ✗ ${f(roiCellsOld, 1)}      ✓ ${f(roiCellsNew, 1)}      x${f(roiCellsNew / roiCellsOld, 3)}`);
say('');
say(`  largest 12 pools, cells^2`);
say(`    ✗ RETIRED   ${OLD.slice(0, 12).map((v) => f(v, 2)).join(' · ')}`);
say(`    ✓ DERIVED   ${NEW.slice(0, 12).map((v) => f(v, 2)).join(' · ')}`);
say('');
const rows = [
  ['median pool, cells^2', median(OLD), median(NEW)],
  ['p90 pool, cells^2', quant(OLD, 0.9), quant(NEW, 0.9)],
  ['largest pool, cells^2', OLD[0], NEW[0]],
  ['pools >= 1 cell^2 (count)', OLD.filter((v) => v >= 1).length, NEW.filter((v) => v >= 1).length],
];
say('  ' + 'statistic'.padEnd(34) + '✗ RETIRED (50 flat)'.padStart(22) + '✓ DERIVED (21.2..28.2)'.padStart(24) + '    factor');
say('  ' + '-'.repeat(96));
for (const [nm, a, b] of rows)
  say('  ' + nm.padEnd(34) + f(a, 3).padStart(22) + f(b, 3).padStart(24) + '    x' + f(b / a, 3));
say('');
say(`  the >=1 cell^2 pools hold   ✗ ${f(100 * OLD.filter((v) => v >= 1).reduce((a, b) => a + b, 0) / roiCellsOld, 2)}%`
  + `   ✓ ${f(100 * NEW.filter((v) => v >= 1).reduce((a, b) => a + b, 0) / roiCellsNew, 2)}%  of the ROI`);
say('  (that one barely moves, and it SHOULD NOT: it is a RATIO of two quantities that carry the');
say('   same ruler, so the ruler cancels. Which of a report\'s numbers move under a ruler fix and');
say('   which do not is itself the diagnostic.)');
say('');
say('READ THIS THE RIGHT WAY ROUND');
say('-'.repeat(112));
say(`  The reference's lava pools are ~${f(median(NEW) / median(OLD), 1)}x LARGER IN CELLS than every earlier report said.`);
say('  Nothing about the reference changed. The ruler was 2.0-2.4x too long, so everything measured');
say('  in cells came back too small, and every "ours vs the reference, at matched scale" comparison');
say('  built on it was reading a reference that had been shrunk by a factor of four in area.');
say('  That is output/stonescale/CONTRADICTION.txt\'s inverted stone-size verdict, at its source.');
say('');
say('  ⚠ NOT RE-RUN HERE, AND DELIBERATELY SO: output/stones/stones.mjs, basegrad.mjs, recon.mjs,');
say('    FIXPOP/fixpop.mjs, B7PZERO/bar.mjs and SEEDFIX/* all carried the same retired anchor');
say('    (REF_ANCHOR = 50) and are now derived. Their published reference-side rows will move by');
say(`    the same ~${f(RETIRED / REF_CELL.at(361), 2)}x in length and ~${f((RETIRED / REF_CELL.at(361)) ** 2, 2)}x in area. Re-running them needs a dev server and a`);
say('    browser and is a separate round; no bar, threshold or verdict was adjusted to absorb it.');

writeFileSync(join(HERE, 'MOVEMENT.txt'), L.join('\n') + '\n');
writeFileSync(join(HERE, 'MOVEMENT.json'), JSON.stringify({
  subject: S.ref, roi: ROI, retiredRuler: RETIRED,
  derivedRuler: { N: REF_CELL.N, nRuns: REF_CELL.nRuns, atROItop: REF_CELL.at(ROI.y), atROIbot: REF_CELL.at(ROI.y + ROI.h) },
  nPools: OLD.length, roiCells: { retired: roiCellsOld, derived: roiCellsNew },
  poolsRetired: OLD, poolsDerived: NEW,
  median: { retired: median(OLD), derived: median(NEW) },
  p90: { retired: quant(OLD, 0.9), derived: quant(NEW, 0.9) },
}, null, 1));
console.log('wrote output/ruler/MOVEMENT.txt · MOVEMENT.json');
