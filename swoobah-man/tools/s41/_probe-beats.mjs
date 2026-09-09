/* S42 · THE BEAT PROBE — proves `turn`, `power` and `blink` behave after the S42 fixes.
 *
 *   node tools/s41/_probe-beats.mjs            # -> output/live-s41/beats-s44.json + stdout
 *
 * It records the sheet + cell the PAINT ITSELF chose (`__s41Drawn(0)`) at pinned clocks and pinned
 * walker state. Nothing here re-derives a frame; every number is what was blitted.
 *
 * THE FOUR THINGS IT PROVES
 *   1. POWER LOOPS AT THE SHEET'S OWN FPS. The manifest says power = 12 cells, 30 fps, loop, 0.4 s.
 *      A strike lasts GHOST_STRIKE_CLIP_MS = 500 ms, so within ONE strike the cells must run
 *      0 -> 11 and then WRAP to 0,1,2. Before the fix it was a one-shot stretched over 500 ms
 *      (24 fps, no wrap).
 *   2. TURN IS PURE. The same walker state at the same clock must give the same cell no matter
 *      what was painted before it — so the sweep is run FORWARD and then BACKWARD and the two
 *      must agree cell for cell. Before the fix the turn came from a paint-side memo and a pinned
 *      clock read `turn` forever.
 *   3. TURN TAKES ITS LENGTH FROM THE SHEET. 3 cells at 25 fps = 120 ms of travel; past that the
 *      clip must be `move` again.
 *   4. BLINK RUNS ITS THREE CELLS. u = 0..119 ms -> cells 0/1/2 at 40 ms each, and -1 outside.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.PORT_XL || 5188);
const OUT = 'output/live-s41/';
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 60000 });
await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 60000 });
const cast = await page.evaluate('window.SwoobahXLPlay.__castS41()');
console.log('s41', JSON.stringify(cast.progress), 'built', JSON.stringify(cast.built),
            'drawnArmed', cast.drawnArmed);
await page.evaluate('window.pinDrift(0)');
await page.evaluate('window.SwoobahXLPlay.__s41Drawn(0); window.SwoobahXLPlay.__s41Drawn(1);');
await page.evaluate('window.SwoobahXLPlay.startRound()');
await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
/* stop the page's own rAF loop so nothing steps the walker between our pinned paints */
await page.evaluate('window.__rafReal = window.requestAnimationFrame; window.requestAnimationFrame = function(){return 0;};');
await sleep(250);

/** paint ONE frame at a pinned clock with the ghost's state forced, and read what was blitted */
const GI = Number(process.env.GHOST || 0);      // which ghost the sweep drives
const shot = async (st, gi) => page.evaluate((s, i) => {
  const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play();
  const g = p.ghosts[i];
  if (s.dir !== undefined) g.dir = s.dir;
  if (s.pdir !== undefined) g.pdir = s.pdir;
  if (s.prog !== undefined) g.prog = s.prog;
  if (s.step !== undefined) g.step = s.step;
  if (s.strikeAtMs !== undefined) g.strikeAtMs = s.strikeAtMs;
  if (s.spookAtMs !== undefined) g.spookAtMs = s.spookAtMs;
  if (s.tauntAtMs !== undefined) g.tauntAtMs = s.tauntAtMs;
  if (s.tik !== undefined) p.tik = s.tik;
  P.__pinClock(s.clockMs);
  const cv = document.getElementById('screen'), c = cv.getContext('2d');
  B.draw(c, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
  P.draw(c);
  const d = P.__s41Drawn(i);
  return d && { figure: d.figure, clockMs: Math.round(d.clockMs), clip: d.clip, skin: d.skin,
                frame: d.frame, frames: d.frames, fps: d.fps, loop: d.loop, clipMs: d.clipMs,
                cell: d.cell, root: d.root,
                turnMs: d.turnMs === -1 ? -1 : Math.round(d.turnMs * 10) / 10,
                blinkFrame: d.blinkFrame };
}, st, gi === undefined ? GI : gi);

const out = { pageerrors: errs };
const T0 = 20000;
/* a clean starting state: parked, no clip timestamps live, no tik */
const CLEAR = { dir: null, pdir: null, prog: 0, step: 0, tik: null,
                strikeAtMs: -1e9, spookAtMs: -1e9, tauntAtMs: -1e9 };
await shot(Object.assign({ clockMs: T0 }, CLEAR));

/* ── 1 · POWER: one strike, 500 ms, sampled every 10 ms ─────────────────────────────────── */
const power = [];
for (let dt = 0; dt <= 500; dt += 10) {
  const r = await shot({ clockMs: T0 + dt, strikeAtMs: T0 });
  power.push({ dt, clip: r.clip, frame: r.frame });
}
out.power = power;
const pcells = power.filter((r) => r.clip === 'power').map((r) => r.frame);
const seen = [...new Set(pcells)].sort((a, b) => a - b);
// a wrap = a step where the cell goes DOWN
let wraps = 0;
for (let i = 1; i < pcells.length; i++) if (pcells[i] < pcells[i - 1]) wraps++;
out.powerCheck = {
  clipAlwaysPower: power.every((r) => r.clip === 'power'),
  cellsSeen: seen, distinct: seen.length, reached11: seen.includes(11), wraps,
  firstCells: pcells.slice(0, 14), lastCells: pcells.slice(-8),
  fps: power.length ? (await shot({ clockMs: T0, strikeAtMs: T0 })).fps : null,
};
console.log('POWER  clip always power:', out.powerCheck.clipAlwaysPower,
            '· distinct cells', out.powerCheck.distinct, '· reached 11:', out.powerCheck.reached11,
            '· wraps', wraps);
console.log('       first 14 cells', out.powerCheck.firstCells.join(','));
console.log('       last  8  cells', out.powerCheck.lastCells.join(','));
await shot(Object.assign({ clockMs: T0 }, CLEAR));

/* ── 2 · TURN: a pdir sweep, forward then backward, at a FIXED clock ────────────────────── */
const progs = [];
for (let i = 0; i <= 20; i++) progs.push(i / 40);          // 0 .. 0.5 of a square
const turnState = (prog) => ({ clockMs: T0, dir: [1, 0], pdir: [0, 1], prog: prog, step: 4,
                               tik: null, strikeAtMs: -1e9, spookAtMs: -1e9, tauntAtMs: -1e9 });
const fwd = [];
for (const pr of progs) { const r = await shot(turnState(pr)); fwd.push({ prog: pr, clip: r.clip, frame: r.frame, turnMs: r.turnMs }); }
const bwd = [];
for (let i = progs.length - 1; i >= 0; i--) { const r = await shot(turnState(progs[i])); bwd.unshift({ prog: progs[i], clip: r.clip, frame: r.frame, turnMs: r.turnMs }); }
out.turnForward = fwd; out.turnBackward = bwd;
out.turnCheck = {
  pureUnderReversedPaintOrder: JSON.stringify(fwd) === JSON.stringify(bwd),
  cells: fwd.filter((r) => r.clip === 'turn').map((r) => r.frame),
  turnFrames: fwd.filter((r) => r.clip === 'turn').length,
  endsAsMove: fwd[fwd.length - 1].clip,
  lastTurnMs: fwd.filter((r) => r.clip === 'turn').slice(-1)[0],
  firstMove: fwd.find((r) => r.clip === 'move'),
};
console.log('TURN   pure under reversed paint order:', out.turnCheck.pureUnderReversedPaintOrder);
console.log('       cells over the sweep', out.turnCheck.cells.join(','),
            '· then', out.turnCheck.endsAsMove,
            '· last turn at', JSON.stringify(out.turnCheck.lastTurnMs),
            '· first move at', JSON.stringify(out.turnCheck.firstMove));
/* and with NO pdir there must be no turn at all, at the same clock */
const noTurn = await shot({ clockMs: T0, dir: [1, 0], pdir: null, prog: 0.05, step: 4 });
out.turnCheck.noPdirClip = noTurn.clip;
console.log('       with no pdir the same clock draws:', noTurn.clip);
await shot(Object.assign({ clockMs: T0 }, CLEAR));

/* ── 3 · BLINK: the period and offset are the FIGURE'S, read from the engine's own table, not
 *      assumed — cyan 3200/0, violet 4000/400. u is ms into the closure. ──────────────────── */
const bt = (await page.evaluate('window.SwoobahXLPlay.__castS41().blink'))
  .find((r) => r.index === GI) || { s41Ms: 3200, offsetMs: 0 };
console.log('BLINK  ghost ' + GI + ' period ' + bt.s41Ms + ' ms offset ' + bt.offsetMs +
            ' (s38 table says ' + bt.s38Ms + ', agree ' + bt.agree + ')');
const blink = [];
for (const u of [0, 20, 39, 40, 60, 79, 80, 100, 119, 120, 200]) {
  const r = await shot({ clockMs: bt.s41Ms * 8 + bt.offsetMs + u, dir: null, pdir: null, prog: 0, step: 0 });
  blink.push({ u, clip: r.clip, blinkFrame: r.blinkFrame });
}
out.blink = blink;
out.blinkCheck = {
  cells: blink.map((b) => b.blinkFrame),
  expected: [0, 0, 0, 1, 1, 1, 2, 2, 2, -1, -1],
};
out.blinkCheck.ok = JSON.stringify(out.blinkCheck.cells) === JSON.stringify(out.blinkCheck.expected);
console.log('BLINK  u ->', blink.map((b) => b.u + ':' + b.blinkFrame).join(' '), '· as expected:', out.blinkCheck.ok);

/* ── 4 · IDLE at a pinned clock, twice, in different order ──────────────────────────────── */
const idleA = await shot(Object.assign({ clockMs: T0 + 777 }, CLEAR));
await shot(Object.assign({ clockMs: T0 + 12345 }, CLEAR));
const idleB = await shot(Object.assign({ clockMs: T0 + 777 }, CLEAR));
out.idleCheck = { a: idleA, b: idleB, pure: JSON.stringify(idleA) === JSON.stringify(idleB) };
console.log('IDLE   same clock after a different paint history:', out.idleCheck.pure,
            '(clip ' + idleA.clip + ' cell ' + idleA.frame + ' of ' + idleA.frames +
            ' @' + idleA.fps + 'fps, sheet ' + idleA.cell.join('x') + ')');

/* ── 5 - BOTH FIGURES ON ONE PAINT: index 0 is cyan 60x56, index 1 is violet 60x62 ───────── */
const both = await page.evaluate(`(function(){
  var B=window.SwoobahBoardXL,P=window.SwoobahXLPlay,p=P.__play();
  P.__pinClock(24000);
  var cv=document.getElementById('screen'), c=cv.getContext('2d');
  B.draw(c,cv.width,cv.height,{grid:false,gridLava:true,marks:true,t:0,eaten:P.eatenMask()});
  P.draw(c);
  var out=[];
  for (var i=0;i<4;i++){ var d=P.__s41Drawn(i);
    out.push(d ? {i:i, figure:d.figure, cell:d.cell, root:d.root, clip:d.clip, skin:d.skin,
                  frame:d.frame, frames:d.frames, fps:d.fps} : {i:i, drawn:null}); }
  return {rows: out, cast: P.__castS41().ghosts, blink: P.__castS41().blink};
})()`);
out.bothFigures = both;
console.log('BOTH   ' + both.rows.map((r) => r.drawn === null ? ('g' + r.i + ' S38')
  : ('g' + r.i + ' ' + r.figure + ' cell ' + r.cell.join('x') + ' root ' + r.root.join(',') +
     ' ' + r.clip + '/' + r.skin + ' cell ' + r.frame + '/' + r.frames + ' @' + r.fps + 'fps')).join('  |  '));
console.log('BLINK TABLE ' + JSON.stringify(both.blink));

writeFileSync(OUT + 'beats-s44' + (GI ? '-g' + GI : '') + '.json', JSON.stringify(out, null, 1));
console.log('pageerrors:', errs.length, '· wrote ' + OUT + 'beats-s44' + (GI ? '-g' + GI : '') + '.json');
await browser.close();
