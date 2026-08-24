/* MEASURE THE LEVITATION. Real Chrome, real canvas pixels.
 *
 * A test that clicks the Levitate stepper tests the stepper. This one reads the
 * board's own pixels back and asks the three questions that matter:
 *
 *   1. does the pellet actually RISE, by the number of pixels the notch claims?
 *   2. is there a contact SHADOW left on the ground square -- the thing that
 *      makes a lifted dot read as hovering instead of as a dot in the wrong
 *      square?
 *   3. is the board underneath UNCHANGED -- same dot rows, same route_cell for
 *      every pellet, at every notch? Levitation is a drawing offset; if the
 *      export moves, it is not.
 *
 * Every assertion carries its own must-fail control: notch 0 must measure a
 * rise of zero, and with the drift switched off two frames 800 ms apart must be
 * byte-identical. An instrument that cannot read "no" cannot be trusted on "yes".
 *
 * Serves on its own port and closes it in a finally (dev-server hygiene).
 *   node _qa-xl-levitate.mjs
 */
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';

const PORT = 5347;
const OUT = 'output/boardxl/tim/';
mkdirSync(OUT, { recursive: true });

/* must agree with the editor's own LIFT_STEPS -- read from the page below and
 * cross-checked against this, so the two can never drift apart silently */
const LIFT_STEPS = [0, 0.10, 0.18, 0.26, 0.36, 0.48];
const NOTCHES = LIFT_STEPS.length;

const html = readFileSync('tools/mapeditor/mapeditor.html');
const srv = createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end(html); });
await new Promise((r) => srv.listen(PORT, r));

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true, args: ['--no-sandbox', '--force-device-scale-factor=1'],
});
let fails = 0;
const ok = (name, pass, extra) => {
  if (!pass) fails++;
  console.log((pass ? '  PASS  ' : '  FAIL  ') + name + (extra ? '   ' + extra : ''));
};
const settle = (ms = 260) => new Promise((r) => setTimeout(r, ms));

try {
  const p = await browser.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e).split('\n')[0]));
  await p.setViewport({ width: 1900, height: 1200, deviceScaleFactor: 1 });
  await p.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle0' });
  await p.evaluate(() => localStorage.removeItem('swoobah-board-editor-v1'));
  await p.reload({ waitUntil: 'networkidle0' });
  await p.waitForFunction("document.getElementById('out').value.length>100", { timeout: 20000 });

  const spec = () => p.evaluate(() => JSON.parse(document.getElementById('out').value));

  /* The Levitate controls live in the Dots card, which is hidden on any other
   * layer -- so the layer has to be switched before the stepper is clickable. */
  await p.click('#lDot');
  await settle(250);

  /* Preview: the board as the game will draw it, nothing else on top. Pin the
   * drift to phase 0 so the numbers below are the LIFT and not where the wave
   * happened to be when the shutter opened. */
  await p.evaluate(() => {
    if (document.getElementById('bPreview').getAttribute('aria-pressed') !== 'true')
      document.getElementById('bPreview').click();
  });
  await p.evaluate(() => window.pinBob(0));
  await settle(350);

  let s = await spec();
  console.log(`\nboard: movement ${s.movement_grid.cols}x${s.movement_grid.rows}  ` +
    `${s.counts.dots}+${s.counts.power} pellets   lift notch ${s.pellet_render.lift_step}\n`);

  ok('the editor exports its lift ladder and it matches this instrument',
     Math.abs(s.pellet_render.lift_cells - LIFT_STEPS[s.pellet_render.lift_step]) < 1e-9,
     `${s.pellet_render.lift_cells} vs ${LIFT_STEPS[s.pellet_render.lift_step]}`);

  /* --- sample pellets, spread over the board, away from the edges --------- */
  const MC = s.movement_grid.cols, MR = s.movement_grid.rows;
  const cands = s.pellets.filter((q) => q.kind === 'dot' &&
    q.route_cell[0] > 2 && q.route_cell[0] < MC - 3 &&
    q.route_cell[1] > 1 && q.route_cell[1] < MR - 2);
  const step = Math.max(1, Math.floor(cands.length / 48));
  const SAMPLES = cands.filter((_, k) => k % step === 0).slice(0, 48);
  console.log(`  sampling ${SAMPLES.length} pellets of ${cands.length} eligible\n`);

  const setNotch = async (n) => {
    for (let k = 0; k < NOTCHES; k++) await p.click('#lfMinus');
    for (let k = 0; k < n; k++) await p.click('#lfPlus');
    await p.evaluate(() => window.pinBob(0));
    await settle(220);
  };

  /* THE REFERENCE FRAME. Colour alone cannot find the pellet: the plate under
   * it is painted LAVA, whose bright crests are as warm and as bright as
   * #ffd94a, and a window wide enough to hold a lifted pellet is wide enough to
   * hold lava on both sides of the corridor -- which drags the centroid back to
   * the middle and hides the very thing being measured. (It did exactly that
   * for two runs of this instrument.)
   *
   * So the pellets are switched off once, the board is captured with only the
   * plate and the path lights on it, and every later frame is measured as a
   * DIFFERENCE against it. What changed is the pellet. Nothing else moves. */
  const grabRef = () => p.evaluate(() => {
    const cv = document.getElementById('board');
    window.__ref = new Uint8ClampedArray(
      cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data);
    window.__refW = cv.width; window.__refH = cv.height;
  });

  /* Read the canvas back and, for every sample, measure two things in ONE pass:
   * where the pellet's yellow actually is, and how dark its ground square got. */
  const measure = (samples) => p.evaluate((samples) => {
    const cv = document.getElementById('board');
    const g = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    if (W !== window.__refW || H !== window.__refH)
      throw new Error('the canvas resized under the reference frame');
    const img = g.getImageData(0, 0, W, H).data;
    const ref = window.__ref;
    const cell = W / window.__MC;
    const at = (x, y) => { const o = (y * W + x) * 4; return [img[o], img[o + 1], img[o + 2]]; };
    const luma = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    /* pellet-coloured AND not what the reference frame had there */
    const isPellet = (x, y) => {
      const o = (y * W + x) * 4;
      if (!(img[o] > 195 && img[o + 1] > img[o] * 0.72 && img[o + 2] < 135)) return false;
      return Math.abs(img[o] - ref[o]) + Math.abs(img[o + 1] - ref[o + 1]) +
             Math.abs(img[o + 2] - ref[o + 2]) > 24;
    };

    return samples.map((q) => {
      const gx = q.at[0] * W, gy = q.at[1] * H;
      /* THE WINDOW HOLDS ONE PELLET AND ONLY ONE. Tim dotted nearly every lane
       * square, so the pellets form a lattice one cell apart -- and translating
       * a lattice inside a window wider than its period moves the centroid by
       * almost nothing, because as much enters the bottom edge as leaves the
       * top. A window that read 5 pellets reported a rise of zero while the
       * pellet was visibly off its square. So: half a cell either side, and
       * just past the top of the tallest notch above. */
      const X = cell * 0.33, UP = cell * 0.78, DOWN = cell * 0.28;
      let n = 0, sy = 0;
      for (let dy = -UP; dy <= DOWN; dy++) for (let dx = -X; dx <= X; dx++) {
        const x = Math.round(gx + dx), y = Math.round(gy + dy);
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        if (isPellet(x, y)) { n++; sy += y; }
      }
      /* The ground point: a short horizontal strip across the square's centre,
       * which is where the contact shadow is drawn. Averaged over 5 px so a
       * one-pixel-tall ellipse is not a coin toss. */
      let gl = 0, gn = 0, gyel = false;
      for (let dx = -2; dx <= 2; dx++) {
        const x = Math.round(gx + dx), y = Math.round(gy);
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        gl += luma(at(x, y)); gn++;
        if (isPellet(x, y)) gyel = true;
      }
      return { gy: gy, yellowN: n, yellowY: n ? sy / n : null,
               groundLuma: gn ? gl / gn : null, groundYellow: gyel, cell: cell };
    });
  }, samples);

  await p.evaluate((mc) => { window.__MC = mc; }, MC);
  await p.evaluate(() => window.setPellets(false)); await settle(250);
  await grabRef();
  await p.evaluate(() => window.setPellets(true)); await settle(250);
  console.log('  reference frame captured with the corridors eaten clean');

  /* --------------------------------- the ladder -------------------------- */
  const rows = [];
  let specFingerprint = null, cellPx = 0, exportMoved = [];
  for (let n = 0; n < NOTCHES; n++) {
    await setNotch(n);
    const sp = await spec();
    const fp = JSON.stringify({ dot: sp.dot_rows, route: sp.route_rows,
                                cells: sp.pellets.map((q) => q.route_cell) });
    if (specFingerprint === null) specFingerprint = fp;
    else if (fp !== specFingerprint) exportMoved.push(n);

    const m = await measure(SAMPLES);
    cellPx = m[0].cell;
    const seen = m.filter((q) => q.yellowN > 6);
    const rise = seen.map((q) => q.gy - q.yellowY);
    const mean = rise.reduce((a, b) => a + b, 0) / rise.length;
    const want = LIFT_STEPS[n] * cellPx;
    const lit = m.filter((q) => q.groundYellow).length;
    rows.push({ n, seen: seen.length, mean, want, of: m.length, lit });
    console.log(`  notch ${n}  lift ${LIFT_STEPS[n].toFixed(2)} cell` +
      `   measured rise ${mean.toFixed(2)} px   predicted ${want.toFixed(2)} px` +
      `   read on ${seen.length}/${m.length}   pellet still covering its square ${lit}/${m.length}`);
  }
  console.log('');

  ok('the export is byte-identical at every notch -- levitation is drawing only',
     exportMoved.length === 0,
     exportMoved.length ? 'moved at notch ' + exportMoved.join(',') : `${NOTCHES} notches, one fingerprint`);

  /* MUST-FAIL CONTROL: with no lift the instrument has to read zero. If notch 0
   * measures a rise, the measurement is picking up something that is not lift. */
  ok('CONTROL: notch 0 measures no rise', Math.abs(rows[0].mean) < 0.8,
     rows[0].mean.toFixed(3) + ' px');
  ok('CONTROL: at notch 0 the pellet is still sitting on its square',
     rows[0].lit === rows[0].of, `${rows[0].lit}/${rows[0].of}`);
  ok('at the top notch the pellet has cleared its square entirely',
     rows[NOTCHES - 1].lit === 0, `${rows[NOTCHES - 1].lit}/${rows[NOTCHES - 1].of}`);

  for (let n = 1; n < NOTCHES; n++) {
    const r = rows[n];
    ok(`notch ${n} rises ${r.want.toFixed(1)} px as claimed`,
       Math.abs(r.mean - r.want) <= Math.max(1.2, r.want * 0.16),
       `measured ${r.mean.toFixed(2)}`);
    ok(`notch ${n} is higher than notch ${n - 1}`, r.mean > rows[n - 1].mean + 0.4,
       `${rows[n - 1].mean.toFixed(2)} -> ${r.mean.toFixed(2)}`);
  }
  /* ------------------------------ the contact shadow ---------------------
   * A shadow cannot be measured against the stone around it: the pellet sits
   * on a PATH LIGHT, so its square is the brightest thing in the corridor with
   * or without a shadow on it. The only honest reference is the same frame
   * with the shadow switched off, which is what the dev hook is for. */
  await setNotch(4);
  const withS = await measure(SAMPLES);
  await p.evaluate(() => window.setShadow(false)); await settle(200);
  const noS = await measure(SAMPLES);
  await p.evaluate(() => window.setShadow(true)); await settle(200);
  const back = await measure(SAMPLES);

  const drops = withS.map((q, k) => noS[k].groundLuma - q.groundLuma);
  const darker = drops.filter((d) => d > 12).length;
  const meanDrop = drops.reduce((a, b) => a + b, 0) / drops.length;
  ok('the lifted pellet darkens its own square -- the contact shadow is really there',
     darker >= SAMPLES.length - 2,
     `${darker}/${SAMPLES.length} squares, mean ${meanDrop.toFixed(1)} luma`);
  /* MUST-FAIL CONTROL: with the shadow off the drop has to vanish. If it does
   * not, the number above is measuring something else. */
  const selfDrop = noS.map((q, k) => q.groundLuma - back[k].groundLuma);
  const selfMean = selfDrop.reduce((a, b) => a + b, 0) / selfDrop.length;
  ok('CONTROL: switching the shadow back on reproduces the same drop',
     Math.abs(selfMean - meanDrop) < 1.5, selfMean.toFixed(1) + ' vs ' + meanDrop.toFixed(1));
  ok('CONTROL: with no lift there is nothing to cast a shadow',
     await (async () => {
       await setNotch(0);
       const on = await measure(SAMPLES);
       await p.evaluate(() => window.setShadow(false)); await settle(200);
       const off = await measure(SAMPLES);
       await p.evaluate(() => window.setShadow(true)); await settle(200);
       return on.every((q, k) => Math.abs(off[k].groundLuma - q.groundLuma) < 0.5);
     })(), 'the shadow hook changes nothing at notch 0');

  /* --------------------------------- the drift --------------------------- */
  await setNotch(3);
  const hash = async () => createHash('sha256')
    .update(await p.evaluate(() => document.getElementById('board').toDataURL('image/png')))
    .digest('hex').slice(0, 16);

  await p.evaluate(() => window.unpinBob());
  await settle(120);
  const a1 = await hash(); await settle(800); const a2 = await hash();
  ok('with the drift ON the board is repainting', a1 !== a2, `${a1} / ${a2}`);

  /* MUST-FAIL CONTROL: off means off. Two frames 800 ms apart must be identical
   * -- which also proves the frame loop is not still running behind the toggle
   * and quietly burning the machine. */
  await p.click('#bBob'); await settle(300);
  const b1 = await hash(); await settle(800); const b2 = await hash();
  ok('CONTROL: with the drift OFF nothing repaints', b1 === b2, `${b1} / ${b2}`);

  /* off is the drift, not the lift -- a toggle that flattens the board would
   * pass the two checks above and still be wrong */
  const mOff = await measure(SAMPLES);
  const rOff = mOff.filter((q) => q.yellowN > 6);
  const offRise = rOff.reduce((a, q) => a + (q.gy - q.yellowY), 0) / rOff.length;
  ok('drift off still leaves the pellet lifted at its notch',
     Math.abs(offRise - LIFT_STEPS[3] * cellPx) <= Math.max(1.2, LIFT_STEPS[3] * cellPx * 0.16),
     `${offRise.toFixed(2)} px vs ${(LIFT_STEPS[3] * cellPx).toFixed(2)}`);

  const offSpec = await spec();
  ok('the drift toggle is exported', offSpec.pellet_render.drift === false);
  ok('the drift toggle changed no cell',
     JSON.stringify({ dot: offSpec.dot_rows, route: offSpec.route_rows,
                      cells: offSpec.pellets.map((q) => q.route_cell) }) === specFingerprint);
  await p.click('#bBob'); await settle(250);

  /* -------------------------------- evidence ----------------------------- */
  await setNotch(0);
  await p.screenshot({ path: OUT + 'qa-levitate-notch0.png' });
  await setNotch(3);
  await p.screenshot({ path: OUT + 'qa-levitate-notch3.png' });
  await setNotch(5);
  await p.screenshot({ path: OUT + 'qa-levitate-notch5.png' });
  await setNotch(2);
  await p.click('#vPersp'); await settle(500);
  await p.evaluate(() => window.pinBob(0)); await settle(200);
  await p.screenshot({ path: OUT + 'qa-levitate-plate.png' });

  const real = errs.filter((e) => !/ERR_NAME_NOT_RESOLVED|Failed to load resource/.test(e));
  ok('no page errors', real.length === 0, real.join(' | '));

  writeFileSync(OUT + 'levitate-ladder.json', JSON.stringify({
    cell_px: cellPx, lift_steps: LIFT_STEPS,
    rows: rows.map((r) => ({ notch: r.n, measured_px: +r.mean.toFixed(3),
                             predicted_px: +r.want.toFixed(3),
                             pellet_covering_its_square: r.lit, of: r.of }))
  }, null, 1));
} finally {
  await browser.close();
  srv.close();
}
console.log(fails ? `\n${fails} FAILED\n` : '\nall green\n');
process.exit(fails ? 1 : 0);
