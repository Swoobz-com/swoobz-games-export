/* _diag-instrument.mjs — DIAGNOSTIC ONLY, read-only.
 * Is the instrument itself clean? Render the IDENTICAL state twice into the
 * same canvas, and twice into two different canvases, and count what "changed".
 * Anything that moves here is the floor under every number this session quotes.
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
  const G = window.SwoobahGame, V = G.VIEW, K = 6;
  const W = Math.round(V.W * K), H = Math.round(V.H * K);
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H;
                     return { c, x: c.getContext('2d', { willReadFrequently: true }) }; };
  const A = mk(), B = mk();
  const shot = (t, s) => { G.__setContextsForTest(t.x, t.c); t.x.clearRect(0, 0, W, H); G.render(s);
                           return t.x.getImageData(0, 0, W, H).data; };
  const st = () => { const s = G.newGame(); s.phase = 'play'; return s; };
  const diff = (d1, d2, T) => {
    let n = 0, worst = 0;
    for (let i = 0; i < d1.length; i += 4) {
      const e = Math.max(Math.abs(d1[i] - d2[i]), Math.abs(d1[i + 1] - d2[i + 1]), Math.abs(d1[i + 2] - d2[i + 2]));
      if (e > T) n++;
      if (e > worst) worst = e;
    }
    return { n, worst, pct: +(100 * n / (d1.length / 4)).toFixed(3) };
  };
  const a1 = shot(A, st()), a2 = shot(A, st());     // same canvas, twice
  const b1 = shot(B, st());                          // other canvas, same state
  return {
    total: W * H,
    sameCanvas0: diff(a1, a2, 0), sameCanvas8: diff(a1, a2, 8),
    crossCanvas0: diff(a1, b1, 0), crossCanvas8: diff(a1, b1, 8), crossCanvas32: diff(a1, b1, 32),
  };
});
console.log(`canvas is ${out.total} px`);
console.log(`SAME canvas, identical state : >0 levels ${out.sameCanvas0.n} px (${out.sameCanvas0.pct}%) worst ${out.sameCanvas0.worst} · >8 levels ${out.sameCanvas8.n}`);
console.log(`TWO canvases, identical state: >0 levels ${out.crossCanvas0.n} px (${out.crossCanvas0.pct}%) worst ${out.crossCanvas0.worst} · >8 levels ${out.crossCanvas8.n} (${out.crossCanvas8.pct}%) · >32 levels ${out.crossCanvas32.n}`);
await browser.close();
