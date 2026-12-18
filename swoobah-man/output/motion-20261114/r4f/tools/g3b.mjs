/* G3b: the WAKE_MS grace and its bound. Virtual clock. The context's state is pinned to "suspended" (instance getter), as a context
 * that a gesture asked to resume may read for a moment. Then: frames with no gesture (cues must drop), one real key press (x = a gesture,
 * the module asks the context to resume), then 40 frames: cues may play only within WAKE_MS (250 ms = 15 frames of 16.667 ms) after it.
 * TAG=new|old node g3b.mjs -> ../data/<TAG>/g3b.json */
import { launch, open, LOOP, realClick, save } from './lib4d.mjs';
const b = await launch(); const p = await open(b, { virtual: true, env: false, vp: 'd1280' });
await p.evaluate(() => { __bot.mode = 'x'; __seed(19); });
await realClick(p, '#go'); await p.evaluate(LOOP, 60);
const f0 = await p.evaluate(() => { Object.defineProperty(__ac.ctxs[0], 'state', { get: () => 'suspended', configurable: true }); return __f; });
const A = await p.evaluate(LOOP, 30);
const g = await p.evaluate(() => __f); await p.keyboard.press('x');
const B = await p.evaluate(LOOP, 40);
const r = await p.evaluate((f0, g) => ({ playsNoGesture: __pl.filter((x) => x[0] >= f0 && x[0] < g).length, playOffsetsAfterGesture: __pl.filter((x) => x[0] >= g).map((x) => x[0] - g) }), f0, g);
const rises = (rows, from) => rows.map((x, i) => (i && x[3] !== rows[i - 1][3] ? x[0] - from : null)).filter((x) => x !== null);
const out = { risesNoGesture: rises(A, f0).length, playsNoGesture: r.playsNoGesture, riseOffsetsAfterGesture: rises(B, g), playOffsetsAfterGesture: r.playOffsetsAfterGesture, pe: p.__errs };
save('g3b.json', out); console.log(JSON.stringify(out)); await b.close();
