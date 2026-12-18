/* D6: what the sound does under prefers-reduced-motion: reduce. Same seeded round with and without; play logs compared. node d6.mjs -> ../data/d6.json */
import { launch, open, LOOP, realClick, save } from './lib4d.mjs';
const R = {};
const LONG = "r.ph==='settled'&&(window.__s0=window.__s0||r.f)&&r.f-window.__s0>200";
for (const env of [false, true]) for (const [name, seed, mode, after] of [['catch', 1, 'x', 0], ['cash', 19, 'cash', 12]]) {
  const res = {};
  for (const rm of [false, true]) {
    const b = await launch(); const p = await open(b, { virtual: true, env, vp: 'd1280', rm });
    const mm = await p.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
    await p.evaluate((m, a, s) => { __bot.mode = m; __bot.cashAfterDots = a; __seed(s); }, mode, after, seed);
    await realClick(p, '#go');
    const rows = await p.evaluate(LOOP, 2400, LONG);
    const pl = await p.evaluate(() => __pl.map((e) => [e[0], e[1]]));
    const info = await p.evaluate(() => ({ made: __ac.n, state: __ac.ctxs.map((c) => c.state), on: SwoobahXLSfx.on(), aria: document.getElementById('sfxbtn').getAttribute('aria-pressed'), imp: SwoobahXLPlay.__imp ? SwoobahXLPlay.__imp() : null }));
    res[rm ? 'rm' : 'norm'] = { mm, frames: rows.length, plays: pl.length, made: info.made, state: info.state, on: info.on, aria: info.aria, log: pl, msgs: p.__msgs.filter((m) => !/favicon/.test(m[2])).length };
    await b.close();
  }
  const a = res.norm, c = res.rm;
  R[`${env ? 'env' : 'def'}_${name}`] = { normMatch: a.mm, rmMatch: c.mm, framesN: a.frames, framesRM: c.frames, playsN: a.plays, playsRM: c.plays, identical: JSON.stringify(a.log) === JSON.stringify(c.log), madeN: a.made, madeRM: c.made, stateRM: c.state, onRM: c.on, ariaRM: c.aria };
  console.log(env ? 'env' : 'def', name, JSON.stringify(R[`${env ? 'env' : 'def'}_${name}`]));
}
save('d6.json', R);
