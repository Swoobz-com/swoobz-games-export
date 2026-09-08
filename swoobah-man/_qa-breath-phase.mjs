/* _qa-breath-phase.mjs -- S38c item 2. THE SIX IDLE BREATHS, MEASURED APART.
 *
 *   node _qa-breath-phase.mjs
 *   node _qa-breath-phase.mjs --control=lock   # must-fail: the thief back on ghost 0's phase
 *
 * Tim: "Idle-fase-offsets voor thief en warden (ghosts hebben ze al). Kies offsets die nooit
 * met een ghost samenvallen." What follows is that claim as a number.
 *
 * THE METRIC. The six actors breathe on ONE clock (play.clockMs) at two rates, 0.9 Hz (thief +
 * four ghosts) and 0.55 Hz (warden). 1/0.9 = 10/9 s and 1/0.55 = 20/11 s have an exact LCM of
 * 20 s, so a 20 s window contains the whole repeat and nothing outside it can be worse. Inside
 * it: every actor's breath PEAK (its sine crossing +1), and for each pair of DIFFERENT actors
 * the smallest gap between one's peak and the other's. The gate asserts the smallest such gap
 * over all fifteen pairs, and the thief's and warden's own worst case against the four ghosts.
 *
 * THE PEAKS ARE FOUND BY SAMPLING THE LIVE BUILD, not by re-deriving the formula: the clock is
 * pinned to 4000 points across the window, __breath() is read at each (the same breathSine()
 * the paint calls), and a peak is a local maximum of that sampled curve, parabolically refined.
 * An instrument that recomputes sin() proves its own arithmetic; this one can only agree with
 * what is drawn.
 *
 *   B1  no two actors' peaks land within the tolerance -- the worst pair
 *   B2  the thief is clear of all four ghosts (the S32..S38 defect: he sat on ghost 0 exactly)
 *   B3  the warden is clear of all four ghosts
 *   B4  the four ghosts are untouched -- still 209.2 ms apart at their closest (ghost 3 to ghost 0,
 *       where the 1.7 rad step wraps and leaves only 1.183 rad), which is what they have always had
 *   B5  the whole table is a pure function of the clock: same pinned clock, twice, same numbers
 *
 * THE CONTROL (--control=lock) puts PLAYER_BREATH_PHASE back to 0 -- ghost 0's phase, which is
 * what shipped from S32 to S38. B1 and B2 must go RED and B3/B4/B5 must stay GREEN.
 */
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'output/breath-s38/';
const PORT = 5720 + (process.pid % 70);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };
const CONTROL = (process.argv.find((a) => a.startsWith('--control=')) || '').split('=')[1] || null;

const LOCK_FROM = '  var PLAYER_BREATH_PHASE = 5.6916;';
const LOCK_TO = '  var PLAYER_BREATH_PHASE = 0.0000;';

/* the peaks must be resolvable: the tolerance the gate asserts has to be well above the
 * sampling step, or a "gap" would only be measuring the sample grid */
const WINDOW_MS = 20000, SAMPLES = 4000;
const STEP_MS = WINDOW_MS / SAMPLES;          /* 5 ms */
const TOLERANCE_MS = 40;                      /* 8x the step; the shipped worst pair was 0 ms */

const server = createServer((q, r) => {
  try {
    const rel = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^[/\\]+/, '') || 'boardxl.html';
    let body = readFileSync(join(process.cwd(), rel));
    if (CONTROL === 'lock' && rel.split('\\').join('/') === 'js/xlplay.js') {
      const s = body.toString('utf8');
      if (s.indexOf(LOCK_FROM) < 0) throw new Error('control lock: PLAYER_BREATH_PHASE moved - the control is not landing');
      body = Buffer.from(s.replace(LOCK_FROM, LOCK_TO), 'utf8');
    }
    r.writeHead(200, { 'Content-Type': MIME[extname(rel)] || 'application/octet-stream', 'cache-control': 'no-store' });
    r.end(body);
  } catch (e) { r.writeHead(404); r.end(String(e)); }
});

const PASS = [], FAIL = [];
function ok(id, claim, cond, detail) {
  (cond ? PASS : FAIL).push(id);
  console.log('  ' + (cond ? 'ok  ' : 'FAIL') + ' ' + id + '  ' + claim + '\n         ' + detail);
}

let browser, code = 1;
try {
  if (!existsSync(CHROME)) throw new Error('Chrome is not at ' + CHROME);
  if (!existsSync(OUT)) mkdirSync(OUT, { recursive: true });
  await new Promise((r) => server.listen(PORT, r));
  browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
  await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html', { waitUntil: 'networkidle0' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
  await page.waitForFunction('!!window.SwoobahXLPlay && !!window.SwoobahXLPlay.__breath', { timeout: 30000 });

  /* THE SWEEP. play.clockMs is driven by update(), so the clock is stepped by hand with the
   * page's own loop parked -- the same idiom _qa-xl-play.mjs uses. */
  const sweep = await page.evaluate(function (args) {
    const N = args[0], STEP = args[1];
    const P = window.SwoobahXLPlay;
    P.__setManual(true); window.pinDrift(0);
    const play = P.__play();
    const rows = [];
    const base = play.clockMs;
    for (let i = 0; i < N; i++) {
      play.clockMs = base + i * STEP;          /* the clock, and only the clock */
      const b = P.__breath();
      rows.push([b.thief, b.warden].concat(b.ghosts));
    }
    const meta = P.__breath();
    play.clockMs = base;
    return { rows: rows, meta: meta };
  }, [SAMPLES, STEP_MS]);

  const NAMES = ['thief', 'warden', 'ghost0', 'ghost1', 'ghost2', 'ghost3'];
  const peaks = NAMES.map((_, a) => {
    const out = [];
    for (let i = 1; i < sweep.rows.length - 1; i++) {
      const p = sweep.rows[i - 1][a], c = sweep.rows[i][a], n = sweep.rows[i + 1][a];
      if (c >= p && c > n) {
        /* parabolic refine, so the reported gap is not quantised to the 5 ms grid */
        const den = p - 2 * c + n;
        const d = den ? (p - n) / (2 * den) : 0;
        out.push((i + d) * STEP_MS);
      }
    }
    return out;
  });
  const gap = (a, b) => Math.min.apply(null, peaks[a].map((x) => Math.min.apply(null, peaks[b].map((y) => Math.abs(x - y)))));
  const M = NAMES.map((_, i) => NAMES.map((_, j) => (i === j ? null : gap(i, j))));

  console.log('');
  console.log('  peak-to-peak gap, ms, over one ' + (WINDOW_MS / 1000) + ' s window (the exact LCM of 10/9 s and 20/11 s)');
  console.log('           ' + NAMES.map((n) => n.padStart(8)).join(''));
  NAMES.forEach((n, i) => console.log('  ' + n.padEnd(9) + M[i].map((v) => (v === null ? '       .' : v.toFixed(1).padStart(8))).join('')));
  console.log('  peaks found: ' + peaks.map((p, i) => NAMES[i] + ' ' + p.length).join(' | '));
  console.log('');

  let worst = Infinity, who = null;
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) if (M[i][j] < worst) { worst = M[i][j]; who = NAMES[i] + '/' + NAMES[j]; }
  ok('B1', 'no two actors\' breath peaks land within ' + TOLERANCE_MS + ' ms of each other',
     worst >= TOLERANCE_MS, 'worst pair ' + who + ' at ' + worst.toFixed(1) + ' ms (tolerance ' + TOLERANCE_MS + ', sample step ' + STEP_MS + ' ms)');

  const tG = Math.min(M[0][2], M[0][3], M[0][4], M[0][5]);
  ok('B2', 'the THIEF is clear of all four ghosts (he shipped on ghost 0\'s phase exactly, gap 0.0 ms)',
     tG >= TOLERANCE_MS, 'nearest ghost ' + tG.toFixed(1) + ' ms · thief phase ' + sweep.meta.phase.thief + ' rad vs ghosts ' +
     [0, 1, 2, 3].map((i) => (i * sweep.meta.phase.ghostStep).toFixed(2)).join('/'));

  const wG = Math.min(M[1][2], M[1][3], M[1][4], M[1][5]);
  ok('B3', 'the WARDEN is clear of all four ghosts',
     wG >= TOLERANCE_MS, 'nearest ghost ' + wG.toFixed(1) + ' ms · warden ' + sweep.meta.hz.warden + ' Hz at phase ' +
     sweep.meta.phase.warden + ' rad — 47 ms is the CEILING any phase can reach at 0.55 vs 0.9 Hz over this window, ' +
     'so this is a rate limit, not slack');

  const gg = [M[2][3], M[2][4], M[2][5], M[3][4], M[3][5], M[4][5]];
  ok('B4', 'the four ghosts are untouched — still one 1.7 rad step apart',
     Math.min.apply(null, gg) > 200, 'ghost-to-ghost min ' + Math.min.apply(null, gg).toFixed(1) + ' ms, max ' + Math.max.apply(null, gg).toFixed(1) + ' ms');

  const twice = await page.evaluate(function () {
    const P = window.SwoobahXLPlay, play = P.__play();
    const at = (t) => { play.clockMs = t; const b = P.__breath(); return JSON.stringify([b.thief, b.warden].concat(b.ghosts)); };
    const a = at(7777); const junk = at(1234); const b = at(7777);
    return { eq: a === b, a: a, moved: a !== junk };
  });
  ok('B5', 'the breath table is a pure function of the clock — same clock, same numbers, and it does move',
     twice.eq && twice.moved, 'at clock 7777: ' + twice.a.slice(0, 96) + '… · re-read identical: ' + twice.eq + ' · differs at another clock: ' + twice.moved);

  if (errs.length) console.log('  page errors: ' + errs.join(' | '));
  const green = FAIL.length === 0 && errs.length === 0;
  const want = CONTROL === 'lock'
    ? (FAIL.length === 2 && FAIL.indexOf('B1') >= 0 && FAIL.indexOf('B2') >= 0)
    : green;
  console.log('');
  console.log('  ' + PASS.length + ' ok · ' + FAIL.length + ' failed' + (CONTROL ? '  [control ' + CONTROL + ': expects B1+B2 RED, B3/B4/B5 GREEN]' : ''));
  writeFileSync(OUT + 'REPORT.json', JSON.stringify({
    control: CONTROL, pass: PASS, fail: FAIL, names: NAMES, matrixMs: M,
    worstPair: { who: who, ms: worst }, thiefVsGhosts: tG, wardenVsGhosts: wG,
    meta: sweep.meta, windowMs: WINDOW_MS, stepMs: STEP_MS, toleranceMs: TOLERANCE_MS,
    peakCounts: peaks.map((p) => p.length),
    peaksMs: peaks.map((p) => p.map((x) => +x.toFixed(2))),
    /* the six curves themselves, every 8th sample (40 ms), so tools/breath-chart.py can draw
     * what the gate MEASURED instead of re-deriving it from a sine */
    curve: sweep.rows.filter((_, i) => i % 8 === 0).map((r) => r.map((v) => +v.toFixed(4))),
    curveStepMs: STEP_MS * 8,
  }, null, 1) + '\n');
  code = want ? 0 : 1;
} catch (e) {
  console.error('  ' + (e && e.stack || e));
} finally {
  if (browser) await browser.close();
  server.close();
  process.exit(code);
}
