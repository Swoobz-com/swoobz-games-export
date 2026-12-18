/* F2c: real taps on the 8 border points at inset 2 px (new files), both pages, 360x640 and 390x844. Each tap must toggle the switch. */
import { launch, open, save, sleep } from './lib4f.mjs';
const R = {};
for (const env of [false, true]) for (const vp of ['p360', 'p390']) {
  const b = await launch(); const p = await open(b, { env, vp }); await p.waitForFunction('!document.getElementById("sfxbtn").hidden'); await sleep(400);
  const r = await p.evaluate(() => { const q = document.getElementById('sfxbtn').getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom]; });
  const i = 2, xs = [r[0] + i, (r[0] + r[2]) / 2, r[2] - i], ys = [r[1] + i, (r[1] + r[3]) / 2, r[3] - i], res = [];
  for (const y of ys) for (const x of xs) { if (x === xs[1] && y === ys[1]) continue;
    const before = await p.evaluate(() => SwoobahXLSfx.on()); await p.touchscreen.tap(x, y); await sleep(120); const after = await p.evaluate(() => SwoobahXLSfx.on()); res.push([+x.toFixed(2), +y.toFixed(2), before !== after]); }
  R[(env ? 'env' : 'def') + '_' + vp] = { rect: r.map((v) => +v.toFixed(2)), taps: res, hit: res.filter((t) => t[2]).length + '/' + res.length };
  console.log((env ? 'env' : 'def') + '_' + vp, JSON.stringify(R[(env ? 'env' : 'def') + '_' + vp]));
  await b.close();
}
save('f2c.json', R);
