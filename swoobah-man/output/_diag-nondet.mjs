/* _diag-nondet.mjs — DIAGNOSTIC ONLY, read-only.
 * Two renders of an identical state disagree on 6.2% of pixels. WHERE, and is
 * it stable after a warm-up? Maps the disagreement onto the board's own tiles
 * so the answer is a place, not a percentage.
 */
import puppeteer from 'puppeteer-core';
const PORT = process.argv[2] || '5261';
const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox', '--force-color-profile=srgb'],
});
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 1500));
await page.evaluate(() => document.fonts.ready);

const out = await page.evaluate(() => {
  const G = window.SwoobahGame, V = G.VIEW, K = 6;
  const W = Math.round(V.W * K), H = Math.round(V.H * K);
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H;
                     return { c, x: c.getContext('2d', { willReadFrequently: true }) }; };
  const A = mk();
  const shot = (s) => { G.__setContextsForTest(A.x, A.c); A.x.clearRect(0, 0, W, H); G.render(s);
                        return A.x.getImageData(0, 0, W, H).data; };
  const st = () => { const s = G.newGame(); s.phase = 'play'; return s; };
  const runs = [shot(st()), shot(st()), shot(st()), shot(st())];
  const worstMap = new Float32Array(W * H);
  for (let r = 1; r < runs.length; r++) {
    for (let i = 0, p = 0; i < runs[0].length; i += 4, p++) {
      const e = Math.max(Math.abs(runs[0][i] - runs[r][i]), Math.abs(runs[0][i + 1] - runs[r][i + 1]),
                         Math.abs(runs[0][i + 2] - runs[r][i + 2]));
      if (e > worstMap[p]) worstMap[p] = e;
    }
  }
  /* which PAIRS agree? if only run 0 is odd, it is a warm-up artefact */
  const pair = (a, b) => { let n = 0; for (let i = 0; i < runs[a].length; i += 4) {
      if (Math.max(Math.abs(runs[a][i] - runs[b][i]), Math.abs(runs[a][i + 1] - runs[b][i + 1]),
                   Math.abs(runs[a][i + 2] - runs[b][i + 2])) > 8) n++; } return n; };
  /* bucket the >32-level disagreements by tile */
  const M = window.SwoobahMaze, tiles = {};
  for (let p = 0; p < worstMap.length; p++) {
    if (worstMap[p] <= 32) continue;
    const x = (p % W) / K, y = Math.floor(p / W) / K;
    let best = null;
    for (let r = 0; r < M.H; r++) { if (V.povY(r) <= y && y < V.povY(r + 1)) { best = r; break; } }
    if (best === null) continue;
    const s = V.povS(best + 0.5);
    const col = Math.floor((x - (V.povX(0, best + 0.5))) / (V.TILE * s));
    const k = col + ',' + best;
    tiles[k] = (tiles[k] || 0) + 1;
  }
  const top = Object.entries(tiles).sort((a, b) => b[1] - a[1]).slice(0, 20);
  return { W, H, pairs: { '0v1': pair(0, 1), '0v2': pair(0, 2), '1v2': pair(1, 2), '2v3': pair(2, 3) }, top,
           tilesTouched: Object.keys(tiles).length };
});
console.log('pixels differing by >8 levels between runs of the IDENTICAL state:');
Object.entries(out.pairs).forEach(([k, v]) => console.log(`  run ${k}: ${v} px`));
console.log(`tiles carrying a >32-level disagreement: ${out.tilesTouched}`);
console.log('worst tiles:', out.top.map(([k, v]) => `${k}=${v}`).join('  '));
await browser.close();
