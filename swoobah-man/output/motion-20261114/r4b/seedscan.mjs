// helper: find seeds whose bot round ends in a catch (bot never cashes). node seedscan.mjs from to
import { launch, open, RUN, click } from './lib.mjs';
const [, , a, z] = process.argv;
const b = await launch();
for (let s = +a; s <= +z; s++) {
  const p = await open(b, { manual: true, env: false, seed: s });
  await p.evaluate(() => { window.__bot.mode = 'cash'; window.__bot.cashAfterDots = 1e9; window.__runRaf(16.667); });
  await click(p, '#go');
  const f = await p.evaluate(RUN, 9000, "const h=P.__play().hunter; return !!(h && h.stage==='caught');");
  const r = await p.evaluate(() => ({ banner: window.SwoobahXLPlay.banner(), rise: window.__RISE.reduce((o, [, k]) => ((o[k] = (o[k] || 0) + 1), o), {}) }));
  console.log('seed', s, 'frames', f, JSON.stringify(r));
  await p.close();
}
await b.close();
