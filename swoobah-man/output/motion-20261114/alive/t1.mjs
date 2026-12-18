import { launch, open, sleep } from './lib.mjs';
const b = await launch(); const p = await open(b, { manual: true });
await p.click('#go'); await sleep(300);
let r = await p.evaluate(() => { const P = window.SwoobahXLPlay; return { phase: P.roundState().phase.kind, hud: JSON.stringify(P.hud(), (k,v)=>typeof v==='bigint'?v.toString():v), col: P.playerCell(), banner: P.banner(), pw: typeof window.SwoobahXLRound }; });
console.log(r);
const out = await p.evaluate(() => {
  const P = window.SwoobahXLPlay; const log = []; let last = '';
  window.__bot.mode = 'cash'; window.__bot.cashAfterDots = 0;
  for (let i = 0; i < 6000; i++) {
    window.__step(16.667);
    const pl = P.__play(); const st = P.roundState().phase.kind + '|' + (pl.hunter ? pl.hunter.stage : '-') + '|' + P.banner() + '|' + (P.ropeCell() ? 'rope' : '') + '|' + (P.hud().ropeLive ? 'live' : '') + '|' + (pl.tik ? 'tik' : '');
    if (st !== last) { log.push(i + ' ' + st + ' dots=' + P.hud().dotsLeft + ' m=' + (P.hud().multiplierBps + '')); last = st; }
    if (!P.roundRunning() && !pl.hunter && i > 10) break;
    if (P.roundState().phase.kind === 'settled' && !pl.hunter) break;
  }
  return log;
});
console.log(out.join('\n')); console.log(p.__errs);
await b.close();
