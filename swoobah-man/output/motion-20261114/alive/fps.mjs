// real-time frame-time probe: node fps.mjs <label> <w> <h> <dpr> <mobile0|1> <cpuRate> [rounds]
import { launch, open, sleep } from './lib.mjs';
import fs from 'node:fs';
const [, , label, w, h, dpr, mobile, cpu, rounds] = process.argv;
const b = await launch();
const p = await open(b, { w: +w, h: +h, dpr: +dpr, mobile: mobile === '1' });   // NOT manual: the page's own rAF loop runs
const cdp = await p.createCDPSession();
if (+cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: +cpu });
await p.evaluate(() => {
  const P = window.SwoobahXLPlay;
  window.__S = []; window.__stop = false;
  const tag = () => {
    const pl = P.__play(), st = P.roundState().phase.kind;
    if (pl.hunter) return 'warden-' + pl.hunter.stage;
    if (pl.tik || pl.clockMs - pl.hitAtMs < 1250) return 'ghost-strike';
    if (pl.clockMs - pl.celebrateAtMs < 1250) return 'celebrate';
    if (st === 'runup' || st === 'game') return 'run';
    if (st === 'settled') return 'settled';
    return 'idle';
  };
  let last = 0;
  const f = (ts) => { window.__bot.decide(); if (last) window.__S.push([ts - last, tag()]); last = ts; if (!window.__stop) requestAnimationFrame(f); };
  requestAnimationFrame(f);
});
const click = async (sel) => { const bb = await (await p.$(sel)).boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); };
await sleep(6000);                                   // idle before the bet
for (let r = 0; r < +(rounds || 2); r++) {
  await p.evaluate((m, c) => { window.__bot.mode = m; window.__bot.cashAfterDots = c; }, 'cash', r % 2 === 0 ? 0 : 400);
  await click('#go');
  const t0 = Date.now();
  while (Date.now() - t0 < 90000) { await sleep(500); const s = await p.evaluate(() => window.SwoobahXLPlay.roundState().phase.kind); if (s === 'settled') break; }
  await sleep(3500);
}
const S = await p.evaluate(() => { window.__stop = true; return window.__S; });
const q = (a, f) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(f * s.length))]; };
const by = {}; for (const [dt, t] of S) { (by[t] = by[t] || []).push(dt); (by.ALL = by.ALL || []).push(dt); }
const rows = {};
for (const [t, a] of Object.entries(by)) {
  const mean = a.reduce((x, y) => x + y, 0) / a.length;
  rows[t] = { frames: a.length, fpsMean: +(1000 / mean).toFixed(1), p50ms: +q(a, .5).toFixed(1), p95ms: +q(a, .95).toFixed(1), p99ms: +q(a, .99).toFixed(1), worstMs: +Math.max(...a).toFixed(1),
    over20ms_pct: +(100 * a.filter((x) => x > 20).length / a.length).toFixed(1), over33ms_pct: +(100 * a.filter((x) => x > 33.4).length / a.length).toFixed(1) };
}
const spikes = []; let sinceTag = 0, lastTag = '';
S.forEach(([dt, t], i) => { if (t !== lastTag) { sinceTag = 0; lastTag = t; } sinceTag++; if (dt > 30 && spikes.length < 80) spikes.push({ i, dt: +dt.toFixed(1), tag: t, framesIntoTag: sinceTag }); });
const res = { spikes, label, viewport: `${w}x${h}@${dpr}${mobile === '1' ? ' mobile' : ''}`, cpuThrottle: +cpu, rows, errs: p.__errs };
fs.writeFileSync(`fps_${label}.json`, JSON.stringify(res, null, 1));
console.log(label); console.table(rows);
await b.close();
