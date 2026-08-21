/* census3c.mjs — PREREG-3c B2's hard bound, RE-RUN ON THE FACED BOARD.
 *
 * This is output/joint/census.mjs with exactly TWO changes, both necessary and
 * both stated: the PORT (5455 is inside the range this round was told not to
 * use) and the ARMS (that file sweeps RECESS_M; this one holds m at the shipped
 * value and sweeps the FACE, which is the variable of this round). The
 * statistic, the KIT, the frame, the thresholds and the shuffled control are
 * byte-for-byte the same transcription of _qa-lavatex.mjs:482-546.
 *
 * WHY THE CENSUS IS THE ONE THAT COULD STOP THE ROUND. A face is STONE OVER
 * LAVA. In a 1-cell VERTICAL wall the vein runs down the screen and only its
 * top is covered; in a 1-cell HORIZONTAL wall the vein runs ACROSS the screen
 * and the face hangs straight over the whole of it. DROPMOCK.txt:204 named this
 * coupling and this file is where it gets a number.
 *
 *   node output/face3c/census3c.mjs
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';
import { CHROME, PIN_ARGS } from '../pitch/grab.mjs';
import { serveF, HERE, f } from './f3lib.mjs';

const PORT = 5479;
const CSS_W = 377, DPR = 2.625, DEV_W = Math.round(CSS_W * DPR);   // _qa-lavatex.mjs:47
const SPOT = { col: 12, row: 25 };                                  // _qa-lavatex.mjs:50

const L = [];
const say = (s = '') => { L.push(s); console.log(s); };

/* ══ TRANSCRIBED — output/joint/census.mjs:35-117, itself _qa-lavatex.mjs:482-546 ══ */
const KIT = `
window.__J = (function () {
  const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze;
  const lum = (r, g, b) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  function frame(opt) {
    const devW = opt.devW, z = opt.z;
    const cv = document.createElement('canvas');
    cv.width = devW; cv.height = Math.round(devW * V.H / V.W);
    const x = cv.getContext('2d', { willReadFrequently: true });
    G.__setContextsForTest(x, cv);
    if (V.TEX) V.TEX.on(!!opt.tex);
    V.CAM.zoom(z);
    const s = G.newGame();
    if (!opt.spawn) { s.player.x = opt.col * V.TILE + V.TILE / 2; s.player.y = opt.row * V.TILE + V.TILE / 2; }
    if (opt.noCoins) for (let i = 0; i < s.grid.orbs.length; i++) { s.grid.orbs[i] = false; s.grid.power[i] = false; }
    x.clearRect(0, 0, cv.width, cv.height);
    G.render(s);
    if (opt.hideCast) {
      s.player.x = -9999; s.player.y = -9999;
      for (const h of (s.hunters || [])) { h.x = -9999; h.y = -9999; }
      x.clearRect(0, 0, cv.width, cv.height);
      G.render(s);
    }
    return { cv, x, w: cv.width, h: cv.height };
  }
  function legibility(tex, shuffle, DEV_W, CSS_W, SPOT) {
    const f2grid = G.newGame().grid;
    const fr = frame({ devW: DEV_W, z: 1.0001, col: SPOT.col, row: SPOT.row, tex, hideCast: true, noCoins: true });
    const small = document.createElement('canvas');
    small.width = CSS_W; small.height = Math.round(CSS_W * V.H / V.W);
    const sx = small.getContext('2d', { willReadFrequently: true });
    sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'high';
    sx.drawImage(fr.cv, 0, 0, small.width, small.height);
    const d = sx.getImageData(0, 0, small.width, small.height).data;
    const scale = small.width / V.W;
    const band = V.banner(2);
    const vals = [], lab = [];
    for (let r = 0; r < M.H; r++) for (let c = 0; c < M.W; c++) {
      const cell = V.cell(c, r);
      if (cell.cy > band.y0 - 6 && cell.cy < band.y1 + 6) continue;
      const x0 = Math.round((cell.x0 + (cell.x1 - cell.x0) * 0.2) * scale);
      const x1 = Math.round((cell.x0 + (cell.x1 - cell.x0) * 0.8) * scale);
      const y0 = Math.round((cell.y0 + (cell.y1 - cell.y0) * 0.2) * scale);
      const y1 = Math.round((cell.y0 + (cell.y1 - cell.y0) * 0.8) * scale);
      let s2 = 0, n = 0;
      for (let y = y0; y <= y1; y++) { if (y < 0 || y >= small.height) continue;
        for (let x = x0; x <= x1; x++) { if (x < 0 || x >= small.width) continue;
          const i = (y * small.width + x) * 4; s2 += lum(d[i], d[i + 1], d[i + 2]); n++; } }
      if (!n) continue;
      vals.push(s2 / n); lab.push(M.isWall(f2grid, c, r) ? 1 : 0);
    }
    let LB = lab;
    if (shuffle) {
      LB = lab.slice();
      let seed = 0x53574f42;
      for (let i = LB.length - 1; i > 0; i--) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const j = seed % (i + 1);
        const t = LB[i]; LB[i] = LB[j]; LB[j] = t;
      }
    }
    const open = [], lava = [];
    for (let i = 0; i < vals.length; i++) (LB[i] ? lava : open).push(vals[i]);
    const all = vals.slice().sort((a, b) => a - b);
    let best = { err: Infinity, th: 0 };
    for (let i = 0; i < all.length - 1; i++) {
      const th = (all[i] + all[i + 1]) / 2;
      const err = open.filter((v) => v > th).length + lava.filter((v) => v <= th).length;
      if (err < best.err) best = { err, th };
    }
    const med = (a) => { const s3 = a.slice().sort((p, q) => p - q); return s3[s3.length >> 1]; };
    return { cells: vals.length, openN: open.length, lavaN: lava.length, wrong: best.err,
             errPct: +(100 * best.err / vals.length).toFixed(2),
             openMed: +med(open).toFixed(5), lavaMed: +med(lava).toFixed(5),
             gapRatio: +((med(lava) + 0.05) / (med(open) + 0.05)).toFixed(3) };
  }
  /* ══ B2's FIRST CLAUSE, ON THE SAME FRAME ═════════════════════════════════
   * "the lava vein down every 1-cell wall stays continuous". Measured on the
   * WHOLE-BOARD frame (z 1.0001) and not on the followcam pose, because the
   * followcam pose does not contain the class most at risk: a face hangs
   * straight over a HORIZONTAL 1-cell wall's whole vein and only over the top
   * of a VERTICAL one's, and in the 393x852 pose 0 of the 46 horizontal 1-cell
   * wall cells are on screen at all.
   * The classifier is output/tilemock2/lib2.mjs:96 isLavaPx, inlined here
   * because a page cannot import a node module. Y > 0.09, hue in [0,60], s > 0.35. */
  const S2L = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  function isLavaPx(r, g, b) {
    const Y = 0.2126 * S2L(r) + 0.7152 * S2L(g) + 0.0722 * S2L(b);
    const mx = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255, d = mx - mn;
    let h = 0;
    if (d > 1e-9) {
      if (mx === r / 255) h = 60 * (((g / 255 - b / 255) / d) % 6);
      else if (mx === g / 255) h = 60 * ((b / 255 - r / 255) / d + 2);
      else h = 60 * ((r / 255 - g / 255) / d + 4);
    }
    if (h < 0) h += 360;
    return Y > 0.09 && h >= 0 && h <= 60 && (mx > 0 ? d / mx : 0) > 0.35;
  }
  function veins(DEV_W) {
    const g0 = G.newGame().grid;
    const w = (c, r) => (c < 0 || r < 0 || c >= V.COLS || r >= V.ROWS) ? false : M.isWall(g0, c, r);
    const fr = frame({ devW: DEV_W, z: 1.0001, col: 12, row: 25, tex: true, hideCast: true, noCoins: true });
    const d = fr.x.getImageData(0, 0, fr.w, fr.h).data;
    const k = fr.w / V.W;
    const H = [], VV = [];
    for (let r = 0; r < V.ROWS; r++) for (let c = 0; c < V.COLS; c++) {
      if (!w(c, r)) continue;
      const thinH = !w(c, r - 1) && !w(c, r + 1), thinV = !w(c - 1, r) && !w(c + 1, r);
      if (!thinH && !thinV) continue;
      const b = V.cell(c, r);
      const x0 = Math.round((b.x0 + (b.x1 - b.x0) * 0.2) * k), x1 = Math.round((b.x0 + (b.x1 - b.x0) * 0.8) * k);
      const y0 = Math.round((b.y0 + (b.y1 - b.y0) * 0.2) * k), y1 = Math.round((b.y0 + (b.y1 - b.y0) * 0.8) * k);
      let hot = 0, tot = 0;
      for (let y = y0; y <= y1; y++) { if (y < 0 || y >= fr.h) continue;
        for (let x = x0; x <= x1; x++) { if (x < 0 || x >= fr.w) continue;
          const i = (y * fr.w + x) * 4; tot++; if (isLavaPx(d[i], d[i + 1], d[i + 2])) hot++; } }
      if (!tot) continue;
      (thinH ? H : VV).push(hot / tot);
    }
    const q = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.max(0, Math.round(p * (s.length - 1)))] : NaN; };
    return { nH: H.length, nV: VV.length,
             deadH: H.filter((v) => v === 0).length, deadV: VV.filter((v) => v === 0).length,
             medH: q(H, 0.5), p10H: q(H, 0.1), medV: q(VV, 0.5), p10V: q(VV, 0.1) };
  }
  return { legibility, veins };
}());
`;
/* ══ end of the transcription ══════════════════════════════════════════════ */

const ARMS = [
  ['S0 SHIPPED (control)', 'face(false); R.farTrough(false);'],
  ['S1 + face           ', 'face(true);  R.farTrough(false);'],
  ['S2 + far trough     ', 'face(true);  R.farTrough(true);'],
  ['S1 faceComp OFF     ', 'face(true);  R.farTrough(false); R.faceComp(false);'],
  /* THE SIGN ALONE. The far-trough change is INDEPENDENT of the face, so if the
   * face has to wait for Tim it still matters whether the sign on its own is
   * census-safe — a decomposition, not an extra number. */
  ['S0 + far trough ONLY', 'face(false); R.farTrough(true);'],
];

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: [...PIN_ARGS], protocolTimeout: 600000 });
let server = null;
const out = [];
try {
  server = serveF(PORT, {});
  say('CENSUS — ROUTE-vs-LAVA ON THE FACED BOARD.  PREREG-3c B2.');
  say('='.repeat(112));
  say(`board rendered at ${DEV_W} device px, shown at ${CSS_W} CSS px (a Pixel 7's board), coins off, cast hidden.`);
  say('The statistic is the Bayes error of the best single brightness threshold over every cell.');
  say('Transcribed from _qa-lavatex.mjs:482-546 via output/joint/census.mjs; RECESS_M untouched at 0.469.');
  say('');
  say('  arm                     M      face px   cells   wall   open   WRONG   err%   openMed   lavaMed   gap   SHUFFLED');
  for (const [tag, set] of ARMS) {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
    await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
    await page.waitForFunction(() => {
      const g = window.SwoobahGame;
      return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.VIEW.TEX && g.VIEW.TEX.bakes() >= 1);
    }, { timeout: 30000 });
    await page.evaluate(`(function(){var R=window.SwoobahGame.VIEW.RECESS; R.${set}}())`);
    await page.evaluate(KIT);
    const r = await page.evaluate((DEV_W, CSS_W, SPOT) => ({
      M: window.SwoobahGame.VIEW.RECESS.M,
      face: window.SwoobahGame.VIEW.RECESS.face(),
      far: window.SwoobahGame.VIEW.RECESS.farTrough(),
      comp: window.SwoobahGame.VIEW.RECESS.faceComp(),
      live: window.__J.legibility(true, false, DEV_W, CSS_W, SPOT),
      ctl: window.__J.legibility(true, true, DEV_W, CSS_W, SPOT),
      veins: window.__J.veins(DEV_W),
      counts: window.SwoobahGame.VIEW.RECESS.counts(),
    }), DEV_W, CSS_W, SPOT);
    await page.close();
    out.push({ tag, ...r });
    say(`  ${tag}  ${f(r.M, 3)}  ${String(r.counts ? r.counts.face : 'n/a').padStart(9)}   ${String(r.live.cells).padStart(5)}  ${String(r.live.lavaN).padStart(5)}  ${String(r.live.openN).padStart(5)}   ` +
        `${String(r.live.wrong).padStart(5)}  ${f(r.live.errPct, 2).padStart(5)}   ${f(r.live.openMed, 5)}   ${f(r.live.lavaMed, 5)}  ${f(r.live.gapRatio, 3)}   ${String(r.ctl.wrong).padStart(5)}`);
  }
} finally {
  if (server) await new Promise((r) => server.close(r));
  await browser.close();
}
const ship = out[0];
say('');
say('THE BOUND: PREREG-3c B2 STOPS THE ROUND if the census exceeds 40 of 1150.');
say(`  this instrument reads ${ship.wrong = ship.live.wrong} of ${ship.live.cells} on the SHIPPED board through the seams`);
say('  (PREREG-3c B2 quotes 14 of 1150; output/joint/CENSUS.txt read 13; HANDOFF:337 says 16 and :902 says 11 of 1100).');
for (const o of out.slice(1))
  say(`  ${o.tag.trim()}  ->  ${o.live.wrong} of ${o.live.cells}   ${o.live.wrong > 40 ? '*** OVER THE BOUND — STOP, THIS IS TIM\'S CALL ***' : 'under the bound'}`);
say('  the SHUFFLED control is the must-fail arm: same brightnesses, a labelling that means nothing.');
say('');
say('B2, FIRST CLAUSE — THE VEIN DOWN EVERY 1-CELL WALL, on the SAME whole-board frame.');
say("  the lava FRACTION of each 1-cell wall cell's inner box, under the target's own isLavaPx.");
say('  arm                     HORIZONTAL n / dead / med / p10        VERTICAL n / dead / med / p10');
for (const o of out)
  say(`  ${o.tag}  ${String(o.veins.nH).padStart(9)} /${String(o.veins.deadH).padStart(5)} / ${f(o.veins.medH, 4)} / ${f(o.veins.p10H, 4)}` +
      `      ${String(o.veins.nV).padStart(8)} /${String(o.veins.deadV).padStart(5)} / ${f(o.veins.medV, 4)} / ${f(o.veins.p10V, 4)}`);
say('  the S0 row is the control: it must show the veins ALIVE, or the clause has no instrument.');
writeFileSync(join(HERE, 'CENSUS3C.json'), JSON.stringify(out, null, 1));
writeFileSync(join(HERE, 'CENSUS3C.txt'), L.join('\n') + '\n');
