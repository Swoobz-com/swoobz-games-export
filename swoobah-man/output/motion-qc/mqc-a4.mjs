/* MOTION-QC S35 · A4 — "the four ghosts must not share a walk phase; the walk phase must change
 * rate with speed." Measured on the REAL running board (start `node serve.mjs <port>` first):
 *
 *   node output/motion-qc/mqc-a4.mjs [port]
 *
 * It drives a manual round, samples every frame, and reports
 *   - the four ghosts' walk-sheet frames at each sample: how many DISTINCT, and whether all four
 *     were ever equal;
 *   - the thief's walk phase against his travel, at full speed and while held, to show the cadence
 *     is distance and not the clock (a held walker's phase must not advance while the clock does).
 * The ghost frame is recomputed here from the ghost's OWN state with the engine's formula, because
 * that is the state the paint reads (ghostWalkFrame is module-private).
 */
import puppeteer from 'puppeteer-core';
const PORT = Number(process.argv[2] || 5197);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'], defaultViewport: { width: 1600, height: 900 } });
const p = await b.newPage();
await p.goto(`http://127.0.0.1:${PORT}/boardxl.html`, { waitUntil: 'load' });
await p.waitForFunction('window.SwoobahXLPlay && window.pinDrift', { timeout: 30000 });
await p.waitForFunction('window.SwoobahXLPlay.__artReady().all === true', { timeout: 60000, polling: 200 });
const out = await p.evaluate(async () => {
  const P = window.SwoobahXLPlay, R = window.SwoobahXLRound;
  P.__setManual(true); window.pinDrift(0);
  const orig = crypto.getRandomValues.bind(crypto); let next = null;
  crypto.getRandomValues = (a) => {
    if (next !== null && a.length === 32) { const s = new Uint8Array(32); s[31] = next & 255; s[30] = (next >> 8) & 255; a.set(s); next = null; return a; }
    if (a.length === 8) { a.fill(0); return a; }
    return orig(a);
  };
  const st = P.roundState();
  if (st.phase.kind === 'runup' || st.phase.kind === 'game') R.forfeitRound(st);
  if (st.phase.kind !== 'bet-entry') R.newRound(st);
  st.balanceLamports = R.INITIAL_BALANCE; R.setFakeBusts(st, false);
  next = 11; await P.startRound();
  const pl = P.__play();
  const CYCLE = 2.0, GF = 30, OFF = 7;          // WALK_CELLS_PER_CYCLE, GHOST_ART_FRAMES, GHOST_PHASE_OFFSET_FRAMES
  const gframe = (g, i) => { const f = Math.floor((g.step + g.prog) / CYCLE * GF) + i * OFF; return ((f % GF) + GF) % GF; };
  P.setWant('right');
  const samples = [], thief = [];
  for (let t = 0; t < 400; t++) {
    P.update(16);
    if (pl.stalled) await R.pumpTapes(P.roundState());
    if (!pl.ghosts) continue;
    samples.push(pl.ghosts.map(gframe));
    thief.push([+pl.clockMs.toFixed(1), +pl.walkCells.toFixed(4), P.__playerPose().frame]);
  }
  /* the HELD case: a walker with no direction. The clock keeps running; the phase must not. */
  const heldFrom = pl.walkCells, clockFrom = pl.clockMs;
  pl.dir = null; pl.want = null;
  for (let t = 0; t < 60; t++) { P.update(16); if (pl.stalled) await R.pumpTapes(P.roundState()); }
  return { samples, thief, held: { cellsBefore: +heldFrom.toFixed(4), cellsAfter: +pl.walkCells.toFixed(4), clockAdvancedMs: +(pl.clockMs - clockFrom).toFixed(1) } };
});
await b.close();

const distinct = out.samples.map((s) => new Set(s).size);
const allFour = out.samples.filter((s) => new Set(s).size === 1).length;
const hist = {}; for (const d of distinct) hist[d] = (hist[d] || 0) + 1;
console.log(`\n  A4 · the four ghosts' walk-sheet frames over ${out.samples.length} painted frames`);
console.log(`     distinct-frame histogram (1 = all four in lockstep): ${JSON.stringify(hist)}`);
console.log(`     frames where ALL FOUR shared one sheet frame: ${allFour}`);
console.log(`     first five samples: ${out.samples.slice(0, 5).map((s) => '[' + s.join(',') + ']').join(' ')}`);
const t0 = out.thief[0], t1 = out.thief[out.thief.length - 1];
const cells = t1[1] - t0[1], ms = t1[0] - t0[0];
console.log(`\n  A4 · the thief's cadence is TRAVEL, not the clock`);
console.log(`     walked ${cells.toFixed(2)} squares in ${ms.toFixed(0)} ms = ${(cells / ms * 1000).toFixed(2)} squares/s`);
console.log(`     = ${(cells / 2.0).toFixed(2)} walk cycles = ${(cells / 2.0 / (ms / 1000)).toFixed(2)} cycles/s (${(cells / 2.0 * 12 / (ms / 1000)).toFixed(1)} sheet frames/s)`);
console.log(`     HELD (no direction) for ${out.held.clockAdvancedMs} ms of clock: walkCells ${out.held.cellsBefore} -> ${out.held.cellsAfter}`);
console.log(`     -> a stopped walker holds its pose: ${out.held.cellsAfter === out.held.cellsBefore ? 'YES' : 'NO'}\n`);
