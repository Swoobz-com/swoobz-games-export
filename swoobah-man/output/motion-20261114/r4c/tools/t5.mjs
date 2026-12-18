// r4c T5: the frame in which the AudioContext is born. Fresh page load (new browser each run), real rAF, page idle
// (drift live), sound module in; then ONE gesture (canvas click / tap). Measures the constructor's own time, the rAF
// interval that contains the constructor, and the worst interval in the 1 s around it vs the median before it.
// node t5.mjs <desktop|phone> <runs>   phone = 390x844 dpr 2, CPU x4 (CDP)
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const [, , vp = 'desktop', runsS = '10'] = process.argv;
const PORT = process.env.PORT || 5491, ENV = process.env.ENV === '1';
const rows = [];
for (let n = 1; n <= +runsS; n++) {
  const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
    args: ['--no-sandbox', '--autoplay-policy=user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
  const p = await b.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(String(e)));
  await p.evaluateOnNewDocument(() => {
    const A = window.__AC5 = { t0: null, ms: null, fr: [] };
    const Base = window.AudioContext;
    window.AudioContext = class extends Base { constructor(...a) { const t = performance.now(); super(...a); A.ms = performance.now() - t; A.t0 = t; } };
    const loop = () => { A.fr.push(performance.now()); requestAnimationFrame(loop); }; requestAnimationFrame(loop);   // callback wall time, not the vsync ts
  });
  if (vp === 'phone') await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  else await p.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
  await p.goto(`http://127.0.0.1:${PORT}/boardxl.html${ENV ? '?env=new' : ''}`, { waitUntil: 'load' });
  await p.waitForFunction('window.BOARD_XL_READY===true && window.SwoobahXLPlay.__artReady().all && window.SwoobahXLSfx', { timeout: 90000 });
  if (vp === 'phone') { const c = await p.target().createCDPSession(); await c.send('Emulation.setCPUThrottlingRate', { rate: 4 }); }
  await new Promise((r) => setTimeout(r, 2500));
  const bb = await (await p.$('#screen')).boundingBox();
  const x = bb.x + bb.width / 2, y = bb.y + bb.height * 0.2;
  if (vp === 'phone') await p.touchscreen.tap(x, y); else await p.mouse.click(x, y);
  await new Promise((r) => setTimeout(r, 1500));
  const r = await p.evaluate(() => {
    const A = window.__AC5, f = A.fr, iv = [];
    for (let i = 1; i < f.length; i++) iv.push([f[i - 1], f[i] - f[i - 1]]);
    const before = iv.filter((e) => e[0] < A.t0 - 50 && e[0] > A.t0 - 1050).map((e) => e[1]).sort((a, b) => a - b);
    const med = before.length ? before[before.length >> 1] : null;
    const hit = iv.find((e) => e[0] <= A.t0 && e[0] + e[1] >= A.t0);
    const near = iv.filter((e) => e[0] > A.t0 - 500 && e[0] < A.t0 + 500).map((e) => e[1]);
    return { ctorMs: A.ms === null ? null : Math.round(A.ms * 10) / 10, made: A.t0 !== null, frameWithCtorMs: hit ? Math.round(hit[1] * 10) / 10 : null,
      medianBeforeMs: med === null ? null : Math.round(med * 10) / 10, worstNearMs: near.length ? Math.round(Math.max(...near) * 10) / 10 : null };
  });
  rows.push({ n, vp, ...r, errs });
  console.log(JSON.stringify(rows[rows.length - 1]));
  await b.close();
}
const pick = (k) => rows.map((r) => r[k]);
const out = { vp, env: ENV, rows, ctorMs: pick('ctorMs'), frameWithCtorMs: pick('frameWithCtorMs'), medianBeforeMs: pick('medianBeforeMs') };
fs.writeFileSync(new URL(`../data/t5_${vp}${ENV ? '_env' : ''}.json`, import.meta.url), JSON.stringify(out, null, 1));
console.log('SUMMARY', JSON.stringify({ ctorMs: out.ctorMs, frameWithCtorMs: out.frameWithCtorMs, medianBeforeMs: out.medianBeforeMs }));
