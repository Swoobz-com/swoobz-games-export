import { launch, open, sleep } from './lib.mjs';
import fs from 'node:fs';
const SCR = 'C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad/frames/desktop_midcatch/';
fs.mkdirSync(SCR, { recursive: true });
const b = await launch(); const p = await open(b, { w: 1600, h: 900, dpr: 1, manual: true });
for (let i = 0; i < 6; i++) await p.evaluate(() => window.__step(16.667));
let found = null;
for (let attempt = 0; attempt < 2 && !found; attempt++) {
  await p.evaluate(() => { window.__bot.mode = "eat"; window.__bot.cashAfterDots = 0; });
  await p.click('#go'); await sleep(200);
  for (let i = 0; i < 1500; i++) {
    const s = await p.evaluate(() => window.__stepA(16.667));
    if (s.phase === 'settled' && s.hunter === 'approach') { found = { attempt, i, s }; break; }
    if (s.phase === 'settled') break;                 // cashed out, not a bust (eat mode never cashes, but be safe)
  }
  if (!found) { await sleep(100); }
}
console.log('found', JSON.stringify(found));
if (found) {
  const before = await p.evaluate(() => window.__snap());
  const log = [before];
  await p.click('#go');     // the real mouse click on NEW ROUND while the warden is still walking in
  for (let f = 0; f < 50; f++) {
    const s = await p.evaluate(() => window.__stepA(16.667)); s.f = f; log.push(s);
    if (f % 4 === 0) await p.screenshot({ path: SCR + String(f).padStart(3, '0') + '.jpg', type: 'jpeg', quality: 60 });
  }
  fs.writeFileSync('trace_midcatch.json', JSON.stringify(log));
  for (const s of log.filter((x, i) => i % 5 === 0)) console.log([s.f, s.phase, s.go, s.goDis, s.hunter, s.hunterT, s.meter, s.value, s.bal, s.banner, s.col + ',' + s.row].join(' | '));
}
await b.close();
