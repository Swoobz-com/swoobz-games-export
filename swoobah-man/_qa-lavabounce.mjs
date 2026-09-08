/* S37 · THE LAVA-BOUNCE GATE (artotty, docs/COHESION-S37-artotty.md).
 *
 *   node _qa-lavabounce.mjs               (needs a server on CAM_PORT, default 5199)
 *   node _qa-lavabounce.mjs --control     (must-fail: the pass is suppressed, LB3/LB4 go red)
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
 * Floors: mean da* >= +16 and db* >= +26, artotty's numbers.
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
 */
import puppeteer from 'puppeteer-core';

const CHROME_REAL = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.CAM_PORT || 5199);
const CONTROL = process.argv.includes('--control');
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
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html', { waitUntil: 'networkidle0' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 40000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all === true', { timeout: 60000 });
  await page.evaluate('window.SwoobahXLPlay.__setManual(true); window.pinDrift(0);');
  await new Promise((r) => setTimeout(r, 2500));

  const out = await page.evaluate((args) => {
    const NEAR = args[0], FAR = args[1], CONTROL = args[2], PIN_CANDIDATES = args[3], LB5_OFFSETS = args[4], FLAT = args[5];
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

    /* ---- LB3: the thief, two squares, pass as shipped ---- */
    P.__lavaBounceOff(!!CONTROL);
    function thiefAt(cell, away) {
      const box = thiefBox(cell);
      P.__placeAt(cell[0], cell[1]); P.repaint();
      const on = grab(box[0], box[1], box[2]);
      P.__placeAt(away[0], away[1]); P.repaint();
      const bare = grab(box[0], box[1], box[2]);
      const m = onBody(on, on, on, bare);
      return m ? [m.on[0], m.on[1], m.on[2], m.px] : [0, 0, 0, 0];
    }
    const near = thiefAt(NEAR, FAR), far = thiefAt(FAR, NEAR);

    /* ---- LB4: every actor on its own square, pass ON vs pass OFF ---- */
    P.__ghostsVisible(true);
    P.__placeAt(NEAR[0], NEAR[1]);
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
    function halves(a, bare) {
      const acc = [[0, 0, 0, 0], [0, 0, 0, 0]];
      for (let i = 0; i < a.d.length; i += 4) {
        const px = (i / 4) % nn, py = Math.floor((i / 4) / nn);
        const dr = a.d[i] - bare.d[i], dg = a.d[i + 1] - bare.d[i + 1], db = a.d[i + 2] - bare.d[i + 2];
        if (dr * dr + dg * dg + db * db < 900) continue;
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
      P.__lavaFlickerOff(true);
      P.repaint();
      const mean = grab(nb[0], nb[1], nb[2]);
      P.__lavaFlickerOff(!!FLAT);
      const hl = halves(live, bare), hm = halves(mean, bare);
      flick.push({ t: t, inClip: inClip, mul: P.__lavaFlicker(t).mul,
                   liveNear: hl[0], liveFar: hl[1], meanNear: hm[0], meanFar: hm[1] });
    }
    P.__lavaFlickerOff(!!FLAT);
    P.__play().clockMs = PIN_MS;
    P.__placeAt(NEAR[0], NEAR[1]);
    P.__lavaBounceOff(false);
    return { near: near, far: far, cast: cast, stepped: stepped, pinMul: pinMul, pinMs: PIN_MS, flick: flick,
             sNear: P.__lavaBounce(NEAR[0], NEAR[1]), sFar: P.__lavaBounce(FAR[0], FAR[1]),
             warm: P.__warmReady() };
  }, [NEAR, FAR, CONTROL, PIN_CANDIDATES, LB5_OFFSETS, FLAT]);

  ok('LB1', 'the ember copies are all in (12 walker sheets + 16 ghost sheets)',
     out.warm.walkers === 12 && out.warm.ghosts === 16, JSON.stringify(out.warm) + ' · clip-free after ' + out.stepped + ' steps');
  ok('LB2', 'the two test squares really are near / far from magma',
     out.sNear.s >= 0.9 && out.sFar.s === 0,
     'near [' + NEAR + '] s=' + out.sNear.s.toFixed(3) + ' towards [' + out.sNear.dx.toFixed(2) + ',' +
     out.sNear.dy.toFixed(2) + '] · far [' + FAR + '] s=' + out.sFar.s.toFixed(3));

  const ln = lab(out.near), lf = lab(out.far);
  ok('LB3', 'SPATIAL — the thief beside magma is warmer than the same thief away from it (a* >= +16, b* >= +26)',
     (ln[1] - lf[1]) >= 16 && (ln[2] - lf[2]) >= 26,
     'near ' + rgb(out.near) + ' (' + out.near[3] + 'px) vs far ' + rgb(out.far) + ' (' + out.far[3] + 'px) · ' +
     'dL* ' + sign(ln[0] - lf[0]) + ' · da* ' + sign(ln[1] - lf[1]) + ' (floor +16) · db* ' +
     sign(ln[2] - lf[2]) + ' (floor +26)');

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
            'the cast MEAN at full proximity clears a* +16 / b* +26',
     n > 0 && sa / n >= 16 && sb / n >= 26,
     'cast mean AT s=1  da* ' + sign(sa / Math.max(n, 1)) + ' · db* ' + sign(sb / Math.max(n, 1)) +
     ' over ' + n + ' actors\n        ' + lines.join('\n        '));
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
} catch (e) {
  console.log('  FAIL  !! ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e));
  bad++;
} finally { if (browser) await browser.close(); }
console.log('\n  ' + ran + ' assertions · ' + bad + ' failed · ' + (bad ? 'RED' : 'GREEN') +
            (CONTROL ? '  [control: the pass suppressed]' : '') +
            (FLAT ? '  [control=flat: the flicker pinned at its mean, LB5 must be the ONLY red]' : ''));
/* Under --control=flat the run is INVERTED: the flicker is pinned at its mean, so LB5 -- and only
 * LB5 among the assertions this control can reach -- must go RED. LB1/LB2 must stay green.
 * LB3/LB4 are NOT part of this control's claim: they measure the shipped MEAN, they are unaffected
 * by pinning the flicker to that same mean, and (see the session report) they are red at HEAD for a
 * reason that predates the flicker -- S37h cut LAVA_BOUNCE_ALPHA 0.85 -> 0.45 without moving their
 * S37 floors. So the control asserts exactly what it is entitled to assert. */
if (FLAT) {
  const good = failed.indexOf('LB5') >= 0 && failed.indexOf('LB1') < 0 && failed.indexOf('LB2') < 0;
  console.log('  control=flat verdict: ' + (good ? 'CORRECT (LB5 red, LB1/LB2 green)' : 'BROKEN') +
              ' · failures ' + JSON.stringify(failed));
  process.exit(good ? 0 : 1);
}
process.exit(bad ? 1 : 0);
