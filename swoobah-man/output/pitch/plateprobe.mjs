/* plateprobe.mjs — WHY IS THE CAVERN PLATE FLAT?
 *
 * Adding a second crust pass to bakePlate() changed the exposed region by
 * exactly nothing: median 0.00236 and contrast 0.00009 before and after, to
 * five decimal places. A change that does nothing is not a tuning problem, it
 * is a change that never ran. This asks which.
 *
 *   node output/pitch/plateprobe.mjs [port]
 */
import { serveRepo, launch } from './grab.mjs';

const PORT = Number(process.argv[2] || 5486);
const { server } = serveRepo(PORT);
const browser = await launch();
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
  /* instrument bakePlate BEFORE the first render, by hooking the earliest thing
   * we can reach — the page is loaded with the game already running, so instead
   * count what the plate CONTAINS after the fact and compare it against a plate
   * baked now, with texCrust definitely present. */
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => {
    const g = window.SwoobahGame;
    return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.VIEW.CAM);
  }, { timeout: 40000 });

  const R = await page.evaluate(async () => {
    const G = window.SwoobahGame, V = G.VIEW;
    const S = G.state();
    S.paused = true;
    V.CAM.zoom(1.62);
    G.render(S);
    const cv = document.querySelector('canvas');

    /* Read the plate straight out of the live canvas in a region the board
     * cannot reach: the top-left corner at the far row, where the wedge is. */
    const x = cv.getContext('2d', { willReadFrequently: true });
    const strip = x.getImageData(0, 0, 40, 40).data;
    let lo = 1e9, hi = -1e9;
    for (let i = 0; i < strip.length; i += 4) {
      const v = strip[i] + strip[i + 1] + strip[i + 2];
      if (v < lo) lo = v; if (v > hi) hi = v;
    }

    /* Now the question that matters: has the plate been baked more than once,
     * and was texCrust available when it was? Neither is exported, so infer it —
     * force a REBAKE by moving the zoom (setZoom clears texBake; if it also
     * cleared plateBake the plate would re-derive) and see whether the corner
     * changes once the textures are definitely resolved. */
    const before = [lo, hi];
    V.CAM.zoom(1.61); G.render(S);
    V.CAM.zoom(1.62); G.render(S);
    const s2 = x.getImageData(0, 0, 40, 40).data;
    let lo2 = 1e9, hi2 = -1e9;
    for (let i = 0; i < s2.length; i += 4) {
      const v = s2[i] + s2[i + 1] + s2[i + 2];
      if (v < lo2) lo2 = v; if (v > hi2) hi2 = v;
    }
    return { before, after: [lo2, hi2],
             note: 'sum of RGB over a 40x40 corner block, min and max' };
  });
  console.log('\n  corner block (sum RGB) min/max');
  console.log(`    first render        ${R.before[0]} .. ${R.before[1]}   spread ${R.before[1] - R.before[0]}`);
  console.log(`    after a zoom cycle  ${R.after[0]} .. ${R.after[1]}   spread ${R.after[1] - R.after[0]}`);
  console.log(`\n  ${R.after[1] - R.after[0] > R.before[1] - R.before[0] + 2
    ? '==> THE PLATE GAINED TEXTURE ONLY AFTER A REBAKE. bakePlate caches on `k` alone,\n' +
      '      so the plate baked before texCrust existed and was never re-derived.'
    : '==> No change across a rebake. The plate is flat for a different reason —\n' +
      '      texCrust is either absent or invisible at this alpha.'}\n`);
} finally {
  await browser.close();
  server.close();
}
