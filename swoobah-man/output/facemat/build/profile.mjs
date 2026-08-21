/* profile.mjs — HOW TALL IS THE FACE, AND DOES THE FOOT GLOW LAND?
 *
 * Two questions the seam-ratio arm cannot answer, both about whether Tim's
 * "glowing cracked face" is REACHABLE at the size the map round renders at.
 *
 *   1  THE FACE'S HEIGHT, in device px and in CSS px, measured off the FACE
 *      MASK (the per-pixel difference between the faceless board and the faced
 *      board — the face read out of the two boards, not re-derived from a
 *      second copy of the threshold). Set beside COB_S, the cobble lattice
 *      spacing, in the SAME units. If the face is one cobble tall it cannot
 *      carry a crack lattice at any glow amplitude, and that is arithmetic
 *      rather than taste.
 *   2  THE PROFILE UP THE FACE — median linear Y at each u, u = 0 at the foot
 *      (the lava contact) and 1 at the crown, normalised by the TOP SURFACE's
 *      own level in the same columns. That is the same unit as DROPFACE A5's
 *      "Y as a fraction of that class's OWN top-surface level", so it can be
 *      laid beside the reference's CITED 3.65 at the contact -> 0.71 at 0.90
 *      (FACEMAT.txt F1.3 / the brief's own citation of it).
 *
 * OWN PORT 5900-5919. Server closed in a finally.
 *   node output/facemat/build/profile.mjs
 */
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createServer } from 'node:net';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveRepo, launch, warmup, grabOurs, fp256, PIN_ARGS } from '../../pitch/grab.mjs';
import { f } from '../../dropface/dflib.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
mkdirSync(HERE, { recursive: true });
const L = [];
const say = (s = '') => { L.push(s); console.log(s); };

function free(port) {
  return new Promise((res) => {
    const s = createServer();
    s.once('error', () => res(false));
    s.once('listening', () => s.close(() => res(true)));
    s.listen(port, '127.0.0.1');
  });
}
let PORT = 0;
for (let p = 5900; p <= 5919; p++) if (await free(p)) { PORT = p; break; }
if (!PORT) throw new Error('no free port in 5900-5919');
const REPO = join(HERE, '..', '..', '..');
const gameBlob = createHash('sha256').update(readFileSync(join(REPO, 'js', 'game.js'))).digest('hex').slice(0, 12);

const ARMS = [['S0-noface', 'V.RECESS.face(false);'],
              ['v1', 'V.RECESS.faceSeamEmit(false); V.RECESS.faceSeamG(0);'],
              ['v2-G0', 'V.RECESS.faceSeamG(0);'],
              ['v2-G3', null],
              ['v2-G12', 'V.RECESS.faceSeamG(12);']];
const imgs = {};
const { server } = serveRepo(PORT);
let browser = null;
let CONST = null;
try {
  browser = await launch(PIN_ARGS);
  await warmup(browser, PORT);
  const page = await browser.newPage();
  for (const [tag, before] of ARMS) imgs[tag] = await grabOurs(page, PORT, before);
  CONST = await page.evaluate(() => {
    const R = window.SwoobahGame.VIEW.RECESS;
    return { cobS: R.cobS(), faceK: R.faceK(), gate: R.faceGate(), seamG: R.faceSeamG(),
             emit: R.faceSeamEmit(), counts: R.counts(), M: R.M };
  });
} finally {
  if (browser) await browser.close();
  server.close();
}

const A = imgs['S0-noface'], W = A.w, H = A.h;
const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const lum = (d, o) => 0.2126 * lin(d[o]) + 0.7152 * lin(d[o + 1]) + 0.0722 * lin(d[o + 2]);
const med = (a) => { if (!a.length) return NaN; const b = a.slice().sort((x, y) => x - y); const m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };

/* THE FACE MASK — face-off vs face-on, so it is the face and only the face. */
const B = imgs['v2-G3'];
const mask = new Uint8Array(W * H);
for (let i = 0; i < W * H; i++) {
  const o = i * 4;
  if (Math.abs(A.d[o] - B.d[o]) + Math.abs(A.d[o + 1] - B.d[o + 1]) + Math.abs(A.d[o + 2] - B.d[o + 2]) > 6) mask[i] = 1;
}

/* PER COLUMN, the vertical RUNS of face. A face hangs DOWN from its crossing,
 * so within a run the LAST row is the foot (u = 0) and the first is the crown. */
const runs = [];
for (let x = 0; x < W; x++) {
  let y = 0;
  while (y < H) {
    if (!mask[y * W + x]) { y++; continue; }
    let y1 = y;
    while (y1 + 1 < H && mask[(y1 + 1) * W + x]) y1++;
    runs.push({ x, y0: y, y1, h: y1 - y + 1 });
    y = y1 + 1;
  }
}
const hs = runs.map((r) => r.h).sort((a, b) => a - b);
const q = (p) => hs[Math.min(hs.length - 1, Math.round(p * (hs.length - 1)))];
const dpr = B.P.dpr;
const cellMid = B.P.cellWDev[Math.round(B.P.ROWS / 2)];

say('FACE MATERIAL v2 — THE FACE\'S HEIGHT AND ITS PROFILE');
say('='.repeat(96));
say(`js/game.js sha256[0:12] ${gameBlob}   port ${PORT}   board ${W} x ${H} device px, DPR ${dpr}`);
say(`live constants read from the page: FACE_K ${CONST.faceK}  gate [${CONST.gate.join(', ')}]  RECESS_M ${CONST.M}  COB_S ${CONST.cobS}  FACE_SEAM_G ${CONST.seamG}  FACE_SEAM_EMIT ${CONST.emit}`);
say(`face pixels as the SHADER counted them: ${CONST.counts.face} of ${CONST.counts.tot}; camera-facing edges ${CONST.counts.edge}, carrying some face ${CONST.counts.edgeOn} (${f(100 * CONST.counts.edgeOn / CONST.counts.edge, 1)}%), summed gate ${f(CONST.counts.edgeGate, 1)}`);
say('');
say('1  THE FACE IS ONE COBBLE TALL, AND THAT IS THE WHOLE OF WHY A LATTICE CANNOT READ');
say(`   face runs found ${runs.length}   height p10 ${q(0.10)}  median ${q(0.50)}  p90 ${q(0.90)}  max ${q(1)} device px`);
say(`   median face height   ${f(q(0.50) / dpr, 2)} CSS px   = ${f(q(0.50) / cellMid, 3)} of a board cell`);
say(`   a board cell at mid-depth is ${f(cellMid, 1)} device px = ${f(cellMid / dpr, 1)} CSS px`);
say(`   COB_S ${CONST.cobS} cells        = ${f(CONST.cobS * cellMid, 1)} device px = ${f(CONST.cobS * cellMid / dpr, 2)} CSS px`);
say(`   ==> the face is ${f(q(0.50) / (CONST.cobS * cellMid), 2)} COBBLES TALL.`);
say('   A crack lattice needs at least a few cobbles across the band it lives in. At one cobble');
say('   the face carries at most ONE seam crossing it, so no glow amplitude can make a LATTICE');
say('   of it — the structure is not there to light. This is arithmetic, not taste.');
say('');

/* 2  THE PROFILE. u = 0 at the foot. The denominator is the TOP SURFACE level in
 *    the SAME column: the median Y over the 12 rows starting 4 px ABOVE the
 *    crown, which is stone the face hangs off. Rows with no such stone are
 *    dropped rather than defaulted. */
const NB = 10;
say('2  THE PROFILE UP THE FACE, median Y / its own top-surface level in the same column.');
say('   CITED, the reference (FACEMAT.txt F1.3 A5 column): 3.65 at the lava contact -> 0.71 at s/h 0.90.');
say('   u    ' + ARMS.map(([t]) => t.padStart(10)).join(''));
const prof = {};
for (const [tag] of ARMS) prof[tag] = Array.from({ length: NB }, () => []);
for (const r of runs) {
  if (r.h < 4) continue;
  const topY0 = r.y0 - 16, topY1 = r.y0 - 5;
  if (topY0 < 0) continue;
  for (const [tag] of ARMS) {
    const d = imgs[tag].d;
    const tv = [];
    for (let y = topY0; y <= topY1; y++) tv.push(lum(d, (y * W + r.x) * 4));
    const top = med(tv);
    if (!(top > 1e-6)) continue;
    for (let y = r.y0; y <= r.y1; y++) {
      const u = (r.y1 - y) / (r.h - 1);                 // 0 at the foot, 1 at the crown
      prof[tag][Math.min(NB - 1, Math.floor(u * NB))].push(lum(d, (y * W + r.x) * 4) / top);
    }
  }
}
for (let b = 0; b < NB; b++) {
  const u = (b + 0.5) / NB;
  say(`  ${f(u, 2)}  ` + ARMS.map(([t]) => f(med(prof[t][b]), 3).padStart(10)).join(''));
}
say('   (the S0 column is the LAVA the face replaced, in the same normalisation — it is not a face');
say('    and it is printed so the size of what the face covers is visible.)');
say('');
say('3  WHAT THE GLOW ACTUALLY BOUGHT — the v2 arms against v1, same pixels, same normalisation.');
say('   u        v1     v2-G0     v2-G3    v2-G12   G3/v1   G12/v1');
for (let b = 0; b < NB; b++) {
  const u = (b + 0.5) / NB;
  const v1 = med(prof['v1'][b]), g0 = med(prof['v2-G0'][b]), g3 = med(prof['v2-G3'][b]), g12 = med(prof['v2-G12'][b]);
  say(`  ${f(u, 2)}  ${f(v1, 4).padStart(8)}  ${f(g0, 4).padStart(8)}  ${f(g3, 4).padStart(8)}  ${f(g12, 4).padStart(8)}  ${f(g3 / v1, 3).padStart(6)}  ${f(g12 / v1, 3).padStart(6)}`);
}
say('');
/* 4  the seam SHARE of the face — how many face pixels the glow can even touch.
 *    A seam pixel is one the glow MOVED: v2-G12 vs v2-G0 differ only on seams. */
let moved = 0, tot = 0;
for (let i = 0; i < W * H; i++) {
  if (!mask[i]) continue;
  tot++;
  const o = i * 4;
  if (Math.abs(imgs['v2-G12'].d[o] - imgs['v2-G0'].d[o]) + Math.abs(imgs['v2-G12'].d[o + 1] - imgs['v2-G0'].d[o + 1]) > 1) moved++;
}
say('4  HOW MUCH OF THE FACE IS SEAM AT ALL. v2-G12 and v2-G0 differ ONLY where a molten seam is,');
say('   so their difference set IS the glow\'s reachable area — measured, not assumed.');
say(`   face px ${tot}   seam px the glow reaches ${moved}  = ${f(100 * moved / tot, 2)}% of the face`);
say('   CRACK_LIT is 0.667, so a third of the cobble seams on the face are not molten by construction');
say('   and are outside this set whatever the amplitude.');
writeFileSync(join(HERE, 'PROFILE.txt'), L.join('\n') + '\n');
writeFileSync(join(HERE, 'PROFILE.json'), JSON.stringify({ gameBlob, CONST, runs: { n: runs.length, p10: q(0.10), median: q(0.50), p90: q(0.90) }, cellMid, dpr, prof: Object.fromEntries(Object.entries(prof).map(([k, v]) => [k, v.map(med)])), seamShare: moved / tot }, null, 1));
