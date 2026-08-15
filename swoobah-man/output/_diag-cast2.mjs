/* _diag-cast2.mjs — DIAGNOSTIC ONLY, read-only.
 * WHERE does each cast member's silhouette actually land? One member at a time,
 * diffed against an empty cast over the WHOLE canvas (no clamped box that can
 * lie about the reach), reported as an offset from its own tile's projected
 * centre in tile units.
 */
import puppeteer from 'puppeteer-core';
const PORT = process.argv[2] || '5261';
const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'],
});
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 400));

const out = await page.evaluate(() => {
  const G = window.SwoobahGame, M = window.SwoobahMaze, V = G.VIEW, K = 6;
  const W = Math.round(V.W * K), H = Math.round(V.H * K);
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H;
                     return { c, x: c.getContext('2d', { willReadFrequently: true }) }; };
  const A = mk(), B = mk();
  const shot = (t, s) => { G.__setContextsForTest(t.x, t.c); t.x.clearRect(0, 0, W, H); G.render(s);
                           return t.x.getImageData(0, 0, W, H).data; };
  const bare = () => { const s = G.newGame(); s.phase = 'play'; s.hunters = [];
                       s.player.col = -9; s.player.row = -9; s.player.x = -900; s.player.y = -900; return s; };
  /* warm both rasterisers — see _diag-nondet.mjs: run 0 is not reproducible */
  shot(A, bare()); shot(A, bare()); shot(B, bare()); shot(B, bare());
  const db = shot(B, bare());
  const res = [];
  const ids = M.HUNTERS.map((h) => h.id);
  for (const id of ids.concat(['player'])) {
    const s = bare();
    if (id === 'player') { const p = G.newGame().player; s.player = p; }
    else { const full = G.newGame(); s.hunters = full.hunters.filter((h) => h.id === id); }
    const da = shot(A, s);
    const who = id === 'player' ? { c: s.player.col, r: s.player.row } : { c: s.hunters[0].col, r: s.hunters[0].row };
    /* THRESHOLD 8, not "any difference". Two canvases rasterising the same
     * linear gradient dither differently gives 1-level noise over the whole
     * board — the first run of this probe read ~100k "changed" pixels for every
     * member and a bounding box the size of the canvas, which is the dither,
     * not a silhouette. A cast pixel is opaque ink over floor; it moves far
     * more than 8 levels. */
    let mnx = 1e9, mny = 1e9, mxx = -1e9, mxy = -1e9, n = 0;
    const T = 3;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      if (Math.abs(da[i] - db[i]) <= T && Math.abs(da[i + 1] - db[i + 1]) <= T &&
          Math.abs(da[i + 2] - db[i + 2]) <= T) continue;
      n++; if (x < mnx) mnx = x; if (x > mxx) mxx = x; if (y < mny) mny = y; if (y > mxy) mxy = y;
    }
    const cell = V.cell(who.c, who.r);
    const tw = V.TILE * cell.s, th = V.povY(who.r + 1) - V.povY(who.r);
    res.push({ id, c: who.c, r: who.r, n,
      up: +((cell.cy - mny / K) / th).toFixed(2), down: +((mxy / K - cell.cy) / th).toFixed(2),
      left: +((cell.cx - mnx / K) / tw).toFixed(2), right: +((mxx / K - cell.cx) / tw).toFixed(2) });
  }
  return res;
});
console.log('reach of each cast silhouette from its own tile centre, IN TILES (rows up / rows down / cols l / cols r)');
out.forEach((m) => console.log(`  ${m.id.padEnd(9)} (${String(m.c).padStart(2)},${String(m.r).padStart(2)})  ${String(m.n).padStart(6)} px   up ${String(m.up).padStart(5)}  down ${String(m.down).padStart(5)}  left ${String(m.left).padStart(5)}  right ${String(m.right).padStart(5)}`));
await browser.close();
