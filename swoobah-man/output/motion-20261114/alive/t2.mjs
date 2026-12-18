import { launch, open, sleep } from './lib.mjs';
const b = await launch(); const p = await open(b, { manual: true });
await p.evaluate(() => { for (let i=0;i<5;i++) window.__step(16.667); });
await p.click('#go'); await sleep(200);
const out = await p.evaluate(() => {
  const P = window.SwoobahXLPlay; const log = []; let last = '';
  window.__bot.mode = 'cash'; window.__bot.cashAfterDots = 0;
  for (let i = 0; i < 3000; i++) {
    const n = window.__step(16.667);
    const pl = P.__play(); const st = P.roundState().phase.kind + '|' + (pl.hunter ? pl.hunter.stage : '-') + '|' + P.banner() + '|' + (P.ropeCell() ? 'rope' : '') + '|' + (P.hud().ropeLive ? 'live' : '') + '|' + (pl.tik ? 'tik' : '');
    if (st !== last) { log.push(i + ' ' + st + ' dots=' + P.hud().dotsLeft + ' q=' + n + ' clock=' + Math.round(pl.clockMs)); last = st; }
    if (P.roundState().phase.kind === 'settled' && !pl.hunter && i>20) break;
  }
  return log;
});
console.log(out.join('\n')); console.log(p.__errs);
await p.screenshot({ path: 'C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad/t2.png' });
await b.close();
