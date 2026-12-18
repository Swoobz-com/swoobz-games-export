import { launch, open, sleep } from './lib.mjs';
import fs from 'node:fs';
const SCR = 'C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad/frames/desktop_power/';
fs.mkdirSync(SCR, { recursive: true });
const b = await launch(); const p = await open(b, { w: 1600, h: 900, dpr: 1, manual: true });
for (let i = 0; i < 6; i++) await p.evaluate(() => window.__step(16.667));
await p.click('#go'); await sleep(300);
const info = await p.evaluate(() => {
  const P = window.SwoobahXLPlay, B = window.SwoobahBoardXL; const W = B.MOVE.cols, H = B.MOVE.rows;
  window.__bot.mode = 'none'; window.__bot.decide = () => {};
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (B.pelletAt(i, j) === 'O') {
    for (const [dx, dy, nm] of [[-1, 0, 'right'], [1, 0, 'left'], [0, -1, 'down'], [0, 1, 'up']]) {
      if (B.isWalkable(i + dx, j + dy) && B.pelletAt(i + dx, j + dy) !== 'O') { P.__placeAt(i + dx, j + dy); window.__step(16.667); const px = P.__pos(); return { O: [i, j], from: [i + dx, j + dy], dir: nm, px: px.map(Math.round) }; }
    }
  }
});
console.log(info);
const trace = [];
await p.evaluate((d) => window.SwoobahXLPlay.setWant(d), info.dir);
for (let f = 0; f < 30; f++) {
  await p.evaluate(() => window.__step(16.667));
  const s = await p.evaluate(() => window.__snap()); s.f = f; trace.push(s);
  const rw = 200, rh = 110; const x0 = Math.max(0, s.px - rw), y0 = Math.max(0, s.py - rh);
  await p.screenshot({ path: SCR + String(f).padStart(3, '0') + '.png', clip: { x: x0, y: y0, width: 2 * rw, height: 2 * rh } });
}
fs.writeFileSync('trace_power.json', JSON.stringify({ info, trace }));
console.log(trace.map((s) => [s.f, s.col + ',' + s.row, s.prog, s.meter, s.value, s.eat].join(' ')).join('\n'));
await b.close();
