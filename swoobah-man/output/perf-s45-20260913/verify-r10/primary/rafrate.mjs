/* VERIFY-R10 PRIMARY — item 4: is _qa-xl-play 9c's failure the patch or the 182 Hz display?
 * Replicates 9c's measurement (rAF callbacks per second with a round in flight and the drift
 * pinned) on an arbitrary tree. usage: node rafrate.mjs <treeDir> <tag> <port> */
import { spawn } from 'node:child_process';
import puppeteer from 'puppeteer-core';
const ROOT = process.argv[2], TAG = process.argv[3], PORT = Number(process.argv[4]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const srv = spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
let b = null;
try {
  for (let i = 0; i < 80; i++) { try { if ((await fetch('http://127.0.0.1:' + PORT + '/boardxl.html')).ok) break; } catch (e) {} await sleep(100); }
  b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: false,
    args: ['--window-size=1616,1020', '--no-first-run'], defaultViewport: { width: 1600, height: 900 } });
  const p = (await b.pages())[0];
  await p.goto('http://127.0.0.1:' + PORT + '/boardxl.html', { waitUntil: 'load' });
  await p.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await sleep(1500);
  const r = await p.evaluate(async () => {
    const P = window.SwoobahXLPlay;
    window.pinDrift(0); P.startRound();
    await new Promise((r2) => setTimeout(r2, 400));
    let n = 0; const real = window.requestAnimationFrame.bind(window);
    const t0 = performance.now();
    return await new Promise((res) => {
      const tick = () => { n += 1; if (performance.now() - t0 < 1000) real(tick); else res({ calls: n, ms: Math.round(performance.now() - t0) }); };
      real(tick);
    });
  });
  const disp = await p.evaluate(async () => { const t = []; let last = 0;
    await new Promise((res) => { let k = 0; const f = (ts) => { if (last) t.push(ts - last); last = ts; if (++k < 60) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
    t.sort((a, b2) => a - b2); return Math.round(1000 / t[t.length >> 1]); });
  console.log(TAG, 'rAF calls/s with a round in flight:', r.calls, 'over', r.ms, 'ms | display', disp, 'Hz | 9c band is 30-140');
} finally { if (b) await b.close(); srv.kill(); }
