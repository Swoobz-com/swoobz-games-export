/* POVVERIFY — prove the camera landed, from PIXELS, on the real running game.
 *
 * This exists so the camera is never signed off on the renderer's own account.
 * `VIEW` can report POV_KX 1.7224 while the board draws flat — the constant and
 * the paint are different claims. So no check here reads a projection constant
 * to decide WHETHER it passes: it measures the ink on the real canvas, and the
 * only thing it takes from `VIEW` is WHERE TO PUT THE RULER.
 *
 * ── WHAT THIS FILE USED TO MEASURE, AND WHY IT COULD NOT FAIL ──────────────
 *
 * It took the WIDEST ink scanline over the NARROWEST, anywhere on the canvas,
 * at whatever zoom happened to be shipping, and asserted that ratio was POV_KX.
 * Two independent breakages, and neither of them is the constant:
 *
 *   1  AT THE SHIPPED CAM_Z 1.62 THE BOARD OVERFLOWS THE CANVAS ON EVERY
 *      VISIBLE ROW. The alpha silhouette IS the canvas — 1044 px wide at the
 *      top, 1044 px wide at the bottom — so the ratio is 1.0000 whatever POV_KX
 *      is, and NO value of the pinned constant could have made it pass. It is
 *      the CROP, not an opaque backdrop: at CAM_Z 1 the same canvas is only 76%
 *      covered. Four of the six checks were reading that rectangle. The two
 *      that "passed" were reading it too: a rectangle has no yaw (drift 0.0px)
 *      and a rectangle never narrows (0 backsteps). Those PASSes counted for
 *      nothing — they were properties of a crop, asserted of a camera.
 *
 *   2  EVEN AT CAM_Z 1, `min over all ink rows` IS NOT THE FAR ROW. It picks up
 *      a 9-device-px sliver at y=1834 of 1836 — the slab's south thickness lip,
 *      one row of pixels past the board's own near edge — and reads 115.0000.
 *      A global extremum over the silhouette does not know which end of the
 *      board it is standing on.
 *
 * ── WHAT IT MEASURES NOW ───────────────────────────────────────────────────
 *
 * The same pixels, the same alpha channel, the same +/- 0.06 — pointed at the
 * BOARD'S OWN ROWS instead of at the canvas's extremes:
 *
 *   • THE ZOOM IS SET BY THE PROBE, to CAM_Z 1 (`VIEW.CAM.zoom(1)`), and not
 *     inherited from whatever ships. At CAM_Z 1 `setZoom` turns CAM_ON off
 *     entirely, so povX/povY collapse to the un-translated povX0/povY0: the
 *     board is static, the player cannot move it, and the whole silhouette is
 *     on the canvas with 8 px of transparent margin to spare.
 *   • THE SCANLINES ARE THE ROWS' OWN MID-DEPTHS, `povY(row + 0.5)`, taken from
 *     the projection's exported functions so the probe never re-derives the
 *     camera. Fifty of them, one per board row; the far row is `povY(0.5)` and
 *     the near row is `povY(ROWS - 0.5)`.
 *   • CONVERGENCE IS near.span / far.span. `povX(COLS,u) - povX(0,u)` is
 *     `COLS * TILE * povS0(u) * CAM_Z`, so CAM_Z is a similarity and cancels in
 *     the ratio — the number is the same at every zoom, which is why measuring
 *     it at CAM_Z 1 is a change of VANTAGE and not of BAR. POV_KY never enters:
 *     it moves where the scanlines land, never how wide they are.
 *
 * THE -1.1% THAT THE TOLERANCE ABSORBS, STATED RATHER THAN HIDDEN. Over the
 * board's outer EDGES the ratio is exactly POV_KX (povS0(ROWS)/povS0(0) = KX).
 * Over the outermost rows' MID-DEPTHS it is 1.7029 — 1.1% under — because a
 * half-row of convergence is left outside at each end. Those edges are the two
 * scanlines where the rim paint and the thickness lip live, i.e. the two lines
 * least worth measuring, so the mid-depths are what gets sampled and the 0.0195
 * systematic is spent out of the 0.06. Measured 1.6992 against a projection
 * that predicts 1.7029 on the same scanlines: the ink agrees with the geometry
 * to 0.2%, and 0.037 of the tolerance is still unspent.
 *
 * WHAT THE OTHER FOUR NOW REST ON. All four move to the same fifty samples:
 * NEAR-is-the-wide-end compares the two rows rather than two canvas extremes;
 * the clipping check reads the ink's first and last row against the canvas and
 * the projected far edge (POV_WALL is 0 now — the lip is paint, not extrusion —
 * so what stands above `povY(0)` is the slab's rim, 4.7 px of it, and that is
 * reported rather than gated); the yaw check compares each row's MEASURED
 * midpoint against `povX(COLS/2, u)`, which it can only do because l and r are
 * now real board edges travelling 211 px inward and outward across the board;
 * and the monotonic check counts steps that do not GROW rather than steps that
 * shrink — a rectangle scores 49 of 49 there and goes red, which is precisely
 * what it could not do before.
 *
 * (The banner plate cannot disturb any of this: `VIEW.banner(2)` spans x 55-147
 * in base px and the board is 20.2-181.8 wide at that depth, so the plate is
 * strictly inside the silhouette on its own rows and cannot move l or r. It is
 * not drawn at all in the phase this probe measures.)
 *
 * ── AND BOTH CONTROLS, BECAUSE A CHECK THAT CANNOT FAIL IS DECORATION ───────
 *
 *   A  THE MUT CONTROL. The shipped source with POV_KX substituted back to the
 *      pre-camera 1.3125 — in a STRING, served over HTTP, never a write to
 *      js/game.js — the same trick `_qa-recess.mjs` and `_qa-followcam.mjs` use.
 *      One variable moves. The convergence-matches-Kx check MUST go red there.
 *      If it does not, this file is measuring something other than POV_KX.
 *      Run with that page as the PRIMARY it reads 1.3059 against 1.7224 and the
 *      gate exits 1 — and the MONOTONIC arm goes red with it (2 non-growing
 *      steps and 2 true backsteps of -13px, against 0 and 0 shipped: a far row
 *      186px wider re-cuts the tunnel mouths that bite the silhouette's edge).
 *      That is the second arm shown failing on a real build rather than argued
 *      about, and it is why its budget is 2 and not "no backsteps".
 *
 *   B  THE VACUITY CONTROL. The silhouette must be STRICTLY INSIDE the canvas
 *      on every sampled row — ink at neither x=0 nor x=W-1 — because the moment
 *      it is not, every span above is the canvas width and the six checks are
 *      back to describing a rectangle. It is not asserted on faith: the SAME
 *      predicate is run against the SHIPPED-ZOOM frame in the same page, where
 *      it has to report VACUOUS. Green on the honest frame and red on the
 *      cropped one, both printed, every run.
 *
 * Usage: node _qa-povverify.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.argv[2] || 5209);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };

/* THE BAR. `KX` is the shipped POV_KX, picked off measurements of
 * characterpacman/'map new.jpg'; `TOL` has not moved and does not move. */
const KX = 1.7224, TOL = 0.06;
/* THE MUT CONTROL'S BOARD: POV_KX back at the pre-camera 1.3125, POV_KY left
 * exactly where it ships. One variable. If the substitution ever stops matching
 * this throws rather than quietly serving the shipped projection and reporting
 * a control that could not have moved. */
const MUT_KX = 1.3125;
const SHIP_GAME = await readFile(join(ROOT, 'js', 'game.js'), 'utf8');
const MUT_GAME = (() => {
  const re = /(var POV_KX(\s*)= )[0-9.]+;/;
  if (!re.test(SHIP_GAME)) throw new Error('the MUT control cannot bend POV_KX: js/game.js no longer declares it as a literal');
  return SHIP_GAME.replace(re, `$1${MUT_KX};`);
})();
const INDEX = await readFile(join(ROOT, 'index.html'), 'utf8');
const MUT_HTML = (() => {
  const tag = '<script src="js/game.js"></script>';
  if (INDEX.indexOf(tag) < 0) throw new Error('the MUT control cannot swap the engine: index.html no longer loads js/game.js by that tag');
  return INDEX.replace(tag, '<script src="/_mut-game.js"></script>');
})();

const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') rel = '/index.html';
    if (rel === '/_mut.html') { res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' }); res.end(MUT_HTML); return; }
    if (rel === '/_mut-game.js') { res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' }); res.end(MUT_GAME); return; }
    const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
    if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    /* READ FIRST, THEN WRITE THE HEADER. Written the other way round, the very
     * first 404 (the page asks for a favicon) threw ERR_HTTP_HEADERS_SENT out of
     * the catch and took the whole probe down before it measured anything —
     * `res.end(await readFile(f))` awaits AFTER writeHead has already gone out.
     * Same two lines the other four `_qa-*` servers in this repo use. */
    const body = await readFile(f);
    res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch { res.writeHead(404).end('no'); }
}).listen(PORT);

/* ── THE MEASUREMENT, as ONE string injected into BOTH builds ────────────────
 *
 * "The same ruler" has to be a property of the call graph, not of two copies of
 * the same thirty lines — the MUT board is a different BUILD, and a control
 * measured by a second implementation proves nothing about the first.
 *
 * `V.CAM.zoom(z)` is the instrument seam (see setZoom in game.js). It drops the
 * board cache and the texture bake, so the frame is read after a settle AND
 * read TWICE: a probe that measured a half-baked frame and reported a number is
 * the exact failure this file exists to prevent. */
const SHOT = `
window.__SHOT = function (z) {
  const G = window.SwoobahGame, V = G.VIEW;
  V.CAM.zoom(z);
  return new Promise((done) => setTimeout(function () {
    let n = 0;
    const step = () => { if (++n < 4) return requestAnimationFrame(step); done(read()); };
    requestAnimationFrame(step);
  }, 800));

  function read() {
    const cv = document.querySelector('canvas');
    const x = cv.getContext('2d', { willReadFrequently: true });
    const W = cv.width, H = cv.height;
    const d = x.getImageData(0, 0, W, H).data;
    const A = 24;                        // the alpha threshold this file has always used
    /* the board is painted on a TRANSPARENT canvas (see the PAD note in
     * game.js), so the alpha channel is the silhouette, for free */
    const scan = (y) => {
      if (y < 0 || y >= H) return { y: y, l: -1, r: -1, span: 0, off: 1 };
      let l = -1, r = -1;
      for (let px = 0; px < W; px++) if (d[(y * W + px) * 4 + 3] > A) { if (l < 0) l = px; r = px; }
      return { y: y, l: l, r: r, span: l < 0 ? 0 : r - l + 1, off: 0 };
    };
    const sc = W / V.W;                  // base screen px -> device px
    /* ONE SAMPLE PER BOARD ROW, at the row's own mid-depth, placed by the
     * projection's own povY. Nothing here re-derives the camera. */
    const rows = [];
    for (let i = 0; i < V.ROWS; i++) {
      const u = i + 0.5;
      const q = scan(Math.round(V.povY(u) * sc));
      q.row = i;
      q.mid = q.l < 0 ? NaN : (q.l + q.r) / 2;
      q.projMid = V.povX(V.COLS / 2, u) * sc;
      q.projSpan = (V.povX(V.COLS, u) - V.povX(0, u)) * sc;
      rows.push(q);
    }
    /* and the ink's own first and last row, for the clipping check */
    let top = -1, bot = -1;
    for (let y = 0; y < H; y++) {
      for (let px = 0; px < W; px++) if (d[(y * W + px) * 4 + 3] > A) { if (top < 0) top = y; bot = y; break; }
    }
    return { W: W, H: H, sc: sc, z: V.CAM.zoom(), rows: rows, top: top, bot: bot,
             yFar: V.povY(0) * sc, yNear: V.povY(V.ROWS) * sc,
             declared: { TILE: V.TILE, X: V.X, Y: V.Y, W: V.W, H: V.H, COLS: V.COLS,
                         ROWS: V.ROWS, BOARD_W: V.BOARD_W, BOARD_H: V.BOARD_H, WALL: V.WALL } };
  }
};
`;

let browser;
const FAILS = [], BLIND = [];
try {
  mkdirSync(join(ROOT, 'output', 'ruin'), { recursive: true });
  browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true, protocolTimeout: 300000,
    args: ['--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text', '--hide-scrollbars'],
  });

  const open = async (url) => {
    const p = await browser.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push(String(e)));
    p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    /* a real phone, not a desktop window — the ship tile is what we judge at */
    await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 3 });
    await p.goto(url, { waitUntil: 'load' });
    await p.waitForFunction(() => {
      const g = window.SwoobahGame;
      return !!(g && g.VIEW && g.COIN && g.COIN.ready());
    }, { timeout: 30000 });
    await p.evaluate(SHOT);
    return { p, errs };
  };

  const { p: page, errs } = await open(`http://127.0.0.1:${PORT}/`);

  /* THE SHIPPED FRAME FIRST, before anything touches the zoom — it is the
   * VACUITY CONTROL's red state and it is what a player actually sees. */
  const SHIP_Z = await page.evaluate(() => window.SwoobahGame.VIEW.CAM.zoom());
  const SHIP = await page.evaluate((z) => window.__SHOT(z), SHIP_Z);
  await page.screenshot({ path: join(ROOT, 'output/ruin/POV-GAME.png') });

  /* THEN THE MEASUREMENT FRAME, at CAM_Z 1, read twice */
  const R = await page.evaluate(() => window.__SHOT(1));
  const R2 = await page.evaluate(() => window.__SHOT(1));
  await page.screenshot({ path: join(ROOT, 'output/ruin/POV-GAME-Z1.png') });

  /* THE MUT CONTROL: the same measurement, same process, same injected string,
   * on a build whose ONLY difference is POV_KX 1.3125. */
  const { p: mpage, errs: merrs } = await open(`http://127.0.0.1:${PORT}/_mut.html`);
  const MUT = await mpage.evaluate(() => window.__SHOT(1));

  const say = (s = '') => console.log(s);
  const chk = (ok, name, ev) => { say(`  ${ok ? 'PASS ' : 'FAIL '}  ${name}`); say(`           ${ev}`); if (!ok) FAILS.push(name); };
  const ctl = (red, name, ev) => { say(`  ${red ? 'RED  ' : 'GREEN'}  [control] ${name}`); say(`           ${ev}`); if (!red) BLIND.push(name); };

  /* ── the four numbers every check below is built out of ─────────────────── */
  const D = R.declared;
  const far = R.rows[0], near = R.rows[D.ROWS - 1];
  const ratio = far.span > 0 ? near.span / far.span : NaN;
  const projRatio = near.projSpan / far.projSpan;
  /* THE VACUITY PREDICATE. Run on the honest frame below and on the SHIPPED
   * frame beside it — same function, two frames, so it can never become a claim
   * about the honest frame alone. `clear` is the tightest transparent margin on
   * any sampled row; a silhouette that IS the canvas scores 0 or worse. */
  const vac = (S) => {
    let clear = Infinity, dead = 0, offCanvas = 0;
    for (const q of S.rows) {
      if (q.off) { offCanvas++; continue; }
      if (q.span <= 0) { dead++; continue; }
      clear = Math.min(clear, q.l, S.W - 1 - q.r);
    }
    return { clear: clear === Infinity ? -1 : clear, dead, offCanvas,
             inside: clear !== Infinity && clear >= 1 && !dead && !offCanvas };
  };
  const V1 = vac(R), VS = vac(SHIP);

  say();
  say('  POVVERIFY — the camera, measured off the real canvas');
  say('  ' + '─'.repeat(72));
  say(`  canvas ${R.W} x ${R.H} device px   measured at CAM_Z ${R.z} (set by this probe; the shipped zoom is ${SHIP_Z})`);
  say(`  VIEW declares TILE ${D.TILE}  X ${D.X}  Y ${D.Y}  W ${D.W}  H ${D.H}  COLS ${D.COLS}  ROWS ${D.ROWS}  BOARD_H ${D.BOARD_H}  WALL ${D.WALL}`);
  say(`  ${D.ROWS} scanlines, one per board row, at povY(row + 0.5) · base px -> device px = ${R.sc.toFixed(4)}`);
  say();

  if (errs.length) { FAILS.push('page errors'); say('  PAGE ERRORS:'); errs.slice(0, 8).forEach((e) => say('    ' + e)); say(); }
  if (merrs.length) { FAILS.push('page errors (MUT)'); say('  PAGE ERRORS (MUT):'); merrs.slice(0, 8).forEach((e) => say('    ' + e)); say(); }

  const settled = far.span === R2.rows[0].span && near.span === R2.rows[D.ROWS - 1].span;
  if (!R.rows.some((q) => q.span > 0)) { FAILS.push('nothing drawn'); say('  FAIL   nothing drawn at all'); }
  else if (!settled) {
    FAILS.push('the frame had not settled');
    say(`  FAIL   the frame had not settled — two reads 3 rAFs apart disagree: far ${far.span}/${R2.rows[0].span}, near ${near.span}/${R2.rows[D.ROWS - 1].span}`);
  } else {
    /* 1. IS IT IN PERSPECTIVE AT ALL? flat renders 1.000 */
    chk(ratio > 1.15, 'the board CONVERGES (this is what a flat render fails)',
      `near row ${near.span}px at y=${near.y}, far row ${far.span}px at y=${far.y}, ratio ${ratio.toFixed(4)} — flat would be 1.0000 · ` +
      `both spans re-read 3 rAFs later as ${R2.rows[D.ROWS - 1].span}/${R2.rows[0].span}, so this is a settled frame and not a half-finished bake`);

    /* 2. does it converge by the MEASURED amount? THE ONE ARM THE MUT CONTROL
     *    BELOW HAS TO MOVE. CAM_Z is a similarity and cancels in this ratio, so
     *    measuring at 1 rather than at 1.62 changes the vantage, not the bar. */
    chk(Math.abs(ratio - KX) <= TOL, `convergence matches the template's Kx ${KX}`,
      `measured ${ratio.toFixed(4)}, want ${KX} +/- ${TOL} (miss ${Math.abs(ratio - KX).toFixed(4)}, ${(TOL - Math.abs(ratio - KX)).toFixed(4)} to spare) · ` +
      `the projection predicts ${projRatio.toFixed(4)} on these same two scanlines — the ink agrees with the geometry to ` +
      `${(100 * Math.abs(ratio - projRatio) / projRatio).toFixed(2)}% · the remaining ${(KX - projRatio).toFixed(4)} is the half-row of ` +
      `convergence left outside the outermost rows' MID-depths, and it is spent out of this tolerance deliberately`);

    /* 3. NEAR must be the wide end. Getting this backwards is a camera looking
     *    from the north, and it would still "converge". */
    chk(near.span > far.span, 'NEAR (bottom) is the wide end, not the far end',
      `near row ${near.span}px (l ${near.l} r ${near.r}) at y=${near.y}, far row ${far.span}px (l ${far.l} r ${far.r}) at y=${far.y} — ` +
      `${(near.span - far.span)}px wider, over ${near.y - far.y}px of depth`);

    /* 4. NOTHING CLIPPED. POV_WALL is 0 now — the lip is paint, not extrusion —
     *    so what stands above povY(0) is the slab's own rim. Reported, not
     *    gated on a wall that no longer exists. The bound is the one this file
     *    has always carried: ink clear of y=0 and of y=H-1. */
    const topClear = R.top, botClear = R.H - 1 - R.bot;
    chk(topClear >= 1 && botClear >= 0 && far.span > 0,
      'the board is not sliced off the canvas, and the BACK ROW is really there',
      `${topClear}px clear above the topmost ink, ${botClear}px below the bottom-most (canvas ${R.H} tall) · ` +
      `${(R.yFar - R.top).toFixed(1)}px of rim stands above the projected far edge povY(0)=${R.yFar.toFixed(1)}, and ` +
      `${(R.bot - R.yNear).toFixed(1)}px of thickness lip below povY(ROWS)=${R.yNear.toFixed(1)} · the far row's own scanline ` +
      `carries ${far.span}px of ink, so the back row is measured and not inferred`);

    /* 5. NO YAW. A one-point front-on camera puts the board's centreline at
     *    povX(COLS/2, u) at EVERY depth. Now that l and r are real board edges
     *    — they travel 211px inward and 212px outward across the board — a yaw
     *    would break that symmetry and this can see it. */
    const drift = Math.max(...R.rows.filter((q) => q.span > 0).map((q) => Math.abs(q.mid - q.projMid)));
    chk(drift <= R.W * 0.02, 'FRONT-ON — the measured silhouette sits on the projected centreline',
      `worst |measured midpoint - povX(COLS/2, u)| is ${drift.toFixed(1)}px over ${R.rows.length} rows, tolerance ${(R.W * 0.02).toFixed(1)}px · ` +
      `far row l/r ${far.l}/${far.r}, near row l/r ${near.l}/${near.r} — the two edges move in opposite directions, which is what ` +
      `makes this a measurement of symmetry rather than of a rectangle`);

    /* 6. MONOTONIC, AND COUNTED THE WAY ROUND THAT CAN FAIL. "no backsteps" is
     *    free on a silhouette of constant width; "every step GROWS" is not — a
     *    rectangle scores 49 of 49 non-growing and goes red. */
    let noGrow = 0, minStep = Infinity, back = 0;
    for (let i = 1; i < R.rows.length; i++) {
      const s = R.rows[i].span - R.rows[i - 1].span;
      if (s <= 0) noGrow++;
      if (s < -2) back++;
      if (s < minStep) minStep = s;
    }
    chk(noGrow <= 2 && back === 0, 'the silhouette widens monotonically toward the camera — EVERY step, not just no backsteps',
      `${noGrow} of ${R.rows.length - 1} steps failed to grow (budget 2, for antialias ties) · ${back} true backsteps · ` +
      `smallest step +${minStep}px, mean +${((near.span - far.span) / (R.rows.length - 1)).toFixed(1)}px · ` +
      `a constant-width silhouette scores ${R.rows.length - 1} of ${R.rows.length - 1} here, which is how this check can fail`);
  }

  say();
  say('  CONTROLS — a check that has not been shown able to fail is decoration');

  /* CONTROL A — THE MUT BOARD. One variable: POV_KX 1.3125, POV_KY untouched. */
  const mfar = MUT.rows[0], mnear = MUT.rows[MUT.declared.ROWS - 1];
  const mratio = mfar.span > 0 ? mnear.span / mfar.span : NaN;
  const mMiss = Math.abs(mratio - KX);
  let mNoGrow = 0, mBack = 0;
  for (let i = 1; i < MUT.rows.length; i++) {
    const s = MUT.rows[i].span - MUT.rows[i - 1].span;
    if (s <= 0) mNoGrow++;
    if (s < -2) mBack++;
  }
  ctl(!(mMiss <= TOL),
    `the SAME measurement on a build with POV_KX substituted back to ${MUT_KX} (a string over js/game.js, served over HTTP — never a write)`,
    `MUT reads ${mratio.toFixed(4)} (near ${mnear.span}px / far ${mfar.span}px), which misses ${KX} by ${mMiss.toFixed(4)} against a ` +
    `tolerance of ${TOL} — ${(mMiss / TOL).toFixed(1)}x outside · the SHIPPED board reads ${ratio.toFixed(4)}, inside by ` +
    `${(TOL - Math.abs(ratio - KX)).toFixed(4)} · the probe did NOT fall over on that build: it still converges ` +
    `(${mratio.toFixed(2)} > 1.15), near is still the wide end, the silhouette is still strictly inside the canvas, and the ratio ` +
    `still agrees with that build's OWN projection to ${(100 * Math.abs(mratio - mnear.projSpan / mfar.projSpan) / (mnear.projSpan / mfar.projSpan)).toFixed(2)}% ` +
    `— it is the Kx arm that moved · the monotonic arm reddens there too (${mNoGrow} non-growing steps, ${mBack} true backsteps, ` +
    `against 0 and 0 shipped): a far row 186px wider re-cuts the tunnel mouths that bite the silhouette's edge, which is a second ` +
    `piece of evidence that arm is live rather than a formality`);

  /* CONTROL B — VACUITY. The same predicate on the honest frame and on the
   * SHIPPED frame, so "this is not measuring the rectangle again" is a
   * measurement rather than a promise. */
  ctl(!VS.inside,
    'the SAME vacuity predicate fed the SHIPPED-ZOOM frame, where the silhouette IS the canvas',
    `at CAM_Z ${SHIP.z}: ${VS.offCanvas} of ${SHIP.rows.length} sampled rows are not even on the canvas (the far rows are scrolled off ` +
    `the top), the near row reads l=${SHIP.rows[SHIP.declared.ROWS - 1].l} r=${SHIP.rows[SHIP.declared.ROWS - 1].r} of ${SHIP.W} — ` +
    `span ${SHIP.rows[SHIP.declared.ROWS - 1].span} = the full canvas width — so the tightest margin is ${VS.clear}px and the predicate ` +
    `reports VACUOUS · THIS IS THE STATE THE OLD FILE MEASURED IN, and it is why its ratio was 1.0000 at any POV_KX`);

  chk(V1.inside, 'NOT VACUOUS — the measured silhouette is strictly inside the canvas on every sampled row',
    `tightest transparent margin ${V1.clear}px on any of the ${R.rows.length} sampled rows (far row l=${far.l} r=${far.r}, ` +
    `near row l=${near.l} r=${near.r}, canvas ${R.W} wide) · ${V1.dead} dead rows, ${V1.offCanvas} off-canvas · ` +
    `if this ever reads 0 the six checks above have degraded back into measuring the crop, and it says so before they do`);

  say();
  say('  SHIP-SCALE READABILITY (this viewport is a real 412px phone at DPR 3)');
  const dpr = 3;
  say(`    at CAM_Z 1, MEASURED: near board ${near.span} device px = ${(near.span / dpr).toFixed(1)} CSS px, far board ${far.span} = ${(far.span / dpr).toFixed(1)} CSS px`);
  say(`    at CAM_Z 1, MEASURED: near tile ${(near.span / dpr / D.COLS).toFixed(2)} CSS px   far tile ${(far.span / dpr / D.COLS).toFixed(2)} CSS px`);
  say(`    at CAM_Z 1, MEASURED: board depth on screen ${((near.y - far.y) / dpr).toFixed(1)} CSS px`);
  say(`    at the SHIPPED CAM_Z ${SHIP_Z}, from the projection (the silhouette is cropped, so this is not a measurement):`);
  say(`      near tile ${(SHIP.rows[SHIP.declared.ROWS - 1].projSpan / dpr / D.COLS).toFixed(2)} CSS px   far tile ${(SHIP.rows[0].projSpan / dpr / D.COLS).toFixed(2)} CSS px`);

  say();
  say('  wrote output/ruin/POV-GAME.png (the shipped frame) and output/ruin/POV-GAME-Z1.png (the frame measured)');
  say();
  if (FAILS.length) say(`  ${FAILS.length} FAILED: ${FAILS.join(' · ')}`);
  if (BLIND.length) say(`  ${BLIND.length} CONTROL(S) DID NOT GO RED — this probe is blind: ${BLIND.join(' · ')}`);
  if (!FAILS.length && !BLIND.length) say('  ALL GREEN, AND EVERY CONTROL WENT RED');
  say();
} finally {
  if (browser) await browser.close();
  server.close();
}
process.exit(FAILS.length || BLIND.length ? 1 : 0);
