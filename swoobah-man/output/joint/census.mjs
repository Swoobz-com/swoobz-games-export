/* census.mjs — PREREG B4's HARD BOUND: the ROUTE-vs-LAVA census at m*.
 *
 * The measurement is TRANSCRIBED from the gate that owns it, _qa-lavatex.mjs
 * (its page-side `frame`, its `lum`, and its `legibility` at :482-546), so this
 * file measures the same statistic the gate measures rather than a lookalike.
 * It is transcribed and not imported because _qa-lavatex.mjs is a top-level
 * script with its own server, its own port and a git-pinned reference file:
 * importing it would run the whole 800-line probe.
 *
 * THE CONTROL RUNS FIRST AND ON THE SHIPPED BOARD (house law 2). PREREG B4
 * quotes "14 of 1150" from HANDOFF section 1; HANDOFF:337 says 16 of 1150 and
 * HANDOFF:902 says 11 of 1100. Three numbers from three runs. The bound this
 * file judges against is ITS OWN reading of the shipped board, measured in the
 * same process, minutes apart, with one variable.
 *
 *   node census.mjs 0.400 0.410 ...
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import puppeteer from 'puppeteer-core';
import { CHROME, PIN_ARGS } from '../pitch/grab.mjs';
import { serveAt, shippedM, HERE, f } from './jlib.mjs';

const PORT = 5455;
const CSS_W = 377, DPR = 2.625, DEV_W = Math.round(CSS_W * DPR);   // _qa-lavatex.mjs:47
const SPOT = { col: 12, row: 25 };                                  // _qa-lavatex.mjs:50
const MSHIP = shippedM();
const MS = process.argv.slice(2).map(Number).filter(Number.isFinite);
const SWEEP = MS.length ? MS : [0.440, 0.420, 0.400, 0.390];

const L = [];
const say = (s = '') => { L.push(s); console.log(s); };

/* _qa-lavatex.mjs's page-side toolkit, the parts this statistic needs. */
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
  /* _qa-lavatex.mjs:489-546, verbatim in form */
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
  return { legibility, M: window.SwoobahMaze, RECESS: V.RECESS };
}());
`;

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: [...PIN_ARGS], protocolTimeout: 600000 });
let server = null;
const out = [];
try {
  say('CENSUS — ROUTE-vs-LAVA, transcribed from _qa-lavatex.mjs:482-546.');
  say('='.repeat(96));
  say(`board rendered at ${DEV_W} device px, shown at ${CSS_W} CSS px (a Pixel 7's board), coins off, cast hidden.`);
  say('The statistic is the Bayes error of the best single brightness threshold over every cell.');
  say('');
  say('  arm                 page M    cells   wall   open   WRONG   err%   openMed   lavaMed   gap   SHUFFLED control');
  for (const m of [null, ...SWEEP]) {
    if (server) { await new Promise((r) => server.close(r)); server = null; }
    server = serveAt(PORT, m);
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
    await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
    await page.waitForFunction(() => {
      const g = window.SwoobahGame;
      return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.VIEW.TEX && g.VIEW.TEX.bakes() >= 1);
    }, { timeout: 30000 });
    await page.evaluate(KIT);
    const r = await page.evaluate((DEV_W, CSS_W, SPOT) => ({
      M: window.SwoobahGame.VIEW.RECESS.M,
      live: window.__J.legibility(true, false, DEV_W, CSS_W, SPOT),
      ctl: window.__J.legibility(true, true, DEV_W, CSS_W, SPOT),
    }), DEV_W, CSS_W, SPOT);
    await page.close();
    const want = m === null ? MSHIP : m;
    if (Math.abs(r.M - want) > 1e-9) throw new Error(`page reports RECESS_M ${r.M}, asked ${want}`);
    const tag = m === null ? `SHIPPED (control)` : `m = ${f(m, 3)}`;
    out.push({ m: r.M, shipped: m === null, ...r.live, ctlWrong: r.ctl.wrong });
    say(`  ${tag.padEnd(18)}  ${f(r.M, 3)}   ${String(r.live.cells).padStart(5)}  ${String(r.live.lavaN).padStart(5)}  ${String(r.live.openN).padStart(5)}   ${String(r.live.wrong).padStart(5)}  ${f(r.live.errPct, 2).padStart(5)}   ${f(r.live.openMed, 5)}   ${f(r.live.lavaMed, 5)}  ${f(r.live.gapRatio, 3)}   ${String(r.ctl.wrong).padStart(5)} wrong`);
  }
} finally {
  if (server) await new Promise((r) => server.close(r));
  await browser.close();
}
const ship = out.find((o) => o.shipped);
say('');
say(`THE BOUND: PREREG B4 stops the round if the census exceeds 40 of 1150.`);
say(`  this instrument reads ${ship.wrong} of ${ship.cells} on the SHIPPED board (PREREG B4 quotes 14 of 1150 from HANDOFF section 1;`);
say(`  HANDOFF:337 says 16 of 1150 and HANDOFF:902 says 11 of 1100 — three runs, three numbers).`);
for (const o of out) if (!o.shipped) say(`  m = ${f(o.m, 3)}  ->  ${o.wrong} of ${o.cells}   ${o.wrong > 40 ? '*** OVER THE BOUND — STOP ***' : 'under the bound'}`);
say('  the SHUFFLED control is the must-fail arm: same brightnesses, a labelling that means nothing.');
writeFileSync(join(HERE, 'CENSUS.json'), JSON.stringify(out, null, 1));
writeFileSync(join(HERE, 'CENSUS.txt'), L.join('\n') + '\n');
