// node play.mjs <desktop|phone> <scenario-name> <mode:cash|eat> <cashAfterDots> <maxSteps> [stopAfterSettleSteps]
import { launch, open, sleep } from './lib.mjs';
import fs from 'node:fs';
const [, , dev, name, mode, cashAfter, maxSteps] = process.argv;
const SCR = 'C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad/frames/' + dev + '_' + name + '/';
fs.mkdirSync(SCR, { recursive: true });
const vp = dev === 'phone' ? { w: 390, h: 844, dpr: 2, mobile: true } : { w: 1600, h: 900, dpr: 1 };
const b = await launch(); const p = await open(b, { ...vp, manual: true });
for (let i = 0; i < 8; i++) await p.evaluate(() => window.__step(16.667));
await p.evaluate((m, c) => { window.__bot.mode = m; window.__bot.cashAfterDots = +c; }, mode, cashAfter);
const trace = [];
let step = 0, denseUntil = -1, shots = 0, lastDotShot = -999;
async function shot(tag) {
  const f = SCR + String(step).padStart(5, '0') + '_' + tag + '.jpg';
  await p.screenshot({ path: f, type: 'jpeg', quality: 62 });
  shots++;
}
// idle before bet: 3 frames
await shot('idle0'); await p.evaluate(() => { for (let i = 0; i < 30; i++) window.__step(16.667); }); step = 30; await shot('idle30');
// press PLAY the way a player does (real click on the button)
const bb = await p.$('#go'); const box = await bb.boundingBox();
await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await shot('hover');
await p.mouse.down(); await shot('pressdown'); await p.mouse.up();
step++; trace.push(await p.evaluate(() => window.__snap()));
let prev = trace[0], settledAt = -1;
const evlog = [];
for (; step < +maxSteps; step++) {
  const s = await p.evaluate(() => window.__stepA(16.667));
  s.step = step; trace.push(s);
  const ev = [];
  if (s.eat !== prev.eat) { ev.push('dot'); }
  if (s.ropeCell && !prev.ropeCell) ev.push('ropedrop');
  if (s.whole && !prev.whole) ev.push('whole');
  if (s.hunter !== prev.hunter) ev.push('hunter-' + (s.hunter || 'gone'));
  if (s.tik && !prev.tik) ev.push('tik');
  if (s.hitAt !== prev.hitAt && s.hitAt > -1e8) ev.push('hit');
  if (s.celeb !== prev.celeb && s.celeb > -1e8) ev.push('celebrate');
  if (s.phase !== prev.phase) ev.push('phase-' + s.phase);
  if (s.banner !== prev.banner) ev.push('banner');
  if (s.boardGen !== prev.boardGen) ev.push('relight');
  if (s.dir !== prev.dir && s.dir && prev.dir) ev.push('turn');
  const major = ev.filter((e) => e !== 'dot' && e !== 'turn');
  if (major.length) { denseUntil = step + 40; evlog.push({ step, clock: s.clock, ev: major.join(',') }); }
  if (ev.includes('dot') && step - lastDotShot > 90) { denseUntil = Math.max(denseUntil, step + 14); lastDotShot = step; evlog.push({ step, clock: s.clock, ev: 'dot(sample)' }); }
  if (ev.includes('turn') && step - lastDotShot > 60) { denseUntil = Math.max(denseUntil, step + 8); lastDotShot = step; evlog.push({ step, clock: s.clock, ev: 'turn(sample)' }); }
  const dense = step < denseUntil;
  if ((dense && step % 2 === 0) || step % 12 === 0) await shot(ev.filter((e) => e !== 'dot' && e !== 'turn').join('+') || (dense ? 'd' : 's'));
  prev = s;
  if (s.phase === 'settled' && !s.hunter) { if (settledAt < 0) settledAt = step; if (step - settledAt > 110) break; }
  if (s.phase === 'settled' && s.hunter === 'caught') { if (settledAt < 0) settledAt = step; if (step - settledAt > 150) break; }
}
fs.writeFileSync(`trace_${dev}_${name}.json`, JSON.stringify({ evlog, trace }, null, 0));
console.log(dev, name, 'steps', step, 'shots', shots, 'errs', JSON.stringify(p.__errs));
console.log(evlog.map((e) => e.step + ':' + e.ev).join(' | ').slice(0, 1500));
await b.close();
