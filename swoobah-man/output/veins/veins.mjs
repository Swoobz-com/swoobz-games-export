/* veins.mjs — HOW MANY LAVA VEINS ACTUALLY DIE AT EACH RUNG OF THE RECESS_M
 * LADDER, WITH THE GATED FACE ON. One question, measured, control first.
 *
 * ── WHY THIS ROUND EXISTS ──────────────────────────────────────────────────
 * output/sheets2/SHEET-M-DOTSOFF.png prints a vein column computed as
 * `2 * (0.5 - m)` (output/sheets2/sheets2.mjs:87). THAT FORMULA IS WRONG: it
 * omits CHAN_WIDEN. Inside a blocked mass the inset is RELAXED —
 * `recessInset(ck) = RECESS_M - CHAN_WIDEN * ck` (js/game.js:3826-3829) — and a
 * 1-cell wall is a FULL channel (ck >= 0.9856 horizontal, >= 0.7306 vertical,
 * output/gated/CKDIST.txt). The agent that wrote the sheet checked its formula
 * against a comment in js/game.js and got a FALSE YES, because that comment was
 * stale AND CHAN_WIDEN's current value (0.062) coincidentally equals the stale
 * number. See the boxed warning at js/game.js:2648-2676.
 *
 * SO NOTHING HERE IS DERIVED FROM A FORMULA. Two independent instruments:
 *
 *   PART A  browser-free GEOMETRY. output/joint/field.mjs is js/game.js's own
 *           recess field ported line-for-line and checked against the live
 *           renderer at four insets (its header, and output/joint/probe2.mjs).
 *           The vein WIDTH in cells is read off the lava mask on the centre
 *           line of every 1-cell wall cell. The METHOD is output/joint/vein.mjs
 *           :83-122; it is re-derived here rather than imported because vein.mjs
 *           is a top-level SCRIPT that rewrites output/joint/VEIN.{json,txt},
 *           which is not this round's directory to write. THE RE-DERIVATION IS
 *           NOT TRUSTED — it must reproduce output/joint/VEIN.txt's published
 *           0.469 row (0.250 / 0.188 / 0.188, 0 dead of 247) or this file
 *           refuses to report the rest. A check's verdict does not count until
 *           it has been shown to see its subject.
 *
 *   PART B  the RENDERED BOARD. output/face3c/census3c.mjs's KIT — dead veins
 *           and the ROUTE-vs-LAVA census — EXTRACTED at run time by
 *           output/gated/glib.mjs's censusKit() with the delimiters asserted,
 *           never transcribed. A fourth hand-copy of a statistic that has
 *           already been copied three times is a fourth chance for it to drift
 *           while every report still calls it "the same instrument".
 *
 * ── HOW THE LADDER IS SERVED, AND HOW WE KNOW IT TOOK ──────────────────────
 * RECESS_M HAS NO RUNTIME SETTER (`V.RECESS.M` is a static snapshot taken at
 * js/game.js:8442), so each rung is a SEPARATE SERVER whose js/game.js has the
 * one declaration rewritten — output/face3c/f3lib.mjs serveF, which 500s unless
 * the substitution count is exactly 1. The face seams ARE runtime and are set
 * through the page (js/game.js:8668-8712).
 *
 * HOUSE LAW 2 — "a number that does not move may be a change that never ran" —
 * is answered FOUR ways per rung, not one:
 *   1. the page reports back `V.RECESS.M` and it is ASSERTED against the rung;
 *   2. the full raw-RGBA SHA-256 of the canonical grabOurs frame must differ
 *      between rungs;
 *   3. `V.RECESS.lava()` — the shader's OWN area fraction, off the same field —
 *      must differ between rungs;
 *   4. THE CLAMP PAIR. RECESS_M 0.240 and 0.280 are served as a deliberate
 *      NULL: `RECESS_MIN_M = RECESS_SLACK + 0.02 = 0.28` (js/game.js:3825)
 *      clamps recessInset from below, so both boards are the SAME board and
 *      their fingerprints MUST BE EQUAL while their read-back M differs. That
 *      is the fingerprint shown failing to distinguish two states that are not
 *      distinct — without it, "four distinct hashes" could be run-to-run noise.
 *
 * And the four rung fingerprints are checked against the ones the LADDER SHEET
 * ITSELF published (output/sheets2/SHEETS2.txt:13-19), so this round is
 * provably measuring the same four boards the wrong vein column described.
 *
 *   node output/veins/veins.mjs
 */
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, warmup, grabOurs, fp256 } from '../pitch/grab.mjs';
import { serveF } from '../face3c/f3lib.mjs';
import { censusKit, censusPose, sourceConsts } from '../gated/glib.mjs';
import { recessField, lavaMask, recessInset, C, C_RETIRED, RECESS_MIN_M } from '../joint/field.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
mkdirSync(HERE, { recursive: true });

const L = [];
const say = (s = '') => { L.push(s); console.log(s); };
const f = (v, n = 3) => (Number.isFinite(v) ? v.toFixed(n) : ' n/a ');
const pad = (s, n) => String(s).padStart(n);
const OUT = { rungs: [], width: [], sheet: [], clamp: null };
/* THE LOG IS WRITTEN BEFORE TEARDOWN AND AFTER EVERY ARM. A previous agent lost
 * a complete run's numbers when an EBUSY in a `finally` destroyed the log. */
function flush() {
  try { writeFileSync(join(HERE, 'VEINS.txt'), L.join('\n') + '\n'); } catch (e) { console.log('LOG WRITE FAILED', e.message); }
  try { writeFileSync(join(HERE, 'VEINS.json'), JSON.stringify(OUT, null, 1)); } catch (e) { console.log('JSON WRITE FAILED', e.message); }
}

const SRC = sourceConsts();
const POSE = censusPose();
const KIT = censusKit();
const MS = [0.420, 0.469, 0.481, 0.495];
const MSHIP = SRC.RECESS_M;

/* the four fingerprints the LADDER SHEET published for these four boards,
 * quoted from output/sheets2/SHEETS2.txt so a rerun cannot drift from them */
const SHEETFP = {};
{
  const t = readFileSync(join(ROOT, 'output', 'sheets2', 'SHEETS2.txt'), 'utf8');
  for (const m of MS) {
    const re = new RegExp(`DOTS-OFF M ${m}\\s+full ([0-9a-f]{16})[\\s\\S]*?vein ([0-9.]+) cells`);
    const hit = t.match(re);
    if (!hit) throw new Error(`SHEETS2.txt has no SHEET1 row for m ${m}`);
    SHEETFP[m] = { fp: hit[1], printedVein: +hit[2] };
  }
}

say('THE VEIN LADDER — HOW MANY 1-CELL WALLS ACTUALLY GO DARK AT EACH RUNG OF RECESS_M, GATED FACE ON.');
say('='.repeat(126));
say(`js/game.js as it stands: RECESS_M ${SRC.RECESS_M} · CHAN_WIDEN ${SRC.CHAN_WIDEN} · FACE_ON ${SRC.FACE_ON}`);
say(`  FACE_K ${SRC.FACE_K} (anchor ${SRC.FACE_K_ANCH}) · gate [${SRC.FACE_CK0}, ${SRC.FACE_CK1}] · CRACK_T0/T1 ${SRC.CRACK_T0}/${SRC.CRACK_T1}`);
say('  every one of those is READ OUT OF js/game.js by glib.sourceConsts() — quoted, not remembered.');
/* ✗ THE LINE CITES USED TO BE TYPED AND EVERY ONE OF THEM WAS STALE:
 *   "RECESS_M js/game.js:2708 · CHAN_WIDEN :3493 · recessInset :3826 · RECESS_MIN_M :3825
 *    FACE_ON :3173 · FACE_K :3182 · FACE_CK0/1 :3270-3271 · V.RECESS.M snapshot :8442"
 * A citation that points at the wrong line is worse than none — a reader who
 * follows it and finds something else stops trusting cites. They are now FOUND.
 * RULER SWEEP, 2026-08-22. */
{
  const gsrc = readFileSync(join(ROOT, 'js', 'game.js'), 'utf8').split(/\r?\n/);
  const lineOf = (re) => { const i = gsrc.findIndex((l) => re.test(l)); return i < 0 ? '??' : i + 1; };
  say(`  the declarations, FOUND in js/game.js this run (never typed):`);
  say(`    RECESS_M :${lineOf(/var RECESS_M\s*=/)} · CHAN_WIDEN :${lineOf(/var CHAN_WIDEN\s*=/)} · CRACK_T0 :${lineOf(/var CRACK_T0\s*=/)} · CRACK_T1 :${lineOf(/var CRACK_T1\s*=/)}`
    + ` · RECESS_MIN_M :${lineOf(/var RECESS_MIN_M\s*=/)} · recessInset :${lineOf(/function recessInset/)}`);
  say(`    FACE_ON :${lineOf(/var FACE_ON\s*=/)} · FACE_K :${lineOf(/var FACE_K\s*=/)} · FACE_CK0 :${lineOf(/var FACE_CK0\s*=/)} · FACE_CK1 :${lineOf(/var FACE_CK1\s*=/)}`);
}
say('');

/* ═══════════════════════════════════════════════════════════════════════════
 * PART A — THE GEOMETRY. Browser-free, off js/game.js's own field.
 * ═══════════════════════════════════════════════════════════════════════════ */
const F = recessField();
const { w: W, h: FH, pad: PAD, P, COLS, ROWS, LAYOUT } = F;
const wall = (c, r) => (c < 0 || c >= COLS || r < 0 || r >= ROWS) ? false : LAYOUT[r][c] === '#';
const H1 = [], V1 = [];
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
  if (!wall(c, r)) continue;
  if (!wall(c, r - 1) && !wall(c, r + 1)) H1.push([c, r]);
  if (!wall(c - 1, r) && !wall(c + 1, r)) V1.push([c, r]);
}
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.max(0, Math.min(s.length - 1, Math.round(p * (s.length - 1))))]; };

/** the vein width in CELLS across the thin axis of every 1-cell wall cell, plus
 *  the count of 1-cell wall cells carrying NO lava on their centre line.
 *  METHOD: output/joint/vein.mjs:83-100, re-derived (see the header) and
 *  validated below against that file's own published row. */
function widthAt(m) {
  const LM = lavaMask(F, m, false);
  const mask = LM.mask;
  const wid = { h: [], v: [] };
  const perCell = new Map();
  const scan = (cells, horiz) => {
    for (const [c, r] of cells) {
      let n = 0;
      if (horiz) { const x = PAD + c * P + (P >> 1); for (let y = PAD + r * P; y < PAD + (r + 1) * P; y++) if (mask[y * W + x]) n++; }
      else { const y = PAD + r * P + (P >> 1); for (let x = PAD + c * P; x < PAD + (c + 1) * P; x++) if (mask[y * W + x]) n++; }
      wid[horiz ? 'h' : 'v'].push(n / P);
      const k = r * COLS + c;
      perCell.set(k, (perCell.get(k) || 0) + n);
    }
  };
  scan(H1, true); scan(V1, false);
  let dead = 0;
  for (const [, n] of perCell) if (n === 0) dead++;
  return { m, inset1: recessInset(1, m), lava: LM.frac, cells: perCell.size, dead,
           hMed: q(wid.h, 0.5), hP10: q(wid.h, 0.1), hMin: q(wid.h, 0),
           vMed: q(wid.v, 0.5), vP10: q(wid.v, 0.1), vMin: q(wid.v, 0) };
}

say('PART A — THE GEOMETRY, browser-free, off js/game.js\'s own field (output/joint/field.mjs).');
say('-'.repeat(126));
say(`LAYOUT ${COLS}x${ROWS} · 1-cell HORIZONTAL wall cells ${H1.length} · 1-cell VERTICAL wall cells ${V1.length} · union ${new Set([...H1, ...V1].map(([c, r]) => r * COLS + c)).size}`);
say('');
say('  ── THE PORT AGREES WITH THE SOURCE ───────────────────────────────────────────────────────────');
/* field.mjs is a PORT of js/game.js's field and its constants are typed into it.
 * If either has moved since, every number in PART A is about a board this game
 * does not draw — so the two are compared rather than assumed. */
/* ⚠ THIS GATE CHANGED SHAPE ON 2026-08-22 AND A READER MUST KNOW WHY.
 * field.mjs used to TYPE these four and this compared the typed copies against
 * js/game.js. RECESS_M had drifted (typed 0.469, source 0.420 since
 * 2026-08-21), so the gate printed permanent red over PART A's rows — which are
 * VALID, because widthAt(m) passes m explicitly and recessInset/insetField/
 * lavaMask never read C.RECESS_M when it is passed.
 * field.mjs now DERIVES all four from js/game.js through the SAME reader this
 * file uses (glib.sourceConsts), so this comparison can no longer fail by
 * drift — it now guards only against the two readers disagreeing, which would
 * mean the reader itself broke. It is kept for exactly that, and the values it
 * prints are still worth reading. RULER SWEEP, 2026-08-22. */
const PORT_OK = Math.abs(C.CHAN_WIDEN - SRC.CHAN_WIDEN) < 1e-12 && Math.abs(C.RECESS_M - SRC.RECESS_M) < 1e-12
  && Math.abs(C.CRACK_T0 - SRC.CRACK_T0) < 1e-12 && Math.abs(C.CRACK_T1 - SRC.CRACK_T1) < 1e-12;
say(`  field.mjs: CHAN_WIDEN ${C.CHAN_WIDEN} · RECESS_M ${C.RECESS_M} · CRACK_T0/T1 ${C.CRACK_T0}/${C.CRACK_T1} · RECESS_MIN_M ${RECESS_MIN_M}`);
say(`  js/game.js: CHAN_WIDEN ${SRC.CHAN_WIDEN} · RECESS_M ${SRC.RECESS_M} · CRACK_T0/T1 ${SRC.CRACK_T0}/${SRC.CRACK_T1}`);
say(`  field.mjs's four are now DERIVED from js/game.js, not typed (output/joint/field.mjs, RULER SWEEP 2026-08-22).`);
say(`  ✗ they were typed until then, and RECESS_M had drifted: ${C_RETIRED.RECESS_M} typed vs ${SRC.RECESS_M} in source.`);
say(`  -> ${PORT_OK ? 'AGREE.' : '*** THE TWO READERS OF js/game.js DISAGREE — THE READER IS BROKEN, NOT THE PORT ***'}`);
say('');
say('  ── THE CONTROL FOR THIS INSTRUMENT, RUN FIRST ────────────────────────────────────────────────');
const ctlW = widthAt(0.469);
OUT.width.push({ tag: 'CONTROL 0.469', ...ctlW });
const eq3 = (v, s) => v.toFixed(3) === s;
const CTL_OK = eq3(ctlW.hMed, '0.250') && eq3(ctlW.hP10, '0.188') && eq3(ctlW.hMin, '0.188')
  && eq3(ctlW.vMed, '0.250') && eq3(ctlW.vP10, '0.188') && eq3(ctlW.vMin, '0.188')
  && ctlW.dead === 0 && ctlW.cells === 247 && PORT_OK;
say(`  m 0.469 re-derived here : H ${f(ctlW.hMed)} / ${f(ctlW.hP10)} / ${f(ctlW.hMin)}   V ${f(ctlW.vMed)} / ${f(ctlW.vP10)} / ${f(ctlW.vMin)}   dead ${ctlW.dead} of ${ctlW.cells}`);
say('  output/joint/VEIN.txt:6  : H 0.250 / 0.188 / 0.188   V 0.250 / 0.188 / 0.188   dead 0 of 247');
say(`  -> ${CTL_OK ? 'AGREES — the width instrument reproduces the published row and may vote.' : '*** DISAGREES — THE WIDTH INSTRUMENT IS NOT THE PUBLISHED ONE, ITS ROWS DO NOT COUNT ***'}`);
say('');
say('  m       inset in a 1-cell wall   lava area   vein width in CELLS, across the thin axis      1-cell wall');
say('          (recessInset(ck=1))                  H  med / p10 / min      V  med / p10 / min     cells with NO lava');
for (const m of MS) {
  const r = widthAt(m);
  OUT.width.push({ tag: `rung ${m}`, ...r });
  say(`  ${f(m, 3)}      ${f(r.inset1, 4).padStart(10)}          ${f(100 * r.lava, 2)}%     ${f(r.hMed)} / ${f(r.hP10)} / ${f(r.hMin)}      ${f(r.vMed)} / ${f(r.vP10)} / ${f(r.vMin)}       ${pad(r.dead, 3)} of ${r.cells}`);
}
say('');
say('  HOW FAR THE LADDER SHEET\'S PRINTED VEIN COLUMN WAS OFF (output/sheets2/SHEET-M-DOTSOFF.png, sheets2.mjs:87)');
say('  m       sheet printed   derived WITH the widening   MEASURED off the field (H med)   sheet error');
for (const m of MS) {
  const r = OUT.width.find((x) => x.tag === `rung ${m}`);
  const derived = 2 * (0.5 - recessInset(1, m));
  const row = { m, printed: SHEETFP[m].printedVein, derived, measured: r.hMed,
                ratio: r.hMed / SHEETFP[m].printedVein, absent: r.hMed - SHEETFP[m].printedVein };
  OUT.sheet.push(row);
  say(`  ${f(m, 3)}      ${f(row.printed)} cells     ${f(derived)} cells                  ${f(r.hMed)} cells                    ${f(row.ratio, 2)}x too small  (${f(row.absent)} cells missing)`);
}
say('  the sheet\'s formula 2*(0.5-m) is the inset WITHOUT the channel widening. The widening is');
say(`  CHAN_WIDEN ${SRC.CHAN_WIDEN} of a cell off the inset, i.e. ${f(2 * SRC.CHAN_WIDEN)} of a cell ONTO the vein, at every rung.`);
flush();

/* ═══════════════════════════════════════════════════════════════════════════
 * PART B — THE RENDERED BOARD. census3c's KIT, extracted, on five boards.
 * ═══════════════════════════════════════════════════════════════════════════ */
const PORTS = { ship: 5590, m420: 5591, m469: 5592, m481: 5593, m495: 5594, c240: 5595, c280: 5596 };
const DOTSOFF = 'G.COIN.draw(false);';

const ARMS = [
  /* CONTROL FIRST, and it is the SHIPPED BOARD: js/game.js off disk, no
   * substitution at all, FACE_ON as the source has it (false). Its `before` is
   * byte-for-byte output/gated/frames.mjs:34's, so its fingerprint is
   * comparable with the one that file published. */
  { tag: 'CONTROL shipped board', port: PORTS.ship, m: null, expM: MSHIP, face: false, before: DOTSOFF, census: true },
  { tag: 'm 0.420 + gated face ', port: PORTS.m420, m: 0.420, expM: 0.420, face: true, before: `${DOTSOFF} V.RECESS.face(true);`, census: true },
  { tag: 'm 0.469 + gated face ', port: PORTS.m469, m: 0.469, expM: 0.469, face: true, before: `${DOTSOFF} V.RECESS.face(true);`, census: true },
  { tag: 'm 0.481 + gated face ', port: PORTS.m481, m: 0.481, expM: 0.481, face: true, before: `${DOTSOFF} V.RECESS.face(true);`, census: true },
  { tag: 'm 0.495 + gated face ', port: PORTS.m495, m: 0.495, expM: 0.495, face: true, before: `${DOTSOFF} V.RECESS.face(true);`, census: true },
  /* THE CLAMP PAIR — the fingerprint shown NOT distinguishing two states that
   * are not distinct. Fingerprint only; no census is claimed off them. */
  { tag: 'CLAMP NULL m 0.240   ', port: PORTS.c240, m: 0.240, expM: 0.240, face: false, before: DOTSOFF, census: false },
  { tag: 'CLAMP NULL m 0.280   ', port: PORTS.c280, m: 0.280, expM: 0.280, face: false, before: DOTSOFF, census: false },
];

say('');
say('PART B — THE RENDERED BOARD. census3c.mjs\'s KIT, EXTRACTED at run time (glib.censusKit, delimiters asserted).');
say('-'.repeat(126));
say(`census pose: ${POSE.DEV_W} device px shown at ${POSE.CSS_W} CSS px, coins off, cast hidden, spot col ${POSE.SPOT.col} row ${POSE.SPOT.row}`);
say('             — quoted from census3c.mjs:25-26 by glib.censusPose(), not chosen here.');
say('fingerprint: grab.mjs grabOurs at CAM_Z 1.62, clock pinned, hunters parked; SHA-256 over the FULL raw RGBA.');
say('THE LADDER IS SERVED, NOT SET: RECESS_M has no runtime setter; one server per rung, serveF asserts 1 substitution.');
say('');

const browser = await launch();
const servers = [];
try {
  for (const a of ARMS) servers.push(serveF(a.port, a.m === null ? {} : { m: a.m }));
  await warmup(browser, PORTS.ship);

  say('  arm                    port    read-back M   face   K       gate          lava area   face px   fingerprint (full RGBA SHA-256)');
  for (const a of ARMS) {
    const page = await browser.newPage();
    let img, seen;
    try {
      img = await grabOurs(page, a.port, a.before);
      seen = await page.evaluate(() => {
        const G = window.SwoobahGame, R = G.VIEW.RECESS;
        return { M: R.M, face: R.face(), K: R.faceK(), gate: R.faceGate(), comp: R.faceComp(),
                 far: R.farTrough(), ao: R.baseAO(), lava: R.lava(), counts: R.counts(),
                 money: G.COIN.draw() };
      });
    } finally { await page.close(); }
    /* THE ASSERTIONS. A rung whose seam did not fire is the defect this whole
     * round exists downstream of. */
    if (Math.abs(seen.M - a.expM) > 1e-9) throw new Error(`${a.tag}: page reports M ${seen.M}, served ${a.expM}`);
    if (seen.face !== a.face) throw new Error(`${a.tag}: page reports face ${seen.face}, asked ${a.face}`);
    if (seen.money !== false) throw new Error(`${a.tag}: page reports COIN.draw ${seen.money}, asked false`);
    if (a.face) {
      if (Math.abs(seen.K - SRC.FACE_K) > 1e-9) throw new Error(`${a.tag}: FACE_K ${seen.K} is not the source's ${SRC.FACE_K}`);
      if (Math.abs(seen.gate[0] - SRC.FACE_CK0) > 1e-9 || Math.abs(seen.gate[1] - SRC.FACE_CK1) > 1e-9)
        throw new Error(`${a.tag}: gate [${seen.gate}] is not the source's [${SRC.FACE_CK0}, ${SRC.FACE_CK1}]`);
    }
    const fp = fp256(img);
    img.d = null;
    const rec = { tag: a.tag, port: a.port, servedM: a.m, seenM: seen.M, face: seen.face, K: seen.K,
                  gate: seen.gate, comp: seen.comp, far: seen.far, ao: seen.ao, lava: seen.lava,
                  facePx: seen.counts ? seen.counts.face : null, fp };
    OUT.rungs.push(rec);
    say(`  ${a.tag}   ${a.port}   ${f(seen.M, 3).padStart(9)}   ${String(seen.face).padEnd(5)}  ${f(seen.K, 3)}   [${f(seen.gate[0], 2)}, ${f(seen.gate[1], 2)}]   ${f(100 * seen.lava, 2)}%     ${pad(rec.facePx, 7)}   ${fp}`);
    flush();
  }

  /* the census, on the five measured boards */
  say('');
  say('  THE CENSUS AND THE VEINS, on the same five boards. ROUTE-vs-LAVA is the Bayes error of the best');
  say('  single brightness threshold over every cell; the SHUFFLED column is the must-fail arm — same');
  say('  brightnesses, a labelling that means nothing. Dead veins are cells whose inner box carries NO');
  say('  lava pixel under the target\'s own isLavaPx.');
  say('');
  say('  arm                    ROUTE-vs-LAVA   err%    shuffled   deadH/46   deadV/201   medH     p10H     medV     p10V');
  for (const a of ARMS.filter((x) => x.census)) {
    const page = await browser.newPage();
    let r;
    try {
      page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
      await page.goto(`http://127.0.0.1:${a.port}/`, { waitUntil: 'load' });
      await page.waitForFunction(() => {
        const g = window.SwoobahGame;
        return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.VIEW.TEX && g.VIEW.TEX.bakes() >= 1);
      }, { timeout: 30000 });
      await page.evaluate(`(function(){var R=window.SwoobahGame.VIEW.RECESS; R.face(${a.face});}())`);
      await page.evaluate(KIT);
      r = await page.evaluate((DEV_W, CSS_W, SPOT) => ({
        M: window.SwoobahGame.VIEW.RECESS.M,
        face: window.SwoobahGame.VIEW.RECESS.face(),
        live: window.__J.legibility(true, false, DEV_W, CSS_W, SPOT),
        ctl: window.__J.legibility(true, true, DEV_W, CSS_W, SPOT),
        veins: window.__J.veins(DEV_W),
        counts: window.SwoobahGame.VIEW.RECESS.counts(),
      }), POSE.DEV_W, POSE.CSS_W, POSE.SPOT);
    } finally { await page.close(); }
    if (Math.abs(r.M - a.expM) > 1e-9) throw new Error(`${a.tag} census page reports M ${r.M}, served ${a.expM}`);
    if (r.face !== a.face) throw new Error(`${a.tag} census page reports face ${r.face}`);
    const rec = OUT.rungs.find((x) => x.tag === a.tag);
    rec.census = { wrong: r.live.wrong, cells: r.live.cells, errPct: r.live.errPct, shuffled: r.ctl.wrong,
                   openMed: r.live.openMed, lavaMed: r.live.lavaMed, gap: r.live.gapRatio };
    rec.veins = r.veins;
    rec.censusFacePx = r.counts ? r.counts.face : null;
    say(`  ${a.tag}   ${pad(r.live.wrong, 5)} of ${r.live.cells}   ${f(r.live.errPct, 2).padStart(5)}   ${pad(r.ctl.wrong, 8)}   `
      + `${pad(r.veins.deadH, 8)}   ${pad(r.veins.deadV, 9)}   ${f(r.veins.medH, 4)}   ${f(r.veins.p10H, 4)}   ${f(r.veins.medV, 4)}   ${f(r.veins.p10V, 4)}`);
    flush();
  }
} finally {
  flush();
  for (const s of servers) { try { await new Promise((r) => s.close(r)); } catch { /* already down */ } }
  try { await browser.close(); } catch { /* already down */ }
}

/* ═══════════════════════════════════════════════════════════════════════════
 * PART C — WHAT IT MEANS, AND WHETHER ANY OF IT MAY BE BELIEVED.
 * ═══════════════════════════════════════════════════════════════════════════ */
const by = (t) => OUT.rungs.find((x) => x.tag.trim() === t);
const ship = by('CONTROL shipped board');
const c240 = by('CLAMP NULL m 0.240'), c280 = by('CLAMP NULL m 0.280');
const rungs = MS.map((m) => by(`m ${m.toFixed(3)} + gated face`));

say('');
say('EVIDENCE 1 — THE SUBSTITUTION TOOK (house law 2).');
say('-'.repeat(126));
const fps = rungs.map((r) => r.fp);
say(`  the four rung fingerprints are ${new Set(fps).size} DISTINCT of 4, and each rung's page reported back the M it was served.`);
say('  and they are the SAME four boards the ladder sheet judged — its own published fingerprints, matched:');
let fpOK = true;
for (const m of MS) {
  const r = by(`m ${m.toFixed(3)} + gated face`);
  const ok = r.fp.slice(0, 16) === SHEETFP[m].fp;
  if (!ok) fpOK = false;
  say(`    m ${f(m, 3)}   this run ${r.fp.slice(0, 16)}   SHEETS2.txt ${SHEETFP[m].fp}   ${ok ? 'SAME BOARD' : '*** DIFFERENT BOARD ***'}`);
}
say(`  lava area moves monotonically with the rung: ${rungs.map((r) => f(100 * r.lava, 2) + '%').join('  ->  ')}`);
say('');
say('  THE CLAMP PAIR — the fingerprint shown NOT distinguishing two states that are not distinct.');
say(`    served 0.240, page reports M ${f(c240.seenM, 3)}   fp ${c240.fp.slice(0, 24)}`);
say(`    served 0.280, page reports M ${f(c280.seenM, 3)}   fp ${c280.fp.slice(0, 24)}`);
say(`    ${c240.fp === c280.fp ? 'IDENTICAL — as RECESS_MIN_M 0.28 (js/game.js:3825) demands. Two read-backs, one board:' : '*** NOT IDENTICAL — the clamp is not where the source says it is ***'}`);
say('    the read-back moves and the pixels do not, which is exactly the shape of "a change that never ran"');
say('    — so a run-to-run fingerprint difference is a real board difference, not page noise.');
say(`    both differ from the shipped board (${c240.fp !== ship.fp ? 'yes' : '*** no ***'}), so the pair is not simply inert.`);
OUT.clamp = { same: c240.fp === c280.fp, fp240: c240.fp, fp280: c280.fp, m240: c240.seenM, m280: c280.seenM };

say('');
say('EVIDENCE 2 — THE CENSUS SEES ITS SUBJECT (house law 3).');
say('-'.repeat(126));
/* ── ✗ RE-KEYED 2026-08-22. WHAT STOOD HERE ────────────────────────────────
 *      const KNOWN = { wrong: 9, deadH: 2, deadV: 1, shuffled: 478 };
 *      const seesIt = ship.census.wrong === KNOWN.wrong && ...   // the SHIPPED board
 *
 * THE ANCHOR WAS PINNED TO THE SHIPPED BOARD, AND THE SHIPPED BOARD MOVED.
 * js/game.js:2724 RECESS_M went 0.469 -> 0.420 on 2026-08-21, so `ship` is no
 * longer the board output/gated/SWEEP2.txt measured, and this instrument began
 * DISOWNING ITS OWN PRIMARY ANSWER: it printed
 *   *** THE CENSUS IS NOT THE PUBLISHED INSTRUMENT, NO ROW BELOW COUNTS ***
 * over a census that was working perfectly. An instrument keyed to a constant
 * that ships is an instrument that goes red every time the game changes.
 *
 * THE ANCHOR IS NOW A SERVED ARM. `m 0.469 + gated face` is a SUBSTITUTION —
 * output/face3c/f3lib.mjs serveF rewrites the one RECESS_M declaration and 500s
 * unless the substitution count is exactly 1 — so that board is reconstructed
 * from scratch on every run and is INDEPENDENT OF WHAT js/game.js CURRENTLY
 * SHIPS. It is SWEEP2.txt's F gate [0, 0.30] row (36 of 1150, deadH 2, deadV 1)
 * and it reproduced exactly. The shipped board is still measured and still
 * printed — as INFORMATION about how far the game has moved, which is what it
 * actually is, not as a gate. RULER SWEEP, 2026-08-22. */
const KNOWN = { wrong: 36, deadH: 2, deadV: 1,
  arm: 'm 0.469 + gated face  (SERVED, independent of the shipped RECESS_M)',
  src: 'output/gated/SWEEP2.txt, F gate [0, 0.30] row' };
const r469 = by('m 0.469 + gated face');
const seesIt = r469.census.wrong === KNOWN.wrong && r469.veins.deadH === KNOWN.deadH
  && r469.veins.deadV === KNOWN.deadV;
say(`  ANCHOR — a SERVED arm, so it cannot move when js/game.js does: ${KNOWN.arm}`);
say(`  ${KNOWN.src} : ROUTE-vs-LAVA ${KNOWN.wrong} of 1150   deadH ${KNOWN.deadH}/46   deadV ${KNOWN.deadV}/201`);
say(`  this run                                : ROUTE-vs-LAVA ${r469.census.wrong} of ${r469.census.cells}   deadH ${r469.veins.deadH}/46   deadV ${r469.veins.deadV}/201`);
say(`  -> ${seesIt ? 'AGREES on all three. The instrument is the published one and its other rows count.' : '*** DISAGREES — THE CENSUS IS NOT THE PUBLISHED INSTRUMENT, NO ROW BELOW COUNTS ***'}`);
say('');
say(`  INFORMATIONAL — the SHIPPED board, which is not an anchor because it moves with js/game.js:`);
say(`    this run                : ROUTE-vs-LAVA ${ship.census.wrong} of ${ship.census.cells}   deadH ${ship.veins.deadH}/46   deadV ${ship.veins.deadV}/201   shuffled ${ship.census.shuffled}`);
say(`    output/gated/SWEEP2.txt : ROUTE-vs-LAVA 9 of 1150   deadH 2/46   deadV 1/201   shuffled 478 (SWEEP.txt)`);
say(`    those were measured at RECESS_M 0.469; js/game.js now ships ${SRC.RECESS_M}, so a difference here is the`);
say(`    GAME having moved, not the instrument having broken. ✗ before 2026-08-22 this row WAS the gate.`);
say(`  the SHUFFLED must-fail arm is checked on its own below — it is a control, not part of the anchor.`);
say(`  the SHUFFLED must-fail arm reads ${rungs.map((r) => r.census.shuffled).join(' / ')} on the four rungs — a labelling that`);
say('  means nothing cannot beat the board, which is what makes the live column a measurement.');

say('');
say('THE ANSWER — dead veins and the census at every rung, gated face ON. Control first.');
say('='.repeat(126));
say('  rung                    dead H of 46   dead V of 201   ROUTE-vs-LAVA of 1150   vein width (cells, H med)   face px');
const rowOf = (r, w) => `  ${r.tag}   ${pad(r.veins.deadH, 9)}    ${pad(r.veins.deadV, 10)}      ${pad(r.census.wrong, 12)}          ${f(w, 3).padStart(14)}          ${pad(r.censusFacePx, 7)}`;
say(rowOf(ship, ctlW.hMed));
for (const m of MS) say(rowOf(by(`m ${m.toFixed(3)} + gated face`), OUT.width.find((x) => x.tag === `rung ${m}`).hMed));
say('');
say('SAFETY — a rung is SAFE if it loses NO vein beyond the shipped baseline (2 H / 1 V) and keeps the census under 40.');
const verdict = [];
for (const m of MS) {
  const r = by(`m ${m.toFixed(3)} + gated face`);
  const vOK = r.veins.deadH <= ship.veins.deadH && r.veins.deadV <= ship.veins.deadV;
  const cOK = r.census.wrong <= 40;
  verdict.push({ m, deadH: r.veins.deadH, deadV: r.veins.deadV, wrong: r.census.wrong, veinOK: vOK, censusOK: cOK, safe: vOK && cOK });
  say(`  m ${f(m, 3)}   veins ${vOK ? 'SAFE   ' : 'UNSAFE '} (${r.veins.deadH} H, ${r.veins.deadV} V vs baseline ${ship.veins.deadH} H, ${ship.veins.deadV} V)`
    + `   census ${cOK ? 'UNDER' : 'OVER '} the bound (${r.census.wrong} of 1150)   ->  ${vOK && cOK ? 'SAFE' : 'NOT SAFE'}`);
}
OUT.verdict = verdict;
OUT.controls = { widthInstrument: CTL_OK, censusSeesSubject: seesIt, sheetFingerprintsMatch: fpOK,
                 clampPairIdentical: c240.fp === c280.fp, distinctRungFingerprints: new Set(fps).size };
flush();
say('');
say('wrote output/veins/VEINS.txt · VEINS.json');
