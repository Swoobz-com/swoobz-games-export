/* G3: no queued cues on a context that is not running. Virtual clock (vc.js), seeded round, real PLAY click = the first gesture.
 * TAG=new|old node g3.mjs [env0|1] [vp] -> ../data/<TAG>/g3_<env>_<vp>.json
 * Every oscillator / buffer-source start() is logged with the frame and the context state at the call. A start() made while the
 * context is suspended is scheduled at its frozen currentTime, so it sounds the moment the context resumes: that is the backlog. */
import { launch, open, LOOP, realClick, save } from './lib4d.mjs';
const [, , envS = '0', vp = 'd1280'] = process.argv; const env = envS === '1';
const b = await launch(); const p = await open(b, { virtual: true, env, vp });
await p.evaluate(() => {
  window.__ss = [];
  for (const C of [OscillatorNode, AudioBufferSourceNode]) { const s = C.prototype.start; C.prototype.start = function () { window.__ss.push([window.__f, this.context.state]); return s.apply(this, arguments); }; }
  __bot.mode = 'x'; __seed(19);
});
const rises = (rows) => rows.filter((r, i) => i && r[3] !== rows[i - 1][3]).length;
await realClick(p, '#go');
const A = await p.evaluate(LOOP, 60);
const first = await p.evaluate(() => ({ made: __ac.n, state: __ac.ctxs[0] && __ac.ctxs[0].state, plays: __pl.slice(0, 3), ss0: __ss.slice(0, 4) }));
const sus = await p.evaluate(async () => { await __ac.ctxs[0].suspend(); return { state: __ac.ctxs[0].state, f: __f, ss: __ss.length, pl: __pl.length }; });
const B = await p.evaluate(LOOP, 120);   // 120 frames x 16.667 ms = 2 s virtual time, suspended
const mid = await p.evaluate((f0) => ({ state: __ac.ctxs[0].state, startsSuspended: __ss.filter((x) => x[1] !== 'running' && x[0] >= f0).length, plays: __pl.filter((x) => x[0] >= f0).length, names: __pl.filter((x) => x[0] >= f0).map((x) => x[1]) }), sus.f);
const res = await p.evaluate(async () => { await __ac.ctxs[0].resume(); return { state: __ac.ctxs[0].state, f: __f, ss: __ss.length }; });
const C1 = await p.evaluate(LOOP, 1);
const one = await p.evaluate((f) => ({ startsInFrame: __ss.filter((x) => x[0] === f).length, playsInFrame: __pl.filter((x) => x[0] === f).map((x) => x[1]) }), res.f);
const D = await p.evaluate(LOOP, 90);
const after = await p.evaluate((f) => ({ plays: __pl.filter((x) => x[0] > f).length, state: __ac.ctxs[0].state }), res.f);
const out = {
  env, vp, firstGesture: first, risesBeforeSuspend: rises(A),
  suspended: { at: sus.f, state: sus.state, frames: B.length, cueRises: rises([A[A.length - 1], ...B]), startsWhileSuspended: mid.startsSuspended, playsWhileSuspended: mid.plays, playNames: [...new Set(mid.names)] },
  resume: { at: res.f, state: res.state, firstFrameCueRises: rises([B[B.length - 1], ...C1]), firstFrameStarts: one.startsInFrame, firstFramePlays: one.playsInFrame, backlogSoundingAtResume: mid.startsSuspended },
  afterResume: { frames: D.length, cueRises: rises([C1[0], ...D]), plays: after.plays, state: after.state },
  pe: p.__errs,
};
save(`g3_${env ? 'env' : 'def'}_${vp}.json`, out);
console.log(JSON.stringify(out));
await b.close();
