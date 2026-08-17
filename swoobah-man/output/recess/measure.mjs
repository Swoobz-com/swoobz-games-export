/* THE PRE-REGISTERED INSTRUMENT, RUN ON THE REAL BOARD RENDER.
 *
 * output/tilemock2/metric.mjs is IMPORTED, not transcribed, so "the same
 * instrument on the board that judged the tile" is a property of the call graph
 * and not a claim in a report. The three bars come from tilemock2's own run and
 * are NOT re-derived here:
 *
 *     gap 1  per-stone shading   >= 1.100     (tile 1.121 · reference 1.034)
 *     gap 3  spill  S_Y          >= 1.4431    (tile 2.0181 · reference 1.7385)
 *     gap 3  spill  S_W          >= 1.2535    (tile 1.3560 · reference 1.4225)
 *     light axis L               (0.298, -0.955), frozen from the reference
 *
 * THE SCALE IS THE REFERENCE'S. The instrument measures at 50 px per tile, so
 * the board is rendered at the device width that puts a mid-board cell at
 * exactly 50 device px under the SHIPPED camera, and a square ROI is cut from
 * the middle of the frame. Nothing is resampled.
 *
 * THE FLAT CONTROL runs in the SAME browser process off the SAME field with one
 * variable — VIEW.RECESS.flat(true) zeroes the per-stone bevel and the spill —
 * so the instrument is shown to still read flat when flat is what it sees.
 *
 *   node measure.mjs [port]
 */
import puppeteer from 'puppeteer-core';
import { readFile } from 'node:fs/promises';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { measureAll, cc, edt } from '../tilemock2/metric.mjs';
import { lumB, hsv, s2l, isLavaPx, median, quant, savePixels, openPage, nnUp, crop } from '../tilemock2/lib2.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const PORT = Number(process.argv[2] || 5394);
mkdirSync(HERE, { recursive: true });

/* THE BARS, from output/tilemock2/MEASUREMENT.txt. NOT re-derived. */
const BAR = { gap1: 1.100, flat: 0.821, S_Y: 1.4431, S_W: 1.2535 };
const TILE_GOT = { gap1: 1.121, flat: 0.407, S_Y: 2.0181, S_W: 1.3560, p90: 18.0, pool: 0.220 };
const REF_GOT = { gap1: 1.034, S_Y: 1.7385, S_W: 1.4225, p90: 23.6, med: 14.9, p10: 11.4,
                  pool: 0.190, warm: 0.2185, lipFar: 2.29, lipNear: 0.74, contact: [0.67, 0.78],
                  vDec: [91, 146], sat: 0.543, ceilY: 0.7769 };
const L = [0.298, -0.955];
const PXT = 50;

/* ── the page ─────────────────────────────────────────────────────────────── */
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg' };
/* ── THE MUST-FAIL CONTROL FOR THE COLOUR LAW ──────────────────────────────
 *
 * A law that cannot be shown going red is decoration, and this one in
 * particular has to prove it can SEE THE DOTS — that is the exact bug being
 * repaired. So the control is not a synthetic pixel poked into the frame: it is
 * the REAL BUILD the defect shipped in, `bd089bb~1`, served from the git blob to
 * a second page in the SAME browser process, rendered through the same shot and
 * measured by the same `laws()`. On that build the ROI carries 1142 pure
 * #FFFFFF dot cores, so a law that is looking at the dots-ON frame MUST report
 * FAIL on it. If it reports PASS, this file has regressed to reading a frame
 * without its subject in it and says so. */
const CONTROL_REF = 'bd089bb~1';
const CONTROL_GAME = execFileSync('git', ['show', `${CONTROL_REF}:swoobah-man/js/game.js`],
  { cwd: join(ROOT, '..'), maxBuffer: 64 * 1024 * 1024 });
const INDEX_HTML = await readFile(join(ROOT, 'index.html'), 'utf8');
const CONTROL_HTML = INDEX_HTML.replace('<script src="js/game.js"></script>',
  '<script src="/_control-game.js"></script>');

const server = createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, 'http://l').pathname);
    if (rel === '/') rel = '/index.html';
    if (rel === '/_control.html') {
      res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' });
      res.end(CONTROL_HTML); return;
    }
    if (rel === '/_control-game.js') {
      res.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' });
      res.end(CONTROL_GAME); return;
    }
    const f = join(ROOT, normalize(rel).replace(/^([/\\])+/, ''));
    if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    const b = await readFile(f);
    res.writeHead(200, { 'content-type': TYPES[extname(f).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(b);
  } catch { res.writeHead(404).end('no'); }
}).listen(PORT);

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, protocolTimeout: 900000,
  args: ['--no-sandbox', '--force-color-profile=srgb', '--disable-lcd-text', '--hide-scrollbars'],
});
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await page.waitForFunction(() => {
  const g = window.SwoobahGame;
  return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast);
}, { timeout: 30000 });

const ROI_PX = 700;                       // 14 x 14 cells at 50 px per tile
const shots = await page.evaluate(async (ROI_PX, PXT) => {
  const G = window.SwoobahGame, V = G.VIEW;
  /* the device width that puts a MID-BOARD cell at exactly PXT device px under
   * the shipped camera — derived from the projection, never typed */
  const z = V.CAM.zoom();
  const per = (V.povX(1, V.ROWS / 2 + 0.5) - V.povX(0, V.ROWS / 2 + 0.5));   // logical px/cell, zoomed
  const devW = Math.round(PXT / per * V.W);
  function shot(flat, noDots) {
    V.RECESS.flat(flat);
    const cv = document.createElement('canvas');
    cv.width = devW; cv.height = Math.round(devW * V.H / V.W);
    const x = cv.getContext('2d', { willReadFrequently: true });
    G.__setContextsForTest(x, cv);
    V.CAM.zoom(z);
    const s = G.newGame();
    s.player.x = 12 * V.TILE + V.TILE / 2;
    s.player.y = 25 * V.TILE + V.TILE / 2;
    if (noDots) for (let i = 0; i < s.grid.orbs.length; i++) { s.grid.orbs[i] = false; s.grid.power[i] = false; }
    x.clearRect(0, 0, cv.width, cv.height);
    G.render(s);
    s.player.x = -9999; s.player.y = -9999;
    for (const h of (s.hunters || [])) { h.x = -9999; h.y = -9999; }
    x.clearRect(0, 0, cv.width, cv.height);
    G.render(s);
    /* THE ROI: a square out of the frame, CLEAR OF THE BANNER PLATE.
     * The plate is 0.9-alpha black with #e8ecf1 text on it and it is not board —
     * a first run centred the ROI on the frame and the "brightest pixel" the
     * colour law measures came back as the letter A of PLACE A BET at Ylin
     * 0.835, over the reference's own ceiling, from a surface that is UI. */
    const cx = (cv.width - ROI_PX) >> 1;
    const cy = Math.round(cv.height * 0.20);
    const d = x.getImageData(cx, cy, ROI_PX, ROI_PX);
    let bin = '';
    const CH = 32768;
    for (let i = 0; i < d.data.length; i += CH) bin += String.fromCharCode.apply(null, d.data.subarray(i, i + CH));
    return { b64: btoa(bin), full: cv.toDataURL('image/png'), devW, devH: cv.height, cx, cy, per };
  }
  const treat = shot(false, false);
  const noDot = shot(false, true);
  const ctl = shot(true, true);
  V.RECESS.flat(false);
  return { treat, noDot, ctl, lavaFrac: V.RECESS.lava(), M: V.RECESS.M, PPC: V.RECESS.PPC, z, devW };
}, ROI_PX, PXT);

/* the control build, same process, same shot, same ROI — see THE MUST-FAIL
 * CONTROL FOR THE COLOUR LAW above */
const ctlPage = await browser.newPage();
ctlPage.on('pageerror', (e) => console.log('CONTROL PAGEERROR:', e.message));
await ctlPage.goto(`http://127.0.0.1:${PORT}/_control.html`, { waitUntil: 'load' });
await ctlPage.waitForFunction(() => {
  const g = window.SwoobahGame;
  return !!(g && g.COIN && g.COIN.ready() && window.SwoobahCast);
}, { timeout: 30000 });
const ctlShot = await ctlPage.evaluate(async (ROI_PX, PXT) => {
  const G = window.SwoobahGame, V = G.VIEW;
  const z = V.CAM.zoom();
  const per = (V.povX(1, V.ROWS / 2 + 0.5) - V.povX(0, V.ROWS / 2 + 0.5));
  const devW = Math.round(PXT / per * V.W);
  const cv = document.createElement('canvas');
  cv.width = devW; cv.height = Math.round(devW * V.H / V.W);
  const x = cv.getContext('2d', { willReadFrequently: true });
  G.__setContextsForTest(x, cv);
  V.CAM.zoom(z);
  const s = G.newGame();
  s.player.x = 12 * V.TILE + V.TILE / 2;
  s.player.y = 25 * V.TILE + V.TILE / 2;
  x.clearRect(0, 0, cv.width, cv.height);
  G.render(s);
  s.player.x = -9999; s.player.y = -9999;
  for (const h of (s.hunters || [])) { h.x = -9999; h.y = -9999; }
  x.clearRect(0, 0, cv.width, cv.height);
  G.render(s);
  const cx = (cv.width - ROI_PX) >> 1, cy = Math.round(cv.height * 0.20);
  const d = x.getImageData(cx, cy, ROI_PX, ROI_PX);
  let bin = '';
  const CH = 32768;
  for (let i = 0; i < d.data.length; i += CH) bin += String.fromCharCode.apply(null, d.data.subarray(i, i + CH));
  return { b64: btoa(bin) };
}, ROI_PX, PXT);

await browser.close();
server.close();

let lawVerdict = null, lawControlRed = null;

const un = (r) => ({ w: ROI_PX, h: ROI_PX, d: new Uint8ClampedArray(Buffer.from(r.b64, 'base64')) });
const roiMask = new Uint8Array(ROI_PX * ROI_PX).fill(1);

console.log(`\n  MEASURE — the shipping renderer, at ${shots.treat.per.toFixed(3)} logical px/cell,`
  + ` rendered ${shots.devW}x${shots.treat.devH} device px so a mid-board cell is ${PXT} px`);
console.log(`  ROI ${ROI_PX}x${ROI_PX} = ${(ROI_PX / PXT).toFixed(0)}x${(ROI_PX / PXT).toFixed(0)} cells at ${shots.treat.cx},${shots.treat.cy} · CAM_Z ${shots.z}`);
console.log(`  GEOMETRIC lava area at the shipped inset m=${shots.M}: ${(100 * shots.lavaFrac).toFixed(2)}% of the board`);

function report(name, img, want) {
  const R = measureAll(img, roiMask, L);
  const g = R.gap1, sp = R.gap3, A = R.area;
  const eq = (a) => 2 * Math.sqrt(a / Math.PI);
  const areas = R.C.comps.map((c) => c.area);
  const ew = areas.map(eq).sort((a, b) => a - b);
  console.log(`\n  ══ ${name} ═══════════════════════════════════════════`);
  console.log(`   lava: pool ${(100 * A.pool).toFixed(2)}%  dots ${(100 * A.dot).toFixed(2)}%  warm ${(100 * A.warm).toFixed(2)}%`
    + `   [reference pool ${(100 * REF_GOT.pool).toFixed(1)}% warm ${(100 * REF_GOT.warm).toFixed(1)}%]`);
  console.log(`   GAP 1  cobbles ${g.n}   equiv width p10 ${quant(ew, 0.1).toFixed(1)} / med ${median(ew).toFixed(1)} / p90 ${quant(ew, 0.9).toFixed(1)} px`
    + `   [reference ${REF_GOT.p10} / ${REF_GOT.med} / ${REF_GOT.p90}]`);
  console.log(`          lit/shadow on the frozen axis: median ${g.fixedMed.toFixed(3)}  p25 ${g.fixedP25.toFixed(3)}  p75 ${g.fixedP75.toFixed(3)}`);
  console.log(`          flat fraction (<1.10): ${(100 * g.flat).toFixed(1)}%   other axes: toward-lava ${g.towardMed.toFixed(3)}  RANDOM ${g.randMed.toFixed(3)}  fitted ${g.fitMed.toFixed(3)}`);
  console.log(`   GAP 3  d-band      n       Y/far    ref`);
  const refCurve = [3.357, 1.989, 1.501, 1.302, 1.204, 1.140, 1.094, 1.071, 1.061, 1.054, 1.063, 1.083, 1.093, 1.096, 0.940];
  sp.bins.forEach((b, k) => {
    if (!b.n) return;
    console.log(`          ${String(b.lo).padStart(2)}-${String(b.hi).padStart(2)}  ${String(b.n).padStart(7)}   ${(b.Y / sp.farY).toFixed(3)}    ${refCurve[k].toFixed(3)}`);
  });
  console.log(`          S_Y = ${sp.S_Y.toFixed(4)}   S_W = ${sp.S_W.toFixed(4)}`);
  const ok = (v, bar) => (v >= bar ? 'PASS' : 'FAIL');
  if (want) {
    console.log(`   VERDICT  gap1 ${g.fixedMed.toFixed(3)} vs bar ${BAR.gap1}  -> ${ok(g.fixedMed, BAR.gap1)}`
      + `   (tile ${TILE_GOT.gap1}, reference ${REF_GOT.gap1})`);
    console.log(`            flat ${(100 * g.flat).toFixed(1)}% vs bar ${(100 * BAR.flat).toFixed(1)}%  -> ${g.flat <= BAR.flat ? 'PASS' : 'FAIL'}`);
    console.log(`            S_Y  ${sp.S_Y.toFixed(4)} vs bar ${BAR.S_Y}  -> ${ok(sp.S_Y, BAR.S_Y)}   (tile ${TILE_GOT.S_Y}, reference ${REF_GOT.S_Y})`);
    console.log(`            S_W  ${sp.S_W.toFixed(4)} vs bar ${BAR.S_W}  -> ${ok(sp.S_W, BAR.S_W)}   (tile ${TILE_GOT.S_W}, reference ${REF_GOT.S_W})`);
  }
  return R;
}

/* ── the LIP PROFILE, the reference's own four crossings ──────────────────── */
function lipProfile(img) {
  const W = img.w, H = img.h, N = W * H;
  const warm = new Uint8Array(N), Y = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const o = i * 4;
    Y[i] = lumB(img.d[o], img.d[o + 1], img.d[o + 2]);
    warm[i] = isLavaPx(img.d[o], img.d[o + 1], img.d[o + 2]) ? 1 : 0;
  }
  const { lab, sizes } = cc(warm, W, H);
  const pool = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (warm[i] && sizes[lab[i]] > 400) pool[i] = 1;
  const T = 14;
  const dirs = {
    /* FAR: stone ABOVE, lava below — walk UP out of the pool */
    FAR: { sx: 0, sy: -1 }, NEAR: { sx: 0, sy: 1 }, LEFT: { sx: -1, sy: 0 }, RIGHT: { sx: 1, sy: 0 },
  };
  const out = {};
  for (const [nm, D] of Object.entries(dirs)) {
    const acc = new Float64Array(2 * T + 1), cnt = new Int32Array(2 * T + 1);
    let n = 0;
    for (let y = T + 1; y < H - T - 1; y++) {
      for (let x = T + 1; x < W - T - 1; x++) {
        const i = y * W + x;
        if (!pool[i]) continue;
        const back = i + D.sy * W + D.sx;                 // one step out of the pool
        if (pool[back]) continue;
        /* require T clean stone px going out, and T pool px going in */
        let good = true;
        for (let t = 1; t <= T; t++) {
          const p = i + (D.sy * W + D.sx) * t;
          if (pool[p] || warm[p]) { good = false; break; }
        }
        if (!good) continue;
        for (let t = 0; t < T; t++) {
          const p = i - (D.sy * W + D.sx) * t;
          if (!pool[p]) { good = false; break; }
        }
        if (!good) continue;
        /* baseline: the crossing's own stone at t = -14..-10 */
        let b = 0;
        for (let t = 10; t <= T; t++) b += Y[i + (D.sy * W + D.sx) * t];
        b /= (T - 10 + 1);
        if (b <= 0) continue;
        n++;
        /* THE REFERENCE'S OWN INDEXING, and it is off by one from the obvious
         * one. In output/tilemock/REF-PROFILE.txt t = 0 is the LAST NON-LAVA
         * pixel (#892712, Ylin 0.0685 — under the classifier's 0.09) and t = +1
         * is the first lava pixel. `i` here is the first POOL pixel and `step`
         * points out of the pool, so the reference's t maps to i + step*(1 - t).
         * A first run of this file read t = 0 as the first POOL pixel and
         * reported a FAR peak of 8.13 where the same board reads 4.60. */
        for (let k = -T; k <= T; k++) {
          const p = i + (D.sy * W + D.sx) * (1 - k);
          if (p < 0 || p >= N) continue;
          acc[k + T] += Y[p] / b; cnt[k + T]++;
        }
      }
    }
    const prof = [];
    for (let k = 0; k <= 2 * T; k++) prof.push(cnt[k] ? acc[k] / cnt[k] : NaN);
    out[nm] = { n, prof };
  }
  return { out, T };
}

const treat = un(shots.treat), noDot = un(shots.noDot), ctl = un(shots.ctl);
await (async () => {
  const { page: p2, browser: b2 } = await openPage();
  await savePixels(p2, join(HERE, 'MEASURE-ROI-treatment.png'), treat);
  await savePixels(p2, join(HERE, 'MEASURE-ROI-nodots.png'), noDot);
  await savePixels(p2, join(HERE, 'MEASURE-ROI-flatcontrol.png'), ctl);
  await savePixels(p2, join(HERE, 'MEASURE-ROI-treatment-3X.png'), nnUp(crop(treat, 0, 0, 300, 300), 3));
  await b2.close();
})();
writeFileSync(join(HERE, 'MEASURE-full.png'), Buffer.from(shots.treat.full.split(',')[1], 'base64'));

report('TREATMENT — dots on', treat, true);
const R = report('TREATMENT — dots OFF (the surface alone)', noDot, true);
report('FLAT CONTROL — bevel and spill switched off', ctl, false);

/* ── the LIP ──────────────────────────────────────────────────────────────── */
{
  const LP = lipProfile(noDot), T = LP.T;
  console.log('\n  ══ THE LIP — the reference\'s own crossing profile ══════════');
  console.log('   t      FAR     NEAR    LEFT    RIGHT      (t<0 stone, t=0 the last non-pool px, t>0 lava)');
  for (let k = -T; k <= T; k++) {
    const row = ['FAR', 'NEAR', 'LEFT', 'RIGHT'].map((d) => {
      const v = LP.out[d].prof[k + T];
      return (isNaN(v) ? '  -  ' : v.toFixed(2).padStart(5));
    });
    console.log(`  ${String(k).padStart(3)}   ${row.join('   ')}`);
  }
  const P = (d) => LP.out[d].prof;
  const at = (d, t) => P(d)[t + T];
  const plateau = (d) => { let s = 0, n = 0; for (let t = 4; t <= T; t++) { if (!isNaN(at(d, t))) { s += at(d, t); n++; } } return s / n; };
  const nearMin = (() => { let m = Infinity; for (let t = -12; t <= -1; t++) { const v = at('NEAR', t); if (!isNaN(v) && v < m) m = v; } return m; })();
  console.log(`\n   crossings  FAR ${LP.out.FAR.n} · NEAR ${LP.out.NEAR.n} · LEFT ${LP.out.LEFT.n} · RIGHT ${LP.out.RIGHT.n}`);
  console.log(`   FAR peak at t=0        ${at('FAR', 0).toFixed(2)}      [reference ${REF_GOT.lipFar}]`);
  console.log(`   NEAR minimum           ${nearMin.toFixed(2)}      [reference ${REF_GOT.lipNear}]`);
  for (const d of ['FAR', 'NEAR', 'LEFT', 'RIGHT']) {
    console.log(`   ${d.padEnd(6)} contact t=+1 / plateau  ${(at(d, 1) / plateau(d)).toFixed(3)}   [reference ${REF_GOT.contact[0]}-${REF_GOT.contact[1]}]`);
  }
  const anyDark = (() => {
    let worst = Infinity, at0 = [];
    for (const d of ['FAR', 'NEAR', 'LEFT', 'RIGHT']) { at0.push(at(d, 0)); if (at(d, 0) < worst) worst = at(d, 0); }
    return { worst, at0 };
  })();
  console.log(`   every boundary pixel (t=0) brighter than its own stone baseline: ${anyDark.worst > 1 ? 'YES' : 'NO'} (min ${anyDark.worst.toFixed(2)})`);
}

/* ── the POOLS, the VALUE RANGE, the COLOUR LAWS ──────────────────────────── */
{
  const img = noDot, W = img.w, H = img.h, N = W * H;
  const warm = new Uint8Array(N), Y = new Float64Array(N), V = new Float64Array(N), S = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const o = i * 4, r = img.d[o], g = img.d[o + 1], b = img.d[o + 2];
    Y[i] = lumB(r, g, b);
    const t = hsv(r, g, b); V[i] = t.v; S[i] = t.s;
    warm[i] = isLavaPx(r, g, b) ? 1 : 0;
  }
  const { lab, sizes } = cc(warm, W, H);
  const pool = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (warm[i] && sizes[lab[i]] > 400) pool[i] = 1;
  const per = new Map();
  for (let i = 0; i < N; i++) if (pool[i]) per.set(lab[i], (per.get(lab[i]) || 0) + 1);
  const pc = [...per.values()].map((v) => v / (PXT * PXT)).sort((a, b) => b - a);
  console.log('\n  ══ THE POOLS ══════════════════════════════════════════════');
  console.log(`   ${pc.length} connected pools in the ROI · largest 10 (cells^2): ${pc.slice(0, 10).map((v) => v.toFixed(2)).join(' · ')}`);
  console.log(`   median ${median(pc).toFixed(3)} · p90 ${quant(pc, 0.9).toFixed(2)} · >=1 cell^2: ${pc.filter((v) => v >= 1).length}`);
  console.log(`   [REFERENCE 21 pools · largest 9.57 3.37 3.33 2.99 2.97 1.85 1.84 1.73 1.42 0.90 · median 0.755 · p90 3.33 · >=1: 9]`);

  const lv = [], lY = [];
  for (let i = 0; i < N; i++) if (pool[i]) { lv.push(V[i] * 255); lY.push(Y[i]); }
  lv.sort((a, b) => a - b); lY.sort((a, b) => a - b);
  const l2s = (v) => Math.round((v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055) * 255);
  console.log('\n  ══ THE LAVA\'S VALUE RANGE ═════════════════════════════════');
  console.log(`   Ylin as sRGB bytes: d1 ${l2s(quant(lY, 0.1))} .. d9 ${l2s(quant(lY, 0.9))}   [reference 91 .. 146; the brief's "89-164"]`);
  console.log(`   Ylin d1 ${quant(lY, 0.1).toFixed(4)} med ${median(lY).toFixed(4)} d9 ${quant(lY, 0.9).toFixed(4)} p99 ${quant(lY, 0.99).toFixed(4)} max ${lY[lY.length - 1].toFixed(4)}`);
  console.log(`   [reference          0.1053        0.1489       0.2883       0.5924       0.7769]`);
  console.log(`   V*255 deciles: ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => quant(lv, k / 10).toFixed(0)).join(' ')}   [reference 169 176 182 188 196 206 215 229 246]`);

  /* ── THE COLOUR LAWS, ON BOTH FRAMES ──────────────────────────────────────
   *
   * FOLDED BACK FROM output/dots/measure.mjs, WHICH IS WHERE IT WAS FIXED. This
   * block used to read `img`, which is `noDot`: the DOTS-OFF render. The one
   * frame in this file that cannot contain a dot was the frame the DOT's colour
   * was being judged from, so a board whose every coal had a pure #FFFFFF core
   * — 1142 of them in this ROI, at Ylin 1.0000 against a stated ceiling of
   * 0.7769 — reported "pure #FFFFFF 0 -> PASS" for as long as it shipped. Dots
   * off, that ROI genuinely has none, and the number was true about the wrong
   * picture.
   *
   * It is the third instance of one defect class in this project — the beacon
   * bound that measured the hottest-ALPHA frame rather than the hottest-DAMAGE
   * one, the probe whose corpse was read as zero FAIL lines, and this. The
   * shape is always the same: the check ran, it passed, and it was pointed at
   * something else.
   *
   * The dots-off number is still printed, because the surface has to be legal on
   * its own. The dots-ON number is the one that was missing, and it is the one
   * the verdict is taken from. */
  const laws = (im) => {
    let bi = -1, bY = -1, cyan = 0, pureK = 0, pureW = 0;
    for (let i = 0; i < N; i++) {
      const o = i * 4, r = im.d[o], g = im.d[o + 1], b = im.d[o + 2];
      const yy = lumB(r, g, b);
      if (yy > bY) { bY = yy; bi = i; }
      const t = hsv(r, g, b);
      if (t.h >= 160 && t.h <= 200 && t.s > 0.25 && t.v > 0.20) cyan++;
      if (r === 0 && g === 0 && b === 0) pureK++;
      if (r === 255 && g === 255 && b === 255) pureW++;
    }
    const hex = '#' + [0, 1, 2].map((k) => im.d[bi * 4 + k].toString(16).padStart(2, '0')).join('');
    const ceil = bY <= REF_GOT.ceilY + 1e-4, pure = cyan === 0 && pureK === 0 && pureW === 0;
    return { hex, bY, cyan, pureK, pureW, ceil, pure, ok: ceil && pure };
  };
  console.log('\n  ══ THE COLOUR LAWS ════════════════════════════════════════');
  const lawOf = {};
  for (const [nm, im] of [['dots OFF', noDot], ['dots ON ', treat]]) {
    const L = lawOf[nm.trim()] = laws(im);
    console.log(`   ${nm}  brightest ${L.hex} at Ylin ${L.bY.toFixed(4)}   [ceiling ${REF_GOT.ceilY} — must not exceed]  -> ${L.ceil ? 'PASS' : 'FAIL'}`);
    console.log(`   ${nm}  cyan ${L.cyan} · pure #000000 ${L.pureK} · pure #FFFFFF ${L.pureW}   -> ${L.pure ? 'PASS' : 'FAIL'}`);
  }
  lawVerdict = lawOf['dots ON'].ok && lawOf['dots OFF'].ok;

  /* the control: the build the defect shipped in must go RED through this same
   * function, on the dots-ON frame */
  const C = laws(un(ctlShot));
  const ctlRed = !C.ok;
  console.log(`   [control] git ${CONTROL_REF}, dots ON  brightest ${C.hex} at Ylin ${C.bY.toFixed(4)}`
    + ` · pure #FFFFFF ${C.pureW}   -> ${ctlRed ? 'RED' : 'GREEN'}`);
  console.log(`   [control] that build shipped ${C.pureW} pure-white dot cores in this ROI. A law reading the`
    + ` dots-OFF frame reports 0 for it and passes;`);
  console.log(`   [control] this one must FAIL it, and does${ctlRed ? '' : ' NOT — THE LAW IS BLIND AGAIN'}.`);
  lawControlRed = ctlRed;
  const bY = lawOf['dots OFF'].bY;
  void bY;
  const stone = [];
  for (let i = 0; i < N; i++) if (!warm[i]) stone.push(i);
  stone.sort((a, b) => Y[a] - Y[b]);
  const dark = stone.slice(0, Math.floor(stone.length * 0.25));
  let sat = 0; for (const i of dark) sat += S[i];
  console.log(`   shadow saturation (darkest stone quartile) ${(sat / dark.length).toFixed(3)}   [tile 0.474 · reference ${REF_GOT.sat} by this method]`);
  const sY = stone.map((i) => Y[i]);
  console.log(`   stone Ylin: d1 ${quant(sY, 0.1).toFixed(4)} med ${median(sY).toFixed(4)} d9 ${quant(sY, 0.9).toFixed(4)}   [reference 0.0093 / 0.0194 / 0.0379]`);
}
void edt; void s2l;

/* THE FILE NOW HAS A VERDICT AND AN EXIT CODE. It used to print and return 0
 * whatever it found, which is the same failure mode as a check that measures the
 * wrong frame: nothing downstream could tell a good run from a bad one. */
console.log('\n  ══ VERDICT ════════════════════════════════════════════════');
console.log(`   colour law (both frames)        ${lawVerdict ? 'PASS' : 'FAIL'}`);
console.log(`   its must-fail control (${CONTROL_REF})  ${lawControlRed ? 'RED — the law can see the dots' : 'GREEN — THE LAW IS BLIND'}`);
if (!lawVerdict || !lawControlRed) {
  console.log('\n   NOT GREEN.');
  process.exitCode = 1;
} else {
  console.log('\n   colour law green, and its control went red.');
}
