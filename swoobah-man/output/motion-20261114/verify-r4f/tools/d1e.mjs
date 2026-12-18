/* D1 e: tab hidden 5 s (virtual clock +5000 ms) then shown, in the middle of a warden approach with sound on.
 * node d1e.mjs <env0|1> <vp> -> ../data/d1e_<env>_<vp>.json ; variants: ctl (never hidden), clean (hide, +5 s, show, normal frames), stale (first frame back carries dt = 5000)
 * Real gesture first (real click on PLAY). hidden is forced through document.hidden + visibilitychange (headless has no real hide). */
import { launch, open, LOOP, realClick, save, sleep } from './lib4f.mjs';
const [, , envS, vp = 'd1280'] = process.argv; const env = envS === '1';
const out = { env, vp, v: {} };
for (const variant of ['ctl', 'clean', 'stale', 'clean_mid', 'stale_mid']) {
  const b = await launch(); const p = await open(b, { virtual: true, env, vp });
  await p.evaluate(() => __seed(19)); await realClick(p, '#go');
  const mid = /mid/.test(variant);   // hide mid-withdraw instead of mid-approach
  await p.evaluate(LOOP, 3000, mid ? "r.st==='withdraw'" : "r.st==='approach'&&(window.__ap=(window.__ap||0)+1)>=6");
  const pre = await p.evaluate(() => ({ f: __f, st: SwoobahXLPlay.__play().hunter && SwoobahXLPlay.__play().hunter.stage, t: SwoobahXLPlay.__play().hunter && Math.round(SwoobahXLPlay.__play().hunter.t), pl: __pl.length, ctx: __ac.ctxs.map((c) => c.state), made: __ac.n, cues: SwoobahXLPlay.cues() }));
  let hid = null;
  if (variant !== 'ctl') {
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await sleep(400); hid = await p.evaluate(() => ({ ctx: __ac.ctxs.map((c) => c.state), pl: __pl.length }));
    await p.evaluate(() => __vt(5000)); await sleep(1200);   // 5 s of virtual time (no frames run while hidden), real wait only for ctx.suspend to settle
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
    await sleep(300);
  }
  const f1 = await p.evaluate((stale) => { window.__plStart = __pl.length; const c0 = Object.assign({}, SwoobahXLPlay.cues()); const ac0 = __ac.osc + __ac.buf; if (stale) { __f++; __runRaf(5000); } const c1 = Object.assign({}, SwoobahXLPlay.cues());
    return { f: __f, dc: Object.keys(c0).filter((k) => c1[k] !== c0[k]).map((k) => k + '+' + (c1[k] - c0[k])), voicesInFirstFrame: __ac.osc + __ac.buf - ac0 }; }, /stale/.test(variant));
  const rows = await p.evaluate(LOOP, 40);
  const pl = await p.evaluate(() => __pl.slice(window.__plStart)), post = await p.evaluate(() => ({ ctx: __ac.ctxs.map((c) => c.state), made: __ac.n, cues: SwoobahXLPlay.cues() }));
  const by = {}; pl.forEach((e) => { const k = e[0] - f1.f; by[k] = by[k] || {}; by[k][e[1]] = (by[k][e[1]] || 0) + 1; });
  out.v[variant] = { pre, hid, post, firstFrame: f1.f, staleFrameCueRises: f1.dc, staleFrameVoices: f1.voicesInFirstFrame, playsByFrameOffset: by, plays: pl.map((e) => [e[0] - f1.f, e[1]]), stageAfter: rows.slice(0, 6).map((r) => r[1]), msgs: p.__msgs.filter((m) => !/favicon/.test(m[2])), pe: p.__errs };
  console.log(variant, 'pre', JSON.stringify(pre.st), pre.t, 'hid', JSON.stringify(hid), 'plays after', pl.length, JSON.stringify(by).slice(0, 300), 'ctx', JSON.stringify(post.ctx), 'made', post.made);
  await b.close();
}
save(`d1e_${env ? 'env' : 'def'}_${vp}.json`, out);
