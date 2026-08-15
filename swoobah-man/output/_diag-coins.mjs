/* _diag-coins.mjs — DIAGNOSTIC ONLY, read-only on the repo.
 *
 * Question: why do ~14 x-rayed coins at rows 32-33 render essentially black,
 * and why does one at (12,8) render near-white?
 *
 * Method: reproduce _qa-xray.mjs's coin instrument EXACTLY (same K, same
 * coins-on/coins-off ink mask, same 1.2-logical-px half box, same meanInk),
 * but sweep ALL coins on the board rather than the x-rayed subset, and then
 * re-run the identical sweep under four render CONFIGS that differ only in
 * which post-coin pass is present:
 *
 *   base      newGame() as-is                  (phase 'idle' -> banner drawn)
 *   noBanner  phase 'play'                     (drawOverlays draws nothing)
 *   noCast    hunters = [], player off board   (pass 3 draws nothing)
 *   clean     both
 *
 * Whatever recovers is the mechanism. Nothing in js/ is touched: every config
 * is a mutation of the STATE OBJECT the exported render() is handed.
 *
 * Usage: node output/_diag-coins.mjs [port]   (expects node serve.mjs <port>)
 */
import puppeteer from 'puppeteer-core';
import { writeFile } from 'node:fs/promises';

const PORT = process.argv[2] || '5261';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const K = 6;                                        // same as _qa-xray.mjs

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'],
});
const page = await browser.newPage();
page.on('pageerror', (e) => console.error('[page error]', e.message));
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 500));

const res = await page.evaluate((K) => {
  const G = window.SwoobahGame, M = window.SwoobahMaze, V = G.VIEW;
  const W = Math.round(V.W * K), H = Math.round(V.H * K);

  const mk = () => {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    return { c, x: c.getContext('2d', { willReadFrequently: true }) };
  };
  const A = mk(), B = mk();
  const shot = (target, s) => {
    G.__setContextsForTest(target.x, target.c);
    target.x.clearRect(0, 0, W, H);
    G.render(s);
    return target.x.getImageData(0, 0, W, H).data;
  };
  // verbatim from _qa-xray.mjs
  const meanInk = (d, onA, onB, lx, ly, half) => {
    const cx = Math.round(lx * K), cy = Math.round(ly * K), r = Math.round(half * K);
    let R = 0, G2 = 0, B2 = 0, n = 0;
    for (let y = cy - r; y <= cy + r; y++) {
      if (y < 0 || y >= H) continue;
      for (let x = cx - r; x <= cx + r; x++) {
        if (x < 0 || x >= W) continue;
        const i = (y * W + x) * 4;
        if (onA[i] === onB[i] && onA[i + 1] === onB[i + 1] && onA[i + 2] === onB[i + 2]) continue;
        R += d[i]; G2 += d[i + 1]; B2 += d[i + 2]; n++;
      }
    }
    return n ? [R / n, G2 / n, B2 / n, n] : null;
  };
  // mean of the WHOLE box, mask or no mask — what the eye would see there
  const meanBox = (d, lx, ly, half) => {
    const cx = Math.round(lx * K), cy = Math.round(ly * K), r = Math.round(half * K);
    let R = 0, G2 = 0, B2 = 0, n = 0;
    for (let y = cy - r; y <= cy + r; y++) {
      if (y < 0 || y >= H) continue;
      for (let x = cx - r; x <= cx + r; x++) {
        if (x < 0 || x >= W) continue;
        const i = (y * W + x) * 4;
        R += d[i]; G2 += d[i + 1]; B2 += d[i + 2]; n++;
      }
    }
    return n ? [R / n, G2 / n, B2 / n] : null;
  };

  /* every coin on the board, and whether the renderer x-rays it (same
   * re-derivation _qa-xray.mjs uses) */
  const grid0 = M.build();
  const isW = (c, r) => (r < 0 || r >= M.H || c < 0 || c >= M.W) ? false : M.isWall(grid0, c, r);
  const occluded = (col, row) => {
    for (let q = row + 1; q < M.H; q++) {
      if (!isW(col, q)) continue;
      return (V.povY(q) - V.WALL) < V.cell(col, row).cy;
    }
    return false;
  };
  const coins = [];
  for (let r = 0; r < M.H; r++) {
    for (let c = 0; c < M.W; c++) {
      const k = M.key(c, r);
      if (grid0.orbs[k] || grid0.power[k]) {
        coins.push({ c, r, pow: !!grid0.power[k] && !grid0.orbs[k], xray: occluded(c, r) });
      }
    }
  }

  const CONFIGS = {
    base:     (s) => s,
    noBanner: (s) => { s.phase = 'play'; return s; },
    noCast:   (s) => { s.hunters = []; s.player.col = -9; s.player.row = -9;
                       s.player.x = -900; s.player.y = -900; return s; },
    clean:    (s) => { s.phase = 'play'; s.hunters = [];
                       s.player.col = -9; s.player.row = -9;
                       s.player.x = -900; s.player.y = -900; return s; },
  };

  /* WARM THE RASTERISER FIRST. Measured in _diag-nondet.mjs: the FIRST render
   * into a fresh canvas disagrees with every later render of the identical
   * state on 6.2% of pixels (worst 68 levels), and runs 2,3,4 are bit-identical
   * to each other. Taking the baseline shot cold and the comparison shots warm
   * is what put a 22.7 dE noise floor under the first version of this sweep. */
  shot(A, G.newGame()); shot(A, G.newGame());
  shot(B, G.newGame()); shot(B, G.newGame());

  const out = { W, H, K, phases: {}, coins: coins.map((o) => ({ c: o.c, r: o.r, pow: o.pow, xray: o.xray })) };
  for (const name of Object.keys(CONFIGS)) {
    const sA = CONFIGS[name](G.newGame());
    const da = shot(A, sA);
    const sB = CONFIGS[name](G.newGame());
    for (let i = 0; i < sB.grid.orbs.length; i++) { sB.grid.orbs[i] = false; sB.grid.power[i] = false; }
    const db = shot(B, sB);
    out.phases[name] = coins.map((o) => {
      const cell = V.cell(o.c, o.r);
      const mi = meanInk(da, da, db, cell.cx, cell.cy, 1.2);
      const mb = meanBox(da, cell.cx, cell.cy, 1.2);
      return { ink: mi ? [+mi[0].toFixed(1), +mi[1].toFixed(1), +mi[2].toFixed(1)] : null,
               n: mi ? mi[3] : 0,
               box: mb ? [+mb[0].toFixed(1), +mb[1].toFixed(1), +mb[2].toFixed(1)] : null };
    });
  }

  /* THE LOCK PAIR, exactly as the xray builds it, so the reported
   * live->dead numbers are directly comparable. */
  const bare = [];
  for (let r = 0; r < M.H; r++) for (let c = 0; c < M.W; c++) {
    const k = M.key(c, r);
    if (!grid0.orbs[k] && !grid0.power[k] && !isW(c, r)) bare.push([c, r]);
  }
  const sA = G.newGame(); const da = shot(A, sA);
  const sB = G.newGame();
  for (let i = 0; i < sB.grid.orbs.length; i++) { sB.grid.orbs[i] = false; sB.grid.power[i] = false; }
  const db = shot(B, sB);
  const lockA = G.newGame(), lockB = G.newGame();
  const park = bare[0];
  lockB.warden = { col: park[0], row: park[1], x: park[0] * V.TILE + V.TILE / 2, y: park[1] * V.TILE + V.TILE / 2 };
  lockB.deathFrames = 0;
  const dl1 = shot(A, lockA), dl2 = shot(B, lockB);
  out.lock = coins.map((o) => {
    const cell = V.cell(o.c, o.r);
    const a = meanInk(dl1, da, db, cell.cx, cell.cy, 1.2);
    const b = meanInk(dl2, da, db, cell.cx, cell.cy, 1.2);
    return { a: a ? [Math.round(a[0]), Math.round(a[1]), Math.round(a[2])] : null,
             b: b ? [Math.round(b[0]), Math.round(b[1]), Math.round(b[2])] : null,
             n: a ? a[3] : 0 };
  });

  /* the banner plate's own logical box, straight off the exported geometry,
   * plus the projected centre of every coin, so node can test containment
   * without re-deriving the camera. */
  out.banner2 = G.VIEW.banner(2);
  out.banner1 = G.VIEW.banner(1);
  out.cells = coins.map((o) => { const q = V.cell(o.c, o.r); return [+q.cx.toFixed(2), +q.cy.toFixed(2), +q.s.toFixed(4)]; });
  out.COIN_R = V.COIN_R;
  out.hunterDens = M.HUNTERS.map((h) => [h.den.col, h.den.row, h.id]);
  out.gate = [M.GATE.col, M.GATE.row];
  out.tunnels = M.TUNNEL_ROWS;
  return out;
}, K);

const lum = (c) => {
  const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
};
const fmt = (a) => a ? `[${a.map((v) => Math.round(v)).join(',')}]` : 'null';

const n = res.coins.length;
console.log(`board: ${n} coins · ${res.coins.filter((o) => o.xray).length} x-rayed · render ${res.W}x${res.H} @${res.K}x`);
console.log(`banner plate (2 lines, logical): x ${res.banner2.x0.toFixed(2)}..${res.banner2.x1.toFixed(2)}  y ${res.banner2.y0.toFixed(2)}..${res.banner2.y1.toFixed(2)}`);
console.log(`banner plate (1 line , logical): y ${res.banner1.y0.toFixed(2)}..${res.banner1.y1.toFixed(2)}`);
console.log(`hunter dens: ${res.hunterDens.map((h) => `${h[2]}(${h[0]},${h[1]})`).join(' ')}`);

/* the healthy population, from the CLEAN config, is the yardstick */
const clean = res.phases.clean.map((p) => p.ink ? lum(p.ink) : null).filter((v) => v !== null).sort((a, b) => a - b);
const med = clean[Math.floor(clean.length / 2)];
console.log(`clean-config median ink luminance ${med.toFixed(4)}`);

const rows = [];
for (let i = 0; i < n; i++) {
  const o = res.coins[i];
  const b = res.phases.base[i], nb = res.phases.noBanner[i], nc = res.phases.noCast[i], cl = res.phases.clean[i];
  const lb = b.ink ? lum(b.ink) : null, lc = cl.ink ? lum(cl.ink) : null;
  rows.push({ ...o, b, nb, nc, cl, lb, lc, cx: res.cells[i][0], cy: res.cells[i][1],
              lockA: res.lock[i].a, lockB: res.lock[i].b, lockN: res.lock[i].n });
}

const DARK = 0.25, BRIGHT = 4;
const dark = rows.filter((r) => r.lb !== null && r.lc !== null && r.lb < r.lc * DARK);
const bright = rows.filter((r) => r.lb !== null && r.lc !== null && r.lb > r.lc * BRIGHT);
const gone = rows.filter((r) => r.b.ink === null);

console.log(`\n── ANOMALIES vs the clean render (all ${n} coins swept) ─────────────`);
console.log(`  ${dark.length} coins darker than ${DARK}x their clean ink`);
console.log(`  ${bright.length} coins brighter than ${BRIGHT}x`);
console.log(`  ${gone.length} coins with NO ink mask at all (fully covered)`);

const line = (r) => {
  const inPlate = r.cx >= res.banner2.x0 && r.cx <= res.banner2.x1 && r.cy >= res.banner2.y0 && r.cy <= res.banner2.y1;
  const den = res.hunterDens.find((h) => h[0] === r.c && h[1] === r.r);
  return `  (${String(r.c).padStart(2)},${String(r.r).padStart(2)}) ${r.xray ? 'xray' : 'open'}${r.pow ? ' POW' : '    '}` +
    ` base ${fmt(r.b.ink).padEnd(16)} n=${String(r.b.n).padStart(3)}` +
    ` | noBanner ${fmt(r.nb.ink).padEnd(16)} | noCast ${fmt(r.nc.ink).padEnd(16)} | clean ${fmt(r.cl.ink).padEnd(16)}` +
    ` | lock ${fmt(r.lockA)}->${fmt(r.lockB)}` +
    (inPlate ? ' <PLATE>' : '') + (den ? ` <DEN ${den[2]}>` : '');
};

console.log(`\n── DARK ─────────────────────────────────────────────────────────────`);
dark.sort((a, b) => a.r - b.r || a.c - b.c).forEach((r) => console.log(line(r)));
console.log(`\n── BRIGHT ───────────────────────────────────────────────────────────`);
bright.sort((a, b) => a.r - b.r || a.c - b.c).forEach((r) => console.log(line(r)));
if (gone.length) {
  console.log(`\n── NO MASK ──────────────────────────────────────────────────────────`);
  gone.forEach((r) => console.log(line(r)));
}

/* the rows the plate touches, in full, so a partial band cannot hide inside a
 * threshold */
console.log(`\n── ROWS 29-35, EVERY COIN (ratio base/clean luminance) ──────────────`);
rows.filter((r) => r.r >= 29 && r.r <= 35).sort((a, b) => a.r - b.r || a.c - b.c).forEach((r) => {
  const ratio = (r.lb !== null && r.lc) ? (r.lb / r.lc).toFixed(3) : 'n/a';
  const inPlate = r.cx >= res.banner2.x0 && r.cx <= res.banner2.x1 && r.cy >= res.banner2.y0 && r.cy <= res.banner2.y1;
  console.log(`  (${String(r.c).padStart(2)},${r.r}) cx=${r.cx.toFixed(1)} cy=${r.cy.toFixed(1)} base ${fmt(r.b.ink).padEnd(16)} clean ${fmt(r.cl.ink).padEnd(16)} ratio ${ratio}${inPlate ? ' <PLATE>' : ''}`);
});

/* every coin sharing a tile with a hunter den or the player spawn */
console.log(`\n── COINS UNDER A CAST MEMBER'S START TILE ───────────────────────────`);
rows.filter((r) => res.hunterDens.some((h) => h[0] === r.c && h[1] === r.r)).forEach((r) => console.log(line(r)));

await writeFile(new URL('./_diag-coins.json', import.meta.url), JSON.stringify({ res, dark: dark.map((r) => [r.c, r.r]), bright: bright.map((r) => [r.c, r.r]) }, null, 1));
await browser.close();
