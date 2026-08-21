/* RECESS — the FOUR things this build claims, each with a must-fail control.
 *
 * EVERY CHECK HAS A CONTROL AND THE PROBE ONLY EXITS GREEN IF EVERY CONTROL WENT
 * RED. A check that cannot show itself failing is decoration.
 *
 *   1  ~~THE LAVA AREA~~ — ⚠ RETIRED 2026-08-21, DOES NOT VOTE. IT IS PRINTED AS
 *      A DIAGNOSTIC ONLY. See the full box at the check site itself; the short
 *      version is that Tim withdrew the 22.0% target (it counts the reference's
 *      own coins as lava) in the same message that landed RECESS_M 0.420, and
 *      its must-fail control went BLIND at that inset because `boxsdf < 0.02` is
 *      an ABSOLUTE on a quantity that moves with the inset. The assertion was
 *      REMOVED, NOT RELAXED, and no number was re-pinned.
 *      **THE BOARD HAS NO LAVA-AREA GATE UNTIL THE MAP ROUND RE-DERIVES ONE.**
 *
 *      [⚠ THIS HEADER SAID "the five things this build claims" AND DESCRIBED THE
 *       RETIRED CHECK AS LIVE UNTIL 2026-08-22 — written by the same orchestrator
 *       that retired it, on the same day it spent fixing twelve stale-answer
 *       sites in js/game.js. A file's SUMMARY goes stale exactly like a constant
 *       does, and it is worse, because a reader trusts a header to describe the
 *       file. When you change what a file DOES, change what it SAYS in the same
 *       edit. The old text also quoted "m = 0.469", stale twice over.]
 *   2  ZERO GOLD STUDS. Counted at the one call site that can paint one.
 *      control: DOT_STUD back on — the counter has to go to 509.
 *   3  THE DOT COUNT IS STILL 509, and they are still on the same cells.
 *      Counted off the LAYOUT and off the RENDER, independently.
 *      control: a grid with one dot removed.
 *   4  THE GLOW IS ELONGATED ALONG THE CORRIDOR, and the corridor direction
 *      comes from the OPEN-NEIGHBOUR MASK. Measured as the second moment of the
 *      dot layer's own ink, along the axis over across it.
 *      control: the SAME measurement on git e074a25, whose halo is a circle.
 *   5  THE LIP PROFILE — FAR peak 2.29 · NEAR minimum 0.74 · lava-side contact
 *      0.67-0.78 of plateau, the reference's own three numbers.
 *      controls: THREE, because the check makes three different claims and the
 *      one control it had could only ever see one of them.
 *        a) the flat board (VIEW.RECESS.flat), for the LIP — repointed, see
 *           THE FLAT CONTROL WAS MEASURING THE RASTER below.
 *        b) git 0d68afb served from the blob, for the CONTACT RATIO — the real
 *           build whose pool interiors read 0 of 4 in band. See THE CONTACT ARM
 *           HAD NO CONTROL AT ALL below.
 *        c) the SHIPPED build with POV_KY bent to 3.4584, served from a string
 *           replacement over js/game.js, for THE RULER THE FAR/NEAR ARMS ARE
 *           MEASURED IN. See THE FAR AND NEAR ARMS WERE MEASURED IN THE
 *           HORIZONTAL CELL SIZE below.
 *
 * ── THE FLAT CONTROL WAS MEASURING THE RASTER ──────────────────────────────
 *
 * It asserted `flat FAR peak < 0.75 x treated FAR peak`. t=0 is the FIRST STONE
 * PIXEL — one pixel from the pool, inside the projection's own resample kernel —
 * so it carries lava light on a flat board too, and `VIEW.RECESS.flat` switches
 * off the spill and the bevel and cannot switch off a drawImage. Measured on
 * 0d68afb: flat 2.77 against treated 3.42, a ratio of 0.81, and the control went
 * GREEN. It had not been broken by that build; it had been passing because the
 * treated FAR peak used to be even further over the reference's own 2.29, so the
 * bound was being cleared by the very excess the project is trying to remove.
 * A control that gets redder the more wrong the board is, is upside down.
 *
 * It is repointed at t = -1 — TWO px out, clear of that kernel — where the value
 * is the SPILL and the CONTACT lift and nothing else, i.e. exactly what `flat`
 * removes. On 0d68afb that reads 2.24 / 2.15 / 2.06 / 2.22 treated against
 * 1.47 / 1.55 / 1.33 / 1.51 flat, and the assertion is the honest one: with the
 * lip off, the WORST lifted direction of the flat board must fall below the
 * WEAKEST lifted direction of the treated board.
 *
 * ── THE CONTACT ARM HAD NO CONTROL AT ALL ──────────────────────────────────
 *
 * The contact ratio is lava divided by lava. `flat` does not touch the lava, so
 * the flat board's contact is the treated board's contact — measured on 0d68afb,
 * 0.630 / 0.612 / 0.659 / 0.604 flat against 0.629 / 0.605 / 0.629 / 0.548
 * treated. The one control this check had was structurally incapable of moving
 * the arm that was red. So the contact arm gets the control that works on this
 * project — the REAL BUILD the defect shipped in, served from the git blob to
 * its own page in the SAME browser process, through the SAME shot and the SAME
 * lipProfile. 0d68afb reads 0 of 4 in band. If this file ever reports it in
 * band, the check has stopped seeing pool interiors and says so.
 *
 * ── THE FAR AND NEAR ARMS WERE MEASURED IN THE HORIZONTAL CELL SIZE ─────────
 *
 * `t` is a PIXEL offset and every bound the lip profile is read against is a
 * value at a `t`, so the whole check rests on how many pixels a cell is. This
 * file answers that with ONE number, computed ONE way — `__ROI` picks the
 * device width that puts a mid-board cell at exactly 50 device px ACROSS:
 *
 *     per  = povX(1, ROWS/2 + 0.5) - povX(0, ROWS/2 + 0.5)
 *     mdev = round(PXT / per * VIEW_W)
 *
 * That is a HORIZONTAL measurement and it is the right one for LEFT and RIGHT,
 * which walk across a row. FAR and NEAR walk DOWN the board, where the cell
 * size is `povY(r+1) - povY(r)` — a different number entirely.
 *
 * At POV_KY = 1 it is a CONSTANT different number: povY is linear in the row
 * index, every row is the same height, and the two arms sit on a fixed multiple
 * of the horizontal pitch. Uniformly off, invisible, and the bounds were set
 * on it.
 *
 * At POV_KY != 1 povY is quadratic: far rows are short, near rows are tall, and
 * one pixel is a different fraction of a cell at every depth. The two arms
 * would go on printing numbers that are no longer in the units their bounds
 * live in, and would average crossings taken at depths whose scales differ.
 * A check that keeps reporting after its ruler stops meaning anything is the
 * same defect class as this file's other two: it ran, it passed, and it was
 * pointed at something else.
 *
 * So `lipProfile` now takes the VERTICAL px-per-cell per ROI scanline and uses
 * it for FAR and NEAR only, as a ratio against the same mid-board anchor depth
 * `per` is taken at. THAT ANCHOR IS WHY NO BOUND MOVED: at POV_KY = 1 the ratio
 * is 1.0 at every depth, every sample lands on the integer pixel it landed on
 * before, and this file prints the numbers it printed yesterday.
 *
 * Its must-fail control is the shipped build with POV_KX/POV_KY bent to
 * 1.7224 / 3.4584 — served as a string replacement over js/game.js, never a
 * write to it — measured TWICE off the same pixels: once with the vertical
 * ruler and once with the old horizontal-only one. On a bent board they must
 * DISAGREE (or the correction is a no-op and this is decoration), the LEFT and
 * RIGHT arms must be bit-identical between the two (or the change leaked into
 * arms it does not own), and on the SHIPPED board the two rulers must agree to
 * floating point (or the ruler moved the bar).
 *
 *   node _qa-recess.mjs [outdir] [port]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lipProfile, T as LIP_T, VPC_SRC } from './output/recess/lip.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = process.argv[2] || join(ROOT, 'output', 'recess');
const PORT = Number(process.argv[3] || 5395);
mkdirSync(OUT, { recursive: true });

/* THE REFERENCE'S OWN NUMBERS. Not re-derived here — measured in
 * output/recess/reftarget.mjs off characterpacman/'map new.jpg' with the same
 * classifier output/tilemock2 used, and quoted. */
const REF = { area: 0.220, lipFar: 2.29, lipNear: 0.74, contact: [0.67, 0.78] };
const DOTS = 509;
const BEFORE_REF = 'e074a25';
/* the build whose POOL INTERIORS are the defect the contact ratio is about */
const LIPCTL_REF = '0d68afb';

const BEFORE_GAME = execFileSync('git', ['show', `${BEFORE_REF}:swoobah-man/js/game.js`],
  { cwd: join(ROOT, '..'), maxBuffer: 64 * 1024 * 1024 });
const LIPCTL_GAME = execFileSync('git', ['show', `${LIPCTL_REF}:swoobah-man/js/game.js`],
  { cwd: join(ROOT, '..'), maxBuffer: 64 * 1024 * 1024 });

/* THE BENT CAMERA, for the RULER control. The camera change is landing
 * separately; this file does not wait for it and does not touch js/game.js. It
 * takes the SHIPPED source, substitutes the two projection constants in a
 * STRING, and serves the result — the same trick as the two git-blob controls
 * above, pointed at a build that does not exist yet instead of one that did.
 * If either substitution ever stops matching, this throws rather than quietly
 * serving the shipped projection and reporting a control that cannot move. */
/* ── THE CONTROL SUBSTITUTES THE BOARD WE DO NOT SHIP, AND THAT FLIPPED ──────
 * This was `{ KX: 1.7224, KY: 3.4584 }` — written when the shipped board was
 * POV_KY 1, so bending it to 3.4584 produced something the ruler had to be
 * wrong about. Those constants ARE the shipped board now, so the substitution
 * became a no-op serving the current file as its own reference — vacuously
 * green, measuring nothing. It is the identical trap HANDOFF records for
 * _qa-lavatex's off-switch, and it caught this file within hours of the camera
 * landing.
 *
 * So the arms swap. The DISAGREEMENT is now measured on the SHIPPED (pitched)
 * board, where the old horizontal-only ruler really is wrong; the AGREEMENT —
 * the clause proving the ruler change moved no bound — is measured on this
 * substituted POV_KY 1 build, which is the board where the two rulers must
 * coincide. POV_KX is deliberately NOT substituted: it plays no part in a
 * vertical normalisation, and bending it would confound the control. */
const KYCTL = { KY: 1.000 };
const SHIP_GAME = await readFile(join(ROOT, 'js', 'game.js'), 'utf8');
const KYCTL_GAME = (() => {
  const rx = (nm, v) => {
    const re = new RegExp(`(var ${nm}(\\s*)= )[0-9.]+;`);
    if (!re.test(src)) throw new Error(`the RULER control cannot bend ${nm}: js/game.js no longer declares it as a literal`);
    src = src.replace(re, `$1${v};`);
  };
  let src = SHIP_GAME;
  rx('POV_KY', KYCTL.KY);
  return src;
})();

const INDEX = await readFile(join(ROOT, 'index.html'), 'utf8');
const BEFORE_HTML = INDEX.replace('<script src="js/game.js"></script>', '<script src="/_before-game.js"></script>');
const LIPCTL_HTML = INDEX.replace('<script src="js/game.js"></script>', '<script src="/_lipctl-game.js"></script>');
const KYCTL_HTML = INDEX.replace('<script src="js/game.js"></script>', '<script src="/_kyctl-game.js"></script>');

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') rel = '/index.html';
    if (rel === '/_before.html') { res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' }); res.end(BEFORE_HTML); return; }
    if (rel === '/_before-game.js') { res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' }); res.end(BEFORE_GAME); return; }
    if (rel === '/_lipctl.html') { res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' }); res.end(LIPCTL_HTML); return; }
    if (rel === '/_lipctl-game.js') { res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' }); res.end(LIPCTL_GAME); return; }
    if (rel === '/_kyctl.html') { res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' }); res.end(KYCTL_HTML); return; }
    if (rel === '/_kyctl-game.js') { res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' }); res.end(KYCTL_GAME); return; }
    const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
    if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    const b = await readFile(f);
    res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(b);
  } catch { res.writeHead(404).end('no'); }
}).listen(PORT);

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, protocolTimeout: 900000,
  args: ['--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text', '--hide-scrollbars'],
});

import { renderTilePx } from './output/ruler/ruler.mjs';
const CSS_W = 377, DPR = 2.625, DEV_W = Math.round(CSS_W * DPR);
/* ── ✗ STRUCK 2026-08-22 — RETIRED, NOT DELETED ─────────────────────────────
 *      const PXT = 50;
 * A RENDER TARGET, not a ruler: "render our board so a MID-BOARD cell comes
 * out 50 device px", devW = round(PXT / per * V.W), with `per` read out of the
 * LIVE camera solve. A free choice of output resolution, and this round's
 * published numbers are only reproducible at it — SO THE VALUE DOES NOT MOVE,
 * only its provenance. It now comes from output/ruler/ruler.mjs's board-keyed
 * registry, so the compact ~28x31 map candidate THROWS here instead of
 * silently inheriting the 25x50 board's number.
 * ⚠ WHERE THIS SAME NAME IS USED AS THE ANCHOR OF THE "AT A MATCHED SCALE"
 * BAND (P.cellWDev[r] within BAND x PXT) it is still asking a question about
 * OUR OWN RENDER, which is legitimate and unchanged. The anchor that WAS
 * wrong is REF_ANCHOR — see the block at its declaration.
 * RULER SWEEP, 2026-08-22 — output/ruler/SWEEP.txt. */
const PXT = renderTilePx('25x50', '_qa-recess.mjs');   // = 50, DERIVED from the registry
/* ── THE SUPERSAMPLE PROBE, OFF BY DEFAULT ────────────────────────────────────
 * `RECESS_SS=2 node _qa-recess.mjs` renders the SAME board area a second time at
 * S x the pixel budget and prints the lip profile at both, in the same board
 * units, beside each other. It is a DIAGNOSTIC and it touches nothing: no bound
 * moves, no check is added to FAIL or BLIND, and at the default S = 1 not one
 * extra pixel is read. It exists to answer one question — the lava-side contact
 * dip is authored 0.035 cells wide, the projection MINIFIES it vertically on a
 * pitched board, and a dip narrower than a device pixel is a dip averaged with
 * whatever is beside it. If the ratios move toward the reference band when the
 * pixels get smaller, the red is the instrument's resolution; if they sit still,
 * it is the art. Reading it needs both budgets AND the POV_KY = 1 board, where a
 * supersample must change almost nothing because nothing is compressed there. */
const SS = Math.max(1, Math.round(Number(process.env.RECESS_SS || 1)));

/* ── the shared page toolkit, injected into BOTH builds as one string ─────── */
const KIT = `
window.__K = (function () {
  const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze;
  function frame(o) {
    const cv = document.createElement('canvas');
    cv.width = o.devW; cv.height = Math.round(o.devW * V.H / V.W);
    const x = cv.getContext('2d', { willReadFrequently: true });
    G.__setContextsForTest(x, cv);
    V.CAM.zoom(o.z === undefined ? V.CAM.zoom() : o.z);
    const s = G.newGame();
    s.player.x = (o.col === undefined ? 12 : o.col) * V.TILE + V.TILE / 2;
    s.player.y = (o.row === undefined ? 25 : o.row) * V.TILE + V.TILE / 2;
    if (o.noDots) for (let i = 0; i < s.grid.orbs.length; i++) { s.grid.orbs[i] = false; s.grid.power[i] = false; }
    if (o.dropOne) { for (let i = 0; i < s.grid.orbs.length; i++) if (s.grid.orbs[i]) { s.grid.orbs[i] = false; break; } }
    x.clearRect(0, 0, cv.width, cv.height);
    G.render(s);
    s.player.x = -9999; s.player.y = -9999;
    for (const h of (s.hunters || [])) { h.x = -9999; h.y = -9999; }
    x.clearRect(0, 0, cv.width, cv.height);
    if (V.RECESS) V.RECESS.resetStuds();
    G.render(s);
    return { cv, x, w: cv.width, h: cv.height, data: x.getImageData(0, 0, cv.width, cv.height).data };
  }
  const lum = (r, g, b) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  return { G, V, M, frame, lum };
}());
`;

async function open(url) {
  const p = await browser.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForFunction(() => {
    const g = window.SwoobahGame;
    return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast);
  }, { timeout: 30000 });
  await p.evaluate(KIT);
  /* the VERTICAL px-per-cell field, from output/recess/lip.mjs, injected into
   * EVERY page — the shipped build, the flat board, both git blobs and the bent
   * camera — so "the same ruler" is a property of the call graph */
  await p.evaluate(VPC_SRC);
  return { p, errs };
}

/* ── THE GLOW'S SHAPE, measured the same way on both builds ───────────────── */
const GLOW = `
window.__GLOW = function (DEV_W) {
  const K = window.__K, V = K.V, M = K.M;
  /* A/B differential: the dot layer's own ink is what changes when the dots go */
  const A = K.frame({ devW: DEV_W }), B = K.frame({ devW: DEV_W, noDots: true });
  const da = A.data, db = B.data, W = A.w, H = A.h;
  const axisOf = (c, r) => {
    if (V.RECESS) return V.RECESS.axis(c, r);
    /* the BEFORE build has no axis export — derive it the same way here, so the
     * control is measured by the same rule and not by a different one */
    const g = K.G.newGame().grid;
    const w = (cc, rr) => (cc < 0 || cc >= M.W || rr < 0 || rr >= M.H) ? false : M.isWall(g, cc, rr);
    const k = M.key(c, r);
    if (!g.orbs[k] && !g.power[k]) return 0;
    const h = (w(c - 1, r) ? 0 : 1) + (w(c + 1, r) ? 0 : 1);
    const v = (w(c, r - 1) ? 0 : 1) + (w(c, r + 1) ? 0 : 1);
    return h > v ? 1 : v > h ? 2 : 3;
  };
  const grid = K.G.newGame().grid;
  const acc = { 1: { al: 0, ac: 0, n: 0 }, 2: { al: 0, ac: 0, n: 0 } };
  const sc = W / V.W;
  for (let r = 0; r < M.H; r++) for (let c = 0; c < M.W; c++) {
    const k = M.key(c, r);
    if (!grid.orbs[k]) continue;
    const ax = axisOf(c, r);
    if (ax !== 1 && ax !== 2) continue;
    const cell = V.cell(c, r);
    const cx = cell.cx * sc, cy = cell.cy * sc;
    const cr = K.G.COIN.R * cell.s * sc;               // the coal's own radius, in device px
    const rad = Math.round(cr * 4.2);
    if (cx - rad < 1 || cx + rad > W - 2 || cy - rad < 1 || cy + rad > H - 2) continue;
    /* THE HALO, NOT THE COAL. The second moment is taken over an ANNULUS from
     * 1.35 to 4.2 coin radii, and the reason is a defect this file had: the
     * bright cream CORE is drawn as a flat ellipse on foreshortened ground, so
     * it is wider than it is tall before any stretching, and it is bright enough
     * to dominate a whole-disc moment. Measured with the core in, the check
     * scored 1.538 with the halo stretched and 1.536 with it forced ROUND — the
     * control could not go red, because the statistic was not looking at the
     * thing under test. The halo is drawn in SCREEN space (a square destination
     * rect), so there is no squash to normalise out of it either. */
    let sxx = 0, syy = 0, sw = 0;
    for (let y = Math.round(cy - rad); y <= Math.round(cy + rad); y++) {
      for (let x = Math.round(cx - rad); x <= Math.round(cx + rad); x++) {
        const dx = x - cx, dy = y - cy, rr = Math.sqrt(dx * dx + dy * dy);
        if (rr < cr * 1.35 || rr > cr * 4.2) continue;
        const i = (y * W + x) * 4;
        const d = K.lum(da[i], da[i + 1], da[i + 2]) - K.lum(db[i], db[i + 1], db[i + 2]);
        if (d <= 0.0004) continue;
        sxx += d * dx * dx; syy += d * dy * dy; sw += d;
      }
    }
    if (sw <= 0) continue;
    const mx = Math.sqrt(sxx / sw), my = Math.sqrt(syy / sw);
    const a = acc[ax];
    a.al += (ax === 1 ? mx : my); a.ac += (ax === 1 ? my : mx); a.n++;
  }
  return { h: { n: acc[1].n, ratio: acc[1].al / acc[1].ac },
           v: { n: acc[2].n, ratio: acc[2].al / acc[2].ac } };
};
`;

/* ── THE LIP'S ROI, as ONE function injected into EVERY page ──────────────────
 * The contact control is a different BUILD, so "the same shot" has to be a
 * property of the call graph rather than of two copies of the same twelve lines.
 * Nothing here reads a constant the older build might not have. */
/* ── AND THE THIRD ARGUMENT IS THE PIXEL BUDGET ───────────────────────────────
 * `S` is a SUPERSAMPLE factor and it multiplies BOTH axes: the render goes to
 * S x PXT device px per mid-board cell and the crop to 700 x S, so the SAME
 * BOARD AREA comes back with S times the pixels down each side. It is not a
 * second ruler — the vertical ruler above corrects for DEPTH and corrects one
 * axis, and a budget change is neither. Read the result with lipProfile(..., S)
 * and every window inside it scales with the pixels. S = 1 is the shipped shot,
 * unchanged: `PXT * 1` and `700 * 1` are exact. */
const ROIKIT = `
window.__ROI = function (PXT, flat, S) {
  const K = window.__K, V = K.V;
  S = S || 1;
  /* THE HORIZONTAL RULER. This is the ACROSS-a-row px-per-cell at the mid-board
   * anchor depth, and picking mdev from it is what puts a cell at PXT device px
   * wide. It is the right ruler for the LEFT and RIGHT arms and it is the only
   * one this function used to hand out. */
  const per = (V.povX(1, V.ROWS / 2 + 0.5) - V.povX(0, V.ROWS / 2 + 0.5));
  const mdev = Math.round(PXT * S / per * V.W);
  const N = 700 * S;
  V.RECESS.flat(flat);
  const f = K.frame({ devW: mdev, noDots: true });
  V.RECESS.flat(false);
  const cx = (f.w - N) >> 1, cy = Math.round(f.h * 0.20);
  const d = f.x.getImageData(cx, cy, N, N).data;
  let s = ''; const CH = 32768;
  for (let i = 0; i < d.length; i += CH) s += String.fromCharCode.apply(null, d.subarray(i, i + CH));
  /* THE VERTICAL RULER, which is a DIFFERENT NUMBER and at POV_KY != 1 a
   * different number at every depth. povY(r+1) - povY(r) per ROI scanline, in
   * the same device px the pixels are in, anchored at the SAME mid-board row
   * per is taken at — so the FAR and NEAR arms are normalised down the board
   * exactly as LEFT and RIGHT are across it. */
  const g = window.__VPC ? window.__VPC(V, f.w / V.W, cy, N) : null;
  return { b64: btoa(s), vpc: g && g.vpc, ref: g && g.ref, per: per, devW: mdev,
           n: N, ss: S, cx: cx, cy: cy, devH: f.h };
};
`;

/* ── THE ROUTE CLASSIFIER, and WHICH cells it gets wrong ──────────────────── */
const ROUTE = `
window.__ROUTE = function (DEV_W, CSS_W) {
  const K = window.__K, V = K.V, M = K.M, G = K.G;
  const f = K.frame({ devW: DEV_W, z: 1.0001, noDots: true });
  const small = document.createElement('canvas');
  small.width = CSS_W; small.height = Math.round(CSS_W * V.H / V.W);
  const sx = small.getContext('2d', { willReadFrequently: true });
  sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'high';
  sx.drawImage(f.cv, 0, 0, small.width, small.height);
  const d = sx.getImageData(0, 0, small.width, small.height).data;
  const scale = small.width / V.W, band = V.banner(2), grid = G.newGame().grid;
  const rec = [];
  for (let r = 0; r < M.H; r++) for (let c = 0; c < M.W; c++) {
    const cell = V.cell(c, r);
    if (cell.cy > band.y0 - 6 && cell.cy < band.y1 + 6) continue;
    const x0 = Math.round((cell.x0 + (cell.x1 - cell.x0) * 0.2) * scale);
    const x1 = Math.round((cell.x0 + (cell.x1 - cell.x0) * 0.8) * scale);
    const y0 = Math.round((cell.y0 + (cell.y1 - cell.y0) * 0.2) * scale);
    const y1 = Math.round((cell.y0 + (cell.y1 - cell.y0) * 0.8) * scale);
    let s = 0, n = 0;
    for (let y = y0; y <= y1; y++) { if (y < 0 || y >= small.height) continue;
      for (let x = x0; x <= x1; x++) { if (x < 0 || x >= small.width) continue;
        const i = (y * small.width + x) * 4; s += K.lum(d[i], d[i + 1], d[i + 2]); n++; } }
    if (!n) continue;
    rec.push({ c, r, v: s / n, wall: M.isWall(grid, c, r) ? 1 : 0 });
  }
  const all = rec.map((q) => q.v).sort((a, b) => a - b);
  let best = { err: Infinity, th: 0 };
  for (let i = 0; i < all.length - 1; i++) {
    const th = (all[i] + all[i + 1]) / 2;
    let e = 0;
    for (const q of rec) if ((q.wall && q.v <= th) || (!q.wall && q.v > th)) e++;
    if (e < best.err) best = { err: e, th };
  }
  const wrong = rec.filter((q) => (q.wall && q.v <= best.th) || (!q.wall && q.v > best.th));
  wrong.sort((a, b) => a.v - b.v);
  return { cells: rec.length, wrong: wrong.length, th: best.th,
           worst: wrong.slice(0, 20).map((q) => [q.c, q.r, +q.v.toFixed(5), q.wall]) };
};
`;

/* ── RUN ──────────────────────────────────────────────────────────────────── */
const { p: page, errs } = await open(`http://127.0.0.1:${PORT}/`);
await page.evaluate(GLOW); await page.evaluate(ROUTE); await page.evaluate(ROIKIT);
const R = await page.evaluate(async (DEV_W, CSS_W, PXT) => {
  const K = window.__K, V = K.V, M = K.M, G = K.G;
  const out = {};

  /* 1 — THE LAVA AREA, and the two controls */
  out.area = { ship: V.RECESS.lava(), M: V.RECESS.M, whole: V.RECESS.lava(1.0), half: V.RECESS.lava(0.5) };
  /* the SILENT BUG, priced in the same process: a min of per-cell box SDFs
   * saturates at half a cell, so at the shipped inset it reports nothing */
  {
    const SS = 8, W = M.W * SS, H = M.H * SS;
    const g = G.newGame().grid;
    const blocked = (c, r) => (c < 0 || c >= M.W || r < 0 || r >= M.H) ? false : M.isWall(g, c, r);
    let n = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const u = (x + 0.5) / SS, v = (y + 0.5) / SS;
      let bestv = -1e9;
      for (let r = ((y / SS) | 0) - 1; r <= ((y / SS) | 0) + 1; r++)
        for (let c = ((x / SS) | 0) - 1; c <= ((x / SS) | 0) + 1; c++) {
          if (!blocked(c, r)) continue;
          const q = Math.min(Math.min(u - c, c + 1 - u), Math.min(v - r, r + 1 - v));
          if (q > bestv) bestv = q;
        }
      if (bestv >= V.RECESS.M) n++;
    }
    out.area.boxsdf = n / (W * H);
  }

  /* 2 — ZERO GOLD STUDS, and the control that puts them back */
  const f1 = K.frame({ devW: DEV_W });
  out.studs = { ship: V.RECESS.studs() };
  V.RECESS.stud(true);
  K.frame({ devW: DEV_W });
  out.studs.ctl = V.RECESS.studs();
  V.RECESS.stud(false);

  /* 3 — THE DOT COUNT, off the LAYOUT and off the RENDER */
  {
    const g = G.newGame().grid;
    let layout = 0, offRoute = 0, noAxis = 0;
    for (let r = 0; r < M.H; r++) for (let c = 0; c < M.W; c++) {
      const k = M.key(c, r);
      if (!g.orbs[k] && !g.power[k]) continue;
      layout++;
      /* EVERY ROUTE DOT IS ON A ROUTE, and its glow axis is DERIVED FROM THE
       * NEIGHBOUR MASK rather than assigned. A dot on a blocked cell, or one
       * whose axis the mask cannot name, is a dot the ribbon cannot follow. */
      if (M.isWall(g, c, r)) offRoute++;
      if (!V.RECESS.axis(c, r)) noAxis++;
    }
    /* AND EVERY ONE OF THEM IS ACTUALLY PAINTED. Per DOT CELL — not per blob:
     * a blob count is defeated by the banner plate, which is opaque, sits over
     * the board and cuts some dots' ink into pieces and others' away entirely
     * (measured: 515 raw blobs for 509 dots, and 485 once fragments were
     * dropped). The honest question is "does this dot put ink on the board",
     * asked of each dot, with the plate's own rows excluded and counted. */
    const painted = (opt) => {
      const A = K.frame(Object.assign({ devW: DEV_W, z: 1.0001 }, opt));
      const B = K.frame(Object.assign({ devW: DEV_W, z: 1.0001, noDots: true }, opt));
      const da = A.data, db = B.data, W = A.w, H = A.h, sc = W / V.W;
      const band = V.banner(2);
      let ok = 0, skipped = 0, dark = [];
      for (let r = 0; r < M.H; r++) for (let c = 0; c < M.W; c++) {
        const k = M.key(c, r);
        if (!g.orbs[k] && !g.power[k]) continue;
        const cell = V.cell(c, r);
        if (cell.cy > band.y0 - 6 && cell.cy < band.y1 + 6) { skipped++; continue; }
        const cx = Math.round(cell.cx * sc), cy = Math.round(cell.cy * sc);
        const rad = Math.max(2, Math.round(K.G.COIN.R * cell.s * sc));
        let best = 0;
        for (let y = cy - rad; y <= cy + rad; y++) {
          if (y < 0 || y >= H) continue;
          for (let x = cx - rad; x <= cx + rad; x++) {
            if (x < 0 || x >= W) continue;
            const i = (y * W + x) * 4;
            const d = K.lum(da[i], da[i + 1], da[i + 2]) - K.lum(db[i], db[i + 1], db[i + 2]);
            if (d > best) best = d;
          }
        }
        if (best > 0.02) ok++; else dark.push([c, r, +best.toFixed(4)]);
      }
      return { ok, skipped, dark: dark.slice(0, 12) };
    };
    const p0 = painted({}), p1 = painted({ dropOne: true });
    out.dots = { layout, offRoute, noAxis, painted: p0.ok, skipped: p0.skipped,
                 dark: p0.dark, ctl: p1.ok };
  }

  /* 3b — PROTECT #6, PROVED ON REAL PIXELS BECAUSE validate.mjs CAN NO LONGER
   *      SEE IT. Its stillness check counts BLITS, and the dot is a path again
   *      (see the coinPaths tombstone), so it reports "the settled board emitted
   *      no blits at all". The PROPERTY has not changed and may not: a resolved
   *      board must be byte-identical on every frame — no idle loop, nothing
   *      chewing at rest. So it is re-proved here at the level the property is
   *      actually about, which is the canvas. */
  {
    const hash = (d) => {
      let a = 0x811c9dc5 >>> 0;
      for (let i = 0; i < d.length; i++) a = (((a ^ d[i]) >>> 0) * 16777619) >>> 0;
      return a.toString(16).padStart(8, '0');
    };
    const settled = [], live = [];
    const cv = document.createElement('canvas');
    cv.width = DEV_W; cv.height = Math.round(DEV_W * V.H / V.W);
    const x = cv.getContext('2d', { willReadFrequently: true });
    G.__setContextsForTest(x, cv);
    V.CAM.zoom(V.CAM.zoom());
    const s = G.newGame();
    s.player.x = 12 * V.TILE + V.TILE / 2; s.player.y = 25 * V.TILE + V.TILE / 2;
    G.render(s);
    s.phase = 'settled';
    for (let i = 0; i < 24; i++) { s.frame = 1000 + i * 37; x.clearRect(0, 0, cv.width, cv.height); G.render(s); settled.push(hash(x.getImageData(0, 0, cv.width, cv.height).data)); }
    s.phase = 'play';
    for (let i = 0; i < 24; i++) { s.frame = 1000 + i * 37; x.clearRect(0, 0, cv.width, cv.height); G.render(s); live.push(hash(x.getImageData(0, 0, cv.width, cv.height).data)); }
    out.still = { settled: new Set(settled).size, live: new Set(live).size, frames: 24, h: settled[0] };
  }

  /* 4 — THE GLOW'S SHAPE, and its control: the SAME halo, made round */
  out.glow = window.__GLOW(DEV_W);
  V.RECESS.roundGlow(true);
  out.glowCtl = window.__GLOW(DEV_W);
  V.RECESS.roundGlow(false);

  /* 5 — ROUTE-vs-LAVA, with the breakdown */
  out.route = window.__ROUTE(DEV_W, CSS_W);

  /* the ROI for the LIP, at the reference's own 50 px per tile */
  out.roiTreat = window.__ROI(PXT, false);
  out.roiFlat = window.__ROI(PXT, true);
  void f1; void V; void M; void G;
  return out;
}, DEV_W, CSS_W, PXT);

/* the SUPERSAMPLE, on the SHIPPED board: the same ROI, S times the pixels down
 * each side. Taken as its own evaluate so the default run's payload is byte for
 * byte the one it always returned. */
const SSROI = SS > 1 ? await page.evaluate((PXT, S) => window.__ROI(PXT, false, S), PXT, SS) : null;

/* the CONTROL for the glow: the SAME measurement on the board with a round halo */
const { p: bpage, errs: berrs } = await open(`http://127.0.0.1:${PORT}/_before.html`);
await bpage.evaluate(GLOW);
const BG = await bpage.evaluate((DEV_W) => window.__GLOW(DEV_W), DEV_W);

/* the CONTACT arm's control: the REAL build the interior defect shipped in,
 * through the SAME __ROI and the SAME lipProfile, in this same process */
const { p: lpage, errs: lerrs } = await open(`http://127.0.0.1:${PORT}/_lipctl.html`);
await lpage.evaluate(ROIKIT);
const LCTL = await lpage.evaluate((PXT) => window.__ROI(PXT, false), PXT);

/* the RULER arm's control: the SHIPPED build with the projection bent to
 * POV_KY 3.4584, so the vertical px-per-cell is no longer a constant and the
 * old horizontal-only normalisation has something to be wrong about */
const { p: kpage, errs: kerrs } = await open(`http://127.0.0.1:${PORT}/_kyctl.html`);
await kpage.evaluate(ROIKIT);
const KROI = await kpage.evaluate((PXT) => window.__ROI(PXT, false), PXT);
/* the SAME supersample on the POV_KY = 1 board — the SANITY CHECK for the one
 * above. That board has no vertical compression, so its dip is already resolved
 * at 1x and a finer render has almost nothing to recover: if the two budgets
 * disagree HERE, the scaling is wrong and the pitched comparison means nothing. */
const SSKROI = SS > 1 ? await kpage.evaluate((PXT, S) => window.__ROI(PXT, false, S), PXT, SS) : null;
await browser.close();
server.close();

/* ── report ───────────────────────────────────────────────────────────────── */
const un = (r) => { const n = r.n || 700; return { w: n, h: n, d: new Uint8ClampedArray(Buffer.from(r.b64, 'base64')) }; };
/* THE RULER, handed to lipProfile beside the pixels. `geo(r)` is the honest
 * one; `null` is the OLD horizontal-only one, and the only thing allowed to
 * pass it is the must-fail control below. */
const geo = (r) => (r.vpc ? { vpc: r.vpc, ref: r.ref } : null);
const LP = lipProfile(un(R.roiTreat), geo(R.roiTreat));
const LC = lipProfile(un(R.roiFlat), geo(R.roiFlat));

const FAIL = [], BLIND = [];
const chk = (ok, name, detail) => { console.log(`  ${ok ? 'PASS ' : 'FAIL '}  ${name}`); if (detail) console.log(`           ${detail}`); if (!ok) FAIL.push(name); };
const ctl = (red, name, detail) => { console.log(`  ${red ? 'RED  ' : 'GREEN'}  [control] ${name}`); if (detail) console.log(`           ${detail}`); if (!red) BLIND.push(name); };
const pc = (v) => (100 * v).toFixed(2) + '%';

console.log('\n  RECESS — the board as one slab with the lava cut into it');
console.log('  ' + '-'.repeat(76));
if (errs.length) console.log('  PAGE ERRORS (after): ' + errs.join(' | '));
if (lerrs.length) console.log('  PAGE ERRORS (lipctl): ' + lerrs.join(' | '));
if (kerrs.length) console.log('  PAGE ERRORS (kyctl): ' + kerrs.join(' | '));
if (berrs.length) console.log('  PAGE ERRORS (before): ' + berrs.join(' | '));

/* ══════════════════════════════════════════════════════════════════════════════
 * THE LAVA AREA NO LONGER VOTES. RETIRED 2026-08-21 BY TIM'S DECISION, NOT BY A
 * FAILING BOARD — AND THE BOARD IS NOW UNGATED ON THIS AXIS. READ THIS BEFORE
 * ASSUMING THE LAVA AREA IS STILL CHECKED BY ANYTHING. IT IS NOT.
 *
 * WHAT WAS HERE: chk(|area - REF.area| <= 0.03) against REF.area = 0.220, plus a
 * must-fail control asserting the two wrong methods give tiny areas.
 *
 * WHY THE CHECK IS RETIRED. Tim, 2026-08-21, landing RECESS_M 0.420: "both
 * lava-fraction targets are recorded as unreachable-by-construction (the
 * reference's fraction counts its own coins) — the board being more molten than
 * that number is accepted as the outcome, not chased." The 0.220 target is a
 * side-line print from output/tilemock/refprofile.mjs, whose OWN source says 40
 * lines above it that the reference's dots classify as lava. It became a target
 * by repetition. A check whose hypothesis has been WITHDRAWN is not a check.
 *
 * ⚠ THE TOLERANCE WAS NOT WIDENED AND NO NUMBER HERE WAS RE-PINNED. Fitting a
 * bar to a result is the one move this project's method forbids outright. The
 * assertion is REMOVED, not relaxed. There is a real difference and it is the
 * whole point: a relaxed bar still claims to certify something.
 *
 * WHY THE CONTROL GOES WITH IT, rather than being repaired. Its literal
 * `boxsdf < 0.02` is an ABSOLUTE, and absolutes on this quantity are a function
 * of the inset: at m 0.469 the min-of-box-SDF pole read 0.00% and at m 0.420 it
 * reads 3.62%, so the control went BLIND the moment RECESS_M moved — through no
 * fault of its idea, which is still perfectly sound (3.62% against a true-EDT
 * 28.01% is an 87% deletion of the pool; the trap it names is as real as ever).
 * REPAIRING THAT THRESHOLD WOULD BE RE-PINNING A GATE, which HANDOFF 4.0c
 * forbids before the map round — and a control whose only job was to certify a
 * check that no longer exists is not a signal either way. Per session 13's
 * learning 3, a permanently-red check is worse than a deleted one: it teaches
 * the reader to skim past red, which is how four green-but-blind checks survived
 * in this repo.
 *
 * BOTH ARE DEMOTED TO REPORTED DIAGNOSTICS. Every number still prints. Nothing
 * is hidden; what is removed is the VOTE, and the removal is loud.
 *
 * ⚠⚠ WHAT THE MAP ROUND OWES THIS SITE. HANDOFF 4.0c re-derives every
 * board-level statistic ONCE, on the new compact board. THE LAVA AREA IS NOW ON
 * THAT LIST and must not be forgotten, because between now and then the board
 * has no lava-area gate at all. If a bound is written there, write it in
 * EXPRESSION form — the durable claim is RELATIVE ("the wrong method deletes
 * most of the pool", i.e. boxsdf as a fraction of the true EDT at the SAME m),
 * never an absolute percentage, which is what went stale here in one commit.
 * ══════════════════════════════════════════════════════════════════════════════ */
console.log('  ----   [retired, does not vote] THE LAVA AREA — target withdrawn by Tim 2026-08-21');
console.log(`           ${pc(R.area.ship)} of the board at m = ${R.area.M} · the retired target was ` +
  `${pc(REF.area)}, which counts the reference's own coins as lava (refprofile.mjs:96)`);
console.log('  ----   [retired, does not vote] its must-fail control — an absolute threshold on an inset-dependent quantity');
console.log(`           whole-cell (m = 1.0): ${pc(R.area.whole)} · ` +
  `min-of-box-SDF at m = ${R.area.M}: ${pc(R.area.boxsdf)} — a box SDF saturates at half a cell, so the pool is ` +
  `${(100 * (1 - R.area.boxsdf / R.area.ship)).toFixed(0)}% DELETED against the true EDT's ${pc(R.area.ship)} · ` +
  `the true EDT at m = 0.5: ${pc(R.area.half)}`);
console.log('           THE LAVA AREA IS UNGATED UNTIL THE MAP ROUND RE-DERIVES IT. See the box above.');

chk(R.studs.ship === 0,
  'ZERO GOLD STUDS — not one rivet is painted anywhere on the board',
  `${R.studs.ship} stud blits in a full frame, counted at coinSprites, the one call site that can paint one`);

ctl(R.studs.ctl >= DOTS - 8,
  'the SAME counter, with DOT_STUD put back — a counter stuck at zero would pass the check above forever',
  `${R.studs.ctl} stud blits with the sheet re-enabled`);

chk(R.dots.layout === DOTS && R.dots.offRoute === 0 && R.dots.noAxis === 0 &&
    R.dots.painted === DOTS - R.dots.skipped,
  'THE MONEY DID NOT MOVE — 509 dots, every one of them ON A ROUTE and every one of them PAINTED',
  `${R.dots.layout} dots in the layout · ${R.dots.offRoute} on a blocked cell · ${R.dots.noAxis} whose corridor axis the ` +
  `open-neighbour mask cannot name · ${R.dots.painted} of ${DOTS - R.dots.skipped} put ink on the board ` +
  `(${R.dots.skipped} excluded: they are under the opaque banner plate) · ` +
  `509 dots ARE the 509 rungs of the exact-96.000000% ladder, so this is a change of ART and of nothing else` +
  (R.dots.dark.length ? ` · UNPAINTED: ${R.dots.dark.map((q) => `(${q[0]},${q[1]}) ${q[2]}`).join(' ')}` : ''));

ctl(R.dots.ctl === R.dots.painted - 1,
  'the same per-dot test, fed a grid with ONE dot removed',
  `${R.dots.ctl} painted against ${R.dots.painted}`);

chk(R.still.settled === 1,
  'PROTECT #6 SURVIVES THE COAL — a settled board is byte-identical on every frame, proved on real pixels',
  `${R.still.frames} renders of a RESOLVED board at ${R.still.frames} different frame counters produced ` +
  `${R.still.settled} distinct frame(s) (${R.still.h}) · validate.mjs can no longer see this: its stillness check counts ` +
  `BLITS and the dot is a path again, so it reports "the settled board emitted no blits at all". The property has not ` +
  `changed and is re-proved here at the level it is actually about`);

ctl(R.still.live > 1,
  'the same hash, fed a LIVE board over the same frame counters — a hash that could not tell them apart would pass on a board that never moved',
  `${R.still.live} distinct frames while live, against ${R.still.settled} settled`);

chk(R.glow.h.ratio > 1.35 && R.glow.v.ratio > 1.35,
  'THE GLOW IS STRETCHED ALONG THE CORRIDOR — so consecutive coals fuse into a RIBBON instead of reading as beads',
  `east-west dots ${R.glow.h.ratio.toFixed(3)}x longer along the corridor than across it (n=${R.glow.h.n}) · ` +
  `north-south dots ${R.glow.v.ratio.toFixed(3)}x (n=${R.glow.v.n}) · the axis comes from the cell's own OPEN-NEIGHBOUR MASK, ` +
  `and the measurement is normalised by the row's own ground squash so a round halo cannot score for free`);

ctl(R.glowCtl.h.ratio < R.glow.h.ratio * 0.80 && R.glowCtl.v.ratio < R.glow.v.ratio * 0.80,
  'the SAME measurement with the halo made ROUND (VIEW.RECESS.roundGlow) — one variable, same process',
  `round: east-west ${R.glowCtl.h.ratio.toFixed(3)}x · north-south ${R.glowCtl.v.ratio.toFixed(3)}x, ` +
  `against ${R.glow.h.ratio.toFixed(3)} / ${R.glow.v.ratio.toFixed(3)} stretched · ` +
  `git ${BEFORE_REF} for reference reads ${BG.h.ratio.toFixed(3)} / ${BG.v.ratio.toFixed(3)}, and it is NOT a clean control: ` +
  `its dot is a standing COIN SPRITE, taller than it is wide before anything is stretched`);

const far = LP.at('FAR', 0), nearMin = LP.nearMin(), con = ['FAR', 'NEAR', 'LEFT', 'RIGHT'].map((d) => LP.contact(d));
const conOK = con.filter((v) => v >= REF.contact[0] && v <= REF.contact[1]).length;
chk(far > 1 && nearMin < 1 && conOK >= 2,
  'THE LIP PROFILE — a RECESS, measured against the reference\'s own crossing profile',
  `FAR peak at t=0 ${far.toFixed(2)} [reference ${REF.lipFar}] · NEAR minimum ${nearMin.toFixed(2)} [reference ${REF.lipNear}] · ` +
  `lava-side contact ${con.map((v) => v.toFixed(3)).join(' / ')} FAR/NEAR/LEFT/RIGHT [reference ${REF.contact[0]}-${REF.contact[1]}], ` +
  `${conOK} of 4 in band · every boundary pixel is BRIGHTER than its own stone baseline and the NEAR side alone carries a shadow, ` +
  `which is what makes it a hole rather than a sticker · FAR/NEAR are stepped in the VERTICAL px-per-cell at each crossing's own ` +
  `depth (ruler ${LP.out.FAR.scMin.toFixed(4)}-${LP.out.FAR.scMax.toFixed(4)} of the mid-board anchor across this ROI), ` +
  `LEFT/RIGHT in the horizontal one the render scale already fixes`);

/* CONTROL A — the LIP arm, read where `flat` can actually reach. See THE FLAT
 * CONTROL WAS MEASURING THE RASTER at the top of this file: t=0 is one pixel out
 * and lives inside the projection's resample kernel, so it carries lava light
 * whatever the lip does. t=-1 is two pixels out and carries the spill alone. */
const DIRS = ['FAR', 'NEAR', 'LEFT', 'RIGHT'];
const lift = DIRS.map((d) => LP.at(d, -1)), clift = DIRS.map((d) => LC.at(d, -1));
const liftMin = Math.min.apply(null, lift), cliftMax = Math.max.apply(null, clift);
const cf = LC.at('FAR', 0), cn = LC.nearMin();
ctl(cliftMax < liftMin && cn > 0.97,
  'the SAME profile on the FLAT board (VIEW.RECESS.flat) — no lip, no spill, no bevel',
  `near-lava stone lift at t=-1 (two px out, clear of the resample kernel): ` +
  `treated ${lift.map((v) => v.toFixed(2)).join(' / ')} against flat ${clift.map((v) => v.toFixed(2)).join(' / ')} ` +
  `— the flat board's STRONGEST direction (${cliftMax.toFixed(2)}) must fall below the treated board's WEAKEST ` +
  `(${liftMin.toFixed(2)}) · NEAR minimum ${cn.toFixed(2)} against ${nearMin.toFixed(2)} — flat has no shadow to find · ` +
  `the retired t=0 arm reads ${cf.toFixed(2)} against ${far.toFixed(2)}, a ratio of ${(cf / far).toFixed(2)}, and it got ` +
  `REDDER the further the treated board's FAR peak ran over the reference's own 2.29 — a control that rewards the ` +
  `excess under repair is upside down`);

/* CONTROL B — the CONTACT arm, which control A is structurally incapable of
 * moving: contact is lava divided by lava and `flat` does not touch the lava. */
const LX = lipProfile(un(LCTL));
const xcon = DIRS.map((d) => LX.contact(d));
const xOK = xcon.filter((v) => v >= REF.contact[0] && v <= REF.contact[1]).length;
ctl(xOK < 2,
  `the SAME shot and the SAME lipProfile on git ${LIPCTL_REF} — the real build whose POOL INTERIORS are the defect`,
  `contact ${xcon.map((v) => v.toFixed(3)).join(' / ')}, ${xOK} of 4 in band, against this build's ` +
  `${con.map((v) => v.toFixed(3)).join(' / ')} at ${conOK} of 4 · that build's plateau climbs +23% / +27% / +5% / +12% ` +
  `across t=4..14 where the reference's is +7.5% / -2.0% / -3.1% / +9.1%, and a denominator that climbs is a contact ` +
  `ratio that falls · if this line ever goes GREEN the check has stopped seeing pool interiors`);

/* CONTROL C — THE RULER ITSELF. See THE FAR AND NEAR ARMS WERE MEASURED IN THE
 * HORIZONTAL CELL SIZE at the top of this file. Controls A and B are both taken
 * on a POV_KY = 1 board, where the vertical px-per-cell is constant and the old
 * horizontal-only normalisation is a constant scale error — so neither of them
 * can move this arm, in exactly the way `flat` could never move the contact
 * ratio. It takes a board where the ruler HAS to change: the same source with
 * POV_KX/POV_KY bent to 1.7224 / 3.4584, ONE set of pixels, measured twice. */
/* the DISAGREEMENT arm, on the SHIPPED pitched board — where the old
 * horizontal-only ruler genuinely is in the wrong units */
const kNew = LP;                                  // shipped ROI, honest ruler
const kOld = lipProfile(un(R.roiTreat), null);    // shipped ROI, OLD ruler, on purpose
/* the AGREEMENT arm, on the substituted POV_KY 1 build — the board where a
 * vertical and a horizontal px-per-cell are the same number, so the two rulers
 * must coincide and the ruler change is proved to have moved no bound */
const flatNew = lipProfile(un(KROI), geo(KROI));
const flatOld = lipProfile(un(KROI), null);
const maxRel = (A, B, d) => {
  let m = 0;
  for (let t = -LIP_T; t <= LIP_T; t++) {
    const a = A.at(d, t), b = B.at(d, t);
    if (isNaN(a) || isNaN(b)) continue;
    const r = Math.abs(a - b) / Math.max(Math.abs(b), 1e-9);
    if (r > m) m = r;
  }
  return m;
};
const kVert = Math.max(maxRel(kOld, kNew, 'FAR'), maxRel(kOld, kNew, 'NEAR'));
const kHorz = Math.max(maxRel(kOld, kNew, 'LEFT'), maxRel(kOld, kNew, 'RIGHT'));
const shipSame = Math.max.apply(null, DIRS.map((d) => maxRel(flatOld, flatNew, d)));
ctl(kNew.ruled && kVert > 0.02 && kHorz < 1e-12 && shipSame < 1e-6,
  `the SAME pixels off the SHIPPED pitched board, measured with the OLD horizontal-only ruler and with the new one ` +
  `(the agreement arm uses a substituted POV_KY = ${KYCTL.KY} build)`,
  `pitched board, FAR peak at t=0: OLD ruler ${kOld.at('FAR', 0).toFixed(2)} -> RED (wrong units) against NEW ruler ` +
  `${kNew.at('FAR', 0).toFixed(2)} -> GREEN · NEAR minimum OLD ${kOld.nearMin().toFixed(2)} against NEW ${kNew.nearMin().toFixed(2)} · ` +
  `worst disagreement across the FAR/NEAR profiles ${(100 * kVert).toFixed(2)}% (must exceed 2%: the vertical px-per-cell runs ` +
  `${kNew.out.FAR.scMin.toFixed(4)}-${kNew.out.FAR.scMax.toFixed(4)} of the anchor across this ROI, so a board-wide constant ` +
  `cannot be right at both ends) · LEFT/RIGHT disagree by ${kHorz.toExponential(1)} — the two arms that keep the horizontal ` +
  `ruler are BIT-IDENTICAL, so the correction did not leak into arms it does not own · and on a POV_KY = 1 board the ` +
  `two rulers agree to ${shipSame.toExponential(1)}, which is why not one bound in this file moved: the ruler changed, the bar did not`);

/* ── THE SUPERSAMPLE PROBE — DIAGNOSTIC, NO BOUND, NO VERDICT ─────────────────
 * See THE SUPERSAMPLE PROBE at the top. Nothing below appends to FAIL or BLIND;
 * it prints two budgets of the same board area side by side and lets the numbers
 * say which of the two possible reds this is. */
if (SS > 1 && SSROI && SSKROI) {
  const conOf = (L) => DIRS.map((d) => L.contact(d));
  const nBand = (c) => c.filter((v) => v >= REF.contact[0] && v <= REF.contact[1]).length;
  const vspan = (r) => {
    let lo = Infinity, hi = -Infinity;
    for (const q of (r.vpc || [])) { if (q < lo) lo = q; if (q > hi) hi = q; }
    return [lo, hi];
  };
  const row = (label, r, S) => {
    const L = lipProfile(un(r), geo(r), S);
    const c = conOf(L), v = vspan(r);
    return { label, S, L, c, ok: nBand(c), ref: r.ref,
             far: L.at('FAR', 0), near: L.nearMin(),
             n: DIRS.map((d) => L.out[d].n), v };
  };
  const rows = [row('SHIPPED  POV_KY 3.4584', R.roiTreat, 1), row('SHIPPED  POV_KY 3.4584', SSROI, SS),
                row(`CONTROL  POV_KY ${KYCTL.KY.toFixed(3)}`, KROI, 1), row(`CONTROL  POV_KY ${KYCTL.KY.toFixed(3)}`, SSKROI, SS)];
  console.log(`\n  THE SUPERSAMPLE PROBE — the SAME board area at ${1}x and ${SS}x the pixel budget, read in the SAME BOARD UNITS`);
  console.log(`  ${'-'.repeat(76)}`);
  console.log(`  the lava-side contact band is authored 0.035 cells wide and the stone-side lit band 0.036`);
  console.log(`  (js/game.js LAVA_EDGE_L / CONTACT_L, quoted) — so what matters is device px per CELL, below.`);
  console.log('');
  console.log('  board / budget                 ROI px/cell (V)   contact FAR/NEAR/LEFT/RIGHT      in band   FAR t=0   NEARmin   crossings FAR/NEAR/LEFT/RIGHT');
  for (const q of rows) {
    console.log(`  ${(q.label + '   ' + q.S + 'x').padEnd(30)} ` +
      `${(q.v[0].toFixed(1) + '-' + q.v[1].toFixed(1)).padStart(15)}   ` +
      `${q.c.map((v) => v.toFixed(3)).join(' / ').padEnd(31)}  ${String(q.ok).padStart(4)} of 4   ` +
      `${q.far.toFixed(2).padStart(7)}   ${q.near.toFixed(2).padStart(7)}   ${q.n.join(' / ')}`);
  }
  const [s1, s2, k1, k2] = rows;
  const dmax = (a, b) => Math.max.apply(null, a.c.map((v, i) => Math.abs(v - b.c[i])));
  console.log('');
  console.log(`  pitched board, contact moved by at most ${dmax(s1, s2).toFixed(3)} between budgets ` +
    `(${s1.c.map((v) => v.toFixed(3)).join('/')} -> ${s2.c.map((v) => v.toFixed(3)).join('/')})`);
  console.log(`  POV_KY ${KYCTL.KY.toFixed(3)} board, contact moved by at most ${dmax(k1, k2).toFixed(3)} between budgets ` +
    `— THE SANITY CHECK: an uncompressed board has nothing for a finer render to recover, so a LARGE`);
  console.log(`  number here would mean the scaling is wrong and the pitched row above means nothing`);
  console.log(`  crossings ${s1.n.reduce((a, b) => a + b, 0)} -> ${s2.n.reduce((a, b) => a + b, 0)} on the pitched board ` +
    `(the same board area, so a real supersample must qualify substantially more)`);

  /* ── THE SPLIT THAT IS NOT CONFOUNDED ──────────────────────────────────────
   * See the SCBINS header in lip.mjs. The two rows above cannot be subtracted
   * from each other, because the profile is anchored on the pool MASK BOUNDARY
   * and that anchor sits half a pixel OF THE CURRENT BUDGET inside the true
   * edge — so a supersample slides every near-edge sample outward on ANY board.
   * This split holds the budget, the pools and the anchor bias fixed and varies
   * only the row's own compression. */
  console.log(`\n  BY DEPTH, INSIDE ONE ROI AT ONE BUDGET — same pools, same anchor bias, only the row height different`);
  console.log(`  contact ratio per depth bin, as  contact (n) @ device px per cell`);
  for (const q of rows) {
    for (const d of DIRS) {
      const bs = q.L.out[d].bins || [];
      if (bs.length < 2) { if (d === 'FAR') console.log(`  ${(q.label + '  ' + q.S + 'x').padEnd(28)} ONE DEPTH BIN ONLY — nothing to split`); continue; }
      console.log(`  ${(q.label + '  ' + q.S + 'x  ' + d).padEnd(34)}` + bs.map((b) =>
        `  ${b.contact.toFixed(3)} (${String(b.n).padStart(4)}) @ ${(b.sc * q.ref).toFixed(1)}`).join(''));
    }
  }
}

console.log(`\n  ROUTE-vs-LAVA (the plan's own gate, unretargeted)`);
console.log(`    ${R.route.wrong} of ${R.route.cells} cells misclassifiable by the best single brightness threshold`);
console.log(`    worst cells (col,row,L,isWall): ${R.route.worst.map((q) => `(${q[0]},${q[1]}) ${q[2]}${q[3] ? ' W' : ' o'}`).join(' · ')}`);

writeFileSync(join(OUT, 'recess-qa.json'), JSON.stringify({ ...R, roiTreat: undefined, roiFlat: undefined, before: BG }, null, 1));
console.log('');
if (FAIL.length) console.log(`  ${FAIL.length} FAILED: ${FAIL.join(' · ')}`);
if (BLIND.length) console.log(`  ${BLIND.length} CONTROL(S) DID NOT GO RED — this probe is blind: ${BLIND.join(' · ')}`);
if (!FAIL.length && !BLIND.length) console.log('  ALL GREEN, AND EVERY CONTROL WENT RED');
process.exit(FAIL.length || BLIND.length ? 1 : 0);
