/* WHERE is the settled board still moving?
 *
 * The maker's stillness test compared the same state at fixed frame counters
 * and got 0. That proves DETERMINISM, not stillness — anything keyed on a
 * counter that keeps advancing while settled is invisible to it. Mine runs the
 * real rAF clock for a wall-clock second and saw 5 px. Locate them. */
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true, args: ['--no-sandbox'],
});
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
await p.goto(`http://127.0.0.1:${process.argv[2] || '5188'}/`, { waitUntil: 'load' });
await new Promise((r) => setTimeout(r, 600));
const out = await p.evaluate(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  document.getElementById('cta').click();
  await sleep(300);
  const S = SwoobahGame.state();
  const dirs = ['left', 'up', 'right', 'down'];
  for (let k = 0; k < 400 && S.round.phase.kind === 'active'; k++) {
    S.player.wantDir = dirs[k % 4];
    for (let i = 0; i < 20; i++) { SwoobahGame.tick(S); if (S.round.phase.kind !== 'active') break; }
  }
  await sleep(4000);                       // let the death resolve and settle
  const c = document.getElementById('screen'), cc = c.getContext('2d');
  const V = SwoobahGame.VIEW;
  const grab = () => cc.getImageData(0, 0, c.width, c.height).data.slice(0);
  const a = grab(); await sleep(1200); const z = grab();
  let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const i = (y * c.width + x) * 4;
    if (a[i] !== z[i] || a[i + 1] !== z[i + 1] || a[i + 2] !== z[i + 2]) {
      n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  const k = c.width / V.W;
  return { phase: S.round.phase.kind, changed: n,
    deviceBox: n ? [x0, y0, x1, y1] : null,
    logicalBox: n ? [+(x0 / k).toFixed(1), +(y0 / k).toFixed(1), +(x1 / k).toFixed(1), +(y1 / k).toFixed(1)] : null,
    tile: n ? { col: (x0 / k / V.TILE).toFixed(1) + '-' + (x1 / k / V.TILE).toFixed(1),
                row: (y0 / k / V.TILE).toFixed(1) + '-' + (y1 / k / V.TILE).toFixed(1) } : null };
});
await b.close();
console.log(JSON.stringify(out, null, 1));
