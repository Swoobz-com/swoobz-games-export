/* S41 · THE LIVE CAPTURE — cyan on the real board, 3.0 s at 30 fps, three passes per run.
 *
 *   node tools/s41/live-capture.mjs                    # ghost 0 (cyan), the LIVE trace
 *   GHOST=1 node tools/s41/live-capture.mjs            # ghost 1 (violet), its own trace+outputs
 *   node tools/s41/live-capture.mjs gloss              # the gloss variant, the SAME trace
 *   node tools/s41/live-capture.mjs "" posed           # base cyan,  the POSED trace (idle + power)
 *   node tools/s41/live-capture.mjs gloss posed
 *
 * Headed Chrome (device-truth law: headless lies). Never asserts money, never runs a gate.
 *
 * WHY IT RECORDS A STATE TRACE FIRST AND RENDERS FROM IT THREE TIMES.
 * The passes must differ ONLY by which layers are drawn — same clock, same cyan position, same
 * frame of the same sheet. Calling update() again cannot give that: update() advances
 * play.clockMs itself and the ghosts' walk is a function of the thief's square and the tik, both
 * of which the first pass moves on. So every run is:
 *
 *   0. TRACE   — built once and CACHED TO DISK (trace-<mode>.json). The gloss run reuses the base
 *                run's trace byte for byte, which is what makes the two variants comparable frame
 *                by frame: nothing but the sheet folder differs.
 *   1. PASS A  — replay the trace, pinning the clock per frame, paint the FULL board.
 *   2. PASS B  — the SAME trace with B.draw's {marks,lanterns,breath} off and the engine's
 *                `layersOff` seam on: no pellets, no lantern glow, no lava breath, no contact
 *                shadow, no lava bounce.
 *   3. PASS C  — the SAME trace with the ghost layer hidden: the plate UNDER cyan, which is the
 *                denominator the gate's own visibility metric uses.
 *
 * THE TWO TRACES
 *   live   the real game stepped 90 times at 1000/30 ms. Cyan walks the whole window, so `move`
 *          and `turn` and the blink are exercised and `idle`/`power` are not — a ghost on a live
 *          board is never parked.
 *   posed  the clock alone advances; the game is NOT stepped. Both states in it are states the
 *          ENGINE ITSELF writes: `ghostsInit()` starts every ghost at `dir: null` (the declared
 *          "standing" state -> the idle clip), and `spookAtMs` is the field the engine's own spook
 *          writes. The harness fires the spook at frame 30 and lets it run its GHOST_SPOOK_MS, so
 *          the window is idle -> power -> idle with the blink riding on the idle. It is a POSED
 *          capture and is labelled as one; there is no power-pellet state in this game to reach it
 *          by playing (the S40 contract records that hook as unwired).
 */
import { writeFileSync, readFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.PORT_XL || 5188);
const OUT = 'output/live-s41/';
const VARIANT = (process.argv[2] || '').trim();
const MODE = (process.argv[3] || 'live').trim();          // live | posed
/* WHICH GHOST. Index 0 is cyan and 1 is violet, by GHOST_COLOURS in js/xlplay.js — the same table
 * the S38 sheets are named from. Everything downstream (the crop window, the body mask, the head
 * measurement) reads the per-frame `drawn` record, so it follows whichever index was captured. */
const GHOST = Number(process.env.GHOST || 0);
/* S44 - DISP_OFF=1: the CONTROL for the smoothness round. The 2x sheets are drawn by the direct
 * scaled blit (`?disp=off`, no display-size cache), same trace, same clock - the third column
 * that separates the bake from the cache. Outputs carry `-dispoff`. */
const DISP_OFF = !!process.env.DISP_OFF;
const TAG = [VARIANT, GHOST ? 'g' + GHOST : '', DISP_OFF ? 'dispoff' : '', MODE === 'live' ? '' : MODE]
  .filter(Boolean).map((s) => '-' + s).join('');
const FRAMES = 90;
const DT = 1000 / 30;
const VW = 1600, VH = 900;
/** the clock the trace starts from, so the run is reproducible to the millisecond */
const CLOCK0 = 8000;
const POSED_SPOOK_FRAME = 55;   // AFTER cyan's 9600 ms blink (frames 47-50), so the posed window shows idle + blink + power

mkdirSync(OUT, { recursive: true });
for (const d of ['frames-live', 'frames-bare', 'frames-plate']) {
  const p = OUT + d + TAG;
  try { rmSync(p, { recursive: true }); } catch (e) { /* first run */ }
  mkdirSync(p, { recursive: true });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const url = `http://127.0.0.1:${PORT}/boardxl.html?cast=s41${VARIANT ? '&variant=' + VARIANT : ''}${DISP_OFF ? '&disp=off' : ''}&drawn=on`;
const browser = await puppeteer.launch({
  executablePath: CHROME, headless: false,
  args: [`--window-size=${VW + 16},${VH + 120}`, '--force-color-profile=srgb', '--disable-lcd-text'],
  defaultViewport: { width: VW, height: VH, deviceScaleFactor: 1 },
});
const page = (await browser.pages())[0];
const errs = [];
page.on('pageerror', (e) => { errs.push(e.message); console.log('PAGEERROR', e.message); });
await page.goto(url, { waitUntil: 'load' });
await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 30000 });
await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 60000 });
await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 30000 });
await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 60000 });
const cast = await page.evaluate('window.SwoobahXLPlay.__castS41()');
console.log('s41', JSON.stringify(cast.progress), 'figures', JSON.stringify(cast.ghosts),
            '· capturing ghost', GHOST, '=', cast.ghosts[String(GHOST)]);
if (!cast.ghosts[String(GHOST)]) throw new Error('ghost ' + GHOST + ' is not on the s41 set');
if (VARIANT && cast.ghosts[String(GHOST)] !== cast.base[String(GHOST)] + '-' + VARIANT) {
  throw new Error(`variant "${VARIANT}" did NOT resolve — the paint is on "${cast.ghosts[String(GHOST)]}"`);
}
await sleep(800);
await page.evaluate('window.pinDrift(0)');
await sleep(300);
/* S44 - THE DISPLAY CACHE IS WARMED BEFORE ANYTHING IS PHOTOGRAPHED. On a 2x sheet set the paint
 * blits a per-size resampled copy; the first ask for a size falls back to the direct scaled blit
 * for that one frame while the copy builds. A capture must never photograph that frame, so the
 * harness runs the board scan + every queued build now and waits for the count in flight to reach
 * zero. On a 1x set (scale 1) the hook is a no-op and the census is empty - the HEAD blit. */
await page.evaluate('window.SwoobahXLPlay.__s41DispWarm()');
await page.waitForFunction(
  '(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return c.building===0&&c.queued===0;})()',
  { timeout: 120000 });
const dispCache = await page.evaluate('window.SwoobahXLPlay.__castS41().dispCache');
console.log('display cache', JSON.stringify({ built: dispCache.built, totalMb: dispCache.totalMb,
  figures: Object.fromEntries(Object.entries(dispCache.figures).map(([f, v]) =>
    [f, { scale: v.scale, sheets: v.sheets, cached: v.cached, records: v.records, mb: v.mb, srcMb: v.srcMb,
          sizes: Object.keys(v.sizes) }])) }));

/* ── 0 · THE TRACE (cached, so every variant renders the identical frames) ──────────────────── */
const tracePath = `${OUT}trace-${MODE}${GHOST ? '-g' + GHOST : ''}.json`;
let trace;
if (existsSync(tracePath)) {
  trace = JSON.parse(readFileSync(tracePath, 'utf8'));
  console.log('trace reused from', tracePath, trace.length, 'frames');
} else {
  await page.evaluate(`(function(){
    var P = window.SwoobahXLPlay;
    P.startRound();
    P.__pinClock(${CLOCK0});
  })()`);
  await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
  if (MODE === 'live') {
    /* let the thief take a step so the ghosts have a target and the lane chase is live */
    await page.evaluate(`window.SwoobahXLPlay.setWant('right')`);
    await page.evaluate(`(function(){ var P=window.SwoobahXLPlay; for(var i=0;i<30;i++) P.update(${DT}); })()`);
    await page.evaluate(`window.SwoobahXLPlay.__pinClock(${CLOCK0})`);
    trace = await page.evaluate(`(function(){
      var P = window.SwoobahXLPlay, p = P.__play(), out = [];
      for (var f = 0; f < ${FRAMES}; f++) {
        P.update(${DT});
        out.push({
          clockMs: p.clockMs,
          ghosts: JSON.parse(JSON.stringify(p.ghosts)),
          col: p.col, row: p.row, prog: p.prog, dir: p.dir, want: p.want,
          facing: p.facing, walkCells: p.walkCells,
          tik: p.tik ? JSON.parse(JSON.stringify(p.tik)) : null,
        });
      }
      return out;
    })()`);
  } else {
    /* POSED: the clock alone moves. ghostsInit() has just parked every ghost at dir null (idle);
     * the spook is fired at frame 30 into the field the engine's own spook writes. */
    /* PARK THE FIGURE — INSIDE THE SAME EVALUATE THAT BUILDS THE TRACE.
     * `ghostsInit()` starts every ghost at dir null, but the page's own rAF loop has been calling
     * update() since the round started, so by now they are walking. Putting the figure back to
     * dir null is putting it back in the state the engine itself created one frame earlier — the
     * declared "standing" state of the mapping table — and nothing steps it again, because the
     * posed trace advances the CLOCK ONLY.
     * It has to happen in the SAME evaluate as the trace: as two evaluates the rAF loop gets to
     * run between them and re-picks a direction. Measured — cyan's posed run survived it by luck
     * and violet's did not (60 frames of `move/side` where idle was wanted). */
    trace = await page.evaluate(`(function(){
      var P = window.SwoobahXLPlay, p = P.__play(), out = [];
      var g0 = p.ghosts[${GHOST}];
      g0.dir = null; g0.pdir = null; g0.prog = 0;
      g0.tauntAtMs = -1e9; g0.spookAtMs = -1e9; g0.strikeAtMs = -1e9;
      p.tik = null;
      var t = ${CLOCK0};
      for (var f = 0; f < ${FRAMES}; f++) {
        t += ${DT};
        if (f === ${POSED_SPOOK_FRAME}) p.ghosts[${GHOST}].spookAtMs = t;
        out.push({
          clockMs: t,
          ghosts: JSON.parse(JSON.stringify(p.ghosts)),
          col: p.col, row: p.row, prog: p.prog, dir: p.dir, want: p.want,
          facing: p.facing, walkCells: p.walkCells, tik: null,
        });
      }
      return out;
    })()`);
  }
  writeFileSync(tracePath, JSON.stringify(trace));
  console.log('trace built', trace.length, 'clock', trace[0].clockMs.toFixed(1), '->', trace[trace.length - 1].clockMs.toFixed(1));
}

/* ── STOP THE PAGE'S OWN rAF LOOP ──────────────────────────────────────────────────────────────
 * boardxl.html's `tick()` keeps running while `P.animating()` is true, and it calls `P.update(dt)`
 * and repaints. Between two of this harness's per-frame `page.evaluate` round trips that loop gets
 * to run — so the ghost is stepped behind the trace's back and, worse, the turn beat's memo is
 * stamped with the LIVE clock while the capture paints at a PINNED one, which makes
 * `clock - memo.at` negative and pins the turn one-shot on forever. Measured: 59 of 90 posed frames
 * came out `turn`, and the base and gloss runs disagreed about 4 frames despite replaying the same
 * trace.
 *
 * The fix is a harness action on the page, not a change to the page: stub `requestAnimationFrame`
 * so `tick()` cannot reschedule itself. At most one already-queued callback still runs, hence the
 * pause. Nothing in the engine is touched and the browser is closed at the end of the run. */
await page.evaluate(`(function(){
  window.__rafReal = window.requestAnimationFrame;
  window.requestAnimationFrame = function () { return 0; };
})()`);
await sleep(250);

/* ── 1/2/3 · THE THREE PASSES ──────────────────────────────────────────────────────────────── */
const renderPass = async (dir, bare, hideGhosts) => {
  await page.evaluate(`window.SwoobahXLPlay.__layersOff(${bare ? 'true' : 'false'})`);
  await page.evaluate(`window.SwoobahXLPlay.__ghostsVisible(${hideGhosts ? 'false' : 'true'})`);
  /* S42: there is no beat memo to reset any more — the turn is a pure function of the walker's
   * `pdir`/`prog` (finding A2), so a pass no longer depends on what was painted before it. What
   * IS still needed is arming the QC record, which S42 took off the hot path (finding 5). */
  await page.evaluate(`window.SwoobahXLPlay.__s41Drawn(${GHOST})`);
  const rows = [];
  for (let f = 0; f < FRAMES; f++) {
    const r = await page.evaluate((st, isBare, gi) => {
      const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay;
      const p = P.__play();
      p.ghosts = st.ghosts; p.col = st.col; p.row = st.row; p.prog = st.prog;
      p.dir = st.dir; p.want = st.want; p.facing = st.facing;
      p.walkCells = st.walkCells; p.tik = st.tik;
      P.__pinClock(st.clockMs);
      const cv = document.getElementById('screen');
      const g = cv.getContext('2d');
      if (window.SwoobahXLMobile) window.SwoobahXLMobile.beforeDraw();
      const opts = isBare
        ? { grid: false, gridLava: false, marks: false, lanterns: false, breath: false, t: 0 }
        : { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() };
      B.draw(g, cv.width, cv.height, opts);
      P.draw(g);
      return { url: cv.toDataURL('image/png'), rect: P.__ghostRect(gi), drawn: P.__s41Drawn(gi),
               sq: P.__cellPx(Math.round(p.ghosts[gi].col), Math.round(p.ghosts[gi].row)),
               w: cv.width, h: cv.height };
    }, trace[f], bare, GHOST);
    writeFileSync(`${OUT}${dir}${TAG}/f${String(f).padStart(3, '0')}.png`,
                  Buffer.from(r.url.split(',')[1], 'base64'));
    rows.push({ f, rect: r.rect, drawn: r.drawn, sq: r.sq, w: r.w, h: r.h });
  }
  await page.evaluate('window.SwoobahXLPlay.__layersOff(false)');
  await page.evaluate('window.SwoobahXLPlay.__ghostsVisible(true)');
  return rows;
};

const live = await renderPass('frames-live', false, false);
console.log('pass A (all layers)    ', live.length, 'frames');
const bare = await renderPass('frames-bare', true, false);
console.log('pass B (bare plate)    ', bare.length, 'frames');
const plate = await renderPass('frames-plate', false, true);
console.log('pass C (plate, no cast)', plate.length, 'frames');

writeFileSync(`${OUT}capture${TAG}.json`, JSON.stringify({
  url, variant: VARIANT || null, mode: MODE, ghost: GHOST, figure: cast.ghosts[String(GHOST)],
  viewport: [VW, VH], dpr: 1,
  frames: FRAMES, fps: 30, dtMs: DT, clock0: CLOCK0,
  posedSpookFrame: MODE === 'posed' ? POSED_SPOOK_FRAME : null,
  clockMs: trace.map((t) => t.clockMs),
  canvas: [live[0].w, live[0].h],
  cellPx: live.map((r) => r.sq),
  ghostRect: live.map((r) => r.rect),
  drawn: live.map((r) => r.drawn),
  dispCache: dispCache,
  pageerrors: errs,
}, null, 1));
console.log('pageerrors:', errs.length);
await browser.close();
