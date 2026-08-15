/* _diag-live.mjs — DIAGNOSTIC ONLY, read-only on the repo.
 *
 * Three questions the static sweep cannot answer:
 *   A  Does the condition survive on the REAL on-screen canvas at the REAL
 *      device scale, or is it an artefact of the 6x offscreen probe?
 *   B  Does it persist in NORMAL PLAY — i.e. after the CTA commits a round and
 *      the phase becomes 'play'?  The board is driven with real clicks and real
 *      key events; nothing about the render path is stubbed.
 *   C  Does it hit the CAST too, or only coins?  Answered by parking the player
 *      and a hunter under the plate and measuring their ink with the overlay on
 *      and off.
 *
 * Nothing in js/ is modified. Every variant is a mutation of the state object
 * that the exported render() is handed, or a real user gesture.
 */
import puppeteer from 'puppeteer-core';

const PORT = process.argv[2] || '5261';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'],
});
const page = await browser.newPage();
await page.setViewport({ width: 900, height: 1200, deviceScaleFactor: 2 });
page.on('pageerror', (e) => console.error('[page error]', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.error('[console]', m.text()); });
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 600));

/* ── A. the real canvas, as booted (phase 'idle') ───────────────────────── */
const probe = (label) => page.evaluate((label) => {
  const G = window.SwoobahGame, V = G.VIEW, S = G.state();
  const cv = document.getElementById('screen');
  const x = cv.getContext('2d', { willReadFrequently: true });
  const k = cv.width / V.W;                       // device px per logical px
  const box = (c, r) => {
    const cell = V.cell(c, r);
    const half = Math.max(2, Math.round(V.COIN_R * cell.s * k));
    const cx = Math.round(cell.cx * k), cy = Math.round(cell.cy * k);
    const d = x.getImageData(cx - half, cy - half, half * 2 + 1, half * 2 + 1).data;
    let R = 0, G2 = 0, B = 0, n = 0, mx = 0;
    for (let i = 0; i < d.length; i += 4) {
      R += d[i]; G2 += d[i + 1]; B += d[i + 2]; n++;
      mx = Math.max(mx, d[i], d[i + 1], d[i + 2]);
    }
    return { m: [+(R / n).toFixed(1), +(G2 / n).toFixed(1), +(B / n).toFixed(1)], max: mx, half };
  };
  const TARGETS = [[12, 33], [10, 33], [8, 34], [12, 36], [6, 32], [14, 31], [12, 37]];
  const CONTROL = [[12, 27], [8, 26], [12, 44], [4, 33], [22, 33], [12, 22]];
  return {
    label, dscale: k, canvas: [cv.width, cv.height],
    phase: S.phase, paused: !!S.paused, roundKind: S.round.phase.kind,
    player: [S.player.col, S.player.row],
    hunters: S.hunters.map((h) => [h.id, h.col, h.row, h.mode, +h.x.toFixed(1), +h.y.toFixed(1)]),
    targets: TARGETS.map((t) => [t, box(t[0], t[1])]),
    control: CONTROL.map((t) => [t, box(t[0], t[1])]),
  };
}, label);

const show = (o) => {
  console.log(`\n[${o.label}] phase=${o.phase} round=${o.roundKind} canvas ${o.canvas} dscale ${o.dscale.toFixed(2)}`);
  console.log(`  player (${o.player}) · hunters ${o.hunters.map((h) => `${h[0]}(${h[1]},${h[2]})${h[3]}`).join(' ')}`);
  console.log('  UNDER-PLATE TILES        mean RGB          brightest channel');
  o.targets.forEach(([t, b]) => console.log(`    (${String(t[0]).padStart(2)},${t[1]})  [${b.m.join(', ')}]`.padEnd(38) + `  max ${b.max}   (box ${b.half * 2 + 1}px)`));
  console.log('  CONTROL TILES (same rows / clear of the plate)');
  o.control.forEach(([t, b]) => console.log(`    (${String(t[0]).padStart(2)},${t[1]})  [${b.m.join(', ')}]`.padEnd(38) + `  max ${b.max}`));
};

show(await probe('A · as booted, idle'));

/* ── B. NORMAL PLAY, driven with real gestures ──────────────────────────── */
await page.click('#cta');
/* wait for the engine's own phase to reach 'play' — READY_DELAY is a frame
 * count, and guessing a millisecond budget is how the first run of this probe
 * measured 'ready' and called it play. */
for (let i = 0; i < 60; i++) {
  const ph = await page.evaluate(() => window.SwoobahGame.state().phase);
  if (ph === 'play') break;
  await new Promise((r) => setTimeout(r, 100));
}
show(await probe('B0 · the frame play begins'));
await page.keyboard.press('ArrowUp');
await new Promise((r) => setTimeout(r, 900));
show(await probe('B · after CTA + a real keypress (normal play)'));

/* ── C. the CAST under the plate ────────────────────────────────────────── */
const cast = await page.evaluate(() => {
  const G = window.SwoobahGame, V = G.VIEW, M = window.SwoobahMaze;
  const W = Math.round(V.W * 6), H = Math.round(V.H * 6), K = 6;
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H;
                     return { c, x: c.getContext('2d', { willReadFrequently: true }) }; };
  const A = mk(), B = mk();
  const shot = (t, s) => { G.__setContextsForTest(t.x, t.c); t.x.clearRect(0, 0, W, H); G.render(s);
                           return t.x.getImageData(0, 0, W, H).data; };
  /* mean colour of the pixels the CAST layer is responsible for: the same
   * on/off differential the coin instrument uses, with the cast as the subject */
  const meanInk = (d, onA, onB, lx, ly, half) => {
    const cx = Math.round(lx * K), cy = Math.round(ly * K), r = Math.round(half * K);
    let R = 0, G2 = 0, B2 = 0, n = 0;
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
      if (y < 0 || y >= H || x < 0 || x >= W) continue;
      const i = (y * W + x) * 4;
      if (onA[i] === onB[i] && onA[i + 1] === onB[i + 1] && onA[i + 2] === onB[i + 2]) continue;
      R += d[i]; G2 += d[i + 1]; B2 += d[i + 2]; n++;
    }
    return n ? [+(R / n).toFixed(1), +(G2 / n).toFixed(1), +(B2 / n).toFixed(1), n] : null;
  };
  const park = (s, col, row) => {
    s.player.col = col; s.player.row = row;
    s.player.x = col * V.TILE + V.TILE / 2; s.player.y = row * V.TILE + V.TILE / 2;
    s.hunters.forEach((h, i) => { h.col = -9; h.row = -9; h.x = -900; h.y = -900; });
    return s;
  };
  const out = [];
  /* Under the plate (12,33) and clear of it (12,27), each in a phase that DOES
   * draw a banner and one that does not. */
  for (const [col, row] of [[12, 33], [12, 34], [12, 27]]) {
    for (const ph of ['play', 'idle', 'settled-win']) {
      const on = park(G.newGame(), col, row);
      const off = park(G.newGame(), -9, -9);
      if (ph === 'play') { on.phase = 'play'; off.phase = 'play'; }
      else if (ph === 'idle') { on.phase = 'idle'; off.phase = 'idle'; }
      else {
        for (const s of [on, off]) {
          s.phase = 'settled';
          s.round.outcome = { won: true, multiplierBps: 20000n, payoutLamports: 2000000000n };
        }
      }
      const da = shot(A, on), db = shot(B, off);
      const cell = V.cell(col, row);
      /* the avatar stands UP off its tile, so sample a box tall enough to hold it */
      const mi = meanInk(da, da, db, cell.cx, cell.cy - 2, 4);
      out.push({ col, row, ph, ink: mi ? mi.slice(0, 3) : null, n: mi ? mi[3] : 0 });
    }
  }
  return out;
});
console.log('\n[C] THE CAST UNDER THE BANNER PLATE — mean ink of the player avatar');
console.log('    tile        phase          mean RGB              px of avatar visible');
cast.forEach((o) => console.log(`    (${o.col},${String(o.row).padStart(2)})   ${o.ph.padEnd(12)}  [${(o.ink || ['-', '-', '-']).join(', ')}]`.padEnd(58) + `  ${o.n}`));

await browser.close();
