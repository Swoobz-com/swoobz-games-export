// S9 r13 gate V62 re-arm (orchestrator ruling r13): normal mode = pre-s9 (re-arm when every effect is done), reduced motion =
// ceremony end (settle anchor on a no-win round) + D.RM_REARM_TAIL (= the median normal drain, rounded to 5 ms).
//  · normal (this build) vs normal (output/pre-s9 standalone): |median(rearm - settle) difference| <= 16 ms
//  · reduced motion vs normal (this build): <= 50 ms (V62 re-arm bound, r13); landings stay at 16 ms (in _s9-rm-check.mjs)
// 5 fresh runs per cell, rounds with 0, 3 and 10 hits (the demo draw, seed 43), desktop + phone 393. Also prints the normal drain
// (re-arm - ceremony end) pooled over 0/3/10 hits and both views, and its median rounded to 5 ms (the RM tail's source).
// Reports the display rate (rAF median). Timing only counts if CPU < 60 % before AND after.
// Run from swoob-keno/:  node _s9-rearm-ab.mjs
import { createRequire } from 'node:module';
const puppeteer = createRequire(new URL('../package.json', import.meta.url))('puppeteer-core');
import { mkdtemp, rm } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
import { execSync } from 'node:child_process';
// r15: the CPU guard = the mean of 5 samples ~200 ms apart
const cpu = () => { try { return +(+execSync('powershell -NoProfile -Command "$s = 1..5 | ForEach-Object { (Get-CimInstance Win32_Processor | Measure-Object LoadPercentage -Average).Average; Start-Sleep -Milliseconds 200 }; ($s | Measure-Object -Average).Average"').toString().trim().replace(',', '.')).toFixed(1); } catch { return NaN; } };   /* replace(','): a Dutch Windows prints 37,2 */
const cpu0 = cpu();
const profile = await mkdtemp(join(tmpdir(), 'swoob-keno-rearm-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, protocolTimeout: 180000, args: ['--no-sandbox'] });
const NEW = pathToFileURL(process.cwd() + '/preview-s8/keno-s8-motions.html').href, PRE = pathToFileURL(process.cwd() + '/output/pre-s9/keno-s8-motions.html').href;
const VIEWS = [['desktop', { width: 1440, height: 900 }], ['phone393', { width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true }]];
const DEMO = [15, 14, 4, 10, 13, 38, 1, 19, 31, 33];
const ROUNDS = [['0 hits', [2, 7, 12]], ['3 hits', [14, 20, 27, 33, 38]], ['10 hits', DEMO]];
const RUNS = +(process.env.RUNS || 5);
const med = a => { const s = a.slice().sort((p, q) => p - q); return s[s.length >> 1]; };
let fails = 0; const out = [], drains = [];
async function once(url, vp, rmOn, picks) {
  const page = await browser.newPage(); await page.setViewport(vp);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: rmOn ? 'reduce' : 'no-preference' }]);
  await page.evaluateOnNewDocument(() => { window.__ev = {}; window.__s8Event = (k, d) => { window.__ev[k] = { t: performance.now(), d }; }; });
  await page.goto(url, { waitUntil: 'load' }); await new Promise(r => setTimeout(r, 1500));
  const r = await page.evaluate(async picks => {
    const hz = await new Promise(res => { const t = []; const f = x => { t.push(x); if (t.length < 61) requestAnimationFrame(f); else { const d = t.slice(1).map((v, i) => v - t[i]).sort((a, b) => a - b); res(1000 / d[30]); } }; requestAnimationFrame(f); });
    picks.forEach(n => window.__s8.placeBoat(n)); await new Promise(r => setTimeout(r, 600));
    await window.S8draw.run();
    const s = window.__ev.settle, h = s.d.hits, end = s.d.at + (h ? 80 + (h - 1) * 70 + 620 : 0);   // D: CEREMONY_STOP, LID_STAGGER, COINS_AT + COIN_FLIGHT
    return { tail: window.__ev.rearm.t - s.t, drain: window.__ev.rearm.t - end, hits: h, hz, rm: window.S8.reduced };
  }, picks);
  await page.close(); return r;
}
try {
  for (const [vname, vp] of VIEWS) for (const [rname, picks] of ROUNDS) {
    const P = [], N = [], R = [], hz = [];
    for (let i = 0; i < RUNS; i++) { const a = await once(PRE, vp, false, picks), b = await once(NEW, vp, false, picks), c = await once(NEW, vp, true, picks);
      P.push(a.tail); N.push(b.tail); R.push(c.tail); drains.push(b.drain); hz.push(a.hz, b.hz, c.hz); }
    const mP = med(P), mN = med(N), mR = med(R), dN = mN - mP, dR = mR - mN, ok = Math.abs(dN) <= 16 && Math.abs(dR) <= 50; if (!ok) fails++;
    out.push(`${ok ? 'OK  ' : 'BAD '}V62 re-arm ${vname} ${rname}: rearm - settle pre-s9 ${JSON.stringify(P.map(x => +x.toFixed(1)))} med ${mP.toFixed(1)} | normal ${JSON.stringify(N.map(x => +x.toFixed(1)))} med ${mN.toFixed(1)} (vs pre-s9 ${dN.toFixed(1)}, bound 16) | RM ${JSON.stringify(R.map(x => +x.toFixed(1)))} med ${mR.toFixed(1)} (vs normal ${dR.toFixed(1)}, bound 50) | ${Math.round(med(hz))} Hz -> ${ok ? 'PASS' : 'FAIL'}`);
  }
} finally { await browser.close(); await rm(profile, { recursive: true, force: true }); }
await new Promise(r => setTimeout(r, 5000));
const cpu1 = cpu();
out.forEach(l => console.log(l));
const md = med(drains);
console.log(`normal drain (re-arm - ceremony end), pooled 0/3/10 hits x desktop + phone, ${drains.length} runs: median ${md.toFixed(1)} ms -> rounded to 5 ms: ${Math.round(md / 5) * 5} ms (D.RM_REARM_TAIL)`);
const cpuOk = cpu0 < 60 && cpu1 < 60;
console.log(`CPU before ${cpu0} % after ${cpu1} % -> timing ${cpuOk ? 'COUNTS' : 'DOES NOT COUNT (box busy)'}`);
// r14: every line of this gate is timing; with a busy box the gate is INVALID, never PASS (a FAIL still shows as FAIL)
console.log(!cpuOk ? `RESULT INVALID (CPU)${fails ? ` (${fails} lines would fail)` : ''}` : fails ? `RESULT FAIL (${fails})` : 'RESULT PASS');
process.exit(!cpuOk ? 2 : fails ? 1 : 0);
