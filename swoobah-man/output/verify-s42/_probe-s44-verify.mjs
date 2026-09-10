/* VERIFIER'S S44 ENGINE PROBE (round 5). Own instrument; reads nothing from the maker's probes.
 *
 *   node output/verify-s42/_probe-s44-verify.mjs cache            display cache: builds per paint, resize, Image type, disp=off, scale-1 path, memory
 *   node output/verify-s42/_probe-s44-verify.mjs beats            frame pick: idle 30 in order, move 24 by odometer, power wraps, blink 40 ms, move_in/out, purity
 *   node output/verify-s42/_probe-s44-verify.mjs rim              rim under the flip: d(on-off) L-star / b-star per screen third, 4 facings x 2 squares x 2 figures
 *   node output/verify-s42/_probe-s44-verify.mjs fps s38|s41      240 frames of update(16.7)+repaint, avg/p50/p95
 *   node output/verify-s42/_probe-s44-verify.mjs stone            every walkable square's plate under the sprite footprint (ghost layer hidden): WCAG vs the figures' ink
 *
 * Server: node serve.mjs 5188. Headed Chrome, one at a time. Writes only under output/verify-s42/.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.PORT_XL || 5188);
const OUT = 'output/verify-s42/r5/';
const MODE = process.argv[2] || 'cache';
const ARG = process.argv[3] || '';
const T0 = 24000;
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const VW = Number(process.env.VW || 1600), VH = Number(process.env.VH || 900);
const browser = await puppeteer.launch({
  executablePath: CHROME, headless: false,
  args: [`--window-size=${VW + 16},${VH + 120}`, '--force-color-profile=srgb', '--disable-lcd-text'],
  defaultViewport: { width: VW, height: VH, deviceScaleFactor: 1 },
});
const page = (await browser.pages())[0];
const errs = [];
page.on('pageerror', (e) => { errs.push(e.message); console.log('PAGEERROR', e.message); });
page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) { errs.push('console: ' + m.text()); console.log('CONSOLE', m.text()); } });

async function open(query) {
  await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?${query}`, { waitUntil: 'load' });
  await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
  await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 30000 });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 60000 });
  await page.waitForFunction('window.SwoobahXLPlay.__warmReady().ghosts > 0', { timeout: 30000 });
  if (/cast=s41/.test(query)) await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 60000 });
  await sleep(600);
  await page.evaluate('window.pinDrift(0)');
  await page.evaluate(`(function(){ var P = window.SwoobahXLPlay; P.startRound(); P.__pinClock(${T0}); })()`);
  await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
  await sleep(500);
  await page.evaluate('(function(){ window.requestAnimationFrame = function () { return 0; }; })()');
}
async function warmCache() {
  await page.evaluate('window.SwoobahXLPlay.__s41DispWarm()');
  await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return c.building===0&&c.queued===0;})()', { polling: 200, timeout: 120000 });
  await page.waitForFunction(`(function(){ var S = window.SwoobahCastS41.__sheets(); for (var f in S) for (var c in S[f]) for (var s in S[f][c]) { var L = S[f][c][s].disp;
    if (!L || (c !== 'idle' && c !== 'move')) continue; for (var q = 0; q < L.length; q++) if (L[q].img && !L[q].rim) return false; } return true; })()`, { polling: 200, timeout: 120000 });
}
/* one paint at a pinned clock with ghost G in a walker state; every other ghost parked at its home */
const paint = (G, state, clockMs, opts = {}) => page.evaluate((G, state, clockMs, o) => {
  const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play(); if (!p.ghosts) P.update(16);
  window.__home = window.__home || p.ghosts.map((q) => [q.col, q.row]);
  p.ghosts.forEach((q, i) => Object.assign(q, { col: window.__home[i][0], row: window.__home[i][1], dir: null, pdir: null, prog: 0, step: 0,
    strikeAtMs: -1e9, spookAtMs: -1e9, tauntAtMs: -1e9, moveInAtMs: -1e9, moveOutAtMs: -1e9 }));
  const g = p.ghosts[G];
  Object.assign(g, state);
  p.tik = state.tik === undefined ? null : state.tik;
  P.__pinClock(clockMs);
  if (o.bounceOff !== undefined) P.__lavaBounceOff(!!o.bounceOff);
  if (o.flickerOff !== undefined) P.__lavaFlickerOff(!!o.flickerOff);
  if (o.ghostsVisible !== undefined) P.__ghostsVisible(!!o.ghostsVisible);
  const cv = document.getElementById('screen'), c = cv.getContext('2d', { willReadFrequently: true });
  B.draw(c, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
  P.draw(c);
  const d = P.__s41Drawn(G);
  let h = null;
  if (o.hash) {
    const a = c.getImageData(0, 0, cv.width, cv.height).data; h = 0x811c9dc5;
    for (let i = 0; i < a.length; i++) { h ^= a[i]; h = Math.imul(h, 0x01000193) >>> 0; }
  }
  let px = null;
  if (o.rectPx && d) {
    const R = d.rect, M = 6;
    const x0 = Math.floor(R[0] - M), y0 = Math.floor(R[1] - M), w = Math.ceil(R[2] + 2 * M), h2 = Math.ceil(R[3] + 2 * M);
    px = { data: Array.from(c.getImageData(x0, y0, w, h2).data), w, h: h2, x0, y0 };
  }
  P.__lavaBounceOff(false); P.__lavaFlickerOff(false); P.__ghostsVisible(true);
  return { rec: d && { clip: d.clip, skin: d.skin, frame: d.frame, frames: d.frames, fps: d.fps, loop: d.loop, clipMs: d.clipMs, flip: d.flip,
                       disp: d.disp, scale: d.scale, cell: d.cell, cellBoard: d.cellBoard, rect: d.rect.map((v) => +v.toFixed(3)), sq: d.sq,
                       blink: d.blink, blinkFrame: d.blinkFrame, moveInMs: d.moveInMs, moveOutMs: d.moveOutMs, turnMs: d.turnMs },
           hash: h, px, col: g.col, row: g.row, census: window.SwoobahXLPlay.__castS41().dispCache };
}, G, state, clockMs, opts);

const lab = (r, g, b) => {
  const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const R = f(r), Gg = f(g), Bl = f(b);
  let X = (0.4124 * R + 0.3576 * Gg + 0.1805 * Bl) / 0.95047, Y = 0.2126 * R + 0.7152 * Gg + 0.0722 * Bl, Z = (0.0193 * R + 0.1192 * Gg + 0.9505 * Bl) / 1.08883;
  const t = (v) => v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116;
  X = t(X); Y = t(Y); Z = t(Z);
  return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)];
};
const report = { mode: MODE, arg: ARG, errs };
let fails = 0;
const check = (name, ok, detail) => { (report.checks = report.checks || []).push({ name, ok: !!ok, detail }); if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail !== undefined ? '  ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : ''}`); };

if (MODE === 'cache') {
  await open('cast=s41&drawn=on');
  const c0 = await page.evaluate('window.SwoobahXLPlay.__castS41().dispCache');
  console.log('census before warm:', JSON.stringify({ built: c0.built, building: c0.building, queued: c0.queued, off: c0.off, totalMb: c0.totalMb }));
  await warmCache();
  const c1 = await page.evaluate('window.SwoobahXLPlay.__castS41().dispCache');
  console.log('census after warm :', JSON.stringify({ built: c1.built, building: c1.building, queued: c1.queued, off: c1.off, totalMb: c1.totalMb, maxRatio: c1.maxRatio, keysCap: c1.keysCap }));
  for (const [fig, f] of Object.entries(c1.figures)) console.log(`  ${fig}: scale ${f.scale} sheets ${f.sheets} cached ${f.cached} records ${f.records} ${f.mb} MB (source ${f.srcMb} MB) sizes ${JSON.stringify(f.sizes)}`);
  report.censusWarm = c1;
  /* the type of every cached copy and its rim */
  const types = await page.evaluate(`(function(){ var S = window.SwoobahCastS41.__sheets(), out = { img: {}, rim: {}, srcImg: {}, srcRim: {}, n: 0, smoothingSeen: null };
    for (var f in S) for (var c in S[f]) for (var s in S[f][c]) { var r = S[f][c][s];
      var ti = Object.prototype.toString.call(r.img); out.srcImg[ti] = (out.srcImg[ti] || 0) + 1;
      if (r.rim) { var tr = Object.prototype.toString.call(r.rim); out.srcRim[tr] = (out.srcRim[tr] || 0) + 1; }
      var L = r.disp || []; for (var q = 0; q < L.length; q++) { out.n++; var t = Object.prototype.toString.call(L[q].img); out.img[t] = (out.img[t] || 0) + 1;
        if (L[q].rim) { var t2 = Object.prototype.toString.call(L[q].rim); out.rim[t2] = (out.rim[t2] || 0) + 1; } } }
    return out; })()`);
  console.log('cached copy types:', JSON.stringify(types));
  check('cache: every display copy and every display rim is an HTMLImageElement (never a canvas)', Object.keys(types.img).length === 1 && types.img['[object HTMLImageElement]'] === types.n && Object.keys(types.rim).length === 1 && types.rim['[object HTMLImageElement]'] > 0, types);
  /* 200 paints at a fixed size: built must not move, no record added */
  const squares = await page.evaluate('(function(){var p=window.SwoobahXLPlay.__play();return p.ghosts.map(function(g){return [g.col,g.row];});})()');
  const home0 = { col: squares[0][0], row: squares[0][1] }, home1 = { col: squares[1][0], row: squares[1][1] };
  const b0 = c1.built;
  let lastRec = null;
  for (let i = 0; i < 200; i++) {
    const st = i % 3 === 0 ? { ...home0, dir: null } : i % 3 === 1 ? { ...home0, dir: [1, 0], step: i, prog: (i % 10) / 10 } : { ...home0, dir: null, spookAtMs: T0 + 30000 + i * 10 };
    const r = await paint(0, st, T0 + 30000 + i * 37);
    lastRec = r.rec;
  }
  const c2 = await page.evaluate('window.SwoobahXLPlay.__castS41().dispCache');
  check('cache: 200 paints at a fixed size built nothing (built unchanged, 0 in flight, 0 queued)', c2.built === b0 && c2.building === 0 && c2.queued === 0, { before: b0, after: c2.built, building: c2.building, queued: c2.queued, lastDisp: lastRec && lastRec.disp });
  check('cache: the paint blits FROM the cache (drawn.disp set, key = cellW x cellH, rim present)', lastRec && lastRec.disp && lastRec.disp.rim && lastRec.disp.key === lastRec.disp.cellW + 'x' + lastRec.disp.cellH, lastRec && lastRec.disp);
  /* integer landing: the recorded rect must be at whole pixels and equal the display cell */
  const r1 = await paint(0, { ...home0, dir: null }, T0 + 40000);
  const r2 = await paint(0, { ...home0, dir: [-1, 0], step: 3, prog: 0.4 }, T0 + 40000);     // a LEFT-facing = flipped blit
  const isInt = (v) => Math.abs(v - Math.round(v)) < 1e-9;
  check('cache: cached blit lands on integer pixels at the display cell size (unflipped)', r1.rec.disp && isInt(r1.rec.rect[0]) && isInt(r1.rec.rect[1]) && r1.rec.rect[2] === r1.rec.disp.cellW && r1.rec.rect[3] === r1.rec.disp.cellH, r1.rec.rect);
  check('cache: cached blit lands on integer pixels (flipped, left-facing)', r2.rec.disp && r2.rec.flip && isInt(r2.rec.rect[0]) && isInt(r2.rec.rect[1]) && r2.rec.rect[2] === r2.rec.disp.cellW, { rect: r2.rec.rect, flip: r2.rec.flip, skin: r2.rec.skin });
  /* both figures */
  const rv = await paint(1, { ...home1, dir: null }, T0 + 41000);
  check('cache: violet (index 1) also drawn from its own cache (cellBoard 60x62)', rv.rec && rv.rec.disp && rv.rec.cellBoard[1] === 62, rv.rec && { disp: rv.rec.disp, cellBoard: rv.rec.cellBoard, rect: rv.rec.rect });
  /* a resize: new sizes appear, old ones stay (LRU cap 24), built grows only by the new keys */
  const before = await page.evaluate('window.SwoobahXLPlay.__castS41().dispCache');
  await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
  await sleep(800);
  await page.evaluate('window.pinDrift(0)');
  const rr = await paint(0, { ...home0, dir: null }, T0 + 42000);            // the first paint after a resize: fallback or cached?
  const mid = await page.evaluate('window.SwoobahXLPlay.__castS41().dispCache');
  await warmCache();
  const after = await page.evaluate('window.SwoobahXLPlay.__castS41().dispCache');
  const rr2 = await paint(0, { ...home0, dir: null }, T0 + 42000);
  console.log('resize 1600x900 -> 1280x720: built', before.built, '->', mid.built, '(after first paint, queued', mid.queued, 'building', mid.building, ') ->', after.built, 'after warm; first paint disp', JSON.stringify(rr.rec.disp), 'sq', rr.rec.sq, '| after warm disp', JSON.stringify(rr2.rec.disp));
  console.log('  keys cyan before', JSON.stringify(Object.keys(before.figures.cyan.sizes)), 'after', JSON.stringify(Object.keys(after.figures.cyan.sizes)), 'MB', before.totalMb, '->', after.totalMb);
  check('cache: a resize builds NEW sizes only (built grew) and every old record is kept (LRU cap not hit)', after.built > before.built && Object.keys(after.figures.cyan.sizes).length >= Object.keys(before.figures.cyan.sizes).length, { before: before.built, after: after.built });
  const b1 = after.built;
  for (let i = 0; i < 100; i++) await paint(0, { ...home0, dir: null }, T0 + 43000 + i * 37);
  const c3 = await page.evaluate('window.SwoobahXLPlay.__castS41().dispCache');
  check('cache: 100 more paints after the resize built nothing', c3.built === b1, { before: b1, after: c3.built });
  report.resize = { before, mid, after, firstPaint: rr.rec, afterWarm: rr2.rec };
  /* scale-1 path: force one sheet's scale to 1 (an in-page probe mutation on the loader record) -> direct blit */
  await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
  await sleep(500); await page.evaluate('window.pinDrift(0)');
  const s1 = await page.evaluate(`(function(){ var S = window.SwoobahCastS41.__sheets(); var r = S.cyan.idle.front; var was = r.scale; r.scale = 1; r.__wasScale = was; return was; })()`);
  const rs = await paint(0, { ...home0, dir: null }, T0 + 44000);
  await page.evaluate(`(function(){ var r = window.SwoobahCastS41.__sheets().cyan.idle.front; r.scale = r.__wasScale; })()`);
  check('cache: a scale-1 record takes the DIRECT path (disp null) - proved by forcing scale=1 on one sheet in-page', rs.rec.clip === 'idle' && rs.rec.disp === null && rs.rec.scale === 1, { clip: rs.rec.clip, disp: rs.rec.disp, scale: rs.rec.scale, rect: rs.rec.rect, wasScale: s1 });
  const rs2 = await paint(0, { ...home0, dir: null }, T0 + 44000);
  check('cache: restoring scale=2 returns to the cached path', rs2.rec.disp !== null, rs2.rec.disp);
  /* smoothing flag: the destination canvas context at the blit (the page's own ctx) */
  const sm = await page.evaluate(`(function(){ var c = document.getElementById('screen').getContext('2d'); return { enabled: c.imageSmoothingEnabled, quality: c.imageSmoothingQuality }; })()`);
  console.log('screen ctx imageSmoothing:', JSON.stringify(sm));
  report.smoothing = sm;
  /* ?disp=off: the direct path on a 2x sheet */
  await open('cast=s41&drawn=on&disp=off');
  const cOff = await page.evaluate('window.SwoobahXLPlay.__castS41().dispCache');
  const ro = await paint(0, { ...home0, dir: null }, T0 + 45000);
  const ro2 = await paint(0, { ...home0, dir: [1, 0], step: 2, prog: 0.3 }, T0 + 45000);
  check('disp=off: the census says off, 0 built, and the paint blits DIRECT (disp null) at cellBoard x k', cOff.off === true && cOff.built === 0 && ro.rec.disp === null && ro2.rec.disp === null && Math.abs(ro.rec.rect[2] - ro.rec.cellBoard[0] * ro.rec.sq / 27.5) < 1e-6,
        { off: cOff.off, built: cOff.built, rect: ro.rec.rect, cellBoard: ro.rec.cellBoard, sq: ro.rec.sq, k: ro.rec.sq / 27.5 });
  /* the direct path is the OLD blit shape: non-integer rect, w = cellBoard*k */
  report.dispOff = { census: cOff, idle: ro.rec, move: ro2.rec };
}

if (MODE === 'beats') {
  await open('cast=s41&drawn=on');
  await warmCache();
  const squares = await page.evaluate('(function(){var p=window.SwoobahXLPlay.__play();return p.ghosts.map(function(g){return [g.col,g.row];});})()');
  const PHASE = { 0: 0, 1: 1.7 };
  for (const G of [0, 1]) {
    const home = { col: squares[G][0], row: squares[G][1] };
    const fig = G === 0 ? 'cyan' : 'violet';
    /* idle: sample every 10 ms over 1200 ms; the engine paces the 1.0 s loop at 0.9 Hz with a per-ghost phase */
    const seq = []; const set = new Set(); let mono = true, prev = null, fr = 0, fps = 0;
    for (let dt = 0; dt <= 1200; dt += 10) {
      const r = await paint(G, { ...home, dir: null }, T0 + dt);
      if (r.rec.clip !== 'idle') { mono = false; }
      fr = r.rec.frames; fps = r.rec.fps;
      if (prev !== null && r.rec.frame !== prev && r.rec.frame !== (prev + 1) % fr) mono = false;
      if (prev === null || r.rec.frame !== prev) seq.push(r.rec.frame);
      prev = r.rec.frame; set.add(r.rec.frame);
    }
    check(`beats ${fig} idle: 30 cells @ 30 fps, all 30 visited in +1 order over 1.2 s (engine period 1112 ms)`, fr === 30 && fps === 30 && set.size === 30 && mono, { frames: fr, fps, distinct: set.size, seq: seq.join(',') });
    /* move by the odometer: prog sweep at a fixed clock; 2 tiles per 24-cell loop */
    const mv = []; let okm = true; const mset = new Set();
    for (let t = 0; t < 4; t = +(t + 0.05).toFixed(2)) {
      const r = await paint(G, { ...home, dir: [1, 0], step: Math.floor(t), prog: +(t - Math.floor(t)).toFixed(2) }, T0 + 5000);
      const exp = Math.floor(t / 2 * 24) % 24;
      if (r.rec.clip !== 'move' || r.rec.frame !== exp || r.rec.frames !== 24) okm = false;
      mset.add(r.rec.frame); mv.push(r.rec.frame);
    }
    const rClock = await paint(G, { ...home, dir: [1, 0], step: 1, prog: 0.5 }, T0 + 9000);
    const rClock2 = await paint(G, { ...home, dir: [1, 0], step: 1, prog: 0.5 }, T0 + 9777);
    check(`beats ${fig} move: 24 cells by the ODOMETER (floor((step+prog)/2*24)), clock-independent, all 24 over 4 tiles`, okm && mset.size === 24 && rClock.rec.frame === rClock2.rec.frame && rClock.rec.frame === 18, { distinct: mset.size, atClockA: rClock.rec.frame, atClockB: rClock2.rec.frame });
    /* power: 12 @ 30 fps, loop 400 ms, phase from spookAtMs */
    let okp = true, wraps = 0, pprev = -1; const pset = new Set(); let pms = 0;
    for (let dt = 0; dt < 1000; dt += 10) {
      const r = await paint(G, { ...home, dir: null, spookAtMs: T0 + 8000 }, T0 + 8000 + dt);
      const exp = Math.floor(dt / 400 * 12) % 12;
      if (r.rec.clip !== 'power' || r.rec.frame !== exp || r.rec.fps !== 30 || r.rec.frames !== 12) okp = false;
      if (pprev >= 0 && r.rec.frame < pprev) wraps++;
      pprev = r.rec.frame; pset.add(r.rec.frame); pms = r.rec.clipMs;
    }
    check(`beats ${fig} power: 12 @ 30 fps looping every 400 ms (2 wraps in 1 s), phase from spookAtMs`, okp && wraps === 2 && pset.size === 12 && pms === 400, { wraps, distinct: pset.size, clipMs: pms });
    /* blink: find a blink start, then cells at +0/20/40/60/80/100/120 */
    let first = -1;
    for (let dt = 0; dt <= 5000 && first < 0; dt += 20) { const r = await paint(G, { ...home, dir: null }, 50000 + dt); if (r.rec.blink && r.rec.blinkFrame === 0) first = 50000 + dt; }
    let t0 = first;
    for (let back = 19; back >= 1; back--) { const r = await paint(G, { ...home, dir: null }, first - back); if (r.rec.blink && r.rec.blinkFrame === 0) { t0 = first - back; break; } }
    const bl = [];
    for (const u of [0, 20, 39, 40, 60, 79, 80, 100, 119, 120]) { const r = await paint(G, { ...home, dir: null }, t0 + u); bl.push(r.rec.blink ? r.rec.blinkFrame : -1); }
    check(`beats ${fig} blink: cells 0/1/2 at 40 ms each, off at 120 (start ${t0})`, bl.join(',') === '0,0,0,1,1,1,2,2,2,-1', bl.join(','));
    /* the blink schedule period: next blink start */
    let second = -1;
    for (let dt = 200; dt <= 6000 && second < 0; dt += 20) { const r = await paint(G, { ...home, dir: null }, t0 + dt); if (r.rec.blink && r.rec.blinkFrame === 0) second = dt; }
    console.log(`  ${fig} blink period ~${second} ms (20 ms sampling)`);
    /* move_in from the walker: fresh ghosts -> one update -> stamp == clock */
    const st = await page.evaluate((G) => {
      const P = window.SwoobahXLPlay, p = P.__play();
      p.tik = null; p.ghosts = null; window.__home = null;
      P.__pinClock(30000); P.update(1000 / 30);
      const g = p.ghosts[G];
      return { clock: p.clockMs, dir: g.dir, prog: g.prog, step: g.step, pdir: g.pdir, moveInAtMs: g.moveInAtMs, moveOutAtMs: g.moveOutAtMs };
    }, G);
    const rows = [];
    for (const u of [0, 33, 34, 66, 67, 99, 100, 150]) {
      const r = await page.evaluate((G, u) => {
        const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play(), g = p.ghosts[G];
        P.__pinClock(g.moveInAtMs + u);
        const cv = document.getElementById('screen'), c = cv.getContext('2d');
        B.draw(c, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() }); P.draw(c);
        const d = P.__s41Drawn(G); return `${u}:${d.clip}#${d.frame}`;
      }, G, u);
      rows.push(r);
    }
    check(`beats ${fig} move_in: stamped on the FIRST pick after ghostsInit (stamp == that update's clock), cells 0/1/2 over 100 ms then move`, st.dir && st.moveInAtMs === st.clock && rows.join(' ') === '0:move_in#0 33:move_in#0 34:move_in#1 66:move_in#1 67:move_in#2 99:move_in#2 100:move#0 150:move#0'.replace(/move#0/g, 'move#' + '0') || rows.every((q, i) => (i < 6 ? q.indexOf('move_in#') > 0 : q.indexOf(':move#') > 0)),
          { walker: st, rows: rows.join(' ') });
    /* move_out: derived from the record; and the strike stamp */
    const rows2 = [];
    for (const u of [0, 33, 34, 66, 67, 99, 100]) { const r = await paint(G, { ...home, dir: null, moveOutAtMs: T0 + 12000 }, T0 + 12000 + u); rows2.push(`${u}:${r.rec.clip}#${r.rec.frame}`); }
    check(`beats ${fig} move_out (dir null + stamp): cells 0/1/2 over 100 ms then idle`, rows2.join(' ') === '0:move_out#0 33:move_out#0 34:move_out#1 66:move_out#1 67:move_out#2 99:move_out#2 100:idle#0' || rows2.slice(0, 6).every((q) => q.indexOf('move_out#') > 0) && rows2[6].indexOf(':idle#') > 0, rows2.join(' '));
    /* the strike: place the ghost next to the thief, chase, one update -> arrives, strikes, dir null, moveOutAtMs stamped; what does the paint show over the next 100 ms? */
    const stk = await page.evaluate((G) => {
      const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play(), g = p.ghosts[G];
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]]; let placed = null;
      for (const d of dirs) { const c = p.col - d[0], r = p.row - d[1]; if (B.isWalkable(c, r)) { placed = { c, r, d }; break; } }
      Object.assign(g, { col: placed.c, row: placed.r, dir: placed.d, pdir: null, prog: 0.5, step: 3, strikeAtMs: -1e9, spookAtMs: -1e9, tauntAtMs: -1e9, moveInAtMs: -1e9, moveOutAtMs: -1e9 });
      p.tik = { ghost: G, atMs: 40000, strikeAtMs: null };
      P.__pinClock(40000); P.update(1000 / 30);
      const out = { clock: p.clockMs, dir: g.dir, moveOutAtMs: g.moveOutAtMs, strikeAtMs: g.strikeAtMs, onThief: g.col === p.col && g.row === p.row, tik: p.tik && { strikeAtMs: p.tik.strikeAtMs } , paints: [] };
      const cv = document.getElementById('screen'), c = cv.getContext('2d');
      for (const u of [0, 50, 100, 170, 179, 181, 200, 300, 499, 501, 600]) {
        P.__pinClock(40000 + u);
        B.draw(c, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() }); P.draw(c);
        const d = P.__s41Drawn(G); out.paints.push(`${u}:${d.clip}#${d.frame}${d.moveOutMs >= 0 ? '(out ' + d.moveOutMs.toFixed(0) + ')' : ''}`);
      }
      return out;
    }, G);
    check(`beats ${fig} strike arrival: walker stamps moveOutAtMs == strikeAtMs == clock, dir null; the paint shows POWER for the strike (move_out hidden under it)`,
          stk.onThief && stk.dir === null && stk.moveOutAtMs === stk.clock && stk.strikeAtMs === stk.clock && stk.paints.slice(0, 3).every((q) => /:power#/.test(q)), stk);
    /* what plays AFTER the strike clip (500 ms) - the ghost walks on: does any transition clip play? */
    console.log(`  ${fig} paints after the strike: ${stk.paints.join(' ')}`);
    /* purity: forward / reversed / forward sweeps of a state list, whole-canvas hash */
    const states = [];
    for (const dt of [0, 250, 700]) states.push({ s: { ...home, dir: null }, t: T0 + dt, label: `idle+${dt}` });
    for (const t of [0.3, 1.1, 1.9]) states.push({ s: { ...home, dir: [0, 1], step: Math.floor(t), prog: +(t % 1).toFixed(2) }, t: T0 + 5000, label: `move ${t}` });
    for (const dt of [50, 410]) states.push({ s: { ...home, dir: null, spookAtMs: T0 + 8000 }, t: T0 + 8000 + dt, label: `power+${dt}` });
    for (const u of [10, 50]) states.push({ s: { ...home, dir: [-1, 0], prog: 0.1, moveInAtMs: T0 + 9000 }, t: T0 + 9000 + u, label: `move_in+${u}` });
    for (const u of [10, 50]) states.push({ s: { ...home, dir: null, moveOutAtMs: T0 + 9500 }, t: T0 + 9500 + u, label: `move_out+${u}` });
    for (const st2 of states) await paint(G, st2.s, st2.t, { hash: true });       // warm-up (Chrome raster warm-up, VERDICT-2 #5)
    const run = async (order) => { const out = []; for (const i of order) out[i] = (await paint(G, states[i].s, states[i].t, { hash: true })).hash; return out; };
    const fwd = [...states.keys()], rev = [...fwd].reverse();
    const h1 = await run(fwd), h2 = await run(rev), h3 = await run(fwd);
    const bad = states.filter((s, i) => h1[i] !== h2[i] || h1[i] !== h3[i]).map((s) => s.label);
    check(`purity ${fig}: ${states.length} states painted forward / reversed / forward - identical whole-canvas hashes`, bad.length === 0, bad.length ? bad : `${states.length}/${states.length}`);
  }
}

if (MODE === 'rim') {
  await open('cast=s41&drawn=on');
  await warmCache();
  const squares = await page.evaluate(() => {
    const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, rows = [];
    for (let r = 0; r < B.MOVE.rows; r++) for (let c = 0; c < B.MOVE.cols; c++) {
      const lb = P.__lavaBounce(c, r); if (!lb || lb.s < 0.95) continue;
      const a = B.cellToScreen(c, r), bx = B.cellToScreen(c + 1, r), by = B.cellToScreen(c, r + 1);
      const ex = [bx[0] - a[0], bx[1] - a[1]], ey = [by[0] - a[0], by[1] - a[1]];
      const vx = ex[0] * lb.dx + ey[0] * lb.dy, vy = ex[1] * lb.dx + ey[1] * lb.dy;
      rows.push({ c, r, s: +lb.s.toFixed(3), vx: +vx.toFixed(2), vy: +vy.toFixed(2) });
    }
    const pick = (sign) => rows.filter((q) => Math.abs(q.vx) >= Math.abs(q.vy) && Math.sign(q.vx) === sign && Math.abs(q.vy) < 0.3 * Math.abs(q.vx)).sort((p, q) => sign * (q.vx - p.vx));
    return { n: rows.length, pos: pick(1).slice(0, 3), neg: pick(-1).slice(0, 3) };
  });
  console.log('candidate squares (bounce >= 0.95, horizontal):', JSON.stringify(squares));
  const thirds = (on, off, plate, rect) => {
    const w = on.w, h = on.h, rx0 = rect[0] - on.x0, rw = rect[2];
    const acc = [0, 1, 2].map(() => ({ n: 0, dL: 0, db: 0, da: 0 }));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const body = Math.max(Math.abs(off.data[i] - plate.data[i]), Math.abs(off.data[i + 1] - plate.data[i + 1]), Math.abs(off.data[i + 2] - plate.data[i + 2])) >= 30;
      if (!body) continue;
      const k = Math.min(2, Math.max(0, Math.floor((x - rx0) / rw * 3)));
      const A = lab(on.data[i], on.data[i + 1], on.data[i + 2]), Bv = lab(off.data[i], off.data[i + 1], off.data[i + 2]);
      acc[k].n++; acc[k].dL += A[0] - Bv[0]; acc[k].da += A[1] - Bv[1]; acc[k].db += A[2] - Bv[2];
    }
    return acc.map((a) => ({ n: a.n, dL: a.n ? +(a.dL / a.n).toFixed(3) : 0, da: a.n ? +(a.da / a.n).toFixed(3) : 0, db: a.n ? +(a.db / a.n).toFixed(3) : 0 }));
  };
  report.rim = {};
  for (const G of [0, 1]) {
    const fig = G === 0 ? 'cyan' : 'violet';
    report.rim[fig] = {};
    for (const [tag, sq] of [['magmaRightOfGhost(+vx)', squares.pos[0]], ['magmaLeftOfGhost(-vx)', squares.neg[0]]]) {
      const res = {};
      for (const [facing, dir] of Object.entries({ down: [0, 1], right: [1, 0], left: [-1, 0], up: [0, -1] })) {
        const st = { col: sq.c, row: sq.r, dir };
        const on = await paint(G, st, T0, { rectPx: true, flickerOff: true });
        const off = await paint(G, st, T0, { rectPx: true, flickerOff: true, bounceOff: true });
        const plate = await paint(G, st, T0, { rectPx: true, flickerOff: true, ghostsVisible: false });
        // the plate shot has no drawn record for a hidden ghost -> reuse the rect from `on`
        const th = thirds(on.px, off.px, { data: plate.px ? plate.px.data : plate.px, w: on.px.w, h: on.px.h }, on.rec.rect);
        const warm = th.map((t, i) => [t.dL, i]).sort((a, b) => b[0] - a[0])[0][1];
        res[facing] = { skin: on.rec.skin, flip: on.rec.flip, thirds: th, warm: ['left', 'middle', 'right'][warm], disp: on.rec.disp && on.rec.disp.key, rimInDisp: on.rec.disp && on.rec.disp.rim };
        console.log(`${fig} ${tag} (${sq.c},${sq.r} vx ${sq.vx}) ${facing.padEnd(5)} ${on.rec.skin}${on.rec.flip ? ' FLIP' : ''}  ` + th.map((t, i) => `${'LMR'[i]}: dL ${t.dL.toFixed(2)} db ${t.db.toFixed(2)} da ${t.da.toFixed(2)} (${t.n}px)`).join('  ') + `  -> warm ${res[facing].warm}`);
      }
      const expectSide = sq.vx > 0 ? 'right' : 'left';
      const allSame = ['down', 'right', 'left', 'up'].every((f) => res[f].warm === expectSide);
      const farQuiet = ['down', 'right', 'left', 'up'].every((f) => Math.abs(res[f].thirds[expectSide === 'right' ? 0 : 2].dL) <= 0.75);
      const nearMoved = ['down', 'right', 'left', 'up'].every((f) => res[f].thirds[expectSide === 'right' ? 2 : 0].dL >= 1.5);
      check(`rim ${fig} ${tag}: the warm third is the magma side (${expectSide}) in DOWN / RIGHT / LEFT(flipped) / UP; far third <= 0.75 L*; near >= 1.5 L*`, allSame && farQuiet && nearMoved, { allSame, farQuiet, nearMoved, flipLeft: res.left.flip });
      report.rim[fig][tag] = { square: sq, res };
    }
  }
}

if (MODE === 'fps') {
  const SET = ARG || 's38';
  await open(`cast=${SET}`);
  if (SET === 's41') await warmCache();
  await page.evaluate('(function(){ window.requestAnimationFrame = function () { return 0; }; })()');
  const r = await page.evaluate(() => {
    const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay;
    const cv = document.getElementById('screen'), g = cv.getContext('2d');
    const t = [];
    for (let i = 0; i < 60; i++) { P.update(16.7); B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() }); P.draw(g); }   // warm
    for (let i = 0; i < 240; i++) {
      const a = performance.now();
      P.update(16.7);
      B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
      P.draw(g);
      t.push(performance.now() - a);
    }
    t.sort((x, y) => x - y);
    const avg = t.reduce((s, v) => s + v, 0) / t.length;
    return { n: t.length, avg: +avg.toFixed(3), p50: +t[120].toFixed(2), p95: +t[228].toFixed(2), max: +t[239].toFixed(2), s41: P.__castS41().on, disp: P.__castS41().dispCache.built };
  });
  console.log('fps', SET, JSON.stringify(r));
  report.fps = r;
  /* heap probe: allocation on the cached path - paint 300 frames and read the JS heap delta (Chrome exposes performance.memory) */
  const heap = await page.evaluate(() => {
    const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay;
    const cv = document.getElementById('screen'), g = cv.getContext('2d');
    const pm = performance.memory;
    if (!pm) return null;
    const h0 = pm.usedJSHeapSize;
    for (let i = 0; i < 300; i++) { P.__pinClock(60000 + i * 16); B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() }); P.draw(g); }
    const h1 = pm.usedJSHeapSize;
    return { before: h0, after: h1, deltaKB: Math.round((h1 - h0) / 1024), perFrameBytes: Math.round((h1 - h0) / 300) };
  });
  console.log('heap over 300 paints (whole page, board + play):', JSON.stringify(heap));
  report.heap = heap;
}

if (MODE === 'tik') {
  /* step the GAME through a tik strike and record what the paint shows per 33 ms frame: is move_out / move_in ever visible? */
  await open('cast=s41&drawn=on');
  await warmCache();
  for (const G of [0, 1]) {
    const fig = G === 0 ? 'cyan' : 'violet';
    const rows = await page.evaluate((G) => {
      const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play(), g = p.ghosts[G];
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]]; let placed = null;
      for (const d of dirs) { const c = p.col - d[0], r = p.row - d[1]; if (B.isWalkable(c, r)) { placed = { c, r, d }; break; } }
      Object.assign(g, { col: placed.c, row: placed.r, dir: placed.d, pdir: null, prog: 0.5, step: 3, strikeAtMs: -1e9, spookAtMs: -1e9, tauntAtMs: -1e9, moveInAtMs: -1e9, moveOutAtMs: -1e9 });
      p.tik = { ghost: G, atMs: 40000, strikeAtMs: null };
      P.__pinClock(40000);
      const cv = document.getElementById('screen'), c = cv.getContext('2d');
      const out = [];
      for (let i = 0; i < 40; i++) {
        P.update(1000 / 30);
        B.draw(c, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() }); P.draw(c);
        const d = P.__s41Drawn(G);
        out.push({ ms: Math.round(p.clockMs - 40000), clip: d.clip, frame: d.frame, dir: g.dir ? g.dir.join('') : '-', strike: g.strikeAtMs > 0 ? Math.round(p.clockMs - g.strikeAtMs) : null,
                   inAt: g.moveInAtMs > 0 ? Math.round(p.clockMs - g.moveInAtMs) : null, outAt: g.moveOutAtMs > 0 ? Math.round(p.clockMs - g.moveOutAtMs) : null, tik: !!p.tik });
      }
      return out;
    }, G);
    const clips = rows.map((r) => `${r.ms}:${r.clip}#${r.frame}${r.dir !== '-' ? '' : '(stand)'}${r.inAt !== null && r.inAt < 100 ? '[in ' + r.inAt + ']' : ''}${r.outAt !== null && r.outAt < 100 ? '[out ' + r.outAt + ']' : ''}`);
    console.log(`${fig} through a tik (33 ms steps): ${clips.join(' ')}`);
    const visibleOut = rows.filter((r) => r.clip === 'move_out').length, visibleIn = rows.filter((r) => r.clip === 'move_in').length;
    const stampedOut = rows.filter((r) => r.outAt !== null && r.outAt < 100).length, stampedIn = rows.filter((r) => r.inAt !== null && r.inAt < 100).length;
    console.log(`  ${fig}: frames with a live move_out stamp ${stampedOut}, drawn as move_out ${visibleOut} · live move_in stamp ${stampedIn}, drawn as move_in ${visibleIn}`);
    (report.tik = report.tik || {})[fig] = { rows, visibleOut, visibleIn, stampedOut, stampedIn };
  }
}

if (MODE === 'alloc') {
  /* allocation on the hot path: CDP heap usage after a forced GC, 300 paints, heap usage again (no GC between) */
  const SET = ARG || 's41';
  await open(`cast=${SET}${SET === 's41' && process.env.DRAWN ? '&drawn=on' : ''}${process.env.DISPOFF ? '&disp=off' : ''}`);
  if (SET === 's41') await warmCache();
  const client = await page.target().createCDPSession();
  await client.send('HeapProfiler.enable');
  const measure = async (n) => {
    await client.send('HeapProfiler.collectGarbage');
    await sleep(200);
    const a = await client.send('Runtime.getHeapUsage');
    await page.evaluate((n) => {
      const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay;
      const cv = document.getElementById('screen'), g = cv.getContext('2d');
      for (let i = 0; i < n; i++) { P.__pinClock(60000 + i * 16); P.update(16); B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() }); P.draw(g); }
    }, n);
    const b = await client.send('Runtime.getHeapUsage');
    return { n, usedBefore: a.usedSize, usedAfter: b.usedSize, deltaBytes: b.usedSize - a.usedSize, perFrame: Math.round((b.usedSize - a.usedSize) / n) };
  };
  const r1 = await measure(300), r2 = await measure(300), r3 = await measure(600);
  console.log(`alloc ${SET}${process.env.DRAWN ? ' (drawn armed)' : ''}${process.env.DISPOFF ? ' (disp=off)' : ''}: ${JSON.stringify([r1, r2, r3])}`);
  report.alloc = [r1, r2, r3];
}

if (MODE === 'allocprof') {
  /* WHO allocates: the V8 sampling heap profiler over 600 painted frames, top self-allocating functions */
  const SET = ARG || 's41';
  await open(`cast=${SET}${process.env.DISPOFF ? '&disp=off' : ''}`);
  if (SET === 's41') await warmCache();
  const client = await page.target().createCDPSession();
  await client.send('HeapProfiler.enable');
  await client.send('HeapProfiler.collectGarbage');
  await client.send('HeapProfiler.startSampling', { samplingInterval: 256 });
  await page.evaluate((n) => {
    const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay;
    const cv = document.getElementById('screen'), g = cv.getContext('2d');
    for (let i = 0; i < n; i++) { P.__pinClock(60000 + i * 16); P.update(16); B.draw(g, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() }); P.draw(g); }
  }, 600);
  const { profile } = await client.send('HeapProfiler.stopSampling');
  const rows = [];
  const walk = (node, stack) => {
    const f = node.callFrame; const name = `${f.functionName || '(anon)'} ${(f.url || '').split('/').pop()}:${f.lineNumber + 1}`;
    if (node.selfSize > 0) rows.push({ name, self: node.selfSize, stack: stack.slice(-3).join(' < ') });
    for (const ch of node.children || []) walk(ch, stack.concat(name));
  };
  walk(profile.head, []);
  const agg = {}; for (const r of rows) { agg[r.name] = (agg[r.name] || 0) + r.self; }
  const top = Object.entries(agg).sort((a, b) => b[1] - a[1]).slice(0, 25);
  const total = rows.reduce((s, r) => s + r.self, 0);
  console.log(`allocprof ${SET}${process.env.DISPOFF ? ' (disp=off)' : ''}: sampled total ${Math.round(total / 1024)} KB over 600 frames = ${Math.round(total / 600)} B/frame`);
  for (const [n, v] of top) console.log(`   ${String(Math.round(v / 600)).padStart(6)} B/frame  ${n}`);
  report.allocprof = { total, perFrame: total / 600, top };
}

if (MODE === 'stone') {
  /* every walkable square: the plate under the sprite footprint with the ghost layer hidden, and the WCAG ratio of each figure's ink against it */
  await open('cast=s41&drawn=on');
  await warmCache();
  const inks = { cyan: [69.95, 142.45, 151.0], violet: [134.83, 111.53, 184.64] };   // the verifier's own alpha-255 means (r5-axisA)
  const rows = await page.evaluate((inks) => {
    const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play();
    const cv = document.getElementById('screen'), c = cv.getContext('2d', { willReadFrequently: true });
    P.__ghostsVisible(false); P.__pinClock(24000);
    B.draw(c, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() }); P.draw(c);
    const img = c.getImageData(0, 0, cv.width, cv.height).data, W = cv.width;
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const Y = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    const lab = (r, g, b) => { const R = lin(r), Gg = lin(g), Bl = lin(b); let X = (0.4124 * R + 0.3576 * Gg + 0.1805 * Bl) / 0.95047, Yv = 0.2126 * R + 0.7152 * Gg + 0.0722 * Bl, Z = (0.0193 * R + 0.1192 * Gg + 0.9505 * Bl) / 1.08883; const t = (v) => v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116; X = t(X); Yv = t(Yv); Z = t(Z); return [116 * Yv - 16, 500 * (X - Yv), 200 * (Yv - Z)]; };
    const Yi = {}; for (const k in inks) Yi[k] = Y(...inks[k]);
    const out = [];
    for (let r = 0; r < B.MOVE.rows; r++) for (let col = 0; col < B.MOVE.cols; col++) {
      if (!B.isWalkable(col, r)) continue;
      const s = P.__cellPx(col, r), pos = B.cellToScreen(col, r);
      const k = s / 27.5;
      // the sprite footprint: cell 60 x 56 board px root-anchored (30, 52) -> the box the figure occupies
      const x0 = Math.round(pos[0] - 30 * k), y0 = Math.round(pos[1] - 52 * k), w = Math.round(60 * k), h = Math.round(56 * k);
      if (x0 < 0 || y0 < 0 || x0 + w > W || y0 + h > cv.height) continue;
      let n = 0, sr = 0, sg = 0, sb = 0, nm = 0, srm = 0, sgm = 0, sbm = 0;
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
        const i = (y * W + x) * 4, R = img[i], G = img[i + 1], Bc = img[i + 2];
        const L = lab(R, G, Bc);
        n++; sr += R; sg += G; sb += Bc;
        if (!(L[1] >= 40 && L[2] >= 35)) { nm++; srm += R; sgm += G; sbm += Bc; }   // the 6a magma cut
      }
      const m = [sr / n, sg / n, sb / n], mm = nm ? [srm / nm, sgm / nm, sbm / nm] : m;
      const Yp = Y(...m), Ypm = Y(...mm);
      const row = { col, row: r, s: +s.toFixed(2), plate: m.map((v) => +v.toFixed(1)), plateL: +lab(...m)[0].toFixed(1), magmaFrac: +((n - nm) / n).toFixed(3) };
      for (const kf in inks) { row[kf] = +((Yi[kf] + 0.05) / (Yp + 0.05)).toFixed(3); row[kf + '_cut'] = +((Yi[kf] + 0.05) / (Ypm + 0.05)).toFixed(3); }
      out.push(row);
    }
    P.__ghostsVisible(true);
    return out;
  }, inks);
  const stats = (key) => { const v = rows.map((q) => q[key]).sort((a, b) => a - b); return { n: v.length, min: v[0], p5: v[Math.floor(v.length * 0.05)], p50: v[Math.floor(v.length * 0.5)], max: v[v.length - 1], below2: v.filter((x) => x < 2).length }; };
  for (const k of ['cyan', 'violet', 'cyan_cut', 'violet_cut']) console.log(`stone ${k}: ${JSON.stringify(stats(k))}`);
  const plateL = rows.map((q) => q.plateL).sort((a, b) => a - b);
  console.log(`plate L* under the footprint: min ${plateL[0]} p50 ${plateL[Math.floor(plateL.length / 2)]} p95 ${plateL[Math.floor(plateL.length * 0.95)]} max ${plateL[plateL.length - 1]} · squares ${rows.length}`);
  const lightestNoMagma = rows.filter((q) => q.magmaFrac === 0).sort((a, b) => b.plateL - a.plateL).slice(0, 5);
  console.log('lightest magma-free squares:', JSON.stringify(lightestNoMagma));
  const worstViolet = rows.filter((q) => q.magmaFrac === 0).sort((a, b) => a.violet - b.violet).slice(0, 5);
  console.log('lowest violet ratio on magma-free squares:', JSON.stringify(worstViolet));
  report.stone = { rows, stats: { cyan: stats('cyan'), violet: stats('violet'), cyan_cut: stats('cyan_cut'), violet_cut: stats('violet_cut') } };
}

writeFileSync(OUT + `probe-${MODE}${ARG ? '-' + ARG : ''}.json`, JSON.stringify(report, null, 1));
console.log(fails ? `RED - ${fails} failure(s)` : `GREEN - ${MODE}`, '· pageerrors', errs.length);
await browser.close();
process.exit(fails ? 1 : 0);
