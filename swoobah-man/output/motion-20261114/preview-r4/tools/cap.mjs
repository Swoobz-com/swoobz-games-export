/* preview-r4 capture (lead, 2026-11-20): the same seeded round on the round-3 build (port 5496) and the round-4 build (port 5494),
 * screenshots at the same frame. READ-ONLY on the game. node cap.mjs <warden|cash> <port> <tag>
 * warden: seed 19, real PLAY click, forced REAL warden once 12 dots are eaten (as verify-r4d d4.mjs); shots at k=25 (approach) and caught+3.
 * cash:   seed 19, bot walks to the rope after 8 dots; shots 2 and 6 frames after the banner reads CASHED OUT. */
import fs from 'node:fs';
import { launch, open, realClick } from './lib4f.mjs';
const [, , kind, portS, tag] = process.argv; const port = +portS;
const OUT = new URL('../shots/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const b = await launch();
const p = await open(b, { virtual: true, freeze: true, env: true, vp: 'd1280', port });
await p.evaluate(() => __seed(19));
if (kind === 'cash') await p.evaluate(() => { __bot.mode = 'cash'; __bot.cashAfterDots = 8; });
await realClick(p, '#go');
const row = () => p.evaluate(() => __st());
const shot = (n) => p.screenshot({ path: OUT + tag + '_' + n + '.png' });
let f0 = -1, fired = false, caughtAt = -1, cashAt = -1; const log = [];
for (let i = 0; i < 6000; i++) {
  const r = await row();
  if (kind === 'warden') {
    if (!fired && r.eat >= 12 && !r.st) { fired = true; await p.evaluate(() => SwoobahXLPlay.__forceBuster(false, 137, 'A')); continue; }
    if (f0 < 0 && r.st && fired) f0 = r.f;
    if (f0 >= 0) {
      const k = r.f - f0;
      if (k === 25) { await shot('approach'); log.push('approach f' + r.f + ' st ' + r.st); }
      if (caughtAt < 0 && r.st === 'caught') caughtAt = r.f;
      if (caughtAt >= 0 && r.f - caughtAt === 3) { await shot('caught'); log.push('caught f' + r.f); break; }
      if (k > 600) break;
    }
  } else {
    if (cashAt < 0 && /CASHED/.test(r.ba)) cashAt = r.f;
    if (cashAt >= 0 && r.f - cashAt === 2) { await shot('cash2'); log.push('cash2 f' + r.f + ' eat ' + r.eat); }
    if (cashAt >= 0 && r.f - cashAt === 6) { await shot('cash6'); break; }
    if (r.ph === 'settled' && cashAt < 0 && i > 200) { log.push('settled without cash: ' + r.ba); break; }
  }
}
console.log(tag, kind, port, 'f0', f0, 'caughtAt', caughtAt, 'cashAt', cashAt, log.join(' | '), 'errs', p.__errs.length);
fs.appendFileSync(OUT + 'cap.log', [tag, kind, port, f0, caughtAt, cashAt, log.join(' | '), p.__errs.join(' ; ').slice(0, 300)].join('\t') + '\n');
await b.close();
