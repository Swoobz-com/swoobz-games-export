/* G4: only trusted gestures unlock. TAG=new|old node g4.mjs -> ../data/<TAG>/g4.json. Real clock, both pages, desktop 1280x720.
 * Script-dispatched keydown, pointerup, mousedown and touchend (isTrusted false) on body and window, then one real key press (x). */
import { launch, open, save, sleep } from './lib4d.mjs';
const R = {};
for (const env of [false, true]) {
  const b = await launch(); const p = await open(b, { env, vp: 'd1280' }); await sleep(300);
  const s0 = await p.evaluate(() => __ac.n);
  const disp = await p.evaluate(() => {
    const t = [];
    const ev = [new KeyboardEvent('keydown', { key: 'x', bubbles: true }), new PointerEvent('pointerup', { bubbles: true }), new MouseEvent('mousedown', { bubbles: true })];
    try { ev.push(new TouchEvent('touchend', { bubbles: true })); } catch (e) { t.push('no TouchEvent ctor'); }
    for (const e of ev) { document.body.dispatchEvent(e); t.push(e.type + ' trusted=' + e.isTrusted); }
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'x' })); t.push('keydown on window');
    return { made: __ac.n, log: t };
  });
  await sleep(300); const s1 = await p.evaluate(() => __ac.n);
  await p.keyboard.press('x'); await sleep(300);
  const s2 = await p.evaluate(() => ({ made: __ac.n, state: __ac.ctxs[0] ? __ac.ctxs[0].state : null }));
  R[env ? 'env' : 'def'] = { before: s0, afterScripted: s1, scripted: disp.log, afterRealKey: s2, pe: p.__errs };
  console.log(env ? 'env' : 'def', 'before', s0, 'after scripted', s1, '(' + disp.log.join(', ') + ')', '| after real key x', JSON.stringify(s2));
  await b.close();
}
save('g4.json', R);
