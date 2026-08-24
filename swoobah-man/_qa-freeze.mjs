/**
 * _qa-freeze.mjs — how big is the pop when the board becomes a still life?
 * Not part of the build.
 *
 * boardIsSettled() stops the power-orb pulse the instant the round resolves, so
 * the death can actually come to rest. That means the orb radius snaps from
 * wherever the sine was to its mid-point. Worst case is a 1.1 px radius jump on
 * four orbs, on the same frame the player is killed. Measure it instead of
 * guessing: render the identical state as 'play' and as 'dying', at every phase
 * of the pulse, and count the pixels that move.
 */
import puppeteer from 'puppeteer-core';
const PORT = process.argv[2] || '5188';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'],
});
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 400));

const res = await page.evaluate(() => {
  const G = window.SwoobahGame, M = window.SwoobahMaze;
  /* Geometry from the engine, never hardcoded — this file used to assert a
   * 224x288 backbuffer and a three-argument test seam, both of which are gone
   * with the pixel pipeline. */
  const V = G.VIEW;
  const W = V.W, H = V.H;
  const mk = () => {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    return { c, x: c.getContext('2d', { willReadFrequently: true }) };
  };
  const A = mk(), B = mk();
  const out = [];
  for (let phase = 0; phase < 12; phase++) {
    const s = G.newGame();
    s.round.phase = { kind: 'active' };
    s.phase = 'play';
    s.frame = phase;                       // walk the whole sine period
    G.__setContextsForTest(A.x, A.c); G.render(s);
    // same state, only the phase label differs → isolates boardIsSettled()
    s.phase = 'dying'; s.warden = null;
    G.__setContextsForTest(B.x, B.c); G.render(s);
    const da = A.x.getImageData(0, 0, W, H).data;
    const db = B.x.getImageData(0, 0, W, H).data;
    /* Exclude the three regions that legitimately differ between the phases and
     * have nothing to do with the pulse freeze: the THE WARDEN banner plate,
     * the player's own box (his intake slot also stops), and the GATE tile
     * (its hum is now frozen by boardIsSettled() too). What is left is the
     * power orbs and nothing else. */
    /* THE THREE EXCLUSION BOXES, ALL PROJECTED — and the gate's is now READ
     * rather than assumed. It used to be `V.X + 13 * V.TILE, V.Y + 1 * V.TILE`,
     * a hardcoded (13,1) that happened to equal M.GATE on this board: correct by
     * coincidence, silently wrong the day the topology moves. And the flat
     * `V.X + col * V.TILE` mapping it was written in does not exist any more —
     * a tile is a trapezoid whose position depends on its depth. */
    const bn = V.banner(2);
    const pp = V.point(s.player.x, s.player.y);
    const px = pp.x, py = pp.y;
    const g = V.cell(M.GATE.col, M.GATE.row);
    let n = 0, all = 0;
    for (let i = 0; i < da.length; i += 4) {
      const x = (i / 4) % W, y = Math.floor((i / 4) / W);
      const differs = da[i] !== db[i] || da[i + 1] !== db[i + 1] || da[i + 2] !== db[i + 2];
      if (!differs) continue;
      all++;
      if (x >= bn.x0 && x < bn.x1 && y >= bn.y0 && y < bn.y1) continue;
      if (Math.abs(x - px) <= 8 && Math.abs(y - py) <= 8) continue;
      /* the gate's whole EXTRUDED box: the arch stands V.WALL above the row it
       * is cut into, so its footprint alone no longer covers it */
      if (x >= g.x0 - 2 && x <= g.x1 + 2 && y >= g.y0 - V.WALL - 2 && y <= g.y1 + 2) continue;
      n++;
    }
    out.push({ frame: phase, movedPx: n, allPx: all });
  }
  return { out, total: W * H, size: [W, H] };
});
await browser.close();
const worst = res.out.reduce((a, b) => (b.movedPx > a.movedPx ? b : a));
console.log(`\npulse-freeze pop, per sine phase (${res.size.join('x')} = ${res.total} px total):`);
console.log('  ' + res.out.map((r) => `f${r.frame}:${r.movedPx}`).join('  '));
console.log(`  WORST CASE: ${worst.movedPx} px (${(worst.movedPx / res.total * 100).toFixed(3)}% of the screen), at frame ${worst.frame}`);
