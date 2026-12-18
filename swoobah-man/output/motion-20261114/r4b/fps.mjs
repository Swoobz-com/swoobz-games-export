// (d) real-time frame times, sound on vs off (method of ../r3b/fps.mjs). The test-only cue stand-in is installed
// in BOTH modes, so the only difference is the sound. node fps.mjs <label> <on|off> <w> <h> <dpr> <mobile0|1> <cpu> [rounds]
import { launch, open, sleep, click } from './lib.mjs';
import fs from 'node:fs';
const [, , label, mode, w, h, dpr, mobile, cpu, rounds] = process.argv;
const b = await launch();
const SET = mode !== 'off' ? () => { try { localStorage.setItem('swoobah.sfx', '1'); } catch (e) {} } : () => { try { localStorage.setItem('swoobah.sfx', '0'); } catch (e) {} };
const p = await open(b, { w: +w, h: +h, dpr: +dpr, mobile: mobile === '1', manual: false, env: true, init: SET });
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
await sleep(3000);
for (let r = 0; r < +(rounds || 2); r++) {
  await p.evaluate((c) => { window.__bot.mode = 'cash'; window.__bot.cashAfterDots = c; }, r % 2 === 0 ? 0 : 200);
  await click(p, '#go');
  if (mode === 'onsusp') await p.evaluate(() => { const c = window.__AC.ctx; if (c) { c.resume = () => Promise.resolve(); return c.suspend(); } });   // nodes still made and scheduled, audio thread idle
  const t0 = Date.now();
  while (Date.now() - t0 < 60000) { await sleep(500); if (await p.evaluate(() => window.SwoobahXLPlay.roundState().phase.kind) === 'settled') break; }
  await sleep(2500);
}
const S = await p.evaluate(() => { window.__stop = true; return window.__S; });
const st = await p.evaluate(() => ({ ctorMs: window.__AC.ctorMs, made: window.__AC.made, state: window.__AC.ctx ? window.__AC.ctx.state : null, on: window.SwoobahXLSfx.on(), rises: window.__RISE.length }));
const q = (a, f) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(f * s.length))]; };
const by = {}; for (const [dt, t] of S) { (by[t] = by[t] || []).push(dt); (by.ALL = by.ALL || []).push(dt); }
const rows = {};
for (const [t, a] of Object.entries(by)) {
  const mean = a.reduce((x, y) => x + y, 0) / a.length;
  rows[t] = { frames: a.length, fpsMean: +(1000 / mean).toFixed(1), p50ms: +q(a, .5).toFixed(1), p95ms: +q(a, .95).toFixed(1), worstMs: +Math.max(...a).toFixed(1), over50ms: a.filter((x) => x > 50).length };
}
fs.mkdirSync(new URL('fps/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL(`fps/fps_${label}_${mode}.json`, import.meta.url), JSON.stringify({ label, mode, cpu: +cpu, audio: st, rows, errs: p.__errs }, null, 1));
console.log(label, mode, JSON.stringify(rows.run), JSON.stringify(st), 'errs', p.__errs.length);
await b.close();
