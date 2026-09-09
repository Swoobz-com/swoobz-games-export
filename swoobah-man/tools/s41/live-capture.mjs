/* S41 · THE LIVE CAPTURE — cyan on the real board, 3.0 s at 30 fps, twice.
 *
 *   node tools/s41/live-capture.mjs            # desktop, ?cast=s41
 *   node tools/s41/live-capture.mjs gloss      # ?cast=s41&variant=gloss
 *
 * Headed Chrome (device-truth law: headless lies). Never asserts money, never runs a gate.
 *
 * WHY IT RECORDS A STATE TRACE FIRST AND RENDERS FROM IT TWICE.
 * The two passes must differ ONLY by which layers are drawn — same clock, same cyan position,
 * same frame of the same sheet. Calling update() twice cannot give that: update() advances
 * play.clockMs itself and the ghosts' walk is a function of the thief's square and the tik, both
 * of which the first pass moves on. So the run is three phases:
 *
 *   1. TRACE   — step the real game 90 times at exactly 1000/30 ms and record, per frame, the
 *                clock and every presentation field the ghost layer reads.
 *   2. PASS A  — replay the trace into the page, pinning the clock per frame, and paint the FULL
 *                board (lava breath, lanterns, pellets, shadow, lava bounce, the whole cast).
 *   3. PASS B  — replay the SAME trace, with B.draw's own {marks,lanterns,breath} switched off and
 *                the engine's `?layers=off` seam on, so the plate carries the sprite and nothing
 *                else: no pellets, no lantern glow, no lava breath, no contact shadow, no bounce.
 *
 * Every frame is read out of the canvas in the SAME tick it was painted (the S38c rule: a pinned
 * clock is gone again before page.screenshot()'s shutter, because the page's own rAF loop keeps
 * advancing play.clockMs).
 */
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.PORT_XL || 5188);
const OUT = 'output/live-s41/';
const VARIANT = process.argv[2] || '';
const TAG = VARIANT ? `-${VARIANT}` : '';
const FRAMES = 90;
const DT = 1000 / 30;
const VW = 1600, VH = 900;
/** the clock the trace starts from, so the run is reproducible to the millisecond */
const CLOCK0 = 8000;

mkdirSync(OUT, { recursive: true });
for (const d of ['frames-live', 'frames-bare', 'frames-plate']) {
  const p = OUT + d + TAG;
  try { rmSync(p, { recursive: true }); } catch (e) { /* first run */ }
  mkdirSync(p, { recursive: true });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const url = `http://127.0.0.1:${PORT}/boardxl.html?cast=s41${VARIANT ? '&variant=' + VARIANT : ''}`;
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
console.log('s41', JSON.stringify(await page.evaluate('window.SwoobahXLPlay.__castS41().progress')));
console.log('figure', JSON.stringify(await page.evaluate('window.SwoobahXLPlay.__castS41().ghosts')));
await sleep(800);
await page.evaluate('window.pinDrift(0)');
await sleep(300);

/* ── 1 · THE TRACE ─────────────────────────────────────────────────────────────────────────── */
await page.evaluate(`(function(){
  var P = window.SwoobahXLPlay;
  P.startRound();
  P.__pinClock(${CLOCK0});
})()`);
await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
/* let the thief take a step so the ghosts have a target and the lane chase is live */
await page.evaluate(`window.SwoobahXLPlay.setWant('right')`);
await page.evaluate(`(function(){ var P=window.SwoobahXLPlay; for(var i=0;i<30;i++) P.update(${DT}); })()`);
await page.evaluate(`window.SwoobahXLPlay.__pinClock(${CLOCK0})`);

const trace = await page.evaluate(`(function(){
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
console.log('trace', trace.length, 'clock', trace[0].clockMs.toFixed(1), '->', trace[trace.length - 1].clockMs.toFixed(1));

/* ── 2/3 · THE TWO PASSES ──────────────────────────────────────────────────────────────────── */
const renderPass = async (dir, bare, hideGhosts) => {
  await page.evaluate(`window.SwoobahXLPlay.__layersOff(${bare ? 'true' : 'false'})`);
  await page.evaluate(`window.SwoobahXLPlay.__ghostsVisible(${hideGhosts ? 'false' : 'true'})`);
  const rects = [];
  for (let f = 0; f < FRAMES; f++) {
    const r = await page.evaluate((st, isBare) => {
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
      return { url: cv.toDataURL('image/png'), rect: P.__ghostRect(0), drawn: P.__s41Drawn(0),
               sq: P.__cellPx(Math.round(p.ghosts[0].col), Math.round(p.ghosts[0].row)),
               w: cv.width, h: cv.height };
    }, trace[f], bare);
    writeFileSync(`${OUT}${dir}${TAG}/f${String(f).padStart(3, '0')}.png`,
                  Buffer.from(r.url.split(',')[1], 'base64'));
    rects.push({ f, rect: r.rect, drawn: r.drawn, sq: r.sq, w: r.w, h: r.h });
  }
  await page.evaluate('window.SwoobahXLPlay.__layersOff(false)');
  await page.evaluate('window.SwoobahXLPlay.__ghostsVisible(true)');
  return rects;
};

const live = await renderPass('frames-live', false, false);
console.log('pass A (all layers)  ', live.length, 'frames');
const bare = await renderPass('frames-bare', true, false);
console.log('pass B (bare plate)  ', bare.length, 'frames');
/* PASS C · the same board with the ghost layer HIDDEN — the plate UNDER cyan, which is the
 * denominator the gate's own visibility metric (_qa-player-art.mjs 6a / the play gate's 1a) uses:
 * WCAG contrast of the character's ink against the SAME pixels with no character on them. */
const plate = await renderPass('frames-plate', false, true);
console.log('pass C (plate, no cast)', plate.length, 'frames');

writeFileSync(`${OUT}capture${TAG}.json`, JSON.stringify({
  url, variant: VARIANT || null, viewport: [VW, VH], dpr: 1,
  frames: FRAMES, fps: 30, dtMs: DT, clock0: CLOCK0,
  clockMs: trace.map((t) => t.clockMs),
  canvas: [live[0].w, live[0].h],
  cellPx: live.map((r) => r.sq),
  ghostRect: live.map((r) => r.rect),
  drawn: live.map((r) => r.drawn),
  pageerrors: errs,
}, null, 1));
console.log('pageerrors:', errs.length);
await browser.close();
