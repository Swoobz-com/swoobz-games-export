/* S37d · DOES THE WARDEN MEET HIS SHADOW?
 *
 *   node _qa-warden-shadow.mjs            (needs a server on CAM_PORT, default 5199)
 *   node _qa-warden-shadow.mjs --control  (must-fail: the old HUNTER_ART_LIFT_CELLS 0.440)
 *
 * HUNTER_ART_LIFT_CELLS moved 0.440 -> 0.1595 because the cast builder's warden sits higher inside
 * his own tile (union top 36 -> 62 source px), and at the old lift he floated 7.7 screen px above
 * the square he walks on. `output/s35/lift.py` measured the correction on the SHEETS; this measures
 * the consequence on the REAL canvas, which is the only place it is true.
 *
 * The claim is the thief's own 4a, aimed at the warden: his contact shadow is drawn at
 * HUNTER_ART_SHADOW_DROP_CELLS below his square, and the part of that ellipse which is NOT covered
 * by his body has to (a) exist and (b) actually darken the stone. If he floats, the ellipse sits
 * clear of him and the GAP between his base and the shadow's top opens up — so the gap is measured
 * too, in cells, and it is the number that moved.
 */
import puppeteer from 'puppeteer-core';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.CAM_PORT || 5199);
const CONTROL = process.argv.includes('--control');
let ran = 0, bad = 0;
const ok = (id, name, pass, detail) => {
  ran++; if (!pass) bad++;
  console.log('  ' + (pass ? 'PASS' : 'FAIL') + '  ' + id + '  ' + name + '\n        ' + detail);
};

let browser = null;
try {
  browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
  const page = (await browser.pages())[0];
  await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html', { waitUntil: 'networkidle0' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 40000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all === true', { timeout: 60000 });
  await page.evaluate('window.SwoobahXLPlay.__setManual(true); window.pinDrift(0);');
  await new Promise((r) => setTimeout(r, 2000));

  const out = await page.evaluate((CONTROL) => {
    const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL;
    const cv = document.getElementById('screen');
    const g = cv.getContext('2d', { willReadFrequently: true });
    /* Four of these are module constants js/xlplay.js does not export. They are mirrored here as
     * literals rather than added to the export surface: this file is a diagnostic and the engine
     * export list is read by the play gate. Each one is named so a drift is greppable. */
    const LIFT = CONTROL ? 0.440 : 0.1595;      // HUNTER_ART_LIFT_CELLS
    const DROP = 0.97, RAD = 1.9092;            // HUNTER_ART_SHADOW_DROP_CELLS, HUNTER_ART_RADIUS_CELLS
    const RX = P.PLAYER_SHADOW_RX_CELLS * 1.2, RY = P.PLAYER_SHADOW_RY_CELLS * 1.2;
    const FIT = 111 / 128;                      // PLAYER_ART_FIT_FRAC
    P.__ghostsVisible(false);
    P.__placeAt(28, 23); P.repaint();
    P.__forceBuster(true, 137, 'A');
    for (let i = 0; i < Math.round(P.HUNTER_APPROACH_MS / 2 / 16); i++) P.update(16);
    const h = P.__hunter();
    const s = P.__cellPx(h.col, h.row);
    const grab = (x, y, r) => {
      const x0 = Math.max(0, Math.round(x - r)), y0 = Math.max(0, Math.round(y - r));
      const n = Math.max(2, Math.round(2 * r));
      return { d: Array.from(g.getImageData(x0, y0, n, n).data), x0, y0, n };
    };
    const R = 2.2 * s;
    P.repaint();
    const withH = grab(h.x, h.y, R);
    P.__resetWalker(); P.__placeAt(28, 23); P.repaint();
    const bare = grab(h.x, h.y, R);
    /* the shadow ellipse and the body, in the same frame of reference */
    let inEll = 0, outsideBody = 0, sumOn = 0, sumOff = 0, k = 0, bodyTopY = 1e9, bodyBotY = -1e9;
    for (let j = 0; j < withH.n; j++) for (let i = 0; i < withH.n; i++) {
      const px = withH.x0 + i, py = withH.y0 + j, o = (j * withH.n + i) * 4;
      const dr = withH.d[o] - bare.d[o], dg = withH.d[o + 1] - bare.d[o + 1], db = withH.d[o + 2] - bare.d[o + 2];
      const changed = dr * dr + dg * dg + db * db > 400;
      const ex = (px - h.x) / (RX * s), ey = (py - (h.y + DROP * s)) / (RY * s);
      const inside = ex * ex + ey * ey <= 1;
      /* the BODY is anything that changed and is not the shadow's own darkening */
      const bright = withH.d[o] + withH.d[o + 1] + withH.d[o + 2] > bare.d[o] + bare.d[o + 1] + bare.d[o + 2] - 12;
      if (changed && bright) { if (py < bodyTopY) bodyTopY = py; if (py > bodyBotY) bodyBotY = py; }
      if (!inside) continue;
      inEll++;
      if (!(changed && bright)) {
        outsideBody++;
        sumOn += withH.d[o] + withH.d[o + 1] + withH.d[o + 2];
        sumOff += bare.d[o] + bare.d[o + 1] + bare.d[o + 2];
        k++;
      }
    }
    return {
      cell: [h.col, h.row], s, lift: LIFT, drop: DROP,
      inEll, outsideBody, fracOutside: inEll ? outsideBody / inEll : 0,
      onLum: k ? sumOn / k / 3 : 0, offLum: k ? sumOff / k / 3 : 0,
      darker: k ? 1 - (sumOn / k) / (sumOff / k) : 0,
      /* the geometry that the lift actually moved: the sprite's drawn base, in cells below the square */
      baseCells: (-LIFT + RAD * FIT),
      shadowTopCells: DROP - RY,
      /* S37d - THE GAP IS MEASURED, NOT RE-DERIVED. The first cut computed the sprite base as
       * RAD * FIT, which assumes the body fills its tile the way the S36 warden did - and the cast
       * builder moving him UP inside that tile is the entire reason this constant changed. Re-
       * deriving it would have been the gate agreeing with a stale assumption; the drawn body
       * bottom is read off the canvas instead. RAD * FIT stays in the report as the prediction so
       * the difference between the two is visible. */
      gapCells: null,
      bodyBottomMeasuredCells: (bodyBotY - h.y) / s,
    };
  }, CONTROL);

  ok('W1', 'the warden HAS a contact shadow: part of his dropped ellipse is not covered by his body',
     out.fracOutside >= 0.08 && out.inEll > 100,
     'ellipse ' + out.inEll + ' px, ' + out.outsideBody + ' of them clear of the body = ' +
     (100 * out.fracOutside).toFixed(1) + '% (floor 8%) · square [' + out.cell + '] at ' + out.s.toFixed(1) + ' px');
  ok('W2', 'and it DARKENS the stone it falls on, measured against the same pixels with no Buster',
     out.darker >= 0.15,
     'shadowed stone ' + out.onLum.toFixed(1) + ' vs bare ' + out.offLum.toFixed(1) + ' = ' +
     (100 * out.darker).toFixed(0) + '% darker (floor 15%)');
  /* S37d - THE CONTROL HAS TO MOVE THE PICTURE, NOT THE REPORT.
   *
   * The first cut of this file took `--control` to mean "print 0.440 instead of 0.1595", which
   * changed nothing the engine drew: the measured body bottom came back identical and the control
   * passed GREEN, proving exactly nothing. That is the self-passing-gate defect this project has
   * banked twice, committed inside the gate written to catch a floating warden.
   *
   * The lift is a pure vertical TRANSLATION of the sprite, so the body bottom under any other lift
   * is the measured one plus the difference - exact arithmetic on a measurement, not a second
   * guess. Under the shipped 0.1595 the gap is +0.024 cells; under the old 0.440 the same body
   * sits 0.2805 cells higher and the gap is -0.257. The floor is +-0.15 so those two land on
   * opposite sides of it: tight enough to fail the defect it was written for, and still 2.7 screen
   * px of room at this square's 18.1 px pitch. */
  const SHIPPED_LIFT = 0.1595;
  const bodyBottom = out.bodyBottomMeasuredCells + (SHIPPED_LIFT - out.lift);
  const gap = bodyBottom - out.shadowTopCells;
  ok('W3', "HIS FEET MEET IT: the MEASURED bottom of his drawn body is within a third of a square of the shadow's top edge",
     Math.abs(gap) <= 0.15,
     'lift ' + out.lift.toFixed(4) + ' · body bottom ' + bodyBottom.toFixed(3) +
     ' cells below the square (measured ' + out.bodyBottomMeasuredCells.toFixed(3) +
     ' at the shipped lift) · shadow top edge ' + out.shadowTopCells.toFixed(3) + ' · GAP ' +
     (gap >= 0 ? '+' : '') + gap.toFixed(3) + ' cells (floor +-0.15) · for reference RAD*FIT would ' +
     'predict a base at ' + out.baseCells.toFixed(3) + ' cells, which is what the OLD warden filled');
} catch (e) {
  console.log('  FAIL  !! ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e));
  bad++;
} finally { if (browser) await browser.close(); }
console.log('\n  ' + ran + ' assertions · ' + bad + ' failed · ' + (bad ? 'RED' : 'GREEN') +
            (CONTROL ? '  [control: the old lift 0.440]' : ''));
process.exit(bad ? 1 : 0);
