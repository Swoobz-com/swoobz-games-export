/* fit31.mjs — DOES A 31-ROW BOARD FIT AT CAM_Z 1.01, AND DOES THE TEXTURED
 * BOARD ACTUALLY RENDER THERE?
 *
 * THE FREE WIN THIS ROUND WAS TOLD TO VERIFY ON DAY ONE. §4.0c:
 *   "drawBoardTex bails at CAM_Z < 1 so the real board never renders below zoom
 *    1.00, and at 1.01 only ~49 of 50 rows fit — which is why the whole-board
 *    HERO framing has been unproducible. A 31-row board fits comfortably at
 *    1.01, so the compact map likely dissolves that limitation for free."
 *
 * CITED, js/game.js:5332, in full:
 *   if (!TEX_ON || !CAM_ON || flash || CAM_Z < 1 || !texReady()) return false;
 * Note BOTH clauses: `CAM_ON` is false when CAM_Z === 1 exactly (js/game.js:886),
 * so the textured board needs CAM_Z STRICTLY GREATER THAN 1. 1.01 is the
 * smallest practical value, and that is why it is the value in the claim.
 *
 * ── WHAT "FITS" MEANS HERE, AND IT IS MEASURED TWO WAYS ────────────────────
 *   GEOMETRY  the board's four projected corners, read through the renderer's
 *             OWN V.povX / V.povY at the LIVE camera position, against the
 *             canvas box. Checked at the camera's centre AND at both ends of
 *             camClamp's range, because the follow camera does not sit still.
 *   PIXELS    how much non-transparent ink touches each canvas edge. A board
 *             that fits leaves the slab's own margin (PAD) transparent.
 *
 * MUST-FAIL CONTROL, in the same run: the SHIPPED 25x50 board at the same
 * CAM_Z 1.01. §4.0c says only ~49 of its 50 rows fit there. If this harness
 * reports the 50-row board as FITTING, its notion of "fits" is not sensitive to
 * the thing the round cares about and the 31-row verdict does not count.
 *
 *   node output/mapround/fit31.mjs [port]
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scaffold } from './board.mjs';
import { serve, assertTook } from './serve.mjs';
import { launch, openPage, DEVICES, LAYOUT_PROBE } from './pose.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const SHOTS = join(HERE, 'frames');
mkdirSync(SHOTS, { recursive: true });
const PORT = Number(process.argv[2] || 5843);
const L = [];
const say = (s = '') => { L.push(s); console.log(s); };

/* pose for a HERO still: everyone off the board, dots off (Tim's standing rule:
 * every art judgment is made dots-off), the camera driven to a named position,
 * the clock pinned, and then the frame read back. */
const HERO = `(function (o) {
  const G = window.SwoobahGame, V = G.VIEW;
  const S = G.state();
  S.paused = true;
  S.round.phase = { kind: 'active' };
  S.round.survived = 1e9; S.round.rung = 0; S.round.outcome = null;
  S.warden = null; S.idleFrames = 0; S.phase = 'play';
  G.COIN.draw(!!o.dots);
  const park = (e) => { e.x = -9999; e.y = -9999; e.col = -99; e.row = -99; };
  const put = (e, c, r) => { e.col = c; e.row = r; e.x = c * V.TILE + V.TILE / 2; e.y = r * V.TILE + V.TILE / 2; e.dir = 'up'; };
  S.hunters.forEach((h) => { park(h); h.eaten = true; });

  /* ── WHERE THE CAMERA IS, AND WHY IT IS SET THIS WAY ──────────────────────
   * setZoom() sets camReady = false (js/game.js:894), and render() CUTS the
   * camera onto its target on the first frame after that (js/game.js:...
   * "if (CAM_ON && !camReady) camCut(s)"). So the camera is placed by putting
   * the PLAYER where the camera should look and rendering ONCE — no ticking,
   * no easing, no filter to settle.
   *
   * ⚠ THE FIRST DRAFT OF THIS FILE GOT THIS EXACTLY BACKWARDS. It set the zoom,
   * PARKED the player at row -99 and then rendered — so the cut chased the
   * parked player, and povY0 is QUADRATIC in the row index, which sends a large
   * NEGATIVE row to a large POSITIVE y. Every case in the run silently measured
   * the same camera: the bottom of camClamp's range. Three named camera
   * positions returned three identical numbers, which is what gave it away. */
  V.CAM.zoom(o.zoom);
  const cc = o.where === 'min' ? 0 : (o.where === 'max' ? V.COLS - 1 : (V.COLS / 2) | 0);
  const rr = o.where === 'min' ? 0 : (o.where === 'max' ? V.ROWS - 1 : (V.ROWS / 2) | 0);
  put(S.player, cc, rr);
  S.frame = 0;
  G.render(S);                       // <- this is the CUT
  if (!o.cast) park(S.player);       // and this cannot move it: camReady is now true
  else put(S.player, cc, rr);
  S.frame = 0;
  /* ⚠ PAUSED IS A DRAWN BANNER (js/game.js:8302), and the first frames this
   * harness wrote had it stamped across the middle of every one. It is dropped
   * for exactly the width of the render call and put straight back BEFORE this
   * evaluate returns, so the page's own rAF loop never gets a live game — which
   * is output/pitch/grab.mjs's fourth source of non-determinism. */
  S.paused = false;
  G.render(S);
  S.paused = true;

  const cv = document.querySelector('canvas');
  const c = {
    farL: V.povX(0, 0), farR: V.povX(V.COLS, 0),
    nearL: V.povX(0, V.ROWS), nearR: V.povX(V.COLS, V.ROWS),
    top: V.povY(0), bot: V.povY(V.ROWS),
  };
  const x = cv.getContext('2d', { willReadFrequently: true });
  const im = x.getImageData(0, 0, cv.width, cv.height).data;
  const alphaAt = (px, py) => im[(py * cv.width + px) * 4 + 3];
  let edgeTop = 0, edgeBot = 0, edgeL = 0, edgeR = 0;
  for (let px = 0; px < cv.width; px++) { if (alphaAt(px, 0) > 8) edgeTop++; if (alphaAt(px, cv.height - 1) > 8) edgeBot++; }
  for (let py = 0; py < cv.height; py++) { if (alphaAt(0, py) > 8) edgeL++; if (alphaAt(cv.width - 1, py) > 8) edgeR++; }
  return {
    k: cv.width / V.W, corners: c, VIEW_W: V.W, VIEW_H: V.H,
    camAt: V.CAM.at(), half: { x: V.CAM.HALF.x, y: V.CAM.HALF.y },
    edge: { top: edgeTop, bot: edgeBot, left: edgeL, right: edgeR },
    canvas: { w: cv.width, h: cv.height },
    bakes: V.TEX.bakes(), texOn: V.TEX.on(), texSize: V.TEX.size(),
    png: cv.toDataURL('image/png'),
  };
})`;

const RESOLVED = JSON.parse(await (await import('node:fs/promises')).readFile(join(HERE, 'CAMERA.json'), 'utf8'));
const CAM = {
  POV_KX: RESOLVED.solve.POV_KX.toFixed(4),
  POV_KY: RESOLVED.solve.POV_KY.toFixed(4),
  POV_SQUASH: RESOLVED.solve.POV_SQUASH.toFixed(4),
};

const CASES = [
  { tag: 'CONTROL shipped 25x50, shipped camera', W: 25, H: 50, scaf: false, cam: null, z: 1.01 },
  { tag: 'scaffold 28x31, shipped camera',        W: 28, H: 31, scaf: true,  cam: null, z: 1.01 },
  { tag: 'scaffold 27x31, RE-SOLVED camera',      W: 27, H: 31, scaf: true,  cam: CAM,  z: 1.01 },
  { tag: 'scaffold 28x31, RE-SOLVED camera',      W: 28, H: 31, scaf: true,  cam: CAM,  z: 1.01 },
  { tag: 'scaffold 29x31, RE-SOLVED camera',      W: 29, H: 31, scaf: true,  cam: CAM,  z: 1.01 },
  { tag: 'scaffold 28x31, RE-SOLVED camera @1.00', W: 28, H: 31, scaf: true, cam: CAM,  z: 1.00 },
];

const rows = [];
let browser = null, server = null;
try {
  browser = await launch();
  for (const c of CASES) {
    const sub = {};
    if (c.scaf) sub.mazeSrc = (await scaffold(c.W, c.H)).src;
    if (c.cam) sub.cam = { ...c.cam };
    server = await serve(PORT, sub);
    try {
      const errs = [];
      const page = await openPage(browser, PORT, DEVICES.pixel7, (m) => errs.push(m));
      try {
        const took = await assertTook(page, {
          COLS: c.W, ROWS: c.H, scaffold: c.scaf || undefined,
          ...(c.cam ? { POV_KX: Number(c.cam.POV_KX), POV_KY: Number(c.cam.POV_KY) } : {}),
        });
        const lay = await page.evaluate(LAYOUT_PROBE);
        for (const where of ['centre', 'min', 'max']) {
          const r = await page.evaluate(`${HERO}({ zoom: ${c.z}, dots: false, cast: false, where: ${JSON.stringify(where)} })`);
          const at = r.camAt;
          /* ⚠ V.povX / V.povY ALREADY RETURN SCREEN px — they apply the camera
           * themselves when CAM_ON, and deliberately do NOT when CAM_Z is
           * exactly 1 (js/game.js:559,562). The first draft of this harness
           * re-applied the transform on top of them, which put the CAM_Z 1.00
           * row 21 px off the top of a canvas it actually fits inside, and gave
           * every 1.01 row a phantom 3 px right overhang. Read them as screen. */
          const boardL = Math.min(r.corners.farL, r.corners.nearL);
          const boardR = Math.max(r.corners.farR, r.corners.nearR);
          const box = { l: boardL, rr: boardR, t: r.corners.top, b: r.corners.bot };
          const over = { left: Math.max(0, -box.l), right: Math.max(0, box.rr - r.VIEW_W),
                         top: Math.max(0, -box.t), bot: Math.max(0, box.b - r.VIEW_H) };
          const fits = over.left + over.right + over.top + over.bot <= 0.001;
          rows.push({ tag: c.tag, W: c.W, H: c.H, z: c.z, where, cam: !!c.cam, at,
                      box, over, fits, edge: r.edge, bakes: r.bakes, texSize: r.texSize,
                      VIEW_W: r.VIEW_W, VIEW_H: r.VIEW_H, tileCSS: lay.tileCSS * c.z, errs: errs.slice(0, 2) });
          if (where === 'centre') {
            const name = `${c.tag.replace(/[^a-z0-9]+/gi, '-')}-z${c.z}.png`;
            writeFileSync(join(SHOTS, name), Buffer.from(r.png.split(',')[1], 'base64'));
            /* a second still WITH the cast on the board, for the look */
            const withCast = await page.evaluate(`${HERO}({ zoom: ${c.z}, dots: false, cast: true, where: 'centre' })`);
            writeFileSync(join(SHOTS, name.replace('.png', '-CAST.png')),
                          Buffer.from(withCast.png.split(',')[1], 'base64'));
            const withDots = await page.evaluate(`${HERO}({ zoom: ${c.z}, dots: true, cast: true, where: 'centre' })`);
            writeFileSync(join(SHOTS, name.replace('.png', '-DOTS.png')),
                          Buffer.from(withDots.png.split(',')[1], 'base64'));
          }
        }
      } finally { await page.close(); }
    } finally { await new Promise((r) => server.close(r)); server = null; }
  }

  say('');
  say('=======================================================================================================');
  say('  DOES THE WHOLE BOARD FIT? Pixel 7 412x915 DPR 2.625, dots OFF, everyone parked.');
  say('=======================================================================================================');
  say('');
  say('  overhang is in BASE screen px (TILE = 8). "fits" = zero overhang on all four sides.');
  say('');
  say('  case                                                 cam       tile CSS          camera   overhang L/R/T/B                  fits  bakes');
  say('  ' + '-'.repeat(135));
  for (const r of rows) {
    say(`  ${(r.tag + ' [' + r.where + ']').padEnd(46)} ${(r.cam ? 'RESOLVED' : 'shipped ').padEnd(8)} ` +
        `${r.tileCSS.toFixed(2).padStart(7)} ${('(' + r.at.x.toFixed(1) + ',' + r.at.y.toFixed(1) + ')').padStart(16)} ` +
        `${[r.over.left, r.over.right, r.over.top, r.over.bot].map((v) => v.toFixed(2).padStart(7)).join(' ')}   ` +
        `${(r.fits ? 'YES' : 'no').padStart(4)}  ${String(r.bakes).padStart(5)}`);
  }
  say('');
  const ctl = rows.filter((r) => r.tag.startsWith('CONTROL'));
  const ctlFits = ctl.every((r) => r.fits);
  say(`  MUST-FAIL CONTROL — the shipped 50-row board at the same CAM_Z 1.01:` +
      `  ${ctlFits ? 'REPORTED AS FITTING — the test is not sensitive, NO VERDICT' : 'does NOT fit, as required  OK'}`);
  if (ctl.length) {
    const worst = ctl.reduce((m, r) => (r.over.top + r.over.bot >= m.over.top + m.over.bot ? r : m), ctl[0]);
    say(`     its worst overhang is ${(worst.over.top + worst.over.bot).toFixed(2)} base px of DEPTH ` +
        `at [${worst.where}] — ${((worst.over.top + worst.over.bot) / (worst.VIEW_H / 50)).toFixed(2)} rows' worth.`);
  }
  say('');
  say('  bakes >= 2 means drawBoardTex RAN and rebuilt at the measured zoom. A row with');
  say('  bakes 1 and CAM_Z 1.00 is the textured board DECLINING to draw — js/game.js:5332');
  say('  needs CAM_ON, and CAM_ON is false at exactly 1.');

  writeFileSync(join(HERE, 'FIT31.json'), JSON.stringify(rows, null, 2));
  writeFileSync(join(HERE, 'FIT31.txt'), L.join('\n') + '\n');
  say('');
  say(`  wrote FIT31.json + FIT31.txt, and ${CASES.length * 3} frames into output/mapround/frames/`);
} catch (e) {
  say('FAILED: ' + e.stack);
  writeFileSync(join(HERE, 'FIT31.txt'), L.join('\n') + '\n');
  process.exitCode = 1;
} finally {
  if (server) await new Promise((r) => server.close(r));
  if (browser) await browser.close();
}
