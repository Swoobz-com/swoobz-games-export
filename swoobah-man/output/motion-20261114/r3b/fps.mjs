// real-time frame-time probe (method of ../alive/fps.mjs): node fps.mjs <label> <pre|post> <w> <h> <dpr> <mobile0|1> <cpuRate> [rounds]
import { launch, open } from './lib.mjs';
import fs from 'node:fs';
const [, , label, which, w, h, dpr, mobile, cpu, rounds] = process.argv;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await launch();
const p = await open(b, { w: +w, h: +h, dpr: +dpr, mobile: mobile === '1', manual: false, pre: which === 'pre' });
const cdp = await p.createCDPSession();
if (+cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: +cpu });
await p.evaluate(() => {
  const P = window.SwoobahXLPlay;
  window.__S = []; window.__stop = false;
  const tag = () => { const st = P.roundState().phase.kind; return st === 'runup' || st === 'game' ? 'run' : st === 'settled' ? 'settled' : 'idle'; };
  let last = 0;
  const f = (ts) => { window.__bot.decide(); if (last) window.__S.push([ts - last, tag()]); last = ts; if (!window.__stop) requestAnimationFrame(f); };
  requestAnimationFrame(f);
});
const click = async (sel) => { const bb = await (await p.$(sel)).boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); };
await sleep(3000);
for (let r = 0; r < +(rounds || 2); r++) {
  await p.evaluate((c) => { window.__bot.mode = 'cash'; window.__bot.cashAfterDots = c; }, r % 2 === 0 ? 0 : 200);
  await click('#go');
  const t0 = Date.now();
  while (Date.now() - t0 < 60000) { await sleep(500); if (await p.evaluate(() => window.SwoobahXLPlay.roundState().phase.kind) === 'settled') break; }
  await sleep(2500);
}
const S = await p.evaluate(() => { window.__stop = true; return window.__S; });
const q = (a, f) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(f * s.length))]; };
const by = {}; for (const [dt, t] of S) { (by[t] = by[t] || []).push(dt); (by.ALL = by.ALL || []).push(dt); }
const rows = {};
for (const [t, a] of Object.entries(by)) {
  const mean = a.reduce((x, y) => x + y, 0) / a.length;
  rows[t] = { frames: a.length, fpsMean: +(1000 / mean).toFixed(1), p50ms: +q(a, .5).toFixed(1), p95ms: +q(a, .95).toFixed(1), worstMs: +Math.max(...a).toFixed(1) };
}
fs.writeFileSync(new URL(`fps_${label}_${which}.json`, import.meta.url), JSON.stringify({ label, which, cpu: +cpu, rows, errs: p.__errs }, null, 1));
console.log(label, which, JSON.stringify(rows.run), JSON.stringify(rows.ALL), 'errs', p.__errs.length);
await b.close();
