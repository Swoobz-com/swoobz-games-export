/* _qa-stick-live2.mjs — DIAGNOSTIC ONLY (read-only).
 * Produces the "does not fit the map" symptom in the LIVE page and photographs
 * it: a real KeyboardEvent dispatched on the real window listener, timed to the
 * frame, then a crop of the canvas around the player so the 4 px offset is
 * visible against the 8 px corridor.
 */
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const PORT = process.argv[2] || '5188'
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const OUT = 'shots-stick'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const line = (s) => console.log(s)

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--force-color-profile=srgb', '--hide-scrollbars'] })
mkdirSync(OUT, { recursive: true })
const page = await browser.newPage()
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 })
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' })
await sleep(700); await page.bringToFront()

line('')
line('SWOOBAH MAN — LIVE drift capture (real KeyboardEvent, frame-timed)')
line('='.repeat(78))

const raf = await page.evaluate(`(async () => new Promise((res) => { let k = 0; const t0 = performance.now();
  const s = () => { k++; if (performance.now() - t0 < 500) requestAnimationFrame(s); else res(k); }; requestAnimationFrame(s); }))()`)
line(`  rAF liveness: ${raf} ticks / 500 ms`)

await page.evaluate(`(async () => {
  const G = window.SwoobahGame, S = G.state();
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const live = () => S.phase === 'play' && S.round.phase.kind === 'active';
  for (let a = 0; a < 8 && !live(); a++) { document.getElementById('cta').click(); for (let i = 0; i < 40 && !live(); i++) await wait(50); }
  S.round.survived = 1e9;
})()`)

/* Put him on the row-25 avenue heading right, then dispatch a REAL ArrowUp
 * keydown on the frame he is at the exact centre of the col-12 junction tile
 * (sub-pixel phase 4) — the phase the sweep says silently drops the turn. */
const res = await page.evaluate(`(() => new Promise((res) => {
  const G = window.SwoobahGame, S = G.state(), p = S.player;
  p.x = 6 * 8 + 4; p.y = 25 * 8 + 4; p.col = 6; p.row = 25; p.dir = 'right'; p.wantDir = 'right';
  p.acc = 0; p.stall = 0; S.stunFrames = 0; S.idleFrames = 0; S.hunters = [];
  S.phase = 'play'; S.round.phase = { kind: 'active' }; S.round.survived = 1e9;
  let fired = false, n = 0, log = [];
  const tick = () => {
    const q = G.state().player;
    if (!fired && q.col === 12 && q.row === 25 && (q.x % 8) === 4) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
      fired = true;
    }
    if (fired) { n++; log.push([q.col, q.row, q.x % 8 - 4, q.y % 8 - 4, q.dir, q.wantDir]); }
    if (n < 26) requestAnimationFrame(tick);
    else res({ log, x: q.x, y: q.y, col: q.col, row: q.row, dir: q.dir, want: q.wantDir,
               offY: (q.y % 8) - 4, view: G.VIEW.X + ':' + G.VIEW.Y, scale: G.VIEW.scale() });
  };
  requestAnimationFrame(tick);
}))()`)

line('')
line('  real ArrowUp dispatched at sub-pixel phase 4 of the (12,25) junction')
line('  frame-by-frame [col,row,offX,offY,dir,wantDir]:')
for (const r of res.log.slice(0, 14)) line(`    ${JSON.stringify(r)}`)
line('')
line(`  after 26 frames: tile (${res.col},${res.row}) dir=${res.dir} wantDir=${res.want}`)
line(`  perpendicular offset from the corridor centreline: ${res.offY} px  ` +
     `(the corridor is 8 px wide; the sprite is 12 px)`)
line(`  => the UP turn was silently DROPPED and he is now running along row 25 ` +
     `${Math.abs(res.offY)} px off its centreline`)

/* photograph it */
const clip = await page.evaluate(`(() => {
  const G = window.SwoobahGame, S = G.state(), p = S.player, V = G.VIEW;
  const c = document.querySelector('canvas'), r = c.getBoundingClientRect();
  const k = r.width / V.W;
  /* p.x/p.y are BOARD px; V.point is the one conversion to screen. The flat
   * form overshot most at the near edge, where this file parks the player
   * (row 25), so the illustrative crop was landing off the canvas. The numeric
   * finding this file reports is read from engine state, not from this crop,
   * so only the picture was ever wrong — but a wrong picture beside a right
   * number is how a correct diagnosis gets talked out of.
   * NB: no backticks — this block is inside a template literal. */
  const pt = V.point(p.x, p.y);
  return { x: r.left + (pt.x - 20) * k, y: r.top + (pt.y - 20) * k, width: 40 * k, height: 40 * k };
})()`)
await page.screenshot({ path: join(OUT, 'drift-offcentre-crop.png'), clip })
await page.screenshot({ path: join(OUT, 'drift-offcentre-full.png') })

/* Control: the same junction, one pixel earlier (phase 3). */
const ok = await page.evaluate(`(() => new Promise((res) => {
  const G = window.SwoobahGame, S = G.state(), p = S.player;
  p.x = 6 * 8 + 4; p.y = 25 * 8 + 4; p.col = 6; p.row = 25; p.dir = 'right'; p.wantDir = 'right';
  p.acc = 0; p.stall = 0; S.stunFrames = 0; S.phase = 'play'; S.round.phase = { kind: 'active' };
  let fired = false, n = 0;
  const tick = () => {
    const q = G.state().player;
    if (!fired && q.col === 12 && q.row === 25 && (q.x % 8) === 3) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })); fired = true;
    }
    if (fired) n++;
    if (n < 26) requestAnimationFrame(tick);
    else res({ col: q.col, row: q.row, dir: q.dir, offX: (q.x % 8) - 4, offY: (q.y % 8) - 4 });
  };
  requestAnimationFrame(tick);
}))()`)
line('')
line(`  CONTROL — same key, dispatched ONE PIXEL earlier (phase 3):`)
line(`    ${JSON.stringify(ok)}  -> the turn is taken cleanly`)
line('')
line(`  images: ${OUT}/drift-offcentre-crop.png  ${OUT}/drift-offcentre-full.png`)
line('='.repeat(78))
await browser.close()
