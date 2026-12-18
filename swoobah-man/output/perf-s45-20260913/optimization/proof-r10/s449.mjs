/* S44 · THE ENGINE EVIDENCE PROBE — item 4 of the "sheets in" run.
 *
 *   node serve.mjs 5188
 *   node tools/s41/_probe-s44.mjs            -> output/live-s41/s44-probe/s44-probe.json + stdout
 *
 * At a PINNED clock, on the real board, both s41 figures (cyan = ghost 0, violet = ghost 1):
 *   A  the display cache: warmed, then the census (keys, sizes, MB per figure); every shot below
 *      is drawn FROM it (drawn.disp non-null, rim present on idle/move)
 *   B  idle: 30 cells @ 30 fps picked by clock x 0.9 Hz + i x 1.7 rad over the 1.0 s loop —
 *      cell = floor(u x 30) mod 30, sampled every 10 ms over one engine period; all 30 reached
 *   C  move: 24 cells by the odometer, floor((step+prog)/2 x 24) mod 24, sampled every 0.05 tile
 *   D  power: 12 @ 30 looping over 0.4 s, floor(dt/400 x 12) mod 12, sampled every 10 ms, 2 wraps
 *   E  move_in from the WALKER: play.ghosts = null -> one update() -> ghostsInit + the first pick
 *      stamps moveInAtMs; the paint shows move_in cells 0/1/2 at +0/+33/+67 ms and move at +100
 *   F  move_out from the WALKER: a chaser arriving on the thief stamps moveOutAtMs (the record
 *      carries moveOutMs 0..100) while the paint shows `power` (strike outranks — the S40 table);
 *      and the paint's own derivation: dir null + moveOutAtMs -> move_out cells 0/1/2, then idle
 *   G  blink: the overlay's cells 0/1/2 at +0/+40/+80 ms of the figure's own blink
 *   H  purity: a list of states painted FORWARD, then REVERSED, then FORWARD again — the whole-
 *      canvas FNV-1a hash of every state identical in all three orders
 * Headed Chrome (device truth), the page's rAF stubbed, the game never stepped except in E/F.
 * Never asserts money. Exit 1 on any failure. */
import { writeFileSync, mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.PORT_XL || 5188);
const OUT = 'output/perf-s45-20260913/optimization/proof-r10/s44/';
const T0 = 24000;
mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: false,
  args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text'],
  defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 },
});
const page = (await browser.pages())[0];
const errs = [];
page.on('pageerror', (e) => { errs.push(e.message); console.log('PAGEERROR', e.message); });
await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41&drawn=on`, { waitUntil: 'load' });
await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 30000 });
await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 60000 });
await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 60000 });
await page.evaluate('window.pinDrift(0)');
await page.evaluate(`(function(){ var P = window.SwoobahXLPlay; P.startRound(); P.__pinClock(${T0}); })()`);
await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
await page.evaluate('(function(){ window.requestAnimationFrame = function () { return 0; }; })()');
await page.evaluate('window.SwoobahXLPlay.__s41DispWarm()');
await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return c.building===0&&c.queued===0;})()', { polling: 250, timeout: 120000 });
/* S45 ROUND 10, declared: the wait for "every warm-clip record also carries a rim" is REMOVED.
 * Round 10 retired the display-size rim (a rim held on a record cannot obey the direct-vs-cached
 * agreement law - see js/xlplay.js s41Blit), so no record carries one and the old wait could only
 * time out. Every assertion below is unchanged. */

const results = { checks: [], errs };
let fails = 0;
const check = (name, ok, detail) => {
  results.checks.push({ name, ok: !!ok, detail });
  if (!ok) fails++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : ''}`);
};

/* A · the census */
const cast = await page.evaluate('window.SwoobahXLPlay.__castS41()');
const census = cast.dispCache;
results.census = census;
for (const [fig, f] of Object.entries(census.figures)) {
  console.log(`cache ${fig}: scale ${f.scale} sheets ${f.sheets} cached ${f.cached} records ${f.records} keys ${JSON.stringify(Object.keys(f.sizes))} ${f.mb} MB (2x source decoded ${f.srcMb} MB)`);
}
console.log(`cache total ${census.totalMb} MB · built ${census.built} · building ${census.building} · queued ${census.queued} · off ${census.off} · maxRatio ${census.maxRatio}`);
check('A cache: both figures cached, nothing in flight', census.figures.cyan && census.figures.violet && census.figures.cyan.records > 0 && census.figures.violet.records > 0 && census.building === 0,
      { cyanMb: census.figures.cyan && census.figures.cyan.mb, violetMb: census.figures.violet && census.figures.violet.mb });

/* one paint of ghost G in a given walker state at a given clock; returns the paint's own record */
const paint = (G, state, clockMs, hash, key) => page.evaluate((G, state, clockMs, hash, key) => {
  const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play(); if (!p.ghosts) P.update(16);
  /* EVERY ghost to one canonical parked state first (the other ghosts are in the picture too, and
   * a state one of them was left in by an earlier paint would make the canvas order-dependent for
   * reasons that have nothing to do with the engine - measured: ghost 1 walking vs parked moved
   * 1340 px at its own square), then `state` on ghost G. */
  window.__home = window.__home || p.ghosts.map((q) => [q.col, q.row]);
  p.ghosts.forEach((q, i) => Object.assign(q, { col: window.__home[i][0], row: window.__home[i][1], dir: null, pdir: null, prog: 0, step: 0,
    strikeAtMs: -1e9, spookAtMs: -1e9, tauntAtMs: -1e9, moveInAtMs: -1e9, moveOutAtMs: -1e9 }));
  const g = p.ghosts[G];
  Object.assign(g, state);
  p.tik = state.tik === undefined ? null : state.tik;
  P.__pinClock(clockMs);
  const cv = document.getElementById('screen'), c = cv.getContext('2d');
  B.draw(c, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
  P.draw(c);
  const d = P.__s41Drawn(G);
  let h = null, diff = null;
  if (hash) {
    const a = c.getImageData(0, 0, cv.width, cv.height).data; h = 0x811c9dc5;
    for (let i = 0; i < a.length; i++) { h ^= a[i]; h = Math.imul(h, 0x01000193) >>> 0; }
    /* the pixel store: the first paint of `key` is kept; later paints report where they differ */
    if (key) {
      window.__px = window.__px || {};
      const prev = window.__px[key];
      if (!prev) { window.__px[key] = new Uint8ClampedArray(a); }
      else {
        let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, maxd = 0; const W = cv.width;
        for (let i = 0; i < a.length; i += 4) {
          const dd = Math.max(Math.abs(a[i] - prev[i]), Math.abs(a[i + 1] - prev[i + 1]), Math.abs(a[i + 2] - prev[i + 2]));
          if (dd) { n++; if (dd > maxd) maxd = dd; const px = (i >> 2) % W, py = ((i >> 2) / W) | 0; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; }
        }
        diff = { px: n, maxDelta: maxd, bbox: n ? [x0, y0, x1 - x0 + 1, y1 - y0 + 1] : null };
      }
    }
  }
  return { diff, clip: d.clip, skin: d.skin, frame: d.frame, frames: d.frames, fps: d.fps, loop: d.loop, clipMs: d.clipMs,
           disp: d.disp, blink: d.blink, blinkFrame: d.blinkFrame, moveInMs: d.moveInMs, moveOutMs: d.moveOutMs, turnMs: d.turnMs,
           scale: d.scale, cellBoard: d.cellBoard, rect: d.rect, sq: d.sq, hash: h, col: g.col, row: g.row };
}, G, state, clockMs, !!hash, key || null);

/* S45 round 10, declared: `p.ghosts` is not populated until the first update. The removed rim wait
 * above used to sit between startRound() and this read and gave the page that tick for free; the
 * paint helper already does exactly this (`if (!p.ghosts) P.update(16)`), so it is done here too.
 * No assertion changes - this only stops the harness reading null. */
const squares = await page.evaluate('(function(){var P=window.SwoobahXLPlay,p=P.__play(); if(!p.ghosts) P.update(16); return p.ghosts.map(function(g){return [g.col,g.row];});})()');
const PHASE = { 0: 0, 1: 1.7 };   // i * GHOST_BREATH_PHASE_RAD (1.7)

for (const G of [0, 1]) {
  const fig = cast.ghosts[String(G)];
  const home = { col: squares[G][0], row: squares[G][1] };
  const F = {};
  /* B · idle */
  {
    const rows = []; let mism = 0; const cells = new Set();
    for (let dt = 0; dt <= 1120; dt += 10) {
      const r = await paint(G, { ...home, dir: null }, T0 + dt);
      const u = (T0 + dt) / 1000 * 0.9 + PHASE[G] / (2 * Math.PI);
      const exp = ((Math.floor(u * r.frames) % r.frames) + r.frames) % r.frames;
      if (r.clip !== 'idle' || r.frame !== exp) mism++;
      cells.add(r.frame); rows.push({ dt, clip: r.clip, frame: r.frame, exp, disp: r.disp && r.disp.key, rim: r.disp && r.disp.rim });
    }
    const r0 = rows[0];
    F.idle = { frames: (await paint(G, { ...home, dir: null }, T0)).frames, fps: (await paint(G, { ...home, dir: null }, T0)).fps, distinct: cells.size, mismatches: mism, sample: rows.slice(0, 12) };
    check(`B ${fig} idle 30 @ 30 fps by clock x 0.9 Hz + phase: all 30 cells within one period, 0 mismatches`, F.idle.frames === 30 && F.idle.fps === 30 && cells.size === 30 && mism === 0,
          { frames: F.idle.frames, fps: F.idle.fps, distinct: cells.size, mismatches: mism, disp: r0.disp, rim: r0.rim });
    check(`B ${fig} idle drawn from the display cache with its rim`, rows.every((q) => q.disp && q.rim));
  }
  /* C · move by the odometer */
  {
    let mism = 0; const cells = new Set(); let fr = 0, fps = 0; const rows = [];
    for (let t = 0; t <= 4; t = +(t + 0.05).toFixed(2)) {
      const step = Math.floor(t), prog = +(t - step).toFixed(2);
      const r = await paint(G, { ...home, dir: [1, 0], step, prog }, T0 + 5000 + Math.round(t * 1000));
      fr = r.frames; fps = r.fps;
      const exp = ((Math.floor(t / 2 * r.frames) % r.frames) + r.frames) % r.frames;
      if (r.clip !== 'move' || r.frame !== exp) mism++;
      cells.add(r.frame); rows.push({ t, clip: r.clip, frame: r.frame, exp, disp: r.disp && r.disp.key });
    }
    F.move = { frames: fr, fps, distinct: cells.size, mismatches: mism, sample: rows.slice(0, 10) };
    check(`C ${fig} move 24 cells by the odometer (2 tiles a loop), 0 mismatches, all cells over 4 tiles`, fr === 24 && fps === 30 && mism === 0 && cells.size === 24, { frames: fr, fps, distinct: cells.size, mismatches: mism });
    check(`C ${fig} move drawn from the display cache`, rows.every((q) => q.disp));
  }
  /* D · power loops */
  {
    let mism = 0, wraps = 0, prev = -1; const cells = new Set(); let fr = 0, fps = 0, ms = 0;
    for (let dt = 0; dt < 1000; dt += 10) {
      const r = await paint(G, { ...home, dir: null, spookAtMs: T0 + 8000 }, T0 + 8000 + dt);
      fr = r.frames; fps = r.fps; ms = r.clipMs;
      const exp = ((Math.floor(dt / 400 * r.frames) % r.frames) + r.frames) % r.frames;
      if (r.clip !== 'power' || r.frame !== exp) mism++;
      if (prev >= 0 && r.frame < prev) wraps++;
      prev = r.frame; cells.add(r.frame);
    }
    F.power = { frames: fr, fps, clipMs: ms, distinct: cells.size, wraps, mismatches: mism };
    check(`D ${fig} power 12 @ 30 looping over 400 ms: 12 distinct, 2 wraps in a 1 s spook, 0 mismatches`, fr === 12 && fps === 30 && ms === 400 && cells.size === 12 && wraps === 2 && mism === 0, F.power);
  }
  /* E · move_in from the walker's own first step */
  {
    const st = await page.evaluate((G) => {
      const P = window.SwoobahXLPlay, p = P.__play();
      p.tik = null; p.ghosts = null; window.__home = null;
      P.__pinClock(30000);
      P.update(1000 / 30);
      const g = p.ghosts[G];
      return { clock: p.clockMs, dir: g.dir, prog: g.prog, step: g.step, pdir: g.pdir, moveInAtMs: g.moveInAtMs, moveOutAtMs: g.moveOutAtMs, col: g.col, row: g.row };
    }, G);
    const rows = [];
    for (const u of [0, 40, 70, 99, 100, 133]) {
      const r = await page.evaluate((G, u) => {
        const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play(), g = p.ghosts[G];
        P.__pinClock(g.moveInAtMs + u);
        const cv = document.getElementById('screen'), c = cv.getContext('2d');
        B.draw(c, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
        P.draw(c);
        const d = P.__s41Drawn(G);
        return { u, clip: d.clip, frame: d.frame, frames: d.frames, fps: d.fps, moveInMs: d.moveInMs, skin: d.skin, disp: d.disp && d.disp.key };
      }, G, u);
      rows.push(r);
    }
    F.moveIn = { walker: st, rows };
    const okIn = st.dir && st.moveInAtMs === st.clock && st.pdir === null &&
      rows[0].clip === 'move_in' && rows[0].frame === 0 && rows[1].clip === 'move_in' && rows[1].frame === 1 &&   // +0 / +40 / +70 / +99: cells 0 / 1 / 2 / 2
      rows[2].clip === 'move_in' && rows[2].frame === 2 && rows[3].clip === 'move_in' && rows[3].frame === 2 &&
      rows[4].clip === 'move' && rows[5].clip === 'move' && rows[0].frames === 3 && rows[0].fps === 30;
    check(`E ${fig} move_in fires at the first step after ghostsInit: stamp == the step's clock, cells 0/1/2 over 100 ms, then move`, okIn,
          { stamp: st.moveInAtMs, clock: st.clock, dir: st.dir, rows: rows.map((q) => `${q.u}:${q.clip}#${q.frame}`) });
  }
  /* F · move_out: the strike stamp (hidden by power) and the paint's own derivation */
  {
    const st = await page.evaluate((G) => {
      const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play();
      const g = p.ghosts[G];
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      let placed = null;
      for (const d of dirs) {
        const c = p.col - d[0], r = p.row - d[1];
        if (B.isWalkable(c, r)) { placed = { c, r, d }; break; }
      }
      if (!placed) return { error: 'no walkable neighbour of the thief' };
      Object.assign(g, { col: placed.c, row: placed.r, dir: placed.d, pdir: null, prog: 0.5, step: 3, strikeAtMs: -1e9, spookAtMs: -1e9, tauntAtMs: -1e9, moveInAtMs: -1e9, moveOutAtMs: -1e9 });
      p.tik = { ghost: G, atMs: 40000, strikeAtMs: null };
      P.__pinClock(40000);
      P.update(1000 / 30);           // 28 cells/s x 33 ms = 0.93 tile: it arrives and strikes
      return { clock: p.clockMs, dir: g.dir, moveOutAtMs: g.moveOutAtMs, strikeAtMs: g.strikeAtMs, tik: p.tik && { ghost: p.tik.ghost, strikeAtMs: p.tik.strikeAtMs }, onThief: g.col === p.col && g.row === p.row };
    }, G);
    const rows = [];
    for (const u of [0, 40, 70]) {
      const r = await page.evaluate((G, u) => {
        const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play(), g = p.ghosts[G];
        P.__pinClock(g.moveOutAtMs + u);
        const cv = document.getElementById('screen'), c = cv.getContext('2d');
        B.draw(c, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
        P.draw(c);
        const d = P.__s41Drawn(G);
        return { u, clip: d.clip, frame: d.frame, moveOutMs: d.moveOutMs };
      }, G, u);
      rows.push(r);
    }
    const okStamp = !st.error && st.onThief && st.dir === null && st.moveOutAtMs === st.clock && st.strikeAtMs === st.clock &&
      rows.every((q) => q.clip === 'power' && Math.abs(q.moveOutMs - q.u) < 0.01);   // stamp read back at +0/+40/+70
    check(`F ${fig} move_out STAMPED by the walker on the strike arrival (moveOutMs 0/40/70 in the record) while the paint shows power (strike outranks)`, okStamp,
          { walker: st, rows: rows.map((q) => `${q.u}:${q.clip}#${q.frame} out=${q.moveOutMs && q.moveOutMs.toFixed(1)}`) });
    const rows2 = [];
    for (const u of [0, 40, 70, 99, 100, 133]) {
      const r = await paint(G, { ...home, dir: null, moveOutAtMs: T0 + 12000, tik: null }, T0 + 12000 + u);
      rows2.push({ u, clip: r.clip, frame: r.frame, frames: r.frames, fps: r.fps, moveOutMs: r.moveOutMs, disp: r.disp && r.disp.key });
    }
    const okOut = rows2[0].clip === 'move_out' && rows2[0].frame === 0 && rows2[1].frame === 1 && rows2[2].frame === 2 && rows2[3].clip === 'move_out' && rows2[3].frame === 2 &&
      rows2[4].clip === 'idle' && rows2[5].clip === 'idle' && rows2[0].frames === 3 && rows2[0].fps === 30;
    check(`F ${fig} move_out from the walker record (dir null + moveOutAtMs): cells 0/1/2 over 100 ms, then idle`, okOut, rows2.map((q) => `${q.u}:${q.clip}#${q.frame}`));
    F.moveOut = { walker: st, strikeRows: rows, rows: rows2 };
  }
  /* G · blink cells */
  {
    let first = -1;
    for (let dt = 0; dt <= 5000 && first < 0; dt += 20) {
      const r = await paint(G, { ...home, dir: null }, 50000 + dt);
      if (r.blink && r.blinkFrame === 0) first = 50000 + dt;
    }
    const rows = [];
    if (first >= 0) {
      /* back up to the exact start: the cell is 0 for 40 ms; find the earliest clock in the 20 ms before */
      let t0 = first;
      for (let back = 19; back >= 1; back--) { const r = await paint(G, { ...home, dir: null }, first - back); if (r.blink && r.blinkFrame === 0) { t0 = first - back; break; } }
      for (const u of [0, 20, 40, 60, 80, 100, 120]) { const r = await paint(G, { ...home, dir: null }, t0 + u); rows.push({ u, blink: r.blink, cell: r.blinkFrame }); }
    }
    const okB = rows.length === 7 && rows[0].cell === 0 && rows[1].cell === 0 && rows[2].cell === 1 && rows[3].cell === 1 && rows[4].cell === 2 && rows[5].cell === 2 && rows[6].blink === false;
    check(`G ${fig} blink overlay cells 0/1/2 at 40 ms each (3 @ 25 fps), off at 120`, okB, rows.map((q) => `${q.u}:${q.blink ? q.cell : '-'}`));
    F.blink = rows;
  }
  results[fig] = F;
}

/* H · purity: forward, reversed, forward — whole-canvas hashes identical per state */
{
  const states = [];
  for (const G of [0, 1]) {
    const home = { col: squares[G][0], row: squares[G][1] };
    for (const dt of [0, 250, 700]) states.push({ G, s: { ...home, dir: null }, t: T0 + dt, label: `${G} idle+${dt}` });
    for (const t of [0.3, 1.1, 1.9]) states.push({ G, s: { ...home, dir: [0, 1], step: Math.floor(t), prog: +(t % 1).toFixed(2) }, t: T0 + 5000, label: `${G} move ${t}` });
    for (const dt of [50, 410]) states.push({ G, s: { ...home, dir: null, spookAtMs: T0 + 8000 }, t: T0 + 8000 + dt, label: `${G} power+${dt}` });
    for (const u of [10, 50]) states.push({ G, s: { ...home, dir: [-1, 0], prog: 0.1, moveInAtMs: T0 + 9000 }, t: T0 + 9000 + u, label: `${G} move_in+${u} (left)` });
    for (const u of [10, 50]) states.push({ G, s: { ...home, dir: null, moveOutAtMs: T0 + 9500 }, t: T0 + 9500 + u, label: `${G} move_out+${u}` });
  }
  const fwd = [...states.keys()], rev = [...fwd].reverse();
  /* WARM-UP: every state once, unmeasured. A fresh page's first paints of a state differ from all
   * later ones (VERDICT-2 §6 #5, Chrome's raster warm-up, not the engine); the purity claim is about
   * paint ORDER, so the three measured passes start from a warmed page. The warm-up's own diff
   * against the first measured pass is reported too, so a real engine-side first-paint difference
   * (a lazy cache build, say) is still visible: its bbox would sit on the ghost. */
  const warm = []; for (const i of fwd) { const st = states[i]; warm.push((await paint(st.G, st.s, st.t, true, 'H' + i)).hash); }
  const run = async (order) => { const out = new Array(states.length); for (const i of order) { const st = states[i]; const r = await paint(st.G, st.s, st.t, true, 'H' + i); out[i] = { hash: r.hash, diff: r.diff }; } return out; };
  const h1 = await run(fwd), h2 = await run(rev), h3 = await run(fwd);
  const diff = states.map((st, i) => ({ label: st.label, fwd: h1[i].hash, rev: h2[i].hash, fwd2: h3[i].hash, warm: warm[i],
                                        vsWarm: h1[i].diff, revVsWarm: h2[i].diff })).filter((q) => q.fwd !== q.rev || q.fwd !== q.fwd2);
  const warmDiff = states.map((st, i) => ({ label: st.label, diff: h1[i].diff })).filter((q) => q.diff && q.diff.px);
  check(`H purity: ${states.length} states painted forward / reversed / forward after a warm-up pass — identical whole-canvas hashes`, diff.length === 0, diff.length ? diff : `${states.length}/${states.length} identical`);
  console.log(`H warm-up vs first measured pass: ${warmDiff.length} of ${states.length} states differ` + (warmDiff.length ? ' ' + JSON.stringify(warmDiff.slice(0, 4)) : ''));
  results.purity = { states: states.map((s) => s.label), warm, fwd: h1, rev: h2, fwd2: h3, warmDiff };
  /* S45 · LEVER (b): the one-shots (move_in / move_out / power / blink...) are no longer pre-warmed —
   * `__s41DispWarm()` builds the LOOPS only and a one-shot's first use builds its record right then,
   * synchronously when the source can be drawn and proved (no fallback frame; the async path is the
   * fallback and counts in oneShotAsync). So "no build happened" is the OLD design's claim. The
   * restated claim is the lever's own: every build that happened during the probe is a one-shot
   * record (built delta == the one-shot records that appeared, summed over the figures), none of
   * them took the async fallback, nothing is still in flight, and the loops' size keys are the
   * ones the warm-up chose. With the lever off the one-shots are pre-warmed, the delta is 0 on both
   * sides and the same assertion holds. */
  const census2 = await page.evaluate('window.SwoobahXLPlay.__castS41().dispCache');
  const oneShots = (c) => Object.values(c.figures).reduce((n, f) => n + (f.oneShotRecords || 0), 0);
  const keysOf = (c, fig) => Object.keys(c.figures[fig].sizes).sort().join(',');
  const lazyBuilt = oneShots(census2) - oneShots(census);
  const keysSame = ['cyan', 'violet'].every((fig) => keysOf(census, fig) === keysOf(census2, fig));
  check(`H cache builds during the probe are one-shots only (lever b): built ${census.built} -> ${census2.built} == ${lazyBuilt} one-shot records appeared, oneShotAsync ${census2.oneShotAsync}, building ${census2.building}, size keys per figure unchanged`,
        census2.built - census.built === lazyBuilt && census2.building === 0 && census2.oneShotAsync === 0 && keysSame,
        { lazyOneShots: census2.levers && census2.levers.lazyOneShots, oneShotSync: census2.oneShotSync,
          oneShotRecords: { before: oneShots(census), after: oneShots(census2) },
          keys: { cyan: keysOf(census2, 'cyan'), violet: keysOf(census2, 'violet') } });
  results.census2 = census2;
}

writeFileSync(OUT + 's44-probe.json', JSON.stringify(results, null, 1));
console.log(fails ? `RED - ${fails} failure(s)` : 'GREEN - S44 engine evidence complete', '· pageerrors', errs.length);
await browser.close();
process.exit(fails ? 1 : 0);
