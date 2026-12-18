/* D1 e, second form: the page keeps running frames while hidden (worst case: a tab that stays alive), cue counters rise, poll must swallow them.
 * node d1e2.mjs <env0|1> <vp> -> ../data/d1e2_<env>_<vp>.json */
import { launch, open, LOOP, realClick, save, sleep } from './lib4d.mjs';
const [, , envS, vp = 'd1280'] = process.argv; const env = envS === '1';
const out = { env, vp, v: {} };
for (const variant of ['hid_frames', 'ctl_same_frames']) {
  const b = await launch(); const p = await open(b, { virtual: true, env, vp });
  await p.evaluate(() => __seed(19)); await realClick(p, '#go');
  await p.evaluate(LOOP, 3000, "r.st==='approach'&&(window.__ap=(window.__ap||0)+1)>=6");
  const hide = variant === 'hid_frames';
  if (hide) { await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }); await sleep(400); }
  const c0 = await p.evaluate(() => ({ pl: __pl.length, cues: Object.assign({}, SwoobahXLPlay.cues()), f: __f }));
  await p.evaluate(LOOP, 160);   // 160 frames run (hidden or not)
  const c1 = await p.evaluate(() => ({ pl: __pl.length, cues: Object.assign({}, SwoobahXLPlay.cues()), f: __f }));
  if (hide) { await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); }); await sleep(400); }
  const rows = await p.evaluate(LOOP, 3);
  const c2 = await p.evaluate(() => ({ pl: __pl.length, f: __f, ctx: __ac.ctxs.map((c) => c.state), made: __ac.n, plays: __pl.slice().map((e) => [e[0], e[1]]) }));
  const rises = {}; Object.keys(c1.cues).forEach((k) => { if (c1.cues[k] !== c0.cues[k]) rises[k] = c1.cues[k] - c0.cues[k]; });
  const playsDuring = c2.plays.filter((e) => e[0] > c0.f && e[0] <= c1.f);
  const playsAfter = c2.plays.filter((e) => e[0] > c1.f);
  out.v[variant] = { framesRun: c1.f - c0.f, cueRisesDuringWindow: rises, playsDuringWindow: playsDuring.length, playsDuringWindowList: playsDuring.slice(0, 12), playsInFirst3FramesBack: playsAfter, ctx: c2.ctx, made: c2.made, msgs: p.__msgs.filter((m) => !/favicon/.test(m[2])).length, pe: p.__errs.length };
  console.log(variant, JSON.stringify(out.v[variant]));
  await b.close();
}
save(`d1e2_${env ? 'env' : 'def'}_${vp}.json`, out);
