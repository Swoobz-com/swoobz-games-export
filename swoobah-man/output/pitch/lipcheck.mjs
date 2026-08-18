/* lipcheck.mjs — DID THE RE-BAKE BRING THE FAR-ROW LIP BACK?
 *
 * Tim's target: the ridge's EXCESS over the stone plateau at the far row back
 * above +25% — "half of today's near-row contrast, floor not ceiling". Today's
 * reference points, measured at 377 CSS px by output/pitch/farnote.mjs:
 *
 *     flat camera (POV_KY 1)          +50.6%
 *     pitched, lip authored in cells  + 7.2%   <- the defect
 *
 * THE CONTROL IS THE COMPENSATION ITSELF. `VIEW.RECESS.lipComp(false)` rebakes
 * the same board with the per-row correction off — one variable, same process,
 * same field — so "the far-row lip is carried by the compensation" is measured
 * rather than asserted. If the treated and control numbers come out the same,
 * the change did not run and no verdict is available. That is not a
 * hypothetical: a grain pass earlier in this session changed its subject by
 * exactly nothing because a cache never re-derived.
 *
 * The ridge statistic is farnote.mjs's, unchanged, because the +50.6% and +7.2%
 * it has to be comparable with came from there.
 *
 *   node output/pitch/lipcheck.mjs [port]
 */
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, normalize } from 'node:path';
import { launch, savePng, ROOT } from './grab.mjs';
import { lumPlane, median } from './lattice.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.argv[2] || 5495);
const TARGET = 0.25;

/* a server that can serve a POV_KY = 1 build, for the flat baseline. The
 * substitution is on a STRING; js/game.js is never written. Same pattern as
 * _qa-recess.mjs's KYCTL control. */
let PATCH_KY = false, PATCH_KX = false;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') rel = '/index.html';
    const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
    if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    let b = await readFile(f);
    if (PATCH_KY && rel.replace(/\\/g, '/').endsWith('/js/game.js')) {
      let s = b.toString('utf8');
      const ry = /var POV_KY\s*=\s*[\d.]+;/, rx = /var POV_KX\s*=\s*[\d.]+;/;
      if (!ry.test(s) || !rx.test(s)) throw new Error('POV_K marker moved');
      s = s.replace(ry, 'var POV_KY     = 1.000;');
      /* ── AND KX TOO, WHEN ASKED, BECAUSE "FLAT" WAS AMBIGUOUS ──────────────
       * The +50.6% baseline Tim's +25% floor was set against came off
       * PANEL-CURRENT.png, which is POV_KX 1.3125 / POV_KY 1. Patching only KY
       * gives POV_KX 1.7224 / POV_KY 1 — a board that has never shipped and
       * that nobody measured. Two different "flat"s, and comparing the wrong
       * one is how a target loses its basis. */
      if (PATCH_KX) s = s.replace(rx, 'var POV_KX     = 1.3125;');
      b = Buffer.from(s, 'utf8');
    }
    res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream',
                         'cache-control': 'no-store' });
    res.end(b);
  } catch (e) { res.writeHead(500).end(String(e.message)); }
}).listen(PORT);
const browser = await launch();
const out = {};
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
  await page.waitForFunction(() => {
    const g = window.SwoobahGame;
    return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.VIEW.CAM);
  }, { timeout: 40000 });

  const shoot = async (comp) => {
    /* RELOAD EVERY TIME. The flat baseline is served by string substitution at
     * load, so a toggle alone would measure the previous build's projection. */
    await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
    await page.waitForFunction(() => {
      const g = window.SwoobahGame;
      return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast && g.VIEW.CAM);
    }, { timeout: 40000 });
    return page.evaluate(async (want) => {
    const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze;
    const cv = document.querySelector('canvas');
    const S = G.state();
    S.paused = true;
    if (!V.RECESS || typeof V.RECESS.lipComp !== 'function') throw new Error('VIEW.RECESS.lipComp seam missing');
    V.RECESS.lipComp(want);
    if (V.RECESS.lipComp() !== want) throw new Error('lipComp seam did not take');
    S.round.phase = { kind: 'active' };
    S.round.survived = 1e9; S.round.rung = 0; S.round.outcome = null;
    S.warden = null; S.phase = 'play'; S.paused = false;
    const c = 10, r = 23;
    if (M.isWall(S.grid, c, r)) throw new Error('probe tile is a WALL');
    S.player.x = c * V.TILE + V.TILE / 2; S.player.y = r * V.TILE + V.TILE / 2;
    S.player.col = c; S.player.row = r; S.player.dir = 'up';
    S.hunters.forEach((h) => { h.x = -999; h.y = -999; h.col = -9; h.row = -9; h.eaten = true; });
    G.tick(S); V.CAM.zoom(1.62); G.render(S); G.render(S);
    /* ── RESAMPLED TO 377 CSS px BEFORE ANYTHING IS MEASURED ─────────────────
     * The numbers this has to be comparable with (+50.6% flat, +7.2% pitched)
     * were taken by farnote.mjs on a 377-wide decode, and the ridge is a
     * different statistic at 1131 device px: three times the pixels across the
     * same band resolves a lip that the phone's own downsample smears. A first
     * version of this file measured the device buffer and read the CONTROL at
     * +27.6% against farnote's +7.2% for the same board — the discrepancy was
     * the resolution, not the lip. HANDOFF lesson 2 is absolute: judge at the
     * size the player gets. */
    const CSS_W = 377;
    const sm = document.createElement('canvas');
    sm.width = CSS_W; sm.height = Math.round(CSS_W * cv.height / cv.width);
    const sx2 = sm.getContext('2d', { willReadFrequently: true });
    sx2.imageSmoothingEnabled = true; sx2.imageSmoothingQuality = 'high';
    sx2.drawImage(cv, 0, 0, sm.width, sm.height);
    const im = sx2.getImageData(0, 0, sm.width, sm.height);
    let s = ''; const CH = 32768;
    for (let i = 0; i < im.data.length; i += CH) s += String.fromCharCode.apply(null, im.data.subarray(i, i + CH));
    const k = (cv.width / V.W) * (CSS_W / cv.width);   // logical -> CSS px
    const rows = [];
    for (let rr = 0; rr < V.ROWS; rr++) {
      const y = V.povY(rr + 0.5) * k;
      if (y >= 0 && y <= cv.height) rows.push({ r: rr, y, p: (V.povY(rr + 1) - V.povY(rr)) * k });
    }
    return { w: sm.width, h: sm.height, b64: btoa(s), devW: cv.width,
             yFar: rows[0].y, pFar: rows[0].p, rFar: rows[0].r };
    }, comp);
  };

  /* ── TWO RULERS, AND THE SECOND ONE IS WHY THE FIRST DISAGREES WITH ITSELF ──
   * farnote.mjs's ridge takes its peak within 3 CSS px of the step and its
   * PLATEAU from 6-10 CSS px further out. Both windows are in SCREEN px, and
   * that is fine on a board whose rows are all the same height. Under pitch it
   * is not: the flat far row is 20.8 CSS px tall and the pitched one is 10.0,
   * so "6-10 px out" goes from 0.29-0.48 of a cell to 0.60-1.00 of a cell —
   * across the whole causeway and into the NEXT POOL. The denominator stops
   * being stone, and a plateau made of lava is bright, so the ratio collapses.
   *
   * It is the identical defect the recess gate's FAR/NEAR arms had, in the
   * identical place: a vertical measurement carrying a horizontal ruler.
   *
   * So BOTH are reported. `screen` is farnote's, unchanged, because the +50.6%
   * and +7.2% Tim set his target against came from it. `cell` scales the same
   * windows by the row's own pitch, which is what makes a far row and a near
   * row comparable at all. Neither is quietly substituted for the other. */
  const RIDGE_REF_ROW = 20.8;             // the flat camera's far row, CSS px
  const ridgeOf = (R, mode) => {
    const img = { w: R.w, h: R.h, d: new Uint8ClampedArray(Buffer.from(R.b64, 'base64')) };
    const L = lumPlane(img);
    const f = mode === 'cell' ? R.pFar / RIDGE_REF_ROW : 1;
    const peakN = Math.max(1, Math.round(3 * f));
    const pLo = Math.max(peakN + 1, Math.round(6 * f)), pHi = Math.max(pLo + 1, Math.round(10 * f));
    const bandTop = Math.round(R.yFar), bandBot = Math.round(R.yFar + 6 * R.pFar);
    const ridges = [];
    for (let x = 6; x < img.w - 6; x += 3) {
      for (let y = bandTop + 12; y < Math.min(bandBot, img.h - pHi - 2); y++) {
        const a = L[y * img.w + x], b = L[(y + 1) * img.w + x];
        if (!(b > a * 2.2 && b > 0.10)) continue;
        let peak = 0;
        for (let kk = 1; kk <= peakN; kk++) peak = Math.max(peak, L[(y - kk) * img.w + x]);
        const win = [];
        for (let kk = pLo; kk <= pHi; kk++) win.push(L[(y - kk) * img.w + x]);
        const plateau = median(win);
        if (plateau > 1e-4) ridges.push(peak / plateau);
        y += 6;
      }
    }
    return { ridge: median(ridges), n: ridges.length, img, peakN, pLo, pHi };
  };

  /* THE FLAT BASELINE IS MEASURED, NOT REMEMBERED. +50.6% came off a different
   * frame in a different run; on a metric under suspicion, the reference point
   * has to come through the same code as the subjects. POV_KY is substituted in
   * a served string — js/game.js is never written. */
  PATCH_KY = true; PATCH_KX = true;
  const shipped = await shoot(true);        // KX 1.3125 / KY 1 — the board farnote called CURRENT
  PATCH_KX = false;
  const flat = await shoot(true);           // KX 1.7224 / KY 1 — flat pitch, shipped convergence
  PATCH_KY = false;
  const on = await shoot(true);
  const off = await shoot(false);

  const SUB = [['CURRENT KX1.31 KY1', shipped], ['flat KX1.72 KY1', flat],
               ['PITCH, comp OFF', off], ['PITCH, comp ON', on]];
  await savePng(page, join(HERE, 'LIP-ON.png'), ridgeOf(on, 'screen').img);
  await savePng(page, join(HERE, 'LIP-OFF.png'), ridgeOf(off, 'screen').img);

  console.log(`\n  far row: flat r${flat.rFar} ${flat.pFar.toFixed(1)} CSS px tall · pitched r${on.rFar} ${on.pFar.toFixed(1)} CSS px`);
  console.log(`  measured on a ${on.w}px decode of a ${on.devW}px device buffer\n`);
  console.log('  subject             SCREEN ruler (farnote\'s)      CELL ruler (depth-aware)      windows');
  console.log('  ' + '-'.repeat(94));
  const R2 = {};
  for (const [name, S] of SUB) {
    const a = ridgeOf(S, 'screen'), b = ridgeOf(S, 'cell');
    R2[name] = { screen: a.ridge - 1, cell: b.ridge - 1, n: a.n, pFar: S.pFar };
    console.log(`  ${name.padEnd(19)} ${a.ridge.toFixed(4)}  +${((a.ridge - 1) * 100).toFixed(1)}%`.padEnd(52) +
      `${b.ridge.toFixed(4)}  +${((b.ridge - 1) * 100).toFixed(1)}%`.padEnd(30) +
      `peak${b.peakN} plateau${b.pLo}-${b.pHi}`);
  }
  const exOn = R2['PITCH, comp ON'].screen, exOff = R2['PITCH, comp OFF'].screen;
  const cOn = R2['PITCH, comp ON'].cell, cOff = R2['PITCH, comp OFF'].cell;
  const cFlat = R2['flat KX1.72 KY1'].cell;
  const sCur = R2['CURRENT KX1.31 KY1'].screen;
  console.log(`\n  THE BASELINE RECONCILIATION. farnote.mjs read the CURRENT board at +50.6% on the`);
  console.log(`  screen ruler; this instrument reads it at +${(sCur * 100).toFixed(1)}%.`);
  console.log(`    ${Math.abs(sCur - 0.506) < 0.08
    ? 'RECONCILED — the two agree, so +50.6% was sound and the earlier +12.2% was the\n'
      + '    WRONG BOARD (KX 1.7224 / KY 1, which has never shipped and nobody measured).'
    : 'STILL DOES NOT RECONCILE — the gap is not the KX difference. The +25% target has\n'
      + '    no established basis and must not be scored against until this is explained.'}`);
  console.log(`\n  CONTROL: comp ON and comp OFF must differ, or the change did not run.`);
  console.log(`    screen |on-off| ${Math.abs(exOn - exOff).toFixed(5)} · cell |on-off| ${Math.abs(cOn - cOff).toFixed(5)}` +
    `  -> ${Math.abs(cOn - cOff) > 1e-4 ? 'OK, it ran' : 'NO VERDICT — identical'}`);
  console.log(`\n  TIM'S TARGET: far-row ridge excess >= +${(TARGET * 100).toFixed(0)}%, a floor.`);
  console.log(`    on the SCREEN ruler he set it against:  +${(exOn * 100).toFixed(1)}%  -> ${exOn >= TARGET ? 'PASS' : 'MISS'}`);
  console.log(`    on the CELL ruler, against flat's own +${(cFlat * 100).toFixed(1)}%:  +${(cOn * 100).toFixed(1)}%` +
    `  -> ${cOn >= TARGET ? 'PASS' : 'MISS'}`);
  console.log(`    recovery of the flat board's lip, cell ruler: ${(cOn / cFlat * 100).toFixed(0)}%` +
    ` (uncompensated ${(cOff / cFlat * 100).toFixed(0)}%)\n`);
  out.subjects = R2;
  out.target = TARGET;
  out.pass = exOn >= TARGET;
  if (!out.pass) process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
writeFileSync(join(HERE, 'LIPCHECK.json'), JSON.stringify(out, null, 2));
