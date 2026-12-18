import { launch, open, sleep } from './lib.mjs';
import fs from 'node:fs';
const dev = process.argv[2] || 'desktop';
const SCR = 'C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad/frames/' + dev + '_idle/';
fs.mkdirSync(SCR, { recursive: true });
const vp = dev === 'phone' ? { w: 390, h: 844, dpr: 2, mobile: true } : { w: 1600, h: 900, dpr: 1 };
const b = await launch(); const p = await open(b, vp);
await sleep(1500);
// rAF count per second at idle (is the loop alive?), and the env/camera clocks
const r = await p.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else res(n / 2); }; requestAnimationFrame(f); }));
console.log('idle rAF/s (probe adds its own loop; page loop alive if > 60):', r);
const meta = await p.evaluate(() => ({ envAnimating: window.SwoobahEnvWorld && window.SwoobahEnvWorld.animating && window.SwoobahEnvWorld.animating(), reduced: matchMedia('(prefers-reduced-motion: reduce)').matches }));
console.log(meta);
const t0 = Date.now(); const times = [];
for (let i = 0; i < 30; i++) { await p.screenshot({ path: SCR + String(i).padStart(3, '0') + '.png' }); times.push(Date.now() - t0); }
fs.writeFileSync(SCR + 'times.json', JSON.stringify(times));
await sleep(7000); await p.screenshot({ path: SCR + 'late_7s.png' });
await sleep(7000); await p.screenshot({ path: SCR + 'late_14s.png' });
await b.close();
