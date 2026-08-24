/* _qa-stick-live.mjs — DIAGNOSTIC ONLY (read-only, edits nothing).
 *
 * The node harnesses drive tick() directly. This one drives the REAL PAGE:
 * real rAF (liveness proved by counting ticks in-page before anything is
 * believed), the real CTA to arm a round, and real Chrome keyboard events
 * through the real keydown handler. If the stick is an artefact of the node
 * harness it will not reproduce here.
 *
 * Usage: node _qa-stick-live.mjs [port]
 */
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const PORT = process.argv[2] || '5188'
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const URL = `http://127.0.0.1:${PORT}/`
const OUT = 'shots-stick'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb', '--hide-scrollbars'],
})
mkdirSync(OUT, { recursive: true })
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
const errs = []
page.on('pageerror', (e) => errs.push(String(e)))
await page.goto(URL, { waitUntil: 'load' })
await sleep(700)
await page.bringToFront()

const line = (s) => console.log(s)
line('')
line('SWOOBAH MAN — LIVE browser stick test (real rAF, real keydown)')
line('='.repeat(78))

/* 1. rAF liveness, PROVED. */
const raf = await page.evaluate(`(async () => {
  const n = await new Promise((res) => { let k = 0; const t0 = performance.now();
    const step = () => { k++; if (performance.now() - t0 < 500) requestAnimationFrame(step); else res(k); };
    requestAnimationFrame(step); });
  return { rafTicks: n, vis: document.visibilityState, hasGame: !!window.SwoobahGame };
})()`)
line('')
line(`  rAF liveness: ${raf.rafTicks} ticks / 500 ms · visibilityState=${raf.vis} · SwoobahGame=${raf.hasGame}`)
if (raf.rafTicks < 10) { line('  FATAL: rAF is paused — nothing below would mean anything.'); await browser.close(); process.exit(1) }

/* 2. Arm a round through the REAL CTA, then keep it alive for the probe. */
const armed = await page.evaluate(`(async () => {
  const G = window.SwoobahGame, S = G.state();
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const live = () => S.phase === 'play' && S.round.phase.kind === 'active';
  for (let a = 0; a < 8 && !live(); a++) {
    if (S.phase === 'dying' || S.phase === 'settled') await wait(3500);
    document.getElementById('cta').click();
    for (let i = 0; i < 60 && !live(); i++) await wait(50);
  }
  if (!live()) return { ok: false, phase: S.phase, round: S.round.phase.kind };
  return { ok: true, phase: S.phase, round: S.round.phase.kind,
           tile: [S.player.col, S.player.row], px: [S.player.x, S.player.y], dir: S.player.dir };
})()`)
line(`  round armed through the real CTA: ${JSON.stringify(armed)}`)
if (!armed.ok) { line('  FATAL: could not arm a round.'); await browser.close(); process.exit(1) }

/* Keep the run from busting mid-probe — this is a MOVEMENT test, not a math
 * test, and a Warden death would masquerade as a stall. Everything about the
 * input path stays untouched. */
await page.evaluate(`(() => { const S = window.SwoobahGame.state(); S.round.survived = 1e9; })()`)

const snap = () => page.evaluate(`(() => { const S = window.SwoobahGame.state(), p = S.player;
  return { x: p.x, y: p.y, col: p.col, row: p.row, dir: p.dir, want: p.wantDir,
           phase: S.phase, stun: S.stunFrames, stall: p.stall,
           hunterAdj: S.hunters.some((h) => Math.abs(h.col - p.col) + Math.abs(h.row - p.row) <= 1) }; })()`)

/** Press a real key, then watch for `ms` and report whether the player moved. */
async function probe(key, ms) {
  await page.keyboard.press(key)
  const t0 = Date.now(); const a = await snap(); let moved = 0, last = a
  while (Date.now() - t0 < ms) {
    await sleep(30)
    const s = await snap()
    if (s.x !== last.x || s.y !== last.y) moved++
    last = s
  }
  return { before: a, after: last, samples: moved }
}
/** Hold a heading until the player stops for `stillMs`. */
async function runUntilStopped(key, maxMs = 6000) {
  await page.keyboard.press(key)
  const t0 = Date.now(); let last = await snap(); let stillSince = Date.now()
  while (Date.now() - t0 < maxMs) {
    await sleep(30)
    const s = await snap()
    if (s.x !== last.x || s.y !== last.y) stillSince = Date.now()
    last = s
    if (Date.now() - stillSince > 400) break
  }
  return last
}

line('')
line('3. THE DEFECT, LIVE — run into a wall, then press a direction that is OPEN')
const cases = [
  { name: 'T1  hold LEFT to the west wall of row 25, then press UP',   run: 'ArrowLeft',  turn: 'ArrowUp',    reset: 'ArrowRight' },
  { name: 'T2  hold LEFT to the west wall of row 25, then press DOWN', run: 'ArrowLeft',  turn: 'ArrowDown',  reset: 'ArrowRight' },
  { name: 'T3  hold RIGHT to the east wall of row 25, then press UP    (CONTROL)', run: 'ArrowRight', turn: 'ArrowUp',    reset: 'ArrowLeft' },
  { name: 'T4  hold RIGHT to the east wall of row 25, then press DOWN  (CONTROL)', run: 'ArrowRight', turn: 'ArrowDown',  reset: 'ArrowLeft' },
]
for (const c of cases) {
  // re-centre: send the player back along row 25 first
  await page.evaluate(`(() => { const S = window.SwoobahGame.state(), p = S.player;
    p.x = 13 * 8 + 4; p.y = 25 * 8 + 4; p.col = 13; p.row = 25; p.dir = 'left'; p.wantDir = null; p.acc = 0; p.stall = 0;
    S.phase = 'play'; S.round.phase = { kind: 'active' }; S.round.survived = 1e9; S.stunFrames = 0; S.idleFrames = 0; })()`)
  const rest = await runUntilStopped(c.run)
  const r = await probe(c.turn, 2200)
  const openN = await page.evaluate(`(() => { const M = window.SwoobahMaze, S = window.SwoobahGame.state(), p = S.player;
    const D = { up:[0,-1], down:[0,1], left:[-1,0], right:[1,0] };
    const o = {}; for (const k of ['up','left','down','right']) {
      const nc = M.wrapCol(p.col + D[k][0], p.row), nr = p.row + D[k][1];
      o[k] = (nr >= 0 && nr < M.H && !M.isWall(S.grid, nc, nr)) ? 'open' : 'wall'; }
    return o; })()`)
  line('')
  line(`  ${c.name}`)
  line(`    came to rest at tile (${rest.col},${rest.row}) px(${rest.x},${rest.y}) ` +
       `offCentre(${rest.x % 8 - 4},${rest.y % 8 - 4}) dir=${rest.dir} stun=${rest.stun}`)
  line(`    neighbours: ${JSON.stringify(openN)}`)
  line(`    after pressing ${c.turn} and watching 2.2 s: ` +
       (r.samples === 0
         ? `*** PLAYER NEVER MOVED *** (px still ${r.after.x},${r.after.y}; wantDir=${r.after.want}; stun=${r.after.stun}; hunterAdjacent=${r.after.hunterAdj})`
         : `moved on ${r.samples} of ~73 samples -> now (${r.after.col},${r.after.row}) dir=${r.after.dir}`))
  if (r.samples === 0) {
    await page.screenshot({ path: join(OUT, `stuck-${c.name.slice(0, 2)}.png`) })
    // and prove the reverse key frees him
    const back = await probe(c.reset, 800)
    line(`    then pressing the REVERSE key ${c.reset}: ` +
         (back.samples > 0 ? `moves immediately (${back.samples} samples)` : 'still nothing'))
  }
}

/* 4. The "does not fit" half: perpendicular offset during real keyboard play. */
line('')
line('4. OFF-CENTRELINE DRIFT UNDER REAL KEYBOARD PLAY')
await page.evaluate(`(() => { const S = window.SwoobahGame.state(), p = S.player;
  p.x = 13 * 8 + 4; p.y = 25 * 8 + 4; p.col = 13; p.row = 25; p.dir = 'left'; p.wantDir = null; p.acc = 0;
  S.phase = 'play'; S.round.phase = { kind: 'active' }; S.round.survived = 1e9; S.stunFrames = 0; S.idleFrames = 0;
  window.__drift = { n: 0, off: 0, max: 0, stale: 0, worst: null };
  window.__rec = () => { const q = window.SwoobahGame.state().player;
    if (window.__last) {
      const mh = q.x !== window.__last.x, mv = q.y !== window.__last.y;
      if (mh && !mv) { const o = Math.abs((q.y % 8) - 4); window.__drift.n++; if (o) window.__drift.off++;
        if (o > window.__drift.max) { window.__drift.max = o; window.__drift.worst = [q.col, q.row, q.dir, 'H']; }
        if (q.dir !== 'left' && q.dir !== 'right') window.__drift.stale++; }
      else if (mv && !mh) { const o = Math.abs((q.x % 8) - 4); window.__drift.n++; if (o) window.__drift.off++;
        if (o > window.__drift.max) { window.__drift.max = o; window.__drift.worst = [q.col, q.row, q.dir, 'V']; }
        if (q.dir !== 'up' && q.dir !== 'down') window.__drift.stale++; }
    }
    window.__last = { x: q.x, y: q.y };
    requestAnimationFrame(window.__rec); };
  requestAnimationFrame(window.__rec); })()`)

const KEYS = ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']
for (let i = 0; i < 90; i++) {
  await page.keyboard.press(KEYS[(i * 3 + (i % 5)) % 4])
  await sleep(120 + (i % 7) * 17)                       // human-ish, uncorrelated with the 8-frame tile
  if (i % 15 === 14) {
    await page.evaluate(`(() => { const S = window.SwoobahGame.state();
      if (S.phase !== 'play') { S.phase = 'play'; S.round.phase = { kind: 'active' }; S.round.survived = 1e9; }
      S.idleFrames = 0; })()`)
  }
}
const drift = await page.evaluate('window.__drift')
line(`   moving frames sampled ......... ${drift.n}`)
line(`   frames off the corridor centreline: ${drift.off} (${((drift.off / Math.max(1, drift.n)) * 100).toFixed(1)}%)`)
line(`   worst perpendicular offset .... ${drift.max} px  (corridor is 8 px, sprite is 12 px)`)
line(`   worst spot .................... ${JSON.stringify(drift.worst)}`)
line(`   frames where p.dir did not match the axis of travel: ${drift.stale}`)
await page.screenshot({ path: join(OUT, 'drift-live.png') })

line('')
line(`   page errors: ${errs.length ? errs.slice(0, 4).join(' | ') : 'none'}`)
line(`   screenshots in ./${OUT}/`)
line('')
line('='.repeat(78))
await browser.close()
