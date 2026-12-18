import { launch, openPage, URLS } from './lib3.mjs';
const b = await launch();
const outs = [];
for (let k = 0; k < 2; k++) {
  const p = await openPage(b, { url: URLS.def, dpr: 1, which: 'new', seed: true, noRound: true });
  const r = await p.evaluate(async () => {
    const P = SwoobahXLPlay, pl = P.__play();
    await P.startRound(); window.pinDrift(0); P.__setManual(true); P.__ghostsVisible(true);
    const a = [];
    for (let i = 0; i < 3; i++) { P.update(8); a.push(JSON.stringify([pl.col, pl.row, pl.prog, pl.dir, pl.clockMs, pl.eatCalls, pl.banner || '', (pl.ghosts || []).map((g) => [g.col, g.row, g.dir, g.prog, g.step, g.pdir, g.strikeAtMs, g.spookAtMs, g.tauntAtMs])])); }
    return a;
  });
  outs.push(r); await p.close();
}
for (let i = 0; i < 3; i++) console.log(i, outs[0][i] === outs[1][i] ? 'SAME' : 'DIFF\n A ' + outs[0][i] + '\n B ' + outs[1][i]);
await b.close();
