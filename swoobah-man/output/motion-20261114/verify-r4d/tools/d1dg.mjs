/* D1 d,f,g data: full rounds with sound on (real click on PLAY = the gesture), per-frame cue counters + play log.
 * node d1dg.mjs <env0|1> <vp> -> ../data/d1dg_<env>_<vp>.json   rounds: seeds 1 (real catch), 19, 15 (fake warden), 19/15 with cash-out bot */
import { launch, open, LOOP, realClick, save } from './lib4d.mjs';
const [, , envS, vp = 'd1280'] = process.argv; const env = envS === '1';
const LONG = "r.ph==='settled'&&(window.__s0=window.__s0||r.f)&&r.f-window.__s0>400";
const out = { env, vp, rounds: {} };
const CASES = [['s1_catch', 1, 'x', 0], ['s19_fake', 19, 'x', 0], ['s15_fake', 15, 'x', 0], ['s19_cash', 19, 'cash', 12], ['s15_cash', 15, 'cash', 12], ['s2_cash', 2, 'cash', 12], ['s8_cash', 8, 'cash', 12]];
for (const [name, seed, mode, after] of CASES) {
  const b = await launch(); const p = await open(b, { virtual: true, env, vp });
  await p.evaluate((m, a) => { __bot.mode = m; __bot.cashAfterDots = a; }, mode, after);
  await p.evaluate((s) => __seed(s), seed);
  const f0 = await p.evaluate(() => __f);
  await realClick(p, '#go');
  const rows = await p.evaluate(LOOP, 3200, LONG);
  const pl = await p.evaluate(() => __pl);
  const ac = await p.evaluate(() => ({ n: __ac.n, osc: __ac.osc, buf: __ac.buf }));
  out.rounds[name] = { seed, mode, f0, rows, pl, ac, errs: p.__msgs.filter((m) => !/favicon/.test(m[2])), pe: p.__errs };
  console.log(name, 'frames', rows.length, 'plays', pl.length, 'last phase', rows[rows.length - 1][2], 'ac', JSON.stringify(ac));
  await b.close();
}
save(`d1dg_${env ? 'env' : 'def'}_${vp}.json`, out);
