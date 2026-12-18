/* D5: console through a full round, REAL rAF and REAL clock (the page's own loop), sound on, bot-driven (INSTALL bot called every 30 ms real time).
 * node d5.mjs <env0|1> <vp> <catch|cash> -> ../data/d5_<env>_<vp>_<kind>.json   catch = seed 1 bot never cashes; cash = seed 19 bot cashes after 12 dots */
import { launch, open, realClick, save, sleep, INSTALL } from './lib4f.mjs';
const [, , envS, vp, kind] = process.argv; const env = envS === '1';
const b = await launch(); const p = await open(b, { env, vp, seed: true });
await p.evaluate(INSTALL); await p.evaluate(() => __wrapSfx());
await p.evaluate((k) => { __bot.mode = k === 'cash' ? 'cash' : 'x'; __bot.cashAfterDots = 12; __seed(k === 'cash' ? 19 : 1); window.__tm = setInterval(() => { try { __bot.decide(); } catch (e) { window.__boterr = String(e); } }, 30); }, kind);
// the sound switch and N once each before the round (a real use), then PLAY by a real click
await realClick(p, '#sfxbtn'); await realClick(p, '#sfxbtn'); await p.keyboard.press('n'); await p.keyboard.press('n');
await realClick(p, '#go');
let end = null, t0 = Date.now(), settledAt = null, last = null;
while (Date.now() - t0 < 120000) {
  await sleep(500);
  last = await p.evaluate(() => ({ ph: SwoobahXLPlay.roundState().phase.kind, ba: document.getElementById('banner').textContent, hun: (SwoobahXLPlay.__play().hunter || {}).stage || '', eat: SwoobahXLPlay.__play().eatCalls }));
  if (last.ph === 'settled' && settledAt === null) settledAt = Date.now();
  if (settledAt && Date.now() - settledAt > 4000) { end = last; break; }
}
const o = await p.evaluate(() => ({ made: __ac.n, ctx: __ac.ctxs.map((c) => c.state), plays: __pl.length, osc: __ac.osc, buf: __ac.buf, bot: window.__boterr || null, cues: SwoobahXLPlay.cues(), banner: document.getElementById('banner').textContent }));
const res = { env, vp, kind, secs: Math.round((Date.now() - t0) / 100) / 10, ended: !!end, last, ...o, msgs: p.__msgs, pe: p.__errs, failed: p.__fail };
save(`d5_${env ? 'env' : 'def'}_${vp}_${kind}.json`, res);
const bad = res.msgs.filter((m) => !/favicon/.test(m[2]) && !/favicon/.test(m[1]));
console.log(`${env ? 'env' : 'def'} ${vp} ${kind}: secs ${res.secs} ended ${res.ended} banner "${o.banner}" plays ${o.plays} made ${o.made} ctx ${o.ctx} cues ${JSON.stringify(o.cues)} msgs ${res.msgs.length} nonFavicon ${bad.length} ${JSON.stringify(bad)} pageerrors ${res.pe.length} failedReq ${JSON.stringify(res.failed.filter((u) => !/favicon/.test(u)))}`);
await b.close();
