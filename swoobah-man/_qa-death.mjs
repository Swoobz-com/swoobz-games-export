/**
 * _qa-death.mjs — DENSE FRAME CAPTURE THROUGH THE DEATH MOMENT.
 * Not part of the build (gitignored via `**\/_qa-*.mjs`).
 *
 * Why this exists rather than a screenshot:
 *  - rAF is paused in a hidden tab (HANDOFF §0), so any extension screenshot of
 *    motion lies. Real headless Chrome keeps rAF alive.
 *  - One frame cannot tell you whether a COLLAPSE reads. You need the sequence.
 *
 * What it does:
 *  1. emulates prefers-reduced-motion so drawScanlines() bails — the blit is
 *     then a clean integer nearest-neighbour upscale of the 224x288 backbuffer,
 *     which is what we want to read pixels off.
 *  2. commits a real round through the real CTA, reads the SEALED warden dot
 *     index off round state, and BFS-autopilots the real engine into it.
 *  3. freezes the rAF loop's ticking (S.paused) and steps tick+render by hand,
 *     one logic frame at a time.
 *  4. per frame: reconstructs the backbuffer crop around the death tile from the
 *     visible canvas, records an exact colour histogram + a pixel-diff against
 *     the previous frame (the REST proof), and paints a magnified cell into a
 *     contact sheet.
 *
 * Usage: node _qa-death.mjs [port] [outdir] [tag]
 */
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const PORT = process.argv[2] || '5188';
const OUT = process.argv[3] || 'shots-death';
const TAG = process.argv[4] || 'after';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL = `http://127.0.0.1:${PORT}/`;

/* The dying window is 186 frames now, not 149: beat 3 (the pursuer) sits
 * between the reveal and the seize. These two constants used to stop at 148 and
 * would have captured a sequence that ends 38 frames before it actually does —
 * i.e. it would have missed the whole chase and reported on a truncated death.
 * Dense through the capture, then rest-proof samples out to the receipt. */
const CAPTURE_DENSE = 50;                      // every frame 0..49 (reveal + run)
const CAPTURE_LATE = [43, 46, 54, 70, 90, 110, 134, 160, 185, 186];
const MAG = 4;                            // contact-sheet magnification
const CROP = 7;                           // tiles across the crop (odd → centred)
const COLS = 10;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-lcd-text', '--force-color-profile=srgb', '--hide-scrollbars'],
});

const page = await browser.newPage();
await page.setViewport({ width: 1500, height: 1200, deviceScaleFactor: 1 });
const cdp = await page.createCDPSession();
await cdp.send('Emulation.setEmulatedMedia', {
  features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
});
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
await page.goto(URL, { waitUntil: 'load' });
await sleep(600);

mkdirSync(OUT, { recursive: true });

const result = await page.evaluate(async (CAPTURE_DENSE, CAPTURE_LATE, MAG, CROP, COLS) => {
  const M = window.SwoobahMaze;
  const G = window.SwoobahGame;
  const R = window.SwoobahRound;
  const E = window.SwoobahEntities;
  /* Board origin from the ENGINE. It was hardcoded to 24 here, which was the
   * in-canvas HUD's offset and has been 1 since the HUD moved to the chassis —
   * sheet B was cropping 23px off its own subject. */
  const TILE = window.SwoobahGame.VIEW.TILE, MAZE_Y = window.SwoobahGame.VIEW.Y;

  /* BFS to the nearest remaining collectible — walks the board with the REAL
   * movement code, so the death happens through real play, not a poke. */
  function stepToNearestOrb(s) {
    const W = M.W, H = M.H, N = W * H;
    const start = s.player.row * W + s.player.col;
    const prev = new Int32Array(N).fill(-1);
    const seen = new Uint8Array(N);
    const q = [start]; seen[start] = 1;
    const D = [[0, -1], [-1, 0], [0, 1], [1, 0]];
    let goal = -1;
    for (let qi = 0; qi < q.length; qi++) {
      const cur = q[qi], cc = cur % W, cr = (cur - cc) / W;
      if (cur !== start && (s.grid.orbs[cur] || s.grid.power[cur])) { goal = cur; break; }
      for (const [dx, dy] of D) {
        const nc = M.wrapCol(cc + dx, cr), nr = cr + dy;
        if (nr < 0 || nr >= H) continue;
        if (M.isWall(s.grid, nc, nr)) continue;
        if (nc === M.GATE.col && nr === M.GATE.row) continue;   // never bank — we want the Warden
        const k = nr * W + nc;
        if (seen[k]) continue;
        seen[k] = 1; prev[k] = cur; q.push(k);
      }
    }
    if (goal === -1) return null;
    let cur = goal;
    while (prev[cur] !== start && prev[cur] !== -1) cur = prev[cur];
    const cc = cur % W, cr = (cur - cc) / W;
    if (cr < s.player.row) return 'up';
    if (cr > s.player.row) return 'down';
    if (cc === s.player.col) return null;
    if (Math.abs(cc - s.player.col) > 1) return cc > s.player.col ? 'left' : 'right';
    return cc > s.player.col ? 'right' : 'left';
  }

  /* Commit for real through the real CTA. If the sealed dot index is too deep
   * to reach before the board runs out, re-roll the round through the same real
   * Round API (cashOut → newRound → commit) until it lands in a drivable band.
   * The DEATH is always a real sealed `survived` hit by the real eatDot path. */
  document.getElementById('cta').click();
  await new Promise((r) => setTimeout(r, 600));
  const S = G.state();
  if (S.round.phase.kind !== 'active') return { error: 'commit failed: ' + S.round.phase.kind };

  let rerolls = 0;
  while ((S.round.survived < 8 || S.round.survived > 70) && rerolls < 80) {
    if (S.round.phase.kind === 'active') R.cashOut(S.round, false);
    if (S.round.phase.kind === 'settled') R.newRound(S.round);
    await R.commit(S.round);
    rerolls++;
  }
  // re-arm the board exactly as the CTA handler does
  S.grid = M.build();
  S.player = E.makePlayer();
  S.hunters = E.makeHunters();
  S.warden = null; S.idleFrames = 0; S.score = 0;

  const sealedSurvived = S.round.survived;
  S.paused = true;                              // freeze the rAF loop's TICKING
  // clear READY so play starts immediately
  S.phase = 'play'; S.phaseFrames = 0;

  let guard = 0;
  while (S.phase === 'play' && guard < 200000) {
    const d = stepToNearestOrb(S);
    if (d) S.player.wantDir = d;
    G.tick(S);
    guard++;
  }
  if (S.phase !== 'dying') return { error: 'never reached dying: phase=' + S.phase + ' guard=' + guard };

  const warden = { col: S.warden.col, row: S.warden.row };
  const rung = S.round.rung;
  const outcome = S.round.outcome;

  // ── the capture surface ────────────────────────────────────────────────
  const gameCanvas = document.getElementById('screen');
  const V = window.SwoobahGame.VIEW;            // geometry from the engine, never hardcoded
  const scale = gameCanvas.width / V.W;
  const cw = CROP * TILE, ch = CROP * TILE;
  /* CENTRED ON THE PROJECTED TILE. `V.X + col * TILE` is the dead flat mapping
   * — a tile is a trapezoid whose screen position depends on its depth, and
   * V.X/V.Y are the projected board's bounding box, not an origin. The crop it
   * produced was real board at the wrong place, so the "LAST CROP CHANGE fN"
   * number this file prints — the frame the death comes to rest — was computed
   * off pixels that were not the death. */
  const wc = V.cell(warden.col, warden.row);
  const cx0 = wc.cx - cw / 2, cy0 = wc.cy - ch / 2;

  const want = [];
  for (let i = 0; i < CAPTURE_DENSE; i++) want.push(i);
  for (const i of CAPTURE_LATE) want.push(i);
  const rows = Math.ceil(want.length / COLS);
  const cell = cw * MAG;
  const sheet = document.createElement('canvas');
  sheet.width = COLS * (cell + 4) + 4;
  sheet.height = rows * (cell + 18) + 4;
  sheet.id = 'qa-sheet';
  sheet.style.cssText = 'position:absolute;left:0;top:0;z-index:99999;background:#101418';
  document.body.appendChild(sheet);
  const sc = sheet.getContext('2d');
  sc.imageSmoothingEnabled = false;
  sc.fillStyle = '#101418';
  sc.fillRect(0, 0, sheet.width, sheet.height);

  // scratch canvas at 1:1 backbuffer resolution for exact pixel reads
  const probe = document.createElement('canvas');
  probe.width = cw; probe.height = ch;
  const pc = probe.getContext('2d', { willReadFrequently: true });
  pc.imageSmoothingEnabled = false;

  /* WHOLE-CANVAS diff too, not just the crop: "the death comes to rest" is a
   * claim about the entire screen, so measure the entire screen. Read at 1:1
   * backbuffer resolution (scanlines are off — prefers-reduced-motion). */
  const fullProbe = document.createElement('canvas');
  fullProbe.width = V.W; fullProbe.height = V.H;
  const fpc = fullProbe.getContext('2d', { willReadFrequently: true });
  fpc.imageSmoothingEnabled = false;

  /* Sheet B — TIGHT. 3 tiles at ×16, so the 2×2 prologue dot can actually be
   * judged as pixels rather than guessed at. */
  const TIGHT = [0, 1, 2, 3, 4, 5, 6, 8, 12, 20, 30, 38, 41, 42, 43, 44,
                 45, 46, 54, 62, 70, 78, 86, 94, 102, 110, 118, 126, 134, 150, 185, 186];
  const tw = 3 * TILE, tMag = 16, tCell = tw * tMag, tCols = 6;
  /* Same projection fix as sheet A. This one was worse than the flat mapping:
   * `tx0` carried NO x origin at all — not even the (dead) V.X — so the tight
   * crop was offset by the whole left margin on top of the projection error. */
  const tw3 = 3 * TILE;
  const tx0 = wc.cx - tw3 / 2, ty0 = wc.cy - tw3 / 2;
  const sheetB = document.createElement('canvas');
  sheetB.width = tCols * (tCell + 4) + 4;
  sheetB.height = Math.ceil(TIGHT.length / tCols) * (tCell + 18) + 4;
  sheetB.id = 'qa-sheet-b';
  sheetB.style.cssText = 'position:absolute;left:0;top:0;z-index:99998;background:#101418';
  document.body.appendChild(sheetB);
  const sb = sheetB.getContext('2d');
  sb.imageSmoothingEnabled = false;
  sb.fillStyle = '#101418';
  sb.fillRect(0, 0, sheetB.width, sheetB.height);

  const frames = [];
  let prevPix = null, prevFull = null;
  let slot = 0, slotB = 0;

  const TOTAL = 200;              // past the dying→settled boundary at f149
  for (let f = 0; f <= TOTAL; f++) {
    G.render(S);
    const idx = want.indexOf(f);
    if (idx !== -1) {
      // magnified cell on the contact sheet
      const gx = (slot % COLS) * (cell + 4) + 4;
      const gy = Math.floor(slot / COLS) * (cell + 18) + 16;
      sc.drawImage(gameCanvas, cx0 * scale, cy0 * scale, cw * scale, ch * scale, gx, gy, cell, cell);
      sc.fillStyle = '#8fa';
      sc.font = '11px monospace';
      sc.fillText('f' + f, gx + 2, gy - 4);
      slot++;
    }
    const idxB = TIGHT.indexOf(f);
    if (idxB !== -1) {
      const bx = (slotB % tCols) * (tCell + 4) + 4;
      const by = Math.floor(slotB / tCols) * (tCell + 18) + 16;
      sb.drawImage(gameCanvas, tx0 * scale, ty0 * scale, tw * scale, tw * scale, bx, by, tCell, tCell);
      sb.fillStyle = '#8fa';
      sb.font = '13px monospace';
      sb.fillText('f' + f, bx + 2, by - 4);
      slotB++;
    }
    // exact 1:1 read of the crop (nearest-neighbour downsample of the blit)
    pc.drawImage(gameCanvas, cx0 * scale, cy0 * scale, cw * scale, ch * scale, 0, 0, cw, ch);
    const d = pc.getImageData(0, 0, cw, ch).data;
    const hist = {};
    let nonBlack = 0;
    for (let i = 0; i < d.length; i += 4) {
      const hex = '#' + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
      hist[hex] = (hist[hex] || 0) + 1;
      if (d[i] + d[i + 1] + d[i + 2] > 24) nonBlack++;
    }
    let diff = 0;
    if (prevPix) for (let i = 0; i < d.length; i += 4) {
      if (d[i] !== prevPix[i] || d[i + 1] !== prevPix[i + 1] || d[i + 2] !== prevPix[i + 2]) diff++;
    }
    prevPix = d.slice();

    fpc.drawImage(gameCanvas, 0, 0, V.W * scale, V.H * scale, 0, 0, V.W, V.H);
    const fd = fpc.getImageData(0, 0, V.W, V.H).data;
    let fullDiff = 0;
    if (prevFull) for (let i = 0; i < fd.length; i += 4) {
      if (fd[i] !== prevFull[i] || fd[i + 1] !== prevFull[i + 1] || fd[i + 2] !== prevFull[i + 2]) fullDiff++;
    }
    prevFull = fd.slice();

    const top = Object.entries(hist).filter(([k]) => k !== '#000000')
      .sort((a, b) => b[1] - a[1]).slice(0, 6);
    frames.push({ f, phase: S.phase, deathFrames: S.deathFrames, nonBlack, diff, fullDiff, top });
    if (f < TOTAL) G.tick(S);
  }

  return {
    sealedSurvived, rerolls, rung, warden, scale, outcome: outcome && {
      won: outcome.won, rung: outcome.rung, multiplierBps: String(outcome.multiplierBps),
    },
    sheet: { w: sheet.width, h: sheet.height }, frames,
  };
}, CAPTURE_DENSE, CAPTURE_LATE, MAG, CROP, COLS);

if (result.error) {
  console.error('CAPTURE FAILED:', result.error, errors);
  await browser.close();
  process.exit(1);
}

const el = await page.$('#qa-sheet');
await el.screenshot({ path: join(OUT, `contact-${TAG}.png`) });
await page.evaluate(() => document.getElementById('qa-sheet').remove());
const elB = await page.$('#qa-sheet-b');
if (elB) {
  await elB.screenshot({ path: join(OUT, `tight-${TAG}.png`) });
  await page.evaluate(() => document.getElementById('qa-sheet-b').remove());
}
await page.screenshot({ path: join(OUT, `page-${TAG}.png`), fullPage: false });

writeFileSync(join(OUT, `frames-${TAG}.json`), JSON.stringify(result, null, 2));
await browser.close();

// ── console summary ────────────────────────────────────────────────────────
console.log(`\nwarden dot #${result.sealedSurvived + 1} at tile (${result.warden.col},${result.warden.row}) · rung reached ${result.rung} · canvas scale ${result.scale}`);
console.log('frame  phase    nonBlack  cropDiff  fullDiff  top colours');
for (const fr of result.frames) {
  if (fr.f > 84 && ![90, 110, 130, 145, 148, 149, 150, 151, 160, 180, 200].includes(fr.f)) continue;
  console.log(
    String(fr.f).padStart(4) + '  ' + fr.phase.padEnd(8) +
    String(fr.nonBlack).padStart(7) + String(fr.diff).padStart(10) + String(fr.fullDiff).padStart(10) + '   ' +
    fr.top.map(([c, n]) => `${c}:${n}`).join(' ')
  );
}
const lastCrop = [...result.frames].reverse().find((f) => f.diff > 0);
const lastFull = [...result.frames].reverse().find((f) => f.fullDiff > 0);
const end = result.frames[result.frames.length - 1].f;
console.log(`\nLAST CROP CHANGE  f${lastCrop ? lastCrop.f : 'none'}  → crop still from f${(lastCrop ? lastCrop.f : 0) + 1} to f${end}`);
console.log(`LAST CANVAS CHANGE f${lastFull ? lastFull.f : 'none'} → whole canvas still from f${(lastFull ? lastFull.f : 0) + 1} to f${end}`);
if (errors.length) console.log('\npage errors:', errors);
