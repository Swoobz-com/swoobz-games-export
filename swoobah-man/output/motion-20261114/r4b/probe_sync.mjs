// The poll rules, driven directly with a hand-held counter object (TEST-ONLY stand-in):
// missing P.cues -> nothing, no throw; one play per cue per frame; frame > 250 ms or hidden page -> counters
// synced, no backlog; context suspended while hidden; switch off -> silent and synced; a catch frame plays the
// catch alone; and no allocation in a poll (precise heap, 200,000 polls). node probe_sync.mjs
import { launch, open, sleep, save } from './lib.mjs';
const b = await launch(['--js-flags=--expose-gc', '--enable-precise-memory-info']);
const p = await open(b, { manual: true, env: false, standin: false });
const bb = await (await p.$('#screen')).boundingBox();
await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);   // gesture: the context is born
await sleep(300);
const r = await p.evaluate(async () => {
  const P = window.SwoobahXLPlay, X = window.SwoobahXLSfx, A = window.__AC, out = {};
  const plays = [];
  for (const k of Object.keys(X)) if (/^play/.test(k)) { const f = X[k]; X[k] = function () { plays.push(k); return f.apply(this, arguments); }; }
  const n = () => { const c = plays.slice(); plays.length = 0; return c; };
  out.ctxState0 = A.ctx.state;
  delete P.cues;
  let threw = null; try { X.poll(16); X.poll(16); } catch (e) { threw = String(e); }
  out.missingCues = { threw, plays: n() };
  const C = { commit: 0, dot: 5, power: 0, rope: 0, ropeLive: 0, cashout: 0, strike: 0, step: 0, search: 0, lunge: 0, caught: 0, withdraw: 0 };
  P.cues = () => C;
  X.poll(16); out.firstPollIsBaseline = n();
  C.dot += 3; X.poll(16); out.dotPlus3OneFrame = n();
  C.dot += 1; C.strike += 1; X.poll(300); out.longFrame300 = n(); X.poll(16); out.afterLongFrame = n();
  C.dot += 1; X.poll(250); out.frame250 = n();
  // hidden page
  let hidden = true;
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  document.dispatchEvent(new Event('visibilitychange')); await new Promise((r) => setTimeout(r, 200));
  out.stateWhileHidden = A.ctx.state;
  C.step += 2; C.cashout += 1; X.poll(16); out.pollWhileHidden = n();
  hidden = false; document.dispatchEvent(new Event('visibilitychange')); await new Promise((r) => setTimeout(r, 200));
  out.stateAfterVisible = A.ctx.state;
  X.poll(16); out.afterVisible = n();
  // switch off / on
  X.toggle(); C.dot += 1; X.poll(16); out.whileOff = n(); out.stateOff = A.ctx.state;
  X.toggle(); X.poll(16); out.afterOnNoBacklog = n();
  C.dot += 1; X.poll(16); out.afterOnDot = n();
  // a catch frame plays the catch alone
  C.caught += 1; C.dot += 1; C.step += 1; C.withdraw += 1; X.poll(16); out.catchFrame = n();
  // every cue once, one frame each
  for (const k of Object.keys(C)) { C[k] += 1; X.poll(16); }
  out.eachOnce = n();
  // allocation: 200,000 polls with no rise vs 200,000 empty loop turns
  const heap = () => { window.gc(); window.gc(); return performance.memory.usedJSHeapSize; };
  const h0 = heap(); for (let i = 0; i < 200000; i++) X.poll(16); const h1 = heap();
  for (let i = 0; i < 200000; i++); const h2 = heap();
  // per-poll allocation without gc in between: young-gen growth across 200,000 polls
  const g0 = performance.memory.usedJSHeapSize; for (let i = 0; i < 200000; i++) X.poll(16); const g1 = performance.memory.usedJSHeapSize;
  out.heap = { afterGcDeltaPolls: h1 - h0, afterGcDeltaEmpty: h2 - h1, noGcGrowthOver200kPolls: g1 - g0, bytesPerPoll: (g1 - g0) / 200000 };
  out.made = A.made;
  return out;
});
r.errs = p.__errs; r.warns = p.__warns;
console.log(JSON.stringify(r, null, 1));
save('probe_sync.json', r);
await b.close();
