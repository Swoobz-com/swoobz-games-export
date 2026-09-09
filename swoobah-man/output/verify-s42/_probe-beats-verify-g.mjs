/* VERIFIER'S OWN beat + purity probe (S42 round 2). Not the maker's tools/s41/_probe-beats.mjs.
 * Differences that matter: purity is judged on the WHOLE CANVAS (an FNV-1a hash of every pixel the
 * page painted), not only on the paint's own record; history-independence is tested by painting 30
 * unrelated states between two paints of the same state; every window is sampled at 10 ms.
 *   node output/verify-s42/_probe-beats-verify.mjs      (server on 5188)
 */
import { writeFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.PORT_XL || 5188);
const OUT = 'output/verify-s42/';
const G = Number(process.env.G || 1);            // ghost index under test (violet = 1)
const BLINK_P = Number(process.env.BLINK_P || 4000), BLINK_OFF = Number(process.env.BLINK_OFF || 400);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
  args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text'],
  defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
const page = (await browser.pages())[0];
const errs = [];
page.on('pageerror', (e) => { errs.push(e.message); console.log('PAGEERROR', e.message); });
page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) { errs.push(m.text()); console.log('CONSOLE', m.text()); } });
await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41&drawn=on`, { waitUntil: 'load' });
await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 30000 });
await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 60000 });
await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 60000 });
const cast = await page.evaluate('window.SwoobahXLPlay.__castS41()');
console.log('cast', JSON.stringify({ on: cast.on, ready: cast.ready, want: cast.progress.want, got: cast.progress.got, built: cast.built, drawnArmed: cast.drawnArmed }));
await page.evaluate('window.pinDrift(0)');
await page.evaluate('window.SwoobahXLPlay.startRound()');
await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
await page.evaluate('window.requestAnimationFrame = function(){ return 0; };');
await sleep(300);

/* paint ONE frame with ghost 0's walker state forced and the clock pinned; return the paint's record
 * AND a hash of the whole canvas */
const paint = async (s) => page.evaluate((s) => {
  const G = s.G;
  const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play(), g = p.ghosts[G];
  for (const k of ['dir', 'pdir', 'prog', 'step', 'strikeAtMs', 'spookAtMs', 'tauntAtMs']) if (s[k] !== undefined) g[k] = s[k];
  if (s.tik !== undefined) p.tik = s.tik;
  P.__pinClock(s.clockMs);
  const cv = document.getElementById('screen'), c = cv.getContext('2d');
  B.draw(c, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
  P.draw(c);
  const d = c.getImageData(0, 0, cv.width, cv.height).data;
  let h = 2166136261 >>> 0;
  for (let i = 0; i < d.length; i++) { h ^= d[i]; h = Math.imul(h, 16777619) >>> 0; }
  const r = P.__s41Drawn(G);
  return { hash: h.toString(16), clip: r && r.clip, skin: r && r.skin, frame: r && r.frame, fps: r && r.fps,
           loop: r && r.loop, clipMs: r && r.clipMs, turnMs: r && (r.turnMs === -1 ? -1 : Math.round(r.turnMs * 10) / 10),
           blinkFrame: r && r.blinkFrame, clockMs: r && r.clockMs, breath: P.__breath().ghosts[G], figure: r && r.figure, cell: r && r.cell, root: r && r.root, frames: r && r.frames };
}, Object.assign({ G }, s));
const CLEAR = { dir: null, pdir: null, prog: 0, step: 0, tik: null, strikeAtMs: -1e9, spookAtMs: -1e9, tauntAtMs: -1e9 };
const T0 = 24000;
const st = (o) => Object.assign({ clockMs: T0 }, CLEAR, o);
const out = { pageerrors: errs };
const key = (r) => [r.clip, r.skin, r.frame, r.turnMs, r.blinkFrame, r.hash].join('|');

/* 1 · TURN: forward vs reversed sweep at ONE clock (10 ms of walker travel per step: 1000/3.6 ms per square) */
const MSPC = 1000 / 3.6;
const progs = []; for (let ms = 0; ms <= 200; ms += 10) progs.push(ms / MSPC);
const turnState = (pr) => st({ dir: [1, 0], pdir: [0, 1], prog: pr, step: 4 });
const fwd = []; for (const pr of progs) fwd.push({ ms: Math.round(pr * MSPC), ...(await paint(turnState(pr))) });
const bwd = []; for (let i = progs.length - 1; i >= 0; i--) bwd.unshift({ ms: Math.round(progs[i] * MSPC), ...(await paint(turnState(progs[i]))) });
out.turnFwd = fwd; out.turnBwd = bwd;
const turnRows = fwd.filter((r) => r.clip === 'turn');
out.turnCheck = {
  identicalRecordsAndCanvas: fwd.every((r, i) => key(r) === key(bwd[i])),
  cellsByMs: fwd.map((r) => r.ms + ':' + (r.clip === 'turn' ? r.frame : r.clip)).join(' '),
  turnMsWindow: [turnRows[0] && turnRows[0].ms, turnRows.length && turnRows[turnRows.length - 1].ms],
  firstNonTurnMs: (fwd.find((r) => r.clip !== 'turn') || {}).ms,
  noPdir: (await paint(st({ dir: [1, 0], pdir: null, prog: 0.1, step: 4 }))).clip,
};
console.log('TURN fwd==bwd (records+canvas):', out.turnCheck.identicalRecordsAndCanvas, '· window ms', JSON.stringify(out.turnCheck.turnMsWindow), '· first non-turn at', out.turnCheck.firstNonTurnMs, 'ms · no pdir ->', out.turnCheck.noPdir);
console.log('     ', out.turnCheck.cellsByMs);

/* 2 · HISTORY INDEPENDENCE on five states: paint A, 30 unrelated paints, paint B - whole canvas must match */
const probes = {
  turn: turnState(36 / MSPC),
  idle: st({ clockMs: T0 + 777 }),
  power: st({ strikeAtMs: T0 - 150 }),
  blink: st({ clockMs: BLINK_P * 9 + BLINK_OFF + 60 }),
  moveSprint: st({ dir: [1, 0], prog: 0.3, step: 7, tik: { ghost: G, atMs: T0 - 333, strikeAtMs: null } }),
};
out.history = {};
for (const [name, S] of Object.entries(probes)) {
  const A = await paint(S);
  for (let i = 0; i < 30; i++) {
    const c = T0 + 3000 + i * 137;
    const rnd = st({ clockMs: c, dir: [[1, 0], [0, 1], [-1, 0], [0, -1], null][i % 5], pdir: i % 3 === 0 ? [0, 1] : null,
                     prog: (i * 0.173) % 1, step: i, strikeAtMs: i % 4 === 1 ? c - 100 : -1e9,
                     spookAtMs: i % 4 === 2 ? c - 300 : -1e9,
                     tik: i % 7 === 3 ? { ghost: G, atMs: T0 + 2900, strikeAtMs: null } : null });
    await paint(rnd);
  }
  const B = await paint(S);
  out.history[name] = { same: key(A) === key(B), A: key(A), B: key(B) };
  console.log('HISTORY', name.padEnd(10), 'same after 30 unrelated paints:', out.history[name].same, '·', A.clip, A.skin, 'cell', A.frame, 'hash', A.hash);
}

/* 3 · POWER: one 500 ms strike and one 1000 ms spook, 10 ms samples */
const strike = []; for (let dt = 0; dt <= 500; dt += 10) { const r = await paint(st({ clockMs: T0 + dt, strikeAtMs: T0 })); strike.push({ dt, clip: r.clip, frame: r.frame, fps: r.fps, loop: r.loop, clipMs: r.clipMs }); }
const spook = []; for (let dt = 0; dt <= 1000; dt += 10) { const r = await paint(st({ clockMs: T0 + dt, spookAtMs: T0 })); spook.push({ dt, clip: r.clip, frame: r.frame }); }
const analyse = (rows, span) => {
  const p = rows.filter((r) => r.clip === 'power');
  let wraps = 0, firstWrapDt; for (let i = 1; i < p.length; i++) if (p[i].frame < p[i - 1].frame) { wraps++; if (firstWrapDt === undefined) firstWrapDt = p[i].dt; }
  const expected = rows.map((r) => r.dt < span ? Math.floor(r.dt / 400 * 12) % 12 : null);
  const mism = rows.filter((r, i) => r.dt < span && r.frame !== expected[i]).map((r) => r.dt);
  return { powerSamples: p.length, of: rows.filter((r) => r.dt < span).length, distinct: [...new Set(p.map((r) => r.frame))].length,
           reached11: p.some((r) => r.frame === 11), wraps, firstWrapDt,
           mismatchesVs30fps: mism, cells: p.map((r) => r.frame).join(',') };
};
out.strike = strike; out.spook = spook; out.strikeCheck = analyse(strike, 500); out.spookCheck = analyse(spook, 1000);
console.log('POWER strike:', JSON.stringify(Object.assign({}, out.strikeCheck, { cells: undefined })), '\n      cells', out.strikeCheck.cells);
console.log('POWER spook :', JSON.stringify(Object.assign({}, out.spookCheck, { cells: undefined })));
console.log('      record says fps', strike[0].fps, 'loop', strike[0].loop, 'clipMs', strike[0].clipMs, '· after the strike ends (dt 500):', strike[strike.length - 1].clip);

/* 4 · BLINK: cyan period 3200 / offset 0; u 0..200 step 10, parked (idle) and walking (move) */
const blinkIdle = [], blinkMove = [];
for (let u = 0; u <= 200; u += 10) {
  blinkIdle.push(Object.assign({ u }, await paint(st({ clockMs: BLINK_P * 9 + BLINK_OFF + u }))));
  blinkMove.push(Object.assign({ u }, await paint(st({ clockMs: BLINK_P * 9 + BLINK_OFF + u, dir: [0, 1], prog: 0.3, step: 9 }))));
}
const bl = (rows) => rows.map((r) => r.u + ':' + r.blinkFrame).join(' ');
const blExpect = (rows) => rows.every((r) => r.blinkFrame === (r.u < 40 ? 0 : r.u < 80 ? 1 : r.u < 120 ? 2 : -1));
out.blinkIdle = blinkIdle; out.blinkMove = blinkMove;
out.blinkCheck = { idleOk: blExpect(blinkIdle), moveOk: blExpect(blinkMove), idleClip: blinkIdle[0].clip, moveClip: blinkMove[0].clip };
console.log('BLINK idle', out.blinkCheck.idleOk, '(' + blinkIdle[0].clip + ')', bl(blinkIdle));
console.log('BLINK move', out.blinkCheck.moveOk, '(' + blinkMove[0].clip + ')', bl(blinkMove));

/* 5 · SPRINT CAP: chaser, odometer FROZEN, clock advancing -> frames must advance at 1.8 cycles/s (16 cells per 0.5556 s) */
const sprint = [];
for (let dt = 0; dt <= 600; dt += 10) { const r = await paint(st({ clockMs: T0 + dt, dir: [1, 0], prog: 0.3, step: 7, tik: { ghost: G, atMs: T0, strikeAtMs: null } })); sprint.push({ dt, clip: r.clip, frame: r.frame }); }
const sExp = sprint.map((r) => Math.floor(r.dt / 1000 * (3.6 / 2) * 16) % 16);
out.sprint = sprint;
out.sprintCheck = { allMove: sprint.every((r) => r.clip === 'move'), matches18cps: sprint.every((r, i) => r.frame === sExp[i]),
                    cells: sprint.map((r) => r.frame).join(','), odometerFrame: Math.floor((7 + 0.3) / 2 * 16) % 16 };
console.log('SPRINT allMove', out.sprintCheck.allMove, '· frames == floor(dt*1.8*16/1000)%16:', out.sprintCheck.matches18cps, '· (odometer alone would hold cell', out.sprintCheck.odometerFrame + ')');
console.log('       cells', out.sprintCheck.cells);
/* and the non-chasing walk is still the odometer: same clock, different odometer -> different cell; different clock, same odometer -> same cell */
const w1 = await paint(st({ dir: [1, 0], prog: 0.0, step: 0 })), w2 = await paint(st({ dir: [1, 0], prog: 0.5, step: 0 })), w3 = await paint(st({ clockMs: T0 + 5000, dir: [1, 0], prog: 0.5, step: 0 }));
out.walkCheck = { cell_prog0: w1.frame, cell_prog05: w2.frame, cell_prog05_otherClock: w3.frame };
console.log('WALK  odometer-driven: prog 0 ->', w1.frame, '· prog 0.5 ->', w2.frame, '· prog 0.5 at +5 s ->', w3.frame, '(clock must not matter)');

/* 6b · IDLE CELL SWEEP: 10 ms samples over one engine idle period (1000/0.9 ms) and over exactly 1.0 s */
const idle = []; for (let dt = 0; dt <= 1120; dt += 10) { const r = await paint(st({ clockMs: 40000 + dt })); idle.push({ dt, frame: r.frame, clip: r.clip, frames: r.frames, figure: r.figure, cell: r.cell, root: r.root }); }
const seq = []; for (const r of idle) if (!seq.length || seq[seq.length - 1] !== r.frame) seq.push(r.frame);
const in1000 = [...new Set(idle.filter((r) => r.dt < 1000).map((r) => r.frame))].sort((a, b) => a - b);
const in1111 = [...new Set(idle.filter((r) => r.dt < 1112).map((r) => r.frame))].sort((a, b) => a - b);
out.idleSweep = { figure: idle[0].figure, cell: idle[0].cell, root: idle[0].root, frames: idle[0].frames, clip: idle[0].clip, sequence: seq, distinctIn1000ms: in1000, distinctIn1112ms: in1111,
                  monotoneOnce: seq.every((v, i) => i === 0 || v === (seq[i - 1] + 1) % idle[0].frames) };
console.log('IDLE  figure', out.idleSweep.figure, 'cell', JSON.stringify(out.idleSweep.cell), 'root', JSON.stringify(out.idleSweep.root), 'frames', out.idleSweep.frames, 'clip', out.idleSweep.clip);
console.log('      cell sequence over 1120 ms:', seq.join(','), '· monotone +1 wrap:', out.idleSweep.monotoneOnce);
console.log('      distinct cells in 1000 ms:', in1000.join(','), '· in one 0.9 Hz period (1112 ms):', in1111.join(','));
/* 6 · the s38 breath table still runs (A3 second half) */
out.breathAtT0 = (await paint(st({}))).breath;
console.log('BREATH __breath().ghosts[0] at T0 =', out.breathAtT0);
writeFileSync(OUT + 'beats-verify-g' + G + '.json', JSON.stringify(out, null, 1));
console.log('pageerrors/console errors:', errs.length);
await browser.close();
