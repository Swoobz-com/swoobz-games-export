// r4c T4: with the REAL counters, does any cue rise (and play) between `caught` / `cashout` and the next `commit`?
// Plays a round with the r4b bot (seeded crypto), then keeps the page's own tick running POST frames with no input
// (ghosts keep moving), then presses PLAY again and runs to the next commit. Logs every rise and every play.
// node probe_t4.mjs <tag> <seed:cash|bust,...>   (ENV=0 default page)
import { launch, open, RUN, click, save } from './lib.mjs';
const ENV = process.env.ENV !== '0', POST = +(process.env.POST || 3600);
const [, , tag = 'x', list = '4242:cash,5:bust,6:bust,11:cash,23:bust'] = process.argv;
const b = await launch();
const out = { env: ENV, post: POST, runs: {} };
for (const it of list.split(',')) {
  const [seed, mode] = it.split(':');
  const p = await open(b, { manual: true, env: ENV, seed: +seed, standin: false });
  await p.evaluate((mode) => {
    window.__bot.mode = 'cash'; window.__bot.cashAfterDots = mode === 'cash' ? 30 : 1e9;
    const X = window.SwoobahXLSfx;
    for (const k of Object.keys(X)) if (/^play/.test(k)) { const f = X[k]; X[k] = function () { window.__AC.log.push([window.__AC.frame, 'cue', k]); return f.apply(this, arguments); }; }
  }, mode);
  await p.evaluate(() => window.__runRaf(16.667));
  await click(p, '#go');
  await p.evaluate(async () => { await window.__AC.ctx.suspend(); window.__AC.log.length = 0; window.__RISE.length = 0; window.__HT.length = 0; window.__AC.frame = 0; });
  const f1 = await p.evaluate(RUN, 30000, "return P.roundState().phase.kind==='settled';");
  // POST frames, no bot, no input: only the page tick (ghosts, drift, warden tail)
  const f2 = await p.evaluate(async (n) => { for (let i = 0; i < n; i++) { if (i % 40 === 0) await new Promise((r) => setTimeout(r, 4)); window.__AC.frame++; window.__runRaf(16.667); window.__realRise(); } return n; }, POST);
  // next round: PLAY, then 60 frames
  await click(p, '#go');
  const f3 = await p.evaluate(async () => { for (let i = 0; i < 60; i++) { window.__AC.frame++; window.__runRaf(16.667); window.__realRise(); } return 60; });
  const r = await p.evaluate(() => ({ rise: window.__RISE.map((e) => [e[0], e[1]]), cues: window.__AC.log.filter((e) => e[1] === 'cue').map((e) => [e[0], e[2]]), banner: window.SwoobahXLPlay.banner() }));
  const end = r.rise.find((e) => e[1] === 'caught' || e[1] === 'cashout');
  const nextCommit = end ? r.rise.find((e) => e[1] === 'commit' && e[0] > end[0]) : null;
  const lo = end ? end[0] : -1, hi = nextCommit ? nextCommit[0] : 1e9;
  const between = r.rise.filter((e) => e[0] > lo && e[0] < hi), played = r.cues.filter((e) => e[0] > lo && e[0] < hi);
  const sameFrame = end ? r.cues.filter((e) => e[0] === lo) : [];
  out.runs[it] = { frames: [f1, f2, f3], banner: r.banner, end, nextCommit, risesBetween: between, playedBetween: played, playedOnEndFrame: sameFrame, errs: p.__errs,
    afterCommit: r.cues.filter((e) => e[0] >= hi).slice(0, 6) };
  console.log(it, JSON.stringify({ end, nextCommit, nRises: between.length, nPlayed: played.length, played: played.slice(0, 12), onEnd: sameFrame, afterCommit: out.runs[it].afterCommit, errs: p.__errs.length }));
  await p.close();
}
save('t4_' + tag + (ENV ? '_env' : '_def') + '.json', out);
await b.close();
