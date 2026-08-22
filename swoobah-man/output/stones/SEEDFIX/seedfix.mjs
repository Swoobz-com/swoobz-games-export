/* seedfix.mjs — FIX THE INSTRUMENT, PROVE THE FIX IS A NO-OP, RE-MEASURE B7.
 *
 *   node --max-old-space-size=8192 output/stones/SEEDFIX/seedfix.mjs
 *
 * THE DEFECT IS NOT RE-DERIVED HERE. output/stones/FIXPOP/FIXPOP.txt established
 * it: a lit seam is above its own local mean, so it seeds; the seed count falls
 * 4820 -> 2785 on a stone mask that moved 0.15%; adjacent stones flood into one
 * label through the seam and the merged bodies are deleted by the compactness
 * cut and the 12000-px ceiling. This file repairs the SEEDING, not the cuts.
 *
 * WHAT CHANGED IN THE INSTRUMENT. output/tilemock2/metric.mjs `cobbles` takes
 * two new OPTIONAL arguments, `seedM` and `floodM`. Defaulted, they collapse to
 * the expressions the function already had. Passed, the partition is derived
 * from the PRE-GLOW luminance field — which the renderer knows exactly, via
 * `V.RECESS.crackA(0)` — and the statistics are then read off the LIT image over
 * that partition. There is no "what is a lit seam" classifier, and therefore
 * nothing to tune it on.
 *
 * THE CONTROL THAT MAKES IT TRUSTWORTHY IS RUN FIRST AND REPORTED FIRST: the
 * pre-edit metric.mjs is kept verbatim at metric-8777e45.mjs and the two files
 * are run side by side on THREE subjects — the crack-OFF board, the crack-ON
 * board and the reference photograph — comparing `nSeed`, the FULL `lab` array,
 * the FULL `keep` array and every downstream statistic to full double precision.
 * If the default path moves anything anywhere, the edit is changing what the
 * instrument measures rather than repairing it, and this file stops.
 *
 * NOTHING SHIPPED IS TOUCHED. js/game.js and the four engine files are read-only
 * here and their `git hash-object` is printed against 8777e45. No gate is
 * imported, opened or run. No art constant is written. Nothing is committed.
 */
import { serveRepo, launch, warmup, grabOurs, grabRef, savePng, fp256, blackCount }
  from '../../pitch/grab.mjs';
import { masks, cobbles, SEG } from '../../tilemock2/metric.mjs';
import { cobbles as cobblesOld, SEG as SEG_OLD } from './metric-8777e45.mjs';
import { median, quant, meanOf, crop, nnUp } from '../../tilemock2/lib2.mjs';
import { regionsOf, amplitude, planeRamp, splitRatio, downUp } from '../seg.mjs';
import { matchSets, shifted, IOU } from '../match.mjs';
import { shoot, roiOf, PXT, BAND } from '../shot.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
mkdirSync(HERE, { recursive: true });
const PORT = 5951;

const MIN_RAW = 40;
const MAX_RAW = 12000;
import { refCellPx } from '../../ruler/ruler.mjs';
/* ── ✗ STRUCK 2026-08-22 — THE RULER WAS WRONG, AND THIS IS THE ONE THAT BIT ──
 *      const REF_ANCHOR = 50;
 *
 * REF_ANCHOR is the REFERENCE PHOTOGRAPH'S px per tile at mid-board, and every
 * reference size quoted in TILES or CELLS below divides by it. 50 was ASSERTED,
 * never derived — output/stones/stones.mjs:669-675 says so in its own words.
 *
 * MEASURED, it is 24.485 px at mid-board (y 361), running 21.17 at y=120 to
 * 28.19 at y=630 — output/stonescale/ssfit.mjs, pxPerCell(y) = quadW(y)/N with
 * N = 37.5327 cells measured over 11 of the reference's own dot runs
 * (output/stonescale/RULER-FIT.json). So the anchor was 2.042x TOO LARGE, which
 * makes every reference LENGTH in tiles 2.042x too SMALL and every reference
 * AREA in tiles^2 4.170x too small. That is the inverted stone-size verdict of
 * output/stonescale/CONTRADICTION.txt, at its source.
 *
 * The SHAPE of refTileAt was already right (it carries the anchor across depth
 * on the quad-width profile); only the anchor was wrong, and quadW(y)/N is
 * exactly what that shape collapses to once the anchor is measured.
 *
 * ⚠ NUMBERS IN output/stones/SEEDFIX/seedfix.mjs MOVE. That is the point — see output/ruler/SWEEP.txt.
 * RULER SWEEP, 2026-08-22. */
const REF_ANCHOR_RETIRED = 50;                 // ✗ what was typed here, for the sensitivity rows
const REF_CELL = refCellPx();                  // MEASURED, per depth
const L_PREREG = [0.257, -0.967];
const QUAD = { yTop: 92, xTopL: 252, xTopR: 1032, yBot: 630, xBotL: 112, xBotR: 1170, inset: 16 };
const SHIFTS = [1, 2, 4, 8];

/* ── THE ORCHESTRATOR'S ACCEPTANCE CRITERIA, DECLARED BEFORE ANY NUMBER ──── */
const ACC = {
  CENSUS_MIN_FRAC: 0.90,      // crack-ON band n >= 90% of crack-OFF band n
  SELFMATCH_EXACT: true,      // 1135/1135, 0 unmatched either side, min IoU 1.000000
  LIFT_SPREAD_MAX: 1.5,       // decile loss-rate spread must fall to <= 1.5x
  GATE_REJECT_ESCALATE: 0.10, // > 1 page in 10 => the workaround masks something growing
};
/* B7's target does not move: the reference is a fixed photograph. Only the
 * tolerance's BASELINE is re-measured, on the pinned + repaired instrument. */
const B7_TARGET = 0.945;
const B7_TOL_FRAC = 0.20;
const B7_BAND_OLD = [0.9304, 0.9596];

const out = [];
const say = (s = '') => { out.push(s); console.log(s); };
const f = (v, n = 4) => (Number.isFinite(v) ? v.toFixed(n) : '   -   ');
const F = (v, n = 16) => (Number.isFinite(v) ? v.toPrecision(n) : '   -   ');
const pad = (s, n) => String(s).padStart(n);
const J = { rows: [], controls: {}, acceptance: {} };

const { server } = serveRepo(PORT);
server.on('error', (e) => { console.error('SERVER ERROR', e.message); process.exit(2); });
let browser = null;

/* ── statistics, every one through seg.mjs's own functions ───────────────── */
function statsOver(regs, M, w, L, cellPxRow, hMax) {
  const amp = amplitude(regs, M.Y, w, L);
  const ampPre = amplitude(regs, M.Y, w, L_PREREG);
  const cellOf = (r) => cellPxRow[Math.max(0, Math.min(hMax - 1, Math.round(r.cy)))] || PXT;
  const dc = regs.map((r) => Math.sqrt(r.area) / cellOf(r));
  return { shell: amp.baseMed, shellPre: ampPre.baseMed, g1: amp.fixedMed, g2: amp.contactMed,
           g3: median(dc), n: regs.length, ampN: amp.n, contactN: amp.contactN,
           dcP90: quant(dc, 0.9), lightR: amp.lightR };
}
/** amplitude()'s own union of drop conditions — the FIXPOP fixed-population rule. */
function contributes(r, Y, w, L) {
  if (r.eroded.length < 30) return false;
  if (!planeRamp(r.eroded, Y, w, null)) return false;
  if (r.shell.length < 12) return false;
  const sm = meanOf(r.shell.map((p) => Y[p]));
  if (!(sm > 0)) return false;
  const rm = meanOf(r.eroded.map((p) => Y[p]));
  if (!Number.isFinite(rm / sm)) return false;
  if (!Number.isFinite(splitRatio(r.eroded, Y, w, L))) return false;
  if (!Number.isFinite(downUp(r.shell, Y, w, L, 0.4, 3))) return false;
  return true;
}
const bandOf = (A, R) => A.regs.filter((r) => r.cy >= R.bandY[0] && r.cy <= R.bandY[1]);

/** exact array identity, reported as a COUNT of differences so a red is legible. */
function diffCount(a, b) {
  if (a.length !== b.length) return -1;
  let d = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++;
  return d;
}
/** two stats objects, key by key, with === (full double precision, no tolerance) */
function statsIdentical(a, b) {
  const bad = [];
  for (const k of Object.keys(a)) if (!(a[k] === b[k] || (Number.isNaN(a[k]) && Number.isNaN(b[k])))) bad.push(k);
  return bad;
}

/** boundary overlay of a labelling, cropped, magnified, written to PNG. */
async function segPic(page, path, img, lab, R, tint) {
  const w = img.w, h = img.h;
  const cy = Math.round((R.bandY[0] + R.bandY[1]) / 2);
  const x0 = Math.max(0, Math.round(w / 2 - 170)), y0 = Math.max(0, cy - 90);
  const cw = Math.min(340, w - x0), chh = Math.min(180, h - y0);
  const o = { w, h, d: new Uint8ClampedArray(img.d) };
  for (let y = y0; y < y0 + chh; y++) for (let x = x0; x < x0 + cw; x++) {
    const i = y * w + x;
    if (lab[i] < 0) continue;
    const b = (x > 0 && lab[i - 1] !== lab[i]) || (x < w - 1 && lab[i + 1] !== lab[i])
           || (y > 0 && lab[i - w] !== lab[i]) || (y < h - 1 && lab[i + w] !== lab[i]);
    if (!b) continue;
    o.d[i * 4] = tint[0]; o.d[i * 4 + 1] = tint[1]; o.d[i * 4 + 2] = tint[2];
  }
  await savePng(page, path, nnUp(crop(o, x0, y0, cw, chh), 3));
}

try {
  browser = await launch();
  await warmup(browser, PORT);

  const ROOT = join(HERE, '..', '..', '..', '..');
  const gh = (p) => execSync(`git hash-object ${p}`, { cwd: ROOT }).toString().trim();
  const ghHead = (p) => execSync(`git rev-parse 8777e45:${p}`, { cwd: ROOT }).toString().trim();
  const HEAD = execSync('git rev-parse HEAD', { cwd: ROOT }).toString().trim();

  say('SEEDFIX — THE SEEDING FIX, ITS NO-OP CONTROL, AND B7 RE-MEASURED');
  say('='.repeat(80));
  say(`swoobah-man · branch swoobah/mobile-p0-and-mote-discipline · HEAD ${HEAD}`);
  say(`IO output/pitch/grab.mjs — PIN_ARGS + warmup() + S.frame = 0 + TEX.bakes() >= 1`);
  say(`SEG (new file) ${JSON.stringify(SEG)}`);
  say(`SEG (8777e45)  ${JSON.stringify(SEG_OLD)}   identical? ${JSON.stringify(SEG) === JSON.stringify(SEG_OLD)}`);
  say('');
  say('THE FILES THIS ROUND MAY NOT TOUCH — git hash-object against 8777e45');
  say('-'.repeat(80));
  const FROZEN = ['swoobah-man/js/round.js', 'swoobah-man/js/math.js', 'swoobah-man/js/tables.js',
                  'swoobah-man/js/entities.js', 'swoobah-man/js/game.js', 'swoobah-man/validate.mjs',
                  'swoobah-man/output/dots/measure.mjs', 'swoobah-man/output/channels/probe.mjs'];
  let frozenOK = true;
  for (const p of FROZEN) {
    let now = 'MISSING', was = 'MISSING';
    try { now = gh(p); } catch { /* absent */ }
    try { was = ghHead(p); } catch { /* absent */ }
    const ok = now === was;
    if (!ok) frozenOK = false;
    say(`  ${ok ? 'SAME' : '**MOVED**'}  ${p.padEnd(44)} ${now}`);
  }
  let QA = [];
  try {
    QA = execSync('git ls-files "swoobah-man/_qa-*.mjs"', { cwd: ROOT }).toString().trim().split(/\r?\n/).filter(Boolean);
  } catch { QA = []; }
  let qaMoved = 0;
  for (const p of QA) if (gh(p) !== ghHead(p)) { qaMoved++; say(`  **MOVED**  ${p}`); }
  say(`  ${QA.length} _qa-*.mjs gates enumerated, ${qaMoved} moved`);
  if (!QA.length) say('  (git ls-files returned no _qa-*.mjs — the gate sweep is UNVERIFIED here)');
  say(`  => every frozen file identical to 8777e45? ${frozenOK && qaMoved === 0 ? 'YES' : 'NO'}`);
  say('');
  J.frozenOK = frozenOK && qaMoved === 0;

  /* ── THE REFERENCE, on its own page ─────────────────────────────────────── */
  const pRef = await browser.newPage();
  const ref = await grabRef(pRef);
  const RW = ref.w, RH = ref.h;
  const refRoi = new Uint8Array(RW * RH);
  for (let y = QUAD.yTop + QUAD.inset; y <= QUAD.yBot - QUAD.inset; y++) {
    const t = (y - QUAD.yTop) / (QUAD.yBot - QUAD.yTop);
    const xl = QUAD.xTopL + (QUAD.xBotL - QUAD.xTopL) * t + QUAD.inset;
    const xr = QUAD.xTopR + (QUAD.xBotR - QUAD.xTopR) * t - QUAD.inset;
    for (let x = Math.ceil(xl); x <= Math.floor(xr); x++) refRoi[y * RW + x] = 1;
  }
  const quadW = (y) => (QUAD.xTopR - QUAD.xTopL) +
    ((QUAD.xBotR - QUAD.xBotL) - (QUAD.xTopR - QUAD.xTopL)) * (y - QUAD.yTop) / (QUAD.yBot - QUAD.yTop);
  const yMid = (QUAD.yTop + QUAD.yBot) / 2;
  const refTileAt = (y) => REF_CELL.at(y);    // ✗ was REF_ANCHOR * quadW(y)/quadW(yMid). RULER SWEEP 2026-08-22.
  const refM = masks(ref);
  const refC_old = cobblesOld(ref, refM, refRoi);
  const refC_new = cobbles(ref, refM, refRoi);
  const refAll = regionsOf(refC_old.lab, refC_old.keep, refRoi, refM, RW, RH, MIN_RAW, MAX_RAW);
  const L = amplitude(refAll.regs, refM.Y, RW, [0, -1]).lightDir || [0, -1];
  const yA = [];
  for (let y = QUAD.yTop; y <= QUAD.yBot; y++) {
    const t = refTileAt(y);
    if (t >= PXT * BAND[0] && t <= PXT * BAND[1]) yA.push(y);
  }
  const refBandY = yA.length ? [yA[0], yA[yA.length - 1]] : [QUAD.yTop, QUAD.yBot];
  const refBand = refAll.regs.filter((r) => r.cy >= refBandY[0] && r.cy <= refBandY[1]);
  const refAmp = amplitude(refBand, refM.Y, RW, L);
  await pRef.close();

  /* ── C1 — THE SUBJECT IS CHOSEN BY FINGERPRINT, BEFORE ANY STATISTIC ────── */
  say('C1  THE SUBJECT, CHOSEN BY FINGERPRINT BEFORE ANY STATISTIC IS COMPUTED');
  say('-'.repeat(80));
  say('  Three probe pages render crack-OFF and hand back nothing but a SHA-256; the');
  say('  modal fingerprint is the subject; the analysis page is redrawn until it');
  say('  renders that subject. No statistic exists on any page before it is accepted');
  say('  or rejected, so nothing about the result can select the page.');
  const probes = [];
  for (let k = 0; k < 3; k++) {
    const p = await browser.newPage();
    const g = await grabOurs(p, PORT);
    const s = await shoot(p, g.P, { crack: 0 });
    probes.push(s.sha);
    say(`  probe ${k + 1}  crack-OFF frame sha256 ${s.sha}`);
    await p.close();
  }
  const tally = new Map();
  for (const s of probes) tally.set(s, (tally.get(s) || 0) + 1);
  let modalOff = probes[0], modalN = 0;
  for (const [s, c] of tally) if (c > modalN) { modalN = c; modalOff = s; }
  say(`  => canonical crack-OFF board ${modalOff.slice(0, 16)}... (${modalN} of ${probes.length} probes)`);

  let p1 = null, g1 = null, sShip = null, sOff = null;
  const rejected = [];
  let framesDrawn = probes.length, framesOffSubject = probes.length - modalN;
  for (let attempt = 1; attempt <= 8; attempt++) {
    const p = await browser.newPage();
    p.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
    const g = await grabOurs(p, PORT);
    const ship = await shoot(p, g.P, {});
    const off = await shoot(p, g.P, { crack: 0 });
    framesDrawn++;
    if (off.sha !== modalOff) {
      framesOffSubject++;
      rejected.push({ attempt, off: off.sha, ship: ship.sha });
      say(`  analysis page attempt ${attempt} REJECTED — crack-OFF frame ${off.sha.slice(0, 16)}... is not the subject`);
      await p.close();
      continue;
    }
    p1 = p; g1 = g; sShip = ship; sOff = off;
    say(`  analysis page accepted on attempt ${attempt}`);
    break;
  }
  if (!p1) throw new Error('could not draw the canonical board in 8 attempts');
  const rejRate = framesOffSubject / framesDrawn;
  say('');
  say('  THE FINGERPRINT-GATE REJECTION RATE, reported as a number every run:');
  say(`     crack-OFF frames drawn ${framesDrawn}   off-subject ${framesOffSubject}   rate ${f(rejRate, 4)}`);
  say(`     escalation threshold ${ACC.GATE_REJECT_ESCALATE} (1 in 10)  ->  ${rejRate > ACC.GATE_REJECT_ESCALATE ? '*** EXCEEDED — the workaround is masking something growing; the hunt happens now ***' : 'under threshold'}`);
  say('');
  J.controls.gate = { probes, modalOff, modalN, rejected, framesDrawn, framesOffSubject, rejRate };

  /* the served build, read back over the wire */
  const srcTxt = await (await fetch(`http://127.0.0.1:${PORT}/js/game.js`)).text();
  const consts = {};
  for (const nm of ['COB_S', 'COB_AO_A', 'COB_BEV', 'COB_GROUT_D', 'COB_CONTACT', 'CRACK_A', 'CRACK_LIT'])
    consts[nm] = (srcTxt.match(new RegExp('var\\s+' + nm + '\\s*=\\s*([-0-9.]+)\\s*;')) || [])[1] ?? null;
  consts.__sha256 = (await import('node:crypto')).createHash('sha256').update(srcTxt).digest('hex');
  consts.__bytes = Buffer.byteLength(srcTxt);
  say('THE BUILD THIS PROCESS ACTUALLY SERVED, read back over the wire:');
  say(`   ${Object.entries(consts).filter(([k]) => !k.startsWith('__')).map(([k, v]) => `${k} ${v}`).join('  ')}`);
  say(`   js/game.js sha256 ${consts.__sha256}   ${consts.__bytes} bytes`);
  say('');
  J.consts = consts;

  /* ── THE SEVEN SHOTS. ONE PAGE, ONE CAMERA, and no hook call is ever a
   *    no-change call — `baseAO` invalidates only when the value differs. ──── */
  const sOn = await shoot(p1, g1.P, { crack: 'RESTORE' });     // == SHIP
  const sOff2 = await shoot(p1, g1.P, { crack: 0 });           // == OFF, independent re-render
  const sAO0 = await shoot(p1, g1.P, { crack: 'RESTORE', ao: 0 });   // crack ON,  AO 0
  const sAO0off = await shoot(p1, g1.P, { crack: 0 });               // crack OFF, AO 0
  const sShip2 = await shoot(p1, g1.P, { crack: 'RESTORE', ao: 'RESTORE' }); // must == SHIP

  say('C0  THE HOOKS ARE THE VARIABLE — seven shots, ONE page, ONE camera');
  say('-'.repeat(80));
  const SHOTS = [['SHIP   untouched', sShip], ['OFF    crackA(0)', sOff],
                 ['ON     crackA(null)', sOn], ['OFF2   crackA(0) again', sOff2],
                 ['AO0    crack ON,  baseAO(0)', sAO0], ['AO0OFF crack OFF, baseAO 0', sAO0off],
                 ['SHIP2  both restored', sShip2]];
  for (const [nm, s] of SHOTS)
    say(`  ${nm.padEnd(28)} CRACK_A ${f(s.crack)}  COB_AO_A ${f(s.ao)}  sha256 ${s.sha}  black ${pad(s.black, 5)}  cam ${s.cam}`);
  const camOK = SHOTS.every(([, s]) => s.cam === sShip.cam);
  say(`  same camera on all seven?            ${camOK ? 'YES' : 'NO — every positional claim below is void'}`);
  say(`  ON reproduces SHIP byte for byte?    ${sOn.sha === sShip.sha ? 'YES' : 'NO'}`);
  say(`  OFF2 reproduces OFF byte for byte?   ${sOff2.sha === sOff.sha ? 'YES' : 'NO'}`);
  say(`  OFF differs from ON?                 ${sOff.sha !== sOn.sha ? 'YES — the crack variable ran' : 'NO — THE CHANGE NEVER RAN'}`);
  say(`  AO0 differs from SHIP?               ${sAO0.sha !== sShip.sha ? 'YES — the baseAO variable ran' : 'NO — THE CHANGE NEVER RAN'}`);
  say(`  SHIP2 reproduces SHIP byte for byte? ${sShip2.sha === sShip.sha ? 'YES — both hooks are fully reversible' : 'NO — a hook left the board somewhere else'}`);
  say('');
  J.controls.C0 = Object.fromEntries(SHOTS.map(([nm, s]) => [nm.split(' ')[0], { sha: s.sha, crack: s.crack, ao: s.ao, cam: s.cam, black: s.black }]));
  if (!camOK) throw new Error('cameras differ between the paired shots — abort');
  if (sOn.sha !== sShip.sha || sOff2.sha !== sOff.sha || sShip2.sha !== sShip.sha)
    throw new Error('a hook is not reversible — abort');

  const R = roiOf(sOff, g1.P);
  const w = R.w, h = R.h, n = w * h;
  say(`ROI  band rows ${R.rowLo}..${R.rowHi}  (canvas y ${f(R.bandY[0], 0)}..${f(R.bandY[1], 0)})   canvas ${w}x${h}`);
  say('');

  /* ── the mask sets. `masks` is untouched by this round. ─────────────────── */
  const Moff = masks(sOff), Mon = masks(sOn), Moff2 = masks(sOff2);
  const Mao0 = masks(sAO0), Mao0off = masks(sAO0off);

  /* ══════════════════════════════════════════════════════════════════════════
   * §1  THE NO-OP CONTROL. REPORTED BEFORE ANYTHING ELSE.
   * ═════════════════════════════════════════════════════════════════════════ */
  say('§1  THE NO-OP CONTROL — the edited file against the pre-edit file, THREE subjects');
  say('='.repeat(80));
  say('  metric-8777e45.mjs is `git show 8777e45:...metric.mjs` verbatim, with only its');
  say('  own import path re-pointed at the shared lib2.mjs. Both files are imported into');
  say('  THIS process and run on the SAME masks. Compared: nSeed, the FULL lab array');
  say('  (2,249,559 entries), the FULL keep array, the comps count, and every downstream');
  say('  statistic with === and no tolerance.');
  say('');
  const noop = [];
  const noopSubject = (name, img, M, roi, WW, HH, cellRow, hMax) => {
    const a = cobblesOld(img, M, roi);
    const b = cobbles(img, M, roi);                        // default path, seedM = null
    const dLab = diffCount(a.lab, b.lab), dKeep = diffCount(a.keep, b.keep);
    const Aa = regionsOf(a.lab, a.keep, roi, M, WW, HH, MIN_RAW, MAX_RAW);
    const Bb = regionsOf(b.lab, b.keep, roi, M, WW, HH, MIN_RAW, MAX_RAW);
    const sa = statsOver(Aa.regs, M, WW, L, cellRow, hMax);
    const sb = statsOver(Bb.regs, M, WW, L, cellRow, hMax);
    const bad = statsIdentical(sa, sb);
    const ok = dLab === 0 && dKeep === 0 && a.nSeed === b.nSeed
            && a.comps.length === b.comps.length && bad.length === 0;
    say(`  ${name}`);
    say(`     nSeed        old ${pad(a.nSeed, 6)}   new ${pad(b.nSeed, 6)}   ${a.nSeed === b.nSeed ? 'SAME' : 'DIFFER'}`);
    say(`     comps        old ${pad(a.comps.length, 6)}   new ${pad(b.comps.length, 6)}   ${a.comps.length === b.comps.length ? 'SAME' : 'DIFFER'}`);
    say(`     lab array    ${dLab} of ${a.lab.length} entries differ`);
    say(`     keep array   ${dKeep} of ${a.keep.length} entries differ`);
    say(`     regionsOf    old regs ${Aa.regs.length} / lava ${Aa.rejected.length} / strips ${Aa.strips.length}` +
        `   new regs ${Bb.regs.length} / lava ${Bb.rejected.length} / strips ${Bb.strips.length}`);
    say(`     statistics   ${bad.length === 0 ? 'IDENTICAL to full double precision on all ' + Object.keys(sa).length + ' keys' : 'DIFFER on ' + bad.join(',')}`);
    say(`     SHELL        old ${F(sa.shell)}   new ${F(sb.shell)}`);
    say(`     => ${ok ? 'NO-OP.' : '*** NOT A NO-OP ***'}`);
    noop.push({ name, ok, dLab, dKeep, nSeedOld: a.nSeed, nSeedNew: b.nSeed, shell: sa.shell });
    return { old: a, neu: b, regsOld: Aa, statsOld: sa };
  };
  const nOff = noopSubject('SUBJECT 1 — the crack-OFF board (no lit seams: the demanded control)',
                           sOff, Moff, R.roi, w, h, R.cellPxRow, h);
  const nOn = noopSubject('SUBJECT 2 — the crack-ON board (lit seams present: proves the DEFAULT path is untouched there too)',
                          sOn, Mon, R.roi, w, h, R.cellPxRow, h);
  const nRefLab = diffCount(refC_old.lab, refC_new.lab);
  const nRefKeep = diffCount(refC_old.keep, refC_new.keep);
  say(`  SUBJECT 3 — the REFERENCE photograph`);
  say(`     nSeed        old ${pad(refC_old.nSeed, 6)}   new ${pad(refC_new.nSeed, 6)}   ${refC_old.nSeed === refC_new.nSeed ? 'SAME' : 'DIFFER'}`);
  say(`     lab array    ${nRefLab} of ${refC_old.lab.length} entries differ`);
  say(`     keep array   ${nRefKeep} of ${refC_old.keep.length} entries differ`);
  say(`     => ${nRefLab === 0 && nRefKeep === 0 && refC_old.nSeed === refC_new.nSeed ? 'NO-OP.' : '*** NOT A NO-OP ***'}`);
  noop.push({ name: 'reference', ok: nRefLab === 0 && nRefKeep === 0, dLab: nRefLab, dKeep: nRefKeep });
  const NOOP_OK = noop.every((x) => x.ok);
  say('');
  say(`  ==> THE DEFAULT PATH IS A NO-OP ON ALL THREE SUBJECTS: ${NOOP_OK ? 'YES' : 'NO — STOPPING'}`);
  say('');
  J.noop = { rows: noop, ok: NOOP_OK };
  if (!NOOP_OK) throw new Error('the edit is not a no-op on the default path — stopping, per the brief');

  say(`FROZEN AXIS L, derived over ${refAll.regs.length} reference regions exactly as`);
  say(`stones.mjs / basegrad.mjs derive it:  L = (${f(L[0], 6)}, ${f(L[1], 6)})`);
  say(`REFERENCE, matched-scale rows ${refBandY[0]}..${refBandY[1]}, ${refBand.length} band stones, measured THIS RUN:`);
  say(`   SHELL ${F(refAmp.baseMed)}   G1 ${F(refAmp.fixedMed)}   G2 ${F(refAmp.contactMed)}`);
  say(`   B7's target is the published 0.945 and it does not move; the measured value is`);
  say(`   printed beside it so the reader can see the ruler reads its own subject.`);
  say('');
  J.ref = { nAll: refAll.regs.length, nBand: refBand.length, shell: refAmp.baseMed,
            g1: refAmp.fixedMed, g2: refAmp.contactMed, L };

  /* ══════════════════════════════════════════════════════════════════════════
   * §2  THE SEGMENTATIONS — old path and repaired path, both states
   * ═════════════════════════════════════════════════════════════════════════ */
  const C_off = nOff.old;                                    // OFF, default (== repaired on OFF)
  const C_on_old = nOn.old;                                  // ON, default   — the defect
  const C_on_fix = cobbles(sOn, Mon, R.roi, Moff);           // ON, REPAIRED  — pre-glow partition
  const C_on_seedonly = cobbles(sOn, Mon, R.roi, Moff, Mon); // ON, seeds from pre-glow, flood LIT
  const C_off_inv = cobbles(sOff, Moff, R.roi, Mon);         // MUST-FAIL: the repair INVERTED
  const C_off2 = cobblesOld(sOff2, Moff2, R.roi);
  /* INTERNAL CONSISTENCY: the repaired ON labelling must BE the OFF labelling.
   * cobbles never reads img.d — only w, h and the mask set — so passing the
   * pre-glow masks makes this an identity, and an identity that fails is a bug
   * in the plumbing rather than a finding. */
  const labIdent = diffCount(C_off.lab, C_on_fix.lab);

  const A_off = nOff.regsOld;                                // already built by §1
  const A_on_old = nOn.regsOld;                              // already built by §1
  const A_on_fix = regionsOf(C_on_fix.lab, C_on_fix.keep, R.roi, Mon, w, h, MIN_RAW, MAX_RAW);
  const A_on_so = regionsOf(C_on_seedonly.lab, C_on_seedonly.keep, R.roi, Mon, w, h, MIN_RAW, MAX_RAW);
  const A_off_inv = regionsOf(C_off_inv.lab, C_off_inv.keep, R.roi, Moff, w, h, MIN_RAW, MAX_RAW);
  const A_off2 = regionsOf(C_off2.lab, C_off2.keep, R.roi, Moff2, w, h, MIN_RAW, MAX_RAW);

  const B_off = bandOf(A_off, R), B_on_old = bandOf(A_on_old, R), B_on_fix = bandOf(A_on_fix, R);
  const B_on_so = bandOf(A_on_so, R), B_off_inv = bandOf(A_off_inv, R), B_off2 = bandOf(A_off2, R);

  say('§2  SEED COUNTS AND POPULATIONS — BEFORE AND AFTER, BOTH STATES');
  say('='.repeat(80));
  say('  "seeds" is cobbles\' own nSeed: the number of connected seed components at or');
  say('  above SEG.minSeed, i.e. the number of labels the watershed starts from.');
  say('');
  say('  state / instrument                                   seeds   labels->band   lava  strips');
  const popRow = (nm, C, A, B) => say(`  ${nm.padEnd(52)} ${pad(C.nSeed, 5)}   ${pad(A.regs.length, 5)} -> ${pad(B.length, 4)}   ${pad(A.rejected.length, 4)}  ${pad(A.strips.length, 6)}`);
  popRow('crack OFF   instrument as it was (8777e45)', C_off, A_off, B_off);
  popRow('crack OFF   instrument REPAIRED (default path)', nOff.neu, A_off, B_off);
  popRow('crack ON    instrument as it was (8777e45)', C_on_old, A_on_old, B_on_old);
  popRow('crack ON    REPAIRED, pre-glow seed AND flood', C_on_fix, A_on_fix, B_on_fix);
  popRow('crack ON    variant: pre-glow SEEDS only, LIT flood', C_on_seedonly, A_on_so, B_on_so);
  popRow('crack OFF   MUST-FAIL: repair INVERTED (LIT seed field)', C_off_inv, A_off_inv, B_off_inv);
  say('');
  say(`  the crack term costs the un-repaired instrument ${C_off.nSeed - C_on_old.nSeed} seeds (${f(100 * (C_on_old.nSeed - C_off.nSeed) / C_off.nSeed, 1)}%)`);
  say(`  the repaired instrument returns the ON seed count to the OFF seed count exactly:` +
      ` ${C_on_fix.nSeed === C_off.nSeed ? 'YES' : 'NO'}`);
  say(`  THE MUST-FAIL: feeding the LIT field as the seed source to the UNLIT board`);
  say(`  collapses it too — ${C_off.nSeed} -> ${C_off_inv.nSeed} seeds, band ${B_off.length} -> ${B_off_inv.length}. The collapse follows`);
  say(`  the SEED FIELD, not the measured board, which is the mechanism stated as a test.`);
  say(`  internal consistency: repaired-ON lab vs OFF lab differ in ${labIdent} of ${C_off.lab.length} entries` +
      ` (must be 0 — cobbles never reads img.d)`);
  say('');
  J.pop = {
    offOld: { seeds: C_off.nSeed, band: B_off.length }, offNew: { seeds: nOff.neu.nSeed },
    onOld: { seeds: C_on_old.nSeed, band: B_on_old.length },
    onFix: { seeds: C_on_fix.nSeed, band: B_on_fix.length },
    onSeedOnly: { seeds: C_on_seedonly.nSeed, band: B_on_so.length },
    offInv: { seeds: C_off_inv.nSeed, band: B_off_inv.length },
  };

  /* ══════════════════════════════════════════════════════════════════════════
   * §3  THE ACCEPTANCE CRITERIA — declared by the orchestrator before the run
   * ═════════════════════════════════════════════════════════════════════════ */
  say('§3  THE ACCEPTANCE CRITERIA, AS DECLARED BEFORE THE RUN');
  say('='.repeat(80));

  const censusMin = Math.ceil(ACC.CENSUS_MIN_FRAC * B_off.length);
  const censusOK = B_on_fix.length >= censusMin;
  say(`  (a) CENSUS  crack-ON band population >= ${f(ACC.CENSUS_MIN_FRAC * 100, 0)}% of the crack-OFF census`);
  say(`      crack-OFF census ${B_off.length}   bar ${censusMin}   crack-ON REPAIRED ${B_on_fix.length}   => ${censusOK ? 'MET' : 'NOT MET'}`);
  say(`      (un-repaired, for the record: ${B_on_old.length})`);
  say('');

  const selfR = matchSets(B_off, B_off2, n);
  const selfMin = selfR.pairs.length ? Math.min(...selfR.pairs.map((p) => p[2])) : NaN;
  const selfOK = selfR.pairs.length === B_off.length && selfR.unA.length === 0
              && selfR.unB.length === 0 && selfR.collisions === 0 && selfMin === 1;
  say(`  (b) SELF-MATCH  the matcher against an INDEPENDENT RE-RENDER of the same state`);
  say(`      OFF n ${B_off.length}   OFF2 n ${B_off2.length}`);
  say(`      matched ${selfR.pairs.length}   unmatched OFF ${selfR.unA.length}   unmatched OFF2 ${selfR.unB.length}   collisions ${selfR.collisions}`);
  say(`      lowest IoU over matched pairs ${F(selfMin, 8)}   => ${selfOK ? 'MET' : 'NOT MET'}`);
  say('      the must-fail arm — the same regions TRANSLATED:');
  for (const d of SHIFTS) {
    const m = matchSets(B_off, shifted(B_off, d, w, h), n);
    say(`        shift ${d} px -> ${pad(m.pairs.length, 5)} / ${B_off.length}  (${f(100 * m.pairs.length / B_off.length, 1)}%)`);
    J.controls[`shift${d}`] = m.pairs.length;
  }
  say('');

  /* the cross-state matches, old instrument and repaired */
  const Mold = matchSets(B_off, B_on_old, n);
  const Mfix = matchSets(B_off, B_on_fix, n);
  const Mso = matchSets(B_off, B_on_so, n);
  say(`  the cross-state match, crack OFF against crack ON:`);
  const xrow = (nm, m, B) => {
    const iouV = m.pairs.map((p) => p[2]).sort((a, b) => a - b);
    say(`     ${nm.padEnd(34)} matched ${pad(m.pairs.length, 5)} / ${pad(B_off.length, 4)}   unmatched OFF ${pad(m.unA.length, 4)}` +
        `   unmatched ON ${pad(m.unB.length, 4)}   coll ${m.collisions}   IoU p50 ${f(median(iouV), 4)} min ${f(iouV[0], 4)}`);
  };
  xrow('instrument as it was', Mold, B_on_old);
  xrow('REPAIRED', Mfix, B_on_fix);
  xrow('variant: pre-glow SEEDS only', Mso, B_on_so);
  say('');

  /* (c) the LIFT-decile gradient */
  const liftOf = (r) => meanOf(r.px.map((p) => Mon.Y[p])) / meanOf(r.px.map((p) => Moff.Y[p])) - 1;
  const lifts = B_off.map(liftOf);
  const order = B_off.map((_, i) => i).sort((a, b) => lifts[a] - lifts[b]);
  const decTable = (m, label) => {
    const lost = new Set(m.unA);
    const rows = [];
    for (let d = 0; d < 10; d++) {
      const lo = Math.floor(d * order.length / 10), hi = Math.floor((d + 1) * order.length / 10);
      const idx = order.slice(lo, hi);
      const nLost = idx.filter((i) => lost.has(i)).length;
      rows.push({ d: d + 1, lo: lifts[idx[0]], hi: lifts[idx[idx.length - 1]], n: idx.length,
                  lost: nLost, rate: nLost / idx.length });
    }
    const rates = rows.map((r) => r.rate);
    const mx = Math.max(...rates), mn = Math.min(...rates);
    const spread = mn > 0 ? mx / mn : (mx > 0 ? Infinity : NaN);
    let mono = 0;
    for (let i = 1; i < rows.length; i++) if (rows[i].rate >= rows[i - 1].rate) mono++;
    say(`     ${label}   (lost ${lost.size} of ${B_off.length})`);
    say('       decile   LIFT range              n    lost   loss rate');
    for (const r of rows)
      say(`         ${pad(r.d, 2)}    ${f(r.lo, 4)} .. ${f(r.hi, 4)}      ${pad(r.n, 4)}  ${pad(r.lost, 5)}    ${f(100 * r.rate, 1)}%`);
    say(`       spread max/min ${Number.isFinite(spread) ? f(spread, 2) + 'x' : (Number.isNaN(spread) ? 'undefined (0 lost in every decile)' : 'infinite (some decile lost 0, another lost some)')}` +
        `   monotone non-decreasing in ${mono} of 9 steps`);
    return { rows, spread, mono, lost: lost.size };
  };
  say(`  (c) THE GRADIENT — loss rate ordered by seam LIFT, the criterion that proves the`);
  say(`      fix addressed the MECHANISM rather than restoring a count by some other route.`);
  say(`      LIFT = mean(Y_on)/mean(Y_off) - 1 over each crack-OFF stone's OWN pixels,`);
  say(`      computed independently of that stone's fate.`);
  say('');
  const decOld = decTable(Mold, 'INSTRUMENT AS IT WAS — this is the control that shows the table CAN read a steep gradient');
  say('');
  const decFix = decTable(Mfix, 'REPAIRED');
  say('');
  const decSo = decTable(Mso, 'variant: pre-glow SEEDS only, LIT flood');
  say('');
  const gradOK = !(Number.isFinite(decFix.spread) && decFix.spread > ACC.LIFT_SPREAD_MAX);
  say(`      bar: spread <= ${ACC.LIFT_SPREAD_MAX}x and the monotonicity breaks.`);
  say(`      REPAIRED spread ${Number.isFinite(decFix.spread) ? f(decFix.spread, 2) + 'x' : 'undefined — 0 lost of ' + B_off.length + ' in every decile'}` +
      `  => ${gradOK ? 'MET' : 'NOT MET'}`);
  if (decFix.lost === 0)
    say(`      STATED PLAINLY: with 0 losses the spread is 0/0 and the ordering has nothing to`);
  if (decFix.lost === 0)
    say(`      order. The criterion is met BY CONSTRUCTION, not by a measurement that could`);
  if (decFix.lost === 0)
    say(`      have come out otherwise — see §5. The control above is what stops that being a`);
  if (decFix.lost === 0)
    say(`      confident zero: the SAME code on the SAME stones reads ${f(100 * Math.min(...decOld.rows.map((r) => r.rate)), 1)}% -> ${f(100 * Math.max(...decOld.rows.map((r) => r.rate)), 1)}% next door.`);
  say('');
  J.acceptance = { census: { bar: censusMin, got: B_on_fix.length, ok: censusOK },
                   selfMatch: { matched: selfR.pairs.length, n: B_off.length, minIoU: selfMin, ok: selfOK },
                   gradient: { old: decOld, fix: decFix, seedOnly: decSo, ok: gradOK },
                   noop: NOOP_OK, gateRejRate: rejRate };

  /* ══════════════════════════════════════════════════════════════════════════
   * §4  B7 ON THE REPAIRED INSTRUMENT
   * ═════════════════════════════════════════════════════════════════════════ */
  say('§4  B7 RE-MEASURED ON THE REPAIRED, PINNED INSTRUMENT');
  say('='.repeat(80));

  const C_ao0_fix = cobbles(sAO0, Mao0, R.roi, Mao0off);
  const Aao0 = regionsOf(C_ao0_fix.lab, C_ao0_fix.keep, R.roi, Mao0, w, h, MIN_RAW, MAX_RAW);
  const B_ao0 = bandOf(Aao0, R);
  const C_ao0_old = cobblesOld(sAO0, Mao0, R.roi);
  const A_ao0_old = regionsOf(C_ao0_old.lab, C_ao0_old.keep, R.roi, Mao0, w, h, MIN_RAW, MAX_RAW);
  const B_ao0_old = bandOf(A_ao0_old, R);

  const st = (regs, M) => statsOver(regs, M, w, L, R.cellPxRow, h);
  const S_off = st(B_off, Moff);
  const S_on_old = st(B_on_old, Mon);
  const S_on_fix = st(B_on_fix, Mon);
  const S_on_so = st(B_on_so, Mon);
  const S_ao0_fix = st(B_ao0, Mao0);
  const S_ao0_old = st(B_ao0_old, Mao0);

  say('  every row carries the raw-RGBA SHA-256 of the frame it was measured on.');
  say('');
  const hdr = '  row                                       SHELL              G1        G2        G3      bandN  ampN  contN';
  say(hdr);
  const prow = (nm, s) => say(`  ${nm.padEnd(40)} ${F(s.shell).padEnd(19)} ${f(s.g1)}    ${f(s.g2)}    ${f(s.g3)}   ${pad(s.n, 5)} ${pad(s.ampN, 5)} ${pad(s.contactN, 5)}`);
  prow('REFERENCE (target subject)', { shell: refAmp.baseMed, g1: refAmp.fixedMed, g2: refAmp.contactMed, g3: NaN, n: refBand.length, ampN: refAmp.n, contactN: refAmp.contactN });
  say(`     frame: the reference photograph, decoded by the same Chrome`);
  prow('crack OFF  as-it-was == repaired', S_off);
  say(`     frame sha256 ${sOff.sha}  black ${sOff.black}`);
  prow('crack ON   as-it-was (the defect)', S_on_old);
  say(`     frame sha256 ${sOn.sha}  black ${sOn.black}`);
  prow('crack ON   REPAIRED', S_on_fix);
  say(`     frame sha256 ${sOn.sha}  black ${sOn.black}`);
  prow('crack ON   variant: SEEDS only', S_on_so);
  say(`     frame sha256 ${sOn.sha}  black ${sOn.black}`);
  prow('baseAO 0, crack ON  as-it-was', S_ao0_old);
  say(`     frame sha256 ${sAO0.sha}  black ${sAO0.black}`);
  prow('baseAO 0, crack ON  REPAIRED   <- B7 baseline', S_ao0_fix);
  say(`     frame sha256 ${sAO0.sha}  black ${sAO0.black}`);
  say('');

  /* the band, RE-DERIVED on the repaired pinned instrument */
  const baseline = S_ao0_fix.shell;
  const tol = B7_TOL_FRAC * Math.abs(baseline - B7_TARGET);
  const band = [B7_TARGET - tol, B7_TARGET + tol];
  const shipShell = S_on_fix.shell;
  const inBand = shipShell >= band[0] && shipShell <= band[1];
  const inOld = shipShell >= B7_BAND_OLD[0] && shipShell <= B7_BAND_OLD[1];
  say('  B7\'s BAND, RE-DERIVED. The target 0.945 does not move — the reference is a fixed');
  say('  photograph. Only the tolerance\'s BASELINE is re-measured, on the repaired pinned');
  say('  instrument, using B7\'s own formula 0.20 x |baseline - 0.945|.');
  say('');
  say(`     treatment-off baseline SHELL(baseAO 0)   ${F(baseline)}`);
  say(`     tolerance 0.20 x |${f(baseline, 6)} - 0.945|          ${F(tol, 8)}`);
  say(`     RE-DERIVED BAND                          [${f(band[0], 6)}, ${f(band[1], 6)}]`);
  say(`     the band as previously written           [${B7_BAND_OLD[0]}, ${B7_BAND_OLD[1]}]  (both its numbers unpinned — A5-2)`);
  say('');
  say(`     SHELL on the shipped board, REPAIRED     ${F(shipShell)}`);
  say(`     |SHELL - 0.945|                          ${F(Math.abs(shipShell - B7_TARGET), 8)}`);
  say(`     ==> B7 on the repaired instrument: ${inBand ? 'IN BAND' : 'OUT OF BAND'}   (against the re-derived band)`);
  say(`         and against the old band:      ${inOld ? 'IN BAND' : 'OUT OF BAND'}`);
  say('');
  J.b7 = { refShell: refAmp.baseMed, baseline, tol, band, shipShell, inBand, inOld,
           rows: { off: S_off, onOld: S_on_old, onFix: S_on_fix, onSeedOnly: S_on_so,
                   ao0Fix: S_ao0_fix, ao0Old: S_ao0_old },
           sha: { off: sOff.sha, on: sOn.sha, ao0: sAO0.sha, ao0off: sAO0off.sha, ship: sShip.sha } };

  /* ══════════════════════════════════════════════════════════════════════════
   * §5  THE FIXED-POPULATION COMPARISON, SET BESIDE FIXPOP'S +0.051616
   * ═════════════════════════════════════════════════════════════════════════ */
  say('§5  THE FIXED-POPULATION COMPARISON');
  say('='.repeat(80));
  say('  On the repaired instrument the OFF and ON populations are THE SAME REGIONS by');
  say('  construction, so "fixed population" and "all band stones" are the same set and');
  say('  the delta below needs no matcher at all. That is the point of the repair, and it');
  say('  is also why §3(b) and §3(c) are identities under it rather than measurements.');
  say('');
  const dAll = S_on_old.shell - S_off.shell;
  const dRep = S_on_fix.shell - S_off.shell;
  say(`  SHELL, crack OFF                                  ${F(S_off.shell)}   n ${S_off.n}`);
  say(`  SHELL, crack ON, instrument as it was             ${F(S_on_old.shell)}   n ${S_on_old.n}`);
  say(`  SHELL, crack ON, REPAIRED                         ${F(S_on_fix.shell)}   n ${S_on_fix.n}`);
  say(`  delta as the un-repaired all-stones number reads it  ${(dAll >= 0 ? '+' : '')}${dAll.toFixed(6)}   (FIXPOP: +0.018392)`);
  say(`  delta on the REPAIRED instrument, same regions       ${(dRep >= 0 ? '+' : '')}${dRep.toFixed(6)}   (FIXPOP fixed-pop: +0.051616)`);
  say('');
  /* the same 216-style subset FIXPOP used, re-derived here, read both ways */
  const fixPairs = Mold.pairs.filter(([i, j]) =>
    contributes(B_off[i], Moff.Y, w, L) && contributes(B_on_old[j], Mon.Y, w, L));
  const subOff = fixPairs.map(([i]) => B_off[i]);
  const subOnOld = fixPairs.map(([, j]) => B_on_old[j]);
  const sSubOff = st(subOff, Moff);
  const sSubOnOld = st(subOnOld, Mon);
  const sSubOnFix = st(subOff, Mon);          // THE SAME REGIONS, read on the LIT board
  say(`  FIXPOP's own fixed population, re-derived here: ${fixPairs.length} pairs (FIXPOP: 216)`);
  say(`     SHELL OFF                                      ${F(sSubOff.shell)}   (FIXPOP: 0.8987501780882483)`);
  say(`     SHELL ON over the ON instrument's own regions   ${F(sSubOnOld.shell)}   (FIXPOP: 0.9503659102509372)`);
  say(`     SHELL ON over THE SAME OFF REGIONS (repaired)   ${F(sSubOnFix.shell)}`);
  say(`     delta, FIXPOP's way                             ${((sSubOnOld.shell - sSubOff.shell) >= 0 ? '+' : '')}${(sSubOnOld.shell - sSubOff.shell).toFixed(6)}`);
  say(`     delta, repaired (identical pixel sets)          ${((sSubOnFix.shell - sSubOff.shell) >= 0 ? '+' : '')}${(sSubOnFix.shell - sSubOff.shell).toFixed(6)}`);
  say(`     the difference between those two is everything FIXPOP's IoU>0.5 matching let`);
  say(`     the ON region's SHAPE contribute, on stones it called the same stone.`);
  say('');
  J.fixpop = { dAll, dRep, nFix: fixPairs.length, subOff: sSubOff, subOnOld: sSubOnOld, subOnFix: sSubOnFix };

  /* the lava/warm sanity of the imported partition on the LIT board */
  let warmIn = 0, totIn = 0;
  for (const r of B_on_fix) { totIn += r.px.length; for (const p of r.px) if (Mon.warm[p]) warmIn++; }
  say(`  IS THE IMPORTED PARTITION STILL A PARTITION OF THE LIT BOARD?`);
  say(`     band regions whose pixels are WARM on the lit board: ${warmIn} of ${totIn} px (${f(100 * warmIn / totIn, 3)}%)`);
  say(`     regions rejected as LAVA by regionsOf on the lit board: ${A_on_fix.rejected.length}` +
      `   (on the unlit board: ${A_off.rejected.length})`);
  say(`     regions cut as STRIPS on the lit board: ${A_on_fix.strips.length}   (unlit: ${A_off.strips.length})`);
  say('');

  /* ── pictures ───────────────────────────────────────────────────────────── */
  await segPic(p1, join(HERE, 'SEEDFIX-OFF-3x.png'), sOff, C_off.lab, R, [0, 255, 96]);
  await segPic(p1, join(HERE, 'SEEDFIX-ON-OLD-3x.png'), sOn, C_on_old.lab, R, [255, 64, 64]);
  await segPic(p1, join(HERE, 'SEEDFIX-ON-FIXED-3x.png'), sOn, C_on_fix.lab, R, [0, 255, 96]);
  say('  pictures: SEEDFIX-OFF-3x.png · SEEDFIX-ON-OLD-3x.png · SEEDFIX-ON-FIXED-3x.png');
  say('  Same band, same camera, same crop. Region boundaries drawn over the frame.');
  say('');

  /* ── the verdict block ──────────────────────────────────────────────────── */
  say('VERDICT');
  say('='.repeat(80));
  say(`  NO-OP on the unlit board (and on the lit board, and on the reference)  ${NOOP_OK ? 'PASS' : 'FAIL'}`);
  say(`  CENSUS   ${B_on_fix.length} >= ${censusMin}                                          ${censusOK ? 'PASS' : 'FAIL'}`);
  say(`  SELF-MATCH  ${selfR.pairs.length}/${B_off.length}, min IoU ${f(selfMin, 6)}                          ${selfOK ? 'PASS' : 'FAIL'}`);
  say(`  GRADIENT flattened                                                    ${gradOK ? 'PASS' : 'FAIL'}`);
  say(`  fingerprint-gate rejection rate ${f(rejRate, 4)} (bar ${ACC.GATE_REJECT_ESCALATE})                       ${rejRate > ACC.GATE_REJECT_ESCALATE ? 'ESCALATE' : 'ok'}`);
  say(`  B7 on the repaired instrument                                         ${inBand ? 'IN BAND' : 'OUT OF BAND'}`);
  say(`  => TASK 4 (re-solve COB_AO_A) ${inBand ? 'DOES NOT FIRE. No art constant moves.' : 'FIRES.'}`);
  say('');

  writeFileSync(join(HERE, 'SEEDFIX.json'), JSON.stringify(J, null, 1));
  writeFileSync(join(HERE, 'SEEDFIX-RUN.txt'), out.join('\n') + '\n');
  console.log('\nwrote SEEDFIX-RUN.txt and SEEDFIX.json');
} catch (e) {
  console.error('FAILED:', e && e.stack || e);
  writeFileSync(join(HERE, 'SEEDFIX-RUN.txt'), out.join('\n') + '\n\nFAILED: ' + (e && e.stack || e) + '\n');
  process.exitCode = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
  server.close();
}
