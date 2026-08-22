/* ladder.mjs — THE STONE RE-TEXTURE LADDER. Five arms, one browser process.
 *
 * GOVERNED BY output/stoneladder/PREREG.txt, committed 51b014a BEFORE this file
 * existed. Read that first; nothing here softens it.
 *
 *   node --max-old-space-size=8192 output/stoneladder/ladder.mjs
 *
 * ── WHAT THIS FILE DOES AND WHAT IT REFUSES TO DO ──────────────────────────
 * It renders five boards that differ ONLY in cobble constants, measures five
 * published statistics on each with INHERITED instruments, runs the gates, and
 * makes the sheets Tim picks from. It RECOMMENDS NOTHING.
 *
 * THE ARMS ARE SERVED THROUGH RUNTIME HOOKS, never by writing js/game.js — the
 * rule seamarm.mjs states and this round obeys for the same reason: a file write
 * is a different build and a different bake, and the comparison would then be
 * between five BUILDS instead of five boards. The three hooks this needed
 * (cobGrout / cobGroutD / cobMerge) did not exist and were added beside `cobS`
 * in the same style; see js/game.js RECESS.cobGrout for why each drops the bakes
 * it drops. THAT IS THE ONLY CHANGE THIS ROUND MAKES TO js/, and no art constant
 * on disk moved.
 *
 * ── EVERY INSTRUMENT IS INHERITED. NONE IS REBUILT. ────────────────────────
 *   seam density        output/dropface/facedet.mjs faceVsTopCore — the SAME call
 *                       FACEMAT.txt:89 (reference 0.0841) and :237 (ours 0.0312)
 *                       made. The subject builder is facemat.mjs:83-155 as
 *                       re-copied by facemat/build/seamarm.mjs:42-111.
 *   dark-mortar share   output/colour/colour.mjs's three-stage class rule,
 *                       copied verbatim into ./clr.mjs, thresholds PINNED to
 *                       COLOUR.json rather than re-derived per arm.
 *   stones per pitch    output/stonescale/resolve/ rvsubj -> rvchan -> rvcount,
 *                       IMPORTED. Not a second copy.
 *   the ruler           output/ruler/ruler.mjs ourCellPx / refCellPx. The tile
 *                       size is a DERIVED input everywhere; no literal 50.
 *
 * ── THE TWO INSTABILITIES THE PREREG NAMES, AND WHAT IS DONE ABOUT THEM ────
 *   1  THE SEAM INSTRUMENT RE-PICKS ITS DEPTH BIN PER ARM (h 32.16/31.46/31.33/
 *      31.37 observed by the face round). It is PINNED here: the bin and the
 *      face height are taken from the SHIPPED arm and applied unchanged to all
 *      five, and each arm's OWN re-picked bin is printed beside it so the
 *      instability stays visible rather than being hidden by the pin.
 *   2  THE COLOUR THRESHOLDS ARE JOINT OTSU over two subjects, so they too would
 *      move per arm. PINNED to COLOUR.json, and the pin is PROVED by rendering
 *      COLOUR.txt's own subject (face OFF, dots off) and reproducing its
 *      published 527265 / 1454652 = 36.2%.
 *
 * OWN PORT 5920-5939 (this round's dev-hygiene allocation). Server closed in a
 * finally, log written BEFORE teardown. Writes only inside output/stoneladder.
 */
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { createServer } from 'node:net';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { serveRepo, launch, warmup, grabOurs, grabRef, fp256, savePng, PIN_ARGS } from '../pitch/grab.mjs';
import { oursRoi, median, f, writePng, crop, nnUp } from '../dropface/dflib.mjs';
import { prepare, walks, aggregate, faceVsTopCore, CLASS, FK } from '../dropface/facedet.mjs';
import { sheetOf, fit, diffOf } from '../sheets/slib.mjs';
import { ourCellPx, refCellPx } from '../ruler/ruler.mjs';
import { oursSubject } from '../stonescale/resolve/rvsubj.mjs';
import { measureSubject } from '../stonescale/resolve/rvmeasure.mjs';
import { dotsOf, pitchByDepth } from '../stonescale/resolve/rvdots.mjs';
import { resample } from '../stonescale/resolve/rvcount.mjs';
import { channels, classifyImg, finish, tops, pctl } from './clr.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, '..', '..');
mkdirSync(HERE, { recursive: true });
const L = [];
const say = (s = '') => { L.push(s); console.log(s); };
const J = { round: 'STONE RE-TEXTURE LADDER', prereg: 'output/stoneladder/PREREG.txt @ 51b014a', arms: {} };
const git = (c) => { try { return execSync(c, { cwd: join(REPO, '..') }).toString().trim(); } catch { return '?'; } };

/* ── THE CONSTANTS THIS ROUND READS OUT OF js/game.js. Quoted from the file, so
 *    a report cannot cite a value the build does not have (house law 3). Every
 *    line number is resolved AT RUN TIME because js/game.js has moved repeatedly
 *    this session and a hard-coded line number is a stale citation waiting. */
function sourceCob() {
  const src = readFileSync(join(REPO, 'js', 'game.js'), 'utf8');
  const lines = src.split('\n');
  const one = (name) => {
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(new RegExp(`^\\s*var ${name}\\s*=\\s*(-?[0-9.]+|true|false)\\s*;`));
      if (m) return { v: m[1] === 'true' ? true : m[1] === 'false' ? false : parseFloat(m[1]), line: i + 1 };
    }
    throw new Error(`${name} not found in js/game.js`);
  };
  const names = ['COB_S', 'COB_JIT', 'COB_MERGE', 'COB_BIG', 'COB_GROUT', 'COB_GROUT_D',
                 'COB_CONTACT', 'COB_AO_A', 'COB_VAR', 'COB_BEV', 'COB_GRAIN',
                 'RECESS_M', 'FACE_ON', 'FACE_K', 'FACE_SEAM_G', 'TROUGH_FACING'];
  const out = {};
  for (const n of names) out[n] = one(n);
  return out;
}
const SRC = sourceCob();

/* ── THE PINNED COLOUR THRESHOLDS — CITED, output/colour/COLOUR.json ────────*/
const COLJ = JSON.parse(readFileSync(join(REPO, 'output', 'colour', 'COLOUR.json'), 'utf8'));
const T_L = COLJ.thresholds.T_L, T_S = COLJ.thresholds.T_S;
const T_Lcrack = COLJ.thresholds.T_Lcrack, T_Ltop = COLJ.thresholds.T_Ltop;
/* the two counts this round must reproduce to be standing where COLOUR.txt stands */
const COL_FACE_PX = 527265, COL_STONE_PX = 1454652;   // COLOUR.txt:487-488, CITED

/* ── CITED REFERENCE VALUES. Every one from a named artefact, never from prose ─*/
const REF = {
  seamTop: 0.0841,  seamFace: 0.0316,  seamRatio: 0.376,      // FACEMAT.txt:89
  darkMortar: 0.137,                                          // COLOUR.txt:487
  LstarP05stone: 9.0923,                                      // COLOUR.txt STONE (ALL) REF p05
  perPitch: 1.448,                                            // RESOLVE.txt:227
  bandPitches: 2.76,                                          // RESOLVE.txt:228
};
const OURS_PUB = {
  seamTop: 0.0312, seamFace: 0.0423, seamRatio: 1.357,        // FACEMAT.txt:237 (v1, face on)
  darkMortar: 0.362,                                          // COLOUR.txt:488
  LstarP05stone: 0.8992,                                      // COLOUR.txt STONE (ALL) OURS p05
  perPitch: 3.075,                                            // RESOLVE.txt:242
};

/* ══════════════════════════════════════════════════════════════════════════
   THE ARMS
   ══════════════════════════════════════════════════════════════════════════
   COB_S 0.607 IS NOT A TASTE AND IT IS NOT ROUND. It is the size at which our
   board's SCALE-FREE anchor lands on the reference's: RESOLVE.txt:249 measures
   stones per dot pitch at REF 1.448 against OURS 3.075 with COB_S 0.286 on
   disk, and 0.286 * 3.075 / 1.448 = 0.6073. So "chunkier, like the reference"
   has a measured value and this ladder uses it rather than a guess.

   THE FOUR TREATED ARMS ARE A 2x2 FACTORIAL AT THAT ONE SIZE — grout WIDTH
   (shipped vs the density-holding 2.122x) crossed with grout CONTRAST (shipped
   vs 0.88). That is deliberate: report question 2 is "is the gap CONTRAST or
   WIDTH?", and a factorial answers it with the main effects of each and their
   interaction, where a diagonal ladder of five different-looking boards would
   answer it not at all.

   COB_GROUT 0.1316 = 0.062 * (0.607 / 0.286): the value that holds the prereg's
   COB_GROUT / COB_S constant, i.e. the arm that should, on the prereg's model,
   put the seam density back where the shipped board has it.

   COB_GROUT_D 0.88 IS AT THE SHADER'S OWN CEILING AND THAT IS WHY IT IS 0.88.
   js/game.js applies gd = COB_GROUT_D + COB_CONTACT * seamSide clamped to 0.95,
   with COB_CONTACT 0.22 — so at 0.88 the shaded flank saturates (1.10 -> 0.95)
   and the lit flank sits at 0.66. Above 0.88 the arm buys almost nothing on one
   flank and nothing at all on the other. It is the top of the CONTRAST axis,
   not a number picked to be big.

   ⚠ COB_MERGE IS NOT AN ARM AND THE PREREG INVITED ONE. Five slots exist and
   the factorial spends four of them answering the round's own question; a merge
   arm would have cost the WIDTH arm, which is the one that makes the
   contrast-vs-width verdict a measurement instead of an assertion. The axis is
   REPORTED AS NOT EXPLORED, with its hook now built and ready, rather than
   half-run.                                                                  */
const S_SHIP = SRC.COB_S.v;            /* 0.286 */
const S_BIG = +(S_SHIP * OURS_PUB.perPitch / REF.perPitch).toFixed(4);   /* 0.6073 */
const G_SHIP = SRC.COB_GROUT.v;        /* 0.062 */
const G_WIDE = +(G_SHIP * S_BIG / S_SHIP).toFixed(4);                    /* 0.1316 */
const D_SHIP = SRC.COB_GROUT_D.v;      /* 0.60 */
const D_DEEP = 0.88;

const ARMS = [
  { tag: 'A0-SHIPPED', kind: 'ANCHOR',
    S: S_SHIP, G: G_SHIP, D: D_SHIP,
    why: 'THE BOARD ON DISK, UNCHANGED. The anchor, and NOT a candidate.' },
  { tag: 'A1-SIZE', kind: 'CONTROL',
    S: S_BIG, G: G_SHIP, D: D_SHIP,
    why: 'SIZE ONLY — the CONTROL. The prereg predicts the seam density FALLS. If it rises, the prereg model is wrong and that is the finding.' },
  { tag: 'A2-CONTRAST', kind: 'CANDIDATE',
    S: S_BIG, G: G_SHIP, D: D_DEEP,
    why: 'size + CONTRAST. Grout width held at the value §4.0b says already matches the reference.' },
  { tag: 'A3-WIDTH', kind: 'CANDIDATE',
    S: S_BIG, G: G_WIDE, D: D_SHIP,
    why: 'size + WIDTH scaled with the stone, contrast held. On the prereg model this arm alone restores the shipped density.' },
  { tag: 'A4-BOTH', kind: 'CANDIDATE',
    S: S_BIG, G: G_WIDE, D: D_DEEP,
    why: 'size + WIDTH + CONTRAST together — the far end of the ladder.' },
];
/* the CONTROLS, run in THIS run and never carried over */
const CTRLS = [
  { tag: 'C-COLOURSUBJ', why: "COLOUR.txt's OWN subject — face OFF, dots off — so the PINNED thresholds can be shown to reproduce its published 36.2%.", before: 'V.RECESS.face(false);' },
  { tag: 'C-ABSURD', why: 'THE MUST-MOVE PROBE. COB_S 1.20 with grout scaled to match: if the seam density does not collapse here the hooks are inert and no arm above means anything.', S: 1.20, G: +(G_SHIP * 1.20 / S_SHIP).toFixed(4), D: D_SHIP },
  { tag: 'C-NOGROUT', why: 'THE MUST-FAIL CONTROL. COB_GROUT_D 0 — the grout multiply removed and nothing else. The seam density must collapse toward zero or the statistic is not reading OUR grout.', S: S_SHIP, G: G_SHIP, D: 0 },
];

/* ══ THE PORT ══════════════════════════════════════════════════════════════ */
function free(port) {
  return new Promise((res) => {
    const s = createServer();
    s.once('error', () => res(false));
    s.once('listening', () => s.close(() => res(true)));
    s.listen(port, '127.0.0.1');
  });
}
let PORT = 0;
for (let p = 5920; p <= 5939; p++) if (await free(p)) { PORT = p; break; }
if (!PORT) throw new Error('no free port in 5920-5939');

const gameBlob = createHash('sha256').update(readFileSync(join(REPO, 'js', 'game.js'))).digest('hex').slice(0, 12);
J.meta = { gameBlob, head: git('git rev-parse --short HEAD'),
           gameHashObject: git('git hash-object swoobah-man/js/game.js'),
           port: PORT, at: new Date().toISOString() };

/* ── the seam subject builder: facemat.mjs:83-155 as re-copied by
 *    facemat/build/seamarm.mjs:42-111. Copied a third time for the third time's
 *    stated reason and NOT re-derived — every line below is that block. ───── */
function anchorModel(P) {
  const bins = new Map();
  for (const b of P.beads) {
    if (!Number.isFinite(b.nn)) continue;
    const k = Math.round(b.y / 40);
    if (!bins.has(k)) bins.set(k, []);
    bins.get(k).push(b);
  }
  const pts = [];
  for (const [, g] of bins) {
    if (g.length < 4) continue;
    pts.push({ y: median(g.map((b) => b.y)), sp: median(g.map((b) => b.nn)), d: 2 * median(g.map((b) => b.r)) });
  }
  pts.sort((a, b) => a.y - b.y);
  const fitL = (key) => {
    const n = pts.length;
    if (n < 2) return () => NaN;
    const sx = pts.reduce((a, p) => a + p.y, 0), sy = pts.reduce((a, p) => a + p[key], 0);
    const sxx = pts.reduce((a, p) => a + p.y * p.y, 0), sxy = pts.reduce((a, p) => a + p.y * p[key], 0);
    const A = (n * sxy - sx * sy) / (n * sxx - sx * sx);
    return (y) => A * y + (sy - A * sx) / n;
  };
  return { pts, spAt: fitL('sp'), diamAt: fitL('d') };
}
function buildSeam(name, img, roi) {
  const P = prepare(img, roi);
  const AM = anchorModel(P);
  const anchorAt = (y) => { const v = AM.spAt(y); return Number.isFinite(v) && v > 6 ? v : 24; };
  const W = walks(img, P, anchorAt);
  const by = { 0: [], 1: [], 2: [] };
  for (const v of W) by[v.cls].push(v);
  return { name, img, roi, P, AM, anchorAt, W, by };
}
function binsOf(s, oursP) {
  const ys = s.W.map((v) => v.y);
  const yr = [Math.min(...ys), Math.max(...ys)];
  const NB = 5;
  s.bins = [];
  for (let b = 0; b < NB; b++) {
    const y0 = yr[0] + (yr[1] - yr[0]) * b / NB, y1 = yr[0] + (yr[1] - yr[0]) * (b + 1) / NB;
    const ws = s.W.filter((v) => v.y >= y0 && v.y < y1);
    let proj = NaN;
    if (oursP) {
      const rr = [];
      for (let r2 = 0; r2 < oursP.ROWS; r2++) if (oursP.centresDev[r2] >= y0 && oursP.centresDev[r2] < y1) rr.push(oursP.cellWDev[r2]);
      proj = rr.length ? median(rr) : NaN;
    }
    const rec = { y0, y1, ym: (y0 + y1) / 2, proj, ws, cls: {} };
    for (const c of [0, 1, 2]) rec.cls[c] = aggregate(ws.filter((v) => v.cls === c));
    s.bins.push(rec);
  }
  s.whole = {};
  for (const c of [0, 1, 2]) s.whole[c] = aggregate(s.by[c]);
  return s;
}
const PAIRED = (s, c, bin) => {
  const a = bin ? bin.cls[c] : s.whole[c], nn = bin ? bin.cls[CLASS.NORTH] : s.whole[CLASS.NORTH];
  const dS = a.depth, dN = nn.depth;
  const r = dS / (dN || 1e-9);
  return { dS, dN, r, face: r >= FK.PAIR_RATIO && dS >= FK.TROUGH_MIN && Number.isFinite(a.h), h: a.h, agg: a };
};
function bestBin(s) {
  let best = null;
  for (const r of s.bins) {
    const p = PAIRED(s, CLASS.SOUTH, r);
    const nw = r.ws.filter((v) => v.cls === CLASS.SOUTH).length;
    if (p.face && (!best || nw > best.nw)) best = { r, p, nw };
  }
  return best;
}
/* ── end copied block ──────────────────────────────────────────────────── */

const { server } = serveRepo(PORT);
let browser = null;
const KEEP = {};          /* per-arm small images that outlive the big frame */

try {
  browser = await launch(PIN_ARGS);
  await warmup(browser, PORT);

  say('THE STONE RE-TEXTURE LADDER — FIVE BOARDS, ONE BROWSER PROCESS');
  say('='.repeat(132));
  say(`GOVERNED BY output/stoneladder/PREREG.txt, committed 51b014a BEFORE this file existed.`);
  say(`repo HEAD ${J.meta.head}   js/game.js blob ${J.meta.gameHashObject}   sha256[0:12] ${gameBlob}   port ${PORT}`);
  say('');
  say('js/game.js AS IT STANDS, EVERY CONSTANT RE-READ FROM SOURCE THIS RUN (line numbers resolved at run time):');
  for (const k of Object.keys(SRC)) say(`   ${k.padEnd(14)} :${String(SRC[k].line).padEnd(5)} ${SRC[k].v}`);
  say('');
  say('⚠ COB_AO_A IS NOT A LADDER AXIS. It is 1.4994 on every arm, unmoved, per the prereg.');
  say('⚠ NO ART CONSTANT ON DISK MOVED. The arms are runtime hooks; the only js/ change this round');
  say('  made is three NEW probe seams beside the existing cobS one (RECESS.cobGrout/cobGroutD/cobMerge).');
  say('');

  /* ══ 0. THE ARITHMETIC, WRITTEN DOWN BEFORE ANY ARM RENDERS ══════════════*/
  say('='.repeat(132));
  say('0. THE ARITHMETIC THE PREREG DEMANDS BE FACED, AND ONE CORRECTION TO IT');
  say('='.repeat(132));
  say('  THE PREREG MODEL:  seam density  ~  COB_GROUT / COB_S.');
  say('  READING THE INSTRUMENT ITSELF (output/cracks/crackdet.mjs:152-166) SHARPENS IT, AND THE');
  say('  SHARPENING MATTERS FOR HOW THIS LADDER IS READ:');
  say('    - `ridges()` applies NON-MAXIMUM SUPPRESSION along the ridge normal. What it returns is a');
  say('      ONE-PIXEL SKELETON, not a band. So the density is a LENGTH per unit area, not an area');
  say('      fraction — and a WIDER seam does not, by itself, raise it at all.');
  say('    - the Hessian is GAMMA-NORMALISED (crackdet.mjs:100-104): "the response of an ideal line');
  say('      INDEPENDENT of its width". Width is DESIGNED OUT of the response on purpose.');
  say('    => COB_S enters as 1/COB_S and that half of the prereg model is right and if anything');
  say('       understated. COB_GROUT enters ONLY as DETECTABILITY — whether a seam wins the');
  say('       anisotropy gate and the NMS at some scale — not as a proportionality.');
  say('  THAT IS A PREDICTION AND IT IS ON THE RECORD BEFORE THE ARMS RUN: A3 (width scaled with');
  say('  the stone, contrast held) SHOULD NOT restore the shipped density, even though the prereg');
  say('  model says it should. A2 (contrast) is where the prereg model and this reading disagree.');
  say('');
  say(`  THE SCALE-FREE ANCHOR SETS COB_S: 0.286 * ${OURS_PUB.perPitch} / ${REF.perPitch} = ${S_BIG} cells`);
  say(`  (RESOLVE.txt:249 — stones per dot pitch REF ${REF.perPitch} vs OURS ${OURS_PUB.perPitch}). CITED, not chosen.`);
  say(`  THE DENSITY-HOLDING GROUT: ${G_SHIP} * ${S_BIG}/${S_SHIP} = ${G_WIDE} cells half-width.`);
  say('');
  say('  AND THE REACHABILITY ARITHMETIC, DONE HERE SO NOTHING IS FITTED TO 0.0841 LATER:');
  {
    const need = REF.seamTop / OURS_PUB.seamTop;
    const scale = S_BIG / S_SHIP;
    say(`     to HOLD density at COB_S ${S_BIG} needs COB_GROUT x ${f(scale, 3)} = ${G_WIDE}`);
    say(`     to also RAISE it ${f(need, 2)}x needs COB_GROUT x ${f(scale * need, 2)} = ${f(G_SHIP * scale * need, 4)} cells HALF-width,`);
    say(`     i.e. a grout ${f(2 * G_SHIP * scale * need, 3)} cells wide against a ${S_BIG}-cell stone — GROUT WIDER THAN STONE.`);
    say('     THE PREREG SAID THAT WOULD BE ABSURD AND THE ARITHMETIC AGREES. NO ARM DOES IT.');
    J.reachability = { need, scale, groutForTarget: G_SHIP * scale * need, stoneCells: S_BIG, absurd: 2 * G_SHIP * scale * need > S_BIG };
  }
  say('');

  /* ══ 1. THE RENDERS ═════════════════════════════════════════════════════ */
  const beforeOf = (a) => {
    const bits = ['G.COIN.draw(false);'];
    if (a.before) bits.push(a.before);
    if (a.S !== undefined) bits.push(`V.RECESS.cobS(${a.S});`);
    if (a.G !== undefined) bits.push(`V.RECESS.cobGrout(${a.G});`);
    if (a.D !== undefined) bits.push(`V.RECESS.cobGroutD(${a.D});`);
    if (a.M !== undefined) bits.push(`V.RECESS.cobMerge(${a.M});`);
    return bits.join(' ');
  };
  async function shoot(a, dots) {
    const page = await browser.newPage();
    let img, seen;
    try {
      const before = beforeOf(a).replace('G.COIN.draw(false);', `G.COIN.draw(${dots});`);
      img = await grabOurs(page, PORT, before);
      seen = await page.evaluate(() => {
        const G = window.SwoobahGame, R = G.VIEW.RECESS;
        return { cobS: R.cobS(), cobGrout: R.cobGrout(), cobGroutD: R.cobGroutD(), cobMerge: R.cobMerge(),
                 ao: R.baseAO(), M: R.M, face: R.face(), gate: R.faceGate(), seamG: R.faceSeamG(),
                 money: G.COIN.draw(), far: R.farTrough() };
      });
      img.before = before;
    } finally { await page.close(); }
    /* THE ASSERTIONS. A ladder built on a seam that did not fire is this
     * project's most expensive recurring defect. */
    const want = { cobS: a.S === undefined ? SRC.COB_S.v : a.S,
                   cobGrout: a.G === undefined ? SRC.COB_GROUT.v : a.G,
                   cobGroutD: a.D === undefined ? SRC.COB_GROUT_D.v : a.D,
                   cobMerge: a.M === undefined ? SRC.COB_MERGE.v : a.M };
    for (const k of Object.keys(want))
      if (Math.abs(seen[k] - want[k]) > 1e-9) throw new Error(`${a.tag}: page reports ${k} ${seen[k]}, asked ${want[k]}`);
    if (seen.money !== dots) throw new Error(`${a.tag}: page reports COIN.draw ${seen.money}, asked ${dots}`);
    if (Math.abs(seen.ao - SRC.COB_AO_A.v) > 1e-9) throw new Error(`${a.tag}: COB_AO_A moved to ${seen.ao} — it is NOT a ladder axis`);
    if (Math.abs(seen.M - SRC.RECESS_M.v) > 1e-9) throw new Error(`${a.tag}: RECESS_M reports ${seen.M}`);
    const faceWanted = a.before && a.before.indexOf('face(false)') >= 0 ? false : SRC.FACE_ON.v;
    if (seen.face !== faceWanted) throw new Error(`${a.tag}: page reports face ${seen.face}, wanted ${faceWanted}`);
    img.seen = seen;
    img.sha = fp256(img);
    return img;
  }

  /* ── the dot-pitch fit, done ONCE. It is not an arm variable: the dot layer
   *    is painted by a pass that reads no COB_* constant, and every arm's
   *    dots-on frame is rendered from the same lattice. RESOLVE's own route
   *    (rvdots fitted on a dots-ON frame), so the perPitch numbers below are on
   *    the same ruler as its published 3.075. ─────────────────────────────── */
  function lineFit(runs) {
    const N = runs.length; let sy = 0, sp = 0, syy = 0, syp = 0;
    for (const r of runs) { sy += r.y; sp += r.pitch; syy += r.y * r.y; syp += r.y * r.pitch; }
    const den = N * syy - sy * sy;
    const b = den ? (N * syp - sy * sp) / den : 0, a = N ? (sp - b * sy) / N : NaN;
    return { a, b, at: (y) => a + b * y };
  }
  function robustPitch(dots, opt) {
    let F = pitchByDepth(dots, opt);
    let runs = F.runs;
    for (let it = 0; it < 4; it++) {
      const keep = runs.filter((r) => r.pitch <= F.at(r.y) * 1.35);
      if (keep.length < 4 || keep.length === runs.length) { runs = keep.length >= 4 ? keep : runs; break; }
      runs = keep;
      F = { runs, ...lineFit(runs) };
    }
    return { runs, all: F.runs, ...lineFit(runs) };
  }

  /* ══ 2. THE PIN — the SHIPPED arm first, because everything is pinned to it ═*/
  say('='.repeat(132));
  say('1. THE SHIPPED ARM, AND THE PINS EVERY OTHER ARM INHERITS FROM IT');
  say('='.repeat(132));
  const A0 = await shoot(ARMS[0], false);
  const A0on = await shoot(ARMS[0], true);
  say(`  A0 dots-off  ${A0.w}x${A0.h}  raw-RGBA sha256 ${A0.sha}`);
  say(`  A0 dots-on   ${A0on.w}x${A0on.h}  raw-RGBA sha256 ${A0on.sha}`);

  const OR0 = oursRoi(A0);
  const S0seam = buildSeam('A0', A0, OR0.roi);
  binsOf(S0seam, A0.P);
  const BB0 = bestBin(S0seam);
  if (!BB0) throw new Error('the SHIPPED arm has no camera-facing face at any depth — the pin cannot be set');
  const PIN = { y0: BB0.r.y0, y1: BB0.r.y1, h: BB0.p.h };
  say(`  SEAM PIN     depth bin y ${Math.round(PIN.y0)}-${Math.round(PIN.y1)}   face height h ${f(PIN.h, 2)} px   (${BB0.nw} camera-facing walks)`);
  say('               every arm below is measured in THIS bin at THIS h. Each arm\'s own re-picked');
  say('               bin is printed beside it so the instrument\'s instability stays visible.');

  const CELL = ourCellPx(A0.P, 'stoneladder');
  say(`  RULER (DERIVED, output/ruler/ruler.mjs ourCellPx): far row ${f(CELL.far, 2)} px/cell .. near row ${f(CELL.near, 2)} px/cell, mid ${f(CELL.mid, 2)}`);
  const RC = refCellPx();
  say(`        reference (DERIVED, refCellPx): y120 ${f(RC.at(120), 2)} .. y630 ${f(RC.at(630), 2)}, mid(y361) ${f(RC.at(361), 2)} px/cell`);
  const MATCH = CELL.mid / RC.at(361);
  say(`        MEASURED MATCHED SCALE for putting the reference beside us: x ${f(MATCH, 4)}. The retired 50 px/tile is NOT used anywhere in this file.`);
  J.ruler = { ours: CELL, refMid: RC.at(361), matchScale: MATCH };

  const OP = robustPitch(dotsOf(A0on, { maxSize: 1200, minSize: 40 }), { rowTol: 10, maxGap: 260 });
  say(`  DOT PITCH (fitted on the SHIPPED dots-on frame, rvdots.mjs, RESOLVE's own route):`);
  say(`        pitch(y) = ${f(OP.a, 3)} + ${f(OP.b, 5)} * y      ${OP.runs.length} runs kept of ${OP.all.length}`);
  say('');

  /* ══ 3. THE MEASUREMENT OF ONE ARM ══════════════════════════════════════ */
  function measure(tag, img) {
    const OR = oursRoi(img);
    const S = buildSeam(tag, img, OR.roi);
    binsOf(S, img.P);
    const own = bestBin(S);
    /* THE PINNED READ */
    const ws = S.by[CLASS.SOUTH].filter((v) => v.y >= PIN.y0 && v.y < PIN.y1);
    const dk = faceVsTopCore(img, S.P, ws, () => PIN.h);
    /* the arm's OWN re-picked read, for the instability column */
    let ownDk = null;
    if (own) {
      const ws2 = S.by[CLASS.SOUTH].filter((v) => v.y >= own.r.y0 && v.y < own.r.y1);
      ownDk = faceVsTopCore(img, S.P, ws2, () => own.p.h);
    }
    /* THE COLOUR CLASSES, PINNED THRESHOLDS */
    const CH = channels(img);
    const base = OR.roi;
    const A = classifyImg(CH, img.w, img.h, base, T_L, T_S);
    const F = finish(CH, img.w, img.h, base, A, T_Lcrack);
    const T = tops(CH, img.w, img.h, F, T_Ltop);
    let nStone = 0, nFace = 0, nTop = 0;
    for (let i = 0; i < img.w * img.h; i++) { nStone += F.stone[i]; nFace += T.face[i]; nTop += T.top[i]; }
    const Lp = pctl(CH.L, F.stone, [0.05, 0.25, 0.5]);
    /* STONES PER DOT PITCH — rvsubj -> rvchan -> rvcount, IMPORTED */
    const SUB = oursSubject(img);
    const chans = [];
    for (const o of ['H', 'V']) chans.push(...measureSubject(SUB, o, 4, tag).channels);
    for (const c of chans) {
      const yImg = c.orient === 'V' ? (c.rect.x0 + c.rect.x1) / 2 : (c.rect.y0 + c.rect.y1) / 2;
      c.pitch = OP.at(yImg);
      c.bandInPitches = c.srcMedW / c.pitch;
      c.perPitch = c.W.med / c.bandInPitches;
    }
    const allT = chans.flatMap((c) => c.M.rows.map((r) => r.nW));
    return {
      seam: { pinned: { face: dk.seamFace, top: dk.seamTop, ratio: dk.seamRatio, n: dk.n, totF: dk.totF, totT: dk.totT },
              own: own ? { y0: own.r.y0, y1: own.r.y1, h: own.p.h, face: ownDk.seamFace, top: ownDk.seamTop, ratio: ownDk.seamRatio, n: ownDk.n } : null,
              nWalksPinned: ws.length },
      colour: { stonePx: nStone, facePx: nFace, topPx: nTop, darkMortar: nFace / (nStone || 1),
                LstarP05: Lp[0.05], LstarP25: Lp[0.25], LstarP50: Lp[0.5] },
      scale: { nChannels: chans.length, nTransects: allT.length,
               across: median(allT), bandPitches: median(chans.map((c) => c.bandInPitches)),
               perPitch: median(chans.map((c) => c.perPitch)),
               authoredCeiling: 1 / (img.seen.cobS),
               channels: chans.map((c) => ({ tag: c.tag, srcBandPx: c.srcMedW, n: c.nTransect,
                                             med: c.W.med, bandInPitches: c.bandInPitches, perPitch: c.perPitch })) },
    };
  }

  /* ── the CROP WINDOWS, CHOSEN BY MEASUREMENT and not by taste. The face is
   *    the thing Tim must be able to see standing, so the windows are the ones
   *    that contain the most CAMERA-FACING FACE — one in the top third (FAR
   *    row) and one in the bottom third (NEAR row). The face footprint is the
   *    difference between two renders that differ in ONE switch, so nothing
   *    else can be in it. sheets2.mjs:362-410's method, same integral images. */
  const CW = 400, CHt = 260;
  const CFACE = await shoot(CTRLS[0], false);       /* face OFF, the same frame the colour pin needs */
  {
    const N = A0.w * A0.h;
    const foot = new Uint8Array(N);
    let nF = 0;
    for (let i = 0; i < N; i++) {
      const o = i * 4;
      const d = Math.abs(A0.d[o] - CFACE.d[o]) + Math.abs(A0.d[o + 1] - CFACE.d[o + 1]) + Math.abs(A0.d[o + 2] - CFACE.d[o + 2]);
      if (d > 12) { foot[i] = 1; nF++; }
    }
    const I = new Int32Array((A0.w + 1) * (A0.h + 1));
    for (let y = 0; y < A0.h; y++) {
      let rs = 0;
      for (let x = 0; x < A0.w; x++) { rs += foot[y * A0.w + x]; I[(y + 1) * (A0.w + 1) + x + 1] = I[y * (A0.w + 1) + x + 1] + rs; }
    }
    const box = (x, y, w, h) => I[(y + h) * (A0.w + 1) + x + w] - I[y * (A0.w + 1) + x + w] - I[(y + h) * (A0.w + 1) + x] + I[y * (A0.w + 1) + x];
    const pick = (yLo, yHi) => {
      let best = null;
      for (let y = yLo; y + CHt <= yHi; y += 10) for (let x = 0; x + CW <= A0.w; x += 10) {
        const s = box(x, y, CW, CHt);
        if (!best || s > best.s) best = { x, y, s };
      }
      return best;
    };
    KEEP.FAR = pick(Math.round(A0.h * 0.04), Math.round(A0.h * 0.34));
    KEEP.NEAR = pick(Math.round(A0.h * 0.62), Math.round(A0.h * 0.96));
    say(`  CROPS CHOSEN BY MEASUREMENT (camera-facing face footprint, ${nF} px over the whole frame):`);
    say(`     FAR  x ${KEEP.FAR.x} y ${KEEP.FAR.y} ${CW}x${CHt}  — ${KEEP.FAR.s} face px inside the window`);
    say(`     NEAR x ${KEEP.NEAR.x} y ${KEEP.NEAR.y} ${CW}x${CHt}  — ${KEEP.NEAR.s} face px inside the window`);
    J.crops = { FAR: KEEP.FAR, NEAR: KEEP.NEAR, w: CW, h: CHt, faceFootprintPx: nF };
    say('');
  }

  /* ══ 4. THE LADDER ═════════════════════════════════════════════════════ */
  say('='.repeat(132));
  say('2. THE ARMS');
  say('='.repeat(132));
  const ROWS = [];
  const PANE = {};
  const seenSha = new Map();

  async function runArm(a, img, imgOn) {
    if (!img) img = await shoot(a, false);
    if (imgOn === undefined) imgOn = await shoot(a, true);
    const M = measure(a.tag, img);
    /* the frames Tim sees. The 377 portrait is fit(img, w/3, h/3): the frame is
     * rendered at DPR 3, so a third of it IS the CSS size the board is judged at. */
    const small = fit(img, Math.round(img.w / 3), Math.round(img.h / 3));
    const near = crop(img, KEEP.NEAR.x, KEEP.NEAR.y, CW, CHt);
    const far = crop(img, KEEP.FAR.x, KEEP.FAR.y, CW, CHt);
    const smallOn = fit(imgOn, Math.round(imgOn.w / 3), Math.round(imgOn.h / 3));
    PANE[a.tag] = { small, near, far, smallOn,
                    nearOn: crop(imgOn, KEEP.NEAR.x, KEEP.NEAR.y, CW, CHt) };
    await savePng(pen, join(HERE, `FRAME-${a.tag}-DOTSOFF.png`), img);
    await savePng(pen, join(HERE, `FRAME-${a.tag}-DOTSON.png`), imgOn);
    writePng(join(HERE, `CROP-NEAR-1X-${a.tag}.png`), near);
    writePng(join(HERE, `CROP-NEAR-2X-${a.tag}.png`), nnUp(near, 2));
    writePng(join(HERE, `CROP-FAR-1X-${a.tag}.png`), far);
    writePng(join(HERE, `CROP-FAR-2X-${a.tag}.png`), nnUp(far, 2));
    writePng(join(HERE, `P377-${a.tag}.png`), small);
    const row = { ...a, sha: img.sha, shaOn: imgOn.sha, before: img.before, seen: img.seen, ...M,
                  sha377: fp256(small), shaNear: fp256(near), shaFar: fp256(far) };
    ROWS.push(row);
    J.arms[a.tag] = row;
    if (seenSha.has(img.sha)) say(`  ⚠⚠ ${a.tag} RENDERS THE SAME BYTES AS ${seenSha.get(img.sha)} — A HOOK DID NOT FIRE`);
    seenSha.set(img.sha, a.tag);
    img.d = null; imgOn.d = null;
    return row;
  }

  const pen = await browser.newPage();
  await runArm(ARMS[0], A0, A0on);
  for (const a of ARMS.slice(1)) await runArm(a);

  /* ── the controls, IN THIS RUN ─────────────────────────────────────────── */
  say('');
  say('='.repeat(132));
  say('3. THE CONTROLS — RUN IN THIS RUN, NEVER CARRIED OVER');
  say('='.repeat(132));
  const CROWS = [];
  /* C-COLOURSUBJ is already rendered (CFACE) — it is the crop-picking frame too */
  {
    const M = measure('C-COLOURSUBJ', CFACE);
    CROWS.push({ ...CTRLS[0], sha: CFACE.sha, seen: CFACE.seen, ...M });
    J.arms['C-COLOURSUBJ'] = CROWS[0];
    CFACE.d = null;
  }
  for (const c of CTRLS.slice(1)) {
    const img = await shoot(c, false);
    const M = measure(c.tag, img);
    CROWS.push({ ...c, sha: img.sha, seen: img.seen, before: img.before, ...M });
    J.arms[c.tag] = CROWS[CROWS.length - 1];
    writePng(join(HERE, `CROP-NEAR-2X-${c.tag}.png`), nnUp(crop(img, KEEP.NEAR.x, KEEP.NEAR.y, CW, CHt), 2));
    img.d = null;
  }

  /* ══ 5. THE TABLE ══════════════════════════════════════════════════════ */
  const ALL = [...ROWS, ...CROWS];
  say('');
  say('='.repeat(132));
  say('4. THE PER-ARM TABLE — CONSTANTS IN, STATISTICS OUT. EVERY NUMBER MEASURED THIS RUN.');
  say('='.repeat(132));
  say('  arm            kind       COB_S   GROUT  GROUT_D  MERGE |  seam top  seam face  ratio  |  darkMortar  L* p05  |  stones/pitch  band(pitch)');
  const line = (r) => `  ${r.tag.padEnd(14)} ${String(r.kind || 'CONTROL').padEnd(10)} `
    + `${f(r.seen.cobS, 4).padStart(6)}  ${f(r.seen.cobGrout, 4).padStart(6)}  ${f(r.seen.cobGroutD, 3).padStart(6)}  ${f(r.seen.cobMerge, 2).padStart(5)} | `
    + `${f(r.seam.pinned.top, 4).padStart(8)}  ${f(r.seam.pinned.face, 4).padStart(9)}  ${f(r.seam.pinned.ratio, 3).padStart(5)}  | `
    + `${(100 * r.colour.darkMortar).toFixed(1).padStart(9)}%  ${f(r.colour.LstarP05, 3).padStart(6)}  | `
    + `${f(r.scale.perPitch, 3).padStart(12)}  ${f(r.scale.bandPitches, 2).padStart(11)}`;
  for (const r of ALL) say(line(r));
  say('');
  say(`  REFERENCE, CITED:                                              | ${f(REF.seamTop, 4).padStart(8)}  ${f(REF.seamFace, 4).padStart(9)}  ${f(REF.seamRatio, 3).padStart(5)}  | `
    + `${(100 * REF.darkMortar).toFixed(1).padStart(9)}%  ${f(REF.LstarP05stone, 3).padStart(6)}  | ${f(REF.perPitch, 3).padStart(12)}  ${f(REF.bandPitches, 2).padStart(11)}`);
  say('    seam    FACEMAT.txt:89        darkMortar/L*  COLOUR.txt:487 + its STONE (ALL) REF row        stones/pitch  RESOLVE.txt:227-228');
  say('');
  say('  THE INSTRUMENT\'S OWN INSTABILITY, PRINTED BESIDE EVERY NUMBER AS THE PREREG REQUIRES:');
  say('  arm            PINNED bin/h (all arms)      the arm\'s OWN re-picked bin/h     top PINNED   top OWN    drift');
  for (const r of ALL) {
    const o = r.seam.own;
    say(`  ${r.tag.padEnd(14)} y ${Math.round(PIN.y0)}-${Math.round(PIN.y1)} h ${f(PIN.h, 2)}      `
      + (o ? `y ${String(Math.round(o.y0)).padStart(4)}-${String(Math.round(o.y1)).padStart(4)} h ${f(o.h, 2)}` : 'NO FACE DETECTED AT ANY DEPTH').padEnd(32)
      + (o ? `  ${f(r.seam.pinned.top, 4)}      ${f(o.top, 4)}   ${f(o.top - r.seam.pinned.top, 4)}` : ''));
  }
  say('  ⚠ CONCLUSIONS AT THE +-0.05 LEVEL ARE UNSAFE ON THIS INSTRUMENT. The drift column is the');
  say('    size of the artefact the pin removes; read every seam number against it.');
  say('');

  /* ══ 6. THE CONTROLS' VERDICT ══════════════════════════════════════════ */
  say('='.repeat(132));
  say('5. DID THE CONTROLS GO RED?');
  say('='.repeat(132));
  const byTag = Object.fromEntries(ALL.map((r) => [r.tag, r]));
  {
    const c = byTag['C-COLOURSUBJ'];
    const okF = c.colour.facePx, okS = c.colour.stonePx;
    const dm = okF / okS;
    say(`  C-COLOURSUBJ — the PINNED-THRESHOLD control. COLOUR.txt:487-488 published ${COL_FACE_PX} / ${COL_STONE_PX} = 36.2%.`);
    say(`     this run, same subject (face OFF, dots off, RECESS_M ${SRC.RECESS_M.v}): ${okF} / ${okS} = ${(100 * dm).toFixed(1)}%`);
    say(`     STONE (ALL) px agreement ${f(100 * (okS / COL_STONE_PX - 1), 2)}%   STONE FACE px agreement ${f(100 * (okF / COL_FACE_PX - 1), 2)}%`);
    const rep = Math.abs(dm - 0.362) < 0.01;
    say(`     ${rep ? 'PASS — the pinned thresholds stand where COLOUR.txt stands.' : '*** THE PIN DOES NOT REPRODUCE COLOUR.txt. Every dark-mortar number below is on a different stick. ***'}`);
    J.controls = { colourSubjectReproduces: rep, published: [COL_FACE_PX, COL_STONE_PX], measured: [okF, okS] };
  }
  {
    const c = byTag['C-NOGROUT'], a0 = byTag['A0-SHIPPED'];
    const red = c.seam.pinned.top < a0.seam.pinned.top * 0.5;
    say(`  C-NOGROUT — COB_GROUT_D 0, nothing else moved. seam top ${f(c.seam.pinned.top, 4)} against the shipped ${f(a0.seam.pinned.top, 4)}`);
    say(`     ${red ? 'RED — the statistic is reading OUR grout and not something else.' : '*** DID NOT GO RED — the seam statistic is NOT reading the grout term. Every density number in this file is then about something else. ***'}`);
    J.controls.noGroutRed = red;
  }
  {
    const c = byTag['C-ABSURD'], a0 = byTag['A0-SHIPPED'];
    const moved = Math.abs(c.scale.perPitch - a0.scale.perPitch) > 0.5;
    say(`  C-ABSURD — COB_S 1.20. stones per pitch ${f(c.scale.perPitch, 3)} against the shipped ${f(a0.scale.perPitch, 3)}; seam top ${f(c.seam.pinned.top, 4)}`);
    say(`     ${moved ? 'RED — the size hook moves the board hard.' : '*** DID NOT MOVE — the cobS hook is inert and no arm above means anything. ***'}`);
    J.controls.absurdMoved = moved;
  }
  {
    const shas = new Map();
    for (const r of ALL) shas.set(r.sha, (shas.get(r.sha) || []).concat(r.tag));
    let dup = 0;
    for (const [h, t] of shas) if (t.length > 1) { say(`  ⚠ SAME BYTES: ${t.join(' , ')}  (${h.slice(0, 16)})`); dup++; }
    say(`  DISTINCT-BYTES CONTROL: ${dup === 0 ? `PASS — all ${ALL.length} arms render different bytes, so every hook moved the board.` : `*** ${dup} collision(s) — a hook that did not move the board. ***`}`);
    J.controls.distinctBytes = dup === 0;
  }
  say('');

  /* ══ 7. THE TWO REPORT QUESTIONS, ANSWERED WITH THE NUMBERS JUST TAKEN ══ */
  say('='.repeat(132));
  say('6. IS THE GAP CONTRAST OR WIDTH? THE 2x2, READ AS A 2x2.');
  say('='.repeat(132));
  {
    const g = (t) => byTag[t].seam.pinned.top;
    const a1 = g('A1-SIZE'), a2 = g('A2-CONTRAST'), a3 = g('A3-WIDTH'), a4 = g('A4-BOTH'), a0 = g('A0-SHIPPED');
    say(`                     GROUT_D ${D_SHIP} (shipped)   GROUT_D ${D_DEEP} (deep)`);
    say(`   GROUT ${G_SHIP} (shipped)      A1 ${f(a1, 4)}            A2 ${f(a2, 4)}`);
    say(`   GROUT ${G_WIDE} (x${f(S_BIG / S_SHIP, 3)})       A3 ${f(a3, 4)}            A4 ${f(a4, 4)}`);
    say('');
    const mainD = ((a2 - a1) + (a4 - a3)) / 2;
    const mainG = ((a3 - a1) + (a4 - a2)) / 2;
    const inter = ((a4 - a3) - (a2 - a1)) / 2;
    say(`   MAIN EFFECT OF CONTRAST (GROUT_D ${D_SHIP} -> ${D_DEEP})   ${f(mainD, 4)}  on a seam density whose shipped value is ${f(a0, 4)}`);
    say(`   MAIN EFFECT OF WIDTH    (GROUT ${G_SHIP} -> ${G_WIDE})   ${f(mainG, 4)}`);
    say(`   INTERACTION                                    ${f(inter, 4)}`);
    say(`   |contrast| / |width| = ${f(Math.abs(mainD) / (Math.abs(mainG) || 1e-9), 2)}`);
    const verdict = Math.abs(mainD) > Math.abs(mainG) ? 'CONTRAST' : 'WIDTH';
    say(`   => THE BIGGER LEVER ON THIS INSTRUMENT IS ${verdict}.`);
    say('   ⚠ READ IT AGAINST THE DRIFT COLUMN IN SECTION 4. An effect smaller than the pin\'s own');
    say('     drift is not an effect.');
    J.factorial = { a0, a1, a2, a3, a4, mainContrast: mainD, mainWidth: mainG, interaction: inter, bigger: verdict };
  }
  say('');
  say('='.repeat(132));
  say('7. WAS 0.0841 REACHED? IF NOT, WHAT IS THE FRONTIER?');
  say('='.repeat(132));
  {
    const best = ROWS.slice(1).reduce((b, r) => (r.seam.pinned.top > b.seam.pinned.top ? r : b), ROWS[1]);
    say(`   REFERENCE TARGET (CITED, FACEMAT.txt:89)   ${f(REF.seamTop, 4)}`);
    say(`   SHIPPED                                    ${f(ROWS[0].seam.pinned.top, 4)}`);
    say(`   HIGHEST ARM IN THIS LADDER  ${best.tag.padEnd(14)}   ${f(best.seam.pinned.top, 4)}   = ${f(100 * best.seam.pinned.top / REF.seamTop, 1)}% of the target`);
    say(`   ${best.seam.pinned.top >= REF.seamTop ? 'THE TARGET WAS REACHED.' : 'THE TARGET WAS NOT REACHED. The value above is THE REACHABLE FRONTIER OF THIS LADDER,'}`);
    if (best.seam.pinned.top < REF.seamTop) {
      say('   and what makes it the frontier is section 0: the only remaining move is more grout WIDTH,');
      say(`   and the width that would close the gap is ${f(J.reachability.groutForTarget, 4)} cells half-width against a ${S_BIG}-cell`);
      say('   stone — a board whose mortar is wider than its stones. THE PREREG FORBADE FITTING TO THE');
      say('   NUMBER BY MAKING THE BOARD ABSURD AND THIS FILE DOES NOT DO IT.');
    }
    J.frontier = { target: REF.seamTop, shipped: ROWS[0].seam.pinned.top, best: best.tag, bestValue: best.seam.pinned.top, reached: best.seam.pinned.top >= REF.seamTop };
  }
  say('');
  say('='.repeat(132));
  say('8. DID THE SIZE-ONLY CONTROL BEHAVE AS THE PREREG\'S ARITHMETIC PREDICTS?');
  say('='.repeat(132));
  {
    const a0 = byTag['A0-SHIPPED'], a1 = byTag['A1-SIZE'];
    const pred = a0.seam.pinned.top * S_SHIP / S_BIG;
    say(`   PREREG MODEL: density ~ COB_GROUT / COB_S, grout unmoved, so A1 should read`);
    say(`      ${f(a0.seam.pinned.top, 4)} * ${S_SHIP} / ${S_BIG} = ${f(pred, 4)}`);
    say(`   A1 MEASURED  ${f(a1.seam.pinned.top, 4)}   ${a1.seam.pinned.top < a0.seam.pinned.top ? 'FELL, as predicted' : '*** ROSE — THE PREREG MODEL IS WRONG AND THAT IS THIS ROUND\'S FINDING ***'}`);
    say(`   ratio measured/predicted ${f(a1.seam.pinned.top / pred, 3)}`);
    J.sizeOnly = { predicted: pred, measured: a1.seam.pinned.top, fell: a1.seam.pinned.top < a0.seam.pinned.top };
  }
  say('');

  /* ══ 8. THE SHEETS ═════════════════════════════════════════════════════ */
  say('='.repeat(132));
  say('9. THE SHEETS');
  say('='.repeat(132));
  const cap = (r) => `${r.tag} -- S ${f(r.seen.cobS, 3)} G ${f(r.seen.cobGrout, 4)} D ${f(r.seen.cobGroutD, 2)}`;

  /* the reference panel at the MEASURED matched scale */
  const refPage = await browser.newPage();
  let refImg = null;
  try { refImg = await grabRef(refPage); } finally { await refPage.close(); }
  /* the reference crop: mid-depth, where refCellPx is evaluated, wall+pool+face */
  const RX = 420, RY = 372, RW = 200, RH = 140;
  const refCrop = crop(refImg, RX, RY, RW, RH);
  const refMatched = resample(refCrop, MATCH);
  writePng(join(HERE, 'REF-CROP-MATCHED.png'), refMatched);
  say(`  REFERENCE PANEL: crop x ${RX} y ${RY} ${RW}x${RH} of map new.jpg, resampled x${f(MATCH, 4)} to ${refMatched.w}x${refMatched.h}.`);
  say(`     THE SCALE IS MEASURED: our mid cell ${f(CELL.mid, 2)} px / the reference's mid cell ${f(RC.at(361), 2)} px (ruler.mjs). The retired 50 is not used.`);
  refImg.d = null;

  const SHEETS = [];
  {
    const sh = sheetOf('THE STONE LADDER -- WHOLE BOARD AT 377 CSS PX -- DOTS OFF -- PRIMARY', [
      { cap: 'ROW 1 -- THE FIVE ARMS SIDE BY SIDE. LEFT IS THE BOARD ON DISK.',
        panels: ROWS.map((r) => ({ cap: cap(r), img: PANE[r.tag].small })) },
    ], { k: 3, sub: [
      'DOTS OFF IS THE PRIMARY FRAME -- TIMS STANDING RULE. THE DOTS-ON COMPANIONS ARE SHEET 4.',
      '377 PORTRAIT IS THE JUDGED SIZE: THE FRAME IS RENDERED AT DPR 3, SO A THIRD OF IT IS THE CSS SIZE.',
      'FULL 3D STACK ON EVERY PANEL: FACE ON GATED -- FACE MATERIAL V2 AT FACE-SEAM-G 3.0 -- RECESS-M 0.420',
      '-- COB-AO-A 1.4994 -- TROUGH-FACING TRUE -- BASE SHADOWS -- LIP -- SIGN FIX. NO FLAT FRAME IS HERE.',
      '',
      `A0 IS THE ANCHOR AND NOT A CANDIDATE. A1 IS THE SIZE-ONLY CONTROL. A2 A3 A4 ARE THE CANDIDATES.`,
      `COB-S ${S_BIG} IS MEASURED NOT CHOSEN: IT IS WHERE OUR STONES-PER-DOT-PITCH LANDS ON THE`,
      `REFERENCES 1.448 (OUTPUT/STONESCALE/RESOLVE/RESOLVE.TXT LINE 249).`,
      '',
      'NOTHING IS SHIPPED. EVERY ARM IS A RUNTIME HOOK. NO ART CONSTANT ON DISK MOVED.',
      'NO ARM IS RECOMMENDED.',
    ] });
    await savePng(pen, join(HERE, 'SHEET-1-LADDER-377.png'), sh);
    SHEETS.push(['SHEET-1-LADDER-377.png', sh.w, sh.h]); sh.d = null;
  }
  {
    const sh = sheetOf('THE STONE LADDER -- NEAR ROW -- TRUE SIZE AND 2X -- DOTS OFF', [
      { cap: `ROW 1 -- NEAR CROP AT TRUE SIZE -- X ${KEEP.NEAR.x} Y ${KEEP.NEAR.y} ${CW}X${CHt} -- CHOSEN BY MEASUREMENT`,
        panels: ROWS.map((r) => ({ cap: cap(r), img: PANE[r.tag].near })) },
      { cap: 'ROW 2 -- THE SAME NEAR CROP AT 2X -- NEAREST NEIGHBOUR -- NO RESAMPLING INVENTS A SEAM',
        panels: ROWS.map((r) => ({ cap: r.tag, img: nnUp(PANE[r.tag].near, 2) })) },
    ], { k: 3, sub: [
      'THE WINDOW IS THE ONE CONTAINING THE MOST CAMERA-FACING FACE IN THE BOTTOM THIRD OF THE FRAME.',
      'THE FACE FOOTPRINT IS THE DIFFERENCE OF TWO RENDERS THAT DIFFER IN ONE SWITCH -- NOTHING ELSE IS IN IT.',
      'SO THE CROP CANNOT MISS THE CLAIM: IF A WALL STANDS ANYWHERE IN THE NEAR ROW IT STANDS HERE.',
    ] });
    await savePng(pen, join(HERE, 'SHEET-2-NEAR.png'), sh);
    SHEETS.push(['SHEET-2-NEAR.png', sh.w, sh.h]); sh.d = null;
  }
  {
    const sh = sheetOf('THE STONE LADDER -- FAR ROW -- TRUE SIZE AND 2X -- DOTS OFF', [
      { cap: `ROW 1 -- FAR CROP AT TRUE SIZE -- X ${KEEP.FAR.x} Y ${KEEP.FAR.y} ${CW}X${CHt} -- CHOSEN BY MEASUREMENT`,
        panels: ROWS.map((r) => ({ cap: cap(r), img: PANE[r.tag].far })) },
      { cap: 'ROW 2 -- THE SAME FAR CROP AT 2X',
        panels: ROWS.map((r) => ({ cap: r.tag, img: nnUp(PANE[r.tag].far, 2) })) },
    ], { k: 3, sub: [
      'THE FAR ROWS ARE WHERE A DEPTH CUE DIES FIRST -- OUR CELL IS 42.31 PX THERE AGAINST 72.04 NEAR.',
      'A STONE SIZE THAT READS NEAR AND MUSHES FAR IS THE FAILURE THIS ROW EXISTS TO SHOW.',
    ] });
    await savePng(pen, join(HERE, 'SHEET-3-FAR.png'), sh);
    SHEETS.push(['SHEET-3-FAR.png', sh.w, sh.h]); sh.d = null;
  }
  {
    const sh = sheetOf('THE STONE LADDER -- COMPANION ONLY -- WITH DOTS -- NEVER THE FRAME THE PICK IS MADE ON', [
      { cap: 'ROW 1 -- WHOLE BOARD AT 377 CSS PX -- DOTS ON',
        panels: ROWS.map((r) => ({ cap: r.tag, img: PANE[r.tag].smallOn })) },
      { cap: 'ROW 2 -- NEAR CROP AT TRUE SIZE -- DOTS ON',
        panels: ROWS.map((r) => ({ cap: r.tag, img: PANE[r.tag].nearOn })) },
    ], { k: 3, sub: [
      'SECONDARY. TIMS STANDING RULE FROM SESSION 15: EVERY ART JUDGMENT IS MADE DOTS-OFF.',
      'THIS SHEET EXISTS SO THE MONEY LAYER IS NOT A SURPRISE LATER -- NOT SO A PICK IS MADE ON IT.',
    ] });
    await savePng(pen, join(HERE, 'SHEET-4-DOTSON.png'), sh);
    SHEETS.push(['SHEET-4-DOTSON.png', sh.w, sh.h]); sh.d = null;
  }
  {
    const sh = sheetOf('THE REFERENCE BESIDE THE LADDER -- AT A MEASURED MATCHED SCALE', [
      { cap: 'ROW 1 -- THE REFERENCE, RESAMPLED SO ITS CELL IS OUR CELL',
        panels: [{ cap: `MAP NEW.JPG X${RX} Y${RY} ${RW}X${RH} -- X${f(MATCH, 3)}`, img: refMatched }] },
      { cap: 'ROW 2 -- OUR FIVE ARMS AT THE SAME NEAR CROP, TRUE SIZE, DOTS OFF',
        panels: ROWS.map((r) => ({ cap: cap(r), img: PANE[r.tag].near })) },
    ], { k: 3, sub: [
      `THE SCALE IS MEASURED AND NOT ASSERTED: OUR MID CELL ${f(CELL.mid, 2)} DEVICE PX DIVIDED BY THE`,
      `REFERENCES MID CELL ${f(RC.at(361), 2)} PX = X${f(MATCH, 4)}. BOTH FROM OUTPUT/RULER/RULER.MJS.`,
      'THE RETIRED 50 PX PER TILE IS USED NOWHERE IN THIS ROUND -- IT WAS 2.04X TOO LARGE AT MID BOARD.',
      '',
      'WHAT TO LOOK AT: THE REFERENCE PANEL HAS LARGE FLAT SLAB TOPS, A VISIBLE BRIGHT SIDE FACE AND A',
      'FOOT SHADOW -- A DRAWN 3D BOX. THAT IS THE THING TIM NAMED. THE QUESTION THE LADDER ASKS IS',
      'WHICH OF OUR FIVE READS CLOSEST TO IT, AND THAT IS TIMS TO ANSWER FROM THE PICTURES.',
    ] });
    await savePng(pen, join(HERE, 'SHEET-5-REFERENCE.png'), sh);
    SHEETS.push(['SHEET-5-REFERENCE.png', sh.w, sh.h]); sh.d = null;
  }
  for (const [n, w, h] of SHEETS) say(`  wrote ${n}  ${w}x${h}`);
  J.sheets = SHEETS;

  /* the frame-to-frame diffs, so "the arms look different" is a number too */
  say('');
  say('  DO THE ARMS ACTUALLY LOOK DIFFERENT? diff of adjacent NEAR crops, dots off:');
  for (let i = 1; i < ROWS.length; i++) {
    const d = diffOf(PANE[ROWS[i - 1].tag].near, PANE[ROWS[i].tag].near);
    const e = diffOf(PANE[ROWS[0].tag].near, PANE[ROWS[i].tag].near);
    say(`     ${ROWS[i - 1].tag} -> ${ROWS[i].tag}: ${f(d.pct2, 1)}% of the crop moves >=2, ${f(d.pct8, 1)}% >=8, mean ${f(d.mean, 2)}`
      + `   |  vs A0: ${f(e.pct2, 1)}% >=2, ${f(e.pct8, 1)}% >=8, mean ${f(e.mean, 2)}`);
  }
  await pen.close();
} finally {
  writeFileSync(join(HERE, 'LADDER.txt'), L.join('\n') + '\n');
  writeFileSync(join(HERE, 'LADDER.json'), JSON.stringify(J, null, 1));
  console.log('\nwrote output/stoneladder/LADDER.txt + LADDER.json');
  try { server.close(); } catch (e) { console.log('server close:', e.message); }
  try { if (browser) await browser.close(); } catch (e) { console.log('browser close (ignored):', e.message); }
}
