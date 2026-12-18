// desktop: UI interactions + round-end -> next-round transition, one screenshot per 16.667 ms step
import { launch, open, sleep } from './lib.mjs';
import fs from 'node:fs';
const dev = process.argv[2] || 'desktop';
const SCR = 'C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad/frames/' + dev + '_trans/';
fs.mkdirSync(SCR, { recursive: true });
const vp = dev === 'phone' ? { w: 390, h: 844, dpr: 2, mobile: true } : { w: 1600, h: 900, dpr: 1 };
const b = await launch(); const p = await open(b, { ...vp, manual: true });
for (let i = 0; i < 8; i++) await p.evaluate(() => window.__step(16.667));
const log = [];
let n = 0;
const shot = async (tag, clip) => { const f = SCR + String(n++).padStart(4, '0') + '_' + tag + '.png'; await p.screenshot({ path: f, ...(clip ? { clip } : {}) }); return f; };
const rect = async (sel) => p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }, sel);
// ---- bet stepper: press + (pointerdown) frame-by-frame, button region + amount
const up = await rect('#bet-up'); const amt = await rect('#bet-amt'); const go = await rect('#go');
const row = { x: Math.max(0, up.x - 160), y: Math.max(0, up.y - 12), width: 420, height: up.height + 24 };
await shot('bet_idle', row);
await p.mouse.move(up.x + up.width / 2, up.y + up.height / 2);
for (let i = 0; i < 2; i++) { await p.evaluate(() => window.__step(16.667)); } await shot('bet_hover', row);
await p.mouse.down();
const t = [];
for (let i = 0; i < 5; i++) { await p.evaluate(() => window.__step(16.667)); t.push(await p.evaluate(() => document.getElementById('bet-amt').textContent)); await shot('bet_down_f' + i, row); }
await p.mouse.up();
for (let i = 0; i < 4; i++) { await p.evaluate(() => window.__step(16.667)); t.push(await p.evaluate(() => document.getElementById('bet-amt').textContent)); await shot('bet_up_f' + i, row); }
log.push({ betAmountText_per_frame_after_pointerdown: t });
// ---- PLAY press
await p.mouse.move(go.x + go.width / 2, go.y + go.height / 2);
const goRow = { x: Math.max(0, go.x - 20), y: Math.max(0, go.y - 12), width: 220, height: go.height + 24 };
await shot('go_hover', goRow);
await p.mouse.down(); await shot('go_down0', goRow);
await p.evaluate(() => window.__step(16.667)); await shot('go_down1', goRow);
await p.mouse.up();
await sleep(60);
const goState = [];
for (let i = 0; i < 30; i++) { await p.evaluate(() => window.__step(16.667)); const s = await p.evaluate(() => window.__snap()); goState.push([i, s.phase, s.go, s.goDis, s.col + ',' + s.row, s.meter]); if (i % 3 === 0) await shot('start_f' + i); }
log.push({ afterPlay: goState });
// ---- key press -> first motion
const kp = await p.evaluate(async () => {
  const P = window.SwoobahXLPlay; const out = [];
  const before = P.__pos();
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
  for (let i = 0; i < 4; i++) { window.__runRaf(16.667); const pl = P.__play(); out.push({ f: i, dir: pl.dir ? pl.dir.join(',') : null, prog: +pl.prog.toFixed(3), pos: P.__pos().map(Math.round), moveEdge: Math.round(pl.moveEdgeMs), clock: Math.round(pl.clockMs) }); }
  return { before: before.map(Math.round), out };
});
log.push({ keyToMotion: kp });
// ---- play bot until settle (cash), then round-end -> next round transition
await p.evaluate(() => { window.__bot.mode = 'cash'; window.__bot.cashAfterDots = 0; });
let settledAt = -1;
for (let i = 0; i < 4000; i++) {
  const s = await p.evaluate(() => window.__stepA(16.667));
  if (s.phase === 'settled' && settledAt < 0) settledAt = i;
  if (settledAt >= 0 && i - settledAt > 100) break;
}
const end = await p.evaluate(() => window.__snap());
log.push({ endState: end });
await shot('end_before_newround');
const go2 = await rect('#go');
await p.mouse.move(go2.x + go2.width / 2, go2.y + go2.height / 2);
await p.mouse.down(); await shot('nr_down'); await p.mouse.up();
const nr = [];
for (let i = 0; i < 44; i++) {
  const s = await p.evaluate(() => window.__stepA(16.667));
  nr.push({ i, phase: s.phase, col: s.col, row: s.row, px: s.px, py: s.py, meter: s.meter, value: s.value, bal: s.bal, banner: s.banner, go: s.go, dots: s.dots, rope: s.rope.slice(0, 12), hunter: s.hunter });
  await shot('nr_f' + i);
}
log.push({ newRound: nr });
fs.writeFileSync('ui_' + dev + '.json', JSON.stringify(log, null, 1));
console.log(JSON.stringify(log.slice(0, 2), null, 0).slice(0, 1200), p.__errs);
await b.close();
