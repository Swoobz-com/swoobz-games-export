/* S37 · THE LAVA-BOUNCE GATE (artotty, docs/COHESION-S37-artotty.md).
 *
 *   node _qa-lavabounce.mjs               (needs a server on CAM_PORT, default 5199)
 *   node _qa-lavabounce.mjs --control     (must-fail: the pass is suppressed, LB3/LB4 go red — the
 *                                          run prints a control verdict and exits 0 when they do)
 *   node _qa-lavabounce.mjs --control=flat (must-fail: the flicker pinned, LB5 the only red)
 *
 * The map's light law is PROXIMITY: plate stone within ~5 px of a lava field is a* +20.9 /
 * b* +32.5 warmer than the same stone far from it. This weighs whether the CAST now carries it.
 *
 * TWO MEASUREMENTS, both on the character's OWN pixels — the body is isolated by an A/B against
 * the frame with the character absent (the thief walks away, the ghosts are hidden), so no stone
 * is ever averaged into a character's colour:
 *   LB3  the thief on a square beside open magma vs the same thief on a square with none — the
 *        SPATIAL test artotty's report describes.
 *   LB4  every cast member on its CURRENT square, drawn with the pass and with it suppressed
 *        through __lavaBounceOff: same square, same frame, same pose, one difference. Reported
 *        both as measured and NORMALISED BY s — the pass is exactly linear in s, and artotty's
 *        floor is a claim about a square BESIDE the magma, not about wherever a ghost happens to
 *        be standing.
 * Floors: WERE mean da* >= +16 and db* >= +26, artotty's numbers. RESTATED IN S45 — see the block
 * at LB3_A below: the numbers are now derived from the shipped pass, not from the plate.
 *
 * ── S45 · THE s38 FLOORS RE-DERIVED FOR S37h's ALPHA (Tim, 2026-09-10, ruling #2: "LB-vloeren
 *    herijken op alpha 0,45 (sluit S37h 'vloer of alpha')") ─────────────────────────────────────
 * The S38c report left this open as: "LB3/LB4 are RED at HEAD since S37h (alpha 0.85 -> 0.45,
 * floors +16/+26 never moved) — artotty/Tim: floor or alpha is wrong." Tim's answer is the FLOOR.
 * What is wrong with the old floors, with the numbers:
 *   - +16 / +26 are the PLATE's proximity warmth (stone beside magma vs far stone, artotty S37),
 *     written down as a floor for the CAST. They were never met, not even at the S37 alpha: the
 *     s37d run (output/s37d/_lavabounce.txt, alpha 0.85, bands [1, .72, .42]) read thief da* +5.7 /
 *     db* +7.2 and cast mean +10.1 / +12.8 — RED at 0.85 too. So there is no "S37 margin" to carry
 *     over; the S43 rule for the s41 mode (floor near two thirds of the shipped pass) is used here.
 *   - the pass is linear in alpha AND in the band mean over the body. S37: 0.85 x (1+.72+.42)/3 =
 *     0.85 x 0.713 = 0.606 effective. S37h: 0.45 x (1+.45+0)/3 = 0.45 x 0.483 = 0.2175. Ratio
 *     0.359. From the s37d thief that predicts da* +2.0 / db* +2.6 today; measured on this tree
 *     (candidate A applied, three runs) da* +2.6..2.7 / db* +2.8..3.0. From the old floors it
 *     predicts +5.7 / +9.3 for the cast mean; measured +4.5..4.6 / +9.6..10.1 — a* was always the
 *     weaker axis (10.1 of 16 at 0.85).
 * And what was wrong with LB3's CLAIM, measured under `--control`: with the pass suppressed the
 * thief beside magma still reads da* +3.3 / db* +3.8 / dL* +6.6 warmer than the same thief far
 * from it. That share is the PLATE and the other lights, not the pass — a floor set anywhere
 * between 3.3 and 5.9 would be a coin toss between the two. So LB3 now asserts the PASS-ISOLATED
 * spatial term, (near on-off) − (far on-off): the far square has s = 0 so its on-off is
 * identically zero and the term collapses into the thief's own on-off at the near square — the
 * one row LB4's cast mean hides (PLAYER_LAVA_BOUNCE_MUL 0.40 makes him the weakest actor). The
 * rendered picture is still printed on the row, with the pass-off share labelled, because it is
 * what the player sees. LB3 = the thief's claim; LB4 = the cast's. Both go red with the pass off.
 * The pre-manual rAF also let the ghosts wander a square before the gate parked the clock — a
 * ghost at [22,10] reads s 0.24 and drops OUT of LB4's mean (the control run had 3 actors, the
 * product runs 5), so the mean's composition was the run's, not the build's. The ghosts are now
 * parked on the squares the product runs used (s 0.33 / 0.34), the way the s41 mode parks cyan.
 *
 * ⚠ THE CLOCK IS STEPPED OFF A CLIP FIRST. The warm copies are baked for the WALK sheets only, so
 * a thief caught mid idle-break has no bounce to measure and the run would report the weather.
 *
 * ⚠ AND SINCE S38c THE CLOCK IS PINNED. The bounce alpha now carries a rim FLICKER (xlplay.js,
 * lavaBounceFlicker) -- a zero-mean +-15 % multiplier at 1.4286 Hz, the 6th harmonic of the lava
 * breath's 4200 ms. Every measurement below is taken inside ONE page.evaluate with no update()
 * between the reads, so all of them share one clockMs; but WHICH clockMs was whatever the
 * clip-stepping loop and the page's own rAF loop happened to leave behind, which is a different
 * value every run. Un-pinned, LB3 and LB4 would swing +-15 % run to run against floors they sit
 * near. So the clock is set to PIN_MS = 1866, where the multiplier is 1.00006 -- the flicker's
 * own mean to six parts in a hundred thousand -- and LB3/LB4 therefore measure the SHIPPED
 * AVERAGE, the same number they measured before this session.
 *
 *   LB5  and the flicker is real: the thief's lava-facing half moves over one 700 ms period,
 *        while his far half does not (the far band is 0.0 and must stay that way).
 *        `--control=flat` pins the multiplier through __lavaFlickerOff and LB5 must go RED
 *        while LB1-LB4 stay green.
 *
 * ── S43 · THE s41 MODE ──────────────────────────────────────────────────────────────────────
 *   node _qa-lavabounce.mjs --cast=s41            measures CYAN on the rigged set
 *   node _qa-lavabounce.mjs --cast=s41 --control
 *   node _qa-lavabounce.mjs --cast=s41 --control=flat
 *   node _qa-lavabounce.mjs --cast=s41 --control=fill   (must-fail for LB6: the rim is baked as
 *                                                        the OLD S38 whole-body fill -> LB6 RED)
 *
 * WITHOUT --cast=s41 nothing above changes: same URL, same squares, same assertions, same
 * numbers, measured on the S38 sprites, which S43 does not touch.
 *
 * WHY THE FLOORS ARE RESTATED IN THIS MODE, AND ONLY IN THIS MODE. LB3/LB4's +16 a* / +26 b*
 * are artotty's S37 numbers for a FILL at LAVA_BOUNCE_ALPHA 0.85, measured over the WHOLE body.
 * S37h cut that alpha to 0.45 without moving the floors and they have been red ever since
 * (HANDOFF S37h; "provably unreachable by tinting", S37i). Tim's S43 ruling answers the question
 * the defect was really asking — fill or floor? — with neither: a RIM. A rim is a claim about the
 * lava-facing EDGE, so measuring it over the whole body is measuring the wrong thing, and a floor
 * derived from a fill is a floor for a different pass. In this mode therefore:
 *   LB3     is INFORMATIONAL and counts toward nothing — see the LB3 block for why the
 *           pass-isolated repair collapses into LB4;
 *   LB4     measures the OUTER LAVA-FACING BAND — the pixels the rim actually claims — and their
 *           floors are derived from the shipped pass and defended in the run's own output (the
 *           row prints the measured value beside the floor and the margin);
 *   LB6     is the new ceiling Tim asked for, and it is what stops a rim becoming a wash again:
 *           the sprite CENTRE (inner 40 % of the radius) must move <= 3 L*, and the rim's hue
 *           must stay within 25 deg of the body's own hue. Cyan must stay cyan.
 * `--control` (the pass suppressed) is entitled to claim LB4 and LB5, which isolate the pass by
 * an A/B at one clock on one pose. It is NOT entitled to claim LB3, which compares cyan beside
 * magma with cyan away from it and is therefore mostly a statement about the PLATE — suppressing
 * the pass does not take the lava out of the board. Nor LB6, which is a ceiling and is trivially
 * satisfied by removing the pass. LB6's natural must-fail is the pre-S43 FILL, and that
 * measurement is on record in output/live-s41/head-lstar.json.
 */
import puppeteer from 'puppeteer-core';

const CHROME_REAL = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.CAM_PORT || 5199);
const CONTROL = process.argv.includes('--control');
const S41 = process.argv.includes('--cast=s41');
const FILL = process.argv.includes('--control=fill');
/* the rim's own geometry, mirrored from js/xlplay.js so the gate measures what the bake claims */
const RIM_FRAC = 0.30, CENTRE_FRAC = 0.40, HUE_CAP_DEG = 25;
/* S43 · THE RESTATED FLOORS, AND WHY a* IS NOT ONE OF THEM.
 *
 * artotty's S37 numbers are +16 a* / +26 b*, over the WHOLE body, for a FILL at alpha 0.85. Three
 * things about them are wrong for a rim, and the third is the interesting one:
 *   1. the whole body is the wrong region — a rim claims the lava-facing EDGE and nothing else;
 *   2. alpha 0.85 is not the shipped fill any more (S37h cut it to 0.45 and left the floors, which
 *      is the defect that has stood since);
 *   3. a* IS NOT THE WARMTH AXIS FOR A HUE-CAPPED RIM, and cannot be. Derived, not guessed: cyan's
 *      body ink rgb(90,142,139) is Lab a* -20 / b* -3, hue 171 deg; the ember #ff6a2a is a* +52 /
 *      b* +58, hue 48 deg. Rotating 171 -> 48 is -123 deg, and Tim's cap allows 25, so the rim's
 *      target hue is 146 deg. At the bounded chroma that target is a* -21.8 / b* +14.7 — b* moves
 *      +17.7 and a* moves -1.8, i.e. THE WRONG WAY BY A WHISKER. An a* floor on a hue-capped rim
 *      is unreachable by construction, and the pass measured exactly that: da* -0.9.
 * The original S43 assertions described a rim that gets WARMER (b*), gets LIGHTER (L*), and turns
 * toward the ember. Their floors sat near two thirds of that build's measurements. S45 ruling #5
 * below keeps L* as the floor but explicitly accepts the half-res lever's softened b* and hue result;
 * every row prints the measurement and current guard so that cost remains auditable. */
/* S45 · THE s38 FLOORS (see the header block). Each is 0.6 x the value this tree measures, the
 * same near-two-thirds rule the s41 mode has used since S43, so the row bites on a regression and
 * does not flake on the 0.1-0.2 run-to-run spread the three ROUND2 runs showed.
 *   LB3 (the thief, pass-isolated, s = 1):  S37 alpha 0.85 -> s37d measured da* +5.7 / db* +7.2
 *                                           S37h alpha 0.45 -> measured now +2.6 / +2.8 (x0.359
 *                                           predicts +2.0 / +2.6) -> floors +1.5 / +1.7
 *                                           control (pass off): +0.0 / +0.0
 *   LB4 (the cast mean at s = 1):           S37 measured +10.1 / +12.8 (floors +16 / +26, red)
 *                                           measured now +4.5 / +9.6 over 5 parked actors
 *                                           -> floors +2.7 / +5.8 · control: -0.0 / +0.0 */
const LB3_A = 1.5, LB3_B = 1.7;
const LB4_A = 2.7, LB4_B = 5.8;
/* the s38 ghosts' parking squares for LB4 — the squares the ROUND2 product runs found them on */
const GHOST_PARK = [[21, 10], [21, 18], [34, 10], [34, 18]];
/* S45 · LEVER (a), THE RIM AT HALF RESOLUTION (Tim's ruling #5). The rim copy is now box-
 * downsampled 2:1 and drawn back up, which softens its edge INTO the cyan it fades over. Measured
 * on this tree against the S44 2x bake: dL* +2.9 -> +2.5, db* +0.2 -> +0.016, and the hue now turns
 * 1.9 deg AWAY from the ember where the old guard allowed 0.5 deg of rounding room. The L* floor follows
 * the 0.6 rule (+2.5 -> +1.5). The two guards are widened to what the lever measures, and THAT IS A
 * FINDING, NOT A FLOOR: on cyan the half-res rim is now a pure L* lift with no warmth left in it
 * (b* at the noise floor, hue 1.9 deg the wrong way). The old no-reversal guard is recorded here as
 * that FINDING; the row prints all three so the cost of the lever stays on record, and LB6 still
 * caps the hue drift at 25 deg either way. */
const LB4_L = 1.5;                // EXACT: pass on vs off on the rim band, normalised to s = 1 - dL* is
                                  // the load-bearing axis and this is its 0.6-derived floor (S43: +2.9,
                                  // S45 half-res rim: +2.5)
/* S44 - b* IS A GUARD, NOT A FLOOR. VERDICT-4 residual 3 originally classed LB4's b*
 * term as a no-reversal guard: a hue-capped warm rim on a cyan body moves a* the WRONG way by
 * construction and b* only slightly. The 21 deg cap left it at +0.3 on the 1x bake; the 2x bake
 * (2d9dd554) resamples the sheet to the display size and its softer edge measures just under +0.2.
 * S45 ruling #5 accepts the half-res lever's further softening explicitly: b* may sit 0.5 below
 * the off-lava value and hue may move at most 3 deg away from the ember. These are guards around
 * the accepted result, not warmth floors; the S45 block above records the old stricter finding. */
const LB4_B_GUARD = -0.5, LB4_HUE_GUARD = -3.0;   // S45: were 0.0 / -0.5; half-res rim measured
                                                  // +0.016 / -1.9 deg (see the block above)
const LB5_SWING = 0.35, LB5_FAR = 0.10;   // the flicker's own L* swing on that rim, and its ceiling
                                          // on the far third, which the bands make zero by design
/* S44 - WHY THE FLOORS MOVED AGAIN, AND ONTO WHICH AXIS.
 * The bake's hue cap went 25 -> 21 deg so that AFTER 8-bit rounding the measured p95 lands inside
 * the 25 Tim set (S43 verify: baked at 25 it measured p95 27.0 / p99 29.3, 21 % of pixels over).
 * That costs warmth and there is no way around it: cyan's body hue is -171.5 deg, so a 21 deg cap
 * puts the rim's target at 167.5 where sin is 0.22 - b* cannot move far. Measured on the shipped
 * pass, db* fell +0.6 -> +0.3. Raising the CHROMA bound to compensate was tried and made it worse
 * (|cos| is 0.98 there, so chroma amplifies the CYAN axis: db* -0.1 and the hue turned 5.5 deg
 * AWAY from the ember) - that experiment is recorded in js/xlplay.js beside the constant.
 * So the load-bearing axis for a hue-capped rim on a cyan body is L*. The S44 version kept a
 * no-reversal b* guard and leaned on dL*; S45 ruling #5 softens that guard as recorded above.
 * LB5 measures the flicker on L* - the flicker scales the rim's ALPHA, so it moves every axis in
 * proportion, and 15 % of dL* +2.9 is a swing you can weigh where 15 % of db* +0.3 is not. */
const FLAT = process.argv.includes('--control=flat') || process.argv.includes('--flat');
/* The clocks at which lavaBounceFlicker() sits on its own mean, inside one 4200 ms breath:
 * |f| <= 0.0017 at each. The pin is the FIRST of these (plus whole breaths) at which the thief is
 * also clip-free -- pinning the clock undoes the clip-stepping loop above it, and a thief caught
 * mid idle-break has no warm copy at all, which showed up as a flat da* +0.0 row for him. */
const PIN_CANDIDATES = [113, 858, 1866, 2334, 3342, 4087];
/* one 700 ms flicker period from the pin, at its own extremes: from clock 113 the multiplier
 * runs 0.9998 / 0.8569 (its minimum) / 0.9647 / 1.0715 (its maximum in this window). */
const LB5_OFFSETS = [0, 232, 414, 596];
const NEAR = [28, 23], FAR = [1, 13];
let ran = 0, bad = 0;
const failed = [];
/* An INFORMATIONAL line: printed, never counted. See LB3 for why one exists. */
const info = (id, name, detail) => {
  console.log('  INFO  ' + id + '  ' + name + '\n        ' + detail);
};
const ok = (id, name, pass, detail) => {
  ran++; if (!pass) { bad++; failed.push(id); }
  console.log('  ' + (pass ? 'PASS' : 'FAIL') + '  ' + id + '  ' + name + '\n        ' + detail);
};
const rgb = (c) => 'rgb(' + c[0].toFixed(0) + ',' + c[1].toFixed(0) + ',' + c[2].toFixed(0) + ')';
function lab(c) {
  const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const r = f(c[0]), g = f(c[1]), b = f(c[2]);
  let X = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  let Y = (0.2126 * r + 0.7152 * g + 0.0722 * b);
  let Z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const t = (v) => v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116;
  X = t(X); Y = t(Y); Z = t(Z);
  return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)];
}
const sign = (v) => (v >= 0 ? '+' : '') + v.toFixed(1);

let browser = null;
try {
  browser = await puppeteer.launch({ executablePath: CHROME_REAL, headless: 'new', args: ['--no-sandbox'] });
  const page = (await browser.pages())[0];
  await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
  await page.evaluateOnNewDocument(() => { const V = window.__V = { skipBody: false }; const od = CanvasRenderingContext2D.prototype.drawImage; CanvasRenderingContext2D.prototype.drawImage = function (img) { if (V.skipBody && arguments.length === 9 && arguments[3] === 128 && arguments[4] === 128) return; return od.apply(this, arguments); }; });
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html' +
                  (S41 ? '?cast=s41&drawn=on' + (FILL ? '&rimfill=on' : '') : ''),
                  { waitUntil: 'networkidle0' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 40000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all === true', { timeout: 60000 });
  if (S41) await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready === true', { timeout: 60000 });
  await page.evaluate('window.SwoobahXLPlay.__setManual(true); window.pinDrift(0);');
  await new Promise((r) => setTimeout(r, 2500));

  if (S41) {
    /* ══ S43 · CYAN ON THE RIGGED SET ══════════════════════════════════════════════════════ */
    const o = await page.evaluate((args) => {
      const NEAR = args[0], FAR = args[1], CONTROL = args[2], FLAT = args[3];
      const RIM_FRAC = args[4], CENTRE_FRAC = args[5], LB5_OFFSETS = args[6];
      const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL;
      const cv = document.getElementById('screen');
      const g = cv.getContext('2d', { willReadFrequently: true });
      const dpr = cv.width / cv.getBoundingClientRect().width;
      const p = P.__play();
      if (!p.ghosts) P.startRound();
      /* park cyan: dir null is the engine's own standing state (ghostsInit), so the idle sheet
       * plays and the pose cannot move between the on/off pair */
      const G = p.ghosts[0];
      G.dir = null; G.pdir = null; G.prog = 0; G.strikeAtMs = -1e9; G.spookAtMs = -1e9; G.tauntAtMs = -1e9;
      p.tik = null;
      P.__lavaFlickerOff(!!FLAT);
      const PIN_MS = 1866;                                  // the flicker's own mean (see header)
      P.__pinClock(PIN_MS);

      /* how many rim copies are in */
      const sh = window.SwoobahCastS41.__sheets().cyan || {};
      let rims = 0, sheets = 0;
      for (const clip in sh) for (const skin in sh[clip]) { sheets += 1; if (sh[clip][skin].rim) rims += 1; }

      function put(cell) { G.col = cell[0]; G.row = cell[1]; }
      function paint() {
        B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
        P.draw(g);
      }
      /* __ghostRect is in the SAME space P.draw() drew in, which is the space getImageData reads;
       * the S38 branch above multiplies by dpr because IT starts from cellToScreen. Mixing the two
       * silently reads the wrong window — measured as a 417-px body mask and a flat 0.0 delta on a
       * pass that was demonstrably drawing 135 px. So this one does not scale, and LB1 reports the
       * mask size so a wrong window can never again look like a dead pass. */
      function grabAt() {
        const r = P.__ghostRect(0);
        const pad = 4;
        const x0 = Math.max(0, Math.round(r[0] - pad)), y0 = Math.max(0, Math.round(r[1] - pad));
        const w = Math.round(r[2] + 2 * pad), h = Math.round(r[3] + 2 * pad);
        return { d: Array.from(g.getImageData(x0, y0, w, h).data), w: w, h: h,
                 x0: x0, y0: y0, rect: [r[0], r[1], r[2], r[3]] };
      }
      /* ONE sample: pass ON, pass OFF, and the plate with cyan hidden — same clock, same pose. */
      function sample(cell) {
        put(cell);
        P.__lavaBounceOff(!!CONTROL); P.__ghostsVisible(true); paint();
        const on = grabAt();
        P.__lavaBounceOff(true); paint();
        const off = grabAt();
        P.__ghostsVisible(false); paint();
        const bare = grabAt();
        P.__ghostsVisible(true); P.__lavaBounceOff(!!CONTROL); paint();
        const lb = P.__lavaBounce(cell[0], cell[1]);
        return { on: on, off: off, bare: bare, lb: lb, drawn: P.__s41Drawn(0),
                 rect: on.rect, x0: on.x0, y0: on.y0 };
      }
      const near = sample(NEAR), far = sample(FAR);
      /* raw sanity: how many pixels of the whole window the pass actually moved */
      let rawDiff = 0, rawMax = 0;
      for (let i = 0; i < near.on.d.length; i += 4) {
        const dd = Math.abs(near.on.d[i] - near.off.d[i]) + Math.abs(near.on.d[i + 1] - near.off.d[i + 1]) +
                   Math.abs(near.on.d[i + 2] - near.off.d[i + 2]);
        if (dd > 2) rawDiff += 1;
        if (dd > rawMax) rawMax = dd;
      }

      /* ---- LB5, on cyan: flicker live vs flicker pinned, at one clock, near band vs far ---- */
      const flick = [];
      for (let q = 0; q < LB5_OFFSETS.length; q++) {
        const t = PIN_MS + LB5_OFFSETS[q];
        P.__pinClock(t);
        put(NEAR);
        P.__lavaBounceOff(!!CONTROL);
        P.__ghostsVisible(false); paint();
        const bare = grabAt();
        P.__ghostsVisible(true);
        P.__lavaFlickerOff(!!FLAT); paint();
        const live = grabAt();
        P.__lavaFlickerOff(true); paint();
        const mean = grabAt();
        P.__lavaFlickerOff(!!FLAT);
        flick.push({ t: t, mul: P.__lavaFlicker(t).mul, live: live, mean: mean, bare: bare });
      }
      P.__pinClock(PIN_MS); put(NEAR); P.__lavaBounceOff(false); P.__lavaFlickerOff(false); paint();
      return { near: near, far: far, flick: flick, rims: rims, sheets: sheets,
               rawDiff: rawDiff, rawMax: rawMax, dpr: dpr, cw: cv.width, cssw: Math.round(cv.getBoundingClientRect().width),
               pinMul: P.__lavaFlicker(PIN_MS).mul, pinMs: PIN_MS, cast: P.__castS41() };
    }, [NEAR, FAR, CONTROL, FLAT, RIM_FRAC, CENTRE_FRAC, LB5_OFFSETS]);

    /* ── the analysis, in node: bands are measured off the BODY MASK's own centroid ───────── */
    const bands = (S) => {
      const { on, off, bare, lb } = S;
      const R2 = S.rect, w = S.on.w, h = S.on.h;
      const px = [];
      for (let i = 0; i < on.d.length; i += 4) {
        const dr = off.d[i] - bare.d[i], dg = off.d[i + 1] - bare.d[i + 1], db = off.d[i + 2] - bare.d[i + 2];
        if (dr * dr + dg * dg + db * db < 900) continue;      // not the character
        px.push(i / 4);
      }
      if (!px.length) return null;
      let cx = 0, cy = 0;
      for (const q of px) { cx += q % w; cy += Math.floor(q / w); }
      cx /= px.length; cy /= px.length;
      let R = 0, Rm = 0;
      for (const q of px) {
        const dx = (q % w) - cx, dy = Math.floor(q / w) - cy, d2 = dx * dx + dy * dy;
        if (d2 > R) R = d2;
        Rm += Math.sqrt(d2);
      }
      R = Math.sqrt(R) || 1; Rm = Rm / px.length || 1;
      /* THE RIM BAND IS MEASURED INWARD FROM THE SILHOUETTE, the way the bake defines it — a
       * chamfer distance transform over this frame's own body mask, band = 30 % of the MEAN
       * radius. Measuring it as a radial shell instead (r >= 0.7 R) is what the first cut did and
       * it selected the anti-aliased edge, where it duly measured a flat 0.0 on a pass that was
       * moving 135 px. The CENTRE stays radial (inner 40 % from the centroid), which is Tim's
       * wording and, for a ceiling, the stricter reading. */
      const inMask = new Uint8Array(w * h);
      for (const q of px) inMask[q] = 1;
      const dist = new Float32Array(w * h);
      for (let q = 0; q < w * h; q++) dist[q] = inMask[q] ? 1e9 : 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const q = y * w + x; if (!dist[q]) continue;
        let v = dist[q];
        if (x > 0) v = Math.min(v, dist[q - 1] + 3);
        if (y > 0) v = Math.min(v, dist[q - w] + 3);
        if (x > 0 && y > 0) v = Math.min(v, dist[q - w - 1] + 4);
        if (x < w - 1 && y > 0) v = Math.min(v, dist[q - w + 1] + 4);
        dist[q] = v;
      }
      for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
        const q = y * w + x; if (!dist[q]) continue;
        let v = dist[q];
        if (x < w - 1) v = Math.min(v, dist[q + 1] + 3);
        if (y < h - 1) v = Math.min(v, dist[q + w] + 3);
        if (x < w - 1 && y < h - 1) v = Math.min(v, dist[q + w + 1] + 4);
        if (x > 0 && y < h - 1) v = Math.min(v, dist[q + w - 1] + 4);
        dist[q] = v;
      }
      const band = Math.max(1.2, RIM_FRAC * Rm);
      const horiz = Math.abs(lb.dx) >= Math.abs(lb.dy);
      /* THE SPLIT IS IN THIRDS OF THE DRAWN BOX, NOT HALVES ABOUT THE CENTROID — the same
       * correction the S38 LB5 already carries in this file. drawLavaBounce tiles [0,1/3]
       * [1/3,2/3] [2/3,1] of the BOX along the lava axis at 1.0 / 0.45 / 0.0, so the middle band
       * straddles the centroid and a half-split puts pixels that DO get 0.45 of the pass on the
       * "far" side. Measured that way the far half moved +1.1 db* against the near half's +0.8,
       * which is not a defect in the pass, it is the wrong denominator. The near THIRD carries
       * the full bounce; the far THIRD is the band that is zero by design and must stay still. */
      const bx = R2[0] - (S.x0 || 0), by = R2[1] - (S.y0 || 0), bw = R2[2], bh = R2[3];
      const acc = { rim: [0, 0, 0, 0, 0, 0, 0], centre: [0, 0, 0, 0, 0, 0, 0], farrim: [0, 0, 0, 0, 0, 0, 0] };
      const add = (k, i) => { const v = acc[k];
        v[0] += on.d[i]; v[1] += on.d[i + 1]; v[2] += on.d[i + 2];
        v[3] += off.d[i]; v[4] += off.d[i + 1]; v[5] += off.d[i + 2]; v[6] += 1; };
      for (const q of px) {
        const i = q * 4, x = (q % w) - cx, y = Math.floor(q / w) - cy;
        const r = Math.sqrt(x * x + y * y) / R;
        /* u = position along the lava axis inside the DRAWN BOX, 0 at the lava side */
        let u = horiz ? ((q % w) - bx) / bw : (Math.floor(q / w) - by) / bh;
        if (horiz ? lb.dx >= 0 : lb.dy >= 0) u = 1 - u;
        if (r <= CENTRE_FRAC) add('centre', i);
        if (dist[q] / 3 <= band) {
          if (u <= 1 / 3) add('rim', i);            // the near third: band weight 1.0
          else if (u >= 2 / 3) add('farrim', i);    // the far third:  band weight 0.0
        }
      }
      const mk = (v) => v[6] ? { on: [v[0] / v[6], v[1] / v[6], v[2] / v[6]],
                                 off: [v[3] / v[6], v[4] / v[6], v[5] / v[6]], px: v[6] } : null;
      return { rim: mk(acc.rim), centre: mk(acc.centre), far: mk(acc.farrim), s: lb.s, R: R,
               Rm: Rm, band: band, px: px.length };
    };
    const bn = bands(o.near), bf = bands(o.far);
    const hue = (c) => { const L = lab(c); return Math.atan2(L[2], L[1]) * 180 / Math.PI; };
    const dh = (a, b) => { let d = hue(a) - hue(b); while (d > 180) d -= 360; while (d < -180) d += 360; return d; };


    ok('LB1', 'the s41 rim copies are all in (idle x3 + move x3 for cyan) and the body mask is real',
       o.rims === 6 && !!bn && bn.px >= 400,
       'rim copies ' + o.rims + ' of ' + o.sheets + ' sheets · alpha ' + o.cast.rim.alpha +
       ' · band ' + o.cast.rim.frac + ' of mean R, fading to ' + o.cast.rim.fade + 'x' +
       ' · hue cap ' + o.cast.rim.hueDeg + ' deg (bake)' +
       (o.cast.rim.fill ? ' · [CONTROL fill: the S38 whole-body bake]' : '') +
       ' · body mask ' + (bn ? bn.px : 0) + 'px (rim ' + (bn && bn.rim ? bn.rim.px : 0) +
       ' / centre ' + (bn && bn.centre ? bn.centre.px : 0) + ' / far ' + (bn && bn.far ? bn.far.px : 0) +
       ') · pass moved ' + o.rawDiff + 'px max ' + o.rawMax +
       ' · mean R ' + (bn ? bn.Rm.toFixed(1) : 0) + 'px, band ' + (bn ? bn.band.toFixed(1) : 0) +
       'px · drawn ' + (o.near.drawn ? o.near.drawn.clip + '/' + o.near.drawn.skin + ' cell ' + o.near.drawn.frame : '?'));
    ok('LB2', 'the two test squares really are near / far from magma',
       o.near.lb.s >= 0.9 && o.far.lb.s === 0,
       'near [' + NEAR + '] s=' + o.near.lb.s.toFixed(3) + ' towards [' + o.near.lb.dx.toFixed(2) + ',' +
       o.near.lb.dy.toFixed(2) + '] · far [' + FAR + '] s=' + o.far.lb.s.toFixed(3));

    /* LB3 — DEMOTED TO INFORMATIONAL, and this is the honest reading of the S43 verdict.
     *
     * It compares cyan's rim beside magma with the same rim away from it, as RENDERED. Two things
     * are wrong with counting that as a claim about the pass:
     *   - it is mostly the PLATE. The near square is lit stone next to open lava; suppressing the
     *     pass does not take the lava out of the board, so LB3 stayed GREEN under `--control`
     *     (measured db* +10.5 with the pass off). A gate line that cannot go red when the thing it
     *     names is removed is not gating that thing.
     *   - the obvious repair does not exist. "Pass-isolated spatial" would be
     *     (near on−off) − (far on−off); but the far square has s = 0, so `s41LavaRim` returns
     *     before it draws and (far on−off) is IDENTICALLY zero. The repair collapses into LB4,
     *     which already measures exactly that, at ⅔ floors, and which DOES go red under the
     *     control. Keeping both would be one claim counted twice.
     * So the number is still printed — it is the best single picture of what the player sees, and
     * a collapse in it is worth noticing — but it counts toward nothing. The pass is gated by LB4
     * (it arrives), LB5 (it flickers) and LB6 (it stays a rim). */
    const rn = bn && bn.rim, rf = bf && bf.rim;
    const l3b = rn && rf ? lab(rn.on)[2] - lab(rf.on)[2] : 0;
    const l3L = rn && rf ? lab(rn.on)[0] - lab(rf.on)[0] : 0;
    info('LB3', 'SPATIAL (RIM), informational — cyan\'s lava-facing rim beside magma vs the same ' +
                'rim away from it. NOT COUNTED: mostly the plate, and green with the pass off',
       'near rim ' + rgb(rn.on) + ' (' + rn.px + 'px) vs far rim ' + rgb(rf.on) + ' (' + rf.px + 'px)' +
       ' · db* ' + sign(l3b) + ' · dL* ' + sign(l3L) + ' · da* ' + sign(lab(rn.on)[1] - lab(rf.on)[1]));

    /* LB4 — EXACT on/off, on the rim band only, normalised to s = 1. L* remains the floor. Under
     * S45 ruling #5, b* may fall at most 0.5 below the off-lava value and hue may move at most 3 deg
     * away from the ember; the row reports all three so the accepted softening stays visible. */
    const k = bn && bn.s > 0.02 ? 1 / bn.s : 0;
    const d4b = rn ? (lab(rn.on)[2] - lab(rn.off)[2]) * k : 0;
    const d4L = rn ? (lab(rn.on)[0] - lab(rn.off)[0]) * k : 0;
    const EMBER = [0xff, 0x6a, 0x2a];
    const toEmber = rn ? Math.abs(dh(rn.off, EMBER)) - Math.abs(dh(rn.on, EMBER)) : 0;
    ok('LB4', 'EXACT (RIM) — pass on vs off, same square, same frame, on the lava-facing rim: at full ' +
              'proximity it is lighter (L* >= +' + LB4_L + ', the floor); b* falls no more than 0.5 below the off-lava value ' +
              'and hue turns away by at most 3 deg — the half-res rim’s measured softening accepted by Tim’s ' +
              'ruling 5, 2026-09-10; the old no-reversal guard is recorded as a FINDING in the header',
       !!rn && d4L >= LB4_L && d4b >= LB4_B_GUARD && toEmber >= LB4_HUE_GUARD,
       'rim @[' + NEAR + '] s=' + bn.s.toFixed(2) + ' ' + rn.px + 'px ' + rgb(rn.off) + ' -> ' + rgb(rn.on) +
       ' · dL* ' + sign(d4L) + ' (floor +' + LB4_L + ', margin ' + sign(d4L - LB4_L) + ')' +
       ' · at s=1 db* ' + d4b.toFixed(3) + ' (accepted guard: no more than 0.5 below off-lava; >= ' + LB4_B_GUARD.toFixed(1) + ')' +
       ' · hue movement toward ember ' + sign(toEmber) + ' deg (negative = away; accepted guard: away by at most 3 deg; >= ' + LB4_HUE_GUARD + ')' +
       ' · acceptance: Tim ruling 5, 2026-09-10; old no-reversal guard remains a FINDING in the header' +
       ' · da* ' + sign(rn ? (lab(rn.on)[1] - lab(rn.off)[1]) * k : 0) + ' (NOT a floor)' +
       ' · far-side rim db* ' + sign(bn.far ? (lab(bn.far.on)[2] - lab(bn.far.off)[2]) * k : 0));

    /* LB5 — the flicker, on the rim band */
    const rows5 = o.flick.map((f) => {
      const bl = bands({ on: f.live, off: f.mean, bare: f.bare, lb: o.near.lb,
                         rect: f.live.rect, x0: f.live.x0, y0: f.live.y0 });
      return { t: f.t, mul: f.mul,
               near: bl && bl.rim ? lab(bl.rim.on)[0] - lab(bl.rim.off)[0] : 0,
               far: bl && bl.far ? lab(bl.far.on)[0] - lab(bl.far.off)[0] : 0,
               px: bl && bl.rim ? bl.rim.px : 0 };
    });
    const spread = (a) => Math.max(...a) - Math.min(...a);
    const nearD = rows5.map((r) => r.near), farD = rows5.map((r) => r.far);
    const signOk = rows5.every((r) => (r.mul > 1 ? r.near >= -0.05 : r.near <= 0.05));
    ok('LB5', 'THE FLICKER — at ONE clock, flicker-live vs flicker-pinned moves cyan\'s lava-facing ' +
              'rim (>= ' + LB5_SWING + ' L*) and NOT his far third (<= ' + LB5_FAR + '), and it moves the ' +
              'way the multiplier says',
       spread(nearD) >= LB5_SWING && spread(farD) <= LB5_FAR && signOk,
       'rim L* swing ' + spread(nearD).toFixed(2) + ' (floor ' + LB5_SWING.toFixed(2) +
       ') · far-third swing ' + spread(farD).toFixed(2) + ' (ceiling ' + LB5_FAR.toFixed(2) +
       ') · sign tracks the multiplier: ' + signOk + '\n        ' +
       rows5.map((r) => 't=' + r.t + ' mul ' + r.mul.toFixed(3) + '  rim dL* ' + sign(r.near) +
         '  far dL* ' + sign(r.far) + '  (' + r.px + 'px)').join('\n        '));

    /* LB6 — THE CEILING: the centre does not move, and cyan stays cyan */
    const cn = bn && bn.centre;
    const dLc = cn ? lab(cn.on)[0] - lab(cn.off)[0] : 0;
    const drift = rn ? dh(rn.on, rn.off) : 0;
    ok('LB6', 'CEILING — the pass is a RIM: cyan\'s CENTRE (inner ' + (CENTRE_FRAC * 100) +
              ' % of the radius) moves <= 3 L*, and the rim\'s hue stays within ' + HUE_CAP_DEG +
              ' deg of the body\'s own hue',
       !!cn && !!rn && Math.abs(dLc) <= 3 && Math.abs(drift) <= HUE_CAP_DEG,
       'centre ' + (cn ? cn.px : 0) + 'px ' + (cn ? rgb(cn.off) + ' -> ' + rgb(cn.on) : '-') +
       ' · dL* ' + sign(dLc) + ' (ceiling 3.0)' +
       ' · rim hue ' + (rn ? hue(rn.off).toFixed(1) : '-') + ' deg -> ' + (rn ? hue(rn.on).toFixed(1) : '-') +
       ' deg = drift ' + sign(drift) + ' deg (ceiling ' + HUE_CAP_DEG + ')' +
       ' · centre da* ' + sign(cn ? lab(cn.on)[1] - lab(cn.off)[1] : 0) +
       ' db* ' + sign(cn ? lab(cn.on)[2] - lab(cn.off)[2] : 0));

    console.log('\n  ' + ran + ' assertions · ' + bad + ' failed · ' + (bad ? 'RED' : 'GREEN') +
                '  [cast=s41, cyan]' + (CONTROL ? '  [control: the pass suppressed]' : '') +
                (FLAT ? '  [control=flat]' : ''));
    if (CONTROL) {
      /* WHAT THIS CONTROL IS ENTITLED TO CLAIM, and what it is not.
       *   LB4 and LB5 ISOLATE THE PASS — both are an A/B at one clock on one pose where the only
       *     difference is the pass (or its flicker). With the pass suppressed they have nothing to
       *     see and must be RED. That is the control's claim and it is checked.
       *   LB3 does NOT isolate the pass. It is a SPATIAL claim about the rendered picture: cyan
       *     beside magma vs cyan away from it. Most of that difference is the PLATE — the near
       *     square is lit stone next to open lava — and suppressing the pass does not take the
       *     lava out of the board. Measured: LB3 stays green under this control (db* +10.5 with
       *     the pass off), and that is correct, not a leak. A control that demanded LB3 go red
       *     would be demanding the gate measure the plate as if it were the pass.
       *   LB6 is a CEILING. Removing the pass satisfies it trivially. Not this control's claim. */
      const good = failed.indexOf('LB4') >= 0 && failed.indexOf('LB5') >= 0 &&
                   failed.indexOf('LB1') < 0 && failed.indexOf('LB2') < 0;
      console.log('  control verdict: ' + (good ? 'CORRECT (LB4+LB5 red, LB1/LB2 green; LB3 measures ' +
                  'the rendered picture incl. the plate and LB6 is a ceiling — neither is this ' +
                  'control\'s claim)' : 'BROKEN') + ' · failures ' + JSON.stringify(failed));
      await browser.close(); process.exit(good ? 0 : 1);
    }
    if (FILL) {
      /* the rim is baked as the old S38 whole-body fill: LB6 — the ceiling — must go RED, because
       * a fill moves the sprite's CENTRE, which is the whole thing the ceiling forbids. LB1/LB2
       * must stay green (the copies are still there, the squares are still near/far). */
      const good = failed.indexOf('LB6') >= 0 && failed.indexOf('LB1') < 0 && failed.indexOf('LB2') < 0;
      console.log('  control=fill verdict: ' + (good ? 'CORRECT (LB6 red, LB1/LB2 green)' : 'BROKEN') +
                  ' · failures ' + JSON.stringify(failed));
      await browser.close(); process.exit(good ? 0 : 1);
    }
    if (FLAT) {
      const good = failed.indexOf('LB5') >= 0 && failed.indexOf('LB1') < 0 && failed.indexOf('LB2') < 0;
      console.log('  control=flat verdict: ' + (good ? 'CORRECT (LB5 red, LB1/LB2 green)' : 'BROKEN') +
                  ' · failures ' + JSON.stringify(failed));
      await browser.close(); process.exit(good ? 0 : 1);
    }
    await browser.close();
    process.exit(bad ? 1 : 0);
  }

  /* S46 r2 · LB5 MEASURES THE BODY ONLY (Tim, 2026-11-13). Since S46 the thief stands ABOVE his
   * contact shadow and the spot ring, and both now fall inside LB5's box: they are drawn with him,
   * so the (with thief) - (without thief) mask took them as "body", and neither flickers, so they
   * diluted the near third (0.48 measured, body alone 0.64). halves() now drops every pixel inside
   * either floor-ink ellipse. Their geometry is read, never mirrored: the shadow off the exported
   * PLAYER_SHADOW_* constants in the page, the spot ring's radius and squash out of the SERVED
   * js/xlplay.js here. The floor (0.60) and every other threshold are unchanged. */
  const SERVED_XLPLAY = await (await fetch('http://127.0.0.1:' + PORT + '/js/xlplay.js')).text();
  const SPOT_M = SERVED_XLPLAY.match(/var SPOT_R_CELLS = ([0-9.]+)/);
  const SPOT_Q = SERVED_XLPLAY.match(/ctx\.ellipse\(x, y, SPOT_R_CELLS \* s, SPOT_R_CELLS \* s \* ([0-9.]+)/);
  if (!SPOT_M || !SPOT_Q) throw new Error('LB5 body mask: SPOT_R_CELLS or the spot ellipse not found in the served js/xlplay.js');
  const FLOOR_INK = { spotR: Number(SPOT_M[1]), spotSquash: Number(SPOT_Q[1]) };

  const out = await page.evaluate((args) => {
    const NEAR = args[0], FAR = args[1], CONTROL = args[2], PIN_CANDIDATES = args[3], LB5_OFFSETS = args[4], FLAT = args[5];
    const GHOST_PARK = args[6], FLOOR_INK = args[7];
    const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL;
    const cv = document.getElementById('screen');
    const g = cv.getContext('2d', { willReadFrequently: true });
    const dpr = cv.width / cv.getBoundingClientRect().width;

    /* off any clip: the warm copies exist for the walk sheets only */
    let stepped = 0;
    while (P.__playerClip() && stepped < 400) { P.update(16); stepped += 1; }
    /* S38c . PIN THE CLOCK. See the header: the bounce alpha now flickers, and every number
     * below has to be the shipped MEAN rather than a photograph of whatever phase this run
     * happened to land on. Nothing calls update() after this line, so it holds. */
    P.__lavaFlickerOff(!!FLAT);
    let PIN_MS = null;
    for (let k = 0; k < 40 && PIN_MS === null; k++) {
      for (let c = 0; c < PIN_CANDIDATES.length; c++) {
        const t = PIN_CANDIDATES[c] + 4200 * k;
        P.__play().clockMs = t;
        if (!P.__playerClip()) { PIN_MS = t; break; }
      }
    }
    if (PIN_MS === null) PIN_MS = PIN_CANDIDATES[2];
    P.__play().clockMs = PIN_MS;
    const pinMul = P.__lavaFlicker().mul;

    function grab(cx, cy, r) {
      const x0 = Math.max(0, Math.round((cx - r) * dpr)), y0 = Math.max(0, Math.round((cy - r) * dpr));
      const n = Math.max(2, Math.round(2 * r * dpr));
      return { d: Array.from(g.getImageData(x0, y0, n, n).data) };
    }
    /* body pixels = where the character's own frame differs from the frame without it */
    function onBody(a, b, mask, bare) {
      let R1 = 0, G1 = 0, B1 = 0, R2 = 0, G2 = 0, B2 = 0, k = 0;
      for (let i = 0; i < a.d.length; i += 4) {
        const dr = mask.d[i] - bare.d[i], dg = mask.d[i + 1] - bare.d[i + 1], db = mask.d[i + 2] - bare.d[i + 2];
        if (dr * dr + dg * dg + db * db < 900) continue;
        R1 += a.d[i]; G1 += a.d[i + 1]; B1 += a.d[i + 2];
        R2 += b.d[i]; G2 += b.d[i + 1]; B2 += b.d[i + 2];
        k++;
      }
      return k ? { on: [R1 / k, G1 / k, B1 / k], off: [R2 / k, G2 / k, B2 / k], px: k } : null;
    }

    const LIFT = P.PLAYER_ART_LIFT_CELLS, RAD = P.PLAYER_ART_RADIUS_CELLS;
    function thiefBox(cell) {
      const xy = B.cellToScreen(cell[0], cell[1]);
      const s = P.__cellPx(cell[0], cell[1]);
      return [xy[0], xy[1] - LIFT * s, RAD * s];
    }

    /* ---- LB3: the thief, two squares, pass as shipped AND pass suppressed (S45: the second read
     * is what isolates the pass from the plate — see the header) ---- */
    function thiefAt(cell, away) {
      const box = thiefBox(cell);
      P.__lavaBounceOff(!!CONTROL);
      P.__placeAt(cell[0], cell[1]); P.repaint();
      const on = grab(box[0], box[1], box[2]);
      P.__lavaBounceOff(true); P.repaint();
      const off = grab(box[0], box[1], box[2]);
      P.__lavaBounceOff(!!CONTROL);
      P.__placeAt(away[0], away[1]); P.repaint();
      const bare = grab(box[0], box[1], box[2]);
      const m = onBody(on, off, off, bare);
      return m ? { on: [m.on[0], m.on[1], m.on[2], m.px], off: [m.off[0], m.off[1], m.off[2], m.px] }
               : { on: [0, 0, 0, 0], off: [0, 0, 0, 0] };
    }
    const nearT = thiefAt(NEAR, FAR), farT = thiefAt(FAR, NEAR);
    const near = nearT.on, far = farT.on;

    /* ---- LB4: every actor on its own square, pass ON vs pass OFF ---- */
    P.__ghostsVisible(true);
    P.__placeAt(NEAR[0], NEAR[1]);
    /* S45 · PARK THE GHOSTS. dir null is the engine's own standing state (ghostsInit); the squares
     * are the ones the product runs found them on, so the mean's composition is the build's. */
    const gl = P.__play().ghosts || [];
    for (let i = 0; i < gl.length && i < GHOST_PARK.length; i++) {
      gl[i].col = GHOST_PARK[i][0]; gl[i].row = GHOST_PARK[i][1];
      gl[i].dir = null; gl[i].pdir = null; gl[i].prog = 0;
    }
    P.repaint();
    const cast = [];
    function sample(label, cx, cy, r, cell, hide, show) {
      P.__lavaBounceOff(!!CONTROL); P.repaint();
      const on = grab(cx, cy, r);
      P.__lavaBounceOff(true); P.repaint();
      const off = grab(cx, cy, r);
      hide(); P.repaint();
      const bare = grab(cx, cy, r);
      show(); P.__lavaBounceOff(!!CONTROL); P.repaint();
      const m = onBody(on, off, off, bare);
      if (!m) return;
      cast.push({ label: label, cell: cell, s: P.__lavaBounce(cell[0], cell[1]).s,
                  on: m.on, off: m.off, px: m.px });
    }
    const pc = P.playerCell(), pb = thiefBox(pc);
    sample('thief ', pb[0], pb[1], pb[2], pc,
           function () { P.__placeAt(FAR[0], FAR[1]); }, function () { P.__placeAt(pc[0], pc[1]); });
    const gs = P.__play().ghosts || [];
    for (let i = 0; i < gs.length; i++) {
      const sc = P.__ghostScreen(i);
      sample('ghost' + i, sc.x, sc.y - sc.lift * sc.sq, 1.85 * sc.sq, [gs[i].col, gs[i].row],
             function () { P.__ghostsVisible(false); }, function () { P.__ghostsVisible(true); });
    }
    /* ---- LB5: THE FLICKER, isolated the way LB4 isolates the pass itself.
     * At each clock the thief is drawn TWICE -- flicker live, then flicker pinned at its mean
     * through __lavaFlickerOff -- so the pose, the breath, the walk frame and the body mask are
     * bit-for-bit the same and the ONLY difference is the multiplier. (Comparing one clock to
     * another instead would measure the breath: at 3 % scale the body mask itself moves, which is
     * what the first draft of this assertion was actually reporting.)
     *
     * THE SPLIT IS IN THIRDS, NOT HALVES, because that is what drawLavaBounce actually draws:
     * LAVA_BOUNCE_BANDS tiles [0,1/3] [1/3,2/3] [2/3,1] of the box at 1.0 / 0.45 / 0.0. A half
     * split puts band 2 -- which does flicker -- on the "far" side, and the first draft duly
     * measured the far half moving as much as the near one. The near THIRD carries the full
     * bounce and the far THIRD is the band that is zero by design and must stay still. ---- */
    P.__lavaBounceOff(!!CONTROL);
    const nb = thiefBox(NEAR);
    const dirv = P.__lavaBounce(NEAR[0], NEAR[1]);
    const nn = Math.max(2, Math.round(2 * nb[2] * dpr));
    const horiz = Math.abs(dirv.dx) >= Math.abs(dirv.dy);
    const sgn = horiz ? (dirv.dx >= 0 ? 1 : -1) : (dirv.dy >= 0 ? 1 : -1);
    /* S46 r2 · the floor ink under the thief at NEAR, in this grab's own pixels: the spot ring
     * centred ON the square, the contact shadow PLAYER_SHADOW_DROP_CELLS below it at its full
     * (un-shrunk) size, each grown by 1.5 device px for the anti-aliased edge. */
    const nxy = B.cellToScreen(NEAR[0], NEAR[1]), ns = P.__cellPx(NEAR[0], NEAR[1]);
    const gx0 = Math.max(0, Math.round((nb[0] - nb[2]) * dpr)), gy0 = Math.max(0, Math.round((nb[1] - nb[2]) * dpr));
    const inkE = [
      [nxy[0] * dpr, nxy[1] * dpr, FLOOR_INK.spotR * ns * dpr + 1.5, FLOOR_INK.spotR * FLOOR_INK.spotSquash * ns * dpr + 1.5],
      [nxy[0] * dpr, (nxy[1] + P.PLAYER_SHADOW_DROP_CELLS * ns) * dpr,
       P.PLAYER_SHADOW_RX_CELLS * ns * dpr + 1.5, P.PLAYER_SHADOW_RY_CELLS * ns * dpr + 1.5],
    ];
    function onFloorInk(px, py) {
      const X = gx0 + px + 0.5, Y = gy0 + py + 0.5;
      for (let e = 0; e < inkE.length; e++) {
        const u = (X - inkE[e][0]) / inkE[e][2], v = (Y - inkE[e][1]) / inkE[e][3];
        if (u * u + v * v <= 1) return true;
      }
      return false;
    }
    function halves(a, bare, mode, nbf) {
      const acc = [[0, 0, 0, 0], [0, 0, 0, 0]];
      for (let i = 0; i < a.d.length; i += 4) {
        const px = (i / 4) % nn, py = Math.floor((i / 4) / nn);
        const ref = mode === 'body' ? nbf : bare;
        const dr = a.d[i] - ref.d[i], dg = a.d[i + 1] - ref.d[i + 1], db = a.d[i + 2] - ref.d[i + 2];
        if (dr * dr + dg * dg + db * db < 900) continue;
        if (mode === 'ink' && onFloorInk(px, py)) continue;
        let t = horiz ? px / nn : py / nn;
        if (sgn < 0) t = 1 - t;                       // measure from the lava side inwards
        const band = t >= 2 / 3 ? 0 : (t < 1 / 3 ? 1 : -1);   // 0 = near third, 1 = far third
        if (band < 0) continue;                       // band 2 is the middle; it is neither claim
        const v = acc[band];
        v[0] += a.d[i]; v[1] += a.d[i + 1]; v[2] += a.d[i + 2]; v[3]++;
      }
      return acc.map(function (v) { return v[3] ? [v[0] / v[3], v[1] / v[3], v[2] / v[3], v[3]] : null; });
    }
    const flick = [];
    for (let q = 0; q < LB5_OFFSETS.length; q++) {
      const t = PIN_MS + LB5_OFFSETS[q];
      P.__play().clockMs = t;
      const inClip = !!P.__playerClip();
      P.__placeAt(FAR[0], FAR[1]); P.repaint();
      const bare = grab(nb[0], nb[1], nb[2]);
      P.__lavaFlickerOff(!!FLAT);
      P.__placeAt(NEAR[0], NEAR[1]); P.repaint();
      const live = grab(nb[0], nb[1], nb[2]);
      window.__V.skipBody = true; P.repaint(); const liveNB = grab(nb[0], nb[1], nb[2]); window.__V.skipBody = false;
      P.__lavaFlickerOff(true);
      P.repaint();
      const mean = grab(nb[0], nb[1], nb[2]);
      window.__V.skipBody = true; P.repaint(); const meanNB = grab(nb[0], nb[1], nb[2]); window.__V.skipBody = false;
      P.__lavaFlickerOff(!!FLAT);
      const modes = {};
      for (const mode of ['none', 'ink', 'body']) { const hl = halves(live, bare, mode, liveNB), hm = halves(mean, bare, mode, meanNB); modes[mode] = { liveNear: hl[0], liveFar: hl[1], meanNear: hm[0], meanFar: hm[1] }; }
      flick.push({ t: t, inClip: inClip, mul: P.__lavaFlicker(t).mul, modes: modes, liveNear: modes.ink.liveNear, liveFar: modes.ink.liveFar, meanNear: modes.ink.meanNear, meanFar: modes.ink.meanFar });
    }
    P.__lavaFlickerOff(!!FLAT);
    P.__play().clockMs = PIN_MS;
    P.__placeAt(NEAR[0], NEAR[1]);
    P.__lavaBounceOff(false);
    return { near: near, far: far, nearOff: nearT.off, farOff: farT.off,
             cast: cast, stepped: stepped, pinMul: pinMul, pinMs: PIN_MS, flick: flick,
             sNear: P.__lavaBounce(NEAR[0], NEAR[1]), sFar: P.__lavaBounce(FAR[0], FAR[1]),
             warm: P.__warmReady() };
  }, [NEAR, FAR, CONTROL, PIN_CANDIDATES, LB5_OFFSETS, FLAT, GHOST_PARK, FLOOR_INK]);

  ok('LB1', 'the ember copies are all in (12 walker sheets + 16 ghost sheets)',
     out.warm.walkers === 12 && out.warm.ghosts === 16, JSON.stringify(out.warm) + ' · clip-free after ' + out.stepped + ' steps');
  ok('LB2', 'the two test squares really are near / far from magma',
     out.sNear.s >= 0.9 && out.sFar.s === 0,
     'near [' + NEAR + '] s=' + out.sNear.s.toFixed(3) + ' towards [' + out.sNear.dx.toFixed(2) + ',' +
     out.sNear.dy.toFixed(2) + '] · far [' + FAR + '] s=' + out.sFar.s.toFixed(3));

  /* LB3 — the pass-isolated spatial term: (near on−off) − (far on−off). The far square has s = 0,
   * so the second bracket is zero by construction and the row is the thief's own on−off beside the
   * magma — normalised to s = 1 like LB4. The rendered near-vs-far picture is printed beside it
   * with the pass-off share, which is the plate's and the other lights' (measured +3.3 / +3.8). */
  const ln = lab(out.near), lf = lab(out.far), lno = lab(out.nearOff), lfo = lab(out.farOff);
  const k3 = out.sNear.s > 0.02 ? 1 / out.sNear.s : 0;
  const d3a = ((ln[1] - lf[1]) - (lno[1] - lfo[1])) * k3, d3b = ((ln[2] - lf[2]) - (lno[2] - lfo[2])) * k3;
  ok('LB3', 'SPATIAL, PASS-ISOLATED — the thief beside magma vs the same thief away from it, minus the ' +
            'same comparison with the pass suppressed, at s=1: a* >= +' + LB3_A + ', b* >= +' + LB3_B,
     d3a >= LB3_A && d3b >= LB3_B,
     'pass-isolated  da* ' + sign(d3a) + ' (floor +' + LB3_A + ', margin ' + sign(d3a - LB3_A) + ') · db* ' +
     sign(d3b) + ' (floor +' + LB3_B + ', margin ' + sign(d3b - LB3_B) + ')\n        ' +
     'as rendered: near ' + rgb(out.near) + ' (' + out.near[3] + 'px) vs far ' + rgb(out.far) + ' (' + out.far[3] +
     'px) · dL* ' + sign(ln[0] - lf[0]) + ' · da* ' + sign(ln[1] - lf[1]) + ' · db* ' + sign(ln[2] - lf[2]) +
     ' · of which the pass-off share (plate + other lights, NOT gated): da* ' + sign(lno[1] - lfo[1]) +
     ' db* ' + sign(lno[2] - lfo[2]));

  let sa = 0, sb = 0, n = 0;
  const lines = out.cast.map((c) => {
    const a = lab(c.on), b = lab(c.off);
    const da = a[1] - b[1], db = a[2] - b[2], k = c.s > 0.02 ? 1 / c.s : 0;
    /* ONLY actors with real signal go in the mean. 1/s is an exact rescale — the pass is linear
     * in s — but at s = 0.03 it multiplies the sample's own noise by 33, and a mean built out of
     * that is a number about the measurement, not about the build. */
    if (c.s >= 0.25) { sa += da * k; sb += db * k; n++; }
    return c.label + ' @[' + c.cell + '] s=' + c.s.toFixed(2) + ' ' + c.px + 'px ' +
           rgb(c.off) + ' -> ' + rgb(c.on) +
           '  da* ' + sign(da) + ' db* ' + sign(db) +
           '  (at s=1: da* ' + sign(da * k) + ' db* ' + sign(db * k) + ')';
  });
  ok('LB4', 'EXACT — with the pass vs without it, same square and same frame, on body pixels only, ' +
            'the cast MEAN at full proximity clears a* +' + LB4_A + ' / b* +' + LB4_B +
            ' (S45 floors for alpha 0.45; were +16 / +26, the plate\'s numbers)',
     n > 0 && sa / n >= LB4_A && sb / n >= LB4_B,
     'cast mean AT s=1  da* ' + sign(sa / Math.max(n, 1)) + ' (floor +' + LB4_A + ', margin ' +
     sign(sa / Math.max(n, 1) - LB4_A) + ') · db* ' + sign(sb / Math.max(n, 1)) + ' (floor +' + LB4_B +
     ', margin ' + sign(sb / Math.max(n, 1) - LB4_B) + ') over ' + n + ' actors\n        ' + lines.join('\n        '));
  /* ---- LB5 ---- */
  const dB = (a, b) => (a && b ? lab(a)[2] - lab(b)[2] : 0);
  const rows5 = out.flick.map((f) => ({
    t: f.t, mul: f.mul, inClip: f.inClip,
    near: dB(f.liveNear, f.meanNear), far: dB(f.liveFar, f.meanFar),
    px: f.liveNear ? f.liveNear[3] : 0,
  }));
  const nearD = rows5.map((r) => r.near), farD = rows5.map((r) => r.far);
  const spread = (a) => Math.max(...a) - Math.min(...a);
  const signOk = rows5.every((r) => (r.mul > 1 ? r.near >= -0.05 : r.near <= 0.05));
  ok('LB5', 'THE FLICKER — at ONE clock, flicker-live vs flicker-pinned moves the thief\'s lava-facing ' +
            'third (band 1.0) and not his far third (band 0.0), and it moves the way the multiplier says',
     spread(nearD) >= 0.6 && spread(nearD) >= 2 * spread(farD) && signOk,
     'near-third b* swing ' + spread(nearD).toFixed(2) + ' (floor 0.60) · far-third swing ' +
     spread(farD).toFixed(2) + ' · sign tracks the multiplier: ' + signOk +
     ' · LB3/LB4 pinned at clock ' + out.pinMs + ', multiplier ' + out.pinMul.toFixed(5) + '\n        ' +
     rows5.map((r) => 't=' + r.t + ' mul ' + r.mul.toFixed(3) + (r.inClip ? ' [CLIP]' : '') +
       '  near db* ' + sign(r.near) + '  far db* ' + sign(r.far) + '  (' + r.px + 'px)').join('\n        '));
  for (const mode of ['none', 'ink', 'body']) {
    const rr = out.flick.map((f) => ({ near: dB(f.modes[mode].liveNear, f.modes[mode].meanNear), far: dB(f.modes[mode].liveFar, f.modes[mode].meanFar), px: f.modes[mode].liveNear ? f.modes[mode].liveNear[3] : 0, pxFar: f.modes[mode].liveFar ? f.modes[mode].liveFar[3] : 0 }));
    console.log('  DIAG LB5 mask=' + mode + ' near swing ' + spread(rr.map((r) => r.near)).toFixed(3) + ' far swing ' + spread(rr.map((r) => r.far)).toFixed(3) + ' nearPx ' + rr.map((r) => r.px).join('/') + ' farPx ' + rr.map((r) => r.pxFar).join('/') + ' rows ' + rr.map((r) => r.near.toFixed(2)).join(','));
  }
} catch (e) {
  console.log('  FAIL  !! ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e));
  bad++;
} finally { if (browser) await browser.close(); }
console.log('\n  ' + ran + ' assertions · ' + bad + ' failed · ' + (bad ? 'RED' : 'GREEN') +
            (CONTROL ? '  [control: the pass suppressed]' : '') +
            (FLAT ? '  [control=flat: the flicker pinned at its mean, LB5 must be the ONLY red]' : ''));
/* Under --control the pass is suppressed: LB3 and LB4 isolate it by an A/B on one pose at one
 * clock and must go RED (S45: they can, now that their floors are the pass's and not the plate's);
 * LB5 has nothing to flicker and goes red with them. LB1/LB2 must stay green. */
if (CONTROL) {
  const good = failed.indexOf('LB3') >= 0 && failed.indexOf('LB4') >= 0 &&
               failed.indexOf('LB1') < 0 && failed.indexOf('LB2') < 0;
  console.log('  control verdict: ' + (good ? 'CORRECT (LB3+LB4 red, LB1/LB2 green)' : 'BROKEN') +
              ' · failures ' + JSON.stringify(failed));
  process.exit(good ? 0 : 1);
}
/* Under --control=flat the run is INVERTED: the flicker is pinned at its mean, so LB5 -- and only
 * LB5 -- must go RED. LB1/LB2 must stay green, and since S45 so must LB3/LB4: they measure the
 * shipped MEAN and are unaffected by pinning the flicker to that same mean (the pin sits at
 * 0.99975 against the flat 1.0, a 0.03 % difference on a +2.6 row). Before S45 they were red here
 * for a reason that predated the flicker -- S37h cut LAVA_BOUNCE_ALPHA 0.85 -> 0.45 without moving
 * their S37 floors -- and the verdict could not claim them. Now it does. */
if (FLAT) {
  const good = failed.length === 1 && failed[0] === 'LB5';
  console.log('  control=flat verdict: ' + (good ? 'CORRECT (LB5 the only red; LB1-LB4 green)' : 'BROKEN') +
              ' · failures ' + JSON.stringify(failed));
  process.exit(good ? 0 : 1);
}
process.exit(bad ? 1 : 0);
